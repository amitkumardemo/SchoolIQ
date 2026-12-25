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
  fatherPhone?: string;
  motherPhone?: string;
  mobile?: string;
  phone?: string;
  guardianEmail?: string;
  fatherEmail?: string;
  motherEmail?: string;
  email?: string;
  admissionNo?: string;
  rollNo?: string;
  gender?: string;
  dateOfBirth?: string;
  dob?: string;
  admissionDate?: string;
  measurementDate?: string;
  houseName?: string;
  category?: string;
  caste?: string;
  religion?: string;
  bloodGroup?: string;
  aadhaarNo?: string;
  penNo?: string;
  weightKg?: string | number;
  heightCm?: string | number;
  routeList?: string;
  pickupPoint?: string;
  address?: string;
  discountAmt?: string | number;
  rteStatus?: string;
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
  updateExisting?: boolean;
  sourceLabel?: string;
  recordType?: StudentRecordType;
  expoCampaign?: string;
}

const MAX_BULK_IMPORT_ROWS = 1500;

function normalizeClassLabel(raw: string): string {
  const clean = String(raw || '').replace(/\s+/g, ' ').trim();
  return clean.replace(/^(\d+)\s+(st|nd|rd|th)$/i, (_, num, suf) => `${num}${suf.toLowerCase()}`);
}

