import { createHash, randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { LockScopeType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';

export function buildCanonicalIntegrityHash(snapshot: unknown): string {
  const serialized = JSON.stringify(snapshot ?? {});
  return createHash('sha256').update(serialized).digest('hex');
}

export function generateVerificationId(schoolPrefix = 'ANV'): string {
  const safePrefix = schoolPrefix
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, 6) || 'ANV';
  const rand = randomBytes(5).toString('hex').toUpperCase();
  return `${safePrefix}-RC-${new Date().getFullYear()}-${rand}`;
}

/**
 * ENGINE 3 — Approval & Version Control Engine
 * Handles submission locking, Principal Approve/Reject (stays locked on reject),
 * immutable snapshots with SHA-256 verification hashes, and granular
 * Teacher/Subject/Class/Section/Student unlock audit logging.
 */
@Injectable()
export class ApprovalVersionEngineService {
  constructor(private readonly prisma: PrismaService) {}

  async submitReportCard(
    tenantId: string,
    reportCardId: string,
    actorUserId: string,
    actorName?: string
  ) {
    const card = await this.prisma.studentReportCard.findFirst({
      where: { id: reportCardId, tenantId },
    });
    if (!card) {
      throw new NotFoundException('Report card not found.');
    }
    if (card.isLocked || card.workflowState === 'REJECTED_LOCKED') {
      throw new ForbiddenException(
        'Report card is already locked. Contact Principal/Admin to unlock.'
      );
    }

    const updated = await this.prisma.studentReportCard.update({
      where: { id: card.id },
      data: {
        workflowState: 'SUBMITTED',
        isLocked: true,
        submittedByUserId: actorUserId,
        submittedAt: new Date(),
      },
    });

    await this.prisma.academicLockAuditLog.create({
      data: {
        tenantId,
        scopeType: 'STUDENT',
        scopeId: card.studentId,
        action: 'SUBMIT',
        previousState: card.workflowState,
        newState: 'SUBMITTED',
        previousVersion: card.currentVersion,
        newVersion: card.currentVersion,
        reason: 'Teacher submitted report card for Principal approval (auto-locked).',
        actorUserId,
        actorName: actorName || null,
      },
    });

    return updated;
  }

  async approveReportCard(
    tenantId: string,
    reportCardId: string,
    actorUserId: string,
    actorName?: string,
    principalRemark?: string
  ) {
    const card = await this.prisma.studentReportCard.findFirst({
      where: { id: reportCardId, tenantId },
      include: {
        student: {
          select: {
            id: true,
            admissionNo: true,
            firstName: true,
            lastName: true,
            rollNo: true,
          },
        },
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
        academicSession: { select: { id: true, name: true } },
        tenant: { select: { id: true, name: true, schoolCode: true } },
      },
    });
    if (!card) {
      throw new NotFoundException('Report card not found.');
    }

    const verificationId = generateVerificationId(card.tenant.schoolCode);
    const snapshot = {
      reportCardId: card.id,
      versionNumber: card.currentVersion,
      schoolName: card.tenant.name,
      academicSession: card.academicSession.name,
      termKey: card.termKey,
      student: card.student,
      class: card.class,
      section: card.section,
      totalObtained: Number(card.totalObtained),
      totalMaxMarks: Number(card.totalMaxMarks),
      percentage: Number(card.percentage),
      overallGrade: card.overallGrade,
      resultStatus: card.resultStatus,
      attendancePresent: card.attendancePresent,
      attendanceTotalDays: card.attendanceTotalDays,
      attendancePercent: card.attendancePercent ? Number(card.attendancePercent) : null,
      subjects: card.subjectsSnapshotJson,
      coScholastic: card.coScholasticJson,
      teacherRemark: card.teacherRemark,
      principalRemark: principalRemark ?? card.principalRemark,
    };
    const integrityHash = buildCanonicalIntegrityHash(snapshot);

    const [updatedCard, versionRow] = await this.prisma.$transaction([
      this.prisma.studentReportCard.update({
        where: { id: card.id },
        data: {
          workflowState: 'APPROVED',
          isLocked: true,
          approvedByUserId: actorUserId,
          approvedAt: new Date(),
          principalRemark: principalRemark ?? card.principalRemark,
          verificationId,
          rejectedReason: null,
        },
      }),
      this.prisma.studentReportCardVersion.create({
        data: {
          tenantId,
          reportCardId: card.id,
          versionNumber: card.currentVersion,
          verificationId,
          integrityHash,
          verificationStatus: 'VALID',
          snapshotJson: snapshot as Prisma.InputJsonValue,
          formulaVersion: card.formulaVersion,
          approvedByUserId: actorUserId,
          approvedAt: new Date(),
        },
      }),
      this.prisma.academicLockAuditLog.create({
        data: {
          tenantId,
          scopeType: 'STUDENT',
          scopeId: card.studentId,
          action: 'APPROVE',
          previousState: card.workflowState,
          newState: 'APPROVED',
          previousVersion: card.currentVersion,
          newVersion: card.currentVersion,
          reason: 'Principal approved report card and created immutable snapshot.',
          actorUserId,
          actorName: actorName || null,
          metadataJson: { verificationId, integrityHash },
        },
      }),
    ]);

    return { reportCard: updatedCard, snapshotVersion: versionRow };
  }

  async rejectReportCard(
    tenantId: string,
    reportCardId: string,
    actorUserId: string,
    reason: string,
    actorName?: string
  ) {
    if (!reason?.trim()) {
      throw new BadRequestException('Rejection reason is mandatory.');
    }
    const card = await this.prisma.studentReportCard.findFirst({
      where: { id: reportCardId, tenantId },
    });
    if (!card) {
      throw new NotFoundException('Report card not found.');
    }

    // Strict PRD rule: stays LOCKED even after rejection; teacher cannot self-unlock!
    const updated = await this.prisma.studentReportCard.update({
      where: { id: card.id },
      data: {
        workflowState: 'REJECTED_LOCKED',
        isLocked: true,
        rejectedReason: reason.trim(),
      },
    });

    await this.prisma.academicLockAuditLog.create({
      data: {
        tenantId,
        scopeType: 'STUDENT',
        scopeId: card.studentId,
        action: 'REJECT',
        previousState: card.workflowState,
        newState: 'REJECTED_LOCKED',
        previousVersion: card.currentVersion,
        newVersion: card.currentVersion,
        reason: reason.trim(),
        actorUserId,
        actorName: actorName || null,
      },
    });

    return updated;
  }

  async publishReportCard(
    tenantId: string,
    reportCardId: string,
    actorUserId: string,
    actorName?: string
  ) {
    const card = await this.prisma.studentReportCard.findFirst({
      where: { id: reportCardId, tenantId },
    });
    if (!card) {
      throw new NotFoundException('Report card not found.');
    }
    if (card.workflowState !== 'APPROVED' && card.workflowState !== 'PUBLISHED') {
      throw new BadRequestException(
        'Only an APPROVED report card can be published to parents.'
      );
    }

    const updated = await this.prisma.studentReportCard.update({
      where: { id: card.id },
      data: {
        workflowState: 'PUBLISHED',
        isLocked: true,
        publishedByUserId: actorUserId,
        publishedAt: new Date(),
      },
    });

    await this.prisma.studentReportCardVersion.updateMany({
      where: {
        tenantId,
        reportCardId: card.id,
        versionNumber: card.currentVersion,
      },
      data: {
        publishedByUserId: actorUserId,
        publishedAt: new Date(),
      },
    });

    await this.prisma.academicLockAuditLog.create({
      data: {
        tenantId,
        scopeType: 'STUDENT',
        scopeId: card.studentId,
        action: 'PUBLISH',
        previousState: card.workflowState,
        newState: 'PUBLISHED',
        previousVersion: card.currentVersion,
        newVersion: card.currentVersion,
        reason: 'Published verified report card to Parent Portal.',
        actorUserId,
        actorName: actorName || null,
      },
    });

    return updated;
  }

  /**
   * Granular Principal/Admin Unlock across Teacher, Subject, Class, Section, Student, or ExamCycle.
   * Supersedes any previously published verification version when a Student report card is reopened.
   */
  async granularUnlock(
    tenantId: string,
    actorUserId: string,
    input: {
      scopeType: LockScopeType;
      scopeId: string;
      reason: string;
      actorName?: string;
    }
  ) {
    if (!input.reason?.trim()) {
      throw new BadRequestException('Reason is mandatory for every unlock operation.');
    }

    let affectedMarks = 0;
    let affectedCards = 0;

    if (input.scopeType === 'STUDENT') {
      const cards = await this.prisma.studentReportCard.findMany({
        where: { tenantId, studentId: input.scopeId },
      });
      for (const card of cards) {
        await this.prisma.studentReportCardVersion.updateMany({
          where: {
            tenantId,
            reportCardId: card.id,
            verificationStatus: 'VALID',
          },
          data: {
            verificationStatus: 'SUPERSEDED',
            revokedReason: input.reason.trim(),
            revokedAt: new Date(),
          },
        });
        await this.prisma.studentReportCard.update({
          where: { id: card.id },
          data: {
            isLocked: false,
            workflowState: 'DRAFT',
            currentVersion: { increment: 1 },
          },
        });
        affectedCards += 1;
      }
      const markRes = await this.prisma.studentMarkEntry.updateMany({
        where: { tenantId, studentId: input.scopeId },
        data: { isLocked: false, workflowState: 'DRAFT' },
      });
      affectedMarks = markRes.count;
    } else if (input.scopeType === 'TEACHER') {
      const markRes = await this.prisma.studentMarkEntry.updateMany({
        where: { tenantId, teacherUserId: input.scopeId },
        data: { isLocked: false, workflowState: 'DRAFT' },
      });
      affectedMarks = markRes.count;
    } else if (input.scopeType === 'SUBJECT') {
      const markRes = await this.prisma.studentMarkEntry.updateMany({
        where: { tenantId, subjectId: input.scopeId },
        data: { isLocked: false, workflowState: 'DRAFT' },
      });
      affectedMarks = markRes.count;
    } else if (input.scopeType === 'CLASS') {
      const [markRes, cardRes] = await Promise.all([
        this.prisma.studentMarkEntry.updateMany({
          where: { tenantId, classId: input.scopeId },
          data: { isLocked: false, workflowState: 'DRAFT' },
        }),
        this.prisma.studentReportCard.updateMany({
          where: { tenantId, classId: input.scopeId },
          data: {
            isLocked: false,
            workflowState: 'DRAFT',
            currentVersion: { increment: 1 },
          },
        }),
      ]);
      affectedMarks = markRes.count;
      affectedCards = cardRes.count;
    } else if (input.scopeType === 'SECTION') {
      const [markRes, cardRes] = await Promise.all([
        this.prisma.studentMarkEntry.updateMany({
          where: { tenantId, sectionId: input.scopeId },
          data: { isLocked: false, workflowState: 'DRAFT' },
        }),
        this.prisma.studentReportCard.updateMany({
          where: { tenantId, sectionId: input.scopeId },
          data: {
            isLocked: false,
            workflowState: 'DRAFT',
            currentVersion: { increment: 1 },
          },
        }),
      ]);
      affectedMarks = markRes.count;
      affectedCards = cardRes.count;
    } else if (input.scopeType === 'EXAM_CYCLE') {
      const markRes = await this.prisma.studentMarkEntry.updateMany({
        where: { tenantId, examCycleId: input.scopeId },
        data: { isLocked: false, workflowState: 'DRAFT' },
      });
      affectedMarks = markRes.count;
    }

    const log = await this.prisma.academicLockAuditLog.create({
      data: {
        tenantId,
        scopeType: input.scopeType,
        scopeId: input.scopeId,
        action: 'UNLOCK',
        previousState: 'LOCKED',
        newState: 'DRAFT',
        reason: input.reason.trim(),
        actorUserId,
        actorName: input.actorName || null,
        metadataJson: { affectedMarks, affectedCards },
      },
    });

    return {
      success: true,
      affectedMarks,
      affectedCards,
      auditLog: log,
    };
  }

  /**
   * Public Zero-PII QR Marksheet Verification.
   * Never exposes private student marks, names, or contact details.
   */
  async verifyDocumentByCode(verificationId: string) {
    const code = (verificationId || '').trim().toUpperCase();
    if (!code) {
      return { status: 'NOT_FOUND', valid: false };
    }

    const record = await this.prisma.studentReportCardVersion.findUnique({
      where: { verificationId: code },
      include: {
        tenant: { select: { name: true, schoolCode: true } },
        reportCard: {
          select: {
            termKey: true,
            academicSession: { select: { name: true } },
          },
        },
      },
    });

    if (!record) {
      return { status: 'NOT_FOUND', valid: false };
    }

    return {
      status: record.verificationStatus,
      valid: record.verificationStatus === 'VALID',
      verificationId: record.verificationId,
      schoolName: record.tenant.name,
      documentType: `Official Report Card (${record.reportCard.termKey})`,
      academicSession: record.reportCard.academicSession.name,
      versionNumber: record.versionNumber,
      issueDate: record.publishedAt || record.approvedAt || record.createdAt,
      integrityHashPrefix: record.integrityHash.slice(0, 16),
    };
  }

  async listLockAuditLogs(
    tenantId: string,
    filters?: { scopeType?: LockScopeType; scopeId?: string; limit?: number }
  ) {
    return this.prisma.academicLockAuditLog.findMany({
      where: {
        tenantId,
        ...(filters?.scopeType ? { scopeType: filters.scopeType } : {}),
        ...(filters?.scopeId ? { scopeId: filters.scopeId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(filters?.limit || 100, 200),
    });
  }
}
