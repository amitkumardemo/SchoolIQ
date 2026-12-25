import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ApplicationStatus, Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  buildStudentQrTokenHash,
  generateCollisionFreeAdmissionNo,
  resolveOrCreateBranchAndSession,
  resolveOrCreateClassAndSection,
  sanitizeMediaUrl,
  splitFullName,
} from './student-enrollment.helper.js';
import { EmailNotificationService } from '../notifications/email-notification.service.js';
import { EmailProviderService } from '../notifications/email-provider.service.js';
import {
  executeStudentBulkImport,
  type BulkImportStudentRowInput,
  type BulkImportStudentsDto,
} from './student-bulk-import.helper.js';

export type { BulkImportStudentRowInput, BulkImportStudentsDto };

@Injectable()
export class SchoolStudentsService {
  private async upsertCredentialAccount(userId: string, passwordHash: string) {
    const existing = await this.prisma.account.findFirst({
      where: { userId, providerId: 'credential' },
      select: { id: true },
    });
    if (existing) {
      await this.prisma.account.update({
        where: { id: existing.id },
        data: { password: passwordHash },
      });
    } else {
      await this.prisma.account.create({
        data: {
          userId,
          accountId: userId,
          providerId: 'credential',
          password: passwordHash,
        },
      });
    }
  }
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notifications?: EmailNotificationService,
    @Optional() private readonly emailProvider?: EmailProviderService
  ) { }

  async getRegistrationMeta(tenantId: string) {
    const [tenant, branches, sessions, classes, students, sectionRecordCounts] = await Promise.all([
      this.prisma.tenant.findUnique({
        where: { id: tenantId },
        select: {
          id: true,
          name: true,
          schoolCode: true,
          affiliationBoard: true,
          city: true,
          state: true,
          systemSettings: true,
        },
      }),
      this.prisma.branch.findMany({
        where: { tenantId },
        orderBy: [{ isMain: 'desc' }, { name: 'asc' }],
        select: { id: true, name: true, code: true, isMain: true },
      }),
      this.prisma.academicSession.findMany({
        where: { tenantId },
        orderBy: [{ isCurrent: 'desc' }, { startDate: 'desc' }],
        select: { id: true, name: true, isCurrent: true },
      }),
      this.prisma.class.findMany({
        where: { tenantId },
        orderBy: [{ numericGrade: 'asc' }, { name: 'asc' }],
        include: {
          sections: {
            orderBy: { name: 'asc' },
            select: { id: true, name: true },
          },
        },
      }),
      this.prisma.student.findMany({
        where: { tenantId, recordType: 'REGULAR' },
        orderBy: { createdAt: 'desc' },
        select: {
          admissionNo: true,
          houseName: true,
          board: true,
          extendedProfile: true,
        },
      }),
      typeof this.prisma.student?.groupBy === 'function'
        ? this.prisma.student.groupBy({
            by: ['sectionId', 'recordType'],
            where: { tenantId },
            _count: { _all: true },
          })
        : Promise.resolve([]),
    ]);

    if (!tenant) {
      throw new NotFoundException('School tenant not found.');
    }

    const activeSession = sessions.find((s) => s.isCurrent) || sessions[0];
    const year = new Date().getUTCFullYear();
    const defaultSessionName = activeSession?.name || `${year}-${year + 1}`;
    const lastAdmissionNo = students[0]?.admissionNo || null;

    const countsBySection = new Map<string, { regular: number; examCandidate: number }>();
    for (const row of sectionRecordCounts) {
      const prev = countsBySection.get(row.sectionId) || { regular: 0, examCandidate: 0 };
      if (row.recordType === 'EXAM_CANDIDATE') prev.examCandidate += row._count._all;
      else prev.regular += row._count._all;
      countsBySection.set(row.sectionId, prev);
    }

    const settings =
      tenant.systemSettings && typeof tenant.systemSettings === 'object'
        ? (tenant.systemSettings as Record<string, any>)
        : {};
    const erp =
      settings.academicsErp && typeof settings.academicsErp === 'object'
        ? (settings.academicsErp as Record<string, any>)
        : {};
    const deletedClassIds = new Set<string>(
      Array.isArray(erp.deletedClasses)
        ? erp.deletedClasses.map((d: any) => String(d?.id || ''))
        : []
    );
    const hiddenSectionIds = new Set<string>(
      Array.isArray(erp.hiddenSectionIds) ? erp.hiddenSectionIds.map(String) : []
    );

    const visibleClasses = classes
      .map((c) => {
        const secs = c.sections
          .map((s) => {
            const cMap = countsBySection.get(s.id) || { regular: 0, examCandidate: 0 };
            return {
              id: s.id,
              name: s.name,
              regularStudentCount: cMap.regular,
              examCandidateCount: cMap.examCandidate,
              hidden: hiddenSectionIds.has(s.id),
            };
          })
          .filter((s) => !s.hidden || s.regularStudentCount > 0);
        const regularStudentCount = secs.reduce((acc, s) => acc + s.regularStudentCount, 0);
        const examCandidateCount = secs.reduce((acc, s) => acc + s.examCandidateCount, 0);
        return {
          id: c.id,
          name: c.name,
          numericGrade: c.numericGrade,
          academicSessionId: c.academicSessionId,
          regularStudentCount,
          examCandidateCount,
          sections: secs.map(({ hidden: _h, ...rest }) => rest),
          deleted: deletedClassIds.has(c.id),
        };
      })
      .filter(
        (c) =>
          c.sections.length > 0 && (!c.deleted || c.regularStudentCount > 0)
      )
      .map(({ deleted: _d, ...rest }) => rest);

    // Derive distinct custom suggestions strictly from this tenant's own existing regular/configured records
    const regularOrConfiguredClasses = visibleClasses.filter(
      (c) => c.regularStudentCount > 0 || c.examCandidateCount === 0
    );
    const suggestionClassSource =
      regularOrConfiguredClasses.length > 0 ? regularOrConfiguredClasses : visibleClasses;
    const classNames = Array.from(new Set(suggestionClassSource.map((c) => c.name).filter(Boolean)));
    const sectionNames = Array.from(
      new Set(
        suggestionClassSource
          .flatMap((c) => c.sections.map((s) => s.name))
          .filter(Boolean)
      )
    );
    const houses = Array.from(
      new Set(students.map((s) => s.houseName?.trim()).filter((v): v is string => Boolean(v)))
    );
    const transportAreas = Array.from(
      new Set(
        students
          .map((s) => {
            const ext = s.extendedProfile as Record<string, any> | null;
            return typeof ext?.transport?.area === 'string' ? ext.transport.area.trim() : '';
          })
          .filter(Boolean)
      )
    );
    const transportRoutes = Array.from(
      new Set(
        students
          .map((s) => {
            const ext = s.extendedProfile as Record<string, any> | null;
            return typeof ext?.transport?.route === 'string' ? ext.transport.route.trim() : '';
          })
          .filter(Boolean)
      )
    );

    const existingSet = new Set(students.map((s) => s.admissionNo));
    let seq = students.length + 1;
    let nextSuggestedAdmissionNo = `ADM-${year}-${String(seq).padStart(4, '0')}`;
    while (existingSet.has(nextSuggestedAdmissionNo)) {
      seq += 1;
      nextSuggestedAdmissionNo = `ADM-${year}-${String(seq).padStart(4, '0')}`;
    }

    return {
      success: true,
      school: {
        id: tenant.id,
        name: tenant.name,
        schoolCode: tenant.schoolCode,
        board: tenant.affiliationBoard,
        city: tenant.city,
        state: tenant.state,
      },
      branches,
      academicSessions: sessions,
      activeSessionName: defaultSessionName,
      totalStudents: students.length,
      lastAdmissionNo,
      nextSuggestedAdmissionNo,
      classes: visibleClasses,
      suggestions: {
        classes: classNames,
        sections: sectionNames,
        houses,
        transportAreas,
        transportRoutes,
      },
    };
  }

  async directAdmission(tenantId: string, body: any, actorName: string) {
    const studentName = (body?.studentName || body?.name || '').trim();
    const fatherName = (body?.fatherName || body?.fName || '').trim();
    const guardianMobile = (body?.guardianMobile || body?.guardianMob || '').trim();
    const className = (body?.className || body?.classCourse || '').trim();
    const sectionName = (body?.sectionName || body?.section || 'A').trim() || 'A';

    if (!studentName) {
      throw new BadRequestException('Student full name is required.');
    }
    if (!fatherName) {
      throw new BadRequestException("Father's / Guardian name is required.");
    }
    if (!guardianMobile) {
      throw new BadRequestException('Guardian primary mobile number is required.');
    }
    if (!className) {
      throw new BadRequestException('Class / Course name is required.');
    }

    const dobInput = (body?.dateOfBirth || body?.dob || '').trim();
    const parsedDob = dobInput ? new Date(dobInput) : new Date('2018-01-01');
    if (Number.isNaN(parsedDob.getTime())) {
      throw new BadRequestException('Invalid date of birth format.');
    }

    const { firstName, lastName } = splitFullName(studentName);
    const preferredAdmNo = (body?.admissionNo || '').trim();
    const enquiryIdInput = (body?.enquiryId || '').trim() || null;

    const enrolled = await this.prisma.$transaction(
      async (tx) => {
        if (preferredAdmNo) {
          const duplicate = await tx.student.findUnique({
            where: {
              tenantId_admissionNo: {
                tenantId,
                admissionNo: preferredAdmNo,
              },
            },
            select: { id: true },
          });
          if (duplicate) {
            throw new ConflictException(
              `Admission number "${preferredAdmNo}" is already assigned to another student in this school.`
            );
          }
        }

        let existingEnquiry: {
          id: string;
          application: { id: string; studentPhotoUrl: string | null } | null;
        } | null = null;
        if (enquiryIdInput) {
          existingEnquiry = await tx.enquiry.findFirst({
            where: { id: enquiryIdInput, tenantId },
            select: {
              id: true,
              application: {
                select: { id: true, studentPhotoUrl: true },
              },
            },
          });

          if (!existingEnquiry) {
            throw new NotFoundException(
              `Enquiry "${enquiryIdInput}" does not belong to this school.`
            );
          }
        }

        const { branch, session } = await resolveOrCreateBranchAndSession(tx, tenantId, {
          branchName: body?.branchName || body?.schoolCollege,
          academicSessionId: body?.academicSessionId,
          sessionName: body?.sessionName || body?.session,
        });

        const { classRow, sectionRow } = await resolveOrCreateClassAndSection(
          tx,
          tenantId,
          branch.id,
          session.id,
          className,
          sectionName,
          body?.stream || null
        );

        const admissionNo = await generateCollisionFreeAdmissionNo(tx, tenantId, preferredAdmNo);
        const qrTokenHash = buildStudentQrTokenHash(tenantId, admissionNo);
        const cleanPhotoUrl = sanitizeMediaUrl(body?.photoUrl || body?.studentPhotoUrl);

        let admissionDateParsed: Date | null = null;
        if (body?.regDate || body?.admissionDate) {
          const d = new Date(body.regDate || body.admissionDate);
          if (!Number.isNaN(d.getTime())) {
            admissionDateParsed = d;
          }
        }

        const transportOpted = Boolean(body?.isTransportRequired ?? body?.transportOpted);
        const extendedProfile: Record<string, any> = {
          registrationType: body?.registrationType || 'Direct Admission',
          enquiryType: body?.enquiryType || 'Walk-in',
          birthPlace: body?.birthPlace || '',
          isCwsn: Boolean(body?.isCwsn),
          cwsnDisabilityType: body?.cwsnDisabilityType || 'None',
          isMigration: Boolean(body?.isMigration),
          isLateralEntry: Boolean(body?.isLateralEntry),
          isProvisional: Boolean(body?.isProvisional),
          transport: transportOpted
            ? {
              area: (body?.transportArea || '').trim(),
              route: (body?.transportRoute || '').trim(),
              busNo: (body?.busNo || '').trim(),
              busStop: (body?.busStop || '').trim(),
              chargePerMonth: (body?.chargePerMonth || '').trim(),
              months: body?.transportMonths || {},
            }
            : null,
          presentAddress: body?.presentAddress || null,
          permanentAddress: body?.permanentAddress || null,
          parentDetails: body?.parentDetails || null,
          previousAcademic: body?.previousAcademic || null,
          medical: body?.medical || null,
          siblingIds: Array.isArray(body?.siblingIds) ? body.siblingIds : [],
          documents: Array.isArray(body?.documents) ? body.documents : [],
          referredBy: body?.referredBy || null,
        };

        const student = await tx.student.create({
          data: {
            tenantId,
            sectionId: sectionRow.id,
            admissionNo,
            rollNo: body?.rollNo?.trim() || null,
            firstName,
            lastName,
            gender: (body?.gender || 'MALE').trim().toUpperCase(),
            dateOfBirth: parsedDob,
            bloodGroup: body?.bloodGroup?.trim() || null,
            photoUrl: cleanPhotoUrl,
            admissionDate: admissionDateParsed || new Date(),
            category: body?.category?.trim() || null,
            religion: body?.religion?.trim() || null,
            caste: body?.caste?.trim() || null,
            nationality: body?.nationality?.trim() || 'Indian',
            aadhaarNo: body?.aadhaarNo?.trim() || null,
            apaarId: body?.apaarId?.trim() || null,
            penNo: body?.penNo?.trim() || null,
            srnNo: body?.srnNo?.trim() || null,
            familyId: body?.familyId?.trim() || null,
            houseName: body?.house?.trim() || body?.houseName?.trim() || null,
            houseRole: body?.houseRole?.trim() || null,
            board: body?.board?.trim() || null,
            stream: body?.stream?.trim() || null,
            optionalSubject: body?.optionalSubject?.trim() || null,
            secondLanguage: body?.secondLanguage?.trim() || null,
            thirdLanguage: body?.thirdLanguage?.trim() || null,
            transportOpted,
            extendedProfile: extendedProfile as Prisma.InputJsonValue,
            qrTokenHash,
            status: 'ACTIVE',
          },
        });

        await tx.guardian.create({
          data: {
            tenantId,
            studentId: student.id,
            relation: 'FATHER',
            fullName: fatherName,
            phone: guardianMobile,
            email: body?.email?.trim() || body?.fatherEmail?.trim() || null,
            isPrimary: true,
            whatsappAlert: true,
          },
        });

        const motherName = (body?.motherName || body?.mName || '').trim();
        const motherPhone = (body?.motherMobile || '').trim() || guardianMobile;
        if (motherName) {
          await tx.guardian.create({
            data: {
              tenantId,
              studentId: student.id,
              relation: 'MOTHER',
              fullName: motherName,
              phone: motherPhone,
              email: body?.motherEmail?.trim() || null,
              isPrimary: false,
              whatsappAlert: true,
            },
          });
        }

        // If converting an existing Admissions CRM Enquiry, keep CRM state in sync
        if (existingEnquiry) {
          if (existingEnquiry.application) {
            await tx.admissionApplication.update({
              where: { id: existingEnquiry.application.id },
              data: {
                status: ApplicationStatus.ENROLLED,
                enrolledStudentId: student.id,
                enrolledAt: new Date(),
                assignedSectionName: sectionRow.name,
                studentPhotoUrl: cleanPhotoUrl || existingEnquiry.application.studentPhotoUrl,
                reviewedBy: actorName,
              },
            });
          } else {
            const appCount = await tx.admissionApplication.count({ where: { tenantId } });
            const yr = new Date().getUTCFullYear();
            const appNum = `APP-${yr}-${String(appCount + 1).padStart(4, '0')}`;
            await tx.admissionApplication.create({
              data: {
                tenantId,
                applicationNumber: appNum,
                enquiryId: existingEnquiry.id,
                academicSessionId: session.id,
                studentFirstName: firstName,
                studentLastName: lastName,
                dateOfBirth: parsedDob,
                gender: (body?.gender || 'Male').trim(),
                bloodGroup: body?.bloodGroup?.trim() || null,
                nationality: body?.nationality?.trim() || 'Indian',
                applyingForClass: classRow.name,
                previousSchool: body?.previousAcademic?.previousSchool || null,
                previousClass: body?.previousAcademic?.previousClass || null,
                category: body?.category?.trim() || 'General',
                studentPhotoUrl: cleanPhotoUrl,
                fatherName,
                fatherMobile: guardianMobile,
                fatherEmail: body?.email?.trim() || null,
                fatherOccupation: body?.parentDetails?.fatherOccupation || null,
                motherName: motherName || 'Not Specified',
                motherMobile: body?.motherMobile?.trim() || null,
                residentialAddress: body?.presentAddress?.address || 'On File',
                city: body?.presentAddress?.city || '-',
                state: body?.presentAddress?.state || '-',
                postalCode: body?.presentAddress?.pinCode || '-',
                documents: (extendedProfile.documents || []) as Prisma.InputJsonValue,
                status: ApplicationStatus.ENROLLED,
                reviewedBy: actorName,
                assignedSectionName: sectionRow.name,
                enrolledStudentId: student.id,
                enrolledAt: new Date(),
              },
            });
          }

          await tx.enquiry.update({
            where: { id: existingEnquiry.id },
            data: {
              pipelineStage: 'ADMITTED',
              status: 'ADMITTED',
            },
          });
        }

        await tx.auditLog.create({
          data: {
            tenantId,
            action: 'STUDENT_DIRECT_ENROLLED',
            resource: 'Student',
            details: {
              studentId: student.id,
              admissionNo,
              class: classRow.name,
              section: sectionRow.name,
              house: student.houseName,
              transportOpted,
              convertedFromEnquiryId: enquiryIdInput,
              photoUrlUploaded: Boolean(cleanPhotoUrl),
              enrolledBy: actorName,
            },
          },
        });

        return {
          success: true,
          message: `${firstName} ${lastName} admitted cleanly into ${classRow.name} - ${sectionRow.name} (${admissionNo}).`,
          student: {
            ...student,
            name: `${firstName} ${lastName}`.trim(),
            className: classRow.name,
            sectionName: sectionRow.name,
            sessionName: session.name,
            qrTokenIssued: true,
          },
        };
      },
      { maxWait: 10000, timeout: 30000 }
    );

    const guardianEmail = String(
      body?.parentPortalEmail ||
        body?.email ||
        body?.fatherEmail ||
        body?.guardianEmail ||
        body?.motherEmail ||
        ''
    )
      .trim()
      .toLowerCase();

    let parentPortal: {
      created: boolean;
      email: string;
      password: string;
      emailSent: boolean;
      reason?: string;
    } | null = null;

    if (guardianEmail && guardianEmail.includes('@') && body?.createParentAccount !== false) {
      const rawPassword =
        String(body?.parentPassword || '').trim() ||
        `Parent@${enrolled.student.admissionNo.replace(/[^a-zA-Z0-9]/g, '').slice(-4) || '2026'}`;
      const passwordHash = await bcrypt.hash(rawPassword, 10);

      let user = await this.prisma.user.findUnique({ where: { email: guardianEmail } });
      if (!user) {
        user = await this.prisma.user.create({
          data: {
            email: guardianEmail,
            name: fatherName || `${enrolled.student.name} Parent`,
          },
        });
        await this.upsertCredentialAccount(user.id, passwordHash);
      } else if (body?.parentPassword) {
        await this.upsertCredentialAccount(user.id, passwordHash);
      }

      const existingMembership = await this.prisma.tenantMembership.findFirst({
        where: { userId: user.id, tenantId },
      });

      const prevScope =
        existingMembership?.assignedScope && typeof existingMembership.assignedScope === 'object'
          ? (existingMembership.assignedScope as Record<string, any>)
          : {};
      const existingStudentIds = Array.isArray(prevScope.studentIds)
        ? (prevScope.studentIds as string[])
        : [];
      const studentIds = Array.from(new Set([...existingStudentIds, enrolled.student.id]));

      const scopePayload = {
        ...prevScope,
        studentId: enrolled.student.id,
        studentIds,
        admissionNo: enrolled.student.admissionNo,
        studentName: enrolled.student.name,
        className: enrolled.student.className,
        sectionName: enrolled.student.sectionName,
      };

      if (existingMembership) {
        await this.prisma.tenantMembership.update({
          where: { id: existingMembership.id },
          data: {
            isActive: true,
            assignedScope: scopePayload as Prisma.InputJsonValue,
          },
        });
      } else {
        await this.prisma.tenantMembership.create({
          data: {
            tenantId,
            userId: user.id,
            role: 'PARENT',
            designation: 'Parent / Guardian',
            isActive: true,
            assignedScope: scopePayload as Prisma.InputJsonValue,
          },
        });
      }

      let emailSent = false;
      let reason = '';
      if (body?.sendWelcomeEmail !== false && this.emailProvider) {
        const tenantInfo = await this.prisma.tenant.findUnique({
          where: { id: tenantId },
          select: { name: true, schoolCode: true },
        });
        const schoolName = tenantInfo?.name || 'SchoolIQ';
        const baseUrl = (
          process.env.NEXT_PUBLIC_APP_URL ||
          process.env.FRONTEND_URL ||
          'https://schooliqcrm.srpskanhra.com'
        ).replace(/\/+$/, '');
        const portalUrl = tenantInfo?.schoolCode
          ? `${baseUrl}/portal/${encodeURIComponent(tenantInfo.schoolCode)}`
          : baseUrl;
        const html = `
          <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden">
            <div style="background:#0f172a;color:#fff;padding:20px 24px">
              <h2 style="margin:0;font-size:18px">${schoolName} — Parent Portal Access</h2>
              <p style="margin:4px 0 0;font-size:12px;color:#cbd5e1">Student Admission Confirmed: ${enrolled.student.name} (${enrolled.student.admissionNo})</p>
            </div>
            <div style="padding:24px;color:#1e293b;font-size:14px;line-height:1.6">
              <p>Dear ${fatherName || 'Parent / Guardian'},</p>
              <p>Welcome to <strong>${schoolName}</strong>! Your child <strong>${enrolled.student.name}</strong> has been enrolled in <strong>${enrolled.student.className} - Section ${enrolled.student.sectionName}</strong>.</p>
              <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:14px;margin:16px 0">
                <p style="margin:0 0 6px"><strong>Portal URL:</strong> <a href="${portalUrl}">${portalUrl}</a></p>
                <p style="margin:0 0 6px"><strong>Parent User ID:</strong> ${guardianEmail}</p>
                <p style="margin:0"><strong>Password:</strong> ${rawPassword}</p>
              </div>
              <h4 style="margin:16px 0 8px">Parent Portal Quick Guide:</h4>
              <ul style="margin:0;padding-left:18px">
                <li><strong>Performance &amp; Results:</strong> Track exam marks, OMR scores, and report cards.</li>
                <li><strong>Attendance &amp; Leave:</strong> Check daily attendance, school holidays, and submit leave requests.</li>
                <li><strong>Monthly Fee Dues:</strong> View monthly fee status, due alerts, and download fee receipts.</li>
                <li><strong>Messages &amp; Holidays:</strong> Receive instant school holiday alerts and teacher notices.</li>
              </ul>
            </div>
          </div>
        `;
        const sendRes = await this.emailProvider
          .sendEmail({
            to: guardianEmail,
            subject: `${schoolName} Parent Portal Login — ${enrolled.student.name} (${enrolled.student.admissionNo})`,
            html,
          })
          .catch((e: any) => ({ sent: false, reason: e?.message || 'Mail failed' }));
        emailSent = Boolean((sendRes as { sent?: boolean })?.sent);
        reason = String((sendRes as { reason?: string })?.reason || '');
      }

      parentPortal = {
        created: true,
        email: guardianEmail,
        password: rawPassword,
        emailSent,
        reason,
      };
    }

    void this.notifications?.emit({
      eventKey: 'STUDENT_DIRECT_ENROLLED',
      tenantId,
      idempotencyKey: `STUDENT_DIRECT:${enrolled.student.id}`,
      title: `New Student Enrolled: ${enrolled.student.name} (${enrolled.student.admissionNo})`,
      summary: `${enrolled.student.name} was directly admitted into ${enrolled.student.className} - Section ${enrolled.student.sectionName}.`,
      actorName,
      audiences: guardianEmail
        ? ['SCHOOL_ADMIN', 'STUDENT_PARENT']
        : ['SCHOOL_ADMIN'],
      extraRecipients: guardianEmail
        ? [
            {
              audience: 'STUDENT_PARENT',
              email: guardianEmail,
              name: fatherName || 'Parent / Guardian',
              roleLabel: 'GUARDIAN',
            },
          ]
        : [],
      details: [
        { label: 'Admission No.', value: enrolled.student.admissionNo },
        {
          label: 'Class & Section',
          value: `${enrolled.student.className} - ${enrolled.student.sectionName}`,
        },
        { label: 'Academic Session', value: enrolled.student.sessionName },
      ],
      ctaLabel: 'View Student Directory',
      ctaPath: '/students',
    });

    return {
      ...enrolled,
      parentPortal,
    };
  }

  /**
   * Bulk imports enrolled school students (strictly recordType = REGULAR)
   * scoped to the calling school tenant. Never mixes in Expo / external exam candidates.
   */
  async bulkImport(tenantId: string, body: BulkImportStudentsDto, actorName: string) {
    return executeStudentBulkImport(
      this.prisma,
      this.notifications,
      tenantId,
      {
        ...body,
        recordType: 'REGULAR',
      },
      actorName
    );
  }

  async listByTenant(
    tenantId: string,
    query: { search?: string; className?: string; status?: string }
  ) {
    const where: any = { tenantId, recordType: 'REGULAR' };

    if (query.status && query.status !== 'all') {
      where.status = query.status.toUpperCase();
    }

    if (query.className && query.className !== 'all') {
      where.section = {
        class: {
          name: query.className,
        },
      };
    }

    if (query.search && query.search.trim()) {
      const q = query.search.trim();
      where.OR = [
        { firstName: { contains: q, mode: 'insensitive' } },
        { lastName: { contains: q, mode: 'insensitive' } },
        { admissionNo: { contains: q, mode: 'insensitive' } },
        { guardians: { some: { fullName: { contains: q, mode: 'insensitive' } } } },
        { guardians: { some: { phone: { contains: q } } } },
      ];
    }

    const students = await this.prisma.student.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        section: {
          include: {
            class: {
              select: { name: true, numericGrade: true },
            },
          },
        },
        guardians: {
          orderBy: { isPrimary: 'desc' },
        },
        application: {
          select: {
            id: true,
            applicationNumber: true,
            residentialAddress: true,
            city: true,
            state: true,
            postalCode: true,
            category: true,
          },
        },
      },
    });

    return {
      success: true,
      count: students.length,
      students: students.map((s) => {
        const primaryGuardian =
          s.guardians.find((g) => g.isPrimary) || s.guardians[0];
        const fatherGuardian =
          s.guardians.find((g) => String(g.relation || '').toUpperCase() === 'FATHER') ||
          primaryGuardian;
        const motherGuardian = s.guardians.find(
          (g) => String(g.relation || '').toUpperCase() === 'MOTHER'
        );
        const ext = (s.extendedProfile as Record<string, any>) || {};
        const extAddr =
          typeof ext?.presentAddress === 'string'
            ? ext.presentAddress
            : ext?.presentAddress?.address || '';
        const resolvedAddress = s.application?.residentialAddress || extAddr || '';
        const cleanLastName = s.lastName && s.lastName !== '-' ? s.lastName : '';
        return {
          id: s.id,
          admissionNo: s.admissionNo,
          rollNo: s.rollNo,
          firstName: s.firstName,
          lastName: cleanLastName,
          name: [s.firstName, cleanLastName].filter(Boolean).join(' '),
          gender: s.gender,
          dateOfBirth: s.dateOfBirth.toISOString().split('T')[0],
          admissionDate: s.admissionDate
            ? s.admissionDate.toISOString().split('T')[0]
            : s.createdAt.toISOString().split('T')[0],
          bloodGroup: s.bloodGroup,
          aadhaarNo: s.aadhaarNo || (ext?.aadhaarNo as string) || null,
          penNo: s.penNo || (ext?.penNo as string) || null,
          category: s.category || null,
          rteType:
            (ext?.rteType as string) || (ext?.isRte ? 'RTE' : null),
          photoUrl: s.photoUrl,
          qrTokenIssued: !s.qrTokenRevoked && Boolean(s.qrTokenHash),
          status: s.status,
          sectionId: s.sectionId,
          className: s.section?.class?.name || '',
          numericGrade: s.section?.class?.numericGrade ?? null,
          sectionName: s.section?.name || '',
          fatherName: fatherGuardian?.fullName || '',
          motherName: motherGuardian?.fullName || (ext?.motherName as string) || '',
          guardianName: primaryGuardian?.fullName || '',
          guardianPhone: primaryGuardian?.phone || '',
          guardianMobile: primaryGuardian?.phone || '',
          guardianEmail: primaryGuardian?.email || '',
          guardians: s.guardians,
          applicationNumber: s.application?.applicationNumber || null,
          residentialAddress: resolvedAddress,
          address: resolvedAddress,
          city: s.application?.city || ext?.presentAddress?.city || '',
          createdAt: s.createdAt.toISOString(),
        };
      }),
    };
  }

  async findById(tenantId: string, id: string) {
    const student = await this.prisma.student.findFirst({
      where: { id, tenantId },
      include: {
        section: { include: { class: true } },
        guardians: { orderBy: { isPrimary: 'desc' } },
        application: true,
      },
    });

    if (!student) {
      throw new NotFoundException(`Student "${id}" not found for this school.`);
    }

    return {
      success: true,
      student,
    };
  }

  async bulkGenerateParentLogins(
    tenantId: string,
    body: { studentIds?: string[]; defaultPassword?: string; sendEmail?: boolean }
  ) {
    const students = await this.prisma.student.findMany({
      where: {
        tenantId,
        recordType: 'REGULAR',
        status: 'ACTIVE',
        ...(Array.isArray(body?.studentIds) && body.studentIds.length > 0
          ? { id: { in: body.studentIds } }
          : {}),
      },
      include: {
        section: { include: { class: true } },
        guardians: { orderBy: { isPrimary: 'desc' }, take: 1 },
      },
    });

    const tenantInfo = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { name: true },
    });
    const schoolName = tenantInfo?.name || 'SchoolIQ';
    const results: Array<{
      studentId: string;
      admissionNo: string;
      studentName: string;
      email: string;
      password: string;
      emailSent: boolean;
    }> = [];

    for (const s of students) {
      const g = s.guardians[0];
      const email =
        (g?.email || '').trim().toLowerCase() ||
        `${s.admissionNo.toLowerCase().replace(/[^a-z0-9]/g, '')}@parent.schooliq.local`;
      const rawPassword =
        (body?.defaultPassword || '').trim() ||
        `Parent@${s.admissionNo.replace(/[^a-zA-Z0-9]/g, '').slice(-4) || '2026'}`;
      const passwordHash = await bcrypt.hash(rawPassword, 10);

      let user = await this.prisma.user.findUnique({ where: { email } });
      if (!user) {
        user = await this.prisma.user.create({
          data: {
            email,
            name: g?.fullName || `${s.firstName} ${s.lastName} Parent`.trim(),
          },
        });
      }
      await this.upsertCredentialAccount(user.id, passwordHash);

      const existingMembership = await this.prisma.tenantMembership.findFirst({
        where: { userId: user.id, tenantId },
      });
      const scopePayload = {
        studentId: s.id,
        studentIds: [s.id],
        admissionNo: s.admissionNo,
        studentName: `${s.firstName} ${s.lastName}`.trim(),
        className: s.section?.class?.name || '',
        sectionName: s.section?.name || '',
      };

      if (existingMembership) {
        await this.prisma.tenantMembership.update({
          where: { id: existingMembership.id },
          data: { isActive: true, assignedScope: scopePayload as Prisma.InputJsonValue },
        });
      } else {
        await this.prisma.tenantMembership.create({
          data: {
            tenantId,
            userId: user.id,
            role: 'PARENT',
            designation: 'Parent / Guardian',
            isActive: true,
            assignedScope: scopePayload as Prisma.InputJsonValue,
          },
        });
      }

      let emailSent = false;
      if (body?.sendEmail && g?.email && this.emailProvider) {
        const sendRes = await this.emailProvider
          .sendEmail({
            to: g.email,
            subject: `${schoolName} Parent Portal Login — ${s.firstName} ${s.lastName}`,
            html: `<p>Dear ${g.fullName || 'Parent'},</p><p>Your Parent Portal login for <strong>${s.firstName} ${s.lastName} (${s.admissionNo})</strong>:</p><p><strong>User ID:</strong> ${email}<br/><strong>Password:</strong> ${rawPassword}</p>`,
          })
          .catch(() => ({ sent: false }));
        emailSent = Boolean((sendRes as { sent?: boolean })?.sent);
      }

      results.push({
        studentId: s.id,
        admissionNo: s.admissionNo,
        studentName: `${s.firstName} ${s.lastName}`.trim(),
        email,
        password: rawPassword,
        emailSent,
      });
    }

    return { success: true, count: results.length, results };
  }

  async updateStudentStatus(tenantId: string, id: string, status: string) {
    const allowed = new Set(['ACTIVE', 'INACTIVE', 'ALUMNI', 'TRANSFERRED']);
    const next = allowed.has(status.toUpperCase()) ? status.toUpperCase() : 'INACTIVE';
    await this.prisma.student.updateMany({
      where: { id, tenantId },
      data: { status: next as any },
    });
    return { success: true, status: next };
  }

  async updateStudentCardProfile(
    tenantId: string,
    id: string,
    body: {
      name?: string;
      admissionNo?: string;
      rollNo?: string;
      dateOfBirth?: string;
      gender?: string;
      bloodGroup?: string;
      sectionId?: string;
      photoUrl?: string | null;
      guardianName?: string;
      guardianMobile?: string;
      guardianEmail?: string;
      address?: string;
    }
  ) {
    const existing = await this.prisma.student.findFirst({
      where: { id, tenantId },
      select: { id: true, extendedProfile: true },
    });
    if (!existing) throw new NotFoundException('Student not found.');

    const data: Record<string, any> = {};
    if (body?.name?.trim()) {
      const { firstName, lastName } = splitFullName(body.name.trim());
      data.firstName = firstName;
      data.lastName = lastName;
    }
    if (body?.admissionNo?.trim()) {
      data.admissionNo = body.admissionNo.trim();
    }
    if (typeof body?.rollNo === 'string' && body.rollNo.trim()) {
      data.rollNo = body.rollNo.trim();
    }
    if (typeof body?.gender === 'string' && body.gender.trim()) {
      data.gender = body.gender.trim().toUpperCase();
    }
    if (typeof body?.bloodGroup === 'string' && body.bloodGroup.trim()) {
      data.bloodGroup = body.bloodGroup.trim();
    }
    if (typeof body?.sectionId === 'string' && body.sectionId.trim()) {
      data.sectionId = body.sectionId.trim();
    }
    if (body?.dateOfBirth) {
      const parsed = new Date(body.dateOfBirth);
      if (!Number.isNaN(parsed.getTime())) data.dateOfBirth = parsed;
    }
    if (typeof body?.photoUrl === 'string' && body.photoUrl.trim()) {
      data.photoUrl = sanitizeMediaUrl(body.photoUrl.trim());
    }
    if (typeof body?.address === 'string') {
      const prevExt =
        existing.extendedProfile && typeof existing.extendedProfile === 'object'
          ? (existing.extendedProfile as Record<string, any>)
          : {};
      data.extendedProfile = {
        ...prevExt,
        presentAddress: {
          ...(prevExt.presentAddress || {}),
          address: body.address.trim(),
        },
      };
    }

    if (Object.keys(data).length > 0) {
      await this.prisma.student.update({ where: { id: existing.id }, data });
    }
    const guardianPatch: Record<string, string> = {};
    if (typeof body?.guardianName === 'string' && body.guardianName.trim()) {
      guardianPatch.fullName = body.guardianName.trim();
    }
    if (typeof body?.guardianMobile === 'string' && body.guardianMobile.trim()) {
      guardianPatch.phone = body.guardianMobile.trim();
    }
    if (typeof body?.guardianEmail === 'string' && body.guardianEmail.trim()) {
      guardianPatch.email = body.guardianEmail.trim();
    }
    if (Object.keys(guardianPatch).length > 0) {
      await this.prisma.guardian.updateMany({
        where: { studentId: existing.id, tenantId, isPrimary: true },
        data: guardianPatch,
      });
    }

    return { success: true };
  }

  async bulkDeleteOrDisable(tenantId: string, ids: string[], permanent = false) {
    if (!Array.isArray(ids) || ids.length === 0) {
      throw new BadRequestException('Select at least one student.');
    }
    if (permanent) {
      await this.prisma.student.deleteMany({
        where: { id: { in: ids }, tenantId },
      });
    } else {
      await this.prisma.student.updateMany({
        where: { id: { in: ids }, tenantId },
        data: { status: 'INACTIVE' as any },
      });
    }
    return { success: true, affected: ids.length };
  }

  async promoteStudents(
    tenantId: string,
    body: {
      studentIds?: string[];
      targetClassName?: string;
      targetSectionName?: string;
      targetSessionName?: string;
    }
  ) {
    const ids = Array.isArray(body?.studentIds) ? body.studentIds.filter(Boolean) : [];
    const targetClassName = String(body?.targetClassName || '').trim();
    const targetSectionName = String(body?.targetSectionName || 'A').trim() || 'A';
    if (ids.length === 0 || !targetClassName) {
      throw new BadRequestException('Select students and a target class.');
    }

    const { branch, session } = await resolveOrCreateBranchAndSession(
      this.prisma,
      tenantId,
      { sessionName: body?.targetSessionName }
    );
    const { classRow, sectionRow } = await resolveOrCreateClassAndSection(
      this.prisma,
      tenantId,
      branch.id,
      session.id,
      targetClassName,
      targetSectionName,
      null
    );

    const res = await this.prisma.student.updateMany({
      where: { id: { in: ids }, tenantId },
      data: {
        sectionId: sectionRow.id,
        academicSessionId: session.id,
      },
    });

    return {
      success: true,
      promotedCount: res.count,
      targetClass: classRow.name,
      targetSection: sectionRow.name,
      targetSession: session.name,
    };
  }

  async getStudentCredentials(tenantId: string, studentId: string) {
    const student = await this.prisma.student.findFirst({
      where: { id: studentId, tenantId },
      include: { guardians: { orderBy: { isPrimary: 'desc' }, take: 1 } },
    });
    if (!student) throw new NotFoundException('Student not found.');

    const memberships = await this.prisma.tenantMembership.findMany({
      where: { tenantId, role: { in: ['PARENT', 'STUDENT'] } },
      include: { user: { select: { id: true, email: true, name: true } } },
    });

    const matched = memberships.find((m) => {
      const sc = (m.assignedScope as Record<string, any>) || {};
      const ids = Array.isArray(sc.studentIds) ? sc.studentIds : [];
      return sc.studentId === studentId || ids.includes(studentId);
    });

    return {
      success: true,
      hasAccount: Boolean(matched),
      email: matched?.user?.email || student.guardians[0]?.email || '',
      isActive: matched ? matched.isActive : false,
    };
  }

  async updateStudentCredentials(
    tenantId: string,
    studentId: string,
    body: { email?: string; password?: string; sendEmail?: boolean }
  ) {
    const email = String(body?.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      throw new BadRequestException('Valid Parent/Student login email is required.');
    }

    const student = await this.prisma.student.findFirst({
      where: { id: studentId, tenantId },
      include: {
        section: { include: { class: true } },
        guardians: { orderBy: { isPrimary: 'desc' }, take: 1 },
      },
    });
    if (!student) throw new NotFoundException('Student not found.');

    const rawPassword = String(body?.password || '').trim();
    const passwordToUse =
      rawPassword ||
      `Parent@${student.admissionNo.replace(/[^a-zA-Z0-9]/g, '').slice(-4) || '2026'}`;
    const passwordHash = await bcrypt.hash(passwordToUse, 10);

    let user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      user = await this.prisma.user.create({
        data: {
          email,
          name: student.guardians[0]?.fullName || `${student.firstName} ${student.lastName} Parent`,
        },
      });
      await this.upsertCredentialAccount(user.id, passwordHash);
    } else if (rawPassword) {
      await this.upsertCredentialAccount(user.id, passwordHash);
    }

    const existingMembership = await this.prisma.tenantMembership.findFirst({
      where: { userId: user.id, tenantId },
    });
    const scopePayload = {
      studentId: student.id,
      studentIds: [student.id],
      admissionNo: student.admissionNo,
      studentName: `${student.firstName} ${student.lastName}`.trim(),
      className: student.section?.class?.name || '',
      sectionName: student.section?.name || '',
    };

    if (existingMembership) {
      await this.prisma.tenantMembership.update({
        where: { id: existingMembership.id },
        data: { isActive: true, assignedScope: scopePayload as Prisma.InputJsonValue },
      });
    } else {
      await this.prisma.tenantMembership.create({
        data: {
          tenantId,
          userId: user.id,
          role: 'PARENT',
          designation: 'Parent / Guardian',
          isActive: true,
          assignedScope: scopePayload as Prisma.InputJsonValue,
        },
      });
    }

    if (student.guardians[0]) {
      await this.prisma.guardian.update({
        where: { id: student.guardians[0].id },
        data: { email },
      });
    }

    let emailSent = false;
    if (body?.sendEmail && this.emailProvider) {
      const tenantInfo = await this.prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { name: true },
      });
      const schoolName = tenantInfo?.name || 'SchoolIQ';
      const sendRes = await this.emailProvider
        .sendEmail({
          to: email,
          subject: `${schoolName} Updated Parent Portal Credentials — ${student.firstName} ${student.lastName}`,
          html: `<p>Dear Parent,</p><p>Your Parent Portal credentials for <strong>${student.firstName} ${student.lastName} (${student.admissionNo})</strong> have been updated:</p><p><strong>User ID:</strong> ${email}<br/><strong>Password:</strong> ${rawPassword ? passwordToUse : '(Unchanged — use your existing password)'}</p>`,
        })
        .catch(() => ({ sent: false }));
      emailSent = Boolean((sendRes as { sent?: boolean })?.sent);
    }

    return { success: true, email, emailSent };
  }

  async listHouses(tenantId: string) {
    const students = await this.prisma.student.findMany({
      where: { tenantId, recordType: 'REGULAR', status: 'ACTIVE' },
      select: {
        id: true,
        admissionNo: true,
        firstName: true,
        lastName: true,
        houseName: true,
        houseRole: true,
        section: { select: { name: true, class: { select: { name: true } } } },
      },
      orderBy: { firstName: 'asc' },
    });

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const settings = (tenant?.systemSettings as Record<string, any>) || {};
    const customHouses: string[] = Array.isArray(settings.studentHouses)
      ? settings.studentHouses
      : ['Red House (Pratap)', 'Blue House (Tagore)', 'Green House (Raman)', 'Yellow House (Ashoka)'];

    return { success: true, houses: customHouses, students };
  }

  async assignStudentHouse(
    tenantId: string,
    body: { studentId?: string; houseName?: string; houseRole?: string; newHouseName?: string }
  ) {
    if (body?.newHouseName?.trim()) {
      const tenant = await this.prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { systemSettings: true },
      });
      const settings = (tenant?.systemSettings as Record<string, any>) || {};
      const existing: string[] = Array.isArray(settings.studentHouses)
        ? settings.studentHouses
        : ['Red House (Pratap)', 'Blue House (Tagore)', 'Green House (Raman)', 'Yellow House (Ashoka)'];
      const next = Array.from(new Set([...existing, body.newHouseName.trim()]));
      await this.prisma.tenant.update({
        where: { id: tenantId },
        data: { systemSettings: { ...settings, studentHouses: next } as any },
      });
      return { success: true, houses: next };
    }

    if (!body?.studentId) throw new BadRequestException('studentId is required.');
    await this.prisma.student.updateMany({
      where: { id: body.studentId, tenantId },
      data: {
        houseName: body.houseName?.trim() || null,
        houseRole: body.houseRole?.trim() || null,
      },
    });
    return { success: true };
  }

  async getStudentFees(tenantId: string, studentId?: string) {
    const [tenant, students] = await Promise.all([
      this.prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { systemSettings: true },
      }),
      this.prisma.student.findMany({
        where: {
          tenantId,
          recordType: 'REGULAR',
          status: 'ACTIVE',
          ...(studentId ? { id: studentId } : {}),
        },
        include: {
          section: { include: { class: true } },
          guardians: { where: { isPrimary: true }, take: 1 },
        },
        orderBy: { firstName: 'asc' },
      }),
    ]);

    const settings = (tenant?.systemSettings as Record<string, any>) || {};
    const ledger: Array<Record<string, any>> = Array.isArray(settings.studentFeeLedger)
      ? settings.studentFeeLedger
      : [];

    const filteredLedger = studentId
      ? ledger.filter((f) => f.studentId === studentId)
      : ledger;

    return {
      success: true,
      fees: filteredLedger,
      students: students.map((s) => ({
        id: s.id,
        admissionNo: s.admissionNo,
        name: `${s.firstName} ${s.lastName}`.trim(),
        className: s.section?.class?.name || 'Unassigned',
        sectionName: s.section?.name || 'A',
        guardianName: s.guardians[0]?.fullName || '',
        guardianMobile: s.guardians[0]?.phone || '',
        guardianEmail: s.guardians[0]?.email || '',
      })),
    };
  }

  async saveStudentFee(
    tenantId: string,
    actorName: string,
    body: {
      id?: string;
      studentId?: string;
      month?: string;
      title?: string;
      amount?: number;
      dueDate?: string;
      status?: 'Pending' | 'Paid';
      paymentMode?: string;
    }
  ) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const settings = (tenant?.systemSettings as Record<string, any>) || {};
    const ledger: Array<Record<string, any>> = Array.isArray(settings.studentFeeLedger)
      ? settings.studentFeeLedger
      : [];

    if (body?.id) {
      const nextStatus = body.status || 'Paid';
      const target = ledger.find((f) => f.id === body.id);
      const next = ledger.map((f) =>
        f.id === body.id
          ? {
              ...f,
              status: nextStatus,
              paidAt: nextStatus === 'Paid' ? new Date().toISOString() : null,
              paymentMode: body.paymentMode || f.paymentMode || 'UPI / Online',
              receiptNo:
                nextStatus === 'Paid'
                  ? f.receiptNo || `RCP-${Date.now().toString().slice(-6)}`
                  : null,
            }
          : f
      );
      await this.prisma.tenant.update({
        where: { id: tenantId },
        data: { systemSettings: { ...settings, studentFeeLedger: next } as any },
      });

      if (target && nextStatus === 'Paid') {
        await this.prisma.auditLog
          .create({
            data: {
              tenantId,
              action: 'STUDENT_FEE_PAID',
              resource: 'StudentFee',
              details: {
                studentId: target.studentId,
                studentName: target.studentName,
                month: target.month,
                amount: target.amount,
                broadcastToParents: true,
              },
            },
          })
          .catch(() => {});
      }
      return { success: true };
    }

    const student = await this.prisma.student.findFirst({
      where: { id: body?.studentId, tenantId },
      include: { section: { include: { class: true } } },
    });
    if (!student) throw new NotFoundException('Student not found.');

    const newFee = {
      id: `fee-${Date.now()}`,
      studentId: student.id,
      admissionNo: student.admissionNo,
      studentName: `${student.firstName} ${student.lastName}`.trim(),
      className: `${student.section?.class?.name || ''} - ${student.section?.name || ''}`,
      month: body?.month || new Date().toISOString().slice(0, 7),
      title: body?.title?.trim() || 'Monthly Tuition Fee',
      amount: Math.max(0, Number(body?.amount || 0)),
      dueDate: body?.dueDate || new Date().toISOString().slice(0, 10),
      status: body?.status || 'Pending',
      paidAt: body?.status === 'Paid' ? new Date().toISOString() : null,
      paymentMode: body?.paymentMode || null,
      receiptNo: body?.status === 'Paid' ? `RCP-${Date.now().toString().slice(-6)}` : null,
      createdBy: actorName,
    };

    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { systemSettings: { ...settings, studentFeeLedger: [newFee, ...ledger] } as any },
    });

    await this.prisma.auditLog
      .create({
        data: {
          tenantId,
          action: newFee.status === 'Paid' ? 'STUDENT_FEE_PAID' : 'STUDENT_FEE_DUE',
          resource: 'StudentFee',
          details: {
            studentId: student.id,
            studentName: newFee.studentName,
            month: newFee.month,
            amount: newFee.amount,
            title: newFee.title,
            broadcastToParents: true,
          },
        },
      })
      .catch(() => {});

    return { success: true, fee: newFee };
  }

  async sendParentBroadcast(
    tenantId: string,
    actorName: string,
    body: {
      studentId?: string;
      title?: string;
      message?: string;
      category?: string;
      sendEmail?: boolean;
    }
  ) {
    const title = String(body?.title || '').trim();
    const message = String(body?.message || '').trim();
    if (!title || !message) {
      throw new BadRequestException('Title and message are required.');
    }

    const students = await this.prisma.student.findMany({
      where: {
        tenantId,
        recordType: 'REGULAR',
        status: 'ACTIVE',
        ...(body?.studentId && body.studentId !== 'ALL' ? { id: body.studentId } : {}),
      },
      include: { guardians: { take: 1, orderBy: { isPrimary: 'desc' } } },
    });

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { name: true, systemSettings: true },
    });
    const settings = (tenant?.systemSettings as Record<string, any>) || {};
    const messages: Array<Record<string, any>> = Array.isArray(settings.parentMessages)
      ? settings.parentMessages
      : [];

    const newMsg = {
      id: `pmsg-${Date.now()}`,
      studentId: body?.studentId || 'ALL',
      targetLabel:
        body?.studentId && body.studentId !== 'ALL'
          ? `${students[0]?.firstName || ''} ${students[0]?.lastName || ''}`.trim()
          : `All Parents (${students.length})`,
      title,
      message,
      category: body?.category || 'General Notice',
      sentBy: actorName,
      sentAt: new Date().toISOString(),
    };

    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        systemSettings: { ...settings, parentMessages: [newMsg, ...messages] } as any,
      },
    });

    await this.prisma.auditLog
      .create({
        data: {
          tenantId,
          action: 'PARENT_SCHOOL_NOTICE',
          resource: 'ParentMessage',
          details: {
            studentId: body?.studentId || 'ALL',
            title,
            message,
            category: newMsg.category,
            broadcastToParents: true,
          },
        },
      })
      .catch(() => {});

    let emailsSent = 0;
    if (body?.sendEmail && this.emailProvider) {
      const schoolName = tenant?.name || 'SchoolIQ';
      for (const s of students) {
        const email = s.guardians[0]?.email;
        if (!email) continue;
        const r = await this.emailProvider
          .sendEmail({
            to: email,
            subject: `${schoolName}: ${title}`,
            html: `<p>Dear Parent,</p><p><strong>${title}</strong></p><p>${message}</p><p>Regards,<br/>${schoolName}</p>`,
          })
          .catch(() => ({ sent: false }));
        if ((r as { sent?: boolean })?.sent) emailsSent += 1;
      }
    }

    return { success: true, messageRecord: newMsg, emailsSent };
  }

  async listParentMessages(tenantId: string, studentId?: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const settings = (tenant?.systemSettings as Record<string, any>) || {};
    const messages: Array<Record<string, any>> = Array.isArray(settings.parentMessages)
      ? settings.parentMessages
      : [];
    const filtered = studentId
      ? messages.filter((m) => m.studentId === 'ALL' || m.studentId === studentId)
      : messages;
    return { success: true, messages: filtered };
  }

  async getMyParentPortal(tenantId: string, userId: string, email?: string) {
    const membership = await this.prisma.tenantMembership.findFirst({
      where: {
        tenantId,
        isActive: true,
        OR: [{ userId }, ...(email ? [{ user: { email } }] : [])],
      },
      select: { assignedScope: true, role: true },
    });

    const scope = (membership?.assignedScope as Record<string, any>) || {};
    let studentId = String(scope.studentId || '').trim();

    if (!studentId && email) {
      const byGuardian = await this.prisma.student.findFirst({
        where: {
          tenantId,
          recordType: 'REGULAR',
          guardians: { some: { email: { equals: email, mode: 'insensitive' } } },
        },
        select: { id: true },
      });
      if (byGuardian) studentId = byGuardian.id;
    }

    if (!studentId) {
      throw new NotFoundException('No linked student profile found for this parent/student login.');
    }

    const [studentRes, attendances, holidays, leaves, feesRes, msgsRes, examResults] =
      await Promise.all([
        this.findById(tenantId, studentId),
        this.prisma.dailyAttendance.findMany({
          where: { tenantId, studentId },
          orderBy: { date: 'desc' },
          take: 60,
        }),
        this.prisma.attendanceHoliday.findMany({
          where: { tenantId },
          orderBy: { date: 'desc' },
          take: 20,
        }),
        this.prisma.studentLeaveRequest.findMany({
          where: { tenantId, studentId },
          orderBy: { createdAt: 'desc' },
          take: 20,
        }),
        this.getStudentFees(tenantId, studentId),
        this.listParentMessages(tenantId, studentId),
        this.prisma.studentExamResult
          .findMany({
            where: { tenantId, studentId },
            orderBy: { evaluatedAt: 'desc' },
            take: 20,
            include: { exam: { select: { title: true } } },
          })
          .catch(() => []),
      ]);

    const presentCount = attendances.filter(
      (a) => a.status === 'PRESENT' || a.status === 'LATE'
    ).length;
    const attendancePercent =
      attendances.length > 0 ? Math.round((presentCount / attendances.length) * 100) : 100;

    return {
      success: true,
      student: studentRes.student,
      attendance: {
        totalMarked: attendances.length,
        presentCount,
        attendancePercent,
        records: attendances.map((a) => ({
          id: a.id,
          date: a.date.toISOString().slice(0, 10),
          status: a.status,
        })),
      },
      holidays: holidays.map((h) => ({
        id: h.id,
        date: h.date.toISOString().slice(0, 10),
        name: h.name,
        type: h.type,
      })),
      leaves,
      fees: feesRes.fees,
      messages: msgsRes.messages,
      performance: examResults.map((r: any) => ({
        id: r.id,
        examName: r.exam?.title || 'Assessment',
        obtainedMarks: Number(r.obtainedMarks ?? 0),
        maxMarks: Number(r.maxMarks ?? 100),
        percentage: Number(r.percentage ?? 0),
        grade: r.grade || '',
        isPassed: Boolean(r.isPassed),
        createdAt: r.evaluatedAt,
      })),
    };
  }

  async bulkUpdateStudentPhotos(
    tenantId: string,
    body: { updates?: Array<{ studentId?: string; photoUrl?: string }> },
    actorName: string
  ) {
    const rawUpdates = Array.isArray(body?.updates) ? body.updates : [];
    if (rawUpdates.length === 0) {
      throw new BadRequestException('Provide at least one student photo update.');
    }
    if (rawUpdates.length > 500) {
      throw new BadRequestException('Maximum 500 photo updates allowed per batch.');
    }

    const sanitizedPairs: Array<{ studentId: string; photoUrl: string }> = [];
    for (const item of rawUpdates) {
      const studentId = String(item?.studentId || '').trim();
      const photoUrl = sanitizeMediaUrl(item?.photoUrl);
      if (studentId && photoUrl) {
        sanitizedPairs.push({ studentId, photoUrl });
      }
    }

    if (sanitizedPairs.length === 0) {
      throw new BadRequestException('No valid studentId/photoUrl pairs provided.');
    }

    const uniqueStudentIds = Array.from(new Set(sanitizedPairs.map((p) => p.studentId)));
    const validStudents = await this.prisma.student.findMany({
      where: { tenantId, id: { in: uniqueStudentIds } },
      select: { id: true },
    });
    const validIdSet = new Set(validStudents.map((s) => s.id));

    const validUpdates = sanitizedPairs.filter((p) => validIdSet.has(p.studentId));
    const skippedCount = sanitizedPairs.length - validUpdates.length;

    await this.prisma.$transaction(
      async (tx) => {
        for (const entry of validUpdates) {
          await tx.student.update({
            where: { id: entry.studentId },
            data: { photoUrl: entry.photoUrl },
          });
        }
        await tx.auditLog.create({
          data: {
            tenantId,
            action: 'STUDENT_BULK_PHOTOS_UPDATED',
            resource: 'Student',
            details: {
              updatedCount: validUpdates.length,
              skippedCount,
              updatedBy: actorName,
            },
          },
        });
      },
      { maxWait: 10000, timeout: 60000 }
    );

    return {
      success: true,
      updatedCount: validUpdates.length,
      skippedCount,
    };
  }
}

