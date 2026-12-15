import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AttendanceController } from './attendance.controller.js';
import { AttendanceService } from './attendance.service.js';
import { TimetableService } from './timetable.service.js';
import { PeriodAttendanceService } from './period-attendance.service.js';
import { FinalizationService } from './finalization.service.js';
import { AttendanceNotificationService } from './attendance-notification.service.js';
import { DeviceSyncService } from './device-sync.service.js';
import { MovementService } from './movement.service.js';
import { AttendanceJobsService } from './attendance-jobs.service.js';
import { AttendanceAnalyticsService } from './attendance-analytics.service.js';
import { AttendanceQrService } from './attendance-qr.service.js';
import { TimetableAttendanceController } from './timetable-attendance.controller.js';
import { DevicesMovementController } from './devices-movement.controller.js';
import { QrAnalyticsController } from './qr-analytics.controller.js';

@Module({
  imports: [PrismaModule],
  controllers: [
    AttendanceController,
    TimetableAttendanceController,
    DevicesMovementController,
    QrAnalyticsController,
  ],
  providers: [
    AttendanceService,
    TimetableService,
    PeriodAttendanceService,
    FinalizationService,
    AttendanceNotificationService,
    DeviceSyncService,
    MovementService,
    AttendanceJobsService,
    AttendanceAnalyticsService,
    AttendanceQrService,
  ],
  exports: [
    AttendanceService,
    TimetableService,
    PeriodAttendanceService,
    FinalizationService,
    AttendanceNotificationService,
    DeviceSyncService,
    MovementService,
    AttendanceJobsService,
    AttendanceAnalyticsService,
    AttendanceQrService,
  ],
})
export class AttendanceModule {}
