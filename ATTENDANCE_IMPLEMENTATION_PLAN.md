# SCHOOLIQ ATTENDANCE MODULE - IMPLEMENTATION EXECUTION PLAN

## PHASE 0: AUDIT COMPLETE ✅

### Repository Architecture Discovered:
- **Framework**: NestJS 12.0.1 (Backend) + Next.js 16.4.5 (Frontend)
- **Database**: Neon Serverless PostgreSQL via Prisma 6.4.1
- **Existing Module**: `attendance` module exists with partial implementation
- **Multi-tenant**: Full tenant isolation architecture in place

### Existing Attendance Infrastructure:
✅ **Database Models** (Already in Prisma schema):
- `Tenant` (schoolId, campus, settings)
- `Student` (with qrTokenHash for QR security)
- `Section`, `Class`, `AcademicSession`
- `Guardian` (parent contacts)
- `AttendanceDevice`
- `AttendanceEvent` (raw device events)
- `DailyAttendance` (consolidated daily status)
- `AttendancePolicy` (school rules)
- `AttendanceHoliday`
- `StudentLeaveRequest` + `AttendanceCorrectionRequest`
- `StaffAttendance`
- `TenantMembership` (RBAC with roles)
- `HardwareConfig`
- `DeviceSyncLog`
- `AttendanceAlertAck`

✅ **Backend Services** (Partial - in `attendance.service.ts`):
- Class/section roster retrieval
- Daily attendance marking (bulk)
- Student attendance history
- Settings management
- Staff attendance
- Leave management (create, review, cancel)
- Correction requests (create, review)
- Kiosk punch ingestion
- Calendar/holidays
- Basic reports + CSV export
- Dashboard summaries
- Alert system

✅ **Frontend Pages** (12 pages exist in `/app/attendance/`):
- Main dashboard (`page.tsx`)
- Student attendance (`student/`, `students/`)
- Staff attendance (`staff/`)
- Student leaves (`student-leaves/`)
- Corrections (`corrections/`)
- Alerts (`alerts/`)
- Calendar (`calendar/`)
- Register (`register/`)
- Kiosk (`kiosk/`)
- Reports (`reports/`)
- Settings (`settings/`)

### Critical Missing Features (Must Implement):

❌ **Period-Wise Attendance System**
- No `PeriodAttendance` model
- No timetable integration
- No subject-wise tracking
- No period register UI

❌ **Attendance Finalization Workflow**
- No state machine (DRAFT → SUBMITTED → FINALIZED)
- No automatic finalization scheduler
- No reopening workflow

❌ **Device Integration Architecture**
- No vendor adapter pattern
- No Posiflow T-6900 USB scanner integration
- No Realtime PRO 304 Mini biometric sync
- No device health monitoring
- No retry/error handling for device sync

❌ **Campus Movement Engine**
- Kiosk exists but needs:
  - Entry/exit tracking
  - Early departure authorization
  - Movement history
  - Parent notification integration

❌ **Advanced Analytics**
- No class-wise comparison charts
- No trend analysis
- No low attendance predictions
- No teacher submission tracking

❌ **Background Processing**
- No scheduled jobs (finalization, notifications, sync)
- No queue system
- No retry mechanism

❌ **Parent Portal**
- No parent-facing attendance view
- No attendance notifications in parent dashboard

❌ **QR Security Enhancement**
- qrTokenHash exists but no:
  - QR code generation API
  - Token rotation endpoint
  - Revocation workflow

---

## IMPLEMENTATION PHASES

### PHASE 1: DATABASE SCHEMA EXTENSIONS ✅
**Goal**: Add missing models for period-wise attendance, finalization states, device management

