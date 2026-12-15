-- CreateEnum
CREATE TYPE "AttendanceSessionStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'PENDING_REVIEW', 'FINALIZED', 'REOPENED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PeriodAttendanceSource" AS ENUM ('TEACHER_MANUAL', 'ADMIN_ENTRY', 'AUTOMATIC_CARRY_FORWARD');

-- CreateEnum
CREATE TYPE "StudentMovementType" AS ENUM ('SCHOOL_ENTRY', 'SCHOOL_EXIT', 'EARLY_DEPARTURE', 'RE_ENTRY', 'AUTHORIZED_MOVEMENT', 'EMERGENCY_EXIT');

-- CreateEnum
CREATE TYPE "AttendanceNotificationChannel" AS ENUM ('SMS', 'WHATSAPP', 'EMAIL', 'IN_APP');

-- CreateEnum
CREATE TYPE "NotificationDispatchStatus" AS ENUM ('PENDING', 'SENT', 'FAILED', 'RETRYING', 'CANCELLED');

-- CreateEnum
CREATE TYPE "DeviceErrorStatus" AS ENUM ('PENDING_RETRY', 'RESOLVED', 'DEAD_LETTER');

-- AlterTable students
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "qrTokenEncrypted" TEXT;

-- AlterTable daily_attendances
ALTER TABLE "daily_attendances"
  ADD COLUMN IF NOT EXISTS "finalizationStatus" "AttendanceSessionStatus" NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN IF NOT EXISTS "submittedBy" TEXT,
  ADD COLUMN IF NOT EXISTS "submittedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "finalizedBy" TEXT,
  ADD COLUMN IF NOT EXISTS "finalizedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "reopenedBy" TEXT,
  ADD COLUMN IF NOT EXISTS "reopenedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "reopenReason" TEXT;

-- AlterTable attendance_policies
ALTER TABLE "attendance_policies"
  ADD COLUMN IF NOT EXISTS "autoFinalizeTime" TEXT NOT NULL DEFAULT '18:00',
  ADD COLUMN IF NOT EXISTS "enablePeriodAttendance" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable timetables
CREATE TABLE "timetables" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "academicSessionId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "validFrom" DATE NOT NULL,
    "validUntil" DATE NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "timetables_pkey" PRIMARY KEY ("id")
);

-- CreateTable timetable_periods
CREATE TABLE "timetable_periods" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "timetableId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "periodNumber" INTEGER NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "roomNumber" TEXT,
    "isLab" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "timetable_periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable teacher_allocations
CREATE TABLE "teacher_allocations" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "timetableId" TEXT NOT NULL,
    "membershipId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "teacher_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable attendance_sessions
CREATE TABLE "attendance_sessions" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "timetableId" TEXT NOT NULL,
    "timetablePeriodId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "periodNumber" INTEGER NOT NULL,
    "status" "AttendanceSessionStatus" NOT NULL DEFAULT 'DRAFT',
    "submittedBy" TEXT,
    "submittedAt" TIMESTAMP(3),
    "finalizedBy" TEXT,
    "finalizedAt" TIMESTAMP(3),
    "reopenedBy" TEXT,
    "reopenedAt" TIMESTAMP(3),
    "reopenReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attendance_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable period_attendances
CREATE TABLE "period_attendances" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "attendanceSessionId" TEXT NOT NULL,
    "timetableId" TEXT NOT NULL,
    "timetablePeriodId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "periodNumber" INTEGER NOT NULL,
    "status" "AttendanceStatus" NOT NULL DEFAULT 'PRESENT',
    "source" "PeriodAttendanceSource" NOT NULL DEFAULT 'TEACHER_MANUAL',
    "markedBy" TEXT,
    "remarks" TEXT,
    "isLate" BOOLEAN NOT NULL DEFAULT false,
    "lateMinutes" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "period_attendances_pkey" PRIMARY KEY ("id")
);

