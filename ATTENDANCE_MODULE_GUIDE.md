# SchoolIQ Attendance Module — Operations, API & Deployment Guide

## 1. Architecture Overview
The SchoolIQ Attendance Module spans **NestJS (`schooliq-backend/src/attendance`)**, **Prisma (`schooliq-backend/prisma/schema.prisma`)**, and **Next.js (`schooliq-frontend/src/app/attendance` + `/api/attendance/[...path]`)**.

### Backend Components
- **`attendance.service.ts` / `attendance.controller.ts`**: Core daily class/section attendance, roster, staff attendance, leaves, corrections, compliance alerts, calendar/holidays, policy settings, CSV reports, and kiosk punches.
- **`timetable.service.ts`**: Timetables, period definitions (overlap validated), teacher allocations, and teacher schedules.
- **`period-attendance.service.ts`**: Period-wise roster & marking, teacher allocation enforcement, `FINALIZED` lock protection, period-to-daily aggregation, period matrix register, and subject-wise reports.
- **`finalization.service.ts`**: Hybrid state machine (`DRAFT` → `SUBMITTED` → `FINALIZED` → `REOPENED`), completeness verification, admin override, audit trail, and automatic daily finalization.
- **`device-adapters.ts` & `device-sync.service.ts`**: Vendor-agnostic `DeviceAdapter` interface (`PosiflowUSBAdapter`, `RealtimeBiometricAdapter`, `RfidBarrierAdapter`), SHA-256 minute-window idempotency, health checks, manual sync triggers, and persistent `DeviceSyncError` retry queue.
- **`movement.service.ts`**: Campus gate movement tracking (`SCHOOL_ENTRY`, `SCHOOL_EXIT`, `EARLY_DEPARTURE`, `RE_ENTRY`, `AUTHORIZED_MOVEMENT`, `EMERGENCY_EXIT`) with authorization enforcement and automatic guardian alert queuing.
- **`attendance-notification.service.ts` & `attendance-jobs.service.ts`**: Persistent `AttendanceNotification` queue with exponential backoff retries (`EmailProviderService` integration), plus 5-minute interval scheduler & manual triggers for `AUTO_FINALIZE`, `DISPATCH_NOTIFICATIONS`, `DEVICE_SYNC`, `ABSENCE_ALERT`, and `LOW_ATTENDANCE_ALERT`.
- **`attendance-analytics.service.ts`**: Multi-day trend series, class-wise comparison, predictive low-attendance risk scoring (`CRITICAL` / `AT_RISK` / `WATCHLIST`), and teacher submission tracking.
- **`attendance-qr.service.ts`**: Opaque cryptographic student QR passes (`sqiq1.<random>`), SHA-256 `qrTokenHash`, AES-256-GCM `qrTokenEncrypted`, rotation, revocation, bulk generation, verification, and printable A4 QR card HTML export.

---

## 2. REST API Reference (`/api/attendance/*` via Next.js proxy -> `/attendance/*` backend)

### Timetable & Period Attendance
- `GET /attendance/timetable/meta` — Academic sessions, classes/sections, subjects, and active teachers
- `GET /attendance/timetable` | `POST /attendance/timetable` | `PATCH /attendance/timetable/:id` | `DELETE /attendance/timetable/:id`
- `GET /attendance/timetable/section?sectionId=...` — Section timetable + teacher allocations
- `POST /attendance/timetable/periods` | `DELETE /attendance/timetable/periods/:id`
- `GET /attendance/timetable/allocations` | `POST /attendance/timetable/allocations` | `DELETE /attendance/timetable/allocations/:id`
- `GET /attendance/timetable/my-schedule` — Logged-in teacher's allocated periods
- `GET /attendance/periods/roster` | `POST /attendance/periods/mark` | `POST /attendance/periods/aggregate-daily`
- `GET /attendance/periods/register` | `GET /attendance/periods/subject-report`

### Finalization State Machine
- `GET /attendance/finalization/status?date=YYYY-MM-DD`
- `POST /attendance/finalization/submit` (`{ sectionId, date, adminOverride? }`)
- `POST /attendance/finalization/finalize` (`{ sectionId, date, adminOverride? }`)
- `POST /attendance/finalization/reopen` (`{ sectionId, date, reason }`)
- `POST /attendance/finalization/bulk-finalize` (`{ date, adminOverride? }`)
- `POST /attendance/finalization/period/:sessionId/:action` (`SUBMIT` | `FINALIZE` | `REOPEN`)