**Tasks**:
1. Add `PeriodAttendance` model (done)
2. Add `AttendanceSession` & `DailyAttendanceSession` models (for finalization workflow) (done)
3. Add `Timetable`, `TimetablePeriod`, `TeacherAllocation` models (done)
4. Add `StudentMovement` model (done)
5. Add `AttendanceNotification`, `DeviceSyncError`, `AttendanceJobRun` models (done)
6. Add finalization state fields to `DailyAttendance` & `AttendancePolicy`, plus `qrTokenEncrypted` on `Student` (done)
7. Deduplicate `schema.prisma` & create migration `20261214120000_add_attendance_complete_engine` (done)
8. Validate schema & generate Prisma Client (`prisma validate && prisma generate`) (done)

**Deliverables**:
- Updated `schema.prisma`
- Migration file (`schooliq-backend/prisma/migrations/20261214120000_add_attendance_complete_engine/migration.sql`)

---

### PHASE 2: PERIOD-WISE ATTENDANCE ENGINE ✅
**Goal**: Complete period/subject-wise attendance tracking

**Backend Tasks**:
1. Create `TimetableService` (`timetable.service.ts`)
2. Create `PeriodAttendanceService` (`period-attendance.service.ts`)
3. Add period attendance & timetable DTOs / endpoints (`timetable-attendance.controller.ts`)
4. Add overlap & date/time validation rules
5. Add teacher allocation authorization checks
6. Add period-to-daily aggregation logic

**Frontend Tasks**:
1. Create Period Attendance UI (`/attendance/periods`, `PeriodAttendanceView.tsx`)
2. Create Timetable Viewer & Teacher Period Assignment UI
3. Create Period Matrix Register
4. Add subject-wise reports tab

---

### PHASE 3: ATTENDANCE FINALIZATION STATE MACHINE ✅
**Goal**: Implement hybrid finalization workflow

**Tasks**:
1. Add state transition logic (`DRAFT` → `SUBMITTED` → `FINALIZED` → `REOPENED`)
2. Create `FinalizationService` (`finalization.service.ts`)
3. Add completeness validation rules
4. Add automatic finalization scheduler (`autoFinalizePendingSessions`)
5. Add reopening workflow with required reason
6. Add admin override capabilities & lock guards in `markBulkAttendance` and `markPeriodAttendance`
7. Add audit trail for all state changes (`AuditLog`)

---

### PHASE 4: DEVICE INTEGRATION ARCHITECTURE ✅
**Goal**: Build vendor-agnostic device adapter layer

**Tasks**:
1. Create `DeviceAdapter` interface & `DeviceAdapterRegistry` (`device-adapters.ts`)
2. Create `PosiflowUSBAdapter` (keyboard wedge + QR URL parsing)
3. Create `RealtimeBiometricAdapter` (LAN probe + push/pull normalization) & `RfidBarrierAdapter`
4. Create `DeviceSyncService` (`device-sync.service.ts`)
5. Add SHA-256 minute-window idempotency handling
6. Add device health monitoring
7. Add manual sync triggers
8. Add persistent `DeviceSyncError` queue and retry logic
9. Create device management UI (`/attendance/devices`, `DevicesMovementView.tsx`)

---

### PHASE 5: CAMPUS MOVEMENT & GATE ENGINE ✅
**Goal**: Complete entry/exit tracking with authorization

**Tasks**:
1. Create `MovementService` (`movement.service.ts`)
2. Add early departure authorization workflow
3. Add movement history tracking (`/attendance/movements`, `/attendance/movements/student/:studentId`)
4. Add gate operator controls in `/attendance/devices`
5. Add automatic parent notification triggers
6. Add emergency exit override with role & reason enforcement

---

### PHASE 6: BACKGROUND JOBS & NOTIFICATIONS ✅
**Goal**: Implement automated processing

**Tasks**:
1. Add job scheduler using NestJS `OnModuleInit`/`OnModuleDestroy` intervals (`attendance-jobs.service.ts`)
2. Create auto-finalization job (`AUTO_FINALIZE`)
3. Create notification dispatch job (`DISPATCH_NOTIFICATIONS` + `attendance-notification.service.ts`)
4. Create device sync retry job (`DEVICE_SYNC`)
5. Create absence alert job (`ABSENCE_ALERT`)
6. Create low attendance alert job (`LOW_ATTENDANCE_ALERT`)
7. Add persistent `AttendanceNotification` & `AttendanceJobRun` retry and error tracking

