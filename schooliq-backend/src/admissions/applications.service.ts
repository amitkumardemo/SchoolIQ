import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Optional,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { ApplicationStatus, Prisma } from '@prisma/client';
import {
  buildStudentQrTokenHash,
  generateCollisionFreeAdmissionNo,
  resolveOrCreateBranchAndSession,
  resolveOrCreateClassAndSection,
} from '../school-students/student-enrollment.helper.js';
import { EmailNotificationService } from '../notifications/email-notification.service.js';

export interface StoredApplicationDocument {
  id: string;
  type: string;
  label: string;
  fileName?: string;
  fileUrl?: string;
  uploadDate?: string;
  status: 'pending' | 'verified' | 'rejected';
  verifiedBy?: string;
  verifiedAt?: string;
  rejectionReason?: string;
}

function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const parts = (fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: 'Student', lastName: '' };
  if (parts.length === 1) return { firstName: parts[0], lastName: '-' };
  return {
    firstName: parts.slice(0, -1).join(' '),
    lastName: parts[parts.length - 1],
  };
}

function sanitizeMediaUrl(url?: string | null): string | null {
  const clean = (url || '').trim();
  if (!clean) return null;
  if (clean.startsWith('data:') && !clean.startsWith('data:image/')) return null;
  return clean;
}

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notifications?: EmailNotificationService
  ) { }

  async findAll(
    tenantId: string,
    query: {
      status?: string;
      applyingForClass?: string;
      search?: string;
      page?: number;
      limit?: number;
    }
  ) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 50));
    const skip = (page - 1) * limit;

    const where: Prisma.AdmissionApplicationWhereInput = {
      tenantId,
    };

    if (query.status && query.status !== 'all') {
      where.status = query.status.toUpperCase() as ApplicationStatus;
    }

    if (query.applyingForClass && query.applyingForClass !== 'all') {
      where.applyingForClass = query.applyingForClass;
    }

    if (query.search && query.search.trim()) {
      const q = query.search.trim();
      where.OR = [
        { studentFirstName: { contains: q, mode: 'insensitive' } },
        { studentLastName: { contains: q, mode: 'insensitive' } },
        { applicationNumber: { contains: q, mode: 'insensitive' } },
        { fatherName: { contains: q, mode: 'insensitive' } },
        { fatherMobile: { contains: q } },
      ];
    }

    const [total, items] = await Promise.all([
      this.prisma.admissionApplication.count({ where }),
      this.prisma.admissionApplication.findMany({
        where,
        skip,
        take: limit,
        orderBy: { submissionDate: 'desc' },
        include: {
          enquiry: {
            select: {
              id: true,
              enquiryNumber: true,
              source: true,
              assignedCounsellorName: true,
            },
          },
          enrolledStudent: {
            select: {
              id: true,
              admissionNo: true,
              rollNo: true,
              photoUrl: true,
              status: true,
              section: {
                select: {
                  name: true,
                  class: { select: { name: true } },
                },
              },
            },
          },
        },
      }),
    ]);

    return {
      success: true,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      items,
    };
  }

  async findById(tenantId: string, id: string) {
    const application = await this.prisma.admissionApplication.findFirst({
      where: { id, tenantId },
      include: {
        enquiry: true,
        enrolledStudent: {
          include: {
            guardians: true,
            section: {
              include: { class: true },
            },
          },
        },
      },
    });

    if (!application) {
      throw new NotFoundException(`Application with ID "${id}" not found.`);
    }

    return {
      success: true,
      application,
    };
  }

  async create(tenantId: string, data: any, actorName?: string) {
    const {
      enquiryId,
      academicSessionId,
      studentName,
      studentFirstName,
      studentLastName,
      dateOfBirth,
      gender,
      bloodGroup,
      category = 'General',
      nationality = 'Indian',
      applyingForClass,
      appliedClass,
      previousSchool,
      previousClass,
      previousGradePercentage,
      lastPercentage,
      studentPhotoUrl,
      fatherName,
      fatherMobile,
      guardianMobile,
      fatherEmail,
      email,
      fatherOccupation,
      motherName,
      motherMobile,
      motherEmail,
      motherOccupation,
      residentialAddress,
      city = '',
      state = 'Delhi',
      postalCode,
      pincode,
      documents,
    } = data;

    const split = splitFullName(studentName || '');
    const firstName = (studentFirstName || split.firstName || '').trim();
    const lastName = (studentLastName || split.lastName || '-').trim();
    const targetClass = (applyingForClass || appliedClass || '').trim();
    const primaryMobile = (fatherMobile || guardianMobile || '').trim();
    const primaryFather = (fatherName || motherName || '').trim();
    const cleanEmail = (fatherEmail || email || '').trim() || null;
    const cleanPostalCode = (postalCode || pincode || '').trim() || '';
    const cleanPercentage =
      previousGradePercentage ??
      (lastPercentage ? parseFloat(String(lastPercentage).replace(/[^0-9.]/g, '')) : null);

    if (
      !firstName ||
      !dateOfBirth ||
      !gender ||
      !targetClass ||
      !primaryFather ||
      !primaryMobile ||
      !residentialAddress
    ) {
      throw new BadRequestException(
        'Required student, class, parent, mobile, and residential address fields are missing.'
      );
    }

    const parsedDob = new Date(dateOfBirth);
    if (Number.isNaN(parsedDob.getTime())) {
      throw new BadRequestException('Invalid dateOfBirth provided.');
    }

    if (enquiryId) {
      const enq = await this.prisma.enquiry.findFirst({
        where: { id: enquiryId, tenantId },
        select: { id: true },
      });
      if (!enq) {
        throw new NotFoundException('Referenced admission enquiry not found for this school.');
      }
    }

    const cleanPhotoUrl = sanitizeMediaUrl(studentPhotoUrl);
    const normalizedDocs: StoredApplicationDocument[] = Array.isArray(documents)
      ? documents.map((d: any) => ({
        id: String(d?.id || randomUUID()),
        type: String(d?.type || 'other'),
        label: String(d?.label || 'Document'),
        fileName: d?.fileName ? String(d.fileName) : undefined,
        fileUrl: sanitizeMediaUrl(d?.fileUrl || d?.previewUrl) || undefined,
        uploadDate: d?.uploadDate || new Date().toISOString().split('T')[0],
        status:
          d?.status === 'verified' || d?.status === 'rejected'
            ? d.status
            : 'pending',
        verifiedBy: d?.verifiedBy,
        verifiedAt: d?.verifiedAt,
        rejectionReason: d?.rejectionReason,
      }))
      : [];

    if (
      cleanPhotoUrl &&
      !normalizedDocs.some((d) => d.type === 'student_photo')
    ) {
      normalizedDocs.unshift({
        id: randomUUID(),
        type: 'student_photo',
        label: 'Student Passport Photograph',
        fileName: 'student-photo',
        fileUrl: cleanPhotoUrl,
        uploadDate: new Date().toISOString().split('T')[0],
        status: 'pending',
      });
    }

    const existingApps = await this.prisma.admissionApplication.count({
      where: { tenantId },
    });
    const currentYear = new Date().getFullYear();
    const sequence = String(existingApps + 1).padStart(4, '0');
    const applicationNumber = `APP-${currentYear}-${sequence}`;

    const application = await this.prisma.admissionApplication.create({
      data: {
        tenantId,
        applicationNumber,
        enquiryId: enquiryId || null,
        academicSessionId: academicSessionId || null,
        studentFirstName: firstName,
        studentLastName: lastName,
        dateOfBirth: parsedDob,
        gender: String(gender).trim(),
        bloodGroup: bloodGroup?.trim() || null,
        category: String(category || 'General').trim(),
        nationality,
        applyingForClass: targetClass,
        previousSchool: previousSchool?.trim() || null,
        previousClass: previousClass?.trim() || null,
        previousGradePercentage:
          cleanPercentage !== null && Number.isFinite(cleanPercentage)
            ? Number(cleanPercentage)
            : null,
        studentPhotoUrl: cleanPhotoUrl,
        fatherName: primaryFather,
        fatherMobile: primaryMobile,
        fatherEmail: cleanEmail,
        fatherOccupation: fatherOccupation?.trim() || null,
        motherName: (motherName || '').trim() || 'Not Specified',
        motherMobile: motherMobile?.trim() || null,
        motherEmail: motherEmail?.trim() || null,
        motherOccupation: motherOccupation?.trim() || null,
        residentialAddress: residentialAddress.trim(),
        city: city.trim(),
        state: state.trim(),
        postalCode: cleanPostalCode,
        documents: normalizedDocs as unknown as Prisma.InputJsonValue,
        status: ApplicationStatus.SUBMITTED,
        reviewedBy: actorName || null,
      },
    });

    if (enquiryId) {
      await this.prisma.enquiry.updateMany({
        where: { id: enquiryId, tenantId },
        data: {
          pipelineStage: 'APP_SUBMITTED',
          status: 'APPLICATION_SUBMITTED',
        },
      });
    }

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        action: 'APPLICATION_SUBMITTED',
        resource: 'AdmissionApplication',
        details: {
          applicationNumber,
          studentName: `${firstName} ${lastName}`.trim(),
          applyingForClass: targetClass,
          hasPhoto: Boolean(cleanPhotoUrl),
          documentsCount: normalizedDocs.length,
        },
      },
    }).catch(() => undefined);

    const guardianRecipients = cleanEmail
      ? [
          {
            audience: 'STUDENT_PARENT' as const,
            email: cleanEmail,
            name: primaryFather,
            roleLabel: 'APPLICANT_GUARDIAN',
          },
        ]
      : [];

    void this.notifications?.emit({
      eventKey: 'APPLICATION_SUBMITTED',
      tenantId,
      idempotencyKey: `APP_SUBMITTED:${application.id}`,
      title: `Admission Application Submitted (${applicationNumber})`,
      summary: `Application ${applicationNumber} for ${firstName} ${lastName} applying to ${targetClass} has been received.`,
      actorName: actorName || primaryFather,
      audiences: cleanEmail
        ? ['SCHOOL_ADMIN', 'STUDENT_PARENT']
        : ['SCHOOL_ADMIN'],
      extraRecipients: guardianRecipients,
      details: [
        { label: 'Application No.', value: applicationNumber },
        { label: 'Applicant', value: `${firstName} ${lastName}`.trim() },
        { label: 'Applying For Class', value: targetClass },
        { label: 'Documents Uploaded', value: String(normalizedDocs.length) },
      ],
      ctaLabel: 'Review Applications',
      ctaPath: '/admissions/applications',
    });

    return {
      success: true,
      message: `Admission Application ${applicationNumber} submitted successfully.`,
      application,
    };
  }

  async updateStatus(
    tenantId: string,
    id: string,
    status: string,
    reviewNotes?: string,
    reviewedBy?: string
  ) {
    const cleanStatus = status.toUpperCase() as ApplicationStatus;
    if (!Object.values(ApplicationStatus).includes(cleanStatus)) {
      throw new BadRequestException(`Invalid application status "${status}".`);
    }

    const existing = await this.prisma.admissionApplication.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException(`Application with ID "${id}" not found.`);
    }

    const updated = await this.prisma.admissionApplication.update({
      where: { id },
      data: {
        status: cleanStatus,
        reviewNotes: reviewNotes ?? existing.reviewNotes,
        reviewedBy: reviewedBy ?? existing.reviewedBy,
      },
    });

    if (existing.enquiryId) {
      let enquiryStage: any = null;
      if (cleanStatus === ApplicationStatus.UNDER_VERIFICATION) enquiryStage = 'UNDER_REVIEW';
      else if (cleanStatus === ApplicationStatus.APPROVED) enquiryStage = 'APPROVED';
      else if (cleanStatus === ApplicationStatus.ENROLLED) enquiryStage = 'ADMITTED';
      else if (cleanStatus === ApplicationStatus.REJECTED) enquiryStage = 'REJECTED';

      if (enquiryStage) {
        await this.prisma.enquiry.update({
          where: { id: existing.enquiryId },
          data: {
            pipelineStage: enquiryStage,
            ...(cleanStatus === ApplicationStatus.ENROLLED
              ? { status: 'ADMITTED' }
              : cleanStatus === ApplicationStatus.REJECTED
                ? { status: 'REJECTED' }
                : {}),
          },
        });
      }
    }

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        action: `APPLICATION_${cleanStatus}`,
        resource: 'AdmissionApplication',
        details: {
          applicationNumber: existing.applicationNumber,
          previousStatus: existing.status,
          newStatus: cleanStatus,
          reviewedBy,
        },
      },
    }).catch(() => undefined);

    const cleanEmail = existing.fatherEmail?.trim() || null;
    void this.notifications?.emit({
      eventKey: 'APPLICATION_STATUS_UPDATED',
      tenantId,
      idempotencyKey: `APP_STATUS:${updated.id}:${cleanStatus}:${Date.now()}`,
      title: `Application ${existing.applicationNumber} Status: ${cleanStatus}`,
      summary: `Admission application ${existing.applicationNumber} for ${existing.studentFirstName} ${existing.studentLastName} (${existing.applyingForClass}) has been marked ${cleanStatus}.`,
      actorName: reviewedBy || 'Admissions Team',
      audiences: cleanEmail
        ? ['SCHOOL_ADMIN', 'STUDENT_PARENT']
        : ['SCHOOL_ADMIN'],
      extraRecipients: cleanEmail
        ? [
            {
              audience: 'STUDENT_PARENT',
              email: cleanEmail,
              name: existing.fatherName,
              roleLabel: 'APPLICANT_GUARDIAN',
            },
          ]
        : [],
      details: [
        { label: 'Application No.', value: existing.applicationNumber },
        { label: 'Student', value: `${existing.studentFirstName} ${existing.studentLastName}`.trim() },
        { label: 'Previous Status', value: existing.status },
        { label: 'New Status', value: cleanStatus },
      ],
      ctaLabel: 'Open Application',
      ctaPath: '/admissions/applications',
    });

    return {
      success: true,
      message: `Application ${existing.applicationNumber} updated to ${cleanStatus}.`,
      application: updated,
    };
  }

  async verifyDocument(
    tenantId: string,
    applicationId: string,
    body: { docId: string; status: 'verified' | 'rejected'; rejectionReason?: string },
    reviewerName: string
  ) {
    if (!body?.docId || !['verified', 'rejected'].includes(body?.status)) {
      throw new BadRequestException('docId and valid status ("verified" or "rejected") are required.');
    }

    const existing = await this.prisma.admissionApplication.findFirst({
      where: { id: applicationId, tenantId },
    });

    if (!existing) {
      throw new NotFoundException(`Application with ID "${applicationId}" not found.`);
    }

    const docs = Array.isArray(existing.documents)
      ? ([...existing.documents] as unknown as StoredApplicationDocument[])
      : [];

    const idx = docs.findIndex((d) => d.id === body.docId);
    if (idx === -1) {
      throw new NotFoundException(`Document "${body.docId}" not found on application.`);
    }

    if (body.status === 'rejected' && !body.rejectionReason?.trim()) {
      throw new BadRequestException('Rejection reason is required when rejecting a document.');
    }

    docs[idx] = {
      ...docs[idx],
      status: body.status,
      verifiedBy: reviewerName,
      verifiedAt: new Date().toISOString().split('T')[0],
      rejectionReason: body.status === 'rejected' ? body.rejectionReason?.trim() : undefined,
    };

    const anyRejected = docs.some((d) => d.status === 'rejected');
    const nextStatus =
      existing.status === ApplicationStatus.ENROLLED
        ? ApplicationStatus.ENROLLED
        : anyRejected
          ? ApplicationStatus.DOCUMENTS_PENDING
          : ApplicationStatus.UNDER_VERIFICATION;

    const updated = await this.prisma.admissionApplication.update({
      where: { id: applicationId },
      data: {
        documents: docs as unknown as Prisma.InputJsonValue,
        status: nextStatus,
        reviewedBy: reviewerName,
      },
    });

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        action: body.status === 'verified' ? 'DOCUMENT_VERIFIED' : 'DOCUMENT_REJECTED',
        resource: 'AdmissionApplication',
        details: {
          applicationNumber: existing.applicationNumber,
          docId: body.docId,
          docLabel: docs[idx].label,
          reviewerName,
        },
      },
    }).catch(() => undefined);

    const parentEmail = existing.fatherEmail?.trim() || null;
    void this.notifications?.emit({
      eventKey: 'ADMISSION_DOCUMENT_REVIEWED',
      tenantId,
      idempotencyKey: `APP_DOC:${updated.id}:${body.docId}:${body.status}:${Date.now()}`,
      title: `Document ${body.status === 'verified' ? 'Verified' : 'Rejected'}: ${docs[idx].label}`,
      summary: `Document "${docs[idx].label}" for application ${existing.applicationNumber} was marked ${body.status} by ${reviewerName}.`,
      actorName: reviewerName,
      audiences: parentEmail
        ? ['SCHOOL_ADMIN', 'STUDENT_PARENT']
        : ['SCHOOL_ADMIN'],
      extraRecipients: parentEmail
        ? [
            {
              audience: 'STUDENT_PARENT',
              email: parentEmail,
              name: existing.fatherName,
              roleLabel: 'APPLICANT_GUARDIAN',
            },
          ]
        : [],
      details: [
        { label: 'Application No.', value: existing.applicationNumber },
        { label: 'Document', value: docs[idx].label },
        { label: 'Decision', value: body.status.toUpperCase() },
        ...(body.rejectionReason
          ? [{ label: 'Reason', value: body.rejectionReason.trim() }]
          : []),
      ],
      ctaLabel: 'View Document Verification',
      ctaPath: '/admissions/document-verification',
    });

    return {
      success: true,
      message: `${docs[idx].label} marked as ${body.status}.`,
      application: updated,
    };
  }

  /**
   * Atomically converts an AdmissionApplication into a permanent Student + Guardian record
   * inside the school's Class & Section, preserving the exact uploaded R2 photoUrl
   * and generating a unique Admission Number + cryptographic QR hash.
   */
  async enrollStudent(
    tenantId: string,
    applicationId: string,
    body: { sectionName?: string; rollNo?: string; academicSessionId?: string },
    actorName: string
  ) {
    const cleanSection = (body?.sectionName || 'A').trim().toUpperCase() || 'A';
    const cleanRollNo = body?.rollNo?.trim() || null;

    const enrolledResult = await this.prisma.$transaction(
      async (tx) => {
        const application = await tx.admissionApplication.findFirst({
          where: { id: applicationId, tenantId },
        });

        if (!application) {
          throw new NotFoundException(`Application with ID "${applicationId}" not found.`);
        }

        if (application.enrolledStudentId || application.status === ApplicationStatus.ENROLLED) {
          throw new ConflictException(
            `Application ${application.applicationNumber} is already enrolled into Student Master.`
          );
        }

        const { branch, session } = await resolveOrCreateBranchAndSession(tx, tenantId, {
          academicSessionId: body?.academicSessionId,
        });

        const { classRow, sectionRow } = await resolveOrCreateClassAndSection(
          tx,
          tenantId,
          branch.id,
          session.id,
          application.applyingForClass,
          cleanSection
        );

        const admissionNo = await generateCollisionFreeAdmissionNo(tx, tenantId);
        const qrTokenHash = buildStudentQrTokenHash(tenantId, admissionNo);

        // Rotate exact admission photo & student/guardian details (Single Source of Truth)
        const student = await tx.student.create({
          data: {
            tenantId,
            sectionId: sectionRow.id,
            admissionNo,
            rollNo: cleanRollNo,
            firstName: application.studentFirstName,
            lastName: application.studentLastName,
            gender: application.gender.toUpperCase(),
            dateOfBirth: application.dateOfBirth,
            bloodGroup: application.bloodGroup,
            photoUrl: application.studentPhotoUrl,
            qrTokenHash,
            status: 'ACTIVE',
          },
        });

        await tx.guardian.create({
          data: {
            tenantId,
            studentId: student.id,
            relation: 'FATHER',
            fullName: application.fatherName,
            phone: application.fatherMobile,
            email: application.fatherEmail,
            isPrimary: true,
            whatsappAlert: true,
          },
        });

        if (
          application.motherName &&
          application.motherName !== 'Not Specified' &&
          application.motherMobile
        ) {
          await tx.guardian.create({
            data: {
              tenantId,
              studentId: student.id,
              relation: 'MOTHER',
              fullName: application.motherName,
              phone: application.motherMobile,
              email: application.motherEmail,
              isPrimary: false,
              whatsappAlert: true,
            },
          });
        }

        const updatedApplication = await tx.admissionApplication.update({
          where: { id: application.id },
          data: {
            status: ApplicationStatus.ENROLLED,
            enrolledStudentId: student.id,
            enrolledAt: new Date(),
            assignedSectionName: sectionRow.name,
            reviewedBy: actorName,
          },
        });

        if (application.enquiryId) {
          await tx.enquiry.update({
            where: { id: application.enquiryId },
            data: {
              pipelineStage: 'ADMITTED',
              status: 'ADMITTED',
            },
          });
        }

        await tx.auditLog?.create({
          data: {
            tenantId,
            action: 'STUDENT_ENROLLED',
            resource: 'Student',
            details: {
              studentId: student.id,
              admissionNo,
              applicationNumber: application.applicationNumber,
              class: classRow.name,
              section: sectionRow.name,
              photoUrlRotated: Boolean(student.photoUrl),
              enrolledBy: actorName,
            },
          },
        });

        return {
          success: true,
          message: `${student.firstName} ${student.lastName} enrolled cleanly into ${classRow.name} - Section ${sectionRow.name} (${admissionNo}). Same photo & profile preserved.`,
          student: {
            ...student,
            className: classRow.name,
            sectionName: sectionRow.name,
          },
          application: updatedApplication,
        };
      },
      { maxWait: 10000, timeout: 30000 }
    );

    const guardianEmail = enrolledResult.application.fatherEmail?.trim() || null;
    void this.notifications?.emit({
      eventKey: 'STUDENT_ENROLLED',
      tenantId,
      idempotencyKey: `STUDENT_ENROLLED:${enrolledResult.student.id}`,
      title: `Student Officially Enrolled: ${enrolledResult.student.firstName} ${enrolledResult.student.lastName}`,
      summary: `${enrolledResult.student.firstName} ${enrolledResult.student.lastName} (${enrolledResult.student.admissionNo}) has been enrolled into ${enrolledResult.student.className} - Section ${enrolledResult.student.sectionName}.`,
      actorName,
      audiences: guardianEmail
        ? ['PLATFORM_ADMIN', 'SCHOOL_ADMIN', 'STUDENT_PARENT']
        : ['PLATFORM_ADMIN', 'SCHOOL_ADMIN'],
      extraRecipients: guardianEmail
        ? [
            {
              audience: 'STUDENT_PARENT',
              email: guardianEmail,
              name: enrolledResult.application.fatherName,
              roleLabel: 'GUARDIAN',
            },
          ]
        : [],
      details: [
        { label: 'Admission No.', value: enrolledResult.student.admissionNo },
        {
          label: 'Class & Section',
          value: `${enrolledResult.student.className} - ${enrolledResult.student.sectionName}`,
        },
        { label: 'Application No.', value: enrolledResult.application.applicationNumber },
      ],
      ctaLabel: 'View Enrolled Students',
      ctaPath: '/academics/students',
    });

    return enrolledResult;
  }
}
