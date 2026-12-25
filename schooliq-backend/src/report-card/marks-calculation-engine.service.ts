import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  MarkEntryStatus,
  Prisma,
  RoundingMode,
  SubjectAssessmentKind,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';

export interface GradeSlabLite {
  grade: string;
  minPercent: number;
  maxPercent: number;
  gradePoint: number;
  remark?: string | null;
  isPass: boolean;
}

export interface MarkEntryInput {
  examCycleId: string;
  studentId: string;
  classId: string;
  sectionId?: string | null;
  subjectId: string;
  assessmentKind?: SubjectAssessmentKind;
  maxMarks: number;
  passingMarks: number;
  theoryObtained?: number | null;
  practicalObtained?: number | null;
  internalObtained?: number | null;
  projectObtained?: number | null;
  obtainedMarks?: number | null;
  gradeOverride?: string | null;
  markStatus?: MarkEntryStatus;
  teacherRemark?: string | null;
  isAutoSave?: boolean;
}

export function roundMark(value: number, mode: RoundingMode = 'ROUND_HALF_UP'): number {
  if (!Number.isFinite(value)) return 0;
  switch (mode) {
    case 'CEIL':
      return Math.ceil(value);
    case 'FLOOR':
      return Math.floor(value);
    case 'NONE':
      return Math.round(value * 100) / 100;
    case 'ROUND_HALF_UP':
    default:
      return Math.round((value + Number.EPSILON) * 100) / 100;
  }
}

export function resolveGradeFromSlabs(
  percent: number,
  slabs: GradeSlabLite[],
  passingPercent = 33
): { grade: string; gradePoint: number; remark: string | null; isPass: boolean } {
  const safePercent = Math.max(0, Math.min(100, percent));
  const sorted = [...slabs].sort((a, b) => Number(b.minPercent) - Number(a.minPercent));
  for (const slab of sorted) {
    if (safePercent >= Number(slab.minPercent) && safePercent <= Number(slab.maxPercent) + 0.009) {
      return {
        grade: slab.grade,
        gradePoint: Number(slab.gradePoint ?? 0),
        remark: slab.remark ?? null,
        isPass: slab.isPass,
      };
    }
  }
  const passed = safePercent >= passingPercent;
  return {
    grade: passed ? 'D' : 'E',
    gradePoint: passed ? 4 : 0,
    remark: passed ? 'Pass' : 'Needs Improvement',
    isPass: passed,
  };
}

export function computeEffectiveObtainedMarks(input: {
  assessmentKind?: SubjectAssessmentKind;
  obtainedMarks?: number | null;
  theoryObtained?: number | null;
  practicalObtained?: number | null;
  internalObtained?: number | null;
  projectObtained?: number | null;
  markStatus: MarkEntryStatus;
  nonNumericPolicy?: Record<string, string>;
}): { value: number | null; excluded: boolean } {
  if (input.markStatus !== 'PRESENT') {
    const policy = input.nonNumericPolicy?.[input.markStatus] || 'EXCLUDE';
    if (policy === 'ZERO') {
      return { value: 0, excluded: false };
    }
    return { value: null, excluded: true };
  }

  const components = [
    input.theoryObtained,
    input.practicalObtained,
    input.internalObtained,
    input.projectObtained,
  ].filter((v): v is number => typeof v === 'number' && Number.isFinite(v));

  if (components.length > 0 && input.obtainedMarks == null) {
    return {
      value: components.reduce((sum, v) => sum + v, 0),
      excluded: false,
    };
  }

  return {
    value: typeof input.obtainedMarks === 'number' ? input.obtainedMarks : 0,
    excluded: false,
  };
}

/**
 * ENGINE 2 — Central Marks & Calculation Engine
 * Single source of truth for student marks, validation, weighted totals,
 * attendance correlation, grading, and real-time report card synchronization.
 */
@Injectable()
export class MarksCalculationEngineService {
  constructor(private readonly prisma: PrismaService) {}