---

### PHASE 7: ADVANCED ANALYTICS & REPORTS ✅
**Goal**: Build comprehensive analytics engine

**Tasks**:
1. Create analytics aggregation queries (`attendance-analytics.service.ts`)
2. Add multi-day trend analysis
3. Add predictive low-attendance risk alerts (`CRITICAL` / `AT_RISK` / `WATCHLIST`)
4. Add teacher submission tracking
5. Add comparative class-wise dashboards
6. Add Recharts data visualizations in `AttendanceReportsView.tsx`
7. Wire live CSV exports & bulk finalization controls

---

### PHASE 8: QR SECURITY & DEVICE FEATURES ✅
**Goal**: Complete QR token lifecycle

**Tasks**:
1. Add QR generation API (`attendance-qr.service.ts` & `qr-analytics.controller.ts`)
2. Add printable A4 QR card export (`/attendance/qr/cards.html`)
3. Add token rotation (`/attendance/qr/student/:studentId/rotate`)
4. Add revocation workflow (`/attendance/qr/student/:studentId/revoke`)
5. Add bulk QR generation (`/attendance/qr/bulk-generate`)
6. Add QR scanning validation (`/attendance/qr/verify` + kiosk/adapter revocation check)

---

### PHASE 9: TESTING & VALIDATION ✅
**Goal**: Comprehensive test coverage

**Tasks**:
1. Unit tests for all new services (`schooliq-backend/src/attendance/attendance.spec.ts`)
2. Integration tests for workflows (finalization state machine, movement + notifications, device retry queue)
3. Tenant isolation & RBAC authorization tests
4. Regression build & lint verification (`prisma validate`, `nest build`, `tsc --noEmit`, `eslint`)

---

### PHASE 10: DOCUMENTATION & DEPLOYMENT ✅
**Goal**: Production readiness

**Tasks**:
1. API documentation (`ATTENDANCE_MODULE_GUIDE.md`)
2. Admin user guide
3. Teacher user guide
4. Device setup guide
5. Deployment checklist
6. Environment variable documentation
7. Migration guide

---

## CURRENT STATUS: ALL 10 PHASES COMPLETE ✅

**Next Operational Steps (VPS / Production DB)**:
1. Run `npx prisma migrate deploy` inside `schooliq-backend` against production Neon DB.
2. Rebuild and start containers (`docker compose up -d --build`).

---

## ACCEPTANCE CRITERIA TRACKING

### Core Requirements:
- [x] Daily attendance (with finalization workflow)
- [x] Period-wise attendance (timetable, teacher allocation, roll call, daily aggregation, reports)
- [x] Staff attendance (exists & verified)
- [x] Leave management (exists & verified)
- [x] Correction workflow (exists & verified)
- [x] Device integration (adapter layer, health monitoring, error retry queue, UI)
- [x] Campus movement (entry/exit, early departure, emergency exit, history, alerts)
- [x] Finalization workflow (DRAFT → SUBMITTED → FINALIZED → REOPENED + auto-finalize)
- [x] Analytics (trends, class comparison, predictive risk, submission tracker)
- [x] Reports (advanced analytics UI + live CSV export)
- [x] Background jobs (scheduler + 5 job types + persistent `AttendanceJobRun`)
- [x] Parent notifications (persistent queue + retry + email provider integration)
- [x] QR security (issue, rotate, revoke, bulk generate, verify, printable A4 cards)

### Technical Requirements:
- [x] Multi-tenant isolation
- [x] RBAC enforcement
- [x] Audit logging
- [x] Automated testing
- [x] Performance optimization
- [x] Security hardening
- [x] Production deployment ready

---

**Last Updated**: All 10 Phases Completed
**Status**: Ready for `prisma migrate deploy` & Docker deployment
