import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  AssessmentConfigStatus,
  ExamTemplateCategory,
  Prisma,
  RoundingMode,
  SubjectAssessmentKind,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { encryptSensitiveValue } from '../common/crypto.util.js';

export interface GradingSlabInput {
  grade: string;
  minPercent: number;
  maxPercent: number;
  gradePoint?: number;
  remark?: string;
  isPass?: boolean;
  orderIndex?: number;
}

export interface PatternRuleInput {
  assessmentCode: string;
  assessmentLabel: string;
  termKey?: string;
  subjectId?: string | null;
  subjectKind?: SubjectAssessmentKind;
  maxMarks: number;
  passingMarks: number;
  theoryMaxMarks?: number | null;
  practicalMaxMarks?: number | null;
  theoryPassMarks?: number | null;
  practicalPassMarks?: number | null;
  internalMaxMarks?: number | null;
  projectMaxMarks?: number | null;
  weightPercent?: number;
  includeInGrandTotal?: boolean;
  includeInRank?: boolean;
  orderIndex?: number;
}

export const BOARD_GRADING_PRESETS: Record<string, GradingSlabInput[]> = {
  CBSE: [
    { grade: 'A1', minPercent: 91, maxPercent: 100, gradePoint: 10, remark: 'Outstanding', isPass: true, orderIndex: 1 },
    { grade: 'A2', minPercent: 81, maxPercent: 90.99, gradePoint: 9, remark: 'Excellent', isPass: true, orderIndex: 2 },
    { grade: 'B1', minPercent: 71, maxPercent: 80.99, gradePoint: 8, remark: 'Very Good', isPass: true, orderIndex: 3 },
    { grade: 'B2', minPercent: 61, maxPercent: 70.99, gradePoint: 7, remark: 'Good', isPass: true, orderIndex: 4 },
    { grade: 'C1', minPercent: 51, maxPercent: 60.99, gradePoint: 6, remark: 'Fair', isPass: true, orderIndex: 5 },
    { grade: 'C2', minPercent: 41, maxPercent: 50.99, gradePoint: 5, remark: 'Satisfactory', isPass: true, orderIndex: 6 },
    { grade: 'D', minPercent: 33, maxPercent: 40.99, gradePoint: 4, remark: 'Pass', isPass: true, orderIndex: 7 },
    { grade: 'E', minPercent: 0, maxPercent: 32.99, gradePoint: 0, remark: 'Needs Improvement', isPass: false, orderIndex: 8 },
  ],
  HBSE: [
    { grade: 'A+', minPercent: 90, maxPercent: 100, gradePoint: 10, remark: 'Outstanding', isPass: true, orderIndex: 1 },
    { grade: 'A', minPercent: 80, maxPercent: 89.99, gradePoint: 9, remark: 'Excellent', isPass: true, orderIndex: 2 },
    { grade: 'B+', minPercent: 70, maxPercent: 79.99, gradePoint: 8, remark: 'Very Good', isPass: true, orderIndex: 3 },
    { grade: 'B', minPercent: 60, maxPercent: 69.99, gradePoint: 7, remark: 'Good', isPass: true, orderIndex: 4 },
    { grade: 'C', minPercent: 50, maxPercent: 59.99, gradePoint: 6, remark: 'Above Average', isPass: true, orderIndex: 5 },
    { grade: 'D', minPercent: 33, maxPercent: 49.99, gradePoint: 5, remark: 'Pass', isPass: true, orderIndex: 6 },
    { grade: 'F', minPercent: 0, maxPercent: 32.99, gradePoint: 0, remark: 'Needs Improvement', isPass: false, orderIndex: 7 },
  ],
  ICSE: [
    { grade: '1', minPercent: 90, maxPercent: 100, gradePoint: 10, remark: 'Very Good', isPass: true, orderIndex: 1 },
    { grade: '2', minPercent: 80, maxPercent: 89.99, gradePoint: 9, remark: 'Very Good', isPass: true, orderIndex: 2 },
    { grade: '3', minPercent: 70, maxPercent: 79.99, gradePoint: 8, remark: 'Credit', isPass: true, orderIndex: 3 },
    { grade: '4', minPercent: 60, maxPercent: 69.99, gradePoint: 7, remark: 'Credit', isPass: true, orderIndex: 4 },
    { grade: '5', minPercent: 50, maxPercent: 59.99, gradePoint: 6, remark: 'Credit', isPass: true, orderIndex: 5 },
    { grade: '6', minPercent: 40, maxPercent: 49.99, gradePoint: 5, remark: 'Pass', isPass: true, orderIndex: 6 },
    { grade: '7', minPercent: 35, maxPercent: 39.99, gradePoint: 4, remark: 'Pass', isPass: true, orderIndex: 7 },
    { grade: '8', minPercent: 0, maxPercent: 34.99, gradePoint: 0, remark: 'Fail', isPass: false, orderIndex: 8 },
  ],
};

