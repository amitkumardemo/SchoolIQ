import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { isoDate, parseDateOnly, parseTimeToMinutes } from './attendance-date.util.js';

const FINALIZATION_ADMIN_ROLES = new Set([
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'SCHOOL_ADMIN',
  'ADMIN',
  'MASTER_ADMIN',
]);

@Injectable()
export class FinalizationService {
  constructor(private readonly prisma: PrismaService) {}

  private assertAdmin(actor: JwtPayload, actionLabel: string) {
    if (!FINALIZATION_ADMIN_ROLES.has((actor?.role || '').toUpperCase())) {
      throw new ForbiddenException(
        `Only Principal or School Admin can ${actionLabel}.`
      );
    }
  }

  private async ensureDailySessionRecord(
    tenantId: string,
    sectionId: string,
    targetDate: Date
  ) {
    const section = await this.prisma.section.findFirst({
      where: { id: sectionId, tenantId },
      select: { id: true },
    });
    if (!section) throw new NotFoundException('Section not found.');

    const [totalStudents, markedCount] = await Promise.all([
      this.prisma.student.count({
        where: { tenantId, sectionId, status: 'ACTIVE', recordType: 'REGULAR' },
      }),
      this.prisma.dailyAttendance.count({
        where: {
          tenantId,
          date: targetDate,
          student: { sectionId, status: 'ACTIVE', recordType: 'REGULAR' },
        },
      }),
    ]);

    const session = await this.prisma.dailyAttendanceSession.upsert({
      where: {
        tenantId_sectionId_date: { tenantId, sectionId, date: targetDate },
      },
      update: { totalStudents, markedCount },
      create: {
        tenantId,
        sectionId,
        date: targetDate,
        status: 'DRAFT',
        totalStudents,
        markedCount,
      },
    });

    return { session, totalStudents, markedCount };
  }

  async listSessionStatuses(tenantId: string, dateStr?: string) {
    const targetDate = parseDateOnly(dateStr);

    const [sections, dailySessions, periodSessions, dailyCounts] = await Promise.all([
      this.prisma.section.findMany({
        where: { tenantId },
        orderBy: [{ class: { numericGrade: 'asc' } }, { name: 'asc' }],
        include: {
          class: { select: { id: true, name: true } },
          _count: {
            select: {
              students: { where: { status: 'ACTIVE', recordType: 'REGULAR' } },
            },
          },
        },
      }),
      this.prisma.dailyAttendanceSession.findMany({
        where: { tenantId, date: targetDate },
      }),
      this.prisma.attendanceSession.findMany({
        where: { tenantId, date: targetDate },
        include: {
          section: { select: { id: true, name: true, class: { select: { name: true } } } },
          subject: { select: { id: true, name: true, code: true } },
        },
        orderBy: { periodNumber: 'asc' },
      }),
      this.prisma.dailyAttendance.findMany({
        where: { tenantId, date: targetDate },
        select: {
          student: { select: { sectionId: true } },
        },
      }),
    ]);

    const markedMap = new Map<string, number>();
    for (const row of dailyCounts) {
      const sid = row.student.sectionId;
      markedMap.set(sid, (markedMap.get(sid) || 0) + 1);
    }

    const sessionMap = new Map(dailySessions.map((s) => [s.sectionId, s]));

    return {
      success: true,
      date: isoDate(targetDate),
      dailySessions: sections.map((sec) => {
        const sess = sessionMap.get(sec.id);
        const totalStudents = sec._count.students;
        const markedCount = markedMap.get(sec.id) || 0;
        return {
          id: sess?.id || null,
          sectionId: sec.id,
          className: sec.class.name,
          sectionName: sec.name,
          date: isoDate(targetDate),
          status: sess?.status || 'DRAFT',
          totalStudents,
          markedCount,
          completenessPct:
            totalStudents > 0 ? Math.round((markedCount / totalStudents) * 100) : 100,
          submittedBy: sess?.submittedBy || null,
          submittedAt: sess?.submittedAt || null,
          finalizedBy: sess?.finalizedBy || null,
          finalizedAt: sess?.finalizedAt || null,
          reopenedBy: sess?.reopenedBy || null,
          reopenedAt: sess?.reopenedAt || null,
          reopenReason: sess?.reopenReason || null,
          autoFinalized: sess?.autoFinalized || false,
        };
      }),
      periodSessions,
    };
  }

