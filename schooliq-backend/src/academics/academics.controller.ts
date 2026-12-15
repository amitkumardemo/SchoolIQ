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
  constructor(private readonly academicsService: AcademicsService) {}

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
}
