import { Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { HealthController } from './common/health.controller.js';
import { IdempotencyInterceptor } from './common/idempotency.interceptor.js';
import { ObservabilityInterceptor } from './common/observability.interceptor.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { SchoolsModule } from './schools/schools.module.js';
import { AuthModule } from './auth/auth.module.js';
import { AdmissionsModule } from './admissions/admissions.module.js';
import { SchoolUsersModule } from './school-users/school-users.module.js';
import { SupportModule } from './support/support.module.js';
import { MasterAdminModule } from './master-admin/master-admin.module.js';
import { SchoolDashboardModule } from './school-dashboard/school-dashboard.module.js';
import { SchoolStudentsModule } from './school-students/school-students.module.js';
import { ExaminationsModule } from './examinations/examinations.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { AttendanceModule } from './attendance/attendance.module.js';
import { AcademicsModule } from './academics/academics.module.js';
import { SchoolWorkspaceModule } from './school-workspace/school-workspace.module.js';
import { GatePassModule } from './gatepass/gatepass.module.js';
import { TenantDbModule } from './tenant-db/tenant-db.module.js';
import { BirthdayModule } from './birthday/birthday.module.js';
import { ReportCardModule } from './report-card/report-card.module.js';

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    PrismaModule,
    NotificationsModule,
    SchoolsModule,
    AuthModule,
    AdmissionsModule,
    SchoolUsersModule,
    SupportModule,
    MasterAdminModule,
    SchoolDashboardModule,
    SchoolStudentsModule,
    ExaminationsModule,
    AttendanceModule,
    AcademicsModule,
    SchoolWorkspaceModule,
    GatePassModule,
    TenantDbModule,
    BirthdayModule,
    ReportCardModule,
  ],
  controllers: [AppController, HealthController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_INTERCEPTOR, useClass: ObservabilityInterceptor },
    { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
  ],
})
export class AppModule {}