-- CreateTable student_movements
CREATE TABLE "student_movements" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "deviceId" TEXT,
    "movementType" "StudentMovementType" NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "gateLocation" TEXT,
    "authorizedBy" TEXT,
    "authorizationReason" TEXT,
    "guardianNotified" BOOLEAN NOT NULL DEFAULT false,
    "guardianNotifiedAt" TIMESTAMP(3),
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable daily_attendance_sessions
CREATE TABLE "daily_attendance_sessions" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "status" "AttendanceSessionStatus" NOT NULL DEFAULT 'DRAFT',
    "totalStudents" INTEGER NOT NULL DEFAULT 0,
    "markedCount" INTEGER NOT NULL DEFAULT 0,
    "submittedBy" TEXT,
    "submittedAt" TIMESTAMP(3),
    "finalizedBy" TEXT,
    "finalizedAt" TIMESTAMP(3),
    "reopenedBy" TEXT,
    "reopenedAt" TIMESTAMP(3),
    "reopenReason" TEXT,
    "autoFinalized" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daily_attendance_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable attendance_notifications
CREATE TABLE "attendance_notifications" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "channel" "AttendanceNotificationChannel" NOT NULL DEFAULT 'EMAIL',
    "eventType" TEXT NOT NULL,
    "recipientName" TEXT,
    "recipient" TEXT NOT NULL,
    "subject" TEXT,
    "message" TEXT NOT NULL,
    "status" "NotificationDispatchStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 3,
    "lastError" TEXT,
    "nextRetryAt" TIMESTAMP(3),
    "dispatchedAt" TIMESTAMP(3),
    "idempotencyKey" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attendance_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable device_sync_errors
CREATE TABLE "device_sync_errors" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "deviceId" TEXT,
    "adapterType" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "errorMessage" TEXT NOT NULL,
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "maxRetries" INTEGER NOT NULL DEFAULT 3,
    "status" "DeviceErrorStatus" NOT NULL DEFAULT 'PENDING_RETRY',
    "nextRetryAt" TIMESTAMP(3),
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "device_sync_errors_pkey" PRIMARY KEY ("id")
);

-- CreateTable attendance_job_runs
CREATE TABLE "attendance_job_runs" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT,
    "jobName" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'COMPLETED',
    "processedCount" INTEGER NOT NULL DEFAULT 0,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "details" JSONB,
    "errorMessage" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "attendance_job_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "timetables_tenantId_academicSessionId_isActive_idx" ON "timetables"("tenantId", "academicSessionId", "isActive");
CREATE UNIQUE INDEX "timetables_tenantId_academicSessionId_name_key" ON "timetables"("tenantId", "academicSessionId", "name");

CREATE INDEX "timetable_periods_tenantId_sectionId_dayOfWeek_idx" ON "timetable_periods"("tenantId", "sectionId", "dayOfWeek");
CREATE INDEX "timetable_periods_tenantId_timetableId_idx" ON "timetable_periods"("tenantId", "timetableId");
CREATE UNIQUE INDEX "timetable_periods_timetableId_sectionId_dayOfWeek_periodNumber_key" ON "timetable_periods"("timetableId", "sectionId", "dayOfWeek", "periodNumber");

CREATE INDEX "teacher_allocations_tenantId_membershipId_idx" ON "teacher_allocations"("tenantId", "membershipId");
CREATE INDEX "teacher_allocations_tenantId_sectionId_subjectId_idx" ON "teacher_allocations"("tenantId", "sectionId", "subjectId");
CREATE UNIQUE INDEX "teacher_allocations_timetableId_membershipId_sectionId_subjectId_key" ON "teacher_allocations"("timetableId", "membershipId", "sectionId", "subjectId");

CREATE INDEX "attendance_sessions_tenantId_date_status_idx" ON "attendance_sessions"("tenantId", "date", "status");
CREATE INDEX "attendance_sessions_tenantId_sectionId_date_idx" ON "attendance_sessions"("tenantId", "sectionId", "date");
CREATE UNIQUE INDEX "attendance_sessions_tenantId_sectionId_subjectId_date_periodNumber_key" ON "attendance_sessions"("tenantId", "sectionId", "subjectId", "date", "periodNumber");

CREATE INDEX "period_attendances_tenantId_studentId_date_idx" ON "period_attendances"("tenantId", "studentId", "date");
CREATE INDEX "period_attendances_tenantId_sectionId_date_periodNumber_idx" ON "period_attendances"("tenantId", "sectionId", "date", "periodNumber");
CREATE INDEX "period_attendances_attendanceSessionId_idx" ON "period_attendances"("attendanceSessionId");
CREATE UNIQUE INDEX "period_attendances_tenantId_studentId_date_periodNumber_subjectId_key" ON "period_attendances"("tenantId", "studentId", "date", "periodNumber", "subjectId");

