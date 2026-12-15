import {
  BadRequestException,
  Body,
  Controller,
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
import { DeviceSyncService } from './device-sync.service.js';
import { MovementService } from './movement.service.js';
import { AttendanceNotificationService } from './attendance-notification.service.js';
import { AttendanceJobsService } from './attendance-jobs.service.js';

const GATE_AND_STAFF_ROLES = [
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'SCHOOL_ADMIN',
  'ADMIN',
  'ACADEMIC_COORDINATOR',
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
export class DevicesMovementController {
  constructor(
    private readonly deviceSyncService: DeviceSyncService,
    private readonly movementService: MovementService,
    private readonly notificationService: AttendanceNotificationService,
    private readonly jobsService: AttendanceJobsService
  ) {}

  // ---------------------------------------------------------------------
  // Devices & Hardware Adapter Sync
  // ---------------------------------------------------------------------

  @Get('devices')
  @Roles(...GATE_AND_STAFF_ROLES)
  async listDevices(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.deviceSyncService.listDevices(getTenantId(user, queryTenantId));
  }

  @Post('devices')
  @Roles(...ADMIN_ROLES)
  async registerDevice(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.deviceSyncService.registerDevice(
      getTenantId(user, body?.tenantId),
      user,
      body
    );
  }

  @Post('devices/ingest')
  @Roles(...GATE_AND_STAFF_ROLES)
  async ingestDevicePunch(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.deviceSyncService.ingestPunch(
      getTenantId(user, body?.tenantId),
      user,
      body,
      {
        deviceId: body?.deviceId,
        adapterType: body?.adapterType || body?.deviceType,
        queueOnFailure: body?.queueOnFailure !== false,
      }
    );
  }

  @Get('devices/errors')
  @Roles(...ADMIN_ROLES)
  async listSyncErrors(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.deviceSyncService.listSyncErrors(getTenantId(user, queryTenantId));
  }

  @Post('devices/errors/retry')
  @Roles(...ADMIN_ROLES)
  async retrySyncErrors(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.deviceSyncService.retryFailedSyncs(
      getTenantId(user, body?.tenantId)
    );
  }

  @Patch('devices/:id')
  @Roles(...ADMIN_ROLES)
  async updateDevice(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    return this.deviceSyncService.updateDevice(
      getTenantId(user, body?.tenantId),
      id,
      body
    );
  }

  @Post('devices/:id/heartbeat')
  @Roles(...GATE_AND_STAFF_ROLES)
  async heartbeat(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    return this.deviceSyncService.recordHeartbeat(
      getTenantId(user, body?.tenantId),
      id
    );
  }

  @Post('devices/:id/sync')
  @Roles(...GATE_AND_STAFF_ROLES)
  async triggerManualSync(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    return this.deviceSyncService.triggerManualSync(
      getTenantId(user, body?.tenantId),
      id,
      user
    );
  }

  // ---------------------------------------------------------------------
  // Campus Movement & Gate Engine
  // ---------------------------------------------------------------------

  @Get('movements')
  @Roles(...GATE_AND_STAFF_ROLES)
  async listMovements(
    @CurrentUser() user: JwtPayload,
    @Query('date') date?: string,
    @Query('movementType') movementType?: string,
    @Query('studentId') studentId?: string,
    @Query('search') search?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.movementService.listMovements(getTenantId(user, queryTenantId), {
      date,
      movementType,
      studentId,
      search,
    });
  }

  @Get('movements/student/:studentId')
  @Roles(...GATE_AND_STAFF_ROLES)
  async getStudentMovementHistory(
    @CurrentUser() user: JwtPayload,
    @Param('studentId') studentId: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.movementService.getStudentMovementHistory(
      getTenantId(user, queryTenantId),
      studentId
    );
  }

  @Post('movements/record')
  @Roles(...GATE_AND_STAFF_ROLES)
  async recordMovement(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.movementService.recordMovement(
      getTenantId(user, body?.tenantId),
      user,
      body
    );
  }

  // ---------------------------------------------------------------------
  // Notifications & Background Jobs
  // ---------------------------------------------------------------------

  @Get('notifications')
  @Roles(...GATE_AND_STAFF_ROLES)
  async listNotifications(
    @CurrentUser() user: JwtPayload,
    @Query('status') status?: string,
    @Query('studentId') studentId?: string,
    @Query('limit') limit?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.notificationService.listNotifications(
      getTenantId(user, queryTenantId),
      { status, studentId, limit: limit ? Number(limit) : undefined }
    );
  }

  @Post('notifications/dispatch')
  @Roles(...ADMIN_ROLES)
  async dispatchNotifications(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.notificationService.processPendingQueue(
      getTenantId(user, body?.tenantId),
      100
    );
  }

  @Get('jobs')
  @Roles(...ADMIN_ROLES)
  async listJobs(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.jobsService.listJobRuns(getTenantId(user, queryTenantId));
  }

  @Post('jobs/run/:jobName')
  @Roles(...ADMIN_ROLES)
  async runJob(
    @CurrentUser() user: JwtPayload,
    @Param('jobName') jobName: string,
    @Body() body: any
  ) {
    const tenantId = getTenantId(user, body?.tenantId);
    const key = jobName.trim().toUpperCase();
    switch (key) {
      case 'AUTO_ABSENT':
        return this.jobsService.runAutoAbsentJob(tenantId, body?.force !== false);
      case 'AUTO_FINALIZE':
        return this.jobsService.runAutoFinalizationJob(tenantId, body?.force !== false);
      case 'DISPATCH_NOTIFICATIONS':
        return this.jobsService.runNotificationDispatchJob(tenantId);
      case 'DEVICE_SYNC':
        return this.jobsService.runDeviceSyncJob(tenantId);
      case 'ABSENCE_ALERT':
        return this.jobsService.runAbsenceAlertJob(tenantId, body?.date);
      case 'LOW_ATTENDANCE_ALERT':
        return this.jobsService.runLowAttendanceAlertJob(tenantId);
      default:
        throw new BadRequestException(`Unknown attendance job: "${jobName}".`);
    }
  }
}
