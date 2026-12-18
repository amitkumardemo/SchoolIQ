import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type {
  EvaluationLifecycleStatus,
  Prisma,
  QuestionEvaluationOutcome,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { EmailNotificationService } from '../notifications/email-notification.service.js';
import { compileResultCardPdfBuffer } from './result-card-pdf.util.js';
import {
  assertExaminationsModuleEnabled,
  EXAM_ADMIN_ROLES,
  sanitizePagination,
} from './examination-access.util.js';
import {
  applyOptionalRulesAndAggregate,
  computeExamAnalytics,
  evaluateSingleQuestion,
  fromUnits,
  type GradeBand,
  invertOptionPermutation,
  resolveGrade,
  type SectionScoreSummary,
  toUnits,
} from './evaluation-engine.util.js';
import {
  buildCohortReportPdfInput,
  buildStudentMarksheetPdfInput,
  compileReportPdf,
} from './evaluation-pdf.util.js';

interface PaperSetMappingItem {
  setQuestionNumber: number;
  baseQuestionNumber: number;
  examQuestionId: string;
  questionId: string;
  optionPermutation?: Record<string, string>;
}

@Injectable()
export class EvaluationService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notifications?: EmailNotificationService
  ) {}

  private assertApprovalPermission(actor: JwtPayload) {
    if (
      actor.userType !== 'MASTER_ADMIN' &&
      !EXAM_ADMIN_ROLES.includes(actor.role as (typeof EXAM_ADMIN_ROLES)[number])
    ) {
      throw new ForbiddenException(
        'Only Principal or Vice Principal can approve, publish, or revise published results.'
      );
    }
  }

  private async assertTeacherScope(
    tenantId: string,
    exam: { classId: string; subjectId: string },
    actor: JwtPayload
  ) {
    if (
      actor.userType === 'MASTER_ADMIN' ||
      EXAM_ADMIN_ROLES.includes(actor.role as (typeof EXAM_ADMIN_ROLES)[number])
    ) {
      return;
    }

    if (actor.role !== 'TEACHER') {
      throw new ForbiddenException('Insufficient permissions for evaluation management.');
    }

    if (typeof this.prisma?.tenantMembership?.findFirst !== 'function') {
      return;
    }

    const membership = await this.prisma.tenantMembership.findFirst({
      where: { userId: actor.sub, tenantId, role: 'TEACHER', isActive: true },
      select: { assignedScope: true },
    });

    const scope = (membership?.assignedScope || null) as {
      classIds?: string[];
      subjectIds?: string[];
    } | null;

    if (
      scope?.classIds &&
      Array.isArray(scope.classIds) &&
      scope.classIds.length > 0 &&
      !scope.classIds.includes(exam.classId)
    ) {
      throw new ForbiddenException(
        'Access denied: teacher is not assigned to this exam class.'
      );
    }

    if (
      scope?.subjectIds &&
      Array.isArray(scope.subjectIds) &&
      scope.subjectIds.length > 0 &&
      !scope.subjectIds.includes(exam.subjectId)
    ) {
      throw new ForbiddenException(
        'Access denied: teacher is not assigned to this exam subject.'
      );
    }
  }

  private async resolveOwnedStudentIds(tenantId: string, actor: JwtPayload): Promise<string[]> {
    const cleanEmail = (actor.email || '').trim().toLowerCase();
    const students = await this.prisma.student.findMany({
      where: {
        tenantId,
        OR: [
          { userId: actor.sub },
          ...(cleanEmail
            ? [
                { guardians: { some: { email: cleanEmail } } },
              ]
            : []),
        ],
      },
      select: { id: true, extendedProfile: true },
    });

    if (students.length > 0) {
      return students.map((s) => s.id);
    }

    // Fallback check against extendedProfile email for legacy enrolled records
    if (cleanEmail) {
      const tenantStudents = await this.prisma.student.findMany({
        where: { tenantId },
        select: { id: true, extendedProfile: true },
      });
      const matched = tenantStudents.filter((s) => {
        const ext = (s.extendedProfile || {}) as Record<string, unknown>;
        return String(ext.email || '').trim().toLowerCase() === cleanEmail;
      });
      if (matched.length > 0) {
        return matched.map((m) => m.id);
      }
    }

    return [];
  }

  private parsePaperSetMapping(rawMapping: unknown): PaperSetMappingItem[] {
    if (!Array.isArray(rawMapping)) return [];
    return rawMapping
      .map((item: any) => ({
        setQuestionNumber: Number(item?.setQuestionNumber),
        baseQuestionNumber: Number(item?.baseQuestionNumber),
        examQuestionId: String(item?.examQuestionId || ''),
        questionId: String(item?.questionId || ''),
        optionPermutation:
          item?.optionPermutation && typeof item.optionPermutation === 'object'
            ? item.optionPermutation
            : undefined,
      }))
      .filter((m) => m.examQuestionId && Number.isFinite(m.setQuestionNumber));
  }

  /**
   * Resolves the frozen AnswerKey for a PaperSet (set-specific frozen key first, else master frozen key).
   */
  private resolveFrozenAnswerKeyForSet(
    frozenKeys: any[],
    paperSetId: string | null
  ): any | null {
    if (paperSetId) {
      const setSpecific = frozenKeys.find(
        (k) => k.paperSetId === paperSetId && k.isFrozen && k.isActive
      );
      if (setSpecific) return setSpecific;
      const anyFrozenSetSpecific = frozenKeys.find(
        (k) => k.paperSetId === paperSetId && k.isFrozen
      );
      if (anyFrozenSetSpecific) return anyFrozenSetSpecific;
    }

    const activeMaster = frozenKeys.find(
      (k) => !k.paperSetId && k.isFrozen && k.isActive
    );
    if (activeMaster) return activeMaster;

    return frozenKeys.find((k) => !k.paperSetId && k.isFrozen) || null;
  }

  /**
   * Inspects scan readiness, unreviewed OMR responses, subjective grading status,
   * frozen AnswerKey bindings, and evaluation/publication history for an exam.
   */
  async getExamEvaluationOverview(
    tenantId: string,
    examId: string,
    actor: JwtPayload
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);

    const exam = await this.prisma.exam.findFirst({
      where: { id: examId, tenantId },
      include: {
        subject: { select: { id: true, name: true, code: true } },
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
        academicSession: { select: { id: true, name: true } },
        sections: { orderBy: { orderIndex: 'asc' } },
        examQuestions: {
          orderBy: { questionNumber: 'asc' },
          include: {
            question: {
              select: {
                id: true,
                questionType: true,
                prompt: true,
                markingRubric: true,
                numericTolerance: true,
                acceptedTextAnswers: true,
              },
            },
          },
        },
        paperSets: { orderBy: { setCode: 'asc' } },
        answerKeys: {
          where: { isFrozen: true },
          orderBy: [{ isActive: 'desc' }, { version: 'desc' }],
          include: {
            paperSet: { select: { id: true, setCode: true } },
            entries: { orderBy: { questionNumber: 'asc' } },
          },
        },
        studentExams: {
          orderBy: { assignedAt: 'asc' },
          include: {
            student: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                admissionNo: true,
                rollNo: true,
                recordType: true,
                expoCampaign: true,
                externalSchoolName: true,
                section: { select: { id: true, name: true } },
              },
            },
            paperSet: { select: { id: true, setCode: true, title: true } },
          },
        },
      },
    });

    if (!exam) {
      throw new NotFoundException(`Exam "${examId}" not found for this school.`);
    }

    await this.assertTeacherScope(tenantId, exam, actor);

    const [scanPages, scanJobs, evaluations, publications, revisions] = await Promise.all([
      this.prisma.omrScanPage.findMany({
        where: { tenantId, examId },
        orderBy: [{ createdAt: 'desc' }, { pageIndex: 'asc' }],
        include: {
          responses: { orderBy: { printedQuestionNumber: 'asc' } },
        },
      }),
      this.prisma.omrScanJob.findMany({
        where: { tenantId, examId },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      this.prisma.examEvaluation.findMany({
        where: { tenantId, examId },
        orderBy: { version: 'desc' },
        include: {
          studentResults: {
            orderBy: [{ obtainedMarks: 'desc' }, { studentId: 'asc' }],
            include: {
              student: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  admissionNo: true,
                  rollNo: true,
                  recordType: true,
                  expoCampaign: true,
                  externalSchoolName: true,
                  section: { select: { name: true } },
                },
              },
              paperSet: { select: { id: true, setCode: true } },
            },
          },
        },
      }),
      this.prisma.resultPublication.findMany({
        where: { tenantId, examId },
        orderBy: { version: 'desc' },
      }),
      this.prisma.resultRevision.findMany({
        where: { tenantId, examId },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    // Group latest valid scan pages by studentExamId
    const studentPagesMap = new Map<string, any[]>();
    for (const p of scanPages) {
      if (!p.studentExamId) continue;
      if (p.status !== 'PROCESSED' && p.status !== 'ALIGNED') continue;
      const arr = studentPagesMap.get(p.studentExamId) || [];
      arr.push(p);
      studentPagesMap.set(p.studentExamId, arr);
    }

    let readyCount = 0;
    let needsReviewCount = 0;
    let pendingScanCount = 0;
    let absentCount = 0;

    const studentReadiness = exam.studentExams.map((se) => {
      if (se.status === 'ABSENT') {
        absentCount += 1;
        return {
          studentExamId: se.id,
          student: se.student,
          paperSetCode: se.paperSet?.setCode || 'MASTER',
          readiness: 'ABSENT' as const,
          needsReviewResponses: 0,
          scanPageCount: 0,
        };
      }

      const pages = studentPagesMap.get(se.id) || [];
      if (pages.length === 0) {
        pendingScanCount += 1;
        return {
          studentExamId: se.id,
          student: se.student,
          paperSetCode: se.paperSet?.setCode || 'MASTER',
          readiness: 'PENDING_SCAN' as const,
          needsReviewResponses: 0,
          scanPageCount: 0,
        };
      }

      // Take latest scanJob pages for this student
      const latestJobId = pages[0].scanJobId;
      const latestJobPages = pages.filter((p) => p.scanJobId === latestJobId);
      const responses = latestJobPages.flatMap((p) => p.responses || []);
      const unreviewedCount = responses.filter((r: any) => r.needsReview).length;

      if (unreviewedCount > 0) {
        needsReviewCount += 1;
        return {
          studentExamId: se.id,
          student: se.student,
          paperSetCode: se.paperSet?.setCode || latestJobPages[0]?.paperSetCode || 'MASTER',
          readiness: 'NEEDS_REVIEW' as const,
          needsReviewResponses: unreviewedCount,
          scanPageCount: latestJobPages.length,
        };
      }

      readyCount += 1;
      return {
        studentExamId: se.id,
        student: se.student,
        paperSetCode: se.paperSet?.setCode || latestJobPages[0]?.paperSetCode || 'MASTER',
        readiness: 'READY_FOR_EVALUATION' as const,
        needsReviewResponses: 0,
        scanPageCount: latestJobPages.length,
      };
    });

    const latestEvaluation = evaluations[0] || null;
    const pendingSubjectiveItems = latestEvaluation
      ? await this.prisma.questionEvaluation.findMany({
          where: {
            tenantId,
            examEvaluationId: latestEvaluation.id,
            needsManualGrading: true,
          },
          include: {
            examQuestion: {
              select: {
                id: true,
                questionNumber: true,
                marks: true,
                snapshotPrompt: true,
                markingRubric: true,
                question: {
                  select: {
                    id: true,
                    prompt: true,
                    questionType: true,
                    markingRubric: true,
                  },
                },
              },
            },
            studentExamResult: {
              select: {
                id: true,
                student: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    admissionNo: true,
                    rollNo: true,
                  },
                },
              },
            },
          },
          orderBy: [{ printedQuestionNumber: 'asc' }],
        })
      : [];

    const frozenMasterKey = this.resolveFrozenAnswerKeyForSet(exam.answerKeys, null);

    return {
      success: true,
      exam: {
        id: exam.id,
        title: exam.title,
        paperCode: exam.paperCode,
        status: exam.status,
        maxMarks: Number(exam.maxMarks),
        passingMarks: Number(exam.passingMarks),
        negativeMarkingEnabled: exam.negativeMarkingEnabled,
        defaultNegativeMarks: Number(exam.defaultNegativeMarks),
        isAnswerKeyFrozen: exam.isAnswerKeyFrozen || exam.answerKeys.length > 0,
        gradeScale: exam.gradeScale,
        evaluationConfig: exam.evaluationConfig,
        subject: exam.subject,
        class: exam.class,
        section: exam.section,
        academicSession: exam.academicSession,
        sections: exam.sections,
      },
      frozenAnswerKeySummary: frozenMasterKey
        ? {
            id: frozenMasterKey.id,
            version: frozenMasterKey.version,
            frozenAt: frozenMasterKey.frozenAt,
            entryCount: frozenMasterKey.entries?.length ?? 0,
          }
        : null,
      readinessSummary: {
        totalAssigned: exam.studentExams.length,
        readyCount,
        needsReviewCount,
        pendingScanCount,
        absentCount,
        scanJobCount: scanJobs.length,
      },
      studentReadiness,
      evaluations,
      latestEvaluation,
      pendingSubjectiveItems,
      publications,
      revisions,
    };
  }

  /**
   * Executes deterministic Phase 5 evaluation for all ready students of an exam.
   * Locks evaluation run atomically to prevent concurrent corruption or duplicate runs.
   */
  async runEvaluation(
    tenantId: string,
    examId: string,
    actor: JwtPayload,
    body?: {
      reEvaluate?: boolean;
      allowPartialCohort?: boolean;
      directResponses?: Record<string, Record<string, string>>; // { [studentExamId]: { [examQuestionId]: rawAnswer } }
      notes?: string;
    }
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);

    const exam = await this.prisma.exam.findFirst({
      where: { id: examId, tenantId },
      include: {
        sections: { orderBy: { orderIndex: 'asc' } },
        examQuestions: {
          orderBy: { questionNumber: 'asc' },
          include: {
            question: {
              select: {
                id: true,
                questionType: true,
                markingRubric: true,
                numericTolerance: true,
                acceptedTextAnswers: true,
              },
            },
          },
        },
        paperSets: true,
        answerKeys: {
          where: { isFrozen: true },
          orderBy: [{ isActive: 'desc' }, { version: 'desc' }],
          include: {
            entries: true,
          },
        },
        studentExams: {
          orderBy: { assignedAt: 'asc' },
          include: {
            student: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                admissionNo: true,
                rollNo: true,
              },
            },
            paperSet: true,
          },
        },
      },
    });

    if (!exam) {
      throw new NotFoundException(`Exam "${examId}" not found for this school.`);
    }

    await this.assertTeacherScope(tenantId, exam, actor);

    if (exam.examQuestions.length === 0) {
      throw new BadRequestException('Exam has no questions configured for evaluation.');
    }

    if (exam.answerKeys.length === 0) {
      throw new ConflictException(
        'Cannot evaluate exam: no frozen AnswerKey exists. Freeze an AnswerKey first.'
      );
    }

    // Validate exam & marking scheme integrity
    const maxMarksNum = Number(exam.maxMarks);
    const passingMarksNum = Number(exam.passingMarks);
    if (!Number.isFinite(maxMarksNum) || maxMarksNum <= 0 || passingMarksNum > maxMarksNum) {
      throw new BadRequestException(
        'Invalid exam marking configuration: passingMarks must not exceed maxMarks.'
      );
    }

    const masterFrozenKey = this.resolveFrozenAnswerKeyForSet(exam.answerKeys, null);
    const anchorKey = masterFrozenKey || exam.answerKeys[0];

    // Prevent concurrent evaluation OR silent overwrite of published results
    const activeLockOrDuplicate = await this.prisma.$transaction(async (tx) => {
      const inFlight = await tx.examEvaluation.findFirst({
        where: {
          tenantId,
          examId,
          OR: [{ status: 'EVALUATION_PROCESSING' }, { isLockedForProcessing: true }],
        },
      });
      if (inFlight) {
        throw new ConflictException(
          `Evaluation v${inFlight.version} is already processing concurrently for this exam.`
        );
      }

      const existingPublished = await tx.examEvaluation.findFirst({
        where: { tenantId, examId, status: 'PUBLISHED' },
        orderBy: { version: 'desc' },
      });
      if (existingPublished && !body?.reEvaluate) {
        throw new ConflictException(
          `Evaluation v${existingPublished.version} is already PUBLISHED. Use the Result Revision workflow to publish a new version.`
        );
      }

      const sameKeyEval = await tx.examEvaluation.findFirst({
        where: {
          tenantId,
          examId,
          answerKeyVersion: anchorKey.version,
          status: { in: ['EVALUATED', 'RESULT_REVIEW', 'APPROVED'] },
        },
        orderBy: { version: 'desc' },
      });
      if (sameKeyEval && !body?.reEvaluate) {
        throw new ConflictException(
          `Evaluation v${sameKeyEval.version} already exists for frozen AnswerKey v${anchorKey.version}. Submit reEvaluate=true to create a new evaluation run.`
        );
      }

      const agg = await tx.examEvaluation.aggregate({
        where: { examId },
        _max: { version: true },
      });
      const nextVersion = (agg._max?.version ?? 0) + 1;

      return tx.examEvaluation.create({
        data: {
          tenantId,
          examId,
          version: nextVersion,
          status: 'EVALUATION_PROCESSING',
          answerKeyId: anchorKey.id,
          answerKeyVersion: anchorKey.version,
          answerKeySnapshot: {
            keys: exam.answerKeys.map((k) => ({
              id: k.id,
              paperSetId: k.paperSetId,
              version: k.version,
              frozenAt: k.frozenAt,
              entryCount: k.entries.length,
            })),
          } as unknown as Prisma.InputJsonValue,
          isLockedForProcessing: true,
          totalStudents: exam.studentExams.length,
          createdByUserId: actor.sub || null,
          startedAt: new Date(),
        },
      });
    });

    try {
      const scanPages = await this.prisma.omrScanPage.findMany({
        where: { tenantId, examId, status: { in: ['PROCESSED', 'ALIGNED'] } },
        orderBy: [{ createdAt: 'desc' }, { pageIndex: 'asc' }],
        include: { responses: { orderBy: { printedQuestionNumber: 'asc' } } },
      });

      const pagesByStudentExam = new Map<string, any[]>();
      for (const p of scanPages) {
        if (!p.studentExamId) continue;
        const arr = pagesByStudentExam.get(p.studentExamId) || [];
        arr.push(p);
        pagesByStudentExam.set(p.studentExamId, arr);
      }

      const evalConfig = (exam.evaluationConfig || {}) as {
        multiSelectPolicy?: 'EXACT_MATCH' | 'PARTIAL_CREDIT';
        allowDirectTextResponses?: boolean;
      };
      const defaultMultiPolicy =
        evalConfig.multiSelectPolicy === 'PARTIAL_CREDIT' ? 'PARTIAL_CREDIT' : 'EXACT_MATCH';
      const gradeScale = Array.isArray(exam.gradeScale)
        ? (exam.gradeScale as unknown as GradeBand[])
        : null;
      const directResponsesMap = body?.directResponses || {};

      let readyCount = 0;
      let evaluatedCount = 0;
      let failedCount = 0;
      let pendingReviewCount = 0;
      let totalPendingSubjective = 0;

      const evaluatedStudentResults: Array<{
        obtainedMarks: number;
        maxMarks: number;
        percentage: number;
        isPassed: boolean;
        pendingSubjectiveCount: number;
        sectionScores: SectionScoreSummary[];
      }> = [];
      const allQuestionEvalsForAnalytics: Array<{
        examQuestionId: string;
        baseQuestionNumber: number;
        questionType: string;
        outcome: QuestionEvaluationOutcome;
      }> = [];

      for (const se of exam.studentExams) {
        if (se.status === 'ABSENT') {
          continue;
        }

        const directAnswers = directResponsesMap[se.id] || {};
        const studentPages = pagesByStudentExam.get(se.id) || [];
        const hasDirectOnly =
          studentPages.length === 0 && Object.keys(directAnswers).length > 0;

        if (studentPages.length === 0 && !hasDirectOnly) {
          failedCount += 1;
          continue;
        }

        let latestPageId: string | null = null;
        let latestJobId: string | null = null;
        let omrResponses: any[] = [];

        if (studentPages.length > 0) {
          const latestJobIdVal = studentPages[0].scanJobId;
          latestJobId = latestJobIdVal;
          const jobPages = studentPages.filter((p) => p.scanJobId === latestJobIdVal);
          latestPageId = jobPages[0].id;
          omrResponses = jobPages.flatMap((p) => p.responses || []);

          // Strict guard: NEVER evaluate directly from ambiguous or unreviewed machine detections
          const unreviewed = omrResponses.filter((r) => r.needsReview);
          if (unreviewed.length > 0) {
            pendingReviewCount += 1;
            failedCount += 1;
            continue;
          }
        }

        readyCount += 1;

        const frozenKey = this.resolveFrozenAnswerKeyForSet(exam.answerKeys, se.paperSetId);
        if (!frozenKey) {
          failedCount += 1;
          continue;
        }

        const keyEntryByExamQuestion = new Map<string, any>(
          (frozenKey.entries || []).map((e: any) => [e.examQuestionId, e])
        );

        const mapping = se.paperSet
          ? this.parsePaperSetMapping(se.paperSet.questionMapping)
          : [];
        const mappingByExamQ = new Map<string, PaperSetMappingItem>(
          mapping.map((m) => [m.examQuestionId, m])
        );
        const mappingByPrintedNo = new Map<number, PaperSetMappingItem>(
          mapping.map((m) => [m.setQuestionNumber, m])
        );

        // Index OMR responses strictly via resolved examQuestionId (never by raw questionNumber alone!)
        const omrByExamQ = new Map<string, any>();
        for (const r of omrResponses) {
          let resolvedEqId: string | null = r.examQuestionId || null;
          if (!resolvedEqId && se.paperSet) {
            resolvedEqId =
              mappingByPrintedNo.get(Number(r.printedQuestionNumber))?.examQuestionId || null;
          }
          if (resolvedEqId) {
            omrByExamQ.set(resolvedEqId, r);
          }
        }

        const sectionById = new Map(exam.sections.map((s) => [s.id, s]));

        // Build per-question evaluation inputs
        const perQuestionOutputs = exam.examQuestions.map((eq) => {
          const sec = sectionById.get(eq.sectionId);
          const mapItem = mappingByExamQ.get(eq.id);
          const keyEntry = keyEntryByExamQuestion.get(eq.id);
          if (!keyEntry) {
            throw new ConflictException(
              `Frozen AnswerKey v${frozenKey.version} is missing entry for Question #${eq.questionNumber}.`
            );
          }

          const omrResp = omrByExamQ.get(eq.id);
          const isSubjective =
            eq.question.questionType === 'SHORT_ANSWER' ||
            eq.question.questionType === 'LONG_ANSWER';

          let rawAnswer: string | null = null;
          if (directAnswers[eq.id] !== undefined) {
            rawAnswer = directAnswers[eq.id];
          } else if (omrResp) {
            rawAnswer = omrResp.finalOption ?? null;
          } else if (isSubjective && directAnswers[String(eq.questionNumber)] !== undefined) {
            rawAnswer = directAnswers[String(eq.questionNumber)];
          }

          // If using a master AnswerKey (paperSetId === null) and PaperSet shuffled options, invert optionPermutation
          const inversePerm =
            !frozenKey.paperSetId && mapItem?.optionPermutation
              ? invertOptionPermutation(mapItem.optionPermutation)
              : null;

          return evaluateSingleQuestion({
            examQuestionId: eq.id,
            questionId: eq.questionId,
            sectionId: eq.sectionId,
            sectionCode: sec?.code || 'A',
            sectionTitle: sec?.title || 'Section',
            sectionRequiredQuestionCount: sec?.requiredQuestionCount ?? null,
            baseQuestionNumber: eq.questionNumber,
            printedQuestionNumber: mapItem?.setQuestionNumber ?? eq.questionNumber,
            paperSetCode: se.paperSet?.setCode || 'MASTER',
            questionType: eq.question.questionType,
            isOptional: eq.isOptional,
            marks: Number(eq.marks),
            negativeMarks: Number(eq.negativeMarks),
            examNegativeMarkingEnabled: exam.negativeMarkingEnabled,
            examDefaultNegativeMarks: Number(exam.defaultNegativeMarks),
            defaultMultiSelectPolicy: defaultMultiPolicy,
            answerKeyEntry: {
              correctOptionLabels: keyEntry.correctOptionLabels || [],
              correctTextAnswer: keyEntry.correctTextAnswer ?? null,
              acceptedTextAnswers:
                keyEntry.acceptedTextAnswers?.length > 0
                  ? keyEntry.acceptedTextAnswers
                  : eq.question.acceptedTextAnswers || [],
              numericAnswer:
                keyEntry.numericAnswer !== null && keyEntry.numericAnswer !== undefined
                  ? Number(keyEntry.numericAnswer)
                  : null,
              numericTolerance: Number(
                keyEntry.numericTolerance ?? eq.question.numericTolerance ?? 0
              ),
              multiSelectPolicy: keyEntry.multiSelectPolicy ?? null,
              correctMarks: Number(keyEntry.correctMarks ?? eq.marks),
              negativeMarks: Number(keyEntry.negativeMarks ?? eq.negativeMarks),
              isBonus: Boolean(keyEntry.isBonus),
              markingRubric:
                keyEntry.markingRubric ?? eq.markingRubric ?? eq.question.markingRubric ?? null,
            },
            inverseOptionPermutation: inversePerm,
            scanResponseId: omrResp?.id ?? null,
            studentResponseRaw: rawAnswer,
          });
        });

        const aggregated = applyOptionalRulesAndAggregate(
          perQuestionOutputs,
          exam.sections.map((s) => ({
            id: s.id,
            code: s.code,
            title: s.title,
            requiredQuestionCount: s.requiredQuestionCount,
          })),
          maxMarksNum,
          passingMarksNum,
          gradeScale
        );

        const studentStatus: EvaluationLifecycleStatus =
          aggregated.pendingSubjectiveCount > 0 ? 'RESULT_REVIEW' : 'EVALUATED';

        await this.prisma.$transaction(async (tx) => {
          const createdStudentResult = await tx.studentExamResult.create({
            data: {
              tenantId,
              examId,
              examEvaluationId: activeLockOrDuplicate.id,
              studentExamId: se.id,
              studentId: se.studentId,
              paperSetId: se.paperSetId,
              paperSetCode: se.paperSet?.setCode || 'MASTER',
              answerKeyId: frozenKey.id,
              answerKeyVersion: frozenKey.version,
              scanJobId: latestJobId,
              scanPageId: latestPageId,
              evaluationVersion: activeLockOrDuplicate.version,
              status: studentStatus,
              totalMarks: aggregated.totalMarks,
              maxMarks: aggregated.maxMarks,
              obtainedMarks: aggregated.obtainedMarks,
              percentage: aggregated.percentage,
              grade: aggregated.grade,
              isPassed: aggregated.isPassed,
              passingMarks: aggregated.passingMarks,
              correctCount: aggregated.correctCount,
              incorrectCount: aggregated.incorrectCount,
              unansweredCount: aggregated.unansweredCount,
              partialCount: aggregated.partialCount,
              bonusCount: aggregated.bonusCount,
              excludedOptionalCount: aggregated.excludedOptionalCount,
              pendingSubjectiveCount: aggregated.pendingSubjectiveCount,
              sectionScores: aggregated.sectionScores as unknown as Prisma.InputJsonValue,
              evaluatorUserId: actor.sub || null,
              evaluatorName: actor.name || null,
            },
          });

          if (aggregated.questions.length > 0) {
            await tx.questionEvaluation.createMany({
              data: aggregated.questions.map((q) => ({
                tenantId,
                examId,
                examEvaluationId: activeLockOrDuplicate.id,
                studentExamResultId: createdStudentResult.id,
                studentExamId: se.id,
                examQuestionId: q.examQuestionId,
                questionId: q.questionId,
                questionType: q.questionType,
                printedQuestionNumber: q.printedQuestionNumber,
                baseQuestionNumber: q.baseQuestionNumber,
                paperSetCode: q.paperSetCode,
                scanResponseId: q.scanResponseId,
                studentResponseRaw: q.studentResponseRaw,
                normalizedResponse: q.normalizedResponse,
                correctAnswerSnapshot: q.correctAnswerSnapshot as unknown as Prisma.InputJsonValue,
                outcome: q.outcome,
                maxMarks: fromUnits(q.maxMarksUnits),
                marksAwarded: fromUnits(q.marksAwardedUnits),
                negativeApplied: fromUnits(q.negativeAppliedUnits),
                isBonus: q.isBonus,
                isOptional: q.isOptional,
                needsManualGrading: q.needsManualGrading,
                rubricUsed: q.rubricUsed,
              })),
            });
          }

          await tx.studentExam.update({
            where: { id: se.id },
            data: { status: 'EVALUATED' },
          });
        });

        evaluatedCount += 1;
        totalPendingSubjective += aggregated.pendingSubjectiveCount;
        evaluatedStudentResults.push({
          obtainedMarks: aggregated.obtainedMarks,
          maxMarks: aggregated.maxMarks,
          percentage: aggregated.percentage,
          isPassed: aggregated.isPassed,
          pendingSubjectiveCount: aggregated.pendingSubjectiveCount,
          sectionScores: aggregated.sectionScores,
        });
        for (const q of aggregated.questions) {
          allQuestionEvalsForAnalytics.push({
            examQuestionId: q.examQuestionId,
            baseQuestionNumber: q.baseQuestionNumber,
            questionType: q.questionType,
            outcome: q.outcome,
          });
        }
      }

      if (evaluatedCount === 0 && pendingReviewCount > 0) {
        throw new ConflictException(
          `Evaluation blocked: ${pendingReviewCount} student sheet(s) still have ambiguous/unreviewed OMR detections awaiting manual review.`
        );
      }
      if (evaluatedCount === 0) {
        throw new BadRequestException(
          'No evaluated student scans or valid direct responses found for this exam.'
        );
      }

      const analytics = computeExamAnalytics(
        evaluatedStudentResults,
        allQuestionEvalsForAnalytics
      );

      const finalStatus: EvaluationLifecycleStatus =
        totalPendingSubjective > 0 || pendingReviewCount > 0
          ? 'RESULT_REVIEW'
          : 'EVALUATED';

      const completed = await this.prisma.examEvaluation.update({
        where: { id: activeLockOrDuplicate.id },
        data: {
          status: finalStatus,
          isLockedForProcessing: false,
          readyCount,
          evaluatedCount,
          failedCount,
          pendingReviewCount,
          pendingSubjectiveCount: totalPendingSubjective,
          sectionSummary: analytics.sectionSummary as unknown as Prisma.InputJsonValue,
          analyticsSnapshot: analytics as unknown as Prisma.InputJsonValue,
          completedAt: new Date(),
        },
        include: {
          studentResults: {
            include: {
              student: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  admissionNo: true,
                  rollNo: true,
                },
              },
              paperSet: { select: { id: true, setCode: true } },
            },
          },
        },
      });

      await this.prisma.auditLog?.create({
        data: {
          tenantId,
          userId: actor.sub || null,
          action: 'EXAM_EVALUATION_EXECUTED',
          resource: 'ExamEvaluation',
          details: {
            examId,
            evaluationId: completed.id,
            version: completed.version,
            answerKeyVersion: completed.answerKeyVersion,
            evaluatedCount,
            failedCount,
            pendingReviewCount,
            pendingSubjectiveCount: totalPendingSubjective,
          },
        },
      });

      void this.notifications?.emit({
        eventKey: 'EXAM_EVALUATED',
        tenantId,
        idempotencyKey: `EXAM_EVAL:${completed.id}:v${completed.version}`,
        title: `Exam Evaluation Completed (v${completed.version})`,
        summary: `Evaluation batch completed using Answer Key v${completed.answerKeyVersion}: ${evaluatedCount} evaluated, ${totalPendingSubjective} pending manual grading.`,
        actorUserId: actor.sub,
        actorEmail: actor.email,
        actorName: actor.name,
        audiences: ['SCHOOL_ADMIN'],
        details: [
          { label: 'Evaluation Status', value: completed.status },
          { label: 'Answer Key Version', value: `v${completed.answerKeyVersion}` },
          { label: 'Students Evaluated', value: String(evaluatedCount) },
          { label: 'Pending Subjective Review', value: String(totalPendingSubjective) },
        ],
        ctaLabel: 'Review Evaluation Results',
        ctaPath: '/examination/evaluation',
      });

      return { success: true, evaluation: completed, analytics };
    } catch (err: any) {
      await this.prisma.examEvaluation
        .update({
          where: { id: activeLockOrDuplicate.id },
          data: {
            status: 'FAILED',
            isLockedForProcessing: false,
            errorSummary: err?.message || 'Evaluation failed',
            completedAt: new Date(),
          },
        })
        .catch(() => undefined);
      throw err;
    }
  }

  /**
   * Teacher/admin subjective grading interface. Validates marks against question maxMarks,
   * recalculates StudentExamResult totals and analytics, and writes immutable audit logs.
   */
  async gradeSubjectiveQuestions(
    tenantId: string,
    evaluationId: string,
    actor: JwtPayload,
    body: {
      grades?: Array<{
        questionEvaluationId: string;
        marksAwarded: number;
        feedback?: string;
      }>;
    }
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);

    const evaluation = await this.prisma.examEvaluation.findFirst({
      where: { id: evaluationId, tenantId },
      include: {
        exam: {
          include: {
            sections: { orderBy: { orderIndex: 'asc' } },
          },
        },
      },
    });
    if (!evaluation) {
      throw new NotFoundException(`Evaluation "${evaluationId}" not found for this school.`);
    }

    await this.assertTeacherScope(tenantId, evaluation.exam, actor);

    if (evaluation.status === 'PUBLISHED') {
      throw new ConflictException(
        'Cannot grade directly on a PUBLISHED evaluation. Start a Result Revision workflow instead.'
      );
    }

    const gradeInputs = Array.isArray(body?.grades) ? body.grades : [];
    if (gradeInputs.length === 0) {
      throw new BadRequestException('At least one subjective grade entry is required.');
    }

    const ids = gradeInputs.map((g) => g.questionEvaluationId);
    const existingRows = await this.prisma.questionEvaluation.findMany({
      where: {
        id: { in: ids },
        tenantId,
        examEvaluationId: evaluationId,
      },
    });

    const rowMap = new Map(existingRows.map((r) => [r.id, r]));
    const touchedResultIds = new Set<string>();

    await this.prisma.$transaction(async (tx) => {
      for (const g of gradeInputs) {
        const qe = rowMap.get(g.questionEvaluationId);
        if (!qe) {
          throw new NotFoundException(
            `QuestionEvaluation "${g.questionEvaluationId}" not found in this evaluation.`
          );
        }

        const awarded = Number(g.marksAwarded);
        const maxAllowed = Number(qe.maxMarks);
        if (!Number.isFinite(awarded) || awarded < 0 || awarded > maxAllowed) {
          throw new BadRequestException(
            `Awarded marks (${g.marksAwarded}) for Q#${qe.baseQuestionNumber} must be between 0 and ${maxAllowed}.`
          );
        }

        const awardedUnits = toUnits(awarded);
        const maxUnits = toUnits(maxAllowed);
        const nextOutcome: QuestionEvaluationOutcome =
          awardedUnits === 0
            ? 'INCORRECT'
            : awardedUnits === maxUnits
            ? 'CORRECT'
            : 'PARTIAL';

        await tx.questionEvaluation.update({
          where: { id: qe.id },
          data: {
            marksAwarded: fromUnits(awardedUnits),
            outcome: nextOutcome,
            needsManualGrading: false,
            isManuallyGraded: true,
            graderUserId: actor.sub || null,
            graderName: actor.name || actor.email || null,
            gradedAt: new Date(),
            feedback: g.feedback?.trim() || qe.feedback,
          },
        });

        touchedResultIds.add(qe.studentExamResultId);

        await tx.auditLog?.create({
          data: {
            tenantId,
            userId: actor.sub || null,
            action: 'EXAM_SUBJECTIVE_GRADED',
            resource: 'QuestionEvaluation',
            details: {
              examId: evaluation.examId,
              evaluationId,
              questionEvaluationId: qe.id,
              studentExamResultId: qe.studentExamResultId,
              previousMarks: Number(qe.marksAwarded),
              marksAwarded: fromUnits(awardedUnits),
              maxMarks: maxAllowed,
              graderName: actor.name || null,
            },
          },
        });
      }

      // Recalculate each affected StudentExamResult using decimal-safe arithmetic
      const gradeScale = Array.isArray(evaluation.exam.gradeScale)
        ? (evaluation.exam.gradeScale as unknown as GradeBand[])
        : null;
      const examMaxUnits = toUnits(evaluation.exam.maxMarks);
      const passingUnits = toUnits(evaluation.exam.passingMarks);

      for (const resultId of touchedResultIds) {
        const allQ = await tx.questionEvaluation.findMany({
          where: { studentExamResultId: resultId },
          include: { examQuestion: { select: { sectionId: true } } },
        });

        let obtUnits = 0;
        let totUnits = 0;
        let correctCount = 0;
        let incorrectCount = 0;
        let unansweredCount = 0;
        let partialCount = 0;
        let bonusCount = 0;
        let excludedCount = 0;
        let pendingSubjCount = 0;

        const secMap = new Map<string, SectionScoreSummary>();
        for (const sec of evaluation.exam.sections) {
          secMap.set(sec.id, {
            sectionId: sec.id,
            code: sec.code,
            title: sec.title,
            maxMarks: 0,
            obtainedMarks: 0,
            correctCount: 0,
            incorrectCount: 0,
            unansweredCount: 0,
            partialCount: 0,
            bonusCount: 0,
            excludedOptionalCount: 0,
            pendingSubjectiveCount: 0,
          });
        }

        for (const q of allQ) {
          const secId = q.examQuestion.sectionId;
          const secSummary = secMap.get(secId);

          if (q.outcome === 'EXCLUDED_OPTIONAL') {
            excludedCount += 1;
            if (secSummary) secSummary.excludedOptionalCount += 1;
            continue;
          }

          const mUnits = toUnits(q.maxMarks);
          const aUnits = toUnits(q.marksAwarded);
          totUnits += mUnits;
          obtUnits += aUnits;
          if (secSummary) {
            secSummary.maxMarks = fromUnits(toUnits(secSummary.maxMarks) + mUnits);
            secSummary.obtainedMarks = fromUnits(toUnits(secSummary.obtainedMarks) + aUnits);
          }

          switch (q.outcome) {
            case 'CORRECT':
              correctCount += 1;
              if (secSummary) secSummary.correctCount += 1;
              break;
            case 'INCORRECT':
              incorrectCount += 1;
              if (secSummary) secSummary.incorrectCount += 1;
              break;
            case 'UNANSWERED':
              unansweredCount += 1;
              if (secSummary) secSummary.unansweredCount += 1;
              break;
            case 'PARTIAL':
              partialCount += 1;
              if (secSummary) secSummary.partialCount += 1;
              break;
            case 'BONUS':
              bonusCount += 1;
              if (secSummary) secSummary.bonusCount += 1;
              break;
            case 'PENDING_SUBJECTIVE':
              pendingSubjCount += 1;
              if (secSummary) secSummary.pendingSubjectiveCount += 1;
              break;
          }
        }

        const denom = examMaxUnits > 0 ? examMaxUnits : Math.max(100, totUnits);
        const pct = Number(((obtUnits * 100) / denom).toFixed(2));
        const isPassed = pendingSubjCount === 0 && obtUnits >= passingUnits;
        const grade = resolveGrade(pct, gradeScale, pendingSubjCount > 0);

        await tx.studentExamResult.update({
          where: { id: resultId },
          data: {
            totalMarks: fromUnits(totUnits),
            obtainedMarks: fromUnits(obtUnits),
            percentage: pct,
            grade,
            isPassed,
            correctCount,
            incorrectCount,
            unansweredCount,
            partialCount,
            bonusCount,
            excludedOptionalCount: excludedCount,
            pendingSubjectiveCount: pendingSubjCount,
            sectionScores: Array.from(secMap.values()).filter(
              (s) => s.maxMarks > 0 || s.excludedOptionalCount > 0
            ) as unknown as Prisma.InputJsonValue,
            status: pendingSubjCount > 0 ? 'RESULT_REVIEW' : 'EVALUATED',
          },
        });
      }
    });

    // Recompute parent ExamEvaluation summary & analytics
    const refreshedResults = await this.prisma.studentExamResult.findMany({
      where: { examEvaluationId: evaluationId },
    });
    const refreshedQuestions = await this.prisma.questionEvaluation.findMany({
      where: { examEvaluationId: evaluationId },
    });

    const pendingSubjTotal = refreshedResults.reduce(
      (acc, r) => acc + Number(r.pendingSubjectiveCount || 0),
      0
    );
    const analytics = computeExamAnalytics(
      refreshedResults.map((r) => ({
        obtainedMarks: Number(r.obtainedMarks),
        maxMarks: Number(r.maxMarks),
        percentage: Number(r.percentage),
        isPassed: r.isPassed,
        pendingSubjectiveCount: r.pendingSubjectiveCount,
        sectionScores: (r.sectionScores as unknown as SectionScoreSummary[]) || [],
      })),
      refreshedQuestions.map((q) => ({
        examQuestionId: q.examQuestionId,
        baseQuestionNumber: q.baseQuestionNumber,
        questionType: q.questionType,
        outcome: q.outcome,
      }))
    );

    const updatedEval = await this.prisma.examEvaluation.update({
      where: { id: evaluationId },
      data: {
        pendingSubjectiveCount: pendingSubjTotal,
        status: pendingSubjTotal > 0 ? 'RESULT_REVIEW' : 'EVALUATED',
        sectionSummary: analytics.sectionSummary as unknown as Prisma.InputJsonValue,
        analyticsSnapshot: analytics as unknown as Prisma.InputJsonValue,
      },
    });

    return {
      success: true,
      evaluation: updatedEval,
      analytics,
      touchedStudentResults: Array.from(touchedResultIds),
    };
  }

  /**
   * Principal / Vice Principal formal approval step prior to result publication.
   */
  async approveEvaluation(
    tenantId: string,
    evaluationId: string,
    actor: JwtPayload
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    this.assertApprovalPermission(actor);

    const evaluation = await this.prisma.examEvaluation.findFirst({
      where: { id: evaluationId, tenantId },
    });
    if (!evaluation) {
      throw new NotFoundException(`Evaluation "${evaluationId}" not found for this school.`);
    }
    if (evaluation.status === 'PUBLISHED') {
      throw new ConflictException('Evaluation is already published.');
    }
    if (evaluation.pendingSubjectiveCount > 0) {
      throw new ConflictException(
        `Cannot approve results while ${evaluation.pendingSubjectiveCount} subjective answer(s) remain ungraded.`
      );
    }
    if (evaluation.evaluatedCount === 0) {
      throw new ConflictException('Cannot approve an empty evaluation.');
    }

    const now = new Date();
    const approved = await this.prisma.$transaction(async (tx) => {
      await tx.studentExamResult.updateMany({
        where: { examEvaluationId: evaluationId, tenantId },
        data: {
          isApproved: true,
          approvedByUserId: actor.sub || null,
          approvedAt: now,
          status: 'APPROVED',
        },
      });

      const updated = await tx.examEvaluation.update({
        where: { id: evaluationId },
        data: {
          status: 'APPROVED',
          approvedByUserId: actor.sub || null,
          approvedByName: actor.name || actor.email || null,
          approvedAt: now,
        },
      });

      await tx.auditLog?.create({
        data: {
          tenantId,
          userId: actor.sub || null,
          action: 'EXAM_EVALUATION_APPROVED',
          resource: 'ExamEvaluation',
          details: {
            examId: evaluation.examId,
            evaluationId,
            version: evaluation.version,
          },
        },
      });

      return updated;
    });

    void this.notifications?.emit({
      eventKey: 'EXAM_RESULTS_APPROVED',
      tenantId,
      idempotencyKey: `EXAM_APPROVED:${approved.id}`,
      title: `Exam Results Approved (v${approved.version})`,
      summary: `Evaluation v${approved.version} for exam ${evaluation.examId} has been formally approved for official publication.`,
      actorUserId: actor.sub,
      actorEmail: actor.email,
      actorName: actor.name,
      audiences: ['PLATFORM_ADMIN', 'SCHOOL_ADMIN'],
      details: [
        { label: 'Exam ID', value: evaluation.examId },
        { label: 'Evaluation Version', value: `v${approved.version}` },
        { label: 'Approved By', value: actor.name || actor.email || 'Authorized Admin' },
      ],
      ctaLabel: 'Publish Official Results',
      ctaPath: '/examination/results',
    });

    return { success: true, evaluation: approved };
  }

  /**
   * Publishes approved results without overwriting previous ResultPublication snapshots.
   */
  async publishEvaluation(
    tenantId: string,
    evaluationId: string,
    actor: JwtPayload,
    body?: { notes?: string }
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    this.assertApprovalPermission(actor);

    const evaluation = await this.prisma.examEvaluation.findFirst({
      where: { id: evaluationId, tenantId },
      include: {
        studentResults: true,
      },
    });
    if (!evaluation) {
      throw new NotFoundException(`Evaluation "${evaluationId}" not found for this school.`);
    }
    if (evaluation.status === 'PUBLISHED') {
      throw new ConflictException(`Evaluation v${evaluation.version} is already published.`);
    }
    if (evaluation.status !== 'APPROVED') {
      throw new ConflictException(
        'Results must be explicitly approved by Principal or Vice Principal before publication.'
      );
    }
    if (evaluation.pendingSubjectiveCount > 0) {
      throw new ConflictException(
        'Cannot publish results while subjective grading is still pending.'
      );
    }

    const questionEvals = await this.prisma.questionEvaluation.findMany({
      where: { examEvaluationId: evaluationId },
    });
    const analytics = computeExamAnalytics(
      evaluation.studentResults.map((r) => ({
        obtainedMarks: Number(r.obtainedMarks),
        maxMarks: Number(r.maxMarks),
        percentage: Number(r.percentage),
        isPassed: r.isPassed,
        pendingSubjectiveCount: r.pendingSubjectiveCount,
        sectionScores: (r.sectionScores as unknown as SectionScoreSummary[]) || [],
      })),
      questionEvals.map((q) => ({
        examQuestionId: q.examQuestionId,
        baseQuestionNumber: q.baseQuestionNumber,
        questionType: q.questionType,
        outcome: q.outcome,
      }))
    );

    const now = new Date();
    const result = await this.prisma.$transaction(async (tx) => {
      const priorPub = await tx.resultPublication.findFirst({
        where: { tenantId, examId: evaluation.examId, isActive: true },
        orderBy: { version: 'desc' },
      });

      if (priorPub) {
        // Deactivate 'isActive' flag ONLY — preserve the immutable historical ResultPublication & versioned results intact
        await tx.resultPublication.updateMany({
          where: { tenantId, examId: evaluation.examId, isActive: true },
          data: { isActive: false },
        });
        await tx.studentExamResult.updateMany({
          where: { tenantId, examId: evaluation.examId, isLatestPublished: true },
          data: { isLatestPublished: false },
        });
      }

      const pubAgg = await tx.resultPublication.aggregate({
        where: { examId: evaluation.examId },
        _max: { version: true },
      });
      const nextPubVersion = (pubAgg._max?.version ?? 0) + 1;

      const publication = await tx.resultPublication.create({
        data: {
          tenantId,
          examId: evaluation.examId,
          examEvaluationId: evaluation.id,
          version: nextPubVersion,
          publishedByUserId: actor.sub || 'system',
          publishedByName: actor.name || actor.email || null,
          approvedByUserId: evaluation.approvedByUserId,
          approvedByName: evaluation.approvedByName,
          publishedAt: now,
          approvedAt: evaluation.approvedAt,
          notes: body?.notes?.trim() || null,
          studentCount: analytics.totalStudents,
          passedCount: analytics.passedCount,
          averageMarks: analytics.averageMarks,
          highestMarks: analytics.highestMarks,
          lowestMarks: analytics.lowestMarks,
          summarySnapshot: analytics as unknown as Prisma.InputJsonValue,
          isActive: true,
        },
      });

      await tx.studentExamResult.updateMany({
        where: { examEvaluationId: evaluation.id, tenantId },
        data: {
          isPublished: true,
          isLatestPublished: true,
          publishedAt: now,
          status: 'PUBLISHED',
        },
      });

      const updatedEval = await tx.examEvaluation.update({
        where: { id: evaluation.id },
        data: {
          status: 'PUBLISHED',
          publishedAt: now,
          analyticsSnapshot: analytics as unknown as Prisma.InputJsonValue,
        },
      });

      const studentExamIds = evaluation.studentResults.map((r) => r.studentExamId);
      if (studentExamIds.length > 0) {
        await tx.studentExam.updateMany({
          where: { id: { in: studentExamIds } },
          data: { status: 'PUBLISHED' },
        });
      }

      await tx.exam.update({
        where: { id: evaluation.examId },
        data: { status: 'COMPLETED' },
      });

      await tx.auditLog?.create({
        data: {
          tenantId,
          userId: actor.sub || null,
          action: 'EXAM_RESULTS_PUBLISHED',
          resource: 'ResultPublication',
          details: {
            examId: evaluation.examId,
            evaluationId: evaluation.id,
            publicationId: publication.id,
            publicationVersion: publication.version,
            studentCount: analytics.totalStudents,
          },
        },
      });

      return { publication, evaluation: updatedEval };
    });

    void this.notifications?.emit({
      eventKey: 'EXAM_RESULTS_PUBLISHED',
      tenantId,
      idempotencyKey: `EXAM_PUBLISHED:${result.publication.id}`,
      title: `Official Exam Results Published (Publication v${result.publication.version})`,
      summary: `Results have been published for ${result.publication.studentCount} student(s) (${result.publication.passedCount} passed; average score ${String(result.publication.averageMarks)}).`,
      actorUserId: actor.sub,
      actorEmail: actor.email,
      actorName: actor.name,
      audiences: ['PLATFORM_ADMIN', 'SCHOOL_ADMIN'],
      details: [
        { label: 'Exam ID', value: evaluation.examId },
        { label: 'Publication Version', value: `v${result.publication.version}` },
        { label: 'Students Published', value: String(result.publication.studentCount) },
        { label: 'Passed Count', value: String(result.publication.passedCount) },
        { label: 'Average Marks', value: String(result.publication.averageMarks) },
      ],
      ctaLabel: 'View Published Analytics & PDFs',
      ctaPath: '/examination/results',
    });

    return { success: true, ...result };
  }

  /**
   * Post-publication Result Revision workflow: never overwrites published results in place;
   * creates a new ExamEvaluation version and records an audited ResultRevision entry.
   */
  async createResultRevision(
    tenantId: string,
    examId: string,
    actor: JwtPayload,
    body: {
      reason?: string;
      studentExamId?: string;
      reRunEvaluation?: boolean;
      directResponses?: Record<string, Record<string, string>>;
    }
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    this.assertApprovalPermission(actor);

    const reason = (body?.reason || '').trim();
    if (!reason) {
      throw new BadRequestException(
        'A formal revision reason is mandatory when revising published results.'
      );
    }

    const latestPub = await this.prisma.resultPublication.findFirst({
      where: { tenantId, examId, isActive: true },
      orderBy: { version: 'desc' },
    });
    if (!latestPub) {
      throw new ConflictException(
        'No published results exist yet for this exam; run normal evaluation instead.'
      );
    }

    // Run fresh evaluation (vN+1) without modifying previous published version
    const evalRes = await this.runEvaluation(tenantId, examId, actor, {
      reEvaluate: true,
      directResponses: body?.directResponses,
      notes: reason,
    });

    const revision = await this.prisma.$transaction(async (tx) => {
      const rev = await tx.resultRevision.create({
        data: {
          tenantId,
          examId,
          previousPublicationId: latestPub.id,
          previousEvaluationId: latestPub.examEvaluationId,
          newEvaluationId: evalRes.evaluation.id,
          previousVersion: latestPub.version,
          newVersion: evalRes.evaluation.version,
          studentExamId: body?.studentExamId || null,
          reason,
          requestedByUserId: actor.sub || 'system',
          requestedByName: actor.name || actor.email || null,
          approvedByUserId: actor.sub || null,
          approvedByName: actor.name || actor.email || null,
          changedDetails: {
            previousAnswerKeyVersion: latestPub.examEvaluationId,
            newEvaluationVersion: evalRes.evaluation.version,
            evaluatedCount: evalRes.evaluation.evaluatedCount,
          } as unknown as Prisma.InputJsonValue,
        },
      });

      await tx.auditLog?.create({
        data: {
          tenantId,
          userId: actor.sub || null,
          action: 'EXAM_RESULT_REVISION_CREATED',
          resource: 'ResultRevision',
          details: {
            examId,
            revisionId: rev.id,
            previousPublicationVersion: latestPub.version,
            newEvaluationVersion: evalRes.evaluation.version,
            reason,
          },
        },
      });

      return rev;
    });

    void this.notifications?.emit({
      eventKey: 'EXAM_RESULT_REVISION_CREATED',
      tenantId,
      idempotencyKey: `EXAM_REVISION:${revision.id}`,
      title: `Mandatory Alert: Published Result Revision Created`,
      summary: `An authorized revision (v${revision.previousVersion} -> evaluation v${revision.newVersion}) was recorded for exam ${examId}. Reason: ${reason}`,
      actorUserId: actor.sub,
      actorEmail: actor.email,
      actorName: actor.name,
      audiences: ['PLATFORM_ADMIN', 'SCHOOL_ADMIN'],
      details: [
        { label: 'Exam ID', value: examId },
        { label: 'Previous Publication', value: `v${revision.previousVersion}` },
        { label: 'New Evaluation Draft', value: `v${revision.newVersion}` },
        { label: 'Revision Reason', value: reason },
      ],
      ctaLabel: 'Inspect Result Revision',
      ctaPath: '/examination/results',
    });

    return {
      success: true,
      revision,
      evaluation: evalRes.evaluation,
      analytics: evalRes.analytics,
    };
  }

  async getStudentResultBreakdown(
    tenantId: string,
    resultId: string,
    actor: JwtPayload
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const result = await this.prisma.studentExamResult.findFirst({
      where: { id: resultId, tenantId },
      include: {
        exam: {
          select: { id: true, title: true, classId: true, subjectId: true },
        },
        student: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            admissionNo: true,
            rollNo: true,
            recordType: true,
            expoCampaign: true,
            externalSchoolName: true,
            section: { select: { name: true } },
          },
        },
        paperSet: { select: { id: true, setCode: true, title: true } },
        questionEvaluations: {
          orderBy: { printedQuestionNumber: 'asc' },
          include: {
            examQuestion: {
              select: {
                id: true,
                snapshotPrompt: true,
                markingRubric: true,
                question: { select: { prompt: true, questionType: true, markingRubric: true } },
              },
            },
          },
        },
      },
    });
    if (!result) {
      throw new NotFoundException(`StudentExamResult "${resultId}" not found for this school.`);
    }
    await this.assertTeacherScope(tenantId, result.exam, actor);
    return { success: true, result };
  }

  async getExamAnalytics(tenantId: string, examId: string, actor: JwtPayload, evaluationId?: string) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const exam = await this.prisma.exam.findFirst({
      where: { id: examId, tenantId },
      include: {
        subject: { select: { id: true, name: true, code: true } },
        class: { select: { id: true, name: true } },
      },
    });
    if (!exam) throw new NotFoundException(`Exam "${examId}" not found for this school.`);
    await this.assertTeacherScope(tenantId, exam, actor);

    const targetEval = evaluationId
      ? await this.prisma.examEvaluation.findFirst({ where: { id: evaluationId, examId, tenantId } })
      : await this.prisma.examEvaluation.findFirst({
          where: { examId, tenantId },
          orderBy: { version: 'desc' },
        });

    if (!targetEval) {
      return {
        success: true,
        exam,
        evaluation: null,
        analytics: computeExamAnalytics([], []),
      };
    }

    const [results, questionEvals] = await Promise.all([
      this.prisma.studentExamResult.findMany({ where: { examEvaluationId: targetEval.id } }),
      this.prisma.questionEvaluation.findMany({ where: { examEvaluationId: targetEval.id } }),
    ]);

    const analytics = computeExamAnalytics(
      results.map((r) => ({
        obtainedMarks: Number(r.obtainedMarks),
        maxMarks: Number(r.maxMarks),
        percentage: Number(r.percentage),
        isPassed: r.isPassed,
        pendingSubjectiveCount: r.pendingSubjectiveCount,
        sectionScores: (r.sectionScores as unknown as SectionScoreSummary[]) || [],
      })),
      questionEvals.map((q) => ({
        examQuestionId: q.examQuestionId,
        baseQuestionNumber: q.baseQuestionNumber,
        questionType: q.questionType,
        outcome: q.outcome,
      }))
    );

    return {
      success: true,
      exam,
      evaluation: targetEval,
      analytics,
    };
  }

  /**
   * Student & Parent strictly isolated published results endpoint.
   * NEVER selects AnswerKey, correctAnswerSnapshot, or other students' records.
   */
  async listStudentPublishedResults(
    tenantId: string,
    actor: JwtPayload,
    query?: { page?: string; limit?: string }
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const normalizedRole = String(actor.role || '').toUpperCase();
    const isStudentOrParent = normalizedRole === 'STUDENT' || normalizedRole === 'PARENT';
    const ownedStudentIds = isStudentOrParent
      ? await this.resolveOwnedStudentIds(tenantId, actor)
      : [];

    if (isStudentOrParent && ownedStudentIds.length === 0) {
      return {
        success: true,
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 1,
        results: [],
      };
    }

    const { page, limit, skip } = sanitizePagination(query?.page, query?.limit);
    const where: any = {
      tenantId,
      isPublished: true,
      isLatestPublished: true,
    };
    if (isStudentOrParent) {
      where.studentId = { in: ownedStudentIds };
    }

    const [total, rows] = await Promise.all([
      this.prisma.studentExamResult.count({ where }),
      this.prisma.studentExamResult.findMany({
        where,
        orderBy: [{ percentage: 'desc' }, { obtainedMarks: 'desc' }, { publishedAt: 'desc' }],
        skip,
        take: limit,
        select: {
          id: true,
          examId: true,
          studentId: true,
          paperSetCode: true,
          evaluationVersion: true,
          totalMarks: true,
          maxMarks: true,
          obtainedMarks: true,
          percentage: true,
          grade: true,
          isPassed: true,
          passingMarks: true,
          correctCount: true,
          incorrectCount: true,
          unansweredCount: true,
          partialCount: true,
          bonusCount: true,
          sectionScores: true,
          publishedAt: true,
          student: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              admissionNo: true,
              rollNo: true,
              section: { select: { name: true } },
            },
          },
          exam: {
            select: {
              id: true,
              title: true,
              examType: true,
              examDate: true,
              subject: { select: { name: true, code: true } },
              class: { select: { name: true } },
              academicSession: { select: { name: true } },
            },
          },
        },
      }),
    ]);

    const safeResults = (rows || []).map((r: any) => ({
      id: r.id,
      examId: r.examId,
      studentId: r.studentId,
      paperSetCode: r.paperSetCode,
      evaluationVersion: r.evaluationVersion,
      totalMarks: r.totalMarks,
      maxMarks: r.maxMarks,
      obtainedMarks: r.obtainedMarks,
      percentage: r.percentage,
      grade: r.grade,
      isPassed: r.isPassed,
      passingMarks: r.passingMarks,
      correctCount: r.correctCount,
      incorrectCount: r.incorrectCount,
      unansweredCount: r.unansweredCount,
      partialCount: r.partialCount,
      bonusCount: r.bonusCount,
      sectionScores: r.sectionScores,
      publishedAt: r.publishedAt,
      student: r.student,
      exam: r.exam,
    }));

    return {
      success: true,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      results: safeResults,
    };
  }

  async getStudentPublishedResultDetail(
    tenantId: string,
    resultId: string,
    actor: JwtPayload
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const ownedStudentIds = await this.resolveOwnedStudentIds(tenantId, actor);

    const result = await this.prisma.studentExamResult.findFirst({
      where: {
        id: resultId,
        tenantId,
        studentId: { in: ownedStudentIds.length > 0 ? ownedStudentIds : ['__NONE__'] },
        isPublished: true,
        isLatestPublished: true,
      },
      select: {
        id: true,
        examId: true,
        studentId: true,
        paperSetCode: true,
        evaluationVersion: true,
        totalMarks: true,
        maxMarks: true,
        obtainedMarks: true,
        percentage: true,
        grade: true,
        isPassed: true,
        passingMarks: true,
        correctCount: true,
        incorrectCount: true,
        unansweredCount: true,
        partialCount: true,
        bonusCount: true,
        sectionScores: true,
        publishedAt: true,
        student: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            admissionNo: true,
            rollNo: true,
            recordType: true,
            expoCampaign: true,
            externalSchoolName: true,
            section: { select: { name: true } },
          },
        },
        exam: {
          select: {
            id: true,
            title: true,
            examType: true,
            examDate: true,
            subject: { select: { name: true, code: true } },
            class: { select: { name: true } },
            academicSession: { select: { name: true } },
          },
        },
        // Student-safe breakdown: NEVER includes correctAnswerSnapshot or Question.explanation
        questionEvaluations: {
          orderBy: { printedQuestionNumber: 'asc' },
          select: {
            id: true,
            printedQuestionNumber: true,
            questionType: true,
            studentResponseRaw: true,
            outcome: true,
            maxMarks: true,
            marksAwarded: true,
            feedback: true,
          },
        },
      },
    });

    if (!result) {
      throw new NotFoundException('Published examination result not found.');
    }

    const rAny = result as any;
    const safeResult = {
      id: rAny.id,
      examId: rAny.examId,
      studentId: rAny.studentId,
      paperSetCode: rAny.paperSetCode,
      evaluationVersion: rAny.evaluationVersion,
      totalMarks: rAny.totalMarks,
      maxMarks: rAny.maxMarks,
      obtainedMarks: rAny.obtainedMarks,
      percentage: rAny.percentage,
      grade: rAny.grade,
      isPassed: rAny.isPassed,
      passingMarks: rAny.passingMarks,
      correctCount: rAny.correctCount,
      incorrectCount: rAny.incorrectCount,
      unansweredCount: rAny.unansweredCount,
      partialCount: rAny.partialCount,
      bonusCount: rAny.bonusCount,
      sectionScores: rAny.sectionScores,
      publishedAt: rAny.publishedAt,
      student: rAny.student,
      exam: rAny.exam,
      questionEvaluations: Array.isArray(rAny.questionEvaluations)
        ? rAny.questionEvaluations.map((q: any) => ({
            id: q.id,
            printedQuestionNumber: q.printedQuestionNumber,
            questionType: q.questionType,
            studentResponseRaw: q.studentResponseRaw,
            outcome: q.outcome,
            maxMarks: q.maxMarks,
            marksAwarded: q.marksAwarded,
            feedback: q.feedback ?? null,
          }))
        : [],
    };

    return { success: true, result: safeResult };
  }

  // =========================================================================
  // PDF REPORTS (Student Marksheet, Class Result Sheet, Subject & Summary)
  // =========================================================================

  async renderStudentMarksheetPdf(
    tenantId: string,
    resultId: string,
    actor: JwtPayload
  ): Promise<{ filename: string; buffer: Buffer }> {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const isStudentOrParent = actor.role === 'STUDENT' || actor.role === 'PARENT';
    const ownedIds = isStudentOrParent
      ? await this.resolveOwnedStudentIds(tenantId, actor)
      : [];

    const row = await this.prisma.studentExamResult.findFirst({
      where: {
        id: resultId,
        tenantId,
        ...(isStudentOrParent
          ? {
              studentId: { in: ownedIds.length > 0 ? ownedIds : ['__NONE__'] },
              isPublished: true,
            }
          : {}),
      },
      include: {
        tenant: {
          select: {
            name: true,
            schoolCode: true,
            campusAddress: true,
            city: true,
            state: true,
            logoUrl: true,
            olympiadLogoUrl: true,
            coordinatorSignatureUrl: true,
            coordinatorName: true,
            coordinatorDesignation: true,
          },
        },
        student: {
          select: {
            firstName: true,
            lastName: true,
            admissionNo: true,
            rollNo: true,
            section: { select: { name: true, class: { select: { name: true } } } },
          },
        },
        exam: {
          select: {
            classId: true,
            subjectId: true,
            title: true,
            subject: { select: { name: true } },
            class: { select: { name: true } },
            academicSession: { select: { name: true } },
          },
        },
      },
    });

    if (!row) {
      throw new NotFoundException('Student result marksheet not found.');
    }
    if (!isStudentOrParent) {
      await this.assertTeacherScope(tenantId, row.exam, actor);
    }

    const addressParts = [
      row.tenant?.campusAddress,
      row.tenant?.city,
      row.tenant?.state,
    ].filter((p): p is string => Boolean(p && p.trim()));

    const formatDate = (d: Date) =>
      d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

    const buffer = await compileResultCardPdfBuffer({
      school: {
        name: row.tenant?.name || 'School',
        schoolCode: row.tenant?.schoolCode || '',
        address: addressParts.join(', '),
        logoUrl: row.tenant?.logoUrl || null,
      },
      branding: {
        olympiadLogoUrl: row.tenant?.olympiadLogoUrl || null,
        coordinatorSignatureUrl: row.tenant?.coordinatorSignatureUrl || null,
        coordinatorName: row.tenant?.coordinatorName || 'Exam Co-ordinator',
        coordinatorDesignation:
          row.tenant?.coordinatorDesignation || row.tenant?.name || 'School Administration',
      },
      exam: {
        title: row.exam.title,
        year: String(new Date().getFullYear()),
        examDate: formatDate(row.publishedAt || new Date()),
        resultDate: formatDate(new Date()),
      },
      student: {
        name: `${row.student.firstName} ${row.student.lastName || ''}`.trim(),
        admissionNo: row.student.admissionNo,
        className: row.student.section?.class?.name || row.exam.class?.name || '-',
        sectionName: row.student.section?.name || '-',
        paperSetCode: row.paperSetCode || 'MASTER',
        rank: '-',
      },
      summary: {
        obtainedMarks: Number(row.obtainedMarks),
        maxMarks: Number(row.maxMarks),
        percentage: Number(row.percentage),
        correctCount: row.correctCount,
        incorrectCount: row.incorrectCount,
        unansweredCount: row.unansweredCount,
      },
      questions: [],
    });

    return {
      filename: `Marksheet-${row.student.admissionNo}-v${row.evaluationVersion}.pdf`,
      buffer,
    };
  }

  async renderCohortReportPdf(
    tenantId: string,
    examId: string,
    reportKind: 'CLASS_RESULT_SHEET' | 'SUBJECT_REPORT' | 'EXAM_SUMMARY',
    actor: JwtPayload,
    evaluationId?: string
  ): Promise<{ filename: string; buffer: Buffer }> {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const exam = await this.prisma.exam.findFirst({
      where: { id: examId, tenantId },
      include: {
        tenant: { select: { name: true } },
        subject: { select: { id: true, name: true, code: true } },
        class: { select: { id: true, name: true } },
      },
    });
    if (!exam) throw new NotFoundException(`Exam "${examId}" not found for this school.`);
    await this.assertTeacherScope(tenantId, exam, actor);

    const evaluation = evaluationId
      ? await this.prisma.examEvaluation.findFirst({ where: { id: evaluationId, examId, tenantId } })
      : await this.prisma.examEvaluation.findFirst({
          where: { examId, tenantId },
          orderBy: { version: 'desc' },
        });

    if (!evaluation) {
      throw new NotFoundException('No evaluation run found yet for this exam.');
    }

    const [results, questionEvals] = await Promise.all([
      this.prisma.studentExamResult.findMany({
        where: { examEvaluationId: evaluation.id },
        orderBy: [{ obtainedMarks: 'desc' }],
        include: {
          student: { select: { firstName: true, lastName: true, admissionNo: true, rollNo: true } },
        },
      }),
      this.prisma.questionEvaluation.findMany({
        where: { examEvaluationId: evaluation.id },
      }),
    ]);

    const analytics = computeExamAnalytics(
      results.map((r) => ({
        obtainedMarks: Number(r.obtainedMarks),
        maxMarks: Number(r.maxMarks),
        percentage: Number(r.percentage),
        isPassed: r.isPassed,
        pendingSubjectiveCount: r.pendingSubjectiveCount,
        sectionScores: (r.sectionScores as unknown as SectionScoreSummary[]) || [],
      })),
      questionEvals.map((q) => ({
        examQuestionId: q.examQuestionId,
        baseQuestionNumber: q.baseQuestionNumber,
        questionType: q.questionType,
        outcome: q.outcome,
      }))
    );

    const input = buildCohortReportPdfInput({
      reportKind,
      schoolName: exam.tenant?.name || 'SchoolIQ Institution',
      examTitle: exam.title,
      subjectName: exam.subject?.name || '-',
      className: exam.class?.name || '-',
      analytics,
      students: results.map((r) => ({
        rollNo: r.student.rollNo || '-',
        admissionNo: r.student.admissionNo,
        name: `${r.student.firstName} ${r.student.lastName}`.trim(),
        paperSetCode: r.paperSetCode || 'MASTER',
        obtainedMarks: Number(r.obtainedMarks),
        maxMarks: Number(r.maxMarks),
        percentage: Number(r.percentage),
        grade: r.grade,
        isPassed: r.isPassed,
      })),
      questions: reportKind === 'EXAM_SUMMARY' ? analytics.questionAnalysis : undefined,
    });

    const buffer = await compileReportPdf(input.html, input.title, input.lines);
    return {
      filename: `${reportKind.toLowerCase()}-${exam.paperCode || exam.id}-v${evaluation.version}.pdf`,
      buffer,
    };
  }
}
