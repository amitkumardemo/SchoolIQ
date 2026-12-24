import {
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type StudentRecordType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { EmailNotificationService } from '../notifications/email-notification.service.js';
import {
  buildStudentQrTokenHash,
  resolveOrCreateBranchAndSession,
  resolveOrCreateClassAndSection,
  splitFullName,
  syncAcademicsErpClassesAndSections,
} from './student-enrollment.helper.js';

export interface BulkImportStudentRowInput {
  studentName?: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  className?: string;
  sectionName?: string;
  fatherName?: string;
  guardianName?: string;
  motherName?: string;
  guardianMobile?: string;
  mobile?: string;
  phone?: string;
  guardianEmail?: string;
  email?: string;
  admissionNo?: string;
  rollNo?: string;
  gender?: string;
  dateOfBirth?: string;
  dob?: string;
  houseName?: string;
  category?: string;
  externalSchoolName?: string;
  registrationType?: string;
}

export interface BulkImportStudentsDto {
  rows: BulkImportStudentRowInput[];
  defaultClassName?: string;
  defaultSectionName?: string;
  defaultSessionName?: string;
  defaultExternalSchoolName?: string;
  branchName?: string;
  assignToExamId?: string;
  distributePaperSets?: boolean;
  sourceLabel?: string;
  recordType?: StudentRecordType;
  expoCampaign?: string;
}

const MAX_BULK_IMPORT_ROWS = 1000;

function parseFlexibleDob(raw?: string | null): Date | 'INVALID' {
  const value = String(raw || '').trim();
  if (!value) return new Date('2015-01-01');
  const slashMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(value);
  if (slashMatch) {
    const day = Number(slashMatch[1]);
    const month = Number(slashMatch[2]);
    const year = Number(slashMatch[3]);
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (
      dt.getUTCFullYear() === year &&
      dt.getUTCMonth() === month - 1 &&
      dt.getUTCDate() === day
    ) {
      return dt;
    }
    return 'INVALID';
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? 'INVALID' : parsed;
}

function normalizeImportedGender(raw?: string | null): 'MALE' | 'FEMALE' | 'OTHER' {
  const g = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
  if (!g) return 'OTHER';
  if (['F', 'FEMALE', 'GIRL', 'GIRLS', 'G', 'MS', 'MRS', 'MISS', 'WOMAN'].includes(g)) {
    return 'FEMALE';
  }
  if (['M', 'MALE', 'BOY', 'BOYS', 'B', 'MR', 'MAN'].includes(g)) {
    return 'MALE';
  }
  return 'OTHER';
}

export async function executeStudentBulkImport(
  prisma: PrismaService,
  notifications: EmailNotificationService | undefined,
  tenantId: string,
  body: BulkImportStudentsDto,
  actorName: string
) {
  const rawRows = Array.isArray(body?.rows) ? body.rows : [];
  if (rawRows.length === 0) {
    throw new BadRequestException('Provide at least one student row to import.');
  }
  if (rawRows.length > MAX_BULK_IMPORT_ROWS) {
    throw new BadRequestException(
      `A single bulk import batch cannot exceed ${MAX_BULK_IMPORT_ROWS} students.`
    );
  }

  const recordType: StudentRecordType =
    body?.recordType === 'EXAM_CANDIDATE' ? 'EXAM_CANDIDATE' : 'REGULAR';
  const isExpoCandidate = recordType === 'EXAM_CANDIDATE';

  const defaultClassName = String(body?.defaultClassName || '').trim();
  const defaultSectionName = String(body?.defaultSectionName || 'A').trim() || 'A';
  const defaultExternalSchool = String(body?.defaultExternalSchoolName || '').trim() || null;
  const assignToExamId = String(body?.assignToExamId || '').trim() || null;
  const distributePaperSets = body?.distributePaperSets !== false;
  const expoCampaign = String(body?.expoCampaign || '').trim() || null;
  const sourceLabel =
    String(
      body?.sourceLabel ||
        (isExpoCandidate
          ? expoCampaign || 'Expo / Olympiad Registration'
          : 'CSV / Excel Enrolled Student Import')
    ).trim();

  const result = await prisma.$transaction(
    async (tx) => {
      let targetExam: {
        id: string;
        title: string;
        class?: { name: string } | null;
        paperSets: Array<{ id: string; setCode: string }>;
      } | null = null;
      if (assignToExamId) {
        targetExam = await tx.exam.findFirst({
          where: { id: assignToExamId, tenantId },
          select: {
            id: true,
            title: true,
            class: { select: { name: true } },
            paperSets: {
              orderBy: { setCode: 'asc' },
              select: { id: true, setCode: true },
            },
          },
        });
        if (!targetExam) {
          throw new NotFoundException(
            `Examination "${assignToExamId}" not found for this school.`
          );
        }
      }

      const effectiveDefaultClass =
        defaultClassName ||
        (isExpoCandidate
          ? targetExam?.class?.name || 'Expo Participant'
          : '');

      const { branch, session } = await resolveOrCreateBranchAndSession(tx, tenantId, {
        branchName: body?.branchName,
        sessionName: body?.defaultSessionName,
      });

      // Pre-fetch existing admission numbers supplied explicitly so duplicate rows skip cleanly
      const explicitAdmNos = Array.from(
        new Set(
          rawRows
            .map((r) => String(r?.admissionNo || '').trim())
            .filter(Boolean)
        )
      );
      const existingStudents =
        explicitAdmNos.length > 0
          ? await tx.student.findMany({
              where: { tenantId, admissionNo: { in: explicitAdmNos } },
              select: { admissionNo: true },
            })
          : [];
      const usedAdmNos = new Set<string>(
        existingStudents.map((s) => s.admissionNo.trim().toUpperCase())
      );

      const errors: Array<{
        rowNumber: number;
        studentName: string;
        admissionNo?: string;
        reason: string;
      }> = [];
      const preparedRows: Array<{
        rowNumber: number;
        studentName: string;
        firstName: string;
        lastName: string;
        className: string;
        sectionName: string;
        fatherName: string;
        motherName: string;
        guardianMobile: string;
        guardianEmail: string | null;
        explicitAdmNo: string;
        rollNo: string | null;
        gender: 'MALE' | 'FEMALE' | 'OTHER';
        dateOfBirth: Date;
        houseName: string | null;
        category: string | null;
        externalSchoolName: string | null;
        registrationType: string;
      }> = [];

      for (let i = 0; i < rawRows.length; i += 1) {
        const row = rawRows[i] || {};
        const rowNumber = i + 1;
        const combinedName = String(
          row.studentName ||
            row.name ||
            `${row.firstName || ''} ${row.lastName || ''}`
        ).trim();
        const className = String(row.className || effectiveDefaultClass).trim();
        const sectionName =
          String(row.sectionName || defaultSectionName).trim() || 'A';
        const explicitAdmNo = String(row.admissionNo || '').trim();

        if (!combinedName) {
          errors.push({
            rowNumber,
            studentName: '(Missing)',
            admissionNo: explicitAdmNo || undefined,
            reason: 'Student name is required.',
          });
          continue;
        }
        if (!className) {
          errors.push({
            rowNumber,
            studentName: combinedName,
            admissionNo: explicitAdmNo || undefined,
            reason: 'Class name is missing and no default Class was provided.',
          });
          continue;
        }

        if (explicitAdmNo) {
          const key = explicitAdmNo.toUpperCase();
          if (usedAdmNos.has(key)) {
            errors.push({
              rowNumber,
              studentName: combinedName,
              admissionNo: explicitAdmNo,
              reason: `Admission No. "${explicitAdmNo}" already exists in this school or batch.`,
            });
            continue;
          }
          usedAdmNos.add(key);
        }

        const parsedDob = parseFlexibleDob(row.dateOfBirth || row.dob);
        if (parsedDob === 'INVALID') {
          errors.push({
            rowNumber,
            studentName: combinedName,
            admissionNo: explicitAdmNo || undefined,
            reason: `Invalid Date of Birth "${row.dateOfBirth || row.dob}". Use YYYY-MM-DD or DD/MM/YYYY.`,
          });
          continue;
        }

        const { firstName, lastName } = splitFullName(combinedName);
        preparedRows.push({
          rowNumber,
          studentName: combinedName,
          firstName,
          lastName,
          className,
          sectionName,
          fatherName:
            String(row.fatherName || row.guardianName || 'Parent / Guardian').trim() ||
            'Parent / Guardian',
          motherName: String(row.motherName || '').trim(),
          guardianMobile:
            String(row.guardianMobile || row.mobile || row.phone || 'Not Provided').trim() ||
            'Not Provided',
          guardianEmail:
            String(row.guardianEmail || row.email || '').trim() || null,
          explicitAdmNo,
          rollNo: String(row.rollNo || '').trim() || null,
          gender: normalizeImportedGender(row.gender),
          dateOfBirth: parsedDob,
          houseName: String(row.houseName || '').trim() || null,
          category: String(row.category || '').trim() || null,
          externalSchoolName:
            String(row.externalSchoolName || '').trim() || defaultExternalSchool,
          registrationType:
            String(row.registrationType || sourceLabel).trim() || sourceLabel,
        });
      }

      if (preparedRows.length === 0) {
        return {
          success: true,
          recordType,
          importedCount: 0,
          skippedCount: errors.length,
          assignedToExamCount: 0,
          examTitle: targetExam?.title || null,
          importedStudents: [],
          errors,
        };
      }

      // Cache Class & Section lookups/creations for unique pairs
      const sectionCache = new Map<
        string,
        { classId: string; className: string; sectionId: string; sectionName: string }
      >();
      for (const item of preparedRows) {
        const cacheKey = `${item.className.toLowerCase()}::${item.sectionName.toLowerCase()}`;
        if (!sectionCache.has(cacheKey)) {
          const { classRow, sectionRow } = await resolveOrCreateClassAndSection(
            tx,
            tenantId,
            branch.id,
            session.id,
            item.className,
            item.sectionName,
            null,
            { skipErpSync: true }
          );
          sectionCache.set(cacheKey, {
            classId: classRow.id,
            className: classRow.name,
            sectionId: sectionRow.id,
            sectionName: sectionRow.name,
          });
        }
      }

      if (!isExpoCandidate) {
        await syncAcademicsErpClassesAndSections(
          tx,
          tenantId,
          Array.from(sectionCache.values())
        );
      }

      // Generate collision-free Admission / Expo Registration Numbers in bulk
      const rowsNeedingAdmNo = preparedRows.filter((r) => !r.explicitAdmNo);
      const autoAdmNos: string[] = [];
      if (rowsNeedingAdmNo.length > 0) {
        const year = new Date().getUTCFullYear();
        const idPrefix = isExpoCandidate ? 'EXP' : 'ADM';
        const currentCount = await tx.student.count({ where: { tenantId } });
        let nextSeq = currentCount + 1;

        while (autoAdmNos.length < rowsNeedingAdmNo.length) {
          const remaining = rowsNeedingAdmNo.length - autoAdmNos.length;
          const candidates: string[] = [];
          for (let k = 0; k < remaining; k += 1) {
            candidates.push(`${idPrefix}-${year}-${String(nextSeq + k).padStart(4, '0')}`);
          }
          nextSeq += remaining;

          const colliding = await tx.student.findMany({
            where: { tenantId, admissionNo: { in: candidates } },
            select: { admissionNo: true },
          });
          const collidingSet = new Set(
            colliding.map((c) => c.admissionNo.trim().toUpperCase())
          );
          for (const cand of candidates) {
            const key = cand.toUpperCase();
            if (!collidingSet.has(key) && !usedAdmNos.has(key)) {
              usedAdmNos.add(key);
              autoAdmNos.push(cand);
            }
          }
        }
      }

      let autoIdx = 0;
      const resolvedAdmByRow = new Map<number, string>();
      const studentCreatePayloads: Prisma.StudentCreateManyInput[] = preparedRows.map((item) => {
        const admissionNo = item.explicitAdmNo || autoAdmNos[autoIdx++];
        resolvedAdmByRow.set(item.rowNumber, admissionNo);
        const secMeta = sectionCache.get(
          `${item.className.toLowerCase()}::${item.sectionName.toLowerCase()}`
        )!;
        return {
          tenantId,
          sectionId: secMeta.sectionId,
          recordType,
          expoCampaign: isExpoCandidate ? expoCampaign || sourceLabel : null,
          externalSchoolName: item.externalSchoolName,
          admissionNo,
          rollNo: item.rollNo,
          firstName: item.firstName,
          lastName: item.lastName,
          gender: item.gender,
          dateOfBirth: item.dateOfBirth,
          admissionDate: new Date(),
          category: item.category,
          nationality: 'Indian',
          houseName: item.houseName,
          transportOpted: false,
          extendedProfile: {
            registrationType: item.registrationType,
            recordType,
            expoCampaign: isExpoCandidate ? expoCampaign || sourceLabel : null,
            externalSchoolName: item.externalSchoolName,
            bulkImportSource: sourceLabel,
            importedBy: actorName,
          } as Prisma.InputJsonValue,
          qrTokenHash: buildStudentQrTokenHash(tenantId, admissionNo),
          status: 'ACTIVE',
        };
      });

      const createdStudents = await tx.student.createManyAndReturn({
        data: studentCreatePayloads,
        select: {
          id: true,
          admissionNo: true,
          firstName: true,
          lastName: true,
          rollNo: true,
          sectionId: true,
        },
      });

      const studentIdByAdmNo = new Map(
        createdStudents.map((s) => [s.admissionNo.trim().toUpperCase(), s.id])
      );

      const guardianPayloads: Prisma.GuardianCreateManyInput[] = [];
      for (const item of preparedRows) {
        const admNo = resolvedAdmByRow.get(item.rowNumber)!;
        const studentId = studentIdByAdmNo.get(admNo.toUpperCase());
        if (!studentId) continue;

        guardianPayloads.push({
          tenantId,
          studentId,
          relation: 'FATHER',
          fullName: item.fatherName,
          phone: item.guardianMobile,
          email: item.guardianEmail,
          isPrimary: true,
          whatsappAlert: true,
        });
        if (item.motherName) {
          guardianPayloads.push({
            tenantId,
            studentId,
            relation: 'MOTHER',
            fullName: item.motherName,
            phone: item.guardianMobile,
            isPrimary: false,
            whatsappAlert: false,
          });
        }
      }

      if (guardianPayloads.length > 0) {
        await tx.guardian.createMany({ data: guardianPayloads });
      }

      let assignedToExamCount = 0;
      if (targetExam && createdStudents.length > 0) {
        const availableSets = targetExam.paperSets || [];
        const useDistribution = distributePaperSets && availableSets.length > 0;
        const examAssignments: Prisma.StudentExamCreateManyInput[] = createdStudents.map(
          (stu, idx) => ({
            tenantId,
            examId: targetExam!.id,
            studentId: stu.id,
            paperSetId: useDistribution
              ? availableSets[idx % availableSets.length].id
              : null,
            status: 'ASSIGNED',
          })
        );
        await tx.studentExam.createMany({
          data: examAssignments,
          skipDuplicates: true,
        });
        assignedToExamCount = createdStudents.length;
      }

      await tx.auditLog.create({
        data: {
          tenantId,
          action: isExpoCandidate
            ? 'EXPO_CANDIDATES_IMPORTED'
            : 'STUDENT_BULK_IMPORTED',
          resource: isExpoCandidate ? 'StudentExam' : 'Student',
          details: {
            recordType,
            expoCampaign: isExpoCandidate ? expoCampaign || sourceLabel : null,
            importedCount: createdStudents.length,
            skippedCount: errors.length,
            sourceLabel,
            assignedToExamId: targetExam?.id || null,
            assignedToExamCount,
            importedBy: actorName,
          },
        },
      });

      const sectionLabelById = new Map(
        Array.from(sectionCache.values()).map((meta) => [
          meta.sectionId,
          { className: meta.className, sectionName: meta.sectionName },
        ])
      );

      return {
        success: true,
        recordType,
        importedCount: createdStudents.length,
        skippedCount: errors.length,
        assignedToExamCount,
        examTitle: targetExam?.title || null,
        syncedClasses: Array.from(sectionCache.values()).map((meta) => ({
          classId: meta.classId,
          className: meta.className,
          sectionId: meta.sectionId,
          sectionName: meta.sectionName,
        })),
        importedStudents: createdStudents.map((stu) => {
          const meta = sectionLabelById.get(stu.sectionId);
          return {
            id: stu.id,
            admissionNo: stu.admissionNo,
            rollNo: stu.rollNo,
            name: `${stu.firstName} ${stu.lastName}`.trim(),
            className: meta?.className || '',
            sectionName: meta?.sectionName || '',
          };
        }),
        errors,
      };
    },
    { maxWait: 10000, timeout: 60000 }
  );

  if (result.importedCount > 0) {
    const batchStamp = Date.now();
    void notifications?.emit({
      eventKey: 'STUDENT_DIRECT_ENROLLED',
      tenantId,
      idempotencyKey: `${isExpoCandidate ? 'EXPO_IMPORT' : 'STUDENT_BULK'}:${tenantId}:${batchStamp}:${result.importedCount}`,
      title: isExpoCandidate
        ? `Expo Candidates Imported: ${result.importedCount} Candidate(s)`
        : `Bulk Import Complete: ${result.importedCount} Student(s) Enrolled`,
      summary: result.examTitle
        ? `${result.importedCount} ${isExpoCandidate ? 'Expo candidate(s)' : 'student(s)'} imported via ${sourceLabel} and assigned to exam "${result.examTitle}".`
        : `${result.importedCount} ${isExpoCandidate ? 'Expo candidate(s)' : 'student(s)'} imported cleanly via ${sourceLabel}.`,
      actorName,
      audiences: ['SCHOOL_ADMIN'],
      details: [
        { label: 'Record Type', value: isExpoCandidate ? 'Expo / Exam Candidate' : 'Enrolled Student' },
        { label: 'Imported Count', value: String(result.importedCount) },
        { label: 'Skipped / Errors', value: String(result.skippedCount) },
        { label: 'Source', value: sourceLabel },
        ...(result.examTitle
          ? [
              { label: 'Assigned Exam', value: result.examTitle },
              { label: 'Exam Assigned Count', value: String(result.assignedToExamCount) },
            ]
          : []),
      ],
      ctaLabel: result.examTitle ? 'Open OMR Generator' : 'View Student Directory',
      ctaPath: result.examTitle ? '/examination/omr-generator' : '/academics/students',
    });
  }

  return result;
}