CREATE INDEX "student_movements_tenantId_studentId_timestamp_idx" ON "student_movements"("tenantId", "studentId", "timestamp");
CREATE INDEX "student_movements_tenantId_timestamp_movementType_idx" ON "student_movements"("tenantId", "timestamp", "movementType");

CREATE INDEX "daily_attendance_sessions_tenantId_date_status_idx" ON "daily_attendance_sessions"("tenantId", "date", "status");
CREATE UNIQUE INDEX "daily_attendance_sessions_tenantId_sectionId_date_key" ON "daily_attendance_sessions"("tenantId", "sectionId", "date");

CREATE UNIQUE INDEX "attendance_notifications_idempotencyKey_key" ON "attendance_notifications"("idempotencyKey");
CREATE INDEX "attendance_notifications_tenantId_status_nextRetryAt_idx" ON "attendance_notifications"("tenantId", "status", "nextRetryAt");
CREATE INDEX "attendance_notifications_tenantId_studentId_createdAt_idx" ON "attendance_notifications"("tenantId", "studentId", "createdAt");

CREATE INDEX "device_sync_errors_tenantId_status_nextRetryAt_idx" ON "device_sync_errors"("tenantId", "status", "nextRetryAt");

CREATE INDEX "attendance_job_runs_jobName_startedAt_idx" ON "attendance_job_runs"("jobName", "startedAt");
CREATE INDEX "attendance_job_runs_tenantId_jobName_idx" ON "attendance_job_runs"("tenantId", "jobName");

-- AddForeignKey
ALTER TABLE "timetables" ADD CONSTRAINT "timetables_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "timetable_periods" ADD CONSTRAINT "timetable_periods_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "timetable_periods" ADD CONSTRAINT "timetable_periods_timetableId_fkey" FOREIGN KEY ("timetableId") REFERENCES "timetables"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "timetable_periods" ADD CONSTRAINT "timetable_periods_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "timetable_periods" ADD CONSTRAINT "timetable_periods_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "teacher_allocations" ADD CONSTRAINT "teacher_allocations_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "teacher_allocations" ADD CONSTRAINT "teacher_allocations_timetableId_fkey" FOREIGN KEY ("timetableId") REFERENCES "timetables"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "teacher_allocations" ADD CONSTRAINT "teacher_allocations_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "tenant_memberships"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "teacher_allocations" ADD CONSTRAINT "teacher_allocations_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "teacher_allocations" ADD CONSTRAINT "teacher_allocations_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "period_attendances" ADD CONSTRAINT "period_attendances_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "period_attendances" ADD CONSTRAINT "period_attendances_attendanceSessionId_fkey" FOREIGN KEY ("attendanceSessionId") REFERENCES "attendance_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "period_attendances" ADD CONSTRAINT "period_attendances_timetableId_fkey" FOREIGN KEY ("timetableId") REFERENCES "timetables"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "period_attendances" ADD CONSTRAINT "period_attendances_timetablePeriodId_fkey" FOREIGN KEY ("timetablePeriodId") REFERENCES "timetable_periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "period_attendances" ADD CONSTRAINT "period_attendances_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "period_attendances" ADD CONSTRAINT "period_attendances_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "period_attendances" ADD CONSTRAINT "period_attendances_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "student_movements" ADD CONSTRAINT "student_movements_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "student_movements" ADD CONSTRAINT "student_movements_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "student_movements" ADD CONSTRAINT "student_movements_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "attendance_devices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "daily_attendance_sessions" ADD CONSTRAINT "daily_attendance_sessions_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "daily_attendance_sessions" ADD CONSTRAINT "daily_attendance_sessions_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "attendance_notifications" ADD CONSTRAINT "attendance_notifications_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "attendance_notifications" ADD CONSTRAINT "attendance_notifications_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "device_sync_errors" ADD CONSTRAINT "device_sync_errors_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "device_sync_errors" ADD CONSTRAINT "device_sync_errors_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "attendance_devices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "attendance_job_runs" ADD CONSTRAINT "attendance_job_runs_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
