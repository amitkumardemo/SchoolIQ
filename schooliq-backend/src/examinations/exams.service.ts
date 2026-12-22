import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { ExamStatus, ExamType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { EmailNotificationService } from '../notifications/email-notification.service.js';
import {
  assertExaminationsModuleEnabled,
  assertPositiveNumber,
  EXAM_ADMIN_ROLES,
  sanitizePagination,
} from './examination-access.util.js';
import {
  generateCollisionFreeAdmissionNo,
  parseNumericGrade,
  resolveOrCreateBranchAndSession,
  resolveOrCreateClassAndSection,
} from '../school-students/student-enrollment.helper.js';
import {
  executeStudentBulkImport,
  type BulkImportStudentsDto,
} from '../school-students/student-bulk-import.helper.js';

const VALID_EXAM_TYPES: ExamType[] = [
  'UNIT_TEST',
  'MID_TERM',
  'FINAL',
  'PRACTICE',
  'MOCK',
  'ENTRANCE',
];

const VALID_EXAM_STATUSES: ExamStatus[] = [
  'DRAFT',
  'FINALIZED',
  'PUBLISHED',
  'COMPLETED',
  'ARCHIVED',
];

const ALLOWED_STATUS_TRANSITIONS: Record<ExamStatus, ExamStatus[]> = {
  DRAFT: ['FINALIZED', 'ARCHIVED'],
  FINALIZED: ['PUBLISHED', 'DRAFT', 'ARCHIVED'],
  PUBLISHED: ['DRAFT', 'COMPLETED', 'ARCHIVED'],
  COMPLETED: ['ARCHIVED'],
  ARCHIVED: [],
};

function deterministicRotate<T>(items: T[], shift: number): T[] {
  if (items.length <= 1 || shift === 0) return [...items];
  const offset = ((shift % items.length) + items.length) % items.length;
  return [...items.slice(offset), ...items.slice(0, offset)];
}

@Injectable()
export class ExamsService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notifications?: EmailNotificationService
  ) { }

  async getCreationContext(tenantId: string) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const [tenant, sessions, classes, subjects, studentCount] = await Promise.all([
      this.prisma.tenant.findUnique({
        where: { id: tenantId },
        select: {
          id: true,
          name: true,
          schoolCode: true,
          affiliationBoard: true,
          campusAddress: true,
          city: true,
          state: true,
          logoUrl: true,
        },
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
            select: { id: true, name: true, capacity: true },
          },
        },
      }),
      this.prisma.subject.findMany({
        where: { tenantId, isActive: true },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, code: true },
      }),
      this.prisma.student.count({ where: { tenantId, status: 'ACTIVE', recordType: 'REGULAR' } }),
    ]);

    if (!tenant) {
      throw new NotFoundException('School tenant not found.');
    }

    return {
      success: true,
      school: {
        id: tenant.id,
        name: tenant.name,
        schoolCode: tenant.schoolCode,
        board: tenant.affiliationBoard,
        address: tenant.campusAddress,
        city: tenant.city,
        state: tenant.state,
        logoUrl: tenant.logoUrl,
      },
      academicSessions: sessions,
      classes,
      subjects,
      activeStudentCount: studentCount,
    };
  }

  async ensureClassAndSection(
    tenantId: string,
    actor: JwtPayload,
    body: { className?: string; sectionName?: string; sessionName?: string; academicSessionId?: string }
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const className = (body?.className || '').trim();
    if (!className) {
      throw new BadRequestException('className is required.');
    }
    const sectionName = (body?.sectionName || 'A').trim() || 'A';

    const created = await this.prisma.$transaction(async (tx) => {
      const { branch, session } = await resolveOrCreateBranchAndSession(tx, tenantId, {
        academicSessionId: body?.academicSessionId,
        sessionName: body?.sessionName,
      });
      const { classRow, sectionRow } = await resolveOrCreateClassAndSection(
        tx,
        tenantId,
        branch.id,
        session.id,
        className,
        sectionName
      );

      await tx.auditLog?.create({
        data: {
          tenantId,
          userId: actor.sub || null,
          action: 'EXAM_CLASS_ENSURED',
          resource: 'Class',
          details: {
            classId: classRow.id,
            className: classRow.name,
            numericGrade: parseNumericGrade(className),
            sectionId: sectionRow.id,
            sectionName: sectionRow.name,
          },
        },
      });

      return { session, classRow, sectionRow };
    });

    return {
      success: true,
      academicSession: created.session,
      class: created.classRow,
      section: created.sectionRow,
    };
  }

  async list(
    tenantId: string,
    query: {
      page?: string;
      limit?: string;
      status?: string;
      classId?: string;
      subjectId?: string;
      academicSessionId?: string;
      search?: string;
      studentOnlyPublished?: boolean;
    }
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const { page, limit, skip } = sanitizePagination(query?.page, query?.limit);
    const where: any = { tenantId };

    if (query?.studentOnlyPublished) {
      where.status = { in: ['PUBLISHED', 'COMPLETED'] };
    } else if (query?.status?.trim()) {
      const st = query.status.trim().toUpperCase() as ExamStatus;
      if (!VALID_EXAM_STATUSES.includes(st)) {
        throw new BadRequestException(`Invalid exam status "${query.status}".`);
      }
      where.status = st;
    }

    if (query?.classId?.trim()) where.classId = query.classId.trim();
    if (query?.subjectId?.trim()) where.subjectId = query.subjectId.trim();
    if (query?.academicSessionId?.trim()) {
      where.academicSessionId = query.academicSessionId.trim();
    }
    if (query?.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { paperCode: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [total, exams] = await Promise.all([
      this.prisma.exam.count({ where }),
      this.prisma.exam.findMany({
        where,
        orderBy: [{ examDate: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
        include: {
          academicSession: { select: { id: true, name: true } },
          class: { select: { id: true, name: true } },
          section: { select: { id: true, name: true } },
          subject: { select: { id: true, name: true, code: true } },
          _count: {
            select: {
              sections: true,
              examQuestions: true,
              paperSets: true,
              studentExams: true,
            },
          },
        },
      }),
    ]);

    return {
      success: true,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      exams,
    };
  }

  async findByIdForStaff(tenantId: string, examId: string) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const exam = await this.prisma.exam.findFirst({
      where: { id: examId, tenantId },
      include: {
        academicSession: { select: { id: true, name: true } },
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true, code: true } },
        sections: { orderBy: { orderIndex: 'asc' } },
        examQuestions: {
          orderBy: { questionNumber: 'asc' },
          include: {
            question: {
              include: {
                options: { orderBy: { orderIndex: 'asc' } },
              },
            },
          },
        },
        paperSets: { orderBy: { setCode: 'asc' } },
        _count: { select: { studentExams: true, answerKeys: true } },
      },
    });
    if (!exam) {
      throw new NotFoundException(`Exam "${examId}" not found for this school.`);
    }
    return { success: true, exam };
  }

  async create(tenantId: string, actor: JwtPayload, body: any) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const title = (body?.title || '').trim();
    const academicSessionId = (body?.academicSessionId || '').trim();
    const classId = (body?.classId || '').trim();
    const subjectId = (body?.subjectId || '').trim();
    const sectionId = (body?.sectionId || '').trim() || null;

    if (!title) throw new BadRequestException('Exam title is required.');
    if (!academicSessionId) throw new BadRequestException('academicSessionId is required.');
    if (!classId) throw new BadRequestException('classId is required.');
    if (!subjectId) throw new BadRequestException('subjectId is required.');

    const examTypeRaw = (body?.examType || 'MID_TERM').trim().toUpperCase() as ExamType;
    if (!VALID_EXAM_TYPES.includes(examTypeRaw)) {
      throw new BadRequestException(
        `Invalid examType "${body?.examType}". Allowed: ${VALID_EXAM_TYPES.join(', ')}`
      );
    }

    const durationMinutes = Math.floor(
      assertPositiveNumber(body?.durationMinutes ?? 180, 'durationMinutes')
    );
    const maxMarks = assertPositiveNumber(body?.maxMarks ?? 100, 'maxMarks');
    const passingMarks = assertPositiveNumber(body?.passingMarks ?? 33, 'passingMarks', true);
    if (passingMarks > maxMarks) {
      throw new BadRequestException('passingMarks cannot exceed maxMarks.');
    }
    const defaultNegativeMarks = assertPositiveNumber(
      body?.defaultNegativeMarks ?? 0,
      'defaultNegativeMarks',
      true
    );

    let examDate: Date | null = null;
    if (body?.examDate) {
      const parsed = new Date(body.examDate);
      if (Number.isNaN(parsed.getTime())) {
        throw new BadRequestException('Invalid examDate format.');
      }
      examDate = parsed;
    }

    const [sessionRow, classRow, subjectRow, sectionRow] = await Promise.all([
      this.prisma.academicSession.findFirst({
        where: { id: academicSessionId, tenantId },
        select: { id: true },
      }),
      this.prisma.class.findFirst({
        where: { id: classId, tenantId },
        select: { id: true },
      }),
      this.prisma.subject.findFirst({
        where: { id: subjectId, tenantId },
        select: { id: true },
      }),
      sectionId
        ? this.prisma.section.findFirst({
          where: { id: sectionId, tenantId, classId },
          select: { id: true },
        })
        : Promise.resolve(null),
    ]);

    if (!sessionRow) {
      throw new NotFoundException(`Academic session "${academicSessionId}" not found for this school.`);
    }
    if (!classRow) {
      throw new NotFoundException(`Class "${classId}" not found for this school.`);
    }
    if (!subjectRow) {
      throw new NotFoundException(`Subject "${subjectId}" not found for this school.`);
    }
    if (sectionId && !sectionRow) {
      throw new NotFoundException(`Section "${sectionId}" not found in the selected class/school.`);
    }

    const initialSections = Array.isArray(body?.sections) ? body.sections : [];

    const created = await this.prisma.$transaction(async (tx) => {
      const exam = await tx.exam.create({
        data: {
          tenantId,
          academicSessionId,
          classId,
          sectionId,
          subjectId,
          title,
          paperCode: body?.paperCode?.trim() || null,
          examType: examTypeRaw,
          examDate,
          startTime: body?.startTime?.trim() || null,
          endTime: body?.endTime?.trim() || null,
          durationMinutes,
          maxMarks,
          passingMarks,
          negativeMarkingEnabled: Boolean(body?.negativeMarkingEnabled),
          defaultNegativeMarks,
          instructions: body?.instructions?.trim() || null,
          gradeScale: body?.gradeScale ?? undefined,
          evaluationConfig: body?.evaluationConfig ?? undefined,
          status: 'DRAFT',
          createdByUserId: actor.sub || null,
          sections: initialSections.length
            ? {
              create: initialSections.map((sec: any, idx: number) => ({
                tenantId,
                code: (sec?.code || String.fromCharCode(65 + idx)).trim().toUpperCase(),
                title: (sec?.title || `Section ${String.fromCharCode(65 + idx)}`).trim(),
                description: sec?.description?.trim() || null,
                instructions: sec?.instructions?.trim() || null,
                orderIndex: Number(sec?.orderIndex ?? idx + 1),
                totalMarks: 0,
              })),
            }
            : undefined,
        },
        include: {
          sections: { orderBy: { orderIndex: 'asc' } },
          subject: { select: { id: true, name: true, code: true } },
          class: { select: { id: true, name: true } },
        },
      });

      await tx.auditLog?.create({
        data: {
          tenantId,
          userId: actor.sub || null,
          action: 'EXAM_CREATED',
          resource: 'Exam',
          details: { examId: exam.id, title: exam.title, classId, subjectId },
        },
      });

      return exam;
    });

    void this.notifications?.emit({
      eventKey: 'EXAM_CREATED',
      tenantId,
      idempotencyKey: `EXAM_CREATED:${created.id}`,
      title: `New Examination Scheduled: ${created.title}`,
      summary: `Exam "${created.title}" has been created for ${created.class?.name || 'Class'} — ${created.subject?.name || 'Subject'} (${created.maxMarks} marks).`,
      actorUserId: actor.sub,
      actorEmail: actor.email,
      actorName: actor.name,
      audiences: ['SCHOOL_ADMIN'],
      details: [
        { label: 'Exam Title', value: created.title },
        { label: 'Class', value: created.class?.name || 'N/A' },
        { label: 'Subject', value: created.subject?.name || 'N/A' },
        { label: 'Total Marks', value: String(created.maxMarks) },
      ],
      ctaLabel: 'Open Question Paper Studio',
      ctaPath: '/examination/examinations',
    });

    return { success: true, exam: created };
  }

  async updateDraft(
    tenantId: string,
    examId: string,
    actor: JwtPayload,
    body: any
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const exam = await this.prisma.exam.findFirst({
      where: { id: examId, tenantId },
    });
    if (!exam) {
      throw new NotFoundException(`Exam "${examId}" not found for this school.`);
    }
    if (exam.status !== 'DRAFT') {
      throw new ConflictException('Exam metadata can only be modified while in DRAFT status.');
    }

    const nextTitle = body?.title !== undefined ? String(body.title).trim() : exam.title;
    if (!nextTitle) throw new BadRequestException('Exam title cannot be empty.');

    const nextMaxMarks =
      body?.maxMarks !== undefined
        ? assertPositiveNumber(body.maxMarks, 'maxMarks')
        : Number(exam.maxMarks);
    const nextPassingMarks =
      body?.passingMarks !== undefined
        ? assertPositiveNumber(body.passingMarks, 'passingMarks', true)
        : Number(exam.passingMarks);
    if (nextPassingMarks > nextMaxMarks) {
      throw new BadRequestException('passingMarks cannot exceed maxMarks.');
    }

    const nextDuration =
      body?.durationMinutes !== undefined
        ? Math.floor(assertPositiveNumber(body.durationMinutes, 'durationMinutes'))
        : exam.durationMinutes;
    const nextDefaultNeg =
      body?.defaultNegativeMarks !== undefined
        ? assertPositiveNumber(body.defaultNegativeMarks, 'defaultNegativeMarks', true)
        : Number(exam.defaultNegativeMarks);

    let nextExamDate = exam.examDate;
    if (body?.examDate !== undefined) {
      if (!body.examDate) {
        nextExamDate = null;
      } else {
        const parsed = new Date(body.examDate);
        if (Number.isNaN(parsed.getTime())) {
          throw new BadRequestException('Invalid examDate format.');
        }
        nextExamDate = parsed;
      }
    }

    let nextType = exam.examType;
    if (body?.examType !== undefined) {
      const candidate = String(body.examType).trim().toUpperCase() as ExamType;
      if (!VALID_EXAM_TYPES.includes(candidate)) {
        throw new BadRequestException(`Invalid examType "${body.examType}".`);
      }
      nextType = candidate;
    }

    const updated = await this.prisma.exam.update({
      where: { id: examId },
      data: {
        title: nextTitle,
        paperCode:
          body?.paperCode !== undefined ? body.paperCode?.trim() || null : exam.paperCode,
        examType: nextType,
        examDate: nextExamDate,
        startTime:
          body?.startTime !== undefined ? body.startTime?.trim() || null : exam.startTime,
        endTime: body?.endTime !== undefined ? body.endTime?.trim() || null : exam.endTime,
        durationMinutes: nextDuration,
        maxMarks: nextMaxMarks,
        passingMarks: nextPassingMarks,
        negativeMarkingEnabled:
          body?.negativeMarkingEnabled !== undefined
            ? Boolean(body.negativeMarkingEnabled)
            : exam.negativeMarkingEnabled,
        defaultNegativeMarks: nextDefaultNeg,
        instructions:
          body?.instructions !== undefined
            ? body.instructions?.trim() || null
            : exam.instructions,
        gradeScale:
          body?.gradeScale !== undefined ? body.gradeScale : exam.gradeScale,
        evaluationConfig:
          body?.evaluationConfig !== undefined
            ? body.evaluationConfig
            : exam.evaluationConfig,
      },
    });

    if (actor.sub && (body.adminName !== undefined || body.adminImage !== undefined)) {
      await this.prisma.user.update({
        where: { id: actor.sub },
        data: {
          ...(body.adminName?.trim() ? { name: body.adminName.trim() } : {}),
          ...(body.adminImage !== undefined ? { image: body.adminImage?.trim() || null } : {}),
        },
      });
    }

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'EXAM_DRAFT_UPDATED',
        resource: 'Exam',
        details: { examId, title: updated.title },
      },
    });

    return { success: true, exam: updated };
  }

  async updateStatus(
    tenantId: string,
    examId: string,
    actor: JwtPayload,
    body: { status?: string }
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const nextStatus = (body?.status || '').trim().toUpperCase() as ExamStatus;
    if (!VALID_EXAM_STATUSES.includes(nextStatus)) {
      throw new BadRequestException(
        `Invalid status "${body?.status}". Allowed: ${VALID_EXAM_STATUSES.join(', ')}`
      );
    }

    const exam = await this.prisma.exam.findFirst({
      where: { id: examId, tenantId },
    });
    if (!exam) {
      throw new NotFoundException(`Exam "${examId}" not found for this school.`);
    }

    const allowed = ALLOWED_STATUS_TRANSITIONS[exam.status] || [];
    if (!allowed.includes(nextStatus)) {
      throw new ConflictException(
        `Cannot transition exam from ${exam.status} to ${nextStatus}. Allowed: ${allowed.join(', ') || 'None'}`
      );
    }

    if (exam.status === 'PUBLISHED' && nextStatus === 'DRAFT') {
      const role = String(actor?.role || '').toUpperCase();
      if (!EXAM_ADMIN_ROLES.includes(role as any) && actor?.userType !== 'MASTER_ADMIN') {
        throw new ForbiddenException(
          'Only School Principals or Vice Principals can unpublish a published examination.'
        );
      }
    }

    const shouldLockAndFreeze = nextStatus === 'FINALIZED' || nextStatus === 'PUBLISHED';

    const updated = await this.prisma.$transaction(async (tx) => {
      if (nextStatus === 'DRAFT') {
        await tx.paperSet.updateMany({
          where: { examId, tenantId },
          data: { isLocked: false },
        });
      }
      if (shouldLockAndFreeze) {
        await tx.paperSet.updateMany({
          where: { examId, tenantId },
          data: { isLocked: true },
        });
        await tx.answerKey.updateMany({
          where: { examId, tenantId, isActive: true, isFrozen: false },
          data: {
            isFrozen: true,
            frozenByUserId: actor.sub || null,
            frozenAt: new Date(),
          },
        });
      }

      const row = await tx.exam.update({
        where: { id: examId },
        data: {
          status: nextStatus,
          ...(shouldLockAndFreeze && !exam.isAnswerKeyFrozen
            ? { isAnswerKeyFrozen: true, frozenAt: new Date() }
            : {}),
        },
      });

      await tx.auditLog?.create({
        data: {
          tenantId,
          userId: actor.sub || null,
          action: 'EXAM_STATUS_UPDATED',
          resource: 'Exam',
          details: {
            examId,
            previousStatus: exam.status,
            nextStatus,
            answerKeysFrozen: shouldLockAndFreeze,
          },
        },
      });

      return row;
    });

    if (nextStatus === 'FINALIZED' && exam.status !== 'FINALIZED') {
      void this.notifications?.emit({
        eventKey: 'EXAM_FINALIZED',
        tenantId,
        idempotencyKey: `EXAM_FINALIZED:${examId}:${Date.now()}`,
        title: `Examination Finalized: ${exam.title}`,
        summary: `Examination "${exam.title}" has been finalized and locked for OMR sheet generation and evaluation.`,
        actorUserId: actor.sub,
        actorEmail: actor.email,
        actorName: actor.name,
        audiences: ['SCHOOL_ADMIN'],
        details: [
          { label: 'Exam Title', value: exam.title },
          { label: 'Previous Status', value: exam.status },
          { label: 'Current Status', value: nextStatus },
        ],
        ctaLabel: 'Manage Examinations',
        ctaPath: '/examination/examinations',
      });
    }

    return { success: true, exam: updated };
  }

  async addSection(tenantId: string, examId: string, actor: JwtPayload, body: any) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const exam = await this.prisma.exam.findFirst({ where: { id: examId, tenantId } });
    if (!exam) throw new NotFoundException(`Exam "${examId}" not found for this school.`);
    if (exam.status !== 'DRAFT') {
      throw new ConflictException('Sections can only be added while exam is in DRAFT status.');
    }

    const code = (body?.code || '').trim().toUpperCase();
    const title = (body?.title || '').trim();
    if (!code || !title) {
      throw new BadRequestException('Section code and title are required.');
    }

    const existing = await this.prisma.examSection.findUnique({
      where: { examId_code: { examId, code } },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException(`Section "${code}" already exists in this exam.`);
    }

    const section = await this.prisma.examSection.create({
      data: {
        tenantId,
        examId,
        code,
        title,
        description: body?.description?.trim() || null,
        instructions: body?.instructions?.trim() || null,
        orderIndex: Number(body?.orderIndex ?? 1),
        requiredQuestionCount:
          body?.requiredQuestionCount !== undefined && body?.requiredQuestionCount !== null
            ? Math.max(1, Math.floor(Number(body.requiredQuestionCount)))
            : null,
      },
    });

    if (actor.sub && (body.adminName !== undefined || body.adminImage !== undefined)) {
      await this.prisma.user.update({
        where: { id: actor.sub },
        data: {
          ...(body.adminName?.trim() ? { name: body.adminName.trim() } : {}),
          ...(body.adminImage !== undefined ? { image: body.adminImage?.trim() || null } : {}),
        },
      });
    }

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'EXAM_SECTION_ADDED',
        resource: 'ExamSection',
        details: { examId, sectionId: section.id, code },
      },
    });

    return { success: true, section };
  }

  async addQuestionToExam(tenantId: string, examId: string, actor: JwtPayload, body: any) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const exam = await this.prisma.exam.findFirst({ where: { id: examId, tenantId } });
    if (!exam) throw new NotFoundException(`Exam "${examId}" not found for this school.`);
    if (exam.status !== 'DRAFT') {
      throw new ConflictException('Questions can only be added while exam is in DRAFT status.');
    }

    const sectionId = (body?.sectionId || '').trim();
    const questionId = (body?.questionId || '').trim();
    if (!sectionId || !questionId) {
      throw new BadRequestException('sectionId and questionId are required.');
    }

    const [section, question] = await Promise.all([
      this.prisma.examSection.findFirst({ where: { id: sectionId, examId, tenantId } }),
      this.prisma.question.findFirst({ where: { id: questionId, tenantId } }),
    ]);

    if (!section) {
      throw new NotFoundException(`ExamSection "${sectionId}" not found in this exam.`);
    }
    if (!question) {
      throw new NotFoundException(`Question "${questionId}" not found for this school.`);
    }

    const marks = assertPositiveNumber(body?.marks ?? question.marks, 'marks');
    const negativeMarks = assertPositiveNumber(
      body?.negativeMarks ?? question.negativeMarks,
      'negativeMarks',
      true
    );

    const mapped = await this.prisma.$transaction(async (tx) => {
      const existingCount = await tx.examQuestion.count({ where: { examId } });
      const questionNumber = body?.questionNumber
        ? Math.floor(assertPositiveNumber(body.questionNumber, 'questionNumber'))
        : existingCount + 1;
      const orderIndex = body?.orderIndex ? Number(body.orderIndex) : existingCount + 1;

      const created = await tx.examQuestion.create({
        data: {
          tenantId,
          examId,
          sectionId,
          questionId,
          questionNumber,
          orderIndex,
          marks,
          negativeMarks,
          isOptional: Boolean(body?.isOptional),
          questionVersion: question.version,
          snapshotPrompt: question.prompt,
        },
        include: {
          question: {
            include: { options: { orderBy: { orderIndex: 'asc' } } },
          },
        },
      });

      const sectionSum = await tx.examQuestion.aggregate({
        where: { sectionId },
        _sum: { marks: true },
      });
      await tx.examSection.update({
        where: { id: sectionId },
        data: { totalMarks: Number(sectionSum._sum?.marks ?? 0) },
      });

      await tx.auditLog?.create({
        data: {
          tenantId,
          userId: actor.sub || null,
          action: 'EXAM_QUESTION_MAPPED',
          resource: 'ExamQuestion',
          details: {
            examId,
            examQuestionId: created.id,
            questionId,
            questionVersion: question.version,
            questionNumber,
          },
        },
      });

      return created;
    });

    return { success: true, examQuestion: mapped };
  }

  async updateExamQuestion(
    tenantId: string,
    examId: string,
    examQuestionId: string,
    actor: JwtPayload,
    body: { marks?: number; negativeMarks?: number; isOptional?: boolean; sectionId?: string }
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const exam = await this.prisma.exam.findFirst({ where: { id: examId, tenantId } });
    if (!exam) throw new NotFoundException(`Exam "${examId}" not found for this school.`);
    if (exam.status !== 'DRAFT') {
      throw new ConflictException('Questions can only be edited while exam is in DRAFT status.');
    }

    const existing = await this.prisma.examQuestion.findFirst({
      where: { id: examQuestionId, examId, tenantId },
    });
    if (!existing) {
      throw new NotFoundException(`ExamQuestion "${examQuestionId}" not found in this exam.`);
    }

    const nextSectionId = body?.sectionId?.trim() || existing.sectionId;
    if (nextSectionId !== existing.sectionId) {
      const targetSec = await this.prisma.examSection.findFirst({
        where: { id: nextSectionId, examId, tenantId },
        select: { id: true },
      });
      if (!targetSec) throw new NotFoundException(`Section "${nextSectionId}" not found.`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.examQuestion.update({
        where: { id: examQuestionId },
        data: {
          sectionId: nextSectionId,
          marks:
            body?.marks !== undefined
              ? assertPositiveNumber(body.marks, 'marks')
              : Number(existing.marks),
          negativeMarks:
            body?.negativeMarks !== undefined
              ? assertPositiveNumber(body.negativeMarks, 'negativeMarks', true)
              : Number(existing.negativeMarks),
          isOptional:
            body?.isOptional !== undefined ? Boolean(body.isOptional) : existing.isOptional,
        },
      });

      const affectedSectionIds = Array.from(new Set([existing.sectionId, nextSectionId]));
      for (const secId of affectedSectionIds) {
        const sum = await tx.examQuestion.aggregate({
          where: { sectionId: secId },
          _sum: { marks: true },
        });
        await tx.examSection.update({
          where: { id: secId },
          data: { totalMarks: Number(sum._sum?.marks ?? 0) },
        });
      }

      await tx.auditLog?.create({
        data: {
          tenantId,
          userId: actor.sub || null,
          action: 'EXAM_QUESTION_UPDATED',
          resource: 'ExamQuestion',
          details: { examId, examQuestionId },
        },
      });

      return row;
    });

    return { success: true, examQuestion: updated };
  }

  async reorderExamQuestions(
    tenantId: string,
    examId: string,
    actor: JwtPayload,
    body: { items?: Array<{ examQuestionId: string; sectionId?: string }> }
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const exam = await this.prisma.exam.findFirst({ where: { id: examId, tenantId } });
    if (!exam) throw new NotFoundException(`Exam "${examId}" not found for this school.`);
    if (exam.status !== 'DRAFT') {
      throw new ConflictException('Questions can only be reordered while exam is in DRAFT status.');
    }

    const items = Array.isArray(body?.items) ? body.items : [];
    if (items.length === 0) {
      throw new BadRequestException('items array is required to reorder exam questions.');
    }

    const existingQuestions = await this.prisma.examQuestion.findMany({
      where: { examId, tenantId },
      select: { id: true, sectionId: true },
    });
    const existingIds = new Set(existingQuestions.map((q) => q.id));
    for (const item of items) {
      if (!existingIds.has(item.examQuestionId)) {
        throw new BadRequestException(
          `ExamQuestion "${item.examQuestionId}" does not belong to exam "${examId}".`
        );
      }
    }

    await this.prisma.$transaction(async (tx) => {
      // Shift questionNumber temporarily to negative offsets to avoid unique constraint collisions
      for (let i = 0; i < items.length; i += 1) {
        await tx.examQuestion.update({
          where: { id: items[i].examQuestionId },
          data: { questionNumber: -(i + 1), orderIndex: -(i + 1) },
        });
      }

      for (let i = 0; i < items.length; i += 1) {
        const target = items[i];
        await tx.examQuestion.update({
          where: { id: target.examQuestionId },
          data: {
            questionNumber: i + 1,
            orderIndex: i + 1,
            ...(target.sectionId ? { sectionId: target.sectionId } : {}),
          },
        });
      }

      const sections = await tx.examSection.findMany({
        where: { examId, tenantId },
        select: { id: true },
      });
      for (const sec of sections) {
        const sum = await tx.examQuestion.aggregate({
          where: { sectionId: sec.id },
          _sum: { marks: true },
        });
        await tx.examSection.update({
          where: { id: sec.id },
          data: { totalMarks: Number(sum._sum?.marks ?? 0) },
        });
      }

      await tx.auditLog?.create({
        data: {
          tenantId,
          userId: actor.sub || null,
          action: 'EXAM_QUESTIONS_REORDERED',
          resource: 'Exam',
          details: { examId, count: items.length },
        },
      });
    });

    return { success: true };
  }

  async removeExamQuestion(
    tenantId: string,
    examId: string,
    examQuestionId: string,
    actor: JwtPayload
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const exam = await this.prisma.exam.findFirst({ where: { id: examId, tenantId } });
    if (!exam) throw new NotFoundException(`Exam "${examId}" not found for this school.`);
    if (exam.status !== 'DRAFT') {
      throw new ConflictException('Questions can only be removed while exam is in DRAFT status.');
    }

    const target = await this.prisma.examQuestion.findFirst({
      where: { id: examQuestionId, examId, tenantId },
    });
    if (!target) {
      throw new NotFoundException(`ExamQuestion "${examQuestionId}" not found in this exam.`);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.examQuestion.delete({ where: { id: examQuestionId } });

      const remaining = await tx.examQuestion.findMany({
        where: { examId, tenantId },
        orderBy: { questionNumber: 'asc' },
      });
      for (let i = 0; i < remaining.length; i += 1) {
        await tx.examQuestion.update({
          where: { id: remaining[i].id },
          data: { questionNumber: -(i + 1), orderIndex: -(i + 1) },
        });
      }
      for (let i = 0; i < remaining.length; i += 1) {
        await tx.examQuestion.update({
          where: { id: remaining[i].id },
          data: { questionNumber: i + 1, orderIndex: i + 1 },
        });
      }

      const sum = await tx.examQuestion.aggregate({
        where: { sectionId: target.sectionId },
        _sum: { marks: true },
      });
      await tx.examSection.update({
        where: { id: target.sectionId },
        data: { totalMarks: Number(sum._sum?.marks ?? 0) },
      });

      await tx.auditLog?.create({
        data: {
          tenantId,
          userId: actor.sub || null,
          action: 'EXAM_QUESTION_REMOVED',
          resource: 'ExamQuestion',
          details: { examId, examQuestionId },
        },
      });
    });

    return { success: true };
  }

  async generatePaperSets(
    tenantId: string,
    examId: string,
    actor: JwtPayload,
    body: { setCodes?: string[]; shuffleQuestions?: boolean; shuffleOptions?: boolean }
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const exam = await this.prisma.exam.findFirst({
      where: { id: examId, tenantId },
      include: {
        examQuestions: {
          orderBy: { questionNumber: 'asc' },
          include: {
            question: {
              include: { options: { orderBy: { orderIndex: 'asc' } } },
            },
          },
        },
        paperSets: true,
      },
    });
    if (!exam) throw new NotFoundException(`Exam "${examId}" not found for this school.`);
    if (exam.status !== 'DRAFT' || exam.paperSets.some((ps) => ps.isLocked)) {
      throw new ConflictException('Paper sets are locked after exam finalization.');
    }
    if (exam.examQuestions.length === 0) {
      throw new BadRequestException('Add at least one question before generating paper sets.');
    }

    const setCodes =
      Array.isArray(body?.setCodes) && body.setCodes.length > 0
        ? body.setCodes.map((s) => s.trim().toUpperCase()).filter(Boolean)
        : ['A', 'B', 'C', 'D'];

    const results = await this.prisma.$transaction(async (tx) => {
      const saved: any[] = [];
      for (let idx = 0; idx < setCodes.length; idx += 1) {
        const setCode = setCodes[idx];
        const orderedQuestions =
          body?.shuffleQuestions && idx > 0
            ? deterministicRotate(exam.examQuestions, idx * 2 + 1)
            : exam.examQuestions;

        const mapping = orderedQuestions.map((eq, qIdx) => {
          const labels = eq.question.options.map((o) => o.label);
          const shiftedLabels =
            body?.shuffleOptions && idx > 0 && labels.length > 1
              ? deterministicRotate(labels, idx)
              : labels;

          const optionPermutation: Record<string, string> = {};
          labels.forEach((origLabel, oIdx) => {
            optionPermutation[origLabel] = shiftedLabels[oIdx];
          });

          return {
            setQuestionNumber: qIdx + 1,
            baseQuestionNumber: eq.questionNumber,
            examQuestionId: eq.id,
            questionId: eq.questionId,
            optionPermutation,
          };
        });

        const upserted = await tx.paperSet.upsert({
          where: { examId_setCode: { examId, setCode } },
          update: {
            title: `Set ${setCode}`,
            questionMapping: mapping as unknown as Prisma.InputJsonValue,
          },
          create: {
            tenantId,
            examId,
            setCode,
            title: `Set ${setCode}`,
            questionMapping: mapping as unknown as Prisma.InputJsonValue,
            isLocked: false,
          },
        });
        saved.push(upserted);
      }

      await tx.auditLog?.create({
        data: {
          tenantId,
          userId: actor.sub || null,
          action: 'PAPER_SETS_GENERATED',
          resource: 'PaperSet',
          details: { examId, setCodes },
        },
      });

      return saved;
    });

    return { success: true, paperSets: results };
  }

  async getAnswerKeys(tenantId: string, examId: string) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const exam = await this.prisma.exam.findFirst({
      where: { id: examId, tenantId },
      select: { id: true, title: true, isAnswerKeyFrozen: true },
    });
    if (!exam) throw new NotFoundException(`Exam "${examId}" not found for this school.`);

    const answerKeys = await this.prisma.answerKey.findMany({
      where: { examId, tenantId },
      orderBy: [{ isActive: 'desc' }, { version: 'desc' }],
      include: {
        paperSet: { select: { id: true, setCode: true, title: true } },
        entries: { orderBy: { questionNumber: 'asc' } },
      },
    });

    return { success: true, exam, answerKeys };
  }

  async upsertAnswerKey(
    tenantId: string,
    examId: string,
    actor: JwtPayload,
    body: {
      paperSetId?: string | null;
      notes?: string;
      createRevision?: boolean;
      reason?: string;
      entries?: Array<{
        examQuestionId: string;
        correctOptionLabels?: string[];
        correctTextAnswer?: string;
        correctMarks?: number;
        negativeMarks?: number;
        isBonus?: boolean;
        explanation?: string;
      }>;
    }
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const exam = await this.prisma.exam.findFirst({
      where: { id: examId, tenantId },
      include: { examQuestions: true },
    });
    if (!exam) throw new NotFoundException(`Exam "${examId}" not found for this school.`);

    const paperSetId = body?.paperSetId?.trim() || null;
    if (paperSetId) {
      const ps = await this.prisma.paperSet.findFirst({
        where: { id: paperSetId, examId, tenantId },
        select: { id: true },
      });
      if (!ps) {
        throw new NotFoundException(`PaperSet "${paperSetId}" not found in this exam.`);
      }
    }

    const entriesInput = Array.isArray(body?.entries) ? body.entries : [];
    if (entriesInput.length === 0) {
      throw new BadRequestException('At least one answer key entry is required.');
    }

    const examQuestionMap = new Map(exam.examQuestions.map((eq) => [eq.id, eq]));
    for (const entry of entriesInput) {
      if (!examQuestionMap.has(entry.examQuestionId)) {
        throw new BadRequestException(
          `ExamQuestion "${entry.examQuestionId}" does not belong to exam "${examId}".`
        );
      }
    }

    const activeExisting = await this.prisma.answerKey.findFirst({
      where: { examId, tenantId, paperSetId, isActive: true },
      orderBy: { version: 'desc' },
    });

    if (activeExisting?.isFrozen) {
      if (!body?.createRevision) {
        throw new ConflictException(
          'Answer key is frozen. Submit createRevision=true with an authorized reason to publish a new version.'
        );
      }
      if (!EXAM_ADMIN_ROLES.includes(actor.role as (typeof EXAM_ADMIN_ROLES)[number])) {
        throw new ForbiddenException(
          'Only Principal or Vice Principal can create revisions to a frozen answer key.'
        );
      }
      if (!body?.reason?.trim()) {
        throw new BadRequestException(
          'A revision reason is mandatory when updating a frozen answer key.'
        );
      }
    }

    const savedKey = await this.prisma.$transaction(async (tx) => {
      if (activeExisting && !activeExisting.isFrozen && !body?.createRevision) {
        await tx.answerKeyEntry.deleteMany({ where: { answerKeyId: activeExisting.id } });
        const updated = await tx.answerKey.update({
          where: { id: activeExisting.id },
          data: {
            notes: body?.notes?.trim() ?? activeExisting.notes,
            entries: {
              create: entriesInput.map((e) => {
                const eq = examQuestionMap.get(e.examQuestionId)!;
                return {
                  examQuestionId: eq.id,
                  questionId: eq.questionId,
                  questionNumber: eq.questionNumber,
                  correctOptionLabels: Array.isArray(e.correctOptionLabels)
                    ? e.correctOptionLabels.map((l) => l.trim().toUpperCase())
                    : [],
                  correctTextAnswer: e.correctTextAnswer?.trim() || null,
                  acceptedTextAnswers: Array.isArray((e as any).acceptedTextAnswers)
                    ? (e as any).acceptedTextAnswers.map((t: unknown) => String(t).trim()).filter(Boolean)
                    : [],
                  numericAnswer:
                    (e as any).numericAnswer !== undefined && (e as any).numericAnswer !== null
                      ? Number((e as any).numericAnswer)
                      : null,
                  numericTolerance:
                    (e as any).numericTolerance !== undefined && (e as any).numericTolerance !== null
                      ? Number((e as any).numericTolerance)
                      : null,
                  multiSelectPolicy: (e as any).multiSelectPolicy?.trim().toUpperCase() || null,
                  markingRubric: (e as any).markingRubric?.trim() || null,
                  correctMarks: Number(e.correctMarks ?? eq.marks),
                  negativeMarks: Number(e.negativeMarks ?? eq.negativeMarks),
                  isBonus: Boolean(e.isBonus),
                  explanation: e.explanation?.trim() || null,
                };
              }),
            },
          },
          include: { entries: { orderBy: { questionNumber: 'asc' } } },
        });

        await tx.auditLog?.create({
          data: {
            tenantId,
            userId: actor.sub || null,
            action: 'ANSWER_KEY_UPDATED',
            resource: 'AnswerKey',
            details: { examId, answerKeyId: updated.id, version: updated.version },
          },
        });
        return updated;
      }

      if (activeExisting) {
        await tx.answerKey.updateMany({
          where: { examId, tenantId, paperSetId, isActive: true },
          data: { isActive: false },
        });
      }

      const nextVersion = activeExisting ? activeExisting.version + 1 : 1;
      const created = await tx.answerKey.create({
        data: {
          tenantId,
          examId,
          paperSetId,
          version: nextVersion,
          isActive: true,
          isFrozen: false,
          notes: body?.reason?.trim() || body?.notes?.trim() || null,
          createdByUserId: actor.sub || null,
          entries: {
            create: entriesInput.map((e) => {
              const eq = examQuestionMap.get(e.examQuestionId)!;
              return {
                examQuestionId: eq.id,
                questionId: eq.questionId,
                questionNumber: eq.questionNumber,
                correctOptionLabels: Array.isArray(e.correctOptionLabels)
                  ? e.correctOptionLabels.map((l) => l.trim().toUpperCase())
                  : [],
                correctTextAnswer: e.correctTextAnswer?.trim() || null,
                acceptedTextAnswers: Array.isArray((e as any).acceptedTextAnswers)
                  ? (e as any).acceptedTextAnswers.map((t: unknown) => String(t).trim()).filter(Boolean)
                  : [],
                numericAnswer:
                  (e as any).numericAnswer !== undefined && (e as any).numericAnswer !== null
                    ? Number((e as any).numericAnswer)
                    : null,
                numericTolerance:
                  (e as any).numericTolerance !== undefined && (e as any).numericTolerance !== null
                    ? Number((e as any).numericTolerance)
                    : null,
                multiSelectPolicy: (e as any).multiSelectPolicy?.trim().toUpperCase() || null,
                markingRubric: (e as any).markingRubric?.trim() || null,
                correctMarks: Number(e.correctMarks ?? eq.marks),
                negativeMarks: Number(e.negativeMarks ?? eq.negativeMarks),
                isBonus: Boolean(e.isBonus),
                explanation: e.explanation?.trim() || null,
              };
            }),
          },
        },
        include: { entries: { orderBy: { questionNumber: 'asc' } } },
      });

      await tx.auditLog?.create({
        data: {
          tenantId,
          userId: actor.sub || null,
          action: activeExisting?.isFrozen ? 'ANSWER_KEY_REVISION_CREATED' : 'ANSWER_KEY_CREATED',
          resource: 'AnswerKey',
          details: {
            examId,
            answerKeyId: created.id,
            version: nextVersion,
            reason: body?.reason?.trim() || null,
          },
        },
      });

      return created;
    });

    return { success: true, answerKey: savedKey };
  }

  async freezeAnswerKey(
    tenantId: string,
    examId: string,
    answerKeyId: string,
    actor: JwtPayload
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const key = await this.prisma.answerKey.findFirst({
      where: { id: answerKeyId, examId, tenantId },
    });
    if (!key) {
      throw new NotFoundException(`AnswerKey "${answerKeyId}" not found for this exam.`);
    }

    const frozen = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.answerKey.update({
        where: { id: answerKeyId },
        data: {
          isFrozen: true,
          frozenByUserId: actor.sub || null,
          frozenAt: new Date(),
        },
      });
      await tx.exam.update({
        where: { id: examId },
        data: { isAnswerKeyFrozen: true, frozenAt: new Date() },
      });
      await tx.auditLog?.create({
        data: {
          tenantId,
          userId: actor.sub || null,
          action: 'ANSWER_KEY_FROZEN',
          resource: 'AnswerKey',
          details: { examId, answerKeyId, version: updated.version },
        },
      });
      return updated;
    });

    void this.notifications?.emit({
      eventKey: 'ANSWER_KEY_FROZEN',
      tenantId,
      idempotencyKey: `ANSWER_KEY_FROZEN:${frozen.id}:v${frozen.version}`,
      title: `Answer Key Frozen (v${frozen.version})`,
      summary: `An immutable answer key version (v${frozen.version}) has been frozen for automated OMR evaluation. Answer values are omitted from email digests for security.`,
      actorUserId: actor.sub,
      actorEmail: actor.email,
      actorName: actor.name,
      audiences: ['SCHOOL_ADMIN'],
      details: [
        { label: 'Exam ID', value: examId },
        { label: 'Answer Key Version', value: `v${frozen.version}` },
        { label: 'Status', value: 'FROZEN (Immutable)' },
      ],
      ctaLabel: 'Open Evaluation Workspace',
      ctaPath: '/examination/evaluation',
    });

    return { success: true, answerKey: frozen };
  }

  async listAssignedStudents(
    tenantId: string,
    examId: string,
    query: { page?: string; limit?: string }
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const exam = await this.prisma.exam.findFirst({
      where: { id: examId, tenantId },
      select: { id: true },
    });
    if (!exam) throw new NotFoundException(`Exam "${examId}" not found for this school.`);

    const { page, limit, skip } = sanitizePagination(query?.page, query?.limit);
    const where = { tenantId, examId };
    const [total, assignments] = await Promise.all([
      this.prisma.studentExam.count({ where }),
      this.prisma.studentExam.findMany({
        where,
        orderBy: { assignedAt: 'desc' },
        skip,
        take: limit,
        include: {
          student: {
            select: {
              id: true,
              admissionNo: true,
              rollNo: true,
              firstName: true,
              lastName: true,
              photoUrl: true,
              recordType: true,
              expoCampaign: true,
              externalSchoolName: true,
              section: {
                select: {
                  id: true,
                  name: true,
                  class: { select: { id: true, name: true } },
                },
              },
            },
          },
          paperSet: { select: { id: true, setCode: true, title: true } },
          omrSheets: {
            where: { status: 'ACTIVE' },
            take: 1,
            select: {
              id: true,
              paperSetCode: true,
              generationNumber: true,
              tokenHint: true,
              status: true,
              createdAt: true,
            },
          },
        },
      }),
    ]);

    return {
      success: true,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      assignments,
    };
  }

  async listEligibleStudents(
    tenantId: string,
    examId: string,
    sectionId?: string,
    scope?: string
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const exam = await this.prisma.exam.findFirst({
      where: { id: examId, tenantId },
      include: {
        class: {
          select: {
            id: true,
            name: true,
            sections: { select: { id: true, name: true } },
          },
        },
      },
    });
    if (!exam) throw new NotFoundException(`Exam "${examId}" not found for this school.`);

    const normalizedScope = String(scope || '').trim().toLowerCase();
    const showExpoOnly = normalizedScope === 'expo';
    const showAllSchool = normalizedScope === 'all';
    const targetSectionIds = sectionId?.trim()
      ? [sectionId.trim()]
      : exam.sectionId
        ? [exam.sectionId]
        : (exam.class?.sections || []).map((s) => s.id);

    const students =
      showExpoOnly || showAllSchool || targetSectionIds.length > 0
        ? await this.prisma.student.findMany({
          where: {
            tenantId,
            recordType: showExpoOnly ? 'EXAM_CANDIDATE' : 'REGULAR',
            ...(showExpoOnly || showAllSchool ? {} : { sectionId: { in: targetSectionIds } }),
            status: 'ACTIVE',
          },
          orderBy: showExpoOnly
            ? [{ createdAt: 'desc' }, { admissionNo: 'asc' }]
            : [{ rollNo: 'asc' }, { admissionNo: 'asc' }],
          select: {
            id: true,
            firstName: true,
            lastName: true,
            rollNo: true,
            admissionNo: true,
            recordType: true,
            expoCampaign: true,
            externalSchoolName: true,
            section: {
              select: {
                id: true,
                name: true,
                class: { select: { id: true, name: true } },
              },
            },
          },
        })
        : [];

    return { success: true, students };
  }

  async assignStudents(
    tenantId: string,
    examId: string,
    actor: JwtPayload,
    body: {
      studentIds?: string[];
      sectionId?: string;
      paperSetId?: string;
      distributePaperSets?: boolean;
      seatPrefix?: string;
    }
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const exam = await this.prisma.exam.findFirst({
      where: { id: examId, tenantId },
      include: {
        class: { select: { sections: { select: { id: true } } } },
        paperSets: { orderBy: { setCode: 'asc' }, select: { id: true, setCode: true } },
      },
    });
    if (!exam) throw new NotFoundException(`Exam "${examId}" not found for this school.`);

    const paperSetId = body?.paperSetId?.trim() || null;
    if (paperSetId) {
      const ps = await this.prisma.paperSet.findFirst({
        where: { id: paperSetId, examId, tenantId },
        select: { id: true },
      });
      if (!ps) throw new NotFoundException(`PaperSet "${paperSetId}" not found in this exam.`);
    }

    let targetStudents: Array<{ id: string }> = [];
    if (Array.isArray(body?.studentIds) && body.studentIds.length > 0) {
      const requestedIds = Array.from(new Set(body.studentIds.map((s) => s.trim()).filter(Boolean)));
      targetStudents = await this.prisma.student.findMany({
        where: { tenantId, id: { in: requestedIds } },
        orderBy: [{ rollNo: 'asc' }, { admissionNo: 'asc' }],
        select: { id: true },
      });
      if (targetStudents.length !== requestedIds.length) {
        throw new NotFoundException('One or more selected students do not belong to this school.');
      }
    } else if (body?.sectionId?.trim()) {
      targetStudents = await this.prisma.student.findMany({
        where: {
          tenantId,
          sectionId: body.sectionId.trim(),
          recordType: 'REGULAR',
          status: 'ACTIVE',
        },
        orderBy: [{ rollNo: 'asc' }, { admissionNo: 'asc' }],
        select: { id: true },
      });
    } else if (exam.sectionId || (exam.class?.sections?.length ?? 0) > 0) {
      const secIds = exam.sectionId
        ? [exam.sectionId]
        : (exam.class?.sections || []).map((s) => s.id);
      targetStudents = await this.prisma.student.findMany({
        where: {
          tenantId,
          sectionId: { in: secIds },
          recordType: 'REGULAR',
          status: 'ACTIVE',
        },
        orderBy: [{ rollNo: 'asc' }, { admissionNo: 'asc' }],
        select: { id: true },
      });
    } else {
      throw new BadRequestException('Provide studentIds or sectionId to assign students.');
    }

    if (targetStudents.length === 0) {
      throw new BadRequestException('No eligible active students found for assignment.');
    }

    const availableSets = exam.paperSets || [];
    const useDistribution = Boolean(body?.distributePaperSets) && !paperSetId && availableSets.length > 0;

    const assigned = await this.prisma.$transaction(async (tx) => {
      const rows = [];
      for (let i = 0; i < targetStudents.length; i += 1) {
        const student = targetStudents[i];
        const assignedSetId = useDistribution
          ? availableSets[i % availableSets.length].id
          : paperSetId;
        const seatNumber = body?.seatPrefix
          ? `${body.seatPrefix.trim()}-${String(i + 1).padStart(3, '0')}`
          : null;
        const row = await tx.studentExam.upsert({
          where: { examId_studentId: { examId, studentId: student.id } },
          update: {
            paperSetId: assignedSetId ?? undefined,
            seatNumber: seatNumber ?? undefined,
          },
          create: {
            tenantId,
            examId,
            studentId: student.id,
            paperSetId: assignedSetId,
            seatNumber,
            status: 'ASSIGNED',
          },
        });
        rows.push(row);
      }

      await tx.auditLog?.create({
        data: {
          tenantId,
          userId: actor.sub || null,
          action: 'STUDENT_EXAMS_ASSIGNED',
          resource: 'StudentExam',
          details: {
            examId,
            assignedCount: rows.length,
            paperSetId,
            distributePaperSets: useDistribution,
          },
        },
      });
      return rows;
    },
    { maxWait: 10000, timeout: 60000 });

    return {
      success: true,
      assignedCount: assigned.length,
      assignments: assigned,
    };
  }

  /**
   * Imports external / Expo Olympiad candidates strictly into the Examination Candidate Pool
   * (`recordType = EXAM_CANDIDATE`) and assigns them directly to this school's exam.
   * Never mixes Expo participants into regular School Student Directory.
   */
  async importExpoCandidates(
    tenantId: string,
    examId: string,
    actor: JwtPayload,
    body: Omit<BulkImportStudentsDto, 'assignToExamId' | 'recordType'>
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const actorName = actor.email || actor.role || 'Exam Coordinator';
    return executeStudentBulkImport(
      this.prisma,
      this.notifications,
      tenantId,
      {
        ...body,
        assignToExamId: examId,
        recordType: 'EXAM_CANDIDATE',
        expoCampaign:
          String(body?.expoCampaign || body?.sourceLabel || 'Expo / Olympiad').trim(),
      },
      actorName
    );
  }

  async listExpoCandidates(
    tenantId: string,
    query: { campaign?: string; search?: string } = {}
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const where: any = {
      tenantId,
      recordType: 'EXAM_CANDIDATE',
    };
    if (query.campaign && query.campaign !== 'all') {
      where.expoCampaign = query.campaign.trim();
    }
    if (query.search && query.search.trim()) {
      const q = query.search.trim();
      where.OR = [
        { firstName: { contains: q, mode: 'insensitive' } },
        { lastName: { contains: q, mode: 'insensitive' } },
        { admissionNo: { contains: q, mode: 'insensitive' } },
        { rollNo: { contains: q, mode: 'insensitive' } },
        { externalSchoolName: { contains: q, mode: 'insensitive' } },
        { guardians: { some: { phone: { contains: q } } } },
      ];
    }

    const candidates = await this.prisma.student.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { admissionNo: 'asc' }],
      take: 500,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        admissionNo: true,
        rollNo: true,
        gender: true,
        dateOfBirth: true,
        recordType: true,
        expoCampaign: true,
        externalSchoolName: true,
        status: true,
        createdAt: true,
        section: {
          select: {
            id: true,
            name: true,
            class: { select: { id: true, name: true } },
          },
        },
        guardians: {
          where: { isPrimary: true },
          take: 1,
          select: { fullName: true, phone: true, email: true },
        },
        _count: {
          select: { studentExams: true, omrSheets: true },
        },
      },
    });

    const campaigns = Array.from(
      new Set(
        candidates
          .map((c) => c.expoCampaign?.trim())
          .filter((v): v is string => Boolean(v))
      )
    );

    return {
      success: true,
      count: candidates.length,
      campaigns,
      candidates: candidates.map((c) => ({
        id: c.id,
        firstName: c.firstName,
        lastName: c.lastName,
        fullName: `${c.firstName} ${c.lastName}`.trim(),
        admissionNo: c.admissionNo,
        rollNo: c.rollNo,
        gender: c.gender,
        dateOfBirth: c.dateOfBirth.toISOString().split('T')[0],
        recordType: c.recordType,
        expoCampaign: c.expoCampaign,
        externalSchoolName: c.externalSchoolName,
        className: c.section?.class?.name || '',
        sectionName: c.section?.name || '',
        guardianName: c.guardians[0]?.fullName || '',
        guardianMobile: c.guardians[0]?.phone || '',
        guardianEmail: c.guardians[0]?.email || '',
        assignedExamsCount: c._count.studentExams,
        omrSheetsCount: c._count.omrSheets,
        createdAt: c.createdAt.toISOString(),
      })),
    };
  }

  /**
   * Optional 1-click graduation: converts an Expo / External Exam Candidate (`EXAM_CANDIDATE`)
   * into an official Regular Enrolled School Student (`REGULAR`) without losing exam/OMR/result history.
   */
  async promoteExpoCandidate(
    tenantId: string,
    studentId: string,
    actor: JwtPayload,
    body?: { className?: string; sectionName?: string; admissionNo?: string }
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const existing = await this.prisma.student.findFirst({
      where: { id: studentId, tenantId },
      include: { section: { include: { class: true } } },
    });
    if (!existing) {
      throw new NotFoundException(`Candidate "${studentId}" not found for this school.`);
    }
    if (existing.recordType === 'REGULAR') {
      throw new ConflictException('Student is already an enrolled REGULAR student.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      let targetSectionId = existing.sectionId;
      let resolvedClassName = existing.section?.class?.name || '';
      let resolvedSectionName = existing.section?.name || 'A';

      if (body?.className?.trim()) {
        const { branch, session } = await resolveOrCreateBranchAndSession(tx, tenantId, {});
        const { classRow, sectionRow } = await resolveOrCreateClassAndSection(
          tx,
          tenantId,
          branch.id,
          session.id,
          body.className.trim(),
          (body.sectionName || 'A').trim() || 'A',
          null
        );
        targetSectionId = sectionRow.id;
        resolvedClassName = classRow.name;
        resolvedSectionName = sectionRow.name;
      }

      const preferredAdmNo = body?.admissionNo?.trim();
      const nextAdmissionNo =
        preferredAdmNo ||
        (existing.admissionNo.startsWith('EXP-')
          ? await generateCollisionFreeAdmissionNo(tx, tenantId)
          : existing.admissionNo);

      if (preferredAdmNo && preferredAdmNo !== existing.admissionNo) {
        const dup = await tx.student.findUnique({
          where: {
            tenantId_admissionNo: { tenantId, admissionNo: preferredAdmNo },
          },
          select: { id: true },
        });
        if (dup) {
          throw new ConflictException(
            `Admission number "${preferredAdmNo}" is already assigned to another student.`
          );
        }
      }

      const student = await tx.student.update({
        where: { id: existing.id },
        data: {
          recordType: 'REGULAR',
          sectionId: targetSectionId,
          admissionNo: nextAdmissionNo,
          status: 'ACTIVE',
        },
      });

      await tx.auditLog?.create({
        data: {
          tenantId,
          userId: actor.sub || null,
          action: 'EXPO_CANDIDATE_ADMITTED_TO_SCHOOL',
          resource: 'Student',
          details: {
            studentId: student.id,
            previousAdmissionNo: existing.admissionNo,
            newAdmissionNo: nextAdmissionNo,
            expoCampaign: existing.expoCampaign,
            className: resolvedClassName,
            sectionName: resolvedSectionName,
          },
        },
      });

      return {
        student,
        className: resolvedClassName,
        sectionName: resolvedSectionName,
      };
    });

    return {
      success: true,
      message: `${updated.student.firstName} ${updated.student.lastName} moved to Regular Enrolled Students (${updated.student.admissionNo}).`,
      student: updated.student,
      className: updated.className,
      sectionName: updated.sectionName,
    };
  }

  /**
   * Student-safe read-only exam paper view.
   * NEVER selects or exposes AnswerKey, AnswerKeyEntry, QuestionOption.isCorrect, or Question.explanation.
   */
  async getStudentSafePaper(tenantId: string, examId: string, actor: JwtPayload) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const exam = await this.prisma.exam.findFirst({
      where: {
        id: examId,
        tenantId,
        status: { in: ['PUBLISHED', 'COMPLETED'] },
      },
      select: {
        id: true,
        title: true,
        paperCode: true,
        examType: true,
        examDate: true,
        startTime: true,
        endTime: true,
        durationMinutes: true,
        maxMarks: true,
        passingMarks: true,
        instructions: true,
        status: true,
        academicSession: { select: { name: true } },
        class: { select: { name: true } },
        subject: { select: { name: true, code: true } },
        sections: {
          orderBy: { orderIndex: 'asc' },
          select: {
            id: true,
            code: true,
            title: true,
            instructions: true,
            totalMarks: true,
          },
        },
        examQuestions: {
          orderBy: { questionNumber: 'asc' },
          select: {
            id: true,
            sectionId: true,
            questionNumber: true,
            marks: true,
            negativeMarks: true,
            isOptional: true,
            snapshotPrompt: true,
            question: {
              select: {
                id: true,
                questionType: true,
                prompt: true,
                latexSource: true,
                diagramUrl: true,
                options: {
                  orderBy: { orderIndex: 'asc' },
                  select: {
                    id: true,
                    label: true,
                    optionText: true,
                    latexSource: true,
                    imageUrl: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!exam) {
      throw new NotFoundException(
        `Published exam "${examId}" not found or not yet released for students.`
      );
    }

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'STUDENT_SAFE_PAPER_VIEWED',
        resource: 'Exam',
        details: { examId, role: actor.role },
      },
    });

    return {
      success: true,
      exam,
    };
  }

  async getExamBranding(tenantId: string) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        schoolCode: true,
        name: true,
        campusAddress: true,
        city: true,
        state: true,
        logoUrl: true,
        olympiadLogoUrl: true,
        coordinatorSignatureUrl: true,
        coordinatorName: true,
        coordinatorDesignation: true,
        resultCardTemplate: true,
        resultCardBrandingUpdatedAt: true,
      },
    });

    if (!tenant) {
      throw new NotFoundException(`Tenant "${tenantId}" not found.`);
    }

    const addressParts = [tenant.campusAddress, tenant.city, tenant.state]
      .filter((p): p is string => Boolean(p && p.trim()));

    return {
      success: true,
      branding: {
        schoolId: tenant.id,
        schoolCode: tenant.schoolCode,
        schoolName: tenant.name,
        schoolAddress: addressParts.join(', '),
        schoolLogoUrl: tenant.logoUrl || null,
        olympiadLogoUrl: tenant.olympiadLogoUrl || null,
        coordinatorSignatureUrl: tenant.coordinatorSignatureUrl || null,
        coordinatorName: tenant.coordinatorName || 'Exam Co-ordinator',
        coordinatorDesignation: tenant.coordinatorDesignation || tenant.name,
        resultCardTemplate: tenant.resultCardTemplate || 'OLYMPIAD_CLASSIC',
        updatedAt: tenant.resultCardBrandingUpdatedAt || null,
      },
    };
  }

  async updateExamBranding(
    tenantId: string,
    actor: JwtPayload,
    body: {
      olympiadLogoUrl?: string | null;
      coordinatorSignatureUrl?: string | null;
      coordinatorName?: string | null;
      coordinatorDesignation?: string | null;
      resultCardTemplate?: string | null;
    }
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);

    const updateData: Record<string, any> = {
      resultCardBrandingUpdatedAt: new Date(),
    };

    if (body.olympiadLogoUrl !== undefined) {
      updateData.olympiadLogoUrl = body.olympiadLogoUrl?.trim() || null;
    }
    if (body.coordinatorSignatureUrl !== undefined) {
      updateData.coordinatorSignatureUrl = body.coordinatorSignatureUrl?.trim() || null;
    }
    if (body.coordinatorName !== undefined) {
      updateData.coordinatorName = body.coordinatorName?.trim() || 'Exam Co-ordinator';
    }
    if (body.coordinatorDesignation !== undefined) {
      updateData.coordinatorDesignation = body.coordinatorDesignation?.trim() || null;
    }
    if (body.resultCardTemplate !== undefined) {
      updateData.resultCardTemplate = body.resultCardTemplate?.trim() || 'OLYMPIAD_CLASSIC';
    }

    const updated = await this.prisma.tenant.update({
      where: { id: tenantId },
      data: updateData,
      select: {
        id: true,
        schoolCode: true,
        name: true,
        campusAddress: true,
        city: true,
        state: true,
        logoUrl: true,
        olympiadLogoUrl: true,
        coordinatorSignatureUrl: true,
        coordinatorName: true,
        coordinatorDesignation: true,
        resultCardTemplate: true,
        resultCardBrandingUpdatedAt: true,
      },
    });

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'EXAM_BRANDING_UPDATED',
        resource: 'Tenant',
        details: {
          hasOlympiadLogo: Boolean(updated.olympiadLogoUrl),
          hasCoordinatorSignature: Boolean(updated.coordinatorSignatureUrl),
          coordinatorName: updated.coordinatorName,
          resultCardTemplate: updated.resultCardTemplate,
        },
      },
    });

    const addressParts = [updated.campusAddress, updated.city, updated.state]
      .filter((p): p is string => Boolean(p && p.trim()));

    return {
      success: true,
      branding: {
        schoolId: updated.id,
        schoolCode: updated.schoolCode,
        schoolName: updated.name,
        schoolAddress: addressParts.join(', '),
        schoolLogoUrl: updated.logoUrl || null,
        olympiadLogoUrl: updated.olympiadLogoUrl || null,
        coordinatorSignatureUrl: updated.coordinatorSignatureUrl || null,
        coordinatorName: updated.coordinatorName || 'Exam Co-ordinator',
        coordinatorDesignation: updated.coordinatorDesignation || updated.name,
        resultCardTemplate: updated.resultCardTemplate || 'OLYMPIAD_CLASSIC',
        updatedAt: updated.resultCardBrandingUpdatedAt || null,
      },
    };
  }

  async getSchoolProfile(tenantId: string, actor?: JwtPayload) {
    const [tenant, adminUser] = await Promise.all([
      this.prisma.tenant.findUnique({
        where: { id: tenantId },
        select: {
          id: true,
          schoolCode: true,
          subdomain: true,
          name: true,
          legalName: true,
          campusAddress: true,
          city: true,
          state: true,
          postalCode: true,
          affiliationBoard: true,
          affiliationNo: true,
          udiseNumber: true,
          contactPhone: true,
          contactEmail: true,
          schoolWebsite: true,
          sessionStartMonth: true,
          logoUrl: true,
          crestUrl: true,
          olympiadLogoUrl: true,
          coordinatorSignatureUrl: true,
          coordinatorName: true,
          coordinatorDesignation: true,
          resultCardTemplate: true,
          primaryColor: true,
          secondaryColor: true,
          tagline: true,
          systemSettings: true,
        },
      }),
      actor?.sub
        ? this.prisma.user.findUnique({
            where: { id: actor.sub },
            select: { name: true, image: true },
          })
        : Promise.resolve(null),
    ]);
    if (!tenant) {
      throw new NotFoundException(`Tenant "${tenantId}" not found.`);
    }
    return {
      success: true,
      profile: tenant,
      adminProfile: adminUser || { name: '', image: null },
    };
  }

  async updateSchoolProfile(
    tenantId: string,
    actor: JwtPayload,
    body: {
      name?: string;
      legalName?: string | null;
      campusAddress?: string | null;
      city?: string | null;
      state?: string | null;
      postalCode?: string | null;
      board?: string | null;
      affiliationNo?: string | null;
      udiseNumber?: string | null;
      phone?: string | null;
      email?: string | null;
      schoolWebsite?: string | null;
      subdomain?: string | null;
      sessionStartMonth?: string | null;
      logoUrl?: string | null;
      crestUrl?: string | null;
      olympiadLogoUrl?: string | null;
      coordinatorSignatureUrl?: string | null;
      coordinatorName?: string | null;
      coordinatorDesignation?: string | null;
      resultCardTemplate?: string | null;
      primaryColor?: string | null;
      secondaryColor?: string | null;
      tagline?: string | null;
      systemSettings?: Record<string, any>;
      adminName?: string;
      adminImage?: string | null;
    }
  ) {
    const existing = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, systemSettings: true },
    });
    if (!existing) {
      throw new NotFoundException(`Tenant "${tenantId}" not found.`);
    }

    const data: Record<string, any> = {};
    if (body.name !== undefined && body.name.trim()) data.name = body.name.trim();
    if (body.legalName !== undefined) data.legalName = body.legalName?.trim() || null;
    if (body.campusAddress !== undefined && body.campusAddress?.trim()) {
      data.campusAddress = body.campusAddress.trim();
    }
    if (body.city !== undefined && body.city?.trim()) data.city = body.city.trim();
    if (body.state !== undefined && body.state?.trim()) data.state = body.state.trim();
    if (body.postalCode !== undefined && body.postalCode?.trim()) {
      data.postalCode = body.postalCode.trim();
    }
    if (body.board !== undefined && body.board?.trim()) {
      data.affiliationBoard = body.board.trim();
    }
    if (body.affiliationNo !== undefined) data.affiliationNo = body.affiliationNo?.trim() || null;
    if (body.udiseNumber !== undefined) data.udiseNumber = body.udiseNumber?.trim() || null;
    if (body.phone !== undefined && body.phone?.trim()) data.contactPhone = body.phone.trim();
    if (body.email !== undefined && body.email?.trim()) data.contactEmail = body.email.trim();
    if (body.schoolWebsite !== undefined) data.schoolWebsite = body.schoolWebsite?.trim() || null;
    if (body.subdomain !== undefined) {
      const normalizedSubdomain = (body.subdomain || '')
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//i, '')
        .replace(/\/.*$/, '')
        .replace(/:\d+$/, '');
      if (normalizedSubdomain) {
        const conflict = await this.prisma.tenant.findFirst({
          where: {
            id: { not: tenantId },
            subdomain: { equals: normalizedSubdomain, mode: 'insensitive' },
          },
          select: { id: true },
        });
        if (conflict) {
          throw new ConflictException(
            `Domain/Subdomain "${normalizedSubdomain}" is already mapped to another school.`
          );
        }
        data.subdomain = normalizedSubdomain;
      } else {
        data.subdomain = null;
      }
    }
    if (body.sessionStartMonth !== undefined && body.sessionStartMonth?.trim()) {
      data.sessionStartMonth = body.sessionStartMonth.trim();
    }
    if (body.logoUrl !== undefined) data.logoUrl = body.logoUrl?.trim() || null;
    if (body.crestUrl !== undefined) data.crestUrl = body.crestUrl?.trim() || null;
    if (body.olympiadLogoUrl !== undefined) {
      data.olympiadLogoUrl = body.olympiadLogoUrl?.trim() || null;
    }
    if (body.coordinatorSignatureUrl !== undefined) {
      data.coordinatorSignatureUrl = body.coordinatorSignatureUrl?.trim() || null;
    }
    if (body.coordinatorName !== undefined) {
      data.coordinatorName = body.coordinatorName?.trim() || null;
    }
    if (body.coordinatorDesignation !== undefined) {
      data.coordinatorDesignation = body.coordinatorDesignation?.trim() || null;
    }
    if (body.resultCardTemplate !== undefined && body.resultCardTemplate?.trim()) {
      data.resultCardTemplate = body.resultCardTemplate.trim();
    }
    if (body.primaryColor !== undefined && body.primaryColor?.trim()) {
      data.primaryColor = body.primaryColor.trim();
    }
    if (body.secondaryColor !== undefined && body.secondaryColor?.trim()) {
      data.secondaryColor = body.secondaryColor.trim();
    }
    if (body.tagline !== undefined) data.tagline = body.tagline?.trim() || null;

    if (body.systemSettings && typeof body.systemSettings === 'object') {
      const prevSettings =
        existing.systemSettings &&
        typeof existing.systemSettings === 'object' &&
        !Array.isArray(existing.systemSettings)
          ? (existing.systemSettings as Record<string, any>)
          : {};
      const merged: Record<string, any> = { ...prevSettings };
      for (const [k, v] of Object.entries(body.systemSettings)) {
        if (v && typeof v === 'object' && !Array.isArray(v) && prevSettings[k] && typeof prevSettings[k] === 'object' && !Array.isArray(prevSettings[k])) {
          merged[k] = { ...prevSettings[k], ...v };
        } else {
          merged[k] = v;
        }
      }
      data.systemSettings = merged;
    }

    const updated = await this.prisma.tenant.update({
      where: { id: tenantId },
      data,
      select: {
        id: true,
        schoolCode: true,
        name: true,
        legalName: true,
        campusAddress: true,
        city: true,
        state: true,
        postalCode: true,
        affiliationBoard: true,
        affiliationNo: true,
        udiseNumber: true,
        contactPhone: true,
        contactEmail: true,
        schoolWebsite: true,
        sessionStartMonth: true,
        logoUrl: true,
        crestUrl: true,
        olympiadLogoUrl: true,
        coordinatorSignatureUrl: true,
        coordinatorName: true,
        coordinatorDesignation: true,
        resultCardTemplate: true,
        primaryColor: true,
        secondaryColor: true,
        tagline: true,
        systemSettings: true,
      },
    });

    if (actor.sub && (body.adminName !== undefined || body.adminImage !== undefined)) {
      await this.prisma.user.update({
        where: { id: actor.sub },
        data: {
          ...(body.adminName?.trim() ? { name: body.adminName.trim() } : {}),
          ...(body.adminImage !== undefined ? { image: body.adminImage?.trim() || null } : {}),
        },
      });
    }

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'SCHOOL_GENERAL_SETTINGS_UPDATED',
        resource: 'Tenant',
        details: {
          schoolCode: updated.schoolCode,
          name: updated.name,
          updatedKeys: Object.keys(data),
        },
      },
    });

    return { success: true, profile: updated };
  }

  private readonly dutyOtpStore = new Map<string, { otp: string; expiresAt: number }>();

  private async sendResendEmail(to: string, subject: string, html: string) {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      throw new BadRequestException('RESEND_API_KEY is not configured on the server.');
    }
    const from = process.env.RESEND_FROM_EMAIL || 'SchoolIQ <onboarding@resend.dev>';
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from, to: [to], subject, html }),
    });
    if (!resp.ok) {
      const errText = await resp.text();
      throw new BadRequestException(`Resend email failed: ${errText}`);
    }
  }

  async sendTeacherDutyOtp(
    tenantId: string,
    body: { email: string; teacherName?: string }
  ) {
    const email = String(body.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      throw new BadRequestException('Valid teacher email is required.');
    }
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    this.dutyOtpStore.set(`${tenantId}:${email}`, {
      otp,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });

    await this.sendResendEmail(
      email,
      'SchoolIQ Teacher Verification OTP',
      `<div style="font-family:Arial,sans-serif;padding:20px;max-width:520px;margin:auto;border:1px solid #e2e8f0;border-radius:12px;">
        <h2 style="color:#12345A;margin-top:0;">Verify Teacher Email</h2>
        <p>Hello <strong>${body.teacherName || 'Teacher'}</strong>,</p>
        <p>Your 6-digit verification OTP for SchoolIQ OMR Exam Duty is:</p>
        <div style="font-size:28px;font-weight:bold;letter-spacing:6px;color:#B83F68;background:#FCEBF1;padding:12px 20px;border-radius:8px;text-align:center;margin:16px 0;">${otp}</div>
        <p style="font-size:12px;color:#64748b;">This OTP is valid for 10 minutes.</p>
      </div>`
    );

    return { success: true, message: `OTP sent to ${email}` };
  }

  async verifyTeacherDutyOtp(
    tenantId: string,
    body: { email: string; otp: string }
  ) {
    const email = String(body.email || '').trim().toLowerCase();
    const otp = String(body.otp || '').trim();
    const record = this.dutyOtpStore.get(`${tenantId}:${email}`);
    if (!record || record.expiresAt < Date.now() || record.otp !== otp) {
      throw new BadRequestException('Invalid or expired OTP. Please check and try again.');
    }
    return { success: true, verified: true };
  }

  async assignTeacherOmrDuty(
    tenantId: string,
    actor: JwtPayload,
    body: {
      teacherName: string;
      email: string;
      password: string;
      otp?: string;
      skipOtp?: boolean;
      examId: string;
      classes: Array<{ classId: string; className: string }>;
    }
  ) {
    const email = String(body.email || '').trim().toLowerCase();
    const teacherName = String(body.teacherName || '').trim();
    const password = String(body.password || '');
    const otp = String(body.otp || '').trim();
    const skipOtp = Boolean(body.skipOtp) || !otp;

    if (!teacherName || !email || !password || !body.examId || !body.classes?.length) {
      throw new BadRequestException('Name, email, password, exam, and at least one class are required.');
    }

    if (!skipOtp) {
      const record = this.dutyOtpStore.get(`${tenantId}:${email}`);
      if (!record || record.expiresAt < Date.now() || record.otp !== otp) {
        throw new BadRequestException('Invalid or expired OTP. Please verify OTP first.');
      }
    }

    const [tenant, exam] = await Promise.all([
      this.prisma.tenant.findUnique({ where: { id: tenantId }, select: { name: true, schoolCode: true } }),
      this.prisma.exam.findFirst({ where: { id: body.examId, tenantId }, select: { id: true, title: true, examDate: true } }),
    ]);
    if (!exam) throw new NotFoundException('Selected exam not found.');

    try {
      const bcryptMod: any = await import('bcryptjs');
    const bcrypt = bcryptMod.default || bcryptMod;
    const passwordHash = await bcrypt.hash(password, 10);

    let user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      user = await this.prisma.user.create({
        data: {
          email,
          name: teacherName,
          emailVerified: true,
        },
      });
    } else {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: { name: teacherName, emailVerified: true },
      });
    }

    const existingAccount = await this.prisma.account.findFirst({
      where: { userId: user.id, providerId: 'credential' },
    });
    if (existingAccount) {
      await this.prisma.account.update({
        where: { id: existingAccount.id },
        data: { password: passwordHash },
      });
    } else {
      await this.prisma.account.create({
        data: {
          userId: user.id,
          accountId: user.id,
          providerId: 'credential',
          password: passwordHash,
        },
      });
    }

    await this.prisma.tenantMembership.upsert({
      where: { userId_tenantId_role: { userId: user.id, tenantId, role: 'TEACHER' } },
      update: {},
      create: { userId: user.id, tenantId, role: 'TEACHER' },
    });

    for (const cls of body.classes) {
      await this.prisma.omrTeacherDuty.upsert({
        where: {
          tenantId_examId_classId_teacherId: {
            tenantId,
            examId: exam.id,
            classId: cls.classId,
            teacherId: user.id,
          },
        },
        update: { className: cls.className, teacherName, teacherEmail: email },
        create: {
          tenantId,
          examId: exam.id,
          classId: cls.classId,
          className: cls.className,
          teacherId: user.id,
          teacherName,
          teacherEmail: email,
          status: 'PENDING',
        },
      });
    }

    const baseUrl = (
      process.env.NEXT_PUBLIC_APP_URL ||
      process.env.FRONTEND_URL ||
      'https://schooliqcrm.srpskanhra.com'
    ).replace(/\/+$/, '');
    const loginUrl = tenant?.schoolCode
      ? `${baseUrl}/portal/${encodeURIComponent(tenant.schoolCode)}`
      : baseUrl;
    const classListText = body.classes.map((c) => c.className).join(', ');
    const examDateText = exam.examDate
      ? new Date(exam.examDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
      : 'As scheduled';

    let emailSent = false;
    let emailWarning: string | null = null;
    try {
      await this.sendResendEmail(
        email,
        `Exam Duty & Login Details — ${exam.title} (${tenant?.name || 'SchoolIQ'})`,
        `<div style="font-family:Arial,sans-serif;padding:24px;max-width:560px;margin:auto;border:1px solid #e2e8f0;border-radius:12px;color:#0f172a;">
          <h2 style="color:#12345A;margin-top:0;">${tenant?.name || 'SchoolIQ'} — OMR Exam Duty</h2>
          <p>Hello <strong>${teacherName}</strong>,</p>
          <p>Your teacher account has been created for OMR sheet scanning &amp; upload.</p>
          <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:14px;margin:16px 0;">
            <p style="margin:4px 0;"><strong>Exam:</strong> ${exam.title}</p>
            <p style="margin:4px 0;"><strong>Exam Date:</strong> ${examDateText}</p>
            <p style="margin:4px 0;"><strong>Assigned Class(es):</strong> ${classListText}</p>
            <hr style="border:none;border-top:1px solid #e2e8f0;margin:10px 0;"/>
            <p style="margin:4px 0;"><strong>School Login URL:</strong> <a href="${loginUrl}">${loginUrl}</a></p>
            <p style="margin:4px 0;"><strong>Email:</strong> ${email}</p>
            <p style="margin:4px 0;"><strong>Password:</strong> ${password}</p>
          </div>
          <h3 style="color:#12345A;font-size:15px;">Exam ke baad OMR Upload kaise karein (Step-by-Step):</h3>
          <ol style="padding-left:18px;line-height:1.6;font-size:14px;">
            <li>Apne phone browser mein <a href="${loginUrl}">Login URL</a> open karein aur upar diye Email &amp; Password se login karein.</li>
            <li><strong>OMR Upload</strong> screen par apni assigned Class select karein.</li>
            <li><strong>Scan with Camera</strong> (ya <strong>Upload PDF/Photo</strong>) par tap karke OMR sheet capture karein.</li>
            <li>Green confirmation aane par aapka kaam complete ho jayega — results Admin ke paas automatically pahunch jayenge.</li>
          </ol>
        </div>`
      );
      emailSent = true;
    } catch (mailErr: unknown) {
      emailWarning = mailErr instanceof Error ? mailErr.message : 'Email notification skipped';
    }

      this.dutyOtpStore.delete(`${tenantId}:${email}`);
      return {
        success: true,
        emailSent,
        emailWarning,
        credentials: {
          teacherName,
          email,
          password,
          loginUrl,
          examTitle: exam.title,
          classes: classListText,
        },
        message: emailSent
          ? `Teacher created, assigned to ${classListText}, and onboarding email sent!`
          : `Teacher assigned to ${classListText}! Email could not be sent — share the login credentials below directly.`,
      };
    } catch (err: any) {
      if (err instanceof BadRequestException || err instanceof NotFoundException) throw err;
      throw new BadRequestException(err?.message || 'Failed to assign teacher duty.');
    }
  }

  async getMyOmrDuties(tenantId: string, actor: JwtPayload) {
    const duties = await this.prisma.omrTeacherDuty.findMany({
      where: { tenantId, teacherId: actor.sub },
      orderBy: { createdAt: 'desc' },
    });
    if (duties.length === 0) {
      return { success: true, duties: [] };
    }

    const examIds = Array.from(new Set(duties.map((d) => d.examId)));
    const [exams, studentExams, scanPages] = await Promise.all([
      this.prisma.exam.findMany({
        where: { id: { in: examIds }, tenantId },
        select: { id: true, title: true, examDate: true },
      }),
      this.prisma.studentExam.findMany({
        where: { tenantId, examId: { in: examIds } },
        select: {
          examId: true,
          studentId: true,
          student: { select: { section: { select: { classId: true } } } },
        },
      }),
      this.prisma.omrScanPage.findMany({
        where: {
          tenantId,
          examId: { in: examIds },
          status: { in: ['PROCESSED', 'ALIGNED'] },
        },
        select: {
          examId: true,
          studentId: true,
          scanJob: { select: { classId: true } },
          student: { select: { section: { select: { classId: true } } } },
        },
      }),
    ]);

    const examMap = new Map(exams.map((e) => [e.id, e]));
    const totalByKey = new Map<string, Set<string>>();
    for (const se of studentExams) {
      const clsId = se.student?.section?.classId;
      if (!clsId) continue;
      const k = `${se.examId}:${clsId}`;
      const set = totalByKey.get(k) || new Set<string>();
      set.add(se.studentId);
      totalByKey.set(k, set);
    }

    const uploadedByKey = new Map<string, Set<string>>();
    for (const p of scanPages) {
      const clsId = p.student?.section?.classId || p.scanJob?.classId;
      if (!clsId || !p.studentId) continue;
      const k = `${p.examId}:${clsId}`;
      const set = uploadedByKey.get(k) || new Set<string>();
      set.add(p.studentId);
      uploadedByKey.set(k, set);
    }

    return {
      success: true,
      duties: duties.map((d) => {
        const k = `${d.examId}:${d.classId}`;
        const exam = examMap.get(d.examId);
        const uploadedStudents = uploadedByKey.get(k)?.size ?? d.uploadedCount;
        return {
          ...d,
          examTitle: exam?.title || null,
          examDate: exam?.examDate || null,
          totalStudents: totalByKey.get(k)?.size ?? 0,
          uploadedStudents,
        };
      }),
    };
  }

  async getAdminOmrDutyTracker(tenantId: string, examId?: string) {
    const where: any = { tenantId };
    if (examId) where.examId = examId;
    const [duties, classes, studentExams, scanPages] = await Promise.all([
      this.prisma.omrTeacherDuty.findMany({
        where,
        orderBy: [{ className: 'asc' }, { createdAt: 'desc' }],
      }),
      this.prisma.class.findMany({
        where: { tenantId },
        orderBy: { name: 'asc' },
        select: { id: true, name: true },
      }),
      this.prisma.studentExam.findMany({
        where: { tenantId, ...(examId ? { examId } : {}) },
        select: {
          examId: true,
          studentId: true,
          student: {
            select: {
              gender: true,
              externalSchoolName: true,
              section: { select: { classId: true } },
            },
          },
        },
      }),
      this.prisma.omrScanPage.findMany({
        where: {
          tenantId,
          ...(examId ? { examId } : {}),
          status: { in: ['PROCESSED', 'ALIGNED'] },
        },
        select: {
          examId: true,
          studentId: true,
          scanJob: { select: { classId: true } },
          student: { select: { section: { select: { classId: true } } } },
        },
      }),
    ]);

    const teacherIds = Array.from(new Set(duties.map((d) => d.teacherId)));
    const users = teacherIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: teacherIds } },
          select: { id: true, emailVerified: true },
        })
      : [];
    const activeMap = new Map(users.map((u) => [u.id, u.emailVerified]));

    const statsByKey = new Map<
      string,
      {
        studentIds: Set<string>;
        boys: number;
        girls: number;
        schools: Set<string>;
      }
    >();

    for (const se of studentExams) {
      const clsId = se.student?.section?.classId;
      if (!clsId) continue;
      const k = `${se.examId}:${clsId}`;
      const entry = statsByKey.get(k) || {
        studentIds: new Set<string>(),
        boys: 0,
        girls: 0,
        schools: new Set<string>(),
      };
      if (!entry.studentIds.has(se.studentId)) {
        entry.studentIds.add(se.studentId);
        const g = String(se.student?.gender || '').trim().toUpperCase();
        if (g === 'MALE' || g === 'M' || g === 'BOY') entry.boys += 1;
        else if (g === 'FEMALE' || g === 'F' || g === 'GIRL') entry.girls += 1;
        if (se.student?.externalSchoolName?.trim()) {
          entry.schools.add(se.student.externalSchoolName.trim());
        }
      }
      statsByKey.set(k, entry);
    }

    const uploadedByKey = new Map<string, Set<string>>();
    for (const p of scanPages) {
      const clsId = p.student?.section?.classId || p.scanJob?.classId;
      if (!clsId || !p.studentId) continue;
      const k = `${p.examId}:${clsId}`;
      const set = uploadedByKey.get(k) || new Set<string>();
      set.add(p.studentId);
      uploadedByKey.set(k, set);
    }

    return {
      success: true,
      duties: duties.map((d) => {
        const k = `${d.examId}:${d.classId}`;
        const st = statsByKey.get(k);
        const uploadedStudents = uploadedByKey.get(k)?.size ?? d.uploadedCount;
        return {
          ...d,
          teacherActive: activeMap.get(d.teacherId) ?? true,
          totalStudents: st?.studentIds.size ?? 0,
          uploadedStudents,
          boysCount: st?.boys ?? 0,
          girlsCount: st?.girls ?? 0,
          schoolCount: st?.schools.size ?? 0,
        };
      }),
      classes,
    };
  }

  async updateOmrDuty(
    tenantId: string,
    dutyId: string,
    body: { classId?: string; className?: string; teacherName?: string }
  ) {
    const existing = await this.prisma.omrTeacherDuty.findFirst({
      where: { id: dutyId, tenantId },
    });
    if (!existing) throw new NotFoundException('Duty record not found.');

    const updated = await this.prisma.omrTeacherDuty.update({
      where: { id: dutyId },
      data: {
        ...(body.classId ? { classId: body.classId } : {}),
        ...(body.className ? { className: body.className } : {}),
        ...(body.teacherName ? { teacherName: body.teacherName.trim() } : {}),
      },
    });
    return { success: true, duty: updated };
  }

  async toggleTeacherActive(tenantId: string, teacherId: string, isActive: boolean) {
    const duty = await this.prisma.omrTeacherDuty.findFirst({
      where: { tenantId, teacherId },
    });
    if (!duty) throw new NotFoundException('Teacher not found in this school.');
    const updated = await this.prisma.user.update({
      where: { id: teacherId },
      data: { emailVerified: Boolean(isActive) },
      select: { id: true, emailVerified: true },
    });
    return { success: true, isActive: updated.emailVerified };
  }

  async resetTeacherPassword(tenantId: string, teacherId: string, newPassword: string) {
    if (!newPassword || newPassword.length < 4) {
      throw new BadRequestException('Password must be at least 4 characters.');
    }
    const duty = await this.prisma.omrTeacherDuty.findFirst({
      where: { tenantId, teacherId },
    });
    if (!duty) throw new NotFoundException('Teacher not found in this school.');
    const bcryptMod: any = await import('bcryptjs');
    const bcrypt = bcryptMod.default || bcryptMod;
    const passwordHash = await bcrypt.hash(newPassword, 10);
    const existingAccount = await this.prisma.account.findFirst({
      where: { userId: teacherId, providerId: 'credential' },
    });
    if (existingAccount) {
      await this.prisma.account.update({
        where: { id: existingAccount.id },
        data: { password: passwordHash },
      });
    } else {
      await this.prisma.account.create({
        data: {
          userId: teacherId,
          accountId: teacherId,
          providerId: 'credential',
          password: passwordHash,
        },
      });
    }
    return { success: true, message: 'Teacher password updated.' };
  }

  async generateQuestionsWithGemini(
    tenantId: string,
    body: { prompt: string; count?: number; marksPerQuestion?: number }
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new BadRequestException('GEMINI_API_KEY is not configured.');
    }
    const userPrompt = String(body.prompt || '').trim();
    if (!userPrompt) {
      throw new BadRequestException('Prompt is required.');
    }
    const count = Math.min(Math.max(Number(body.count) || 10, 1), 90);
    const marks = Number(body.marksPerQuestion) || 1;

    const systemPrompt = `Generate exactly ${count} multiple-choice questions (MCQs) based on this request: "${userPrompt}".
Return ONLY a valid JSON array (no markdown fences) where each item has:
{
  "questionText": "string",
  "marks": ${marks},
  "options": [
    { "label": "A", "optionText": "string", "isCorrect": boolean },
    { "label": "B", "optionText": "string", "isCorrect": boolean },
    { "label": "C", "optionText": "string", "isCorrect": boolean },
    { "label": "D", "optionText": "string", "isCorrect": boolean }
  ]
}
Ensure exactly one option has isCorrect: true per question.`;

    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: systemPrompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      }
    );

    if (!resp.ok) {
      const errText = await resp.text();
      throw new BadRequestException(`Gemini API error: ${errText}`);
    }

    const json: any = await resp.json();
    const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
    let questions: any[] = [];
    try {
      questions = JSON.parse(rawText);
    } catch {
      throw new BadRequestException('Gemini returned invalid JSON.');
    }

    return { success: true, count: questions.length, questions };
  }

  async deleteExamSection(tenantId: string, sectionId: string) {
    const sec = await this.prisma.examSection.findFirst({
      where: { id: sectionId, tenantId },
    });
    if (!sec) throw new NotFoundException('Section not found.');
    await this.prisma.examSection.delete({ where: { id: sectionId } });
    return { success: true };
  }
}