/**
 * ENGINE 1 — Exam Configuration Engine
 * Manages tenant-isolated Grading Schemes, Assessment Patterns, Report Card Configs,
 * Exam Cycles, Master/Tenant Templates, and School Exam Credentials Vault.
 */
@Injectable()
export class ExamConfigEngineService {
  constructor(private readonly prisma: PrismaService) {}

  // ---- Grading Schemes ----

  async listGradingSchemes(tenantId: string, academicSessionId?: string) {
    return this.prisma.gradingScheme.findMany({
      where: {
        tenantId,
        ...(academicSessionId ? { academicSessionId } : {}),
      },
      include: { slabs: { orderBy: { orderIndex: 'asc' } } },
      orderBy: [{ isDefault: 'desc' }, { updatedAt: 'desc' }],
    });
  }

  async createGradingScheme(
    tenantId: string,
    actorUserId: string,
    input: {
      academicSessionId: string;
      name: string;
      boardPreset?: string;
      description?: string;
      passingPercent?: number;
      subjectPassRequired?: boolean;
      roundingMode?: RoundingMode;
      graceMarksMax?: number;
      isDefault?: boolean;
      slabs?: GradingSlabInput[];
    }
  ) {
    if (!input.academicSessionId || !input.name?.trim()) {
      throw new BadRequestException('academicSessionId and name are required.');
    }
    const presetKey = (input.boardPreset || 'CUSTOM').toUpperCase();
    const slabs =
      Array.isArray(input.slabs) && input.slabs.length > 0
        ? input.slabs
        : BOARD_GRADING_PRESETS[presetKey] || BOARD_GRADING_PRESETS.CBSE;

    if (input.isDefault) {
      await this.prisma.gradingScheme.updateMany({
        where: { tenantId, academicSessionId: input.academicSessionId },
        data: { isDefault: false },
      });
    }

    return this.prisma.gradingScheme.create({
      data: {
        tenantId,
        academicSessionId: input.academicSessionId,
        name: input.name.trim(),
        boardPreset: presetKey,
        description: input.description?.trim() || null,
        passingPercent: input.passingPercent ?? 33,
        subjectPassRequired: input.subjectPassRequired ?? true,
        roundingMode: input.roundingMode || 'ROUND_HALF_UP',
        graceMarksMax: input.graceMarksMax ?? 0,
        status: 'ACTIVE',
        isDefault: Boolean(input.isDefault),
        createdByUserId: actorUserId,
        slabs: {
          create: slabs.map((s, idx) => ({
            grade: String(s.grade).trim(),
            minPercent: Number(s.minPercent),
            maxPercent: Number(s.maxPercent),
            gradePoint: Number(s.gradePoint ?? 0),
            remark: s.remark?.trim() || null,
            isPass: s.isPass ?? Number(s.minPercent) >= (input.passingPercent ?? 33),
            orderIndex: s.orderIndex ?? idx + 1,
          })),
        },
      },
      include: { slabs: { orderBy: { orderIndex: 'asc' } } },
    });
  }

