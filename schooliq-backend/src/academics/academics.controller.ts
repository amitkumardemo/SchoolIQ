import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { AcademicsService } from './academics.service.js';
import { AcademicsErpService } from './academics-erp.service.js';

function getTenantId(user: JwtPayload, fallback?: string): string {
  const tid = (user?.tenantId || fallback || '').trim();
  if (!tid) throw new BadRequestException('School tenantId is required.');
  return tid;
}

const READ_ROLES = [
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'TEACHER',
  'FEE_ACCOUNTANT',
  'TRANSPORT_MANAGER',
  'LIBRARIAN',
  'GATE_OPERATOR',
  'MASTER_ADMIN',
];

const ADMIN_ROLES = ['PRINCIPAL', 'VICE_PRINCIPAL', 'MASTER_ADMIN'];

@Controller('academics')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AcademicsController {
  constructor(
    private readonly academicsService: AcademicsService,
    private readonly erpService: AcademicsErpService
  ) {}

  @Get('overview')
  @Roles(...READ_ROLES)
  async getOverview(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.academicsService.getOverview(getTenantId(user, queryTenantId));
  }

  @Get('sessions')
  @Roles(...READ_ROLES)
  async listSessions(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.academicsService.listSessions(getTenantId(user, queryTenantId));
  }

  @Post('sessions')
  @Roles(...ADMIN_ROLES)
  async createSession(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.academicsService.createSession(
      getTenantId(user, body?.tenantId),
      user,
      body
    );
  }

  @Post('sessions/:id/set-current')
  @Roles(...ADMIN_ROLES)
  async setCurrentSession(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    return this.academicsService.setCurrentSession(
      getTenantId(user, body?.tenantId),
      user,
      id
    );
  }

  @Post('branches')
  @Roles(...ADMIN_ROLES)
  async createBranch(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.academicsService.createBranch(
      getTenantId(user, body?.tenantId),
      body
    );
  }

  @Get('classes')
  @Roles(...READ_ROLES)
  async listClasses(
    @CurrentUser() user: JwtPayload,
    @Query('academicSessionId') academicSessionId?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.academicsService.listClasses(
      getTenantId(user, queryTenantId),
      academicSessionId
    );
  }

  @Post('classes')
  @Roles(...ADMIN_ROLES)
  async createClass(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.academicsService.createClass(
      getTenantId(user, body?.tenantId),
      user,
      body
    );
  }

  @Delete('classes/:id')
  @Roles(...ADMIN_ROLES)
  async deleteClass(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.academicsService.deleteClass(getTenantId(user, queryTenantId), id);
  }

  @Post('classes/:classId/sections')
  @Roles(...ADMIN_ROLES)
  async createSection(
    @CurrentUser() user: JwtPayload,
    @Param('classId') classId: string,
    @Body() body: any
  ) {
    return this.academicsService.createSection(
      getTenantId(user, body?.tenantId),
      user,
      classId,
      body
    );
  }

  @Patch('sections/:sectionId')
  @Roles(...ADMIN_ROLES)
  async updateSection(
    @CurrentUser() user: JwtPayload,
    @Param('sectionId') sectionId: string,
    @Body() body: any
  ) {
    return this.academicsService.updateSection(
      getTenantId(user, body?.tenantId),
      user,
      sectionId,
      body
    );
  }

  @Delete('sections/:sectionId')
  @Roles(...ADMIN_ROLES)
  async deleteSection(
    @CurrentUser() user: JwtPayload,
    @Param('sectionId') sectionId: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.academicsService.deleteSection(
      getTenantId(user, queryTenantId),
      sectionId
    );
  }

  @Get('sections/:sectionId/students')
  @Roles(...READ_ROLES)
  async getSectionStudents(
    @CurrentUser() user: JwtPayload,
    @Param('sectionId') sectionId: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.academicsService.getSectionStudents(
      getTenantId(user, queryTenantId),
      sectionId
    );
  }

  @Get('subjects')
  @Roles(...READ_ROLES)
  async listSubjects(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.academicsService.listSubjects(getTenantId(user, queryTenantId));
  }

  @Post('subjects')
  @Roles(...ADMIN_ROLES)
  async createSubject(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.academicsService.createSubject(
      getTenantId(user, body?.tenantId),
      user,
      body
    );
  }

  @Patch('subjects/:id')
  @Roles(...ADMIN_ROLES)
  async updateSubject(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    return this.academicsService.updateSubject(
      getTenantId(user, body?.tenantId),
      id,
      body
    );
  }

  @Delete('subjects/:id')
  @Roles(...ADMIN_ROLES)
  async deleteSubject(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.academicsService.deleteSubject(getTenantId(user, queryTenantId), id);
  }

  @Get('teachers')
  @Roles(...READ_ROLES)
  async listTeachers(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.academicsService.listTeachers(getTenantId(user, queryTenantId));
  }

  /* ================= ACADEMICS ERP CONSOLE ENDPOINTS ================= */

  @Get('erp/bootstrap')
  @Roles(...READ_ROLES)
  async getErpBootstrap(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.erpService.getBootstrap(getTenantId(user, queryTenantId));
  }

  @Post('erp/sections')
  @Roles(...ADMIN_ROLES)
  async saveErpSection(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.erpService.saveSection(getTenantId(user, body?.tenantId), body);
  }

  @Delete('erp/sections/:id')
  @Roles(...ADMIN_ROLES)
  async deleteErpSection(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.erpService.deleteSection(getTenantId(user, queryTenantId), id);
  }

  @Post('erp/classes')
  @Roles(...ADMIN_ROLES)
  async saveErpClass(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.erpService.saveClass(getTenantId(user, body?.tenantId), body);
  }

  @Post('erp/classes/bulk-delete')
  @Roles(...ADMIN_ROLES)
  async bulkDeleteErpClasses(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.erpService.bulkDeleteClasses(
      getTenantId(user, body?.tenantId),
      Array.isArray(body?.items) ? body.items : []
    );
  }

  @Delete('erp/classes/:id')
  @Roles(...ADMIN_ROLES)
  async deleteErpClass(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('sectionId') sectionId?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.erpService.deleteClassToRecycleBin(
      getTenantId(user, queryTenantId),
      id,
      sectionId
    );
  }

  @Post('erp/classes/:id/restore')
  @Roles(...ADMIN_ROLES)
  async restoreErpClass(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    return this.erpService.restoreDeletedClass(
      getTenantId(user, body?.tenantId),
      id
    );
  }

  @Delete('erp/classes/:id/permanent')
  @Roles(...ADMIN_ROLES)
  async permanentDeleteErpClass(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.erpService.permanentDeleteClass(
      getTenantId(user, queryTenantId),
      id
    );
  }

  @Post('erp/subjects')
  @Roles(...ADMIN_ROLES)
  async saveErpSubject(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.erpService.saveSubject(getTenantId(user, body?.tenantId), body);
  }

  @Delete('erp/subjects/:id')
  @Roles(...ADMIN_ROLES)
  async deleteErpSubject(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.erpService.deleteSubject(getTenantId(user, queryTenantId), id);
  }

  @Post('erp/subject-types')
  @Roles(...ADMIN_ROLES)
  async saveErpSubjectType(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.erpService.saveSubjectType(
      getTenantId(user, body?.tenantId),
      body?.name
    );
  }

  @Post('erp/subject-groups')
  @Roles(...ADMIN_ROLES)
  async saveErpSubjectGroup(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.erpService.saveSubjectGroup(
      getTenantId(user, body?.tenantId),
      body
    );
  }

  @Delete('erp/subject-groups/:id')
  @Roles(...ADMIN_ROLES)
  async deleteErpSubjectGroup(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.erpService.deleteSubjectGroup(
      getTenantId(user, queryTenantId),
      id
    );
  }

  @Post('erp/timetable')
  @Roles(...ADMIN_ROLES)
  async saveErpTimetable(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.erpService.saveTimetableSlot(
      getTenantId(user, body?.tenantId),
      body
    );
  }

  @Delete('erp/timetable/:id')
  @Roles(...ADMIN_ROLES)
  async deleteErpTimetable(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.erpService.deleteTimetableSlot(
      getTenantId(user, queryTenantId),
      id
    );
  }

  @Post('erp/castes')
  @Roles(...ADMIN_ROLES)
  async saveErpCaste(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.erpService.saveCaste(getTenantId(user, body?.tenantId), body);
  }

  @Delete('erp/castes/:id')
  @Roles(...ADMIN_ROLES)
  async deleteErpCaste(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.erpService.deleteCaste(getTenantId(user, queryTenantId), id);
  }

  @Post('erp/categories')
  @Roles(...ADMIN_ROLES)
  async saveErpCategory(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.erpService.saveCategory(getTenantId(user, body?.tenantId), body);
  }

  @Delete('erp/categories/:id')
  @Roles(...ADMIN_ROLES)
  async deleteErpCategory(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.erpService.deleteCategory(getTenantId(user, queryTenantId), id);
  }

  @Post('erp/sessions')
  @Roles(...ADMIN_ROLES)
  async saveErpSession(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.erpService.saveSession(getTenantId(user, body?.tenantId), body);
  }

  @Delete('erp/sessions/:id')
  @Roles(...ADMIN_ROLES)
  async deleteErpSession(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.erpService.deleteSession(getTenantId(user, queryTenantId), id);
  }

  @Get('erp/homework')
  @Roles(...READ_ROLES)
  async getHomework(@CurrentUser() user: JwtPayload, @Query('tenantId') queryTenantId?: string) {
    return this.erpService.getHomework(getTenantId(user, queryTenantId));
  }

  @Post('erp/homework')
  @Roles(...ADMIN_ROLES, 'TEACHER')
  async saveHomework(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.erpService.saveHomework(getTenantId(user, body?.tenantId), body);
  }

  @Delete('erp/homework/:id')
  @Roles(...ADMIN_ROLES, 'TEACHER')
  async deleteHomework(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.erpService.deleteHomework(getTenantId(user, queryTenantId), id);
  }

  @Get('erp/lessons')
  @Roles(...READ_ROLES)
  async getLessons(@CurrentUser() user: JwtPayload, @Query('tenantId') queryTenantId?: string) {
    return this.erpService.getLessons(getTenantId(user, queryTenantId));
  }

  @Post('erp/lessons')
  @Roles(...ADMIN_ROLES, 'TEACHER')
  async saveLesson(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.erpService.saveLesson(getTenantId(user, body?.tenantId), body);
  }

  @Delete('erp/lessons/:id')
  @Roles(...ADMIN_ROLES, 'TEACHER')
  async deleteLesson(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.erpService.deleteLesson(getTenantId(user, queryTenantId), id);
  }

  @Get('erp/workload')
  @Roles(...READ_ROLES)
  async getWorkloads(@CurrentUser() user: JwtPayload, @Query('tenantId') queryTenantId?: string) {
    return this.erpService.getWorkloads(getTenantId(user, queryTenantId));
  }

  @Post('erp/workload')
  @Roles(...ADMIN_ROLES)
  async saveWorkload(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.erpService.saveWorkload(getTenantId(user, body?.tenantId), body);
  }

  @Delete('erp/workload/:id')
  @Roles(...ADMIN_ROLES)
  async deleteWorkload(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.erpService.deleteWorkload(getTenantId(user, queryTenantId), id);
  }
}