  async submitDailySession(
    tenantId: string,
    actor: JwtPayload,
    body: { sectionId: string; date?: string; adminOverride?: boolean }
  ) {
    if (!body?.sectionId?.trim()) {
      throw new BadRequestException('sectionId is required.');
    }
    const targetDate = parseDateOnly(body.date);
    const { session, totalStudents, markedCount } =
      await this.ensureDailySessionRecord(tenantId, body.sectionId.trim(), targetDate);

    if (session.status === 'FINALIZED') {
      throw new BadRequestException(
        'Attendance session is already FINALIZED. Reopen it before submitting again.'
      );
    }

    const isAdmin = FINALIZATION_ADMIN_ROLES.has((actor?.role || '').toUpperCase());
    if (markedCount < totalStudents && !(isAdmin && body.adminOverride)) {
      throw new BadRequestException(
        `Cannot submit incomplete attendance: marked ${markedCount} of ${totalStudents} active students.`
      );
    }

    const actorLabel = actor.name || actor.email || 'Teacher';
    const now = new Date();

    const updated = await this.prisma.dailyAttendanceSession.update({
      where: { id: session.id },
      data: {
        status: 'SUBMITTED',
        submittedBy: actorLabel,
        submittedAt: now,
        totalStudents,
        markedCount,
      },
    });

    await this.prisma.dailyAttendance.updateMany({
      where: {
        tenantId,
        date: targetDate,
        student: { sectionId: body.sectionId.trim() },
      },
      data: {
        finalizationStatus: 'SUBMITTED',
        submittedBy: actorLabel,
        submittedAt: now,
      },
    });

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'ATTENDANCE_SESSION_SUBMITTED',
        resource: 'DailyAttendanceSession',
        details: {
          sessionId: updated.id,
          sectionId: body.sectionId.trim(),
          date: isoDate(targetDate),
          markedCount,
          totalStudents,
          adminOverride: Boolean(body.adminOverride),
        },
      },
    });

    return { success: true, session: updated };
  }

  async finalizeDailySession(
    tenantId: string,
    actor: JwtPayload,
    body: { sectionId: string; date?: string; adminOverride?: boolean }
  ) {
    this.assertAdmin(actor, 'finalize attendance sessions');
    if (!body?.sectionId?.trim()) {
      throw new BadRequestException('sectionId is required.');
    }

    const targetDate = parseDateOnly(body.date);
    const { session, totalStudents, markedCount } =
      await this.ensureDailySessionRecord(tenantId, body.sectionId.trim(), targetDate);

    if (session.status === 'FINALIZED') {
      return { success: true, session, alreadyFinalized: true };
    }

    if (markedCount < totalStudents && !body.adminOverride) {
      throw new BadRequestException(
        `Cannot finalize incomplete attendance (${markedCount}/${totalStudents} marked). Pass adminOverride=true to override.`
      );
    }

    const actorLabel = actor.name || actor.email || 'Admin';
    const now = new Date();

    const updated = await this.prisma.dailyAttendanceSession.update({
      where: { id: session.id },
      data: {
        status: 'FINALIZED',
        submittedBy: session.submittedBy || actorLabel,
        submittedAt: session.submittedAt || now,
        finalizedBy: actorLabel,
        finalizedAt: now,
        autoFinalized: false,
        totalStudents,
        markedCount,
      },
    });

    await this.prisma.dailyAttendance.updateMany({
      where: {
        tenantId,
        date: targetDate,
        student: { sectionId: body.sectionId.trim() },
      },
      data: {
        finalizationStatus: 'FINALIZED',
        finalizedBy: actorLabel,
        finalizedAt: now,
      },
    });

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'ATTENDANCE_SESSION_FINALIZED',
        resource: 'DailyAttendanceSession',
        details: {
          sessionId: updated.id,
          sectionId: body.sectionId.trim(),
          date: isoDate(targetDate),
          markedCount,
          totalStudents,
          adminOverride: Boolean(body.adminOverride),
        },
      },
    });

    return { success: true, session: updated };
  }

  async reopenDailySession(
    tenantId: string,
    actor: JwtPayload,
    body: { sectionId: string; date?: string; reason: string }
  ) {
    this.assertAdmin(actor, 'reopen finalized attendance sessions');
    if (!body?.sectionId?.trim()) {
      throw new BadRequestException('sectionId is required.');
    }
    const reason = (body?.reason || '').trim();
    if (!reason) {
      throw new BadRequestException('A reopen reason is required for audit compliance.');
    }

    const targetDate = parseDateOnly(body.date);
    const session = await this.prisma.dailyAttendanceSession.findUnique({
      where: {
        tenantId_sectionId_date: {
          tenantId,
          sectionId: body.sectionId.trim(),
          date: targetDate,
        },
      },
    });
    if (!session) {
      throw new NotFoundException('Attendance session not found for this section and date.');
    }
    if (session.status !== 'FINALIZED') {
      throw new BadRequestException(
        `Only FINALIZED sessions can be reopened (current status: ${session.status}).`
      );
    }

    const actorLabel = actor.name || actor.email || 'Admin';
    const now = new Date();

    const updated = await this.prisma.dailyAttendanceSession.update({
      where: { id: session.id },
      data: {
        status: 'REOPENED',
        reopenedBy: actorLabel,
        reopenedAt: now,
        reopenReason: reason,
      },
    });

    await this.prisma.dailyAttendance.updateMany({
      where: {
        tenantId,
        date: targetDate,
        student: { sectionId: body.sectionId.trim() },
      },
      data: {
        finalizationStatus: 'REOPENED',
        reopenedBy: actorLabel,
        reopenedAt: now,
        reopenReason: reason,
      },
    });

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'ATTENDANCE_SESSION_REOPENED',
        resource: 'DailyAttendanceSession',
        details: {
          sessionId: updated.id,
          sectionId: body.sectionId.trim(),
          date: isoDate(targetDate),
          reason,
        },
      },
    });

    return { success: true, session: updated };
  }

  async bulkFinalizeDate(
    tenantId: string,
    actor: JwtPayload,
    body: { date?: string; adminOverride?: boolean }
  ) {
    this.assertAdmin(actor, 'bulk finalize attendance sessions');
    const targetDate = parseDateOnly(body?.date);
    const statusList = await this.listSessionStatuses(tenantId, isoDate(targetDate));

    const finalized: string[] = [];
    const skipped: Array<{ sectionId: string; reason: string }> = [];

    for (const sec of statusList.dailySessions) {
      if (sec.status === 'FINALIZED') continue;
      if (sec.markedCount < sec.totalStudents && !body?.adminOverride) {
        skipped.push({
          sectionId: sec.sectionId,
          reason: `Incomplete (${sec.markedCount}/${sec.totalStudents})`,
        });
        continue;
      }
      await this.finalizeDailySession(tenantId, actor, {
        sectionId: sec.sectionId,
        date: isoDate(targetDate),
        adminOverride: Boolean(body?.adminOverride),
      });
      finalized.push(sec.sectionId);
    }

    return {
      success: true,
      date: isoDate(targetDate),
      finalizedCount: finalized.length,
      skipped,
    };
  }

  async transitionPeriodSession(
    tenantId: string,
    actor: JwtPayload,
    sessionId: string,
    action: 'SUBMIT' | 'FINALIZE' | 'REOPEN',
    reason?: string
  ) {
    const session = await this.prisma.attendanceSession.findFirst({
      where: { id: sessionId, tenantId },
    });
    if (!session) throw new NotFoundException('Period attendance session not found.');

    const actorLabel = actor.name || actor.email || 'User';
    const now = new Date();

    if (action === 'SUBMIT') {
      if (session.status === 'FINALIZED') {
        throw new BadRequestException('Period session is FINALIZED.');
      }
      const updated = await this.prisma.attendanceSession.update({
        where: { id: session.id },
        data: { status: 'SUBMITTED', submittedBy: actorLabel, submittedAt: now },
      });
      return { success: true, session: updated };
    }

    if (action === 'FINALIZE') {
      this.assertAdmin(actor, 'finalize period attendance');
      const updated = await this.prisma.attendanceSession.update({
        where: { id: session.id },
        data: {
          status: 'FINALIZED',
          submittedBy: session.submittedBy || actorLabel,
          submittedAt: session.submittedAt || now,
          finalizedBy: actorLabel,
          finalizedAt: now,
        },
      });
      return { success: true, session: updated };
    }

    this.assertAdmin(actor, 'reopen period attendance');
    const cleanReason = (reason || '').trim();
    if (!cleanReason) {
      throw new BadRequestException('Reopen reason is required.');
    }
    const updated = await this.prisma.attendanceSession.update({
      where: { id: session.id },
      data: {
        status: 'REOPENED',
        reopenedBy: actorLabel,
        reopenedAt: now,
        reopenReason: cleanReason,
      },
    });
    return { success: true, session: updated };
  }

  /**
   * Automatic finalization scheduler helper.
   * Finalizes all SUBMITTED daily & period sessions once the tenant's autoFinalizeTime has passed.
   */
  async autoFinalizePendingSessions(tenantId?: string, force = false) {
    const now = new Date();
    const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
    const nowMinutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();
    const today = parseDateOnly(isoDate(ist));

    const policies = await this.prisma.attendancePolicy.findMany({
      where: tenantId ? { tenantId } : {},
      select: { tenantId: true, autoFinalizeTime: true },
    });

    let finalizedDailyCount = 0;
    let finalizedPeriodCount = 0;

    for (const policy of policies) {
      let cutoffMinutes = 18 * 60;
      try {
        cutoffMinutes = parseTimeToMinutes(policy.autoFinalizeTime || '18:00');
      } catch {
        cutoffMinutes = 18 * 60;
      }

      if (!force && nowMinutes < cutoffMinutes) {
        continue;
      }

      const [dailyRes, periodRes] = await Promise.all([
        this.prisma.dailyAttendanceSession.updateMany({
          where: {
            tenantId: policy.tenantId,
            date: today,
            status: 'SUBMITTED',
          },
          data: {
            status: 'FINALIZED',
            finalizedBy: 'AUTO_FINALIZER',
            finalizedAt: now,
            autoFinalized: true,
          },
        }),
        this.prisma.attendanceSession.updateMany({
          where: {
            tenantId: policy.tenantId,
            date: today,
            status: 'SUBMITTED',
          },
          data: {
            status: 'FINALIZED',
            finalizedBy: 'AUTO_FINALIZER',
            finalizedAt: now,
          },
        }),
      ]);

      if (dailyRes.count > 0) {
        await this.prisma.dailyAttendance.updateMany({
          where: {
            tenantId: policy.tenantId,
            date: today,
            finalizationStatus: 'SUBMITTED',
          },
          data: {
            finalizationStatus: 'FINALIZED',
            finalizedBy: 'AUTO_FINALIZER',
            finalizedAt: now,
          },
        });
      }

      if (dailyRes.count > 0 || periodRes.count > 0) {
        await this.prisma.auditLog?.create({
          data: {
            tenantId: policy.tenantId,
            userId: null,
            action: 'ATTENDANCE_AUTO_FINALIZED',
            resource: 'DailyAttendanceSession',
            details: {
              date: isoDate(today),
              dailySessionsFinalized: dailyRes.count,
              periodSessionsFinalized: periodRes.count,
            },
          },
        });
      }

      finalizedDailyCount += dailyRes.count;
      finalizedPeriodCount += periodRes.count;
    }

    return {
      success: true,
      date: isoDate(today),
      finalizedDailyCount,
      finalizedPeriodCount,
    };
  }
}
