import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import type {
  AssessmentConfigStatus,
  ExamTemplateCategory,
  LockScopeType,
} from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { resolveSchoolTenantId } from '../auth/tenant-context.util.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  assertReportCardSubmoduleEnabled,
  REPORT_CARD_ADMIN_ROLES,
  REPORT_CARD_STAFF_ROLES,
  type ReportCardSubmoduleKey,
} from './report-card-access.util.js';
import {
  BOARD_GRADING_PRESETS,
  ExamConfigEngineService,
} from './exam-config-engine.service.js';
import {
  MarksCalculationEngineService,
  type MarkEntryInput,
} from './marks-calculation-engine.service.js';
import { ApprovalVersionEngineService } from './approval-version-engine.service.js';
import { ReportCardOpsService } from './report-card-ops.service.js';
import { RazorpayIntegrationService } from './razorpay-integration.service.js';

@Controller('api/report-card')
export class ReportCardController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configEngine: ExamConfigEngineService,
    private readonly marksEngine: MarksCalculationEngineService,
    private readonly approvalEngine: ApprovalVersionEngineService,
    private readonly opsService: ReportCardOpsService,
    private readonly razorpayService: RazorpayIntegrationService
  ) {}

  private async resolveTenant(
    user: JwtPayload,
    submodule: ReportCardSubmoduleKey
  ): Promise<string> {
    const tenantId = resolveSchoolTenantId(user);
    await assertReportCardSubmoduleEnabled(this.prisma, tenantId, submodule);
    return tenantId;
  }

  // ---- PUBLIC ZERO-PII QR VERIFICATION ----

  @Get('verify/:verificationId')
  async verifyPublic(@Param('verificationId') verificationId: string) {
    return this.approvalEngine.verifyDocumentByCode(verificationId);
  }

  // ---- PER-SCHOOL RAZORPAY PAYMENT LINKS & WEBHOOK ----

  @Post('razorpay/payment-link')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('PRINCIPAL', 'VICE_PRINCIPAL', 'FEE_ACCOUNTANT')
  async createRazorpayPaymentLink(
    @CurrentUser() user: JwtPayload,
    @Body()
    body: {
      studentId: string;
      studentName: string;
      admissionNo: string;
      amountInr: number;
      parentPhone?: string;
      description?: string;
    }
  ) {
    const tenantId = await this.resolveTenant(user, 'fee-clearance');
    return this.razorpayService.createPaymentLinkForStudent(tenantId, body);
  }

  @Post('webhooks/razorpay/:tenantId')
  async handleRazorpayWebhook(
    @Param('tenantId') tenantId: string,
    @Headers('x-razorpay-signature') signature: string,
    @Req() req: Request & { rawBody?: Buffer },
    @Body() body: Record<string, unknown>
  ) {
    const rawBody = req.rawBody ?? JSON.stringify(body ?? {});
    return this.razorpayService.handleWebhook(
      tenantId,
      rawBody,
      signature || '',
      body || {}
    );
  }

  // ---- PHASE 2-5 OPS & ANALYTICS ----

  @Get('dashboard')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_STAFF_ROLES)
  async getDashboard(
    @CurrentUser() user: JwtPayload,
    @Query('academicSessionId') academicSessionId?: string
  ) {
    const tenantId = await this.resolveTenant(user, 'dashboard');
    return this.opsService.getDashboardSummary(tenantId, academicSessionId);
  }

  @Get('fee-clearance')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('PRINCIPAL', 'VICE_PRINCIPAL', 'FEE_ACCOUNTANT')
  async getFeeClearance(
    @CurrentUser() user: JwtPayload,
    @Query('classId') classId?: string,
    @Query('sectionId') sectionId?: string,
    @Query('status') status?: string,
    @Query('search') search?: string
  ) {
    const tenantId = await this.resolveTenant(user, 'fee-clearance');
    return this.opsService.getFeeClearanceList(tenantId, {
      classId,
      sectionId,
      status,
      search,
    });
  }

  @Get('mirror-report')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_ADMIN_ROLES)
  async getMirrorReport(
    @CurrentUser() user: JwtPayload,
    @Query('academicSessionId') academicSessionId?: string
  ) {
    const tenantId = await this.resolveTenant(user, 'mirror-report');
    return this.opsService.getMirrorReport(tenantId, academicSessionId);
  }

  @Get('ai-insights')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_ADMIN_ROLES)
  async getAiInsights(
    @CurrentUser() user: JwtPayload,
    @Query('academicSessionId') academicSessionId?: string
  ) {
    const tenantId = await this.resolveTenant(user, 'ai-insights');
    return this.opsService.getAiAcademicInsights(tenantId, academicSessionId);
  }

  // ---- TIMETABLE PERSISTENCE & REVALUATIONS ----

  @Get('timetable')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_STAFF_ROLES)
  async getTimetable(
    @CurrentUser() user: JwtPayload,
    @Query('examName') examName?: string,
    @Query('className') className?: string
  ) {
    const tenantId = await this.resolveTenant(user, 'timetable');
    return this.opsService.getTimetable(tenantId, examName, className);
  }

  @Post('timetable')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_ADMIN_ROLES)
  async saveTimetable(
    @CurrentUser() user: JwtPayload,
    @Body()
    body: {
      examName: string;
      className: string;
      slots: Array<{
        id: string;
        subject: string;
        date: string;
        day?: string;
        start: string;
        end: string;
        room: string;
        invigilator: string;
        roomColor?: string;
      }>;
    }
  ) {
    const tenantId = await this.resolveTenant(user, 'timetable');
    return this.opsService.saveTimetable(tenantId, body);
  }

  @Get('revaluations')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_STAFF_ROLES)
  async listRevaluations(@CurrentUser() user: JwtPayload) {
    const tenantId = await this.resolveTenant(user, 'approval');
    return this.opsService.listRevaluations(tenantId);
  }

  @Post('revaluations')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_STAFF_ROLES)
  async createRevaluation(
    @CurrentUser() user: JwtPayload,
    @Body()
    body: {
      studentName: string;
      admissionNo: string;
      subjectName: string;
      reason: string;
    }
  ) {
    const tenantId = await this.resolveTenant(user, 'approval');
    return this.opsService.createRevaluation(tenantId, user.name || 'Staff', body);
  }

  @Patch('revaluations/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_ADMIN_ROLES)
  async updateRevaluation(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: { status: 'APPROVED' | 'REJECTED' }
  ) {
    const tenantId = await this.resolveTenant(user, 'approval');
    return this.opsService.updateRevaluationStatus(
      tenantId,
      id,
      body.status,
      user.name || 'Principal'
    );
  }

  // ---- ENGINE 1: EXAM CONFIGURATION ----

  @Get('presets/grading')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_STAFF_ROLES)
  getGradingPresets() {
    return BOARD_GRADING_PRESETS;
  }

  @Get('grading-schemes')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_STAFF_ROLES)
  async listGradingSchemes(
    @CurrentUser() user: JwtPayload,
    @Query('academicSessionId') academicSessionId?: string
  ) {
    const tenantId = await this.resolveTenant(user, 'configuration');
    return this.configEngine.listGradingSchemes(tenantId, academicSessionId);
  }

  @Post('grading-schemes')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_ADMIN_ROLES)
  async createGradingScheme(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = await this.resolveTenant(user, 'configuration');
    return this.configEngine.createGradingScheme(tenantId, user.sub, body);
  }

  @Patch('grading-schemes/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_ADMIN_ROLES)
  async updateGradingScheme(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = await this.resolveTenant(user, 'configuration');
    return this.configEngine.updateGradingScheme(tenantId, id, body);
  }

  @Get('patterns')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_STAFF_ROLES)
  async listPatterns(
    @CurrentUser() user: JwtPayload,
    @Query('academicSessionId') academicSessionId?: string
  ) {
    const tenantId = await this.resolveTenant(user, 'configuration');
    return this.configEngine.listPatterns(tenantId, academicSessionId);
  }

  @Get('patterns/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_STAFF_ROLES)
  async getPattern(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    const tenantId = await this.resolveTenant(user, 'configuration');
    return this.configEngine.getPattern(tenantId, id);
  }

  @Post('patterns')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_ADMIN_ROLES)
  async createPattern(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = await this.resolveTenant(user, 'configuration');
    return this.configEngine.createPattern(tenantId, user.sub, body);
  }

  @Patch('patterns/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_ADMIN_ROLES)
  async updatePattern(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = await this.resolveTenant(user, 'configuration');
    return this.configEngine.updatePattern(tenantId, id, body);
  }

  @Post('patterns/:id/duplicate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_ADMIN_ROLES)
  async duplicatePattern(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    const tenantId = await this.resolveTenant(user, 'configuration');
    return this.configEngine.duplicatePattern(tenantId, id, user.sub);
  }

  @Patch('patterns/:id/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_ADMIN_ROLES)
  async setPatternStatus(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: { status: AssessmentConfigStatus }
  ) {
    const tenantId = await this.resolveTenant(user, 'configuration');
    return this.configEngine.setPatternStatus(tenantId, id, body.status);
  }

  @Get('configs')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_STAFF_ROLES)
  async listConfigs(
    @CurrentUser() user: JwtPayload,
    @Query('academicSessionId') academicSessionId?: string
  ) {
    const tenantId = await this.resolveTenant(user, 'configuration');
    return this.configEngine.listReportCardConfigs(tenantId, academicSessionId);
  }

  @Post('configs')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_ADMIN_ROLES)
  async createConfig(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = await this.resolveTenant(user, 'configuration');
    return this.configEngine.createReportCardConfig(tenantId, user.sub, body);
  }

  @Get('exam-cycles')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_STAFF_ROLES)
  async listExamCycles(
    @CurrentUser() user: JwtPayload,
    @Query('academicSessionId') academicSessionId?: string
  ) {
    const tenantId = await this.resolveTenant(user, 'create-exam');
    return this.configEngine.listExamCycles(tenantId, academicSessionId);
  }

  @Post('exam-cycles')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_ADMIN_ROLES)
  async createExamCycle(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = await this.resolveTenant(user, 'create-exam');
    return this.configEngine.createExamCycle(tenantId, user.sub, body);
  }

  @Get('templates')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_STAFF_ROLES)
  async listTenantTemplates(
    @CurrentUser() user: JwtPayload,
    @Query('category') category?: ExamTemplateCategory
  ) {
    const tenantId = await this.resolveTenant(user, 'template-studio');
    return this.configEngine.getTenantTemplates(tenantId, category);
  }

  @Get('vault')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_ADMIN_ROLES)
  async getVault(@CurrentUser() user: JwtPayload) {
    const tenantId = await this.resolveTenant(user, 'settings');
    return this.configEngine.getVaultSummary(tenantId);
  }

  @Put('vault')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_ADMIN_ROLES)
  async updateVault(
    @CurrentUser() user: JwtPayload,
    @Body() body: Record<string, unknown>
  ) {
    const tenantId = await this.resolveTenant(user, 'settings');
    return this.configEngine.updateVault(tenantId, user.sub, body);
  }

  // ---- ENGINE 2: MARKS & CALCULATION ----

  @Get('marks')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_STAFF_ROLES)
  async listMarks(
    @CurrentUser() user: JwtPayload,
    @Query('examCycleId') examCycleId?: string,
    @Query('classId') classId?: string,
    @Query('sectionId') sectionId?: string,
    @Query('subjectId') subjectId?: string,
    @Query('studentId') studentId?: string
  ) {
    const tenantId = await this.resolveTenant(user, 'marks-entry');
    return this.marksEngine.listMarkEntries(tenantId, {
      examCycleId,
      classId,
      sectionId,
      subjectId,
      studentId,
      ...(user.role === 'TEACHER' ? { teacherUserId: user.sub } : {}),
    });
  }

  @Post('marks')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_STAFF_ROLES)
  async saveMark(@CurrentUser() user: JwtPayload, @Body() body: MarkEntryInput) {
    const tenantId = await this.resolveTenant(user, 'marks-entry');
    return this.marksEngine.upsertMarkEntry(tenantId, user.sub, body);
  }

  @Post('marks/bulk')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_STAFF_ROLES)
  async bulkSaveMarks(
    @CurrentUser() user: JwtPayload,
    @Body() body: { entries: MarkEntryInput[] }
  ) {
    const tenantId = await this.resolveTenant(user, 'marks-entry');
    return this.marksEngine.bulkUpsertMarkEntries(tenantId, user.sub, body.entries);
  }

  @Post('report-cards/recalculate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_STAFF_ROLES)
  async recalculateReportCard(
    @CurrentUser() user: JwtPayload,
    @Body()
    body: {
      academicSessionId: string;
      studentId: string;
      termKey?: string;
    }
  ) {
    const tenantId = await this.resolveTenant(user, 'fill-report-card');
    return this.marksEngine.recalculateStudentReportCard(
      tenantId,
      body.academicSessionId,
      body.studentId,
      body.termKey || 'ANNUAL'
    );
  }

  @Get('report-cards')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_STAFF_ROLES)
  async listReportCards(
    @CurrentUser() user: JwtPayload,
    @Query('academicSessionId') academicSessionId?: string,
    @Query('classId') classId?: string,
    @Query('sectionId') sectionId?: string,
    @Query('workflowState') workflowState?: string
  ) {
    const tenantId = await this.resolveTenant(user, 'fill-report-card');
    return this.opsService.listReportCards(tenantId, {
      academicSessionId,
      classId,
      sectionId,
      workflowState,
    });
  }

  // ---- ENGINE 3: APPROVAL, VERSIONING & GRANULAR LOCK/UNLOCK ----

  @Post('report-cards/:id/submit')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_STAFF_ROLES)
  async submitReportCard(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    const tenantId = await this.resolveTenant(user, 'fill-report-card');
    return this.approvalEngine.submitReportCard(tenantId, id, user.sub, user.name);
  }

  @Post('report-cards/:id/approve')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_ADMIN_ROLES)
  async approveReportCard(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: { principalRemark?: string }
  ) {
    const tenantId = await this.resolveTenant(user, 'approval');
    return this.approvalEngine.approveReportCard(
      tenantId,
      id,
      user.sub,
      user.name,
      body?.principalRemark
    );
  }

  @Post('report-cards/:id/reject')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_ADMIN_ROLES)
  async rejectReportCard(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: { reason: string }
  ) {
    const tenantId = await this.resolveTenant(user, 'approval');
    return this.approvalEngine.rejectReportCard(
      tenantId,
      id,
      user.sub,
      body.reason,
      user.name
    );
  }

  @Post('report-cards/:id/publish')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_ADMIN_ROLES)
  async publishReportCard(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    const tenantId = await this.resolveTenant(user, 'live-report-card');
    return this.approvalEngine.publishReportCard(tenantId, id, user.sub, user.name);
  }

  @Post('unlock')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_ADMIN_ROLES)
  async granularUnlock(
    @CurrentUser() user: JwtPayload,
    @Body() body: { scopeType: LockScopeType; scopeId: string; reason: string }
  ) {
    const tenantId = await this.resolveTenant(user, 'approval');
    return this.approvalEngine.granularUnlock(tenantId, user.sub, {
      ...body,
      actorName: user.name,
    });
  }

  @Get('audit-logs')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...REPORT_CARD_ADMIN_ROLES)
  async listAuditLogs(
    @CurrentUser() user: JwtPayload,
    @Query('scopeType') scopeType?: LockScopeType,
    @Query('scopeId') scopeId?: string,
    @Query('limit') limit?: string
  ) {
    const tenantId = await this.resolveTenant(user, 'audit-logs');
    return this.approvalEngine.listLockAuditLogs(tenantId, {
      scopeType,
      scopeId,
      limit: limit ? Number(limit) : undefined,
    });
  }
}