### Devices, Sync & Campus Movement
- `GET /attendance/devices` | `POST /attendance/devices` | `PATCH /attendance/devices/:id`
- `POST /attendance/devices/:id/heartbeat` | `POST /attendance/devices/:id/sync`
- `POST /attendance/devices/ingest` | `GET /attendance/devices/errors` | `POST /attendance/devices/errors/retry`
- `GET /attendance/movements` | `GET /attendance/movements/student/:studentId` | `POST /attendance/movements/record`

### Background Jobs, Notifications, Analytics & QR
- `GET /attendance/notifications` | `POST /attendance/notifications/dispatch`
- `GET /attendance/jobs` | `POST /attendance/jobs/run/:jobName`
- `GET /attendance/analytics/advanced?days=30&date=YYYY-MM-DD`
- `GET /attendance/qr/students` | `GET /attendance/qr/student/:studentId`
- `POST /attendance/qr/student/:studentId/rotate` | `POST /attendance/qr/student/:studentId/revoke`
- `POST /attendance/qr/bulk-generate` | `POST /attendance/qr/verify`
- `GET /attendance/qr/cards.html` — Printable A4 QR ID cards

---

## 3. User Guides

### Admin Guide
1. **Configure Rules**: Open `/attendance/settings` to set minimum % threshold (e.g., 75%), late cutoff, grace period, working days, **Auto-Finalization Time (IST)**, and **Subject & Period-Wise Aggregation**.
2. **Setup Timetables**: Open `/attendance/periods` -> **Timetable** tab, create an active timetable, add periods per day/section, and assign teachers to subjects.
3. **Review & Finalize**: Use `/attendance` (Register) or `/attendance/reports` (Submission Tracker) to monitor `DRAFT` -> `SUBMITTED` -> `FINALIZED` sections, bulk-finalize complete sections, or reopen finalized records with an audit reason.
4. **Manage Hardware & QR Passes**: Open `/attendance/devices` to register Posiflow USB / Realtime Pro 304 Mini / RFID gates, monitor sync health, bulk-issue QR passes, print A4 QR cards, and trigger or audit background jobs.

### Teacher Guide
1. **Daily Roll Call**: Open `/attendance`, pick date & section, mark `P` / `A` / `L`, save draft, and click **Submit** once all students are marked.
2. **Period Roll Call**: Open `/attendance/periods` -> **Period Roll Call**, select your period, mark attendance, and click **Submit & Sync Daily**.

### Device Setup Guide
- **Posiflow T-6900 USB**: Connect in keyboard-wedge HID mode on the Gate Kiosk workstation (`/attendance/kiosk`). Both admission numbers and encrypted `sqiq1.*` QR pass URLs/tokens are normalized automatically.
- **Realtime Pro 304 Mini**: Register with serial number and LAN IP/port in `/attendance/devices`. Configure terminal push webhook or use **Sync Now** / `/attendance/devices/ingest` with `adapterType: "REALTIME_PRO_304_MINI"`.

---

## 4. Environment Variables & Production Migration Checklist

### Required Environment Variables
- **Backend (`schooliq-backend/.env`)**:
  - `DATABASE_URL` & `DIRECT_URL` (PostgreSQL connection strings)
  - `JWT_SECRET` (min 16 chars; also used for token verification)
  - `DATA_ENCRYPTION_KEY` (recommended min 32 chars for AES-256-GCM student QR encryption; falls back to `BETTER_AUTH_SECRET` / `JWT_SECRET`)
  - `RESEND_API_KEY` & `RESEND_FROM_EMAIL` (optional, enables email delivery for guardian alerts)
  - `BACKEND_API_URL` in frontend container (`http://backend:4000` in Docker Compose)

### Deployment & Migration Steps
1. Run Prisma migration against production PostgreSQL:
   ```bash
   cd schooliq-backend
   npx prisma migrate deploy
   ```
2. Rebuild and restart containers:
   ```bash
   docker compose up -d --build
   ```
3. Verify health and routes:
   - `GET /attendance/finalization/status`
   - `GET /attendance/devices`
   - `GET /attendance/analytics/advanced`
