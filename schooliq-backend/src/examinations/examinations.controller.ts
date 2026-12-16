import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { resolveSchoolTenantId } from '../auth/tenant-context.util.js';
import {
  EXAM_ADMIN_ROLES,
  EXAM_ANY_ROLES,
  EXAM_STAFF_ROLES,
} from './examination-access.util.js';
import { SubjectsService } from './subjects.service.js';
import { QuestionsService } from './questions.service.js';
import { ExamsService } from './exams.service.js';
import { OmrService } from './omr.service.js';
import {
  OmrScannerService,
  type UploadedScanFile,
} from './omr-scanner.service.js';
import { EvaluationService } from './evaluation.service.js';

@Controller('api/examinations')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ExaminationsController {
  constructor(
    private readonly subjectsService: SubjectsService,
    private readonly questionsService: QuestionsService,
    private readonly examsService: ExamsService,
    private readonly omrService: OmrService,
    private readonly omrScannerService: OmrScannerService,
    private readonly evaluationService: EvaluationService
  ) {}

  // =========================================================================
  // SCHOOL CONTEXT & CLASS/SECTION HELPERS
  // =========================================================================

  @Get('context')
  @Roles(...EXAM_STAFF_ROLES)
  async getContext(@CurrentUser() user: JwtPayload, @Query('tenantId') queryTenantId?: string) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.examsService.getCreationContext(tenantId);
  }

  @Post('classes')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.CREATED)
  async ensureClass(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.examsService.ensureClassAndSection(tenantId, user, body);
  }

  // =========================================================================
  // SUBJECTS
  // =========================================================================

  @Get('subjects')
  @Roles(...EXAM_STAFF_ROLES)
  async listSubjects(@CurrentUser() user: JwtPayload, @Query() query: any) {
    const tenantId = resolveSchoolTenantId(user, query?.tenantId);
    return this.subjectsService.list(tenantId, query);
  }

  @Post('subjects')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.CREATED)
  async createSubject(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.subjectsService.create(tenantId, user, body);
  }

  @Patch('subjects/:id')
  @Roles(...EXAM_STAFF_ROLES)
  async updateSubject(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.subjectsService.update(tenantId, id, user, body);
  }

  // =========================================================================
  // QUESTION BANK & IMMUTABLE VERSIONING
  // =========================================================================

  @Get('questions')
  @Roles(...EXAM_STAFF_ROLES)
  async listQuestions(@CurrentUser() user: JwtPayload, @Query() query: any) {
    const tenantId = resolveSchoolTenantId(user, query?.tenantId);
    return this.questionsService.list(tenantId, query);
  }

  @Get('questions/:id')
  @Roles(...EXAM_STAFF_ROLES)
  async getQuestion(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.questionsService.findById(tenantId, id);
  }

  @Post('questions')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.CREATED)
  async createQuestion(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.questionsService.create(tenantId, user, body);
  }

  @Post('questions/:id/version')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.CREATED)
  async createQuestionVersion(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.questionsService.createNewVersion(tenantId, id, user, body);
  }

  // =========================================================================
  // EXAMS, SECTIONS, PAPER SETS, ANSWER KEYS & STUDENT ASSIGNMENT
  // =========================================================================

  @Get('exams')
  @Roles(...EXAM_STAFF_ROLES)
  async listExams(@CurrentUser() user: JwtPayload, @Query() query: any) {
    const tenantId = resolveSchoolTenantId(user, query?.tenantId);
    return this.examsService.list(tenantId, query);
  }

  @Post('exams')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.CREATED)
  async createExam(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.examsService.create(tenantId, user, body);
  }

  @Get('exams/:id')
  @Roles(...EXAM_STAFF_ROLES)
  async getExam(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.examsService.findByIdForStaff(tenantId, id);
  }

  @Patch('exams/:id')
  @Roles(...EXAM_STAFF_ROLES)
  async updateExamDraft(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.examsService.updateDraft(tenantId, id, user, body);
  }

  @Patch('exams/:id/status')
  @Roles(...EXAM_ADMIN_ROLES)
  async updateExamStatus(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.examsService.updateStatus(tenantId, id, user, body);
  }

  @Post('exams/:id/sections')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.CREATED)
  async addExamSection(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.examsService.addSection(tenantId, id, user, body);
  }

  @Post('exams/:id/questions')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.CREATED)
  async addExamQuestion(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.examsService.addQuestionToExam(tenantId, id, user, body);
  }

  @Patch('exams/:id/questions/reorder')
  @Roles(...EXAM_STAFF_ROLES)
  async reorderExamQuestions(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.examsService.reorderExamQuestions(tenantId, id, user, body);
  }

  @Patch('exams/:id/questions/:examQuestionId')
  @Roles(...EXAM_STAFF_ROLES)
  async updateExamQuestion(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Param('examQuestionId') examQuestionId: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.examsService.updateExamQuestion(tenantId, id, examQuestionId, user, body);
  }

  @Delete('exams/:id/questions/:examQuestionId')
  @Roles(...EXAM_STAFF_ROLES)
  async removeExamQuestion(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Param('examQuestionId') examQuestionId: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.examsService.removeExamQuestion(tenantId, id, examQuestionId, user);
  }

  @Post('exams/:id/paper-sets')
  @Roles(...EXAM_STAFF_ROLES)
  async generatePaperSets(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.examsService.generatePaperSets(tenantId, id, user, body);
  }

  @Get('exams/:id/answer-keys')
  @Roles(...EXAM_STAFF_ROLES)
  async getAnswerKeys(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.examsService.getAnswerKeys(tenantId, id);
  }

  @Put('exams/:id/answer-keys')
  @Roles(...EXAM_STAFF_ROLES)
  async upsertAnswerKey(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.examsService.upsertAnswerKey(tenantId, id, user, body);
  }

  @Post('exams/:id/answer-keys/:answerKeyId/freeze')
  @Roles(...EXAM_ADMIN_ROLES)
  @HttpCode(HttpStatus.OK)
  async freezeAnswerKey(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Param('answerKeyId') answerKeyId: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.examsService.freezeAnswerKey(tenantId, id, answerKeyId, user);
  }

  @Get('exams/:id/students')
  @Roles(...EXAM_STAFF_ROLES)
  async listAssignedStudents(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query() query: any
  ) {
    const tenantId = resolveSchoolTenantId(user, query?.tenantId);
    return this.examsService.listAssignedStudents(tenantId, id, query);
  }

  @Get('exams/:id/eligible-students')
  @Roles(...EXAM_STAFF_ROLES)
  async listEligibleStudents(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('sectionId') sectionId?: string,
    @Query('scope') scope?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.examsService.listEligibleStudents(tenantId, id, sectionId, scope);
  }

  @Get('expo-candidates')
  @Roles(...EXAM_STAFF_ROLES)
  async listExpoCandidates(
    @CurrentUser() user: JwtPayload,
    @Query('campaign') campaign?: string,
    @Query('search') search?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.examsService.listExpoCandidates(tenantId, { campaign, search });
  }

  @Post('exams/:id/expo-candidates/import')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.CREATED)
  async importExpoCandidates(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.examsService.importExpoCandidates(tenantId, id, user, body);
  }

  @Post('expo-candidates/:studentId/promote')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.OK)
  async promoteExpoCandidate(
    @CurrentUser() user: JwtPayload,
    @Param('studentId') studentId: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.examsService.promoteExpoCandidate(tenantId, studentId, user, body);
  }

  @Post('exams/:id/students')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.CREATED)
  async assignStudents(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.examsService.assignStudents(tenantId, id, user, body);
  }

  // =========================================================================
  // PERSONALIZED OMR SHEET GENERATOR (PHASE 3)
  // =========================================================================

  @Get('omr/templates')
  @Roles(...EXAM_STAFF_ROLES)
  async listOmrTemplates(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.omrService.listTemplates(tenantId);
  }

  @Get('omr/config')
  @Roles(...EXAM_STAFF_ROLES)
  async getOmrConfig(
    @CurrentUser() user: JwtPayload,
    @Query('examId') examId?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.omrService.getConfig(tenantId, examId);
  }

  @Post('omr/generate')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.ACCEPTED)
  async generateOmrBatch(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.omrService.createBatchGenerationJob(tenantId, user, body);
  }

  @Get('omr/jobs/:jobId')
  @Roles(...EXAM_STAFF_ROLES)
  async getOmrJobStatus(
    @CurrentUser() user: JwtPayload,
    @Param('jobId') jobId: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.omrService.getJobStatus(tenantId, jobId);
  }

  @Get('omr/sheets')
  @Roles(...EXAM_STAFF_ROLES)
  async listOmrSheets(@CurrentUser() user: JwtPayload, @Query() query: any) {
    const tenantId = resolveSchoolTenantId(user, query?.tenantId);
    return this.omrService.listSheets(tenantId, query);
  }

  @Get('omr/sheets/:id')
  @Roles(...EXAM_STAFF_ROLES)
  async getOmrSheet(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.omrService.getSheetDetail(tenantId, id);
  }

  @Get('omr/sheets/:id/render-payload')
  @Roles(...EXAM_STAFF_ROLES)
  async getOmrRenderPayload(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('download') download?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    const payload = await this.omrService.getSheetRenderPayload(
      tenantId,
      id,
      user,
      download === 'true'
    );
    return { success: true, render: payload };
  }

  @Get('omr/sheets/:id/pdf')
  @Roles(...EXAM_STAFF_ROLES)
  async downloadOmrSheetPdf(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId: string | undefined,
    @Res() res: Response
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    const { filename, buffer } = await this.omrService.renderSheetPdfBuffer(
      tenantId,
      id,
      user
    );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(buffer);
  }

  @Post('omr/sheets/:id/regenerate')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.OK)
  async regenerateOmrSheet(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.omrService.regenerateSheet(tenantId, id, user, body?.reason);
  }

  @Post('omr/sheets/:id/revoke')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.OK)
  async revokeOmrSheet(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.omrService.revokeSheet(tenantId, id, user, body?.reason);
  }

  @Post('omr/tokens/verify')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.OK)
  async verifyOmrToken(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.omrService.verifyQrToken(tenantId, body?.qrPayload || body?.token, user);
  }

  // =========================================================================
  // OMR SCANNER & COMPUTER VISION PIPELINE (PHASE 4)
  // =========================================================================

  @Post('omr/scans')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.ACCEPTED)
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 25 * 1024 * 1024 } })
  )
  async uploadOmrScan(
    @CurrentUser() user: JwtPayload,
    @UploadedFile() file: UploadedScanFile | undefined,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.omrScannerService.ingestScanUpload(tenantId, user, file, body);
  }

  @Get('omr/central-hub')
  @Roles(...EXAM_STAFF_ROLES)
  async getCentralOmrHub(
    @CurrentUser() user: JwtPayload,
    @Query('examId') examId?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.omrScannerService.getCentralOmrHub(tenantId, examId);
  }

  @Patch('omr/students/quick-meta')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.OK)
  async quickUpdateOmrStudentsMeta(
    @CurrentUser() user: JwtPayload,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.omrScannerService.bulkUpdateStudentMeta(tenantId, user, body);
  }

  @Post('omr/classes/:classId/results')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.OK)
  async gradeClassOmrBatch(
    @CurrentUser() user: JwtPayload,
    @Param('classId') classId: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.omrScannerService.gradeClassBatch(
      tenantId,
      String(body?.examId || ''),
      classId,
      user,
      { publish: Boolean(body?.publish) }
    );
  }

  @Post('omr/consolidated-merit')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.OK)
  async computeConsolidatedMerit(
    @CurrentUser() user: JwtPayload,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.omrScannerService.computeConsolidatedMerit(tenantId, user, {
      examIds: Array.isArray(body?.examIds) ? body.examIds : undefined,
      publish: Boolean(body?.publish),
    });
  }

  @Get('omr/scans')
  @Roles(...EXAM_STAFF_ROLES)
  async listOmrScans(@CurrentUser() user: JwtPayload, @Query() query: any) {
    const tenantId = resolveSchoolTenantId(user, query?.tenantId);
    return this.omrScannerService.listScanJobs(tenantId, query);
  }

  @Get('omr/scans/:id')
  @Roles(...EXAM_STAFF_ROLES)
  async getOmrScanDetail(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.omrScannerService.getScanDetail(tenantId, id);
  }

  @Delete('omr/scans/:id')
  @Roles(...EXAM_STAFF_ROLES)
  async deleteOmrScan(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.omrScannerService.deleteScanJob(tenantId, id);
  }

  @Get('omr/scans/:id/pages')
  @Roles(...EXAM_STAFF_ROLES)
  async getOmrScanPages(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.omrScannerService.getScanPages(tenantId, id);
  }

  @Get('omr/scans/:id/pages/:pageId/image')
  @Roles(...EXAM_STAFF_ROLES)
  async getOmrScanPageImage(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Param('pageId') pageId: string,
    @Query('kind') kind: string | undefined,
    @Query('tenantId') queryTenantId: string | undefined,
    @Res() res: Response
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    const { buffer, mimeType } = await this.omrScannerService.getScanPageImageData(
      tenantId,
      id,
      pageId,
      kind === 'raw' ? 'raw' : 'aligned'
    );
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(buffer);
  }

  @Get('omr/scans/:id/responses')
  @Roles(...EXAM_STAFF_ROLES)
  async getOmrScanResponses(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query() query: any
  ) {
    const tenantId = resolveSchoolTenantId(user, query?.tenantId);
    return this.omrScannerService.getScanResponses(tenantId, id, query);
  }

  @Post('omr/scans/:id/reprocess')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.ACCEPTED)
  async reprocessOmrScan(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.omrScannerService.reprocessScanJob(tenantId, id, user, body);
  }

  @Post('omr/scans/:id/manual-review')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.OK)
  async manualReviewOmrScan(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.omrScannerService.submitManualReview(tenantId, id, user, body);
  }

  @Post('omr/scans/:id/pages/:pageId/instant-result')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.OK)
  async instantGradeOmrPage(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Param('pageId') pageId: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.omrScannerService.instantGradeScanPage(tenantId, id, pageId, user);
  }

  @Post('omr/scans/:id/batch-results')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.OK)
  async batchGradeOmrScan(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.omrScannerService.gradeScanJobBatch(tenantId, id, user, { publish: false });
  }

  @Post('omr/scans/:id/publish-results')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.OK)
  async publishOmrScanResults(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.omrScannerService.gradeScanJobBatch(tenantId, id, user, { publish: true });
  }

  @Get('omr/scans/:id/pages/:pageId/result-card.pdf')
  @Roles(...EXAM_STAFF_ROLES)
  async downloadOmrPageResultCardPdf(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Param('pageId') pageId: string,
    @Query('tenantId') queryTenantId: string | undefined,
    @Query('inline') inline: string | undefined,
    @Res() res: Response
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    const { buffer, filename } = await this.omrScannerService.renderScanPageResultCardPdf(
      tenantId,
      id,
      pageId,
      user
    );
    const disposition = inline === '1' || inline === 'true' ? 'inline' : 'attachment';
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${disposition}; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('branding')
  @Roles(...EXAM_STAFF_ROLES)
  async getExamBranding(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.examsService.getExamBranding(tenantId);
  }

  @Put('branding')
  @Roles(...EXAM_ADMIN_ROLES)
  @HttpCode(HttpStatus.OK)
  async updateExamBranding(
    @CurrentUser() user: JwtPayload,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.examsService.updateExamBranding(tenantId, user, body);
  }

  @Get('school-profile')
  @Roles(...EXAM_STAFF_ROLES)
  async getSchoolProfile(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.examsService.getSchoolProfile(tenantId, user);
  }

  @Put('school-profile')
  @Roles(...EXAM_ADMIN_ROLES)
  @HttpCode(HttpStatus.OK)
  async updateSchoolProfile(
    @CurrentUser() user: JwtPayload,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.examsService.updateSchoolProfile(tenantId, user, body);
  }

  @Post('omr-duties/send-otp')
  @Roles(...EXAM_ADMIN_ROLES)
  @HttpCode(HttpStatus.OK)
  async sendTeacherDutyOtp(
    @CurrentUser() user: JwtPayload,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.examsService.sendTeacherDutyOtp(tenantId, body);
  }

  @Post('omr-duties/verify-otp')
  @Roles(...EXAM_ADMIN_ROLES)
  @HttpCode(HttpStatus.OK)
  async verifyTeacherDutyOtp(
    @CurrentUser() user: JwtPayload,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.examsService.verifyTeacherDutyOtp(tenantId, body);
  }

  @Post('omr-duties/assign')
  @Roles(...EXAM_ADMIN_ROLES)
  @HttpCode(HttpStatus.OK)
  async assignTeacherOmrDuty(
    @CurrentUser() user: JwtPayload,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.examsService.assignTeacherOmrDuty(tenantId, user, body);
  }

  @Get('omr-duties/my')
  @Roles(...EXAM_STAFF_ROLES)
  async getMyOmrDuties(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.examsService.getMyOmrDuties(tenantId, user);
  }

  @Get('omr-duties/tracker')
  @Roles(...EXAM_ADMIN_ROLES)
  async getAdminOmrDutyTracker(
    @CurrentUser() user: JwtPayload,
    @Query('examId') examId?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.examsService.getAdminOmrDutyTracker(tenantId, examId);
  }

  @Patch('omr-duties/:id')
  @Roles(...EXAM_ADMIN_ROLES)
  async updateOmrDuty(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.examsService.updateOmrDuty(tenantId, id, body);
  }

  @Patch('omr-duties/teacher/:teacherId/toggle')
  @Roles(...EXAM_ADMIN_ROLES)
  async toggleTeacherActive(
    @CurrentUser() user: JwtPayload,
    @Param('teacherId') teacherId: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.examsService.toggleTeacherActive(tenantId, teacherId, body?.isActive);
  }

  @Patch('omr-duties/teacher/:teacherId/password')
  @Roles(...EXAM_ADMIN_ROLES)
  async resetTeacherPassword(
    @CurrentUser() user: JwtPayload,
    @Param('teacherId') teacherId: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.examsService.resetTeacherPassword(tenantId, teacherId, body?.password);
  }

  @Post('questions/ai-generate')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.OK)
  async generateQuestionsWithGemini(
    @CurrentUser() user: JwtPayload,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.examsService.generateQuestionsWithGemini(tenantId, body);
  }

  @Delete('sections/:sectionId')
  @Roles(...EXAM_STAFF_ROLES)
  async deleteExamSection(
    @CurrentUser() user: JwtPayload,
    @Param('sectionId') sectionId: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.examsService.deleteExamSection(tenantId, sectionId);
  }

  @Post('branding/test-pdf')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.OK)
  async downloadTestResultCardPdf(
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
    @Res() res: Response
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    const { buffer, filename } = await this.omrScannerService.renderTestResultCardPdf(tenantId);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  // =========================================================================
  // EVALUATION, SUBJECTIVE GRADING, ANALYTICS & PUBLICATIONS (PHASE 5)
  // =========================================================================

  @Get('evaluation/exams/:examId')
  @Roles(...EXAM_STAFF_ROLES)
  async getExamEvaluationOverview(
    @CurrentUser() user: JwtPayload,
    @Param('examId') examId: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.evaluationService.getExamEvaluationOverview(tenantId, examId, user);
  }

  @Post('evaluation/exams/:examId/run')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.OK)
  async runExamEvaluation(
    @CurrentUser() user: JwtPayload,
    @Param('examId') examId: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.evaluationService.runEvaluation(tenantId, examId, user, body);
  }

  @Get('evaluation/exams/:examId/analytics')
  @Roles(...EXAM_STAFF_ROLES)
  async getExamAnalytics(
    @CurrentUser() user: JwtPayload,
    @Param('examId') examId: string,
    @Query('evaluationId') evaluationId?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.evaluationService.getExamAnalytics(tenantId, examId, user, evaluationId);
  }

  @Get('evaluation/results/:resultId')
  @Roles(...EXAM_STAFF_ROLES)
  async getEvaluationResultDetail(
    @CurrentUser() user: JwtPayload,
    @Param('resultId') resultId: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.evaluationService.getStudentResultBreakdown(tenantId, resultId, user);
  }

  @Post('evaluation/:evaluationId/grade')
  @Roles(...EXAM_STAFF_ROLES)
  @HttpCode(HttpStatus.OK)
  async gradeSubjectiveResponses(
    @CurrentUser() user: JwtPayload,
    @Param('evaluationId') evaluationId: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.evaluationService.gradeSubjectiveQuestions(tenantId, evaluationId, user, body);
  }

  @Post('evaluation/:evaluationId/approve')
  @Roles(...EXAM_ADMIN_ROLES)
  @HttpCode(HttpStatus.OK)
  async approveEvaluation(
    @CurrentUser() user: JwtPayload,
    @Param('evaluationId') evaluationId: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.evaluationService.approveEvaluation(tenantId, evaluationId, user);
  }

  @Post('evaluation/:evaluationId/publish')
  @Roles(...EXAM_ADMIN_ROLES)
  @HttpCode(HttpStatus.OK)
  async publishEvaluationResults(
    @CurrentUser() user: JwtPayload,
    @Param('evaluationId') evaluationId: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.evaluationService.publishEvaluation(tenantId, evaluationId, user, body);
  }

  @Post('evaluation/exams/:examId/revisions')
  @Roles(...EXAM_ADMIN_ROLES)
  @HttpCode(HttpStatus.CREATED)
  async createResultRevision(
    @CurrentUser() user: JwtPayload,
    @Param('examId') examId: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.evaluationService.createResultRevision(tenantId, examId, user, body);
  }

  @Get('evaluation/results/:resultId/marksheet.pdf')
  @Roles(...EXAM_ANY_ROLES)
  async downloadMarksheetPdf(
    @CurrentUser() user: JwtPayload,
    @Param('resultId') resultId: string,
    @Query('tenantId') queryTenantId: string | undefined,
    @Res() res: Response
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    const { filename, buffer } = await this.evaluationService.renderStudentMarksheetPdf(
      tenantId,
      resultId,
      user
    );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(buffer);
  }

  @Get('evaluation/exams/:examId/reports/:kind.pdf')
  @Roles(...EXAM_STAFF_ROLES)
  async downloadCohortReportPdf(
    @CurrentUser() user: JwtPayload,
    @Param('examId') examId: string,
    @Param('kind') kind: string,
    @Query('evaluationId') evaluationId: string | undefined,
    @Query('tenantId') queryTenantId: string | undefined,
    @Res() res: Response
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    const kindMap: Record<string, 'CLASS_RESULT_SHEET' | 'SUBJECT_REPORT' | 'EXAM_SUMMARY'> = {
      'class-result-sheet': 'CLASS_RESULT_SHEET',
      'subject-report': 'SUBJECT_REPORT',
      'exam-summary': 'EXAM_SUMMARY',
    };
    const resolvedKind = kindMap[kind] || 'CLASS_RESULT_SHEET';
    const { filename, buffer } = await this.evaluationService.renderCohortReportPdf(
      tenantId,
      examId,
      resolvedKind,
      user,
      evaluationId
    );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(buffer);
  }

  // =========================================================================
  // STUDENT-SAFE ENDPOINTS (STRICTLY NO ANSWER KEYS OR IS_CORRECT)
  // =========================================================================

  @Get('student/results')
  @Roles(...EXAM_ANY_ROLES)
  async listStudentPublishedResults(
    @CurrentUser() user: JwtPayload,
    @Query() query: any
  ) {
    const tenantId = resolveSchoolTenantId(user, query?.tenantId);
    return this.evaluationService.listStudentPublishedResults(tenantId, user, query);
  }

  @Get('student/results/:resultId')
  @Roles(...EXAM_ANY_ROLES)
  async getStudentPublishedResultDetail(
    @CurrentUser() user: JwtPayload,
    @Param('resultId') resultId: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.evaluationService.getStudentPublishedResultDetail(tenantId, resultId, user);
  }

  @Get('student/exams')
  @Roles(...EXAM_ANY_ROLES)
  async listPublishedExamsForStudent(@CurrentUser() user: JwtPayload, @Query() query: any) {
    const tenantId = resolveSchoolTenantId(user, query?.tenantId);
    return this.examsService.list(tenantId, {
      ...query,
      studentOnlyPublished: true,
    });
  }

  @Get('student/exams/:examId/paper')
  @Roles(...EXAM_ANY_ROLES)
  async getStudentSafePaper(
    @CurrentUser() user: JwtPayload,
    @Param('examId') examId: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.examsService.getStudentSafePaper(tenantId, examId, user);
  }
}

/**
 * Isolated internal worker-only controller protected strictly by HMAC-SHA256 signature.
 */
@Controller('api/examinations/omr/internal')
export class OmrWorkerInternalController {
  constructor(private readonly omrScannerService: OmrScannerService) {}

  @Post('resolve-qr')
  @HttpCode(HttpStatus.OK)
  async resolveQr(
    @Headers('x-omr-worker-signature') signature: string | undefined,
    @Body() body: any
  ) {
    return this.omrScannerService.resolveQrForWorker(signature, body);
  }
}

