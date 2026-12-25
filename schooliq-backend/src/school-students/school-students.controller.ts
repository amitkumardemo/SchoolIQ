import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { SchoolStudentsService } from './school-students.service.js';
import type { BulkImportStudentsDto } from './student-bulk-import.helper.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { ADMISSIONS_ROLES, resolveSchoolTenantId } from '../auth/tenant-context.util.js';

@Controller('api/school/students')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('PRINCIPAL', 'VICE_PRINCIPAL', 'TEACHER', 'FEE_ACCOUNTANT', 'PARENT', 'STUDENT')
export class SchoolStudentsController {
  constructor(private readonly studentsService: SchoolStudentsService) {}

  @Get('portal/me')
  @Roles('PARENT', 'STUDENT', 'PRINCIPAL', 'VICE_PRINCIPAL', 'TEACHER', 'SCHOOL_ADMIN', 'ADMIN')
  async getMyParentPortal(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.studentsService.getMyParentPortal(tenantId, user.sub, user.email);
  }

  @Get('houses/list')
  async listHouses(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.studentsService.listHouses(tenantId);
  }

  @Post('houses/assign')
  @Roles(...ADMISSIONS_ROLES, 'TEACHER')
  async assignHouse(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.studentsService.assignStudentHouse(tenantId, body);
  }

  @Get('fees')
  async getFees(
    @CurrentUser() user: JwtPayload,
    @Query('studentId') studentId?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.studentsService.getStudentFees(tenantId, studentId);
  }

  @Post('fees')
  @Roles(...ADMISSIONS_ROLES, 'FEE_ACCOUNTANT')
  async saveFee(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.studentsService.saveStudentFee(
      tenantId,
      user.email || user.role || 'School Admin',
      body
    );
  }

  @Get('messages')
  async listMessages(
    @CurrentUser() user: JwtPayload,
    @Query('studentId') studentId?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.studentsService.listParentMessages(tenantId, studentId);
  }

  @Post('messages')
  @Roles(...ADMISSIONS_ROLES, 'TEACHER')
  async sendMessage(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.studentsService.sendParentBroadcast(
      tenantId,
      user.name || user.email || 'School Admin',
      body
    );
  }

  @Post('bulk-login')
  @Roles(...ADMISSIONS_ROLES)
  async bulkLogins(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.studentsService.bulkGenerateParentLogins(tenantId, body);
  }

  @Post('bulk-cleanup')
  @Roles(...ADMISSIONS_ROLES)
  async bulkCleanup(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.studentsService.bulkDeleteOrDisable(
      tenantId,
      body?.ids || [],
      Boolean(body?.permanent)
    );
  }

  @Post('bulk-photos')
  @Roles(...ADMISSIONS_ROLES)
  async bulkPhotos(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.studentsService.bulkUpdateStudentPhotos(
      tenantId,
      body,
      user.email || user.role || 'School Admin'
    );
  }

  @Post('promote')
  @Roles(...ADMISSIONS_ROLES)
  async promote(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.studentsService.promoteStudents(tenantId, body);
  }

  @Patch(':id/status')
  @Roles(...ADMISSIONS_ROLES)
  async updateStatus(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: { status?: string; tenantId?: string }
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.studentsService.updateStudentStatus(tenantId, id, body?.status || 'INACTIVE');
  }

  @Patch(':id')
  @Roles(...ADMISSIONS_ROLES)
  async updateProfile(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.studentsService.updateStudentCardProfile(tenantId, id, body);
  }

  @Get(':id/credentials')
  @Roles(...ADMISSIONS_ROLES)
  async getCredentials(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.studentsService.getStudentCredentials(tenantId, id);
  }

  @Patch(':id/credentials')
  @Roles(...ADMISSIONS_ROLES)
  async updateCredentials(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.studentsService.updateStudentCredentials(tenantId, id, body);
  }

  @Get('meta')
  async getRegistrationMeta(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.studentsService.getRegistrationMeta(tenantId);
  }

  @Post('direct-admission')
  @Roles(...ADMISSIONS_ROLES)
  @HttpCode(HttpStatus.CREATED)
  async directAdmission(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.studentsService.directAdmission(
      tenantId,
      body,
      user.email || user.role || 'School Admin'
    );
  }

  @Post('bulk-import')
  @Roles(...ADMISSIONS_ROLES)
  @HttpCode(HttpStatus.CREATED)
  async bulkImport(
    @CurrentUser() user: JwtPayload,
    @Body() body: BulkImportStudentsDto & { tenantId?: string }
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.studentsService.bulkImport(
      tenantId,
      body,
      user.email || user.role || 'School Admin'
    );
  }

  @Get()
  async list(
    @CurrentUser() user: JwtPayload,
    @Query() query: { search?: string; className?: string; status?: string; tenantId?: string }
  ) {
    const tenantId = resolveSchoolTenantId(user, query?.tenantId);
    return this.studentsService.listByTenant(tenantId, query);
  }

  @Get(':id')
  async findById(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, queryTenantId);
    return this.studentsService.findById(tenantId, id);
  }
}

