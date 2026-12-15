import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { JwtPayload } from '../auth/jwt.util.js';
import { TimetableService } from './timetable.service.js';
import { PeriodAttendanceService } from './period-attendance.service.js';
import { FinalizationService } from './finalization.service.js';
import {
  DeviceAdapterRegistry,
  PosiflowUSBAdapter,
  RealtimeBiometricAdapter,
} from './device-adapters.js';
import { DeviceSyncService } from './device-sync.service.js';
import { MovementService } from './movement.service.js';
import { AttendanceNotificationService } from './attendance-notification.service.js';
import {
  AttendanceQrService,
  generateStudentQrPayload,
  hashStudentQrToken,
} from './attendance-qr.service.js';
import { AttendanceAnalyticsService } from './attendance-analytics.service.js';

describe('SchoolIQ Complete Attendance Module', () => {
  const adminActor: JwtPayload = {
    sub: 'user-admin-1',
    email: 'principal@schoolA.edu',
    name: 'Principal A',
    userType: 'SCHOOL_USER',
    role: 'PRINCIPAL',
    tenantId: 'tenant-A',
    schoolCode: 'SCHA',
  };

  const teacherActor: JwtPayload = {
    sub: 'user-teacher-1',
    email: 'teacher@schoolA.edu',
    name: 'Teacher A',
    userType: 'SCHOOL_USER',
    role: 'TEACHER',
    tenantId: 'tenant-A',
    schoolCode: 'SCHA',
  };

  beforeAll(() => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key-minimum-32-chars';
  });

  // -----------------------------------------------------------------------
  // Phase 2: Timetable & Period Attendance
  // -----------------------------------------------------------------------
  describe('TimetableService & PeriodAttendanceService', () => {
    it('rejects overlapping timetable periods for the same section & day', async () => {
      const mockPrisma: any = {
        timetable: { findFirst: async () => ({ id: 'tt-1' }) },
        section: { findFirst: async () => ({ id: 'sec-1' }) },
        subject: { findFirst: async () => ({ id: 'sub-1' }) },
        timetablePeriod: {
          findMany: async () => [
            { periodNumber: 1, startTime: '08:30', endTime: '09:15' },
          ],
          upsert: async (args: any) => args.create,
        },
      };

      const service = new TimetableService(mockPrisma);

      await expect(
        service.upsertPeriod('tenant-A', {
          timetableId: 'tt-1',
          sectionId: 'sec-1',
          subjectId: 'sub-1',
          dayOfWeek: 1,
          periodNumber: 2,
          startTime: '09:00',
          endTime: '09:45',
        })
      ).rejects.toThrow(ConflictException);
    });

    it('enforces tenant isolation when timetable belongs to another school', async () => {
      const mockPrisma: any = {
        timetable: { findFirst: async () => null },
        section: { findFirst: async () => ({ id: 'sec-1' }) },
        subject: { findFirst: async () => ({ id: 'sub-1' }) },
      };

      const service = new TimetableService(mockPrisma);

      await expect(
        service.upsertPeriod('tenant-B', {
          timetableId: 'tt-from-tenant-A',
          sectionId: 'sec-1',
          subjectId: 'sub-1',
          dayOfWeek: 1,
          periodNumber: 1,
          startTime: '08:30',
          endTime: '09:15',
        })
      ).rejects.toThrow(NotFoundException);
    });

    it('blocks unallocated teacher from marking period attendance when allocations exist', async () => {
      const mockPrisma: any = {
        timetablePeriod: {
          findFirst: async () => ({
            id: 'tp-1',
            timetableId: 'tt-1',
            sectionId: 'sec-1',
            subjectId: 'sub-1',
            periodNumber: 1,
          }),
        },
        teacherAllocation: {
          count: async () => 2,
          findFirst: async () => null,
        },
        tenantMembership: {
          findFirst: async () => ({ id: 'mem-teacher-1' }),
        },
      };

      const service = new PeriodAttendanceService(mockPrisma);

      await expect(
        service.markPeriodAttendance('tenant-A', teacherActor, {
          sectionId: 'sec-1',
          timetablePeriodId: 'tp-1',
          date: '2026-12-14',
          records: [{ studentId: 'stu-1', status: 'PRESENT' }],
        })
      ).rejects.toThrow(ForbiddenException);
    });

    it('aggregates period attendance into daily status without overwriting finalized daily rows', async () => {
      const upserts: any[] = [];
      const mockPrisma: any = {
        periodAttendance: {
          findMany: async () => [
            { studentId: 'stu-1', periodNumber: 1, status: 'PRESENT' },
            { studentId: 'stu-1', periodNumber: 2, status: 'ABSENT' },
            { studentId: 'stu-2', periodNumber: 1, status: 'ABSENT' },
            { studentId: 'stu-2', periodNumber: 2, status: 'ABSENT' },
            { studentId: 'stu-3', periodNumber: 1, status: 'PRESENT' },
          ],
        },
        dailyAttendance: {
          findMany: async () => [
            { studentId: 'stu-3', finalizationStatus: 'FINALIZED', isManuallyEdited: true },
          ],
          upsert: async (args: any) => {
            upserts.push(args);
            return args.create;
          },
        },
      };

      const service = new PeriodAttendanceService(mockPrisma);
      const res = await service.aggregatePeriodToDaily('tenant-A', adminActor, {
        sectionId: 'sec-1',
        date: '2026-12-14',
      });

      expect(res.updatedCount).toBe(2);
      expect(upserts.find((u) => u.create.studentId === 'stu-1').create.status).toBe('HALF_DAY');
      expect(upserts.find((u) => u.create.studentId === 'stu-2').create.status).toBe('ABSENT');
      expect(upserts.find((u) => u.create.studentId === 'stu-3')).toBeUndefined();
    });
  });

  // -----------------------------------------------------------------------
  // Phase 3: Finalization State Machine
  // -----------------------------------------------------------------------
  describe('FinalizationService', () => {
    it('prevents submitting incomplete attendance without adminOverride', async () => {
      const mockPrisma: any = {
        section: { findFirst: async () => ({ id: 'sec-1' }) },
        student: { count: async () => 10 },
        dailyAttendance: { count: async () => 6 },
        dailyAttendanceSession: {
          upsert: async () => ({
            id: 'das-1',
            status: 'DRAFT',
            totalStudents: 10,
            markedCount: 6,
          }),
        },
      };

      const service = new FinalizationService(mockPrisma);
      await expect(
        service.submitDailySession('tenant-A', teacherActor, {
          sectionId: 'sec-1',
          date: '2026-12-14',
        })
      ).rejects.toThrow(BadRequestException);
    });

    it('transitions DRAFT -> SUBMITTED -> FINALIZED -> REOPENED with audit log', async () => {
      let currentStatus = 'DRAFT';
      const auditActions: string[] = [];

      const mockPrisma: any = {
        section: { findFirst: async () => ({ id: 'sec-1' }) },
        student: { count: async () => 5 },
        dailyAttendance: {
          count: async () => 5,
          updateMany: async () => ({ count: 5 }),
        },
        dailyAttendanceSession: {
          upsert: async () => ({
            id: 'das-1',
            status: currentStatus,
            totalStudents: 5,
            markedCount: 5,
          }),
          findUnique: async () => ({
            id: 'das-1',
            status: currentStatus,
          }),
          update: async (args: any) => {
            currentStatus = args.data.status;
            return { id: 'das-1', ...args.data };
          },
        },
        auditLog: {
          create: async (args: any) => {
            auditActions.push(args.data.action);
            return args.data;
          },
        },
      };

      const service = new FinalizationService(mockPrisma);

      const subRes = await service.submitDailySession('tenant-A', teacherActor, {
        sectionId: 'sec-1',
        date: '2026-12-14',
      });
      expect(subRes.session.status).toBe('SUBMITTED');

      const finRes = await service.finalizeDailySession('tenant-A', adminActor, {
        sectionId: 'sec-1',
        date: '2026-12-14',
      });
      expect(finRes.session.status).toBe('FINALIZED');

      // Non-admin cannot reopen
      await expect(
        service.reopenDailySession('tenant-A', teacherActor, {
          sectionId: 'sec-1',
          date: '2026-12-14',
          reason: 'Fix typo',
        })
      ).rejects.toThrow(ForbiddenException);

      // Admin can reopen with reason
      const reopenRes = await service.reopenDailySession('tenant-A', adminActor, {
        sectionId: 'sec-1',
        date: '2026-12-14',
        reason: 'Parent submitted late medical note',
      });
      expect(reopenRes.session.status).toBe('REOPENED');
      expect(auditActions).toEqual([
        'ATTENDANCE_SESSION_SUBMITTED',
        'ATTENDANCE_SESSION_FINALIZED',
        'ATTENDANCE_SESSION_REOPENED',
      ]);
    });
  });

  // -----------------------------------------------------------------------
  // Phase 4: Device Adapters & Idempotent Ingestion
  // -----------------------------------------------------------------------
  describe('Device Adapters & DeviceSyncService', () => {
    it('normalizes Posiflow USB HID keyboard-wedge QR URLs and strips control characters', () => {
      const adapter = new PosiflowUSBAdapter();
      const punch = adapter.normalizeEvent({
        code: 'https://schooliqcrm.srpskanhra.com/kiosk?token=sqiq1.abc123\r\n',
      });
      expect(punch.isQrToken).toBe(true);
      expect(punch.lookupCode).toBe('sqiq1.abc123');
      expect(punch.source).toBe('POSIFLOW_USB_SCANNER');
    });

    it('normalizes Realtime Pro 304 Mini biometric payloads', () => {
      const adapter = DeviceAdapterRegistry.resolve('REALTIME_PRO_304_MINI');
      expect(adapter).toBeInstanceOf(RealtimeBiometricAdapter);
      const punch = adapter.normalizeEvent({
        enrollNumber: 'ADM-2026-0001',
        confidenceScore: 99.4,
        inOutMode: 0,
      });
      expect(punch.lookupCode).toBe('ADM-2026-0001');
      expect(punch.direction).toBe('IN');
      expect(punch.confidenceScore).toBe(99.4);
    });

    it('enforces idempotency, rejects revoked QR tokens, and queues failures', async () => {
      const createdErrors: any[] = [];
      let existingEvent: any = null;

      const qr = generateStudentQrPayload();
      const mockPrisma: any = {
        attendanceDevice: {
          findFirst: async () => null,
          update: async () => ({}),
        },
        student: {
          findFirst: async ({ where }: any) => {
            if (where.qrTokenHash === qr.tokenHash) {
              return {
                id: 'stu-1',
                admissionNo: 'ADM-01',
                firstName: 'Aarav',
                lastName: 'Sharma',
                status: 'ACTIVE',
                qrTokenRevoked: false,
                section: { name: 'A', class: { name: 'Class 10' } },
              };
            }
            if (where.qrTokenHash === hashStudentQrToken('sqiq1.revoked-token')) {
              return {
                id: 'stu-2',
                admissionNo: 'ADM-02',
                firstName: 'Riya',
                lastName: 'Verma',
                status: 'ACTIVE',
                qrTokenRevoked: true,
                section: { name: 'A', class: { name: 'Class 10' } },
              };
            }
            return null;
          },
        },
        attendanceEvent: {
          findUnique: async () => existingEvent,
          create: async ({ data }: any) => {
            existingEvent = data;
            return data;
          },
        },
        dailyAttendance: {
          findUnique: async () => null,
          create: async ({ data }: any) => data,
        },
        attendancePolicy: { findUnique: async () => null },
        studentMovement: { create: async ({ data }: any) => data },
        deviceSyncError: {
          create: async ({ data }: any) => {
            createdErrors.push(data);
            return data;
          },
        },
      };

      const notifService = new AttendanceNotificationService(mockPrisma);
      const syncService = new DeviceSyncService(mockPrisma, notifService);

      const first = await syncService.ingestPunch('tenant-A', adminActor, {
        code: qr.rawToken,
        adapterType: 'POSIFLOW_T6900_USB',
      });
      expect(first.isDuplicate).toBe(false);

      const second = await syncService.ingestPunch('tenant-A', adminActor, {
        code: qr.rawToken,
        adapterType: 'POSIFLOW_T6900_USB',
      });
      expect(second.isDuplicate).toBe(true);

      await expect(
        syncService.ingestPunch(
          'tenant-A',
          adminActor,
          { code: 'sqiq1.revoked-token', adapterType: 'POSIFLOW_T6900_USB' },
          { queueOnFailure: true }
        )
      ).rejects.toThrow(ForbiddenException);
      expect(createdErrors).toHaveLength(1);
    });
  });

  // -----------------------------------------------------------------------
  // Phase 5: Campus Movement & Parent Notifications
  // -----------------------------------------------------------------------
  describe('MovementService', () => {
    it('requires authorizationReason for early departure and notifies guardian', async () => {
      const queuedNotifs: any[] = [];
      let movementRow: any = null;

      const mockPrisma: any = {
        student: {
          findFirst: async () => ({
            id: 'stu-1',
            admissionNo: 'ADM-01',
            firstName: 'Aarav',
            lastName: 'Sharma',
            section: { name: 'A', class: { name: 'Class 10' } },
            guardians: [{ fullName: 'Mr. Sharma', email: 'parent@example.com', phone: '9999999999' }],
          }),
        },
        studentMovement: {
          create: async ({ data }: any) => {
            movementRow = { id: 'mov-1', ...data };
            return movementRow;
          },
          update: async ({ data }: any) => {
            movementRow = { ...movementRow, ...data };
            return movementRow;
          },
        },
        attendanceNotification: {
          findUnique: async () => null,
          create: async ({ data }: any) => {
            queuedNotifs.push(data);
            return { id: 'notif-1', ...data };
          },
        },
        dailyAttendance: {
          findUnique: async () => ({ id: 'da-1', finalizationStatus: 'DRAFT' }),
          update: async ({ data }: any) => data,
        },
        auditLog: { create: async ({ data }: any) => data },
      };

      const notifService = new AttendanceNotificationService(mockPrisma);
      const movementService = new MovementService(mockPrisma, notifService);

      await expect(
        movementService.recordMovement('tenant-A', adminActor, {
          admissionNo: 'ADM-01',
          movementType: 'EARLY_DEPARTURE',
        })
      ).rejects.toThrow(BadRequestException);

      await expect(
        movementService.recordMovement('tenant-A', teacherActor, {
          admissionNo: 'ADM-01',
          movementType: 'EARLY_DEPARTURE',
          authorizationReason: 'Fever',
        })
      ).rejects.toThrow(ForbiddenException);

      const res = await movementService.recordMovement('tenant-A', adminActor, {
        admissionNo: 'ADM-01',
        movementType: 'EARLY_DEPARTURE',
        authorizationReason: 'Medical checkup with father',
      });

      expect(res.movement.guardianNotified).toBe(true);
      expect(queuedNotifs).toHaveLength(1);
      expect(queuedNotifs[0].eventType).toBe('EARLY_DEPARTURE');
    });
  });

  // -----------------------------------------------------------------------
  // Phase 8: QR Security & Phase 7: Analytics
  // -----------------------------------------------------------------------
  describe('AttendanceQrService & AttendanceAnalyticsService', () => {
    it('generates, verifies, rotates, and revokes student QR tokens', async () => {
      const initial = generateStudentQrPayload();
      let dbStudent = {
        id: 'stu-1',
        admissionNo: 'ADM-01',
        rollNo: '1',
        firstName: 'Aarav',
        lastName: 'Sharma',
        status: 'ACTIVE',
        qrTokenHash: initial.tokenHash,
        qrTokenEncrypted: initial.tokenEncrypted,
        qrTokenIssuedAt: new Date(),
        qrTokenRevoked: false,
        section: { name: 'A', class: { name: 'Class 10' } },
      };

      const mockPrisma: any = {
        student: {
          findFirst: async ({ where }: any) => {
            if (where.id === 'stu-1') return dbStudent;
            if (where.qrTokenHash === dbStudent.qrTokenHash) return dbStudent;
            return null;
          },
          update: async ({ data }: any) => {
            dbStudent = { ...dbStudent, ...data };
            return dbStudent;
          },
        },
        auditLog: { create: async ({ data }: any) => data },
      };

      const qrService = new AttendanceQrService(mockPrisma);

      const verified = await qrService.verifyQrToken('tenant-A', initial.rawToken);
      expect(verified.valid).toBe(true);
      expect(verified.student.admissionNo).toBe('ADM-01');

      await qrService.revokeStudentQr('tenant-A', 'stu-1', adminActor, 'Lost ID card');
      await expect(qrService.verifyQrToken('tenant-A', initial.rawToken)).rejects.toThrow(
        ForbiddenException
      );

      const rotated = await qrService.rotateStudentQr('tenant-A', 'stu-1', adminActor);
      expect(rotated.qrPayload).not.toBe(initial.rawToken);
      expect(rotated.qrDataUrl.startsWith('data:image/png;base64,')).toBe(true);

      const verifiedNew = await qrService.verifyQrToken('tenant-A', rotated.qrPayload);
      expect(verifiedNew.valid).toBe(true);
    });

    it('computes predictive low-attendance risk levels and submission summary', async () => {
      const today = new Date(Date.UTC(2026, 11, 14));
      const records = Array.from({ length: 10 }, (_, idx) => ({
        studentId: 'stu-risk',
        date: new Date(today.getTime() - idx * 86400000),
        status: idx < 6 ? 'ABSENT' : 'PRESENT',
        student: { sectionId: 'sec-1' },
      }));

      const mockPrisma: any = {
        attendancePolicy: { findUnique: async () => ({ minimumPercentage: 75 }) },
        section: {
          findMany: async () => [
            {
              id: 'sec-1',
              name: 'A',
              class: { id: 'cls-1', name: 'Class 10' },
              _count: { students: 1 },
            },
          ],
        },
        dailyAttendance: { findMany: async () => records },
        dailyAttendanceSession: {
          findMany: async () => [
            { sectionId: 'sec-1', status: 'SUBMITTED', submittedBy: 'Teacher A', finalizedBy: null },
          ],
        },
        attendanceSession: { findMany: async () => [] },
        student: {
          findMany: async () => [
            {
              id: 'stu-risk',
              admissionNo: 'ADM-09',
              rollNo: '9',
              firstName: 'Kabir',
              lastName: 'Mehta',
              sectionId: 'sec-1',
              section: { name: 'A', class: { name: 'Class 10' } },
            },
          ],
        },
      };

      const analytics = new AttendanceAnalyticsService(mockPrisma);
      const res = await analytics.getAdvancedAnalytics('tenant-A', {
        days: 14,
        date: '2026-12-14',
      });

      expect(res.submissionSummary.submitted).toBe(1);
      expect(res.predictiveAlerts).toHaveLength(1);
      expect(res.predictiveAlerts[0].riskLevel).toBe('CRITICAL');
      expect(res.predictiveAlerts[0].overallPct).toBe(40);
    });
  });
});
