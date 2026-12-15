import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { addDays, isoDate, parseDateOnly, parseTimeToMinutes } from './attendance-date.util.js';
import { FinalizationService } from './finalization.service.js';
import { AttendanceNotificationService } from './attendance-notification.service.js';
import { DeviceSyncService } from './device-sync.service.js';

@Injectable()
export class AttendanceJobsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AttendanceJobsService.name);
  private tickTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly finalizationService: FinalizationService,
    private readonly notificationService: AttendanceNotificationService,
    private readonly deviceSyncService: DeviceSyncService
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV !== 'test') {
      // Run periodic maintenance every 5 minutes
      this.tickTimer = setInterval(() => {
        void this.runScheduledTick().catch((err) => {
          this.logger.error('Attendance scheduled tick failed', err);
        });
      }, 300_000);
    }
  }

  onModuleDestroy() {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  private async recordJobRun<T>(
    jobName: string,
    tenantId: string | undefined,
    runner: () => Promise<{ processedCount: number; failedCount?: number; details?: Record<string, unknown>; result: T }>
  ): Promise<T> {
    const startedAt = new Date();
    try {
      const out = await runner();
      await this.prisma.attendanceJobRun.create({
        data: {
          tenantId: tenantId || null,
          jobName,
          status: 'COMPLETED',
          processedCount: out.processedCount,
          failedCount: out.failedCount || 0,
          details: (out.details || {}) as any,
          startedAt,
          completedAt: new Date(),
        },
      });
      return out.result;
    } catch (err: unknown) {
      await this.prisma.attendanceJobRun.create({
        data: {
          tenantId: tenantId || null,
          jobName,
          status: 'FAILED',
          processedCount: 0,
          failedCount: 1,
          errorMessage: err instanceof Error ? err.message : 'Job execution error',
          startedAt,
          completedAt: new Date(),
        },
      });
      throw err;
    }
  }

  async runScheduledTick() {
    await this.runAutoAbsentJob(undefined, false);
    await this.runAutoFinalizationJob(undefined, false);
    await this.runDeviceSyncJob(undefined);
    await this.runNotificationDispatchJob(undefined);
  }

  /**
   * Automatically marks unmarked active students (and staff if enabled) as ABSENT
   * (or ON_LEAVE when an approved leave covers today) once the tenant's configured
   * autoAbsentTime has passed on a working, non-holiday day.
   */
  async runAutoAbsentJob(tenantId?: string, force = false) {
    return this.recordJobRun('AUTO_ABSENT', tenantId, async () => {
      const now = new Date();
      const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
      const nowMinutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();
      const today = parseDateOnly(isoDate(ist));
      const dayNames = [
        'Sunday',
        'Monday',
        'Tuesday',
        'Wednesday',
        'Thursday',
        'Friday',
        'Saturday',
      ];
      const todayName = dayNames[today.getUTCDay()];

      const policies = await this.prisma.attendancePolicy.findMany({
        where: tenantId
          ? { tenantId }
          : { OR: [{ autoAbsentEnabled: true }, { staffAutoAbsentEnabled: true }] },
      });

      let markedStudentCount = 0;
      let markedStaffCount = 0;
      let skippedTenants = 0;

      for (const policy of policies) {
        const workingDays = Array.isArray(policy.workingDays)
          ? (policy.workingDays as string[])
          : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

        const isWorkingDay = workingDays.includes(todayName);
        const holiday = await this.prisma.attendanceHoliday.findUnique({
          where: { tenantId_date: { tenantId: policy.tenantId, date: today } },
        });
        const isBlockedHoliday =
          !isWorkingDay ||
          Boolean(
            holiday &&
              (holiday.type === 'HOLIDAY' || holiday.type === 'WEEKLY_OFF')
          );

        if (isBlockedHoliday) {
          skippedTenants += 1;
          continue;
        }

        // Student Auto-Absent
        if (policy.autoAbsentEnabled || force) {
          let cutoffMinutes = 11 * 60;
          try {
            cutoffMinutes = parseTimeToMinutes(policy.autoAbsentTime || '11:00');
          } catch {
            cutoffMinutes = 11 * 60;
          }

          if (force || nowMinutes >= cutoffMinutes) {
            const [students, existingDaily, approvedLeaves] = await Promise.all([
              this.prisma.student.findMany({
                where: {
                  tenantId: policy.tenantId,
                  status: 'ACTIVE',
                  recordType: 'REGULAR',
                },
                select: { id: true, sectionId: true },
              }),
              this.prisma.dailyAttendance.findMany({
                where: { tenantId: policy.tenantId, date: today },
                select: { studentId: true },
              }),
              this.prisma.studentLeaveRequest.findMany({
                where: {
                  tenantId: policy.tenantId,
                  status: 'APPROVED',
                  startDate: { lte: today },
                  endDate: { gte: today },
                },
                select: { studentId: true },
              }),
            ]);

            const markedSet = new Set(existingDaily.map((d) => d.studentId));
            const leaveSet = new Set(approvedLeaves.map((l) => l.studentId));
            const unmarked = students.filter((s) => !markedSet.has(s.id));

            if (unmarked.length > 0) {
              await this.prisma.dailyAttendance.createMany({
                data: unmarked.map((s) => ({
                  tenantId: policy.tenantId,
                  studentId: s.id,
                  date: today,
                  status: leaveSet.has(s.id) ? ('ON_LEAVE' as const) : ('ABSENT' as const),
                  isManuallyEdited: false,
                  editedBy: 'AUTO_ABSENT',
                  editReason: leaveSet.has(s.id)
                    ? 'Auto-marked on approved leave'
                    : `Auto-marked absent after ${policy.autoAbsentTime || '11:00'} cutoff`,
                })),
                skipDuplicates: true,
              });
              markedStudentCount += unmarked.length;

              const touchedSections = Array.from(
                new Set(
                  unmarked
                    .map((s) => s.sectionId)
                    .filter((id): id is string => Boolean(id))
                )
              );
              for (const secId of touchedSections) {
                const [totalStudents, markedCount] = await Promise.all([
                  this.prisma.student.count({
                    where: {
                      tenantId: policy.tenantId,
                      sectionId: secId,
                      status: 'ACTIVE',
                      recordType: 'REGULAR',
                    },
                  }),
                  this.prisma.dailyAttendance.count({
                    where: {
                      tenantId: policy.tenantId,
                      date: today,
                      student: {
                        sectionId: secId,
                        status: 'ACTIVE',
                        recordType: 'REGULAR',
                      },
                    },
                  }),
                ]);
                await this.prisma.dailyAttendanceSession.upsert({
                  where: {
                    tenantId_sectionId_date: {
                      tenantId: policy.tenantId,
                      sectionId: secId,
                      date: today,
                    },
                  },
                  update: { totalStudents, markedCount },
                  create: {
                    tenantId: policy.tenantId,
                    sectionId: secId,
                    date: today,
                    status: 'DRAFT',
                    totalStudents,
                    markedCount,
                  },
                });
              }

              await this.prisma.auditLog?.create({
                data: {
                  tenantId: policy.tenantId,
                  userId: null,
                  action: 'ATTENDANCE_AUTO_ABSENT_RUN',
                  resource: 'DailyAttendance',
                  details: {
                    date: isoDate(today),
                    markedCount: unmarked.length,
                    cutoffTime: policy.autoAbsentTime || '11:00',
                  },
                },
              });

              if (policy.autoSmsAlertOnAbsence || policy.parentAlertMode !== 'OFF') {
                await this.runAbsenceAlertJob(policy.tenantId, isoDate(today));
              }
            }
          }
        }

        // Staff Auto-Absent
        if (policy.staffAutoAbsentEnabled || (force && policy.staffAutoAbsentEnabled)) {
          let staffCutoff = 10 * 60 + 30;
          try {
            staffCutoff = parseTimeToMinutes(policy.staffAutoAbsentTime || '10:30');
          } catch {
            staffCutoff = 10 * 60 + 30;
          }

          if (force || nowMinutes >= staffCutoff) {
            const memberships = await this.prisma.tenantMembership.findMany({
              where: {
                tenantId: policy.tenantId,
                isActive: true,
                role: {
                  in: [
                    'PRINCIPAL',
                    'VICE_PRINCIPAL',
                    'TEACHER',
                    'FEE_ACCOUNTANT',
                    'TRANSPORT_MANAGER',
                    'LIBRARIAN',
                    'GATE_OPERATOR',
                  ] as any,
                },
              },
              select: { id: true },
            });
            const existingStaff = await this.prisma.staffAttendance.findMany({
              where: { tenantId: policy.tenantId, date: today },
              select: { membershipId: true },
            });
            const markedStaffSet = new Set(existingStaff.map((s) => s.membershipId));
            const unmarkedStaff = memberships.filter((m) => !markedStaffSet.has(m.id));
            if (unmarkedStaff.length > 0) {
              await this.prisma.staffAttendance.createMany({
                data: unmarkedStaff.map((m) => ({
                  tenantId: policy.tenantId,
                  membershipId: m.id,
                  date: today,
                  status: 'ABSENT' as const,
                  remarks: `Auto-marked absent after ${policy.staffAutoAbsentTime || '10:30'} cutoff`,
                  markedBy: 'AUTO_ABSENT',
                })),
                skipDuplicates: true,
              });
              markedStaffCount += unmarkedStaff.length;
            }
          }
        }
      }

      const result = {
        success: true,
        date: isoDate(today),
        markedStudentCount,
        markedStaffCount,
        skippedTenants,
      };
      return {
        processedCount: markedStudentCount + markedStaffCount,
        details: result,
        result,
      };
    });
  }

  async runAutoFinalizationJob(tenantId?: string, force = true) {
    return this.recordJobRun('AUTO_FINALIZE', tenantId, async () => {
      const res = await this.finalizationService.autoFinalizePendingSessions(tenantId, force);
      return {
        processedCount: res.finalizedDailyCount + res.finalizedPeriodCount,
        details: res as unknown as Record<string, unknown>,
        result: res,
      };
    });
  }

  async runNotificationDispatchJob(tenantId?: string) {
    return this.recordJobRun('DISPATCH_NOTIFICATIONS', tenantId, async () => {
      const res = await this.notificationService.processPendingQueue(tenantId, 100);
      return {
        processedCount: res.processed,
        failedCount: res.failed,
        details: res as unknown as Record<string, unknown>,
        result: res,
      };
    });
  }

  async runDeviceSyncJob(tenantId?: string) {
    return this.recordJobRun('DEVICE_SYNC', tenantId, async () => {
      const res = await this.deviceSyncService.retryFailedSyncs(tenantId);
      return {
        processedCount: res.processed,
        failedCount: res.failed,
        details: res as unknown as Record<string, unknown>,
        result: res,
      };
    });
  }

  async runAbsenceAlertJob(tenantId?: string, dateStr?: string) {
    return this.recordJobRun('ABSENCE_ALERT', tenantId, async () => {
      const targetDate = parseDateOnly(dateStr);
      const policies = await this.prisma.attendancePolicy.findMany({
        where: {
          ...(tenantId ? { tenantId } : {}),
          autoSmsAlertOnAbsence: true,
        },
        select: { tenantId: true },
      });

      let queuedCount = 0;
      for (const p of policies) {
        const absentees = await this.prisma.dailyAttendance.findMany({
          where: {
            tenantId: p.tenantId,
            date: targetDate,
            status: 'ABSENT',
          },
          include: {
            student: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                admissionNo: true,
                section: { select: { name: true, class: { select: { name: true } } } },
              },
            },
          },
        });

        for (const row of absentees) {
          const fullName = `${row.student.firstName} ${row.student.lastName || ''}`.trim();
          const key = createHash('sha256')
            .update(`ABSENT:${p.tenantId}:${row.studentId}:${isoDate(targetDate)}`)
            .digest('hex');

          const queued = await this.notificationService.queueStudentNotification({
            tenantId: p.tenantId,
            studentId: row.studentId,
            eventType: 'ABSENT_ALERT',
            subject: `Absence Notice: ${fullName} (${isoDate(targetDate)})`,
            message: `Dear Parent, ${fullName} (Adm: ${row.student.admissionNo}, ${row.student.section.class.name}-${row.student.section.name}) was marked ABSENT on ${isoDate(targetDate)}.`,
            idempotencyKey: key,
            metadata: { date: isoDate(targetDate) },
          });
          if (queued.queued && !queued.deduplicated) queuedCount += 1;
        }
      }

      const dispatch = await this.notificationService.processPendingQueue(tenantId, 100);
      const result = {
        success: true,
        date: isoDate(targetDate),
        queuedCount,
        dispatchedCount: dispatch.sent,
      };
      return {
        processedCount: queuedCount,
        failedCount: dispatch.failed,
        details: result,
        result,
      };
    });
  }

  async runLowAttendanceAlertJob(tenantId?: string) {
    return this.recordJobRun('LOW_ATTENDANCE_ALERT', tenantId, async () => {
      const today = parseDateOnly();
      const windowStart = addDays(today, -30);
      const policies = await this.prisma.attendancePolicy.findMany({
        where: tenantId ? { tenantId } : {},
        select: { tenantId: true, minimumPercentage: true },
      });

      let flaggedCount = 0;
      let queuedCount = 0;

      for (const policy of policies) {
        const threshold = policy.minimumPercentage || 75;
        const records = await this.prisma.dailyAttendance.findMany({
          where: {
            tenantId: policy.tenantId,
            date: { gte: windowStart, lte: today },
          },
          select: { studentId: true, status: true },
        });

        const stats = new Map<string, { total: number; present: number }>();
        for (const r of records) {
          const cur = stats.get(r.studentId) || { total: 0, present: 0 };
          cur.total += 1;
          if (r.status === 'PRESENT' || r.status === 'LATE') cur.present += 1;
          else if (r.status === 'HALF_DAY') cur.present += 0.5;
          stats.set(r.studentId, cur);
        }

        const weekKey = `${today.getUTCFullYear()}-W${Math.ceil(today.getUTCDate() / 7)}-${today.getUTCMonth() + 1}`;
        for (const [studentId, s] of stats.entries()) {
          if (s.total < 5) continue;
          const pct = Math.round((s.present / s.total) * 1000) / 10;
          if (pct >= threshold) continue;
          flaggedCount += 1;

          const key = createHash('sha256')
            .update(`LOW_ATT:${policy.tenantId}:${studentId}:${weekKey}`)
            .digest('hex');

          const queued = await this.notificationService.queueStudentNotification({
            tenantId: policy.tenantId,
            studentId,
            eventType: 'LOW_ATTENDANCE_ALERT',
            subject: `Low Attendance Advisory (${pct}%)`,
            message: `Attendance has fallen to ${pct}% over the last 30 days, below the required ${threshold}% threshold.`,
            idempotencyKey: key,
            metadata: { percentage: pct, threshold },
          });
          if (queued.queued && !queued.deduplicated) queuedCount += 1;
        }
      }

      const dispatch = await this.notificationService.processPendingQueue(tenantId, 100);
      const result = {
        success: true,
        flaggedCount,
        queuedCount,
        dispatchedCount: dispatch.sent,
      };
      return {
        processedCount: flaggedCount,
        failedCount: dispatch.failed,
        details: result,
        result,
      };
    });
  }

  async listJobRuns(tenantId: string) {
    const runs = await this.prisma.attendanceJobRun.findMany({
      where: { OR: [{ tenantId }, { tenantId: null }] },
      orderBy: { startedAt: 'desc' },
      take: 50,
    });
    return { success: true, runs };
  }
}