  async updateGradingScheme(
    tenantId: string,
    schemeId: string,
    input: {
      name?: string;
      description?: string;
      passingPercent?: number;
      subjectPassRequired?: boolean;
      roundingMode?: RoundingMode;
      graceMarksMax?: number;
      status?: AssessmentConfigStatus;
      isDefault?: boolean;
      slabs?: GradingSlabInput[];
    }
  ) {
    const existing = await this.prisma.gradingScheme.findFirst({
      where: { id: schemeId, tenantId },
    });
    if (!existing) {
      throw new NotFoundException('Grading scheme not found.');
    }

    if (input.isDefault) {
      await this.prisma.gradingScheme.updateMany({
        where: { tenantId, academicSessionId: existing.academicSessionId },
        data: { isDefault: false },
      });
    }

    return this.prisma.$transaction(async (tx) => {
      if (Array.isArray(input.slabs) && input.slabs.length > 0) {
        await tx.gradingSlab.deleteMany({ where: { gradingSchemeId: schemeId } });
        await tx.gradingSlab.createMany({
          data: input.slabs.map((s, idx) => ({
            gradingSchemeId: schemeId,
            grade: String(s.grade).trim(),
            minPercent: Number(s.minPercent),
            maxPercent: Number(s.maxPercent),
            gradePoint: Number(s.gradePoint ?? 0),
            remark: s.remark?.trim() || null,
            isPass: s.isPass ?? Number(s.minPercent) >= (input.passingPercent ?? Number(existing.passingPercent)),
            orderIndex: s.orderIndex ?? idx + 1,
          })),
        });
      }

      return tx.gradingScheme.update({
        where: { id: schemeId },
        data: {
          ...(input.name ? { name: input.name.trim() } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.passingPercent !== undefined ? { passingPercent: input.passingPercent } : {}),
          ...(input.subjectPassRequired !== undefined
            ? { subjectPassRequired: input.subjectPassRequired }
            : {}),
          ...(input.roundingMode ? { roundingMode: input.roundingMode } : {}),
          ...(input.graceMarksMax !== undefined ? { graceMarksMax: input.graceMarksMax } : {}),
          ...(input.status ? { status: input.status } : {}),
          ...(input.isDefault !== undefined ? { isDefault: input.isDefault } : {}),
          version: { increment: 1 },
        },
        include: { slabs: { orderBy: { orderIndex: 'asc' } } },
      });
    });
  }

  // ---- Assessment Patterns ----

  async listPatterns(tenantId: string, academicSessionId?: string) {
    return this.prisma.assessmentPattern.findMany({
      where: {
        tenantId,
        ...(academicSessionId ? { academicSessionId } : {}),
      },
      include: {
        rules: { orderBy: { orderIndex: 'asc' } },
        gradingScheme: { include: { slabs: { orderBy: { orderIndex: 'asc' } } } },
      },
      orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
    });
  }

  async getPattern(tenantId: string, patternId: string) {
    const pattern = await this.prisma.assessmentPattern.findFirst({
      where: { id: patternId, tenantId },
      include: {
        rules: { orderBy: { orderIndex: 'asc' } },
        gradingScheme: { include: { slabs: { orderBy: { orderIndex: 'asc' } } } },
      },
    });
    if (!pattern) {
      throw new NotFoundException('Assessment pattern not found.');
    }
    return pattern;
  }

  async createPattern(
    tenantId: string,
    actorUserId: string,
    input: {
      academicSessionId: string;
      gradingSchemeId?: string | null;
      name: string;
      code: string;
      boardPreset?: string;
      description?: string;
      applicableClassIds?: string[];
      termStructure: Prisma.InputJsonValue;
      nonNumericPolicy?: Prisma.InputJsonValue;
      bestOfPolicy?: Prisma.InputJsonValue;
      rules?: PatternRuleInput[];
    }
  ) {
    if (!input.academicSessionId || !input.name?.trim() || !input.code?.trim()) {
      throw new BadRequestException('academicSessionId, name, and code are required.');
    }

    const code = input.code.trim().toUpperCase();
    return this.prisma.assessmentPattern.create({
      data: {
        tenantId,
        academicSessionId: input.academicSessionId,
        gradingSchemeId: input.gradingSchemeId || null,
        name: input.name.trim(),
        code,
        boardPreset: (input.boardPreset || 'CUSTOM').toUpperCase(),
        description: input.description?.trim() || null,
        applicableClassIds: Array.isArray(input.applicableClassIds)
          ? input.applicableClassIds
          : [],
        termStructure: input.termStructure,
        ...(input.nonNumericPolicy ? { nonNumericPolicy: input.nonNumericPolicy } : {}),
        ...(input.bestOfPolicy ? { bestOfPolicy: input.bestOfPolicy } : {}),
        status: 'DRAFT',
        version: 1,
        createdByUserId: actorUserId,
        ...(Array.isArray(input.rules) && input.rules.length > 0
          ? {
              rules: {
                create: input.rules.map((r, idx) => ({
                  assessmentCode: r.assessmentCode.trim().toUpperCase(),
                  assessmentLabel: r.assessmentLabel.trim(),
                  termKey: (r.termKey || 'TERM_1').toUpperCase(),
                  subjectId: r.subjectId || null,
                  subjectKind: r.subjectKind || 'SCHOLASTIC',
                  maxMarks: Number(r.maxMarks),
                  passingMarks: Number(r.passingMarks),
                  theoryMaxMarks: r.theoryMaxMarks ?? null,
                  practicalMaxMarks: r.practicalMaxMarks ?? null,
                  theoryPassMarks: r.theoryPassMarks ?? null,
                  practicalPassMarks: r.practicalPassMarks ?? null,
                  internalMaxMarks: r.internalMaxMarks ?? null,
                  projectMaxMarks: r.projectMaxMarks ?? null,
                  weightPercent: Number(r.weightPercent ?? 100),
                  includeInGrandTotal: r.includeInGrandTotal ?? true,
                  includeInRank: r.includeInRank ?? true,
                  orderIndex: r.orderIndex ?? idx + 1,
                })),
              },
            }
          : {}),
      },
      include: {
        rules: { orderBy: { orderIndex: 'asc' } },
        gradingScheme: true,
      },
    });
  }

