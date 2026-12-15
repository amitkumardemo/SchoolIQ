import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import {
  isoDate,
  isoDayOfWeek,
  normalizeAttendanceStatus,
  parseDateOnly,
} from './attendance-date.util.js';

const ADMIN_ROLES = new Set([
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'SCHOOL_ADMIN',
  'ADMIN',
  'ACADEMIC_COORDINATOR',
  'MASTER_ADMIN',
]);

export interface MarkPeriodAttendanceDto {
  sectionId: string;
  timetablePeriodId?: string;
  subjectId?: string;
  periodNumber?: number;
  date?: string;
  submitSession?: boolean;
  aggregateToDaily?: boolean;
  adminOverride?: boolean;
  records: Array<{
    studentId: string;
    status: string;
    remarks?: string;
    isLate?: boolean;
    lateMinutes?: number;
  }>;
}

@Injectable()
export class PeriodAttendanceService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTimetablePeriod(
    tenantId: string,
    params: {
      timetablePeriodId?: string;
      sectionId: string;
      subjectId?: string;
      periodNumber?: number;
      date: Date;
    }
  ) {
    if (params.timetablePeriodId?.trim()) {
      const period = await this.prisma.timetablePeriod.findFirst({
        where: { id: params.timetablePeriodId.trim(), tenantId },
        include: {
          subject: { select: { id: true, name: true, code: true } },
          section: { select: { id: true, name: true, class: { select: { id: true, name: true } } } },
          timetable: { select: { id: true, name: true } },
        },
      });
      if (!period) throw new NotFoundException('Timetable period not found.');
      return period;
    }

    const dayOfWeek = isoDayOfWeek(params.date);
    const activeTimetable = await this.prisma.timetable.findFirst({
      where: { tenantId, isActive: true },
      orderBy: { validFrom: 'desc' },
      select: { id: true },
    });

    if (!activeTimetable) {
      throw new NotFoundException('No active timetable found for this school.');
    }

    const period = await this.prisma.timetablePeriod.findFirst({
      where: {
        tenantId,
        timetableId: activeTimetable.id,
        sectionId: params.sectionId,
        dayOfWeek,
        ...(params.periodNumber ? { periodNumber: Number(params.periodNumber) } : {}),
        ...(params.subjectId ? { subjectId: params.subjectId } : {}),
      },
      orderBy: { periodNumber: 'asc' },
      include: {
        subject: { select: { id: true, name: true, code: true } },
        section: { select: { id: true, name: true, class: { select: { id: true, name: true } } } },
        timetable: { select: { id: true, name: true } },
      },
    });

    if (!period) {
      throw new NotFoundException(
        'No matching timetable period found for this section, date, and period.'
      );
    }

    return period;
  }

  private async assertTeacherAuthorized(
    tenantId: string,
    actor: JwtPayload,
    timetableId: string,
    sectionId: string,
    subjectId: string
  ) {
    if (ADMIN_ROLES.has((actor.role || '').toUpperCase())) return;

    const totalAllocs = await this.prisma.teacherAllocation.count({
      where: { tenantId, timetableId },
    });
    if (totalAllocs === 0) return; // No allocations configured yet for this timetable

    const membership = await this.prisma.tenantMembership.findFirst({
      where: { tenantId, userId: actor.sub, isActive: true },
      select: { id: true },
    });
    if (!membership) {
      throw new ForbiddenException('Active school staff membership is required.');
    }

    const alloc = await this.prisma.teacherAllocation.findFirst({
      where: {
        tenantId,
        timetableId,
        membershipId: membership.id,
        sectionId,
        subjectId,
      },
      select: { id: true },
    });
    if (!alloc) {
      throw new ForbiddenException(
        'You are not allocated to mark period attendance for this section and subject.'
      );
    }
  }

  async getPeriodRoster(
    tenantId: string,
    query: {
      sectionId: string;
      date?: string;
      timetablePeriodId?: string;
      periodNumber?: number;
      subjectId?: string;
    }
  ) {
    if (!query.sectionId?.trim()) {
      throw new BadRequestException('sectionId is required.');
    }
    const targetDate = parseDateOnly(query.date);
    const dayOfWeek = isoDayOfWeek(targetDate);

    // Fetch all periods for the section on that day so the UI can show a period selector
    const activeTimetable = await this.prisma.timetable.findFirst({
      where: { tenantId, isActive: true },
      orderBy: { validFrom: 'desc' },
      select: { id: true, name: true },
    });

    const dayPeriods = activeTimetable
      ? await this.prisma.timetablePeriod.findMany({
          where: {
            tenantId,
            timetableId: activeTimetable.id,
            sectionId: query.sectionId.trim(),
            dayOfWeek,
          },
          orderBy: { periodNumber: 'asc' },
          include: { subject: { select: { id: true, name: true, code: true } } },
        })
      : [];

    const students = await this.prisma.student.findMany({
      where: {
        tenantId,
        sectionId: query.sectionId.trim(),
        status: 'ACTIVE',
        recordType: 'REGULAR',
      },
      orderBy: [{ rollNo: 'asc' }, { firstName: 'asc' }],
      select: {
        id: true,
        admissionNo: true,
        rollNo: true,
        firstName: true,
        lastName: true,
        photoUrl: true,
      },
    });

    let selectedPeriod: (typeof dayPeriods)[number] | null = null;
    if (query.timetablePeriodId?.trim()) {
      selectedPeriod =
        dayPeriods.find((p) => p.id === query.timetablePeriodId?.trim()) || null;
      if (!selectedPeriod) {
        selectedPeriod = await this.prisma.timetablePeriod.findFirst({
          where: { id: query.timetablePeriodId.trim(), tenantId },
          include: { subject: { select: { id: true, name: true, code: true } } },
        });
      }
    } else if (query.periodNumber) {
      selectedPeriod =
        dayPeriods.find((p) => p.periodNumber === Number(query.periodNumber)) || null;
    } else if (dayPeriods.length > 0) {
      selectedPeriod = dayPeriods[0];
    }

    if (!selectedPeriod) {
      return {
        success: true,
        date: isoDate(targetDate),
        dayOfWeek,
        timetable: activeTimetable,
        dayPeriods,
        selectedPeriod: null,
        session: null,
        roster: students.map((s) => ({
          studentId: s.id,
          admissionNo: s.admissionNo,
          rollNo: s.rollNo || '',
          fullName: `${s.firstName} ${s.lastName || ''}`.trim(),
          photoUrl: s.photoUrl || null,
          status: null,
          remarks: '',
          isLate: false,
          lateMinutes: null,
        })),
      };
    }

    const [session, existingMarks] = await Promise.all([
      this.prisma.attendanceSession.findUnique({
        where: {
          tenantId_sectionId_subjectId_date_periodNumber: {
            tenantId,
            sectionId: selectedPeriod.sectionId,
            subjectId: selectedPeriod.subjectId,
            date: targetDate,
            periodNumber: selectedPeriod.periodNumber,
          },
        },
      }),
      this.prisma.periodAttendance.findMany({
        where: {
          tenantId,
          sectionId: selectedPeriod.sectionId,
          subjectId: selectedPeriod.subjectId,
          date: targetDate,
          periodNumber: selectedPeriod.periodNumber,
        },
      }),
    ]);

    const markByStudent = new Map(existingMarks.map((m) => [m.studentId, m]));

    return {
      success: true,
      date: isoDate(targetDate),
      dayOfWeek,
      timetable: activeTimetable,
      dayPeriods,
      selectedPeriod,
      session,
      roster: students.map((s) => {
        const mark = markByStudent.get(s.id);
        return {
          studentId: s.id,
          admissionNo: s.admissionNo,
          rollNo: s.rollNo || '',
          fullName: `${s.firstName} ${s.lastName || ''}`.trim(),
          photoUrl: s.photoUrl || null,
          status: mark?.status || null,
          remarks: mark?.remarks || '',
          isLate: mark?.isLate || false,
          lateMinutes: mark?.lateMinutes ?? null,
        };
      }),
    };
  }

  async markPeriodAttendance(
    tenantId: string,
    actor: JwtPayload,
    dto: MarkPeriodAttendanceDto
  ) {
    if (!dto.sectionId?.trim()) {
      throw new BadRequestException('sectionId is required.');
    }
    if (!Array.isArray(dto.records) || dto.records.length === 0) {
      throw new BadRequestException('At least one student attendance record is required.');
    }

    const targetDate = parseDateOnly(dto.date);
    const period = await this.resolveTimetablePeriod(tenantId, {
      timetablePeriodId: dto.timetablePeriodId,
      sectionId: dto.sectionId.trim(),
      subjectId: dto.subjectId,
      periodNumber: dto.periodNumber,
      date: targetDate,
    });

    await this.assertTeacherAuthorized(
      tenantId,
      actor,
      period.timetableId,
      period.sectionId,
      period.subjectId
    );

    const existingSession = await this.prisma.attendanceSession.findUnique({
      where: {
        tenantId_sectionId_subjectId_date_periodNumber: {
          tenantId,
          sectionId: period.sectionId,
          subjectId: period.subjectId,
          date: targetDate,
          periodNumber: period.periodNumber,
        },
      },
    });

    const isAdmin = ADMIN_ROLES.has((actor.role || '').toUpperCase());
    if (
      existingSession?.status === 'FINALIZED' &&
      !(isAdmin && dto.adminOverride)
    ) {
      throw new BadRequestException(
        'This period attendance session is FINALIZED and locked. Reopen the session before editing.'
      );
    }

    // Verify all studentIds belong to this tenant & section
    const studentIds = dto.records.map((r) => r.studentId);
    const validStudents = await this.prisma.student.findMany({
      where: {
        tenantId,
        sectionId: period.sectionId,
        id: { in: studentIds },
        status: 'ACTIVE',
      },
      select: { id: true },
    });
    const validSet = new Set(validStudents.map((s) => s.id));
    for (const id of studentIds) {
      if (!validSet.has(id)) {
        throw new BadRequestException(`Student ${id} does not belong to this section.`);
      }
    }

    const nextStatus = dto.submitSession ? 'SUBMITTED' : existingSession?.status === 'FINALIZED' ? 'FINALIZED' : 'DRAFT';
    const actorLabel = actor.name || actor.email || 'Teacher';

    const session = await this.prisma.attendanceSession.upsert({
      where: {
        tenantId_sectionId_subjectId_date_periodNumber: {
          tenantId,
          sectionId: period.sectionId,
          subjectId: period.subjectId,
          date: targetDate,
          periodNumber: period.periodNumber,
        },
      },
      update: {
        status: nextStatus as any,
        ...(dto.submitSession
          ? { submittedBy: actorLabel, submittedAt: new Date() }
          : {}),
      },
      create: {
        tenantId,
        timetableId: period.timetableId,
        timetablePeriodId: period.id,
        sectionId: period.sectionId,
        subjectId: period.subjectId,
        date: targetDate,
        periodNumber: period.periodNumber,
        status: nextStatus as any,
        ...(dto.submitSession
          ? { submittedBy: actorLabel, submittedAt: new Date() }
          : {}),
      },
    });

    const source = isAdmin ? 'ADMIN_ENTRY' : 'TEACHER_MANUAL';
    await this.prisma.$transaction(
      dto.records.map((rec) => {
        const normalized = normalizeAttendanceStatus(rec.status);
        return this.prisma.periodAttendance.upsert({
          where: {
            tenantId_studentId_date_periodNumber_subjectId: {
              tenantId,
              studentId: rec.studentId,
              date: targetDate,
              periodNumber: period.periodNumber,
              subjectId: period.subjectId,
            },
          },
          update: {
            attendanceSessionId: session.id,
            status: normalized as any,
            source: source as any,
            markedBy: actorLabel,
            remarks: rec.remarks?.trim() || null,
            isLate: Boolean(rec.isLate) || normalized === 'LATE',
            lateMinutes: rec.lateMinutes ?? null,
          },
          create: {
            tenantId,
            attendanceSessionId: session.id,
            timetableId: period.timetableId,
            timetablePeriodId: period.id,
            studentId: rec.studentId,
            sectionId: period.sectionId,
            subjectId: period.subjectId,
            date: targetDate,
            periodNumber: period.periodNumber,
            status: normalized as any,
            source: source as any,
            markedBy: actorLabel,
            remarks: rec.remarks?.trim() || null,
            isLate: Boolean(rec.isLate) || normalized === 'LATE',
            lateMinutes: rec.lateMinutes ?? null,
          },
        });
      })
    );

    let aggregation: { updatedCount: number } | null = null;
    if (dto.aggregateToDaily !== false) {
      aggregation = await this.aggregatePeriodToDaily(tenantId, actor, {
        sectionId: period.sectionId,
        date: isoDate(targetDate),
      });
    }

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'PERIOD_ATTENDANCE_MARKED',
        resource: 'AttendanceSession',
        details: {
          sessionId: session.id,
          sectionId: period.sectionId,
          subjectId: period.subjectId,
          periodNumber: period.periodNumber,
          date: isoDate(targetDate),
          count: dto.records.length,
          submitted: Boolean(dto.submitSession),
        },
      },
    });

    return {
      success: true,
      session,
      savedCount: dto.records.length,
      dailyAggregation: aggregation,
    };
  }

  /**
   * Aggregates period-level attendance into DailyAttendance for a section & date.
   * Respects manually edited or already FINALIZED daily records unless overwriteManual=true.
   */
  async aggregatePeriodToDaily(
    tenantId: string,
    actor: JwtPayload,
    params: { sectionId: string; date?: string; overwriteManual?: boolean }
  ) {
    const targetDate = parseDateOnly(params.date);
    const periodRows = await this.prisma.periodAttendance.findMany({
      where: {
        tenantId,
        sectionId: params.sectionId,
        date: targetDate,
      },
      orderBy: { periodNumber: 'asc' },
    });

    if (periodRows.length === 0) {
      return { success: true, updatedCount: 0 };
    }

    const byStudent = new Map<string, typeof periodRows>();
    for (const row of periodRows) {
      const list = byStudent.get(row.studentId) || [];
      list.push(row);
      byStudent.set(row.studentId, list);
    }

    const existingDaily = await this.prisma.dailyAttendance.findMany({
      where: {
        tenantId,
        date: targetDate,
        studentId: { in: Array.from(byStudent.keys()) },
      },
    });
    const dailyByStudent = new Map(existingDaily.map((d) => [d.studentId, d]));

    let updatedCount = 0;
    const actorLabel = actor?.name || actor?.email || 'PeriodAggregator';

    for (const [studentId, rows] of byStudent.entries()) {
      const existing = dailyByStudent.get(studentId);
      if (
        existing &&
        (existing.finalizationStatus === 'FINALIZED' ||
          (existing.isManuallyEdited && !params.overwriteManual))
      ) {
        continue;
      }

      const total = rows.length;
      const onLeaveCount = rows.filter((r) => r.status === 'ON_LEAVE').length;
      const absentCount = rows.filter((r) => r.status === 'ABSENT').length;
      const lateCount = rows.filter((r) => r.status === 'LATE').length;
      const halfDayCount = rows.filter((r) => r.status === 'HALF_DAY').length;
      const presentCount = rows.filter(
        (r) => r.status === 'PRESENT' || r.status === 'LATE'
      ).length;

      let computedStatus: 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'ON_LEAVE' =
        'PRESENT';

      if (onLeaveCount === total) {
        computedStatus = 'ON_LEAVE';
      } else if (absentCount === total) {
        computedStatus = 'ABSENT';
      } else if (
        halfDayCount > 0 ||
        (presentCount > 0 && absentCount >= Math.ceil(total / 2))
      ) {
        computedStatus = 'HALF_DAY';
      } else if (rows[0]?.status === 'LATE' || (lateCount > 0 && presentCount === lateCount)) {
        computedStatus = 'LATE';
      }

      await this.prisma.dailyAttendance.upsert({
        where: {
          tenantId_studentId_date: {
            tenantId,
            studentId,
            date: targetDate,
          },
        },
        update: {
          status: computedStatus as any,
          punchSource: 'MANUAL_TEACHER_APP',
          editedBy: actorLabel,
        },
        create: {
          tenantId,
          studentId,
          date: targetDate,
          status: computedStatus as any,
          punchSource: 'MANUAL_TEACHER_APP',
          isManuallyEdited: false,
          editedBy: actorLabel,
        },
      });
      updatedCount += 1;
    }

    return { success: true, updatedCount };
  }

  async getPeriodRegister(
    tenantId: string,
    query: { sectionId: string; date?: string }
  ) {
    if (!query.sectionId?.trim()) {
      throw new BadRequestException('sectionId is required.');
    }
    const targetDate = parseDateOnly(query.date);
    const dayOfWeek = isoDayOfWeek(targetDate);

    const activeTimetable = await this.prisma.timetable.findFirst({
      where: { tenantId, isActive: true },
      orderBy: { validFrom: 'desc' },
      select: { id: true, name: true },
    });

    const [students, periods, sessions, records] = await Promise.all([
      this.prisma.student.findMany({
        where: {
          tenantId,
          sectionId: query.sectionId.trim(),
          status: 'ACTIVE',
          recordType: 'REGULAR',
        },
        orderBy: [{ rollNo: 'asc' }, { firstName: 'asc' }],
        select: {
          id: true,
          admissionNo: true,
          rollNo: true,
          firstName: true,
          lastName: true,
        },
      }),
      activeTimetable
        ? this.prisma.timetablePeriod.findMany({
            where: {
              tenantId,
              timetableId: activeTimetable.id,
              sectionId: query.sectionId.trim(),
              dayOfWeek,
            },
            orderBy: { periodNumber: 'asc' },
            include: { subject: { select: { id: true, name: true, code: true } } },
          })
        : Promise.resolve([]),
      this.prisma.attendanceSession.findMany({
        where: {
          tenantId,
          sectionId: query.sectionId.trim(),
          date: targetDate,
        },
      }),
      this.prisma.periodAttendance.findMany({
        where: {
          tenantId,
          sectionId: query.sectionId.trim(),
          date: targetDate,
        },
      }),
    ]);

    const sessionByPeriod = new Map(
      sessions.map((s) => [`${s.periodNumber}:${s.subjectId}`, s])
    );
    const recordLookup = new Map(
      records.map((r) => [`${r.studentId}:${r.periodNumber}:${r.subjectId}`, r])
    );

    return {
      success: true,
      date: isoDate(targetDate),
      periods: periods.map((p) => {
        const sess = sessionByPeriod.get(`${p.periodNumber}:${p.subjectId}`);
        return {
          id: p.id,
          periodNumber: p.periodNumber,
          startTime: p.startTime,
          endTime: p.endTime,
          subject: p.subject,
          sessionStatus: sess?.status || 'DRAFT',
        };
      }),
      rows: students.map((s) => ({
        studentId: s.id,
        admissionNo: s.admissionNo,
        rollNo: s.rollNo || '',
        fullName: `${s.firstName} ${s.lastName || ''}`.trim(),
        periods: periods.map((p) => {
          const rec = recordLookup.get(`${s.id}:${p.periodNumber}:${p.subjectId}`);
          return {
            periodNumber: p.periodNumber,
            subjectId: p.subjectId,
            status: rec?.status || null,
            remarks: rec?.remarks || null,
          };
        }),
      })),
    };
  }

  async getSubjectReport(
    tenantId: string,
    query: { sectionId?: string; subjectId?: string; startDate?: string; endDate?: string }
  ) {
    const start = parseDateOnly(query.startDate || isoDate(new Date(Date.now() - 30 * 86400000)));
    const end = parseDateOnly(query.endDate);

    const rows = await this.prisma.periodAttendance.findMany({
      where: {
        tenantId,
        date: { gte: start, lte: end },
        ...(query.sectionId ? { sectionId: query.sectionId } : {}),
        ...(query.subjectId ? { subjectId: query.subjectId } : {}),
      },
      include: {
        subject: { select: { id: true, name: true, code: true } },
        section: { select: { id: true, name: true, class: { select: { name: true } } } },
      },
    });

    const grouped = new Map<
      string,
      {
        subjectId: string;
        subjectName: string;
        subjectCode: string;
        sectionName: string;
        className: string;
        totalMarks: number;
        present: number;
        absent: number;
        late: number;
        halfDay: number;
        onLeave: number;
        sessionKeys: Set<string>;
      }
    >();

    for (const r of rows) {
      const key = `${r.sectionId}:${r.subjectId}`;
      const entry = grouped.get(key) || {
        subjectId: r.subjectId,
        subjectName: r.subject.name,
        subjectCode: r.subject.code,
        sectionName: r.section.name,
        className: r.section.class.name,
        totalMarks: 0,
        present: 0,
        absent: 0,
        late: 0,
        halfDay: 0,
        onLeave: 0,
        sessionKeys: new Set<string>(),
      };

      entry.totalMarks += 1;
      entry.sessionKeys.add(r.attendanceSessionId);
      if (r.status === 'PRESENT') entry.present += 1;
      else if (r.status === 'ABSENT') entry.absent += 1;
      else if (r.status === 'LATE') entry.late += 1;
      else if (r.status === 'HALF_DAY') entry.halfDay += 1;
      else if (r.status === 'ON_LEAVE') entry.onLeave += 1;

      grouped.set(key, entry);
    }

    const summary = Array.from(grouped.values()).map((g) => {
      const attended = g.present + g.late + g.halfDay * 0.5;
      const rate = g.totalMarks > 0 ? Math.round((attended / g.totalMarks) * 1000) / 10 : 0;
      return {
        subjectId: g.subjectId,
        subjectName: g.subjectName,
        subjectCode: g.subjectCode,
        className: g.className,
        sectionName: g.sectionName,
        sessionsConducted: g.sessionKeys.size,
        totalMarks: g.totalMarks,
        present: g.present,
        absent: g.absent,
        late: g.late,
        halfDay: g.halfDay,
        onLeave: g.onLeave,
        attendanceRate: rate,
      };
    });

    return {
      success: true,
      startDate: isoDate(start),
      endDate: isoDate(end),
      summary,
    };
  }
}
