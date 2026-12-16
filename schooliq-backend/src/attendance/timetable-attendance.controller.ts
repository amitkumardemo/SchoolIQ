import {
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
import { getTenantId } from './attendance-date.util.js';
import { TimetableService } from './timetable.service.js';
import { PeriodAttendanceService } from './period-attendance.service.js';
import { FinalizationService } from './finalization.service.js';

const ATTENDANCE_ROLES = [
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'SCHOOL_ADMIN',
  'ADMIN',
  'ACADEMIC_COORDINATOR',
  'EXAM_COORDINATOR',
  'TEACHER',
  'MASTER_ADMIN',
];

const ATTENDANCE_ADMIN_ROLES = [
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'SCHOOL_ADMIN',
  'ADMIN',
  'ACADEMIC_COORDINATOR',
  'MASTER_ADMIN',
];

@Controller('attendance')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TimetableAttendanceController {
  constructor(
    private readonly timetableService: TimetableService,
    private readonly periodAttendanceService: PeriodAttendanceService,
    private readonly finalizationService: FinalizationService
  ) {}

  // ---------------------------------------------------------------------
  // Timetable & Teacher Allocation
  // ---------------------------------------------------------------------

  @Get('timetable/meta')
  @Roles(...ATTENDANCE_ROLES)
  async getTimetableMeta(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.timetableService.getMetadata(getTenantId(user, queryTenantId));
  }

  @Get('timetable/matrix')
  @Roles(...ATTENDANCE_ROLES)
  async getMasterMatrix(
    @CurrentUser() user: JwtPayload,
    @Query('timetableId') timetableId?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.timetableService.getMasterMatrix(
      getTenantId(user, queryTenantId),
      timetableId
    );
  }

  @Get('timetable/section')
  @Roles(...ATTENDANCE_ROLES)
  async getSectionTimetable(
    @CurrentUser() user: JwtPayload,
    @Query('sectionId') sectionId: string,
    @Query('timetableId') timetableId?: string,
    @Query('dayOfWeek') dayOfWeek?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.timetableService.getSectionTimetable(getTenantId(user, queryTenantId), {
      sectionId,
      timetableId,
      dayOfWeek: dayOfWeek ? Number(dayOfWeek) : undefined,
    });
  }

  @Get('timetable/my-schedule')
  @Roles(...ATTENDANCE_ROLES)
  async getMySchedule(
    @CurrentUser() user: JwtPayload,
    @Query('dayOfWeek') dayOfWeek?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.timetableService.getTeacherSchedule(
      getTenantId(user, queryTenantId),
      user.sub,
      dayOfWeek ? Number(dayOfWeek) : undefined
    );
  }

  @Get('timetable/allocations')
  @Roles(...ATTENDANCE_ROLES)
  async listAllocations(
    @CurrentUser() user: JwtPayload,
    @Query('timetableId') timetableId?: string,
    @Query('sectionId') sectionId?: string,
    @Query('membershipId') membershipId?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.timetableService.listAllocations(getTenantId(user, queryTenantId), {
      timetableId,
      sectionId,
      membershipId,
    });
  }

  @Post('timetable/allocations')
  @Roles(...ATTENDANCE_ADMIN_ROLES)
  async assignTeacher(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.timetableService.assignTeacher(
      getTenantId(user, body?.tenantId),
      user,
      body
    );
  }

  @Delete('timetable/allocations/:id')
  @Roles(...ATTENDANCE_ADMIN_ROLES)
  async removeAllocation(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.timetableService.removeAllocation(getTenantId(user, queryTenantId), id);
  }

  @Post('timetable/periods')
  @Roles(...ATTENDANCE_ADMIN_ROLES)
  async upsertPeriod(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.timetableService.upsertPeriod(getTenantId(user, body?.tenantId), body);
  }

  @Delete('timetable/periods/:id')
  @Roles(...ATTENDANCE_ADMIN_ROLES)
  async deletePeriod(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.timetableService.deletePeriod(getTenantId(user, queryTenantId), id);
  }

  @Get('timetable')
  @Roles(...ATTENDANCE_ROLES)
  async listTimetables(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.timetableService.listTimetables(getTenantId(user, queryTenantId));
  }

  @Post('timetable')
  @Roles(...ATTENDANCE_ADMIN_ROLES)
  async createTimetable(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.timetableService.createTimetable(
      getTenantId(user, body?.tenantId),
      user,
      body
    );
  }

  @Patch('timetable/:id')
  @Roles(...ATTENDANCE_ADMIN_ROLES)
  async updateTimetable(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    return this.timetableService.updateTimetable(
      getTenantId(user, body?.tenantId),
      id,
      body
    );
  }

  @Delete('timetable/:id')
  @Roles(...ATTENDANCE_ADMIN_ROLES)
  async deleteTimetable(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.timetableService.deleteTimetable(getTenantId(user, queryTenantId), id);
  }

  // ---------------------------------------------------------------------
  // Period-Wise Attendance
  // ---------------------------------------------------------------------

  @Get('periods/roster')
  @Roles(...ATTENDANCE_ROLES)
  async getPeriodRoster(
    @CurrentUser() user: JwtPayload,
    @Query('sectionId') sectionId: string,
    @Query('date') date?: string,
    @Query('timetablePeriodId') timetablePeriodId?: string,
    @Query('periodNumber') periodNumber?: string,
    @Query('subjectId') subjectId?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.periodAttendanceService.getPeriodRoster(getTenantId(user, queryTenantId), {
      sectionId,
      date,
      timetablePeriodId,
      periodNumber: periodNumber ? Number(periodNumber) : undefined,
      subjectId,
    });
  }

  @Post('periods/mark')
  @Roles(...ATTENDANCE_ROLES)
  async markPeriodAttendance(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.periodAttendanceService.markPeriodAttendance(
      getTenantId(user, body?.tenantId),
      user,
      body
    );
  }

  @Post('periods/aggregate-daily')
  @Roles(...ATTENDANCE_ROLES)
  async aggregatePeriodToDaily(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.periodAttendanceService.aggregatePeriodToDaily(
      getTenantId(user, body?.tenantId),
      user,
      body
    );
  }

  @Get('periods/register')
  @Roles(...ATTENDANCE_ROLES)
  async getPeriodRegister(
    @CurrentUser() user: JwtPayload,
    @Query('sectionId') sectionId: string,
    @Query('date') date?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.periodAttendanceService.getPeriodRegister(getTenantId(user, queryTenantId), {
      sectionId,
      date,
    });
  }

  @Get('periods/subject-report')
  @Roles(...ATTENDANCE_ROLES)
  async getSubjectReport(
    @CurrentUser() user: JwtPayload,
    @Query('sectionId') sectionId?: string,
    @Query('subjectId') subjectId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.periodAttendanceService.getSubjectReport(getTenantId(user, queryTenantId), {
      sectionId,
      subjectId,
      startDate,
      endDate,
    });
  }

  // ---------------------------------------------------------------------
  // Finalization State Machine
  // ---------------------------------------------------------------------

  @Get('finalization/status')
  @Roles(...ATTENDANCE_ROLES)
  async listFinalizationStatus(
    @CurrentUser() user: JwtPayload,
    @Query('date') date?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.finalizationService.listSessionStatuses(getTenantId(user, queryTenantId), date);
  }

  @Post('finalization/submit')
  @Roles(...ATTENDANCE_ROLES)
  async submitDailySession(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.finalizationService.submitDailySession(
      getTenantId(user, body?.tenantId),
      user,
      body
    );
  }

  @Post('finalization/finalize')
  @Roles(...ATTENDANCE_ADMIN_ROLES)
  async finalizeDailySession(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.finalizationService.finalizeDailySession(
      getTenantId(user, body?.tenantId),
      user,
      body
    );
  }

  @Post('finalization/reopen')
  @Roles(...ATTENDANCE_ADMIN_ROLES)
  async reopenDailySession(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.finalizationService.reopenDailySession(
      getTenantId(user, body?.tenantId),
      user,
      body
    );
  }

  @Post('finalization/bulk-finalize')
  @Roles(...ATTENDANCE_ADMIN_ROLES)
  async bulkFinalizeDate(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.finalizationService.bulkFinalizeDate(
      getTenantId(user, body?.tenantId),
      user,
      body
    );
  }

  @Post('finalization/period/:sessionId/:action')
  @Roles(...ATTENDANCE_ROLES)
  async transitionPeriodSession(
    @CurrentUser() user: JwtPayload,
    @Param('sessionId') sessionId: string,
    @Param('action') action: string,
    @Body() body: any
  ) {
    const normalizedAction = action.toUpperCase() as 'SUBMIT' | 'FINALIZE' | 'REOPEN';
    return this.finalizationService.transitionPeriodSession(
      getTenantId(user, body?.tenantId),
      user,
      sessionId,
      normalizedAction,
      body?.reason
    );
  }
}