  async updatePattern(
    tenantId: string,
    patternId: string,
    input: {
      name?: string;
      description?: string;
      gradingSchemeId?: string | null;
      applicableClassIds?: string[];
      termStructure?: Prisma.InputJsonValue;
      nonNumericPolicy?: Prisma.InputJsonValue;
      bestOfPolicy?: Prisma.InputJsonValue;
      rules?: PatternRuleInput[];
    }
  ) {
    const existing = await this.getPattern(tenantId, patternId);
    if (existing.isLockedByPublish) {
      throw new ForbiddenException(
        'This pattern is locked because report cards were published with it. Duplicate the pattern to create a new version.'
      );
    }

    return this.prisma.$transaction(async (tx) => {
      if (Array.isArray(input.rules)) {
        await tx.assessmentPatternRule.deleteMany({ where: { patternId } });
        if (input.rules.length > 0) {
          await tx.assessmentPatternRule.createMany({
            data: input.rules.map((r, idx) => ({
              patternId,
              assessmentCode: r.assessmentCode.trim().toUpperCase(),
              assessmentLabel: r.assessmentLabel.trim(),
              termKey: (r.termKey || 'TERM_1').toUpperCase(),
              subjectId: r.subjectId || null,
              subjectKind: r.subjectKind || 'SCHOLASTIC',
              maxMarks: Number(r.maxMarks),
              passingMarks: Number(r.passingMarks),
              theoryMaxMarks: r.theoryMaxMarks ?? null,
              practicalMaxMarks: r.practicalMaxMarks ?? null,
              theoryPassMarks: r.theoryPassMarks ?? null,
              practicalPassMarks: r.practicalPassMarks ?? null,
              internalMaxMarks: r.internalMaxMarks ?? null,
              projectMaxMarks: r.projectMaxMarks ?? null,
              weightPercent: Number(r.weightPercent ?? 100),
              includeInGrandTotal: r.includeInGrandTotal ?? true,
              includeInRank: r.includeInRank ?? true,
              orderIndex: r.orderIndex ?? idx + 1,
            })),
          });
        }
      }

      return tx.assessmentPattern.update({
        where: { id: patternId },
        data: {
          ...(input.name ? { name: input.name.trim() } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.gradingSchemeId !== undefined
            ? { gradingSchemeId: input.gradingSchemeId }
            : {}),
          ...(Array.isArray(input.applicableClassIds)
            ? { applicableClassIds: input.applicableClassIds }
            : {}),
          ...(input.termStructure ? { termStructure: input.termStructure } : {}),
          ...(input.nonNumericPolicy ? { nonNumericPolicy: input.nonNumericPolicy } : {}),
          ...(input.bestOfPolicy ? { bestOfPolicy: input.bestOfPolicy } : {}),
        },
        include: { rules: { orderBy: { orderIndex: 'asc' } } },
      });
    });
  }