  async listMarkEntries(
    tenantId: string,
    filters: {
      examCycleId?: string;
      classId?: string;
      sectionId?: string;
      subjectId?: string;
      studentId?: string;
      teacherUserId?: string;
    }
  ) {
    return this.prisma.studentMarkEntry.findMany({
      where: {
        tenantId,
        ...(filters.examCycleId ? { examCycleId: filters.examCycleId } : {}),
        ...(filters.classId ? { classId: filters.classId } : {}),
        ...(filters.sectionId ? { sectionId: filters.sectionId } : {}),
        ...(filters.subjectId ? { subjectId: filters.subjectId } : {}),
        ...(filters.studentId ? { studentId: filters.studentId } : {}),
        ...(filters.teacherUserId ? { teacherUserId: filters.teacherUserId } : {}),
      },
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
        subject: { select: { id: true, name: true, code: true } },
        examCycle: { select: { id: true, code: true, name: true, termKey: true, weightPercent: true } },
      },
      orderBy: [{ student: { rollNo: 'asc' } }, { student: { firstName: 'asc' } }],
    });
  }

  async upsertMarkEntry(
    tenantId: string,
    actorUserId: string,
    input: MarkEntryInput
  ) {
    const cycle = await this.prisma.examCycle.findFirst({
      where: { id: input.examCycleId, tenantId },
      include: { pattern: true },
    });
    if (!cycle) {
      throw new NotFoundException('Exam cycle not found.');
    }

    const maxMarks = Number(input.maxMarks);
    const passingMarks = Number(input.passingMarks);
    if (!Number.isFinite(maxMarks) || maxMarks <= 0) {
      throw new BadRequestException('maxMarks must be greater than 0.');
    }
    if (!Number.isFinite(passingMarks) || passingMarks < 0 || passingMarks > maxMarks) {
      throw new BadRequestException('passingMarks must be between 0 and maxMarks.');
    }

    const markStatus: MarkEntryStatus = input.markStatus || 'PRESENT';
    const nonNumericPolicy =
      cycle.pattern?.nonNumericPolicy && typeof cycle.pattern.nonNumericPolicy === 'object'
        ? (cycle.pattern.nonNumericPolicy as Record<string, string>)
        : {};

    const computed = computeEffectiveObtainedMarks({
      assessmentKind: input.assessmentKind,
      obtainedMarks: input.obtainedMarks ?? null,
      theoryObtained: input.theoryObtained ?? null,
      practicalObtained: input.practicalObtained ?? null,
      internalObtained: input.internalObtained ?? null,
      projectObtained: input.projectObtained ?? null,
      markStatus,
      nonNumericPolicy,
    });

    if (computed.value !== null) {
      if (computed.value < 0) {
        throw new BadRequestException('Obtained marks cannot be negative.');
      }
      if (computed.value > maxMarks) {
        throw new BadRequestException(
          `Obtained marks (${computed.value}) cannot exceed maxMarks (${maxMarks}).`
        );
      }
    }

    const existing = await this.prisma.studentMarkEntry.findUnique({
      where: {
        tenantId_examCycleId_studentId_subjectId: {
          tenantId,
          examCycleId: input.examCycleId,
          studentId: input.studentId,
          subjectId: input.subjectId,
        },
      },
    });

    if (existing?.isLocked || existing?.workflowState === 'REJECTED_LOCKED') {
      throw new ForbiddenException(
        'This mark entry is locked. Principal/Admin must unlock it before further edits.'
      );
    }

    const workflowState = input.isAutoSave ? 'AUTO_SAVED' : 'DRAFT';
    const weightPercent = Number(cycle.weightPercent ?? 100);
    const weightedFinal =
      computed.value !== null
        ? roundMark((computed.value * weightPercent) / 100, 'ROUND_HALF_UP')
        : null;

    const saved = await this.prisma.studentMarkEntry.upsert({
      where: {
        tenantId_examCycleId_studentId_subjectId: {
          tenantId,
          examCycleId: input.examCycleId,
          studentId: input.studentId,
          subjectId: input.subjectId,
        },
      },
      create: {
        tenantId,
        academicSessionId: cycle.academicSessionId,
        examCycleId: input.examCycleId,
        studentId: input.studentId,
        classId: input.classId,
        sectionId: input.sectionId || null,
        subjectId: input.subjectId,
        assessmentKind: input.assessmentKind || 'SCHOLASTIC',
        maxMarks,
        passingMarks,
        theoryObtained: input.theoryObtained ?? null,
        practicalObtained: input.practicalObtained ?? null,
        internalObtained: input.internalObtained ?? null,
        projectObtained: input.projectObtained ?? null,
        obtainedMarks: computed.value,
        gradeOverride: input.gradeOverride || null,
        markStatus,
        workflowState,
        teacherUserId: actorUserId,
        teacherRemark: input.teacherRemark || null,
        autoSavedAt: new Date(),
        version: 1,
      },
      update: {
        classId: input.classId,
        sectionId: input.sectionId || null,
        assessmentKind: input.assessmentKind || existing?.assessmentKind || 'SCHOLASTIC',
        maxMarks,
        passingMarks,
        theoryObtained: input.theoryObtained ?? null,
        practicalObtained: input.practicalObtained ?? null,
        internalObtained: input.internalObtained ?? null,
        projectObtained: input.projectObtained ?? null,
        obtainedMarks: computed.value,
        gradeOverride: input.gradeOverride || null,
        markStatus,
        workflowState,
        teacherUserId: actorUserId,
        teacherRemark: input.teacherRemark ?? existing?.teacherRemark ?? null,
        autoSavedAt: new Date(),
        version: { increment: 1 },
      },
    });

    await this.prisma.studentMarkCalculationAudit.create({
      data: {
        tenantId,
        markEntryId: saved.id,
        originalMarks: computed.value,
        finalMarks: weightedFinal,
        appliedWeightage: weightPercent,
        formulaVersion: 'v1.0',
        calculationStatus: computed.excluded ? 'EXCLUDED' : 'COMPUTED',
        detailsJson: {
          markStatus,
          maxMarks,
          passingMarks,
          isAutoSave: Boolean(input.isAutoSave),
        },
      },
    });

    // Real-time synchronization into central StudentReportCard
    const reportCard = await this.recalculateStudentReportCard(
      tenantId,
      cycle.academicSessionId,
      input.studentId,
      cycle.termKey
    );

    return { markEntry: saved, reportCard };
  }

  async bulkUpsertMarkEntries(
    tenantId: string,
    actorUserId: string,
    entries: MarkEntryInput[]
  ) {
    if (!Array.isArray(entries) || entries.length === 0) {
      throw new BadRequestException('entries array cannot be empty.');
    }
    const results = [];
    const errors: Array<{ index: number; studentId: string; error: string }> = [];

    for (let i = 0; i < entries.length; i++) {
      try {
        const res = await this.upsertMarkEntry(tenantId, actorUserId, entries[i]);
        results.push(res.markEntry);
      } catch (err) {
        errors.push({
          index: i,
          studentId: entries[i]?.studentId || '',
          error: err instanceof Error ? err.message : 'Failed to save mark entry.',
        });
      }
    }

    return {
      savedCount: results.length,
      errorCount: errors.length,
      errors,
      entries: results,
    };
  }

  /**
   * Real-time recalculation of a student's central report card row
   * from verified/draft marks + DailyAttendance percentage.
   */
  async recalculateStudentReportCard(
    tenantId: string,
    academicSessionId: string,
    studentId: string,
    termKey = 'ANNUAL'
  ) {
    const normalizedTerm = termKey.toUpperCase();
    const student = await this.prisma.student.findFirst({
      where: { id: studentId, tenantId },
      select: {
        id: true,
        sectionId: true,
        section: { select: { classId: true } },
      },
    });
    if (!student || !student.section?.classId) {
      return null;
    }

    const entries = await this.prisma.studentMarkEntry.findMany({
      where: {
        tenantId,
        academicSessionId,
        studentId,
        ...(normalizedTerm !== 'ANNUAL'
          ? { examCycle: { termKey: normalizedTerm } }
          : {}),
      },
      include: {
        subject: { select: { id: true, name: true, code: true } },
        examCycle: { select: { id: true, code: true, name: true, termKey: true, weightPercent: true } },
      },
    });

    const gradingScheme = await this.prisma.gradingScheme.findFirst({
      where: { tenantId, academicSessionId, status: 'ACTIVE' },
      include: { slabs: { orderBy: { orderIndex: 'asc' } } },
      orderBy: [{ isDefault: 'desc' }, { updatedAt: 'desc' }],
    });

    const roundingMode: RoundingMode = gradingScheme?.roundingMode || 'ROUND_HALF_UP';
    const passingPercent = Number(gradingScheme?.passingPercent ?? 33);
    const slabs: GradeSlabLite[] = (gradingScheme?.slabs || []).map((s) => ({
      grade: s.grade,
      minPercent: Number(s.minPercent),
      maxPercent: Number(s.maxPercent),
      gradePoint: Number(s.gradePoint),
      remark: s.remark,
      isPass: s.isPass,
    }));

    // Aggregate per subject
    const bySubject = new Map<
      string,
      {
        subjectId: string;
        subjectName: string;
        subjectCode: string;
        assessments: Array<Record<string, unknown>>;
        obtainedTotal: number;
        maxTotal: number;
        passingTotal: number;
        isGradeOnly: boolean;
        gradeOverride: string | null;
      }
    >();

    for (const e of entries) {
      const existing = bySubject.get(e.subjectId) || {
        subjectId: e.subjectId,
        subjectName: e.subject.name,
        subjectCode: e.subject.code,
        assessments: [],
        obtainedTotal: 0,
        maxTotal: 0,
        passingTotal: 0,
        isGradeOnly: e.assessmentKind === 'GRADE_ONLY',
        gradeOverride: e.gradeOverride,
      };

      const rawObtained = e.obtainedMarks !== null ? Number(e.obtainedMarks) : null;
      const rawMax = Number(e.maxMarks);
      const rawPass = Number(e.passingMarks);

      existing.assessments.push({
        examCycleId: e.examCycleId,
        examCode: e.examCycle.code,
        examName: e.examCycle.name,
        termKey: e.examCycle.termKey,
        obtainedMarks: rawObtained,
        maxMarks: rawMax,
        passingMarks: rawPass,
        markStatus: e.markStatus,
        workflowState: e.workflowState,
      });

      if (e.assessmentKind !== 'GRADE_ONLY' && e.markStatus === 'PRESENT' && rawObtained !== null) {
        existing.obtainedTotal += rawObtained;
        existing.maxTotal += rawMax;
        existing.passingTotal += rawPass;
      }

      bySubject.set(e.subjectId, existing);
    }

    let grandObtained = 0;
    let grandMax = 0;
    let failedSubjects = 0;
    const subjectsSnapshot = [];

    for (const sub of bySubject.values()) {
      const pct = sub.maxTotal > 0 ? roundMark((sub.obtainedTotal / sub.maxTotal) * 100, roundingMode) : 0;
      const gradeInfo = resolveGradeFromSlabs(pct, slabs, passingPercent);
      const passed = sub.isGradeOnly ? true : sub.maxTotal === 0 || sub.obtainedTotal >= sub.passingTotal;

      if (!sub.isGradeOnly && sub.maxTotal > 0) {
        grandObtained += sub.obtainedTotal;
        grandMax += sub.maxTotal;
        if (!passed) failedSubjects += 1;
      }

      subjectsSnapshot.push({
        subjectId: sub.subjectId,
        subjectName: sub.subjectName,
        subjectCode: sub.subjectCode,
        isGradeOnly: sub.isGradeOnly,
        obtainedTotal: roundMark(sub.obtainedTotal, roundingMode),
        maxTotal: roundMark(sub.maxTotal, roundingMode),
        percentage: pct,
        grade: sub.gradeOverride || gradeInfo.grade,
        gradePoint: gradeInfo.gradePoint,
        passed,
        assessments: sub.assessments,
      });
    }

    const totalObtained = roundMark(grandObtained, roundingMode);
    const totalMaxMarks = roundMark(grandMax, roundingMode);
    const percentage = totalMaxMarks > 0 ? roundMark((totalObtained / totalMaxMarks) * 100, roundingMode) : 0;
    const overallGradeInfo = resolveGradeFromSlabs(percentage, slabs, passingPercent);

    let resultStatus = 'PENDING';
    if (totalMaxMarks > 0) {
      if (failedSubjects === 0 && percentage >= passingPercent) {
        resultStatus = 'PASS';
      } else if (failedSubjects > 0 && failedSubjects <= 2) {
        resultStatus = 'COMPARTMENT';
      } else {
        resultStatus = 'NEEDS_IMPROVEMENT';
      }
    }

    // Auto-calculate attendance from DailyAttendance
    const [presentCount, totalAttendanceRows] = await Promise.all([
      this.prisma.dailyAttendance.count({
        where: {
          tenantId,
          studentId,
          status: { in: ['PRESENT', 'LATE', 'HALF_DAY'] },
        },
      }),
      this.prisma.dailyAttendance.count({
        where: { tenantId, studentId },
      }),
    ]);

    const attendancePercent =
      totalAttendanceRows > 0
        ? roundMark((presentCount / totalAttendanceRows) * 100, 'ROUND_HALF_UP')
        : null;

    const existingCard = await this.prisma.studentReportCard.findUnique({
      where: {
        tenantId_academicSessionId_studentId_termKey: {
          tenantId,
          academicSessionId,
          studentId,
          termKey: normalizedTerm,
        },
      },
    });

    // Do not overwrite an already locked/approved/published report card
    if (
      existingCard?.isLocked ||
      existingCard?.workflowState === 'APPROVED' ||
      existingCard?.workflowState === 'PUBLISHED' ||
      existingCard?.workflowState === 'REJECTED_LOCKED'
    ) {
      return existingCard;
    }

    return this.prisma.studentReportCard.upsert({
      where: {
        tenantId_academicSessionId_studentId_termKey: {
          tenantId,
          academicSessionId,
          studentId,
          termKey: normalizedTerm,
        },
      },
      create: {
        tenantId,
        academicSessionId,
        studentId,
        classId: student.section.classId,
        sectionId: student.sectionId,
        termKey: normalizedTerm,
        totalObtained,
        totalMaxMarks,
        percentage,
        overallGrade: overallGradeInfo.grade,
        gradePoint: overallGradeInfo.gradePoint,
        resultStatus,
        attendancePresent: presentCount,
        attendanceTotalDays: totalAttendanceRows,
        attendancePercent,
        subjectsSnapshotJson: subjectsSnapshot as unknown as Prisma.InputJsonValue,
        workflowState: 'DRAFT',
      },
      update: {
        classId: student.section.classId,
        sectionId: student.sectionId,
        totalObtained,
        totalMaxMarks,
        percentage,
        overallGrade: overallGradeInfo.grade,
        gradePoint: overallGradeInfo.gradePoint,
        resultStatus,
        attendancePresent: presentCount,
        attendanceTotalDays: totalAttendanceRows,
        attendancePercent,
        subjectsSnapshotJson: subjectsSnapshot as unknown as Prisma.InputJsonValue,
      },
    });
  }
}
