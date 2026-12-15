import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { getTenantId } from './attendance-date.util.js';
import { AttendanceAnalyticsService } from './attendance-analytics.service.js';
import { AttendanceQrService } from './attendance-qr.service.js';

const ATTENDANCE_ROLES = [
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'SCHOOL_ADMIN',
  'ADMIN',
  'ACADEMIC_COORDINATOR',
  'EXAM_COORDINATOR',
  'TEACHER',
  'GATE_OPERATOR',
  'MASTER_ADMIN',
];

const ADMIN_ROLES = [
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'SCHOOL_ADMIN',
  'ADMIN',
  'MASTER_ADMIN',
];

@Controller('attendance')
@UseGuards(JwtAuthGuard, RolesGuard)
export class QrAnalyticsController {
  constructor(
    private readonly analyticsService: AttendanceAnalyticsService,
    private readonly qrService: AttendanceQrService
  ) {}

  @Get('analytics/advanced')
  @Roles(...ATTENDANCE_ROLES)
  async getAdvancedAnalytics(
    @CurrentUser() user: JwtPayload,
    @Query('days') days?: string,
    @Query('date') date?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.analyticsService.getAdvancedAnalytics(
      getTenantId(user, queryTenantId),
      { days: days ? Number(days) : undefined, date }
    );
  }

  @Get('qr/students')
  @Roles(...ATTENDANCE_ROLES)
  async listStudentQrStatus(
    @CurrentUser() user: JwtPayload,
    @Query('sectionId') sectionId?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.qrService.listStudentQrStatus(
      getTenantId(user, queryTenantId),
      sectionId
    );
  }

  @Get('qr/student/:studentId')
  @Roles(...ATTENDANCE_ROLES)
  async getStudentQr(
    @CurrentUser() user: JwtPayload,
    @Param('studentId') studentId: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.qrService.getStudentQr(getTenantId(user, queryTenantId), studentId);
  }

  @Post('qr/student/:studentId/rotate')
  @Roles(...ADMIN_ROLES)
  async rotateStudentQr(
    @CurrentUser() user: JwtPayload,
    @Param('studentId') studentId: string,
    @Body() body: any
  ) {
    return this.qrService.rotateStudentQr(
      getTenantId(user, body?.tenantId),
      studentId,
      user
    );
  }

  @Post('qr/student/:studentId/revoke')
  @Roles(...ADMIN_ROLES)
  async revokeStudentQr(
    @CurrentUser() user: JwtPayload,
    @Param('studentId') studentId: string,
    @Body() body: any
  ) {
    return this.qrService.revokeStudentQr(
      getTenantId(user, body?.tenantId),
      studentId,
      user,
      body?.reason
    );
  }

  @Post('qr/bulk-generate')
  @Roles(...ADMIN_ROLES)
  async bulkGenerateQrs(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.qrService.bulkGenerateQrs(
      getTenantId(user, body?.tenantId),
      user,
      body
    );
  }

  @Post('qr/verify')
  @Roles(...ATTENDANCE_ROLES)
  async verifyQr(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.qrService.verifyQrToken(
      getTenantId(user, body?.tenantId),
      body?.token || body?.code || ''
    );
  }

  @Get('qr/cards.html')
  @Roles(...ATTENDANCE_ROLES)
  async exportQrCardsHtml(
    @CurrentUser() user: JwtPayload,
    @Res() res: Response,
    @Query('sectionId') sectionId?: string,
    @Query('studentId') studentId?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const html = await this.qrService.renderPrintableQrCardsHtml(
      getTenantId(user, queryTenantId),
      { sectionId, studentId }
    );
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(html);
  }
}