  async duplicatePattern(tenantId: string, patternId: string, actorUserId: string) {
    const src = await this.getPattern(tenantId, patternId);
    const highest = await this.prisma.assessmentPattern.findFirst({
      where: {
        tenantId,
        academicSessionId: src.academicSessionId,
        code: src.code,
      },
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    const nextVersion = (highest?.version ?? 1) + 1;

    return this.prisma.assessmentPattern.create({
      data: {
        tenantId,
        academicSessionId: src.academicSessionId,
        gradingSchemeId: src.gradingSchemeId,
        name: `${src.name} (v${nextVersion})`,
        code: src.code,
        boardPreset: src.boardPreset,
        description: src.description,
        applicableClassIds: src.applicableClassIds,
        termStructure: src.termStructure as Prisma.InputJsonValue,
        ...(src.nonNumericPolicy
          ? { nonNumericPolicy: src.nonNumericPolicy as Prisma.InputJsonValue }
          : {}),
        ...(src.bestOfPolicy
          ? { bestOfPolicy: src.bestOfPolicy as Prisma.InputJsonValue }
          : {}),
        status: 'DRAFT',
        version: nextVersion,
        isLockedByPublish: false,
        createdByUserId: actorUserId,
        rules: {
          create: src.rules.map((r) => ({
            assessmentCode: r.assessmentCode,
            assessmentLabel: r.assessmentLabel,
            termKey: r.termKey,
            subjectId: r.subjectId,
            subjectKind: r.subjectKind,
            maxMarks: r.maxMarks,
            passingMarks: r.passingMarks,
            theoryMaxMarks: r.theoryMaxMarks,
            practicalMaxMarks: r.practicalMaxMarks,
            theoryPassMarks: r.theoryPassMarks,
            practicalPassMarks: r.practicalPassMarks,
            internalMaxMarks: r.internalMaxMarks,
            projectMaxMarks: r.projectMaxMarks,
            weightPercent: r.weightPercent,
            includeInGrandTotal: r.includeInGrandTotal,
            includeInRank: r.includeInRank,
            orderIndex: r.orderIndex,
          })),
        },
      },
      include: { rules: { orderBy: { orderIndex: 'asc' } } },
    });
  }

  async setPatternStatus(
    tenantId: string,
    patternId: string,
    status: AssessmentConfigStatus
  ) {
    await this.getPattern(tenantId, patternId);
    return this.prisma.assessmentPattern.update({
      where: { id: patternId },
      data: {
        status,
        ...(status === 'ACTIVE' ? { activatedAt: new Date() } : {}),
        ...(status === 'ARCHIVED' ? { archivedAt: new Date() } : {}),
      },
    });
  }

  // ---- Report Card Config ----

  async listReportCardConfigs(tenantId: string, academicSessionId?: string) {
    return this.prisma.reportCardConfig.findMany({
      where: {
        tenantId,
        ...(academicSessionId ? { academicSessionId } : {}),
      },
      include: { pattern: { select: { id: true, name: true, code: true, version: true } } },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async createReportCardConfig(
    tenantId: string,
    actorUserId: string,
    input: {
      academicSessionId: string;
      patternId?: string | null;
      name: string;
      layoutType?: string;
      subjectOrderJson?: Prisma.InputJsonValue;
      columnsConfigJson?: Prisma.InputJsonValue;
      coScholasticAreas?: Prisma.InputJsonValue;
      showAttendance?: boolean;
      showTeacherRemarks?: boolean;
      showPrincipalRemark?: boolean;
      showRank?: boolean;
      holdIfFeePending?: boolean;
      feeClearancePolicy?: string;
      minFeePercent?: number;
    }
  ) {
    if (!input.academicSessionId || !input.name?.trim()) {
      throw new BadRequestException('academicSessionId and name are required.');
    }
    return this.prisma.reportCardConfig.create({
      data: {
        tenantId,
        academicSessionId: input.academicSessionId,
        patternId: input.patternId || null,
        name: input.name.trim(),
        layoutType: input.layoutType || 'TERM_AND_ANNUAL',
        ...(input.subjectOrderJson ? { subjectOrderJson: input.subjectOrderJson } : {}),
        ...(input.columnsConfigJson ? { columnsConfigJson: input.columnsConfigJson } : {}),
        ...(input.coScholasticAreas ? { coScholasticAreas: input.coScholasticAreas } : {}),
        showAttendance: input.showAttendance ?? true,
        showTeacherRemarks: input.showTeacherRemarks ?? true,
        showPrincipalRemark: input.showPrincipalRemark ?? true,
        showRank: input.showRank ?? false,
        holdIfFeePending: input.holdIfFeePending ?? false,
        feeClearancePolicy: input.feeClearancePolicy || 'FULL_PAYMENT',
        minFeePercent: input.minFeePercent ?? 100,
        status: 'ACTIVE',
        createdByUserId: actorUserId,
      },
    });
  }

  // ---- Exam Cycles ----

  async listExamCycles(tenantId: string, academicSessionId?: string) {
    return this.prisma.examCycle.findMany({
      where: {
        tenantId,
        ...(academicSessionId ? { academicSessionId } : {}),
      },
      include: { pattern: { select: { id: true, name: true, code: true, version: true } } },
      orderBy: [{ startDate: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async createExamCycle(
    tenantId: string,
    actorUserId: string,
    input: {
      academicSessionId: string;
      patternId?: string | null;
      code: string;
      name: string;
      category?: string;
      termKey?: string;
      applicableClassIds?: string[];
      startDate?: string;
      endDate?: string;
      weightPercent?: number;
      instructions?: string;
    }
  ) {
    if (!input.academicSessionId || !input.code?.trim() || !input.name?.trim()) {
      throw new BadRequestException('academicSessionId, code, and name are required.');
    }
    return this.prisma.examCycle.create({
      data: {
        tenantId,
        academicSessionId: input.academicSessionId,
        patternId: input.patternId || null,
        code: input.code.trim().toUpperCase(),
        name: input.name.trim(),
        category: (input.category || 'CUSTOM').toUpperCase(),
        termKey: (input.termKey || 'TERM_1').toUpperCase(),
        applicableClassIds: Array.isArray(input.applicableClassIds)
          ? input.applicableClassIds
          : [],
        startDate: input.startDate ? new Date(input.startDate) : null,
        endDate: input.endDate ? new Date(input.endDate) : null,
        weightPercent: Number(input.weightPercent ?? 100),
        instructions: input.instructions?.trim() || null,
        status: 'DRAFT',
        createdByUserId: actorUserId,
      },
    });
  }

  // ---- Master Admin Template Vault & Allocations ----

  async listMasterTemplates(category?: ExamTemplateCategory) {
    return this.prisma.masterExamTemplate.findMany({
      where: { ...(category ? { category } : {}) },
      orderBy: [{ category: 'asc' }, { isDefault: 'desc' }, { name: 'asc' }],
    });
  }

  async upsertMasterTemplate(input: {
    id?: string;
    code: string;
    name: string;
    category: ExamTemplateCategory;
    boardStyle?: string;
    orientation?: string;
    description?: string;
    thumbnailUrl?: string;
    layoutJson: Prisma.InputJsonValue;
    isActive?: boolean;
    isDefault?: boolean;
  }) {
    if (!input.code?.trim() || !input.name?.trim() || !input.category) {
      throw new BadRequestException('code, name, and category are required.');
    }
    if (input.id) {
      return this.prisma.masterExamTemplate.update({
        where: { id: input.id },
        data: {
          name: input.name.trim(),
          category: input.category,
          boardStyle: (input.boardStyle || 'UNIVERSAL').toUpperCase(),
          orientation: (input.orientation || 'PORTRAIT').toUpperCase(),
          description: input.description ?? null,
          thumbnailUrl: input.thumbnailUrl ?? null,
          layoutJson: input.layoutJson,
          isActive: input.isActive ?? true,
          isDefault: input.isDefault ?? false,
          version: { increment: 1 },
        },
      });
    }
    return this.prisma.masterExamTemplate.upsert({
      where: { code: input.code.trim().toUpperCase() },
      create: {
        code: input.code.trim().toUpperCase(),
        name: input.name.trim(),
        category: input.category,
        boardStyle: (input.boardStyle || 'UNIVERSAL').toUpperCase(),
        orientation: (input.orientation || 'PORTRAIT').toUpperCase(),
        description: input.description ?? null,
        thumbnailUrl: input.thumbnailUrl ?? null,
        layoutJson: input.layoutJson,
        isActive: input.isActive ?? true,
        isDefault: input.isDefault ?? false,
      },
      update: {
        name: input.name.trim(),
        category: input.category,
        layoutJson: input.layoutJson,
        isActive: input.isActive ?? true,
        isDefault: input.isDefault ?? false,
        version: { increment: 1 },
      },
    });
  }

  async assignTemplatesToTenant(
    tenantId: string,
    actorUserId: string,
    assignments: Array<{
      masterTemplateId: string;
      isEnabled: boolean;
      isDefault?: boolean;
    }>
  ) {
    const results = [];
    for (const a of assignments) {
      const tpl = await this.prisma.masterExamTemplate.findUnique({
        where: { id: a.masterTemplateId },
      });
      if (!tpl) continue;
      if (a.isDefault) {
        await this.prisma.tenantExamTemplateAllocation.updateMany({
          where: { tenantId, category: tpl.category },
          data: { isDefault: false },
        });
      }
      const saved = await this.prisma.tenantExamTemplateAllocation.upsert({
        where: {
          tenantId_masterTemplateId: {
            tenantId,
            masterTemplateId: tpl.id,
          },
        },
        create: {
          tenantId,
          masterTemplateId: tpl.id,
          category: tpl.category,
          isEnabled: a.isEnabled,
          isDefault: Boolean(a.isDefault),
          assignedByUserId: actorUserId,
        },
        update: {
          isEnabled: a.isEnabled,
          isDefault: Boolean(a.isDefault),
          assignedByUserId: actorUserId,
          assignedAt: new Date(),
        },
      });
      results.push(saved);
    }
    return results;
  }

  async getTenantTemplates(tenantId: string, category?: ExamTemplateCategory) {
    return this.prisma.tenantExamTemplateAllocation.findMany({
      where: {
        tenantId,
        isEnabled: true,
        ...(category ? { category } : {}),
      },
      include: { masterTemplate: true },
      orderBy: [{ isDefault: 'desc' }, { assignedAt: 'desc' }],
    });
  }

  // ---- Encrypted School Exam Credentials Vault ----

  async getVaultSummary(tenantId: string) {
    const vault = await this.prisma.schoolExamVault.findUnique({
      where: { tenantId },
    });
    if (!vault) {
      return {
        razorpayMode: 'SCHOOL_OWN',
        razorpayKeyId: '',
        hasRazorpayKeySecret: false,
        hasRazorpayWebhookSecret: false,
        whatsappProvider: 'NONE',
        whatsappPhoneNumberId: '',
        hasWhatsappToken: false,
        whatsappWebhookUrl: '',
        whatsappAdmitTemplateName: '',
        whatsappDemandTemplateName: '',
        whatsappReportTemplateName: '',
        smsProvider: 'NONE',
        hasSmsApiKey: false,
        smsSenderId: '',
        smsDemandTemplateId: '',
        autoSendAdmitOnFeePaid: true,
        lockedFields: [],
      };
    }
    return {
      razorpayMode: vault.razorpayMode,
      razorpayKeyId: vault.razorpayKeyId || '',
      hasRazorpayKeySecret: Boolean(vault.razorpayKeySecretEncrypted),
      hasRazorpayWebhookSecret: Boolean(vault.razorpayWebhookSecretEnc),
      whatsappProvider: vault.whatsappProvider,
      whatsappPhoneNumberId: vault.whatsappPhoneNumberId || '',
      hasWhatsappToken: Boolean(vault.whatsappTokenEncrypted),
      whatsappWebhookUrl: vault.whatsappWebhookUrl || '',
      whatsappAdmitTemplateName: vault.whatsappAdmitTemplateName || '',
      whatsappDemandTemplateName: vault.whatsappDemandTemplateName || '',
      whatsappReportTemplateName: vault.whatsappReportTemplateName || '',
      smsProvider: vault.smsProvider,
      hasSmsApiKey: Boolean(vault.smsApiKeyEncrypted),
      smsSenderId: vault.smsSenderId || '',
      smsDemandTemplateId: vault.smsDemandTemplateId || '',
      autoSendAdmitOnFeePaid: vault.autoSendAdmitOnFeePaid,
      lockedFields: vault.lockedFields || [],
      updatedAt: vault.updatedAt,
    };
  }

  async updateVault(
    tenantId: string,
    actorUserId: string,
    body: Record<string, unknown>
  ) {
    const existing = await this.prisma.schoolExamVault.findUnique({
      where: { tenantId },
    });
    const currentLocked = new Set(existing?.lockedFields || []);
    const isUnlocked = (field: string) => !currentLocked.has(field);

    const data: Prisma.SchoolExamVaultUpdateInput = {
      updatedByUserId: actorUserId,
    };

    if (typeof body.razorpayMode === 'string' && isUnlocked('razorpayMode')) {
      data.razorpayMode = body.razorpayMode.toUpperCase();
    }
    if (typeof body.razorpayKeyId === 'string' && isUnlocked('razorpayKeyId')) {
      data.razorpayKeyId = body.razorpayKeyId.trim() || null;
    }
    if (typeof body.razorpayKeySecret === 'string' && body.razorpayKeySecret.trim() && isUnlocked('razorpayKeySecret')) {
      data.razorpayKeySecretEncrypted = encryptSensitiveValue(body.razorpayKeySecret.trim());
    }
    if (typeof body.razorpayWebhookSecret === 'string' && body.razorpayWebhookSecret.trim() && isUnlocked('razorpayWebhookSecret')) {
      data.razorpayWebhookSecretEnc = encryptSensitiveValue(body.razorpayWebhookSecret.trim());
    }
    if (typeof body.whatsappProvider === 'string' && isUnlocked('whatsappProvider')) {
      data.whatsappProvider = body.whatsappProvider.toUpperCase();
    }
    if (typeof body.whatsappPhoneNumberId === 'string' && isUnlocked('whatsappPhoneNumberId')) {
      data.whatsappPhoneNumberId = body.whatsappPhoneNumberId.trim() || null;
    }
    if (typeof body.whatsappToken === 'string' && body.whatsappToken.trim() && isUnlocked('whatsappToken')) {
      data.whatsappTokenEncrypted = encryptSensitiveValue(body.whatsappToken.trim());
    }
    if (typeof body.whatsappWebhookUrl === 'string' && isUnlocked('whatsappWebhookUrl')) {
      data.whatsappWebhookUrl = body.whatsappWebhookUrl.trim() || null;
    }
    if (typeof body.whatsappAdmitTemplateName === 'string' && isUnlocked('whatsappAdmitTemplateName')) {
      data.whatsappAdmitTemplateName = body.whatsappAdmitTemplateName.trim() || null;
    }
    if (typeof body.whatsappDemandTemplateName === 'string' && isUnlocked('whatsappDemandTemplateName')) {
      data.whatsappDemandTemplateName = body.whatsappDemandTemplateName.trim() || null;
    }
    if (typeof body.whatsappReportTemplateName === 'string' && isUnlocked('whatsappReportTemplateName')) {
      data.whatsappReportTemplateName = body.whatsappReportTemplateName.trim() || null;
    }
    if (typeof body.smsProvider === 'string' && isUnlocked('smsProvider')) {
      data.smsProvider = body.smsProvider.toUpperCase();
    }
    if (typeof body.smsApiKey === 'string' && body.smsApiKey.trim() && isUnlocked('smsApiKey')) {
      data.smsApiKeyEncrypted = encryptSensitiveValue(body.smsApiKey.trim());
    }
    if (typeof body.smsSenderId === 'string' && isUnlocked('smsSenderId')) {
      data.smsSenderId = body.smsSenderId.trim() || null;
    }
    if (typeof body.smsDemandTemplateId === 'string' && isUnlocked('smsDemandTemplateId')) {
      data.smsDemandTemplateId = body.smsDemandTemplateId.trim() || null;
    }
    if (typeof body.autoSendAdmitOnFeePaid === 'boolean' && isUnlocked('autoSendAdmitOnFeePaid')) {
      data.autoSendAdmitOnFeePaid = body.autoSendAdmitOnFeePaid;
    }
    if (Array.isArray(body.lockedFields)) {
      data.lockedFields = body.lockedFields.map(String);
    }

    await this.prisma.schoolExamVault.upsert({
      where: { tenantId },
      create: {
        tenantId,
        ...(data as Omit<Prisma.SchoolExamVaultUncheckedCreateInput, 'tenantId'>),
      },
      update: data,
    });

    return this.getVaultSummary(tenantId);
  }
}