function parseFlexibleDate(raw?: string | null, fallback?: Date): Date | null | 'INVALID' {
  const value = String(raw || '').trim();
  if (!value) return fallback ?? null;
  if (/^00\d{2}-\d{2}-\d{2}$/.test(value)) {
    const fixed = `20${value.slice(2)}`;
    const d = new Date(`${fixed}T00:00:00.000Z`);
    return Number.isNaN(d.getTime()) ? 'INVALID' : d;
  }
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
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
  const slashMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(value);
  if (slashMatch) {
    const a = Number(slashMatch[1]);
    const b = Number(slashMatch[2]);
    const year = Number(slashMatch[3]);
    const day = a > 12 ? a : b > 12 ? b : a;
    const month = a > 12 ? b : b > 12 ? a : b;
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

function normalizeCasteAndCategory(
  rawCaste?: string | null,
  rawCategory?: string | null
): { caste: string | null; category: string | null } {
  const casteClean = String(rawCaste || '').replace(/\s+/g, '').trim() || null;
  const catClean = String(rawCategory || '').trim() || null;
  if (catClean) return { caste: casteClean, category: catClean };
  if (!casteClean) return { caste: null, category: null };
  const upper = casteClean.toUpperCase();
  if (upper === 'GEN' || upper === 'GENERAL') return { caste: 'GEN', category: 'GENERAL' };
  if (upper === 'STSC' || upper === 'SC' || upper === 'ST') return { caste: upper, category: 'SC' };
  if (upper === 'BC-A' || upper === 'BCA') return { caste: 'BC-A', category: 'OBC' };
  if (upper === 'BC-B' || upper === 'BCB') return { caste: 'BC-B', category: 'OBC' };
  if (upper === 'OBC') return { caste: 'OBC', category: 'OBC' };
  return { caste: casteClean, category: 'GENERAL' };
}

function toOptionalNumber(raw?: string | number | null): number | null {
  if (raw === undefined || raw === null || raw === '') return null;
  const num = Number(String(raw).replace(/,/g, '').trim());
  return Number.isFinite(num) ? num : null;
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
  const updateExisting = Boolean(body?.updateExisting) && !isExpoCandidate;

  const defaultClassName = normalizeClassLabel(String(body?.defaultClassName || ''));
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
          : 'Excel / CSV Bulk Student Upload')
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

      // Pre-fetch existing admission numbers supplied explicitly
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
              select: { id: true, admissionNo: true, extendedProfile: true },
            })
          : [];
      const existingByAdmKey = new Map(
        existingStudents.map((s) => [s.admissionNo.trim().toUpperCase(), s])
      );
      const batchSeenAdmNos = new Set<string>();

      const errors: Array<{
        rowNumber: number;
        studentName: string;
        admissionNo?: string;
        reason: string;
      }> = [];

      interface PreparedRow {
        rowNumber: number;
        studentName: string;
        firstName: string;
        lastName: string;
        className: string;
        sectionName: string;
        fatherName: string;
        motherName: string;
        guardianMobile: string;
        motherPhone: string;
        guardianEmail: string | null;
        motherEmail: string | null;
        explicitAdmNo: string;
        existingStudentId: string | null;
        existingExtendedProfile: Record<string, any>;
        rollNo: string | null;
        gender: 'MALE' | 'FEMALE' | 'OTHER';
        dateOfBirth: Date;
        admissionDate: Date | null;
        measurementDate: string | null;
        houseName: string | null;
        category: string | null;
        caste: string | null;
        religion: string | null;
        bloodGroup: string | null;
        aadhaarNo: string | null;
        penNo: string | null;
        weightKg: number | null;
        heightCm: number | null;
        routeList: string;
        pickupPoint: string;
        address: string;
        discountAmt: number | null;
        rteStatus: string | null;
        externalSchoolName: string | null;
        registrationType: string;
      }

      const preparedNewRows: PreparedRow[] = [];
      const preparedUpdateRows: PreparedRow[] = [];

      for (let i = 0; i < rawRows.length; i += 1) {
        const row = rawRows[i] || {};
        const rowNumber = i + 1;
        const explicitFirst = String(row.firstName || '').trim();
        const explicitLast = String(row.lastName || '').trim();
        const combinedName = String(
          row.studentName ||
            row.name ||
            `${explicitFirst} ${explicitLast}`
        ).trim();
        const className = normalizeClassLabel(
          String(row.className || effectiveDefaultClass)
        );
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

        let existingMatch: { id: string; admissionNo: string; extendedProfile: any } | null = null;
        if (explicitAdmNo) {
          const key = explicitAdmNo.toUpperCase();
          if (batchSeenAdmNos.has(key)) {
            errors.push({
              rowNumber,
              studentName: combinedName,
              admissionNo: explicitAdmNo,
              reason: `Duplicate Admission No. "${explicitAdmNo}" inside uploaded sheet.`,
            });
            continue;
          }
          batchSeenAdmNos.add(key);

          const found = existingByAdmKey.get(key);
          if (found) {
            if (!updateExisting) {
              errors.push({
                rowNumber,
                studentName: combinedName,
                admissionNo: explicitAdmNo,
                reason: `Admission No. "${explicitAdmNo}" already exists in school.`,
              });
              continue;
            }
            existingMatch = found;
          }
        }

        const parsedDob = parseFlexibleDate(row.dateOfBirth || row.dob, new Date('2015-01-01'));
        if (parsedDob === 'INVALID' || !parsedDob) {
          errors.push({
            rowNumber,
            studentName: combinedName,
            admissionNo: explicitAdmNo || undefined,
            reason: `Invalid Date of Birth "${row.dateOfBirth || row.dob}". Use YYYY-MM-DD or DD/MM/YYYY.`,
          });
          continue;
        }

        const parsedAdmDate = parseFlexibleDate(row.admissionDate, undefined);
        const parsedMeasDate = parseFlexibleDate(row.measurementDate, undefined);

        const nameParts =
          explicitLast
            ? { firstName: explicitFirst || combinedName, lastName: explicitLast }
            : splitFullName(combinedName);

        const { caste, category } = normalizeCasteAndCategory(row.caste, row.category);
        const mobileRaw = String(
          row.guardianMobile || row.fatherPhone || row.mobile || row.phone || 'Not Provided'
        ).trim() || 'Not Provided';
        const motherPhone = String(row.motherPhone || mobileRaw).trim() || mobileRaw;
        const primaryEmail =
          String(row.fatherEmail || row.guardianEmail || row.email || '').trim() || null;
        const motherEmail = String(row.motherEmail || '').trim() || null;
        const routeList = String(row.routeList || '').trim();
        const address = String(row.address || '').replace(/\s+/g, ' ').trim();

        const item: PreparedRow = {
          rowNumber,
          studentName: combinedName,
          firstName: nameParts.firstName,
          lastName: nameParts.lastName,
          className,
          sectionName,
          fatherName:
            String(row.fatherName || row.guardianName || 'Parent / Guardian').trim() ||
            'Parent / Guardian',
          motherName: String(row.motherName || '').trim(),
          guardianMobile: mobileRaw,
          motherPhone,
          guardianEmail: primaryEmail,
          motherEmail,
          explicitAdmNo,
          existingStudentId: existingMatch?.id || null,
          existingExtendedProfile:
            existingMatch?.extendedProfile &&
            typeof existingMatch.extendedProfile === 'object'
              ? (existingMatch.extendedProfile as Record<string, any>)
              : {},
          rollNo: String(row.rollNo || '').trim() || null,
          gender: normalizeImportedGender(row.gender),
          dateOfBirth: parsedDob,
          admissionDate:
            parsedAdmDate && parsedAdmDate !== 'INVALID' ? parsedAdmDate : null,
          measurementDate:
            parsedMeasDate && parsedMeasDate !== 'INVALID'
              ? parsedMeasDate.toISOString().slice(0, 10)
              : null,
          houseName: String(row.houseName || '').trim() || null,
          category,
          caste,
          religion: String(row.religion || '').trim() || null,
          bloodGroup: String(row.bloodGroup || '').trim() || null,
          aadhaarNo: String(row.aadhaarNo || '').trim() || null,
          penNo: String(row.penNo || '').trim() || null,
          weightKg: toOptionalNumber(row.weightKg),
          heightCm: toOptionalNumber(row.heightCm),
          routeList,
          pickupPoint: String(row.pickupPoint || '').trim(),
          address,
          discountAmt: toOptionalNumber(row.discountAmt),
          rteStatus: String(row.rteStatus || '').trim() || null,
          externalSchoolName:
            String(row.externalSchoolName || '').trim() || defaultExternalSchool,
          registrationType:
            String(row.registrationType || sourceLabel).trim() || sourceLabel,
        };

        if (existingMatch) preparedUpdateRows.push(item);
        else preparedNewRows.push(item);
      }

      const allPrepared = [...preparedNewRows, ...preparedUpdateRows];
      if (allPrepared.length === 0) {
        return {
          success: true,
          recordType,
          importedCount: 0,
          updatedCount: 0,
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
      for (const item of allPrepared) {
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

      // Generate collision-free Admission Numbers for rows missing explicitAdmNo
      const rowsNeedingAdmNo = preparedNewRows.filter((r) => !r.explicitAdmNo);
      const autoAdmNos: string[] = [];
      const usedAutoCheck = new Set<string>(batchSeenAdmNos);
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
            if (!collidingSet.has(key) && !usedAutoCheck.has(key)) {
              usedAutoCheck.add(key);
              autoAdmNos.push(cand);
            }
          }
        }
      }

      let autoIdx = 0;
      const resolvedAdmByRow = new Map<number, string>();
      let createdStudents: Array<{
        id: string;
        admissionNo: string;
        firstName: string;
        lastName: string;
        rollNo: string | null;
        sectionId: string;
      }> = [];

      if (preparedNewRows.length > 0) {
        const studentCreatePayloads: Prisma.StudentCreateManyInput[] = preparedNewRows.map(
          (item) => {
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
              admissionDate: item.admissionDate ?? new Date(),
              category: item.category,
              caste: item.caste,
              religion: item.religion,
              bloodGroup: item.bloodGroup,
              aadhaarNo: item.aadhaarNo,
              penNo: item.penNo,
              nationality: 'Indian',
              houseName: item.houseName,
              transportOpted: Boolean(item.routeList),
              extendedProfile: {
                registrationType: item.registrationType,
                recordType,
                expoCampaign: isExpoCandidate ? expoCampaign || sourceLabel : null,
                externalSchoolName: item.externalSchoolName,
                bulkImportSource: sourceLabel,
                importedBy: actorName,
                ...(item.weightKg !== null ? { weightKg: item.weightKg } : {}),
                ...(item.heightCm !== null ? { heightCm: item.heightCm } : {}),
                ...(item.measurementDate ? { measurementDate: item.measurementDate } : {}),
                ...(item.routeList ? { routeList: item.routeList } : {}),
                ...(item.pickupPoint ? { pickupPoint: item.pickupPoint } : {}),
                ...(item.address
                  ? { presentAddress: item.address, permanentAddress: item.address }
                  : {}),
                ...(item.discountAmt !== null ? { discountAmt: item.discountAmt } : {}),
                ...(item.rteStatus ? { rteStatus: item.rteStatus } : {}),
              } as Prisma.InputJsonValue,
              qrTokenHash: buildStudentQrTokenHash(tenantId, admissionNo),
              status: 'ACTIVE',
            };
          }
        );

        createdStudents = await tx.student.createManyAndReturn({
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
        for (const item of preparedNewRows) {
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
              phone: item.motherPhone,
              email: item.motherEmail,
              isPrimary: false,
              whatsappAlert: true,
            });
          }
        }

        if (guardianPayloads.length > 0) {
          await tx.guardian.createMany({ data: guardianPayloads });
        }
      }

      // Handle updates for existing students when updateExisting = true
      const updatedStudents: typeof createdStudents = [];
      for (const item of preparedUpdateRows) {
        if (!item.existingStudentId) continue;
        const secMeta = sectionCache.get(
          `${item.className.toLowerCase()}::${item.sectionName.toLowerCase()}`
        )!;
        const mergedExtended: Record<string, any> = {
          ...item.existingExtendedProfile,
          ...(item.weightKg !== null ? { weightKg: item.weightKg } : {}),
          ...(item.heightCm !== null ? { heightCm: item.heightCm } : {}),
          ...(item.measurementDate ? { measurementDate: item.measurementDate } : {}),
          ...(item.routeList ? { routeList: item.routeList } : {}),
          ...(item.pickupPoint ? { pickupPoint: item.pickupPoint } : {}),
          ...(item.address
            ? { presentAddress: item.address, permanentAddress: item.address }
            : {}),
          ...(item.discountAmt !== null ? { discountAmt: item.discountAmt } : {}),
          ...(item.rteStatus ? { rteStatus: item.rteStatus } : {}),
          lastBulkUpdatedBy: actorName,
          lastBulkUpdatedAt: new Date().toISOString(),
        };

        const updated = await tx.student.update({
          where: { id: item.existingStudentId },
          data: {
            sectionId: secMeta.sectionId,
            rollNo: item.rollNo ?? undefined,
            firstName: item.firstName,
            lastName: item.lastName,
            gender: item.gender,
            dateOfBirth: item.dateOfBirth,
            ...(item.admissionDate ? { admissionDate: item.admissionDate } : {}),
            ...(item.category ? { category: item.category } : {}),
            ...(item.caste ? { caste: item.caste } : {}),
            ...(item.religion ? { religion: item.religion } : {}),
            ...(item.bloodGroup ? { bloodGroup: item.bloodGroup } : {}),
            ...(item.aadhaarNo ? { aadhaarNo: item.aadhaarNo } : {}),
            ...(item.penNo ? { penNo: item.penNo } : {}),
            ...(item.houseName ? { houseName: item.houseName } : {}),
            ...(item.routeList ? { transportOpted: true } : {}),
            extendedProfile: mergedExtended as Prisma.InputJsonValue,
          },
          select: {
            id: true,
            admissionNo: true,
            firstName: true,
            lastName: true,
            rollNo: true,
            sectionId: true,
          },
        });
        updatedStudents.push(updated);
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
            updatedCount: updatedStudents.length,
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

      const combinedImported = [...createdStudents, ...updatedStudents];

      return {
        success: true,
        recordType,
        importedCount: createdStudents.length,
        updatedCount: updatedStudents.length,
        skippedCount: errors.length,
        assignedToExamCount,
        examTitle: targetExam?.title || null,
        syncedClasses: Array.from(sectionCache.values()).map((meta) => ({
          classId: meta.classId,
          className: meta.className,
          sectionId: meta.sectionId,
          sectionName: meta.sectionName,
        })),
        importedStudents: combinedImported.map((stu) => {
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

  if (result.importedCount > 0 || (result.updatedCount ?? 0) > 0) {
    const batchStamp = Date.now();
    void notifications?.emit({
      eventKey: 'STUDENT_DIRECT_ENROLLED',
      tenantId,
      idempotencyKey: `${isExpoCandidate ? 'EXPO_IMPORT' : 'STUDENT_BULK'}:${tenantId}:${batchStamp}:${result.importedCount}:${result.updatedCount ?? 0}`,
      title: isExpoCandidate
        ? `Expo Candidates Imported: ${result.importedCount} Candidate(s)`
        : `Bulk Upload Complete: ${result.importedCount} Enrolled${result.updatedCount ? `, ${result.updatedCount} Updated` : ''}`,
      summary: result.examTitle
        ? `${result.importedCount} ${isExpoCandidate ? 'Expo candidate(s)' : 'student(s)'} imported via ${sourceLabel} and assigned to exam "${result.examTitle}".`
        : `${result.importedCount} new student(s)${result.updatedCount ? ` and ${result.updatedCount} updated` : ''} processed cleanly via ${sourceLabel}.`,
      actorName,
      audiences: ['SCHOOL_ADMIN'],
      details: [
        { label: 'Record Type', value: isExpoCandidate ? 'Expo / Exam Candidate' : 'Enrolled Student' },
        { label: 'Imported Count', value: String(result.importedCount) },
        ...(result.updatedCount ? [{ label: 'Updated Count', value: String(result.updatedCount) }] : []),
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
      ctaPath: result.examTitle ? '/examination/omr-generator' : '/students',
    });
  }

  return result;
}
