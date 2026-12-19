import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { EmailProviderService } from '../notifications/email-provider.service.js';

function parseDateOnly(raw?: string): Date {
  const s = (raw || '').trim();
  if (!s) {
    // Use IST (UTC+05:30) current calendar date
    const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
    return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()));
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!match) {
    throw new BadRequestException('Invalid date format. Expected YYYY-MM-DD.');
  }
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

function parseMonth(raw?: string): { year: number; month: number; start: Date; end: Date } {
  const now = new Date();
  const s = (raw || '').trim();
  const match = /^(\d{4})-(\d{2})$/.exec(s);
  if (!match) {
    return {
      year: now.getUTCFullYear(),
      month: now.getUTCMonth() + 1,
      start: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)),
      end: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)),
    };
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) {
    throw new BadRequestException('Invalid month. Expected YYYY-MM.');
  }
  return {
    year,
    month,
    start: new Date(Date.UTC(year, month - 1, 1)),
    end: new Date(Date.UTC(year, month, 1)),
  };
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * 24 * 60 * 60 * 1000);
}

const STATUS_LABEL: Record<string, string> = {
  PRESENT: 'Present',
  ABSENT: 'Absent',
  LATE: 'Late',
  HALF_DAY: 'Half Day',
  ON_LEAVE: 'On Leave',
};

const STATUS_ENUM: Record<string, string> = {
  Present: 'PRESENT',
  Absent: 'ABSENT',
  Late: 'LATE',
  'Half Day': 'HALF_DAY',
  'On Leave': 'ON_LEAVE',
};

const LEAVE_STATUS_LABEL: Record<string, string> = {
  PENDING: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
};

const CORRECTION_STATUS_LABEL: Record<string, string> = {
  PENDING: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
};

const STAFF_ROLES = [
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'TEACHER',
  'FEE_ACCOUNTANT',
  'TRANSPORT_MANAGER',
  'LIBRARIAN',
  'GATE_OPERATOR',
] as const;

const ROLE_LABEL: Record<string, string> = {
  PRINCIPAL: 'Principal Office',
  VICE_PRINCIPAL: 'Vice Principal Office',
  TEACHER: 'Academic Faculty',
  FEE_ACCOUNTANT: 'Accounts & Finance',
  TRANSPORT_MANAGER: 'Transport Department',
  LIBRARIAN: 'Library',
  GATE_OPERATOR: 'Security & Gate',
};

function statusLabel(raw: string | null | undefined): string {
  if (!raw) return 'Not Marked';
  return STATUS_LABEL[raw] || 'Not Marked';
}

function statusEnum(raw: string | null | undefined): string {
  const key = String(raw || '').trim();
  if (STATUS_ENUM[key]) return STATUS_ENUM[key];
  const upper = key.toUpperCase().replace(/\s+/g, '_');
  return STATUS_LABEL[upper] ? upper : 'PRESENT';
}

function employeeCode(membershipId: string): string {
  return `EMP-${membershipId.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
}

function departmentFor(role: string, designation?: string | null): string {
  const clean = (designation || '').trim();
  if (clean) return clean;
  return ROLE_LABEL[role] || 'Administration';
}

function businessDaysBetween(start: Date, end: Date): number {
  if (end.getTime() < start.getTime()) return 0;
  let count = 0;
  for (let d = start; d.getTime() <= end.getTime(); d = addDays(d, 1)) {
    if (d.getUTCDay() !== 0) count += 1;
  }
  return count;
}

function isSunday(d: Date): boolean {
  return d.getUTCDay() === 0;
}

@Injectable()
export class AttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly emailProvider?: EmailProviderService
  ) {}

  private async sendStaffAttendanceEmail(params: {
    tenantId: string;
    recipientEmail: string;
    recipientName: string;
    employeeId: string;
    date: string;
    status: string;
    direction?: 'IN' | 'OUT';
    checkInTime?: string | null;
    checkOutTime?: string | null;
    workMinutes?: number | null;
    sourceLabel: string;
  }): Promise<void> {
    if (!this.emailProvider || !params.recipientEmail) return;
    try {
      const tenant = await this.prisma.tenant
        .findUnique({ where: { id: params.tenantId }, select: { name: true } })
        .catch(() => null);
      const schoolName = tenant?.name || 'ANVAYROBO SchoolIQ';
      const actionTitle =
        params.direction === 'OUT'
          ? 'Check-Out Marked'
          : params.direction === 'IN'
          ? 'Check-In Marked'
          : `Attendance Marked (${params.status})`;
      const workHrs =
        typeof params.workMinutes === 'number' && params.workMinutes > 0
          ? `${Math.floor(params.workMinutes / 60)} hrs ${params.workMinutes % 60} mins`
          : null;

      const html = `
<div style="font-family:Arial,sans-serif;max-width:560px;margin:20px auto;border:1px solid #E2E8F0;border-radius:14px;overflow:hidden;background:#ffffff;">
  <div style="background:#081B4B;padding:18px 22px;color:#ffffff;">
    <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;color:#19D3AE;text-transform:uppercase;">${schoolName}</div>
    <h2 style="margin:4px 0 0;font-size:18px;">${actionTitle}</h2>
  </div>
  <div style="padding:20px 22px;font-size:13px;color:#1E293B;line-height:1.6;">
    <p style="margin:0 0 12px;">Dear <strong>${params.recipientName}</strong>,</p>
    <p style="margin:0 0 14px;">Your staff attendance has been recorded with the following details:</p>
    <table style="width:100%;border-collapse:collapse;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;">
      <tr><td style="padding:8px 12px;color:#64748B;">Employee ID</td><td style="padding:8px 12px;font-weight:700;font-family:monospace;">${params.employeeId}</td></tr>
      <tr><td style="padding:8px 12px;color:#64748B;">Date</td><td style="padding:8px 12px;font-weight:600;">${params.date}</td></tr>
      <tr><td style="padding:8px 12px;color:#64748B;">Status</td><td style="padding:8px 12px;font-weight:700;color:#059669;">${params.status}</td></tr>
      ${params.checkInTime ? `<tr><td style="padding:8px 12px;color:#64748B;">Check-In</td><td style="padding:8px 12px;font-weight:600;">${params.checkInTime}</td></tr>` : ''}
      ${params.checkOutTime ? `<tr><td style="padding:8px 12px;color:#64748B;">Check-Out</td><td style="padding:8px 12px;font-weight:600;">${params.checkOutTime}</td></tr>` : ''}
      ${workHrs ? `<tr><td style="padding:8px 12px;color:#64748B;">Work Duration</td><td style="padding:8px 12px;font-weight:600;">${workHrs}</td></tr>` : ''}
      <tr><td style="padding:8px 12px;color:#64748B;">Source</td><td style="padding:8px 12px;">${params.sourceLabel}</td></tr>
    </table>
  </div>
  <div style="padding:12px 22px;background:#F8FAFC;border-top:1px solid #E2E8F0;font-size:11px;color:#64748B;text-align:center;">
    Automated Attendance Confirmation · ${schoolName}
  </div>
</div>`.trim();

      await this.emailProvider.sendEmail({
        to: params.recipientEmail,
        subject: `${schoolName}: ${actionTitle} (${params.date})`,
        html,
      });
    } catch {
      // Never block attendance marking if email fails
    }
  }

  // -----------------------------------------------------------------------
  // Classes / roster / marking / summary (existing academic core)
  // -----------------------------------------------------------------------

  async getClassesAndSections(tenantId: string) {
    const classes = await this.prisma.class.findMany({
      where: { tenantId },
      orderBy: [{ numericGrade: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        sections: {
          orderBy: { name: 'asc' },
          select: {
            id: true,
            name: true,
            _count: { select: { students: true } },
          },
        },
      },
    });
    return { success: true, classes };
  }

  async getRoster(tenantId: string, sectionId: string, dateStr?: string) {
    const cleanSectionId = (sectionId || '').trim();
    if (!cleanSectionId) {
      throw new BadRequestException('sectionId is required.');
    }

    const section = await this.prisma.section.findFirst({
      where: { id: cleanSectionId, class: { tenantId } },
      select: {
        id: true,
        name: true,
        class: { select: { id: true, name: true } },
      },
    });
    if (!section) {
      throw new NotFoundException('Section not found for this school.');
    }

    const targetDate = parseDateOnly(dateStr);

    const students = await this.prisma.student.findMany({
      where: { tenantId, sectionId: cleanSectionId, status: 'ACTIVE' },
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

    const studentIds = students.map((s) => s.id);
    const [existing, dailySession] = await Promise.all([
      studentIds.length
        ? this.prisma.dailyAttendance.findMany({
            where: {
              tenantId,
              date: targetDate,
              studentId: { in: studentIds },
            },
            select: {
              studentId: true,
              status: true,
              editReason: true,
              editedBy: true,
              updatedAt: true,
            },
          })
        : Promise.resolve([]),
      this.prisma.dailyAttendanceSession.findUnique({
        where: {
          tenantId_sectionId_date: {
            tenantId,
            sectionId: cleanSectionId,
            date: targetDate,
          },
        },
      }),
    ]);

    const recordMap = new Map(existing.map((r) => [r.studentId, r]));

    const roster = students.map((s) => {
      const rec = recordMap.get(s.id);
      return {
        studentId: s.id,
        admissionNo: s.admissionNo,
        rollNo: s.rollNo || '',
        fullName: `${s.firstName} ${s.lastName || ''}`.trim(),
        photoUrl: s.photoUrl || null,
        status: rec?.status || null,
        remarks: rec?.editReason || '',
        editedBy: rec?.editedBy || null,
      };
    });

    return {
      success: true,
      date: isoDate(targetDate),
      section: {
        id: section.id,
        name: section.name,
        className: section.class.name,
      },
      session: dailySession || {
        status: 'DRAFT',
        totalStudents: students.length,
        markedCount: existing.length,
      },
      roster,
    };
  }

  async markBulkAttendance(
    tenantId: string,
    actor: JwtPayload,
    body: {
      sectionId?: string;
      date?: string;
      adminOverride?: boolean;
      records?: Array<{ studentId: string; status: string; remarks?: string }>;
    }
  ) {
    const cleanSectionId = (body?.sectionId || '').trim();
    if (!cleanSectionId) {
      throw new BadRequestException('sectionId is required.');
    }
    if (!Array.isArray(body?.records) || body.records.length === 0) {
      throw new BadRequestException('records array is required.');
    }

    const targetDate = parseDateOnly(body?.date);
    const existingSession = await this.prisma.dailyAttendanceSession.findUnique({
      where: {
        tenantId_sectionId_date: {
          tenantId,
          sectionId: cleanSectionId,
          date: targetDate,
        },
      },
    });
    const isAdmin = ['PRINCIPAL', 'VICE_PRINCIPAL', 'SCHOOL_ADMIN', 'ADMIN', 'MASTER_ADMIN'].includes(
      String(actor.role || '').toUpperCase()
    );
    if (existingSession?.status === 'FINALIZED' && !(isAdmin && body?.adminOverride)) {
      throw new BadRequestException(
        'Attendance for this section and date is FINALIZED and locked. Reopen the session before editing.'
      );
    }

    const allowedStatuses = new Set([
      'PRESENT',
      'ABSENT',
      'LATE',
      'HALF_DAY',
      'ON_LEAVE',
    ]);

    const editorName = actor.email || 'Staff';

    const ops = body.records.map((rec) => {
      const status = String(rec.status || 'PRESENT').toUpperCase();
      if (!allowedStatuses.has(status)) {
        throw new BadRequestException(`Invalid attendance status: ${rec.status}`);
      }
      return this.prisma.dailyAttendance.upsert({
        where: {
          tenantId_studentId_date: {
            tenantId,
            studentId: rec.studentId,
            date: targetDate,
          },
        },
        update: {
          status: status as any,
          isManuallyEdited: true,
          editedBy: editorName,
          editReason: rec.remarks?.trim() || null,
        },
        create: {
          tenantId,
          studentId: rec.studentId,
          date: targetDate,
          status: status as any,
          isManuallyEdited: true,
          editedBy: editorName,
          editReason: rec.remarks?.trim() || null,
        },
      });
    });

    await this.prisma.$transaction(ops);

    const [totalStudents, markedCount] = await Promise.all([
      this.prisma.student.count({
        where: { tenantId, sectionId: cleanSectionId, status: 'ACTIVE', recordType: 'REGULAR' },
      }),
      this.prisma.dailyAttendance.count({
        where: {
          tenantId,
          date: targetDate,
          student: { sectionId: cleanSectionId, status: 'ACTIVE', recordType: 'REGULAR' },
        },
      }),
    ]);

    await this.prisma.dailyAttendanceSession.upsert({
      where: {
        tenantId_sectionId_date: {
          tenantId,
          sectionId: cleanSectionId,
          date: targetDate,
        },
      },
      update: { totalStudents, markedCount },
      create: {
        tenantId,
        sectionId: cleanSectionId,
        date: targetDate,
        status: 'DRAFT',
        totalStudents,
        markedCount,
      },
    });

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'ATTENDANCE_MARKED',
        resource: 'DailyAttendance',
        details: {
          sectionId: cleanSectionId,
          date: isoDate(targetDate),
          count: body.records.length,
        },
      },
    });

    return {
      success: true,
      savedCount: body.records.length,
      date: isoDate(targetDate),
    };
  }

  async getSummary(tenantId: string, dateStr?: string) {
    const targetDate = parseDateOnly(dateStr);
    const [totalStudents, records] = await Promise.all([
      this.prisma.student.count({ where: { tenantId, status: 'ACTIVE' } }),
      this.prisma.dailyAttendance.findMany({
        where: { tenantId, date: targetDate },
        select: { status: true },
      }),
    ]);

    let present = 0;
    let absent = 0;
    let late = 0;
    let halfDay = 0;
    let excused = 0;

    for (const r of records) {
      if (r.status === 'PRESENT') present++;
      else if (r.status === 'ABSENT') absent++;
      else if (r.status === 'LATE') late++;
      else if (r.status === 'HALF_DAY') halfDay++;
      else if (r.status === 'ON_LEAVE') excused++;
    }

    const markedTotal = records.length;
    const attendancePercent =
      markedTotal > 0 ? Math.round(((present + late) / markedTotal) * 100) : null;

    return {
      success: true,
      date: isoDate(targetDate),
      totalStudents,
      markedTotal,
      present,
      absent,
      late,
      halfDay,
      excused,
      attendancePercent,
    };
  }

  async getStudentHistory(tenantId: string, studentId: string) {
    const records = await this.prisma.dailyAttendance.findMany({
      where: { tenantId, studentId },
      orderBy: { date: 'desc' },
      take: 60,
      select: {
        id: true,
        date: true,
        status: true,
        editReason: true,
        editedBy: true,
      },
    });

    const total = records.length;
    const present = records.filter(
      (r) => r.status === 'PRESENT' || r.status === 'LATE'
    ).length;

    return {
      success: true,
      totalDays: total,
      presentDays: present,
      percentage: total > 0 ? Math.round((present / total) * 100) : null,
      records: records.map((r) => ({
        ...r,
        date: isoDate(r.date),
        statusLabel: statusLabel(r.status),
      })),
    };
  }

  // -----------------------------------------------------------------------
  // Policy / settings
  // -----------------------------------------------------------------------

  private async ensurePolicy(tenantId: string) {
    const existing = await this.prisma.attendancePolicy.findUnique({
      where: { tenantId },
    });
    if (existing) return existing;
    return this.prisma.attendancePolicy.create({ data: { tenantId } });
  }

  private policyToConfig(policy: {
    minimumPercentage: number;
    schoolStartTime: string;
    lateGracePeriodMinutes: number;
    halfDayDepartureTime: string;
    dailySubmissionDeadline: string;
    lateCutoffTime: string;
    absenceAlertTime: string;
    workingDays: unknown;
    requirePrincipalApprovalForCorrections: boolean;
    autoSmsAlertOnAbsence: boolean;
    consecutiveDaysAlertTrigger: number;
    autoFinalizeTime?: string;
    enablePeriodAttendance?: boolean;
    studentRecordingMode?: string;
    studentClosingTime?: string;
    halfDayMinMinutes?: number;
    minPunchGapMinutes?: number;
    autoAbsentEnabled?: boolean;
    autoAbsentTime?: string;
    overwriteAutoAbsentOnLateScan?: boolean;
    annualWorkingDays?: number;
    parentAlertMode?: string;
    staffRecordingMode?: string;
    staffStartTime?: string;
    staffLateCutoffTime?: string;
    staffClosingTime?: string;
    staffAutoAbsentEnabled?: boolean;
    staffAutoAbsentTime?: string;
    duplicateScanCooldownSec?: number;
    scannerRequiresEnter?: boolean;
  }) {
    const workingDays = Array.isArray(policy.workingDays)
      ? (policy.workingDays as string[])
      : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return {
      minimumPercentageThreshold: policy.minimumPercentage,
      schoolStartTime: policy.schoolStartTime,
      lateGracePeriodMinutes: policy.lateGracePeriodMinutes,
      halfDayDepartureTime: policy.halfDayDepartureTime,
      dailySubmissionDeadline: policy.dailySubmissionDeadline,
      workingDays,
      requirePrincipalApprovalForCorrections:
        policy.requirePrincipalApprovalForCorrections,
      autoSmsAlertOnAbsence: policy.autoSmsAlertOnAbsence,
      consecutiveDaysAlertTrigger: policy.consecutiveDaysAlertTrigger,
      lateCutoffTime: policy.lateCutoffTime,
      absenceAlertTime: policy.absenceAlertTime,
      autoFinalizeTime: policy.autoFinalizeTime || '18:00',
      enablePeriodAttendance: Boolean(policy.enablePeriodAttendance),
      studentRecordingMode:
        policy.studentRecordingMode === 'IN_ONLY' ? 'IN_ONLY' : 'IN_AND_OUT',
      studentClosingTime: policy.studentClosingTime || '15:00',
      halfDayMinMinutes: policy.halfDayMinMinutes ?? 240,
      minPunchGapMinutes: policy.minPunchGapMinutes ?? 60,
      autoAbsentEnabled: Boolean(policy.autoAbsentEnabled),
      autoAbsentTime: policy.autoAbsentTime || '11:00',
      overwriteAutoAbsentOnLateScan: policy.overwriteAutoAbsentOnLateScan ?? true,
      annualWorkingDays: policy.annualWorkingDays ?? 250,
      parentAlertMode: policy.parentAlertMode || 'ABSENT_ONLY',
      staffRecordingMode:
        policy.staffRecordingMode === 'IN_ONLY' ? 'IN_ONLY' : 'IN_AND_OUT',
      staffStartTime: policy.staffStartTime || '08:00',
      staffLateCutoffTime: policy.staffLateCutoffTime || '08:15',
      staffClosingTime: policy.staffClosingTime || '15:30',
      staffAutoAbsentEnabled: Boolean(policy.staffAutoAbsentEnabled),
      staffAutoAbsentTime: policy.staffAutoAbsentTime || '10:30',
      duplicateScanCooldownSec: policy.duplicateScanCooldownSec ?? 60,
      scannerRequiresEnter: policy.scannerRequiresEnter ?? true,
    };
  }

  async getSettings(tenantId: string) {
    const policy = await this.ensurePolicy(tenantId);
    return { success: true, settings: this.policyToConfig(policy) };
  }

  async updateSettings(tenantId: string, body: Record<string, unknown>) {
    await this.ensurePolicy(tenantId);

    const minimum = body?.minimumPercentageThreshold ?? body?.minimumPercentage;
    const workingDays = body?.workingDays;

    const data: Record<string, unknown> = {};
    if (minimum !== undefined) {
      const n = Number(minimum);
      if (!Number.isFinite(n) || n < 0 || n > 100) {
        throw new BadRequestException('minimumPercentageThreshold must be between 0 and 100.');
      }
      data.minimumPercentage = Math.round(n);
    }
    if (typeof body?.schoolStartTime === 'string') data.schoolStartTime = body.schoolStartTime;
    if (body?.lateGracePeriodMinutes !== undefined) {
      const n = Number(body.lateGracePeriodMinutes);
      if (!Number.isFinite(n) || n < 0 || n > 180) {
        throw new BadRequestException('lateGracePeriodMinutes is invalid.');
      }
      data.lateGracePeriodMinutes = Math.round(n);
    }
    if (typeof body?.halfDayDepartureTime === 'string') data.halfDayDepartureTime = body.halfDayDepartureTime;
    if (typeof body?.dailySubmissionDeadline === 'string') data.dailySubmissionDeadline = body.dailySubmissionDeadline;
    if (typeof body?.lateCutoffTime === 'string') data.lateCutoffTime = body.lateCutoffTime;
    if (typeof body?.absenceAlertTime === 'string') data.absenceAlertTime = body.absenceAlertTime;
    if (Array.isArray(workingDays)) {
      data.workingDays = workingDays.filter((d) => typeof d === 'string');
    }
    if (body?.requirePrincipalApprovalForCorrections !== undefined) {
      data.requirePrincipalApprovalForCorrections = Boolean(body.requirePrincipalApprovalForCorrections);
    }
    if (body?.autoSmsAlertOnAbsence !== undefined) {
      data.autoSmsAlertOnAbsence = Boolean(body.autoSmsAlertOnAbsence);
    }
    if (body?.consecutiveDaysAlertTrigger !== undefined) {
      const n = Number(body.consecutiveDaysAlertTrigger);
      if (!Number.isFinite(n) || n < 1 || n > 30) {
        throw new BadRequestException('consecutiveDaysAlertTrigger must be between 1 and 30.');
      }
      data.consecutiveDaysAlertTrigger = Math.round(n);
    }
    if (typeof body?.autoFinalizeTime === 'string') {
      data.autoFinalizeTime = body.autoFinalizeTime;
    }
    if (body?.enablePeriodAttendance !== undefined) {
      data.enablePeriodAttendance = Boolean(body.enablePeriodAttendance);
    }
    if (body?.studentRecordingMode === 'IN_ONLY' || body?.studentRecordingMode === 'IN_AND_OUT') {
      data.studentRecordingMode = body.studentRecordingMode;
    }
    if (typeof body?.studentClosingTime === 'string') {
      data.studentClosingTime = body.studentClosingTime;
    }
    if (body?.halfDayMinMinutes !== undefined) {
      const n = Number(body.halfDayMinMinutes);
      if (Number.isFinite(n) && n >= 0 && n <= 720) {
        data.halfDayMinMinutes = Math.round(n);
      }
    }
    if (body?.minPunchGapMinutes !== undefined) {
      const n = Number(body.minPunchGapMinutes);
      if (Number.isFinite(n) && n >= 0 && n <= 720) {
        data.minPunchGapMinutes = Math.round(n);
      }
    }
    if (body?.autoAbsentEnabled !== undefined) {
      data.autoAbsentEnabled = Boolean(body.autoAbsentEnabled);
    }
    if (typeof body?.autoAbsentTime === 'string') {
      data.autoAbsentTime = body.autoAbsentTime;
    }
    if (body?.overwriteAutoAbsentOnLateScan !== undefined) {
      data.overwriteAutoAbsentOnLateScan = Boolean(body.overwriteAutoAbsentOnLateScan);
    }
    if (body?.annualWorkingDays !== undefined) {
      const n = Number(body.annualWorkingDays);
      if (Number.isFinite(n) && n >= 1 && n <= 366) {
        data.annualWorkingDays = Math.round(n);
      }
    }
    if (typeof body?.parentAlertMode === 'string') {
      const mode = body.parentAlertMode.toUpperCase();
      if (['OFF', 'ABSENT_ONLY', 'PRESENT_AND_ABSENT', 'ALL_PUNCHES'].includes(mode)) {
        data.parentAlertMode = mode;
        data.autoSmsAlertOnAbsence = mode !== 'OFF';
      }
    }
    if (body?.staffRecordingMode === 'IN_ONLY' || body?.staffRecordingMode === 'IN_AND_OUT') {
      data.staffRecordingMode = body.staffRecordingMode;
    }
    if (typeof body?.staffStartTime === 'string') data.staffStartTime = body.staffStartTime;
    if (typeof body?.staffLateCutoffTime === 'string') data.staffLateCutoffTime = body.staffLateCutoffTime;
    if (typeof body?.staffClosingTime === 'string') data.staffClosingTime = body.staffClosingTime;
    if (body?.staffAutoAbsentEnabled !== undefined) {
      data.staffAutoAbsentEnabled = Boolean(body.staffAutoAbsentEnabled);
    }
    if (typeof body?.staffAutoAbsentTime === 'string') data.staffAutoAbsentTime = body.staffAutoAbsentTime;
    if (body?.duplicateScanCooldownSec !== undefined) {
      const n = Number(body.duplicateScanCooldownSec);
      if (Number.isFinite(n) && n >= 5 && n <= 3600) {
        data.duplicateScanCooldownSec = Math.round(n);
      }
    }
    if (body?.scannerRequiresEnter !== undefined) {
      data.scannerRequiresEnter = Boolean(body.scannerRequiresEnter);
    }

    const policy = await this.prisma.attendancePolicy.update({
      where: { tenantId },
      data: data as any,
    });
    return { success: true, settings: this.policyToConfig(policy) };
  }

  // -----------------------------------------------------------------------
  // Staff roster helpers
  // -----------------------------------------------------------------------

  private async getStaffMemberships(tenantId: string) {
    const memberships = await this.prisma.tenantMembership.findMany({
      where: {
        tenantId,
        isActive: true,
        role: { in: STAFF_ROLES as unknown as any },
      },
      select: {
        id: true,
        role: true,
        designation: true,
        assignedScope: true,
        user: { select: { id: true, name: true, email: true, image: true } },
      },
    });
    return memberships.sort((a, b) => (a.user?.name || '').localeCompare(b.user?.name || ''));
  }

  async listStaffAttendance(
    tenantId: string,
    query: { date?: string; department?: string; search?: string; status?: string }
  ) {
    const targetDate = parseDateOnly(query?.date);
    const memberships = await this.getStaffMemberships(tenantId);
    const ids = memberships.map((m) => m.id);
    const records = ids.length
      ? await this.prisma.staffAttendance.findMany({
          where: { tenantId, date: targetDate, membershipId: { in: ids } },
        })
      : [];
    const byId = new Map(records.map((r) => [r.membershipId, r]));

    let staff = memberships.map((m) => {
      const rec = byId.get(m.id);
      return {
        id: m.id,
        membershipId: m.id,
        employeeId: employeeCode(m.id),
        employeeName: m.user?.name || m.user?.email || 'Staff Member',
        avatar: m.user?.image || null,
        department: departmentFor(m.role, m.designation),
        designation: m.designation || ROLE_LABEL[m.role] || 'Staff',
        role: m.role,
        date: isoDate(targetDate),
        status: rec ? STATUS_LABEL[rec.status] : 'Not Marked',
        checkInTime: rec?.checkInTime || '',
        checkOutTime: rec?.checkOutTime || '',
        workHours: rec?.workMinutes
          ? `${Math.floor(rec.workMinutes / 60)} hrs ${rec.workMinutes % 60} mins`
          : '',
        remarks: rec?.remarks || '',
        deviceSource:
          rec?.source === 'BIOMETRIC'
            ? 'Face Recognition RFID'
            : rec?.source === 'STAFF_PORTAL'
              ? 'Staff Portal'
              : rec
                ? 'Admin Manual'
                : '',
      };
    });

    if (query?.department && query.department !== 'All Departments') {
      staff = staff.filter((s) => s.department === query.department);
    }
    if (query?.status && query.status !== 'All') {
      staff = staff.filter((s) => s.status === query.status);
    }
    if (query?.search) {
      const q = query.search.toLowerCase();
      staff = staff.filter(
        (s) =>
          s.employeeName.toLowerCase().includes(q) ||
          s.employeeId.toLowerCase().includes(q) ||
          s.designation.toLowerCase().includes(q) ||
          s.department.toLowerCase().includes(q)
      );
    }

    const departments = Array.from(
      new Set(memberships.map((m) => departmentFor(m.role, m.designation)))
    ).sort();

    return {
      success: true,
      date: isoDate(targetDate),
      departments,
      staff,
    };
  }

  async markStaffBulk(
    tenantId: string,
    actor: JwtPayload,
    body: {
      date?: string;
      records?: Array<{
        membershipId: string;
        status: string;
        checkInTime?: string;
        checkOutTime?: string;
        remarks?: string;
      }>;
    }
  ) {
    if (!Array.isArray(body?.records) || body.records.length === 0) {
      throw new BadRequestException('records array is required.');
    }
    const targetDate = parseDateOnly(body?.date);
    const editorName = actor.email || 'Staff';

    const ops = body.records.map((rec) => {
      const status = statusEnum(rec.status);
      const checkIn = rec.checkInTime?.trim() || null;
      const checkOut = rec.checkOutTime?.trim() || null;
      let workMinutes: number | null = null;
      if (checkIn && checkOut) {
        const toMin = (t: string) => {
          const m = /^(\d{1,2}):(\d{2})/.exec(t);
          return m ? Number(m[1]) * 60 + Number(m[2]) : null;
        };
        const a = toMin(checkIn);
        const b = toMin(checkOut);
        if (a !== null && b !== null && b >= a) workMinutes = b - a;
      }
      return this.prisma.staffAttendance.upsert({
        where: {
          tenantId_membershipId_date: {
            tenantId,
            membershipId: rec.membershipId,
            date: targetDate,
          },
        },
        update: {
          status: status as any,
          checkInTime: checkIn,
          checkOutTime: checkOut,
          workMinutes,
          source: 'MANUAL',
          remarks: rec.remarks?.trim() || null,
          editedBy: editorName,
        },
        create: {
          tenantId,
          membershipId: rec.membershipId,
          date: targetDate,
          status: status as any,
          checkInTime: checkIn,
          checkOutTime: checkOut,
          workMinutes,
          source: 'MANUAL',
          remarks: rec.remarks?.trim() || null,
          editedBy: editorName,
        },
      });
    });

    await this.prisma.$transaction(ops);
    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'STAFF_ATTENDANCE_MARKED',
        resource: 'StaffAttendance',
        details: { date: isoDate(targetDate), count: body.records.length },
      },
    });

    // Send non-blocking email confirmation to each marked staff member
    const membershipIds = body.records.map((r) => r.membershipId);
    const markedMemberships = await this.prisma.tenantMembership.findMany({
      where: { tenantId, id: { in: membershipIds } },
      select: {
        id: true,
        assignedScope: true,
        user: { select: { name: true, email: true } },
      },
    });
    const memberById = new Map(markedMemberships.map((m) => [m.id, m]));
    for (const rec of body.records) {
      const member = memberById.get(rec.membershipId);
      if (!member?.user?.email) continue;
      const scope = (member.assignedScope as Record<string, any>) || {};
      const empId = String(scope.employeeId || '').trim() || employeeCode(member.id);
      void this.sendStaffAttendanceEmail({
        tenantId,
        recipientEmail: member.user.email,
        recipientName: member.user.name || member.user.email,
        employeeId: empId,
        date: isoDate(targetDate),
        status: STATUS_LABEL[statusEnum(rec.status)] || rec.status,
        checkInTime: rec.checkInTime?.trim() || null,
        checkOutTime: rec.checkOutTime?.trim() || null,
        sourceLabel: 'Admin Attendance Register',
      });
    }

    return { success: true, savedCount: body.records.length, date: isoDate(targetDate) };
  }

  async getMyStaffAttendance(tenantId: string, actor: JwtPayload, monthParam?: string) {
    const { year, month, start, end } = parseMonth(monthParam);
    const membership = await this.prisma.tenantMembership.findFirst({
      where: { tenantId, userId: actor.sub, isActive: true },
      select: {
        id: true,
        role: true,
        designation: true,
        assignedScope: true,
        user: { select: { name: true, email: true } },
      },
    });
    if (!membership) {
      throw new NotFoundException('Active staff membership not found for this user.');
    }

    const scope = (membership.assignedScope as Record<string, any>) || {};
    const empId = String(scope.employeeId || '').trim() || employeeCode(membership.id);
    const department =
      String(scope.department || '').trim() ||
      departmentFor(membership.role, membership.designation);

    const today = parseDateOnly(undefined);
    const [records, todayRecord] = await Promise.all([
      this.prisma.staffAttendance.findMany({
        where: {
          tenantId,
          membershipId: membership.id,
          date: { gte: start, lt: end },
        },
        orderBy: { date: 'desc' },
      }),
      this.prisma.staffAttendance.findUnique({
        where: {
          tenantId_membershipId_date: {
            tenantId,
            membershipId: membership.id,
            date: today,
          },
        },
      }),
    ]);

    const present = records.filter((r) => r.status === 'PRESENT').length;
    const late = records.filter((r) => r.status === 'LATE').length;
    const absent = records.filter((r) => r.status === 'ABSENT').length;
    const halfDay = records.filter((r) => r.status === 'HALF_DAY').length;
    const onLeave = records.filter((r) => r.status === 'ON_LEAVE').length;
    const totalDays = records.length;
    const percentage =
      totalDays > 0
        ? Number((((present + late + halfDay * 0.5) / totalDays) * 100).toFixed(1))
        : 0;

    return {
      success: true,
      month: `${year}-${String(month).padStart(2, '0')}`,
      profile: {
        membershipId: membership.id,
        employeeId: empId,
        name: membership.user?.name || membership.user?.email || 'Teacher',
        email: membership.user?.email || '',
        role: membership.role,
        designation: membership.designation || ROLE_LABEL[membership.role] || 'Teacher',
        department,
      },
      today: {
        date: isoDate(today),
        status: todayRecord ? STATUS_LABEL[todayRecord.status] : 'Not Marked',
        checkInTime: todayRecord?.checkInTime || '',
        checkOutTime: todayRecord?.checkOutTime || '',
        workHours: todayRecord?.workMinutes
          ? `${Math.floor(todayRecord.workMinutes / 60)} hrs ${todayRecord.workMinutes % 60} mins`
          : '',
      },
      summary: {
        totalDays,
        present,
        late,
        absent,
        halfDay,
        onLeave,
        percentage,
      },
      records: records.map((r) => ({
        id: r.id,
        date: isoDate(r.date),
        status: STATUS_LABEL[r.status] || r.status,
        checkInTime: r.checkInTime || '—',
        checkOutTime: r.checkOutTime || '—',
        workHours: r.workMinutes
          ? `${Math.floor(r.workMinutes / 60)}h ${r.workMinutes % 60}m`
          : '—',
        source:
          r.source === 'BIOMETRIC'
            ? 'QR ID Card / Terminal'
            : r.source === 'STAFF_PORTAL'
            ? 'Staff Portal'
            : 'Admin Manual',
        remarks: r.remarks || '',
      })),
    };
  }

  async getStaffMonthlyReport(
    tenantId: string,
    query: { month?: string; role?: string; department?: string }
  ) {
    const { year, month, start, end } = parseMonth(query?.month);
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const memberships = await this.getStaffMemberships(tenantId);
    const ids = memberships.map((m) => m.id);

    const [monthRecords, todayRecords] = await Promise.all([
      ids.length
        ? this.prisma.staffAttendance.findMany({
            where: {
              tenantId,
              membershipId: { in: ids },
              date: { gte: start, lt: end },
            },
          })
        : Promise.resolve([]),
      ids.length
        ? this.prisma.staffAttendance.findMany({
            where: {
              tenantId,
              membershipId: { in: ids },
              date: parseDateOnly(undefined),
            },
          })
        : Promise.resolve([]),
    ]);

    const byMemberAndDay = new Map<string, string>();
    for (const r of monthRecords) {
      const day = r.date.getUTCDate();
      const code =
        r.status === 'PRESENT'
          ? 'P'
          : r.status === 'LATE'
          ? 'L'
          : r.status === 'HALF_DAY'
          ? 'H'
          : r.status === 'ON_LEAVE'
          ? 'LV'
          : 'A';
      byMemberAndDay.set(`${r.membershipId}:${day}`, code);
    }

    let staffRows = memberships.map((m, idx) => {
      const scope = (m.assignedScope as Record<string, any>) || {};
      const empId = String(scope.employeeId || '').trim() || `EMP-${String(idx + 1).padStart(4, '0')}`;
      const dept =
        String(scope.department || '').trim() ||
        departmentFor(m.role, m.designation);
      const days: Record<number, string> = {};
      for (let d = 1; d <= daysInMonth; d++) {
        const dt = new Date(Date.UTC(year, month - 1, d));
        const val = byMemberAndDay.get(`${m.id}:${d}`);
        if (val) {
          days[d] = val;
        } else if (dt.getUTCDay() === 0) {
          days[d] = 'H';
        }
      }
      return {
        membershipId: m.id,
        employeeId: empId,
        name: m.user?.name || m.user?.email || 'Staff Member',
        role: m.designation || ROLE_LABEL[m.role] || m.role,
        roleCode: m.role,
        department: dept,
        days,
      };
    });

    if (query?.role && query.role !== 'ALL') {
      staffRows = staffRows.filter((s) => s.roleCode === query.role);
    }
    if (query?.department && query.department !== 'ALL') {
      staffRows = staffRows.filter((s) => s.department === query.department);
    }

    const todayPresent = todayRecords.filter((r) => r.status === 'PRESENT').length;
    const todayLate = todayRecords.filter((r) => r.status === 'LATE').length;
    const todayLeave = todayRecords.filter((r) => r.status === 'ON_LEAVE').length;
    const todayAbsent = Math.max(0, memberships.length - todayPresent - todayLate - todayLeave);

    return {
      success: true,
      month: `${year}-${String(month).padStart(2, '0')}`,
      year,
      monthNumber: month,
      daysInMonth,
      todayOverview: {
        totalStaff: memberships.length,
        present: todayPresent,
        late: todayLate,
        absent: todayAbsent,
        holiday: 0,
        leaves: todayLeave,
      },
      staff: staffRows,
    };
  }

  // -----------------------------------------------------------------------
  // Student attendance listing
  // -----------------------------------------------------------------------

  async listStudentAttendance(
    tenantId: string,
    query: { date?: string; sectionId?: string; search?: string; status?: string }
  ) {
    const targetDate = parseDateOnly(query?.date);
    const students = await this.prisma.student.findMany({
      where: {
        tenantId,
        status: 'ACTIVE',
        recordType: 'REGULAR',
        ...(query?.sectionId ? { sectionId: query.sectionId } : {}),
      },
      orderBy: [{ rollNo: 'asc' }, { firstName: 'asc' }],
      select: {
        id: true,
        admissionNo: true,
        rollNo: true,
        firstName: true,
        lastName: true,
        photoUrl: true,
        section: { select: { id: true, name: true, class: { select: { id: true, name: true } } } },
      },
    });

    const ids = students.map((s) => s.id);
    const records = ids.length
      ? await this.prisma.dailyAttendance.findMany({
          where: { tenantId, date: targetDate, studentId: { in: ids } },
        })
      : [];
    const byId = new Map(records.map((r) => [r.studentId, r]));

    let entries = students.map((s) => {
      const rec = byId.get(s.id);
      return {
        id: rec?.id || `unmarked-${s.id}`,
        studentId: s.id,
        admissionNo: s.admissionNo,
        rollNumber: s.rollNo || '',
        studentName: `${s.firstName} ${s.lastName || ''}`.trim(),
        avatar: s.photoUrl || undefined,
        classId: s.section?.class?.id || '',
        className: s.section?.class?.name || '',
        sectionName: s.section?.name || '',
        sectionId: s.section?.id || '',
        date: isoDate(targetDate),
        status: statusLabel(rec?.status),
        checkInTime: rec?.firstPunchIn
          ? rec.firstPunchIn.toISOString().slice(11, 16)
          : '',
        remarks: rec?.editReason || '',
        isMarkedBiometric: Boolean(rec && !rec.isManuallyEdited),
        punchSource: rec?.punchSource || undefined,
      };
    });

    if (query?.status && query.status !== 'All') {
      entries = entries.filter((e) => e.status === query.status);
    }
    if (query?.search) {
      const q = query.search.toLowerCase();
      entries = entries.filter(
        (e) =>
          e.studentName.toLowerCase().includes(q) ||
          e.admissionNo.toLowerCase().includes(q) ||
          e.rollNumber.toLowerCase().includes(q)
      );
    }

    return { success: true, date: isoDate(targetDate), entries };
  }

  // -----------------------------------------------------------------------
  // Leaves
  // -----------------------------------------------------------------------

  private async mapLeave(leave: any) {
    const guardian = leave.student?.guardians?.[0];
    const cls = leave.student?.section?.class?.name || '';
    const section = leave.student?.section?.name || '';
    const docName = leave.supportingDocUrl
      ? decodeURIComponent(String(leave.supportingDocUrl).split('/').pop() || '')
      : '';
    return {
      id: leave.id,
      studentId: leave.studentId,
      studentName: leave.student
        ? `${leave.student.firstName} ${leave.student.lastName || ''}`.trim()
        : 'Student',
      rollNumber: leave.student?.rollNo || '',
      className: cls,
      sectionName: section,
      parentName: guardian?.fullName || '',
      parentContact: guardian?.phone || '',
      leaveType: leave.leaveType,
      startDate: isoDate(leave.startDate),
      endDate: isoDate(leave.endDate),
      totalDays: leave.totalDays,
      reason: leave.reason,
      supportingDocName: docName || undefined,
      supportingDocUrl: leave.supportingDocUrl || undefined,
      status: LEAVE_STATUS_LABEL[leave.status] || 'Pending',
      appliedDate: leave.createdAt?.toISOString?.() || '',
      reviewedBy: leave.reviewedByName || undefined,
      reviewRemarks: leave.reviewRemarks || undefined,
    };
  }

  async listLeaves(
    tenantId: string,
    query: { status?: string; search?: string; studentId?: string }
  ) {
    const leaves = await this.prisma.studentLeaveRequest.findMany({
      where: {
        tenantId,
        ...(query?.studentId ? { studentId: query.studentId } : {}),
        ...(query?.status && query.status !== 'All'
          ? { status: String(query.status).toUpperCase() as any }
          : {}),
      },
      orderBy: [{ createdAt: 'desc' }],
      include: {
        student: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            rollNo: true,
            section: { select: { name: true, class: { select: { name: true } } } },
            guardians: {
              where: { isPrimary: true },
              take: 1,
              select: { fullName: true, phone: true },
            },
          },
        },
      },
    });

    let mapped = await Promise.all(leaves.map((l) => this.mapLeave(l)));
    if (query?.search) {
      const q = query.search.toLowerCase();
      mapped = mapped.filter(
        (l) =>
          l.studentName.toLowerCase().includes(q) ||
          l.rollNumber.includes(q) ||
          l.parentName.toLowerCase().includes(q) ||
          l.reason.toLowerCase().includes(q)
      );
    }

    return {
      success: true,
      leaves: mapped,
      counts: {
        total: mapped.length,
        pending: mapped.filter((l) => l.status === 'Pending').length,
        approved: mapped.filter((l) => l.status === 'Approved').length,
        rejected: mapped.filter((l) => l.status === 'Rejected').length,
      },
    };
  }

  async createLeave(tenantId: string, actor: JwtPayload, body: Record<string, any>) {
    const studentId = String(body?.studentId || '').trim();
    if (!studentId) throw new BadRequestException('studentId is required.');
    const student = await this.prisma.student.findFirst({
      where: { id: studentId, tenantId },
      select: { id: true },
    });
    if (!student) throw new NotFoundException('Student not found for this school.');

    const startDate = parseDateOnly(body?.startDate);
    const endDate = parseDateOnly(body?.endDate || body?.startDate);
    if (endDate.getTime() < startDate.getTime()) {
      throw new BadRequestException('endDate cannot be before startDate.');
    }
    const reason = String(body?.reason || '').trim();
    if (!reason) throw new BadRequestException('reason is required.');
    const leaveType = String(body?.leaveType || 'Other').trim();

    const overlap = await this.prisma.studentLeaveRequest.findFirst({
      where: {
        tenantId,
        studentId,
        status: { in: ['PENDING', 'APPROVED'] },
        startDate: { lte: endDate },
        endDate: { gte: startDate },
      },
      select: { id: true },
    });
    if (overlap) {
      throw new BadRequestException('An overlapping leave request already exists for this student.');
    }

    const requestedStatus =
      String(body?.status || 'PENDING').toUpperCase() === 'APPROVED' ? 'APPROVED' : 'PENDING';

    const leave = await this.prisma.studentLeaveRequest.create({
      data: {
        tenantId,
        studentId,
        leaveType,
        startDate,
        endDate,
        totalDays: businessDaysBetween(startDate, endDate) || 1,
        reason,
        supportingDocUrl: body?.supportingDocUrl ? String(body.supportingDocUrl) : null,
        status: requestedStatus as any,
        appliedByName: actor.email || 'School Office',
        appliedById: actor.sub || null,
        ...(requestedStatus === 'APPROVED'
          ? {
              reviewedByName: actor.email || 'School Office',
              reviewedById: actor.sub || null,
              reviewedAt: new Date(),
              reviewRemarks: 'Recorded and approved at administrative desk.',
            }
          : {}),
      },
      include: {
        student: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            rollNo: true,
            section: { select: { name: true, class: { select: { name: true } } } },
            guardians: {
              where: { isPrimary: true },
              take: 1,
              select: { fullName: true, phone: true },
            },
          },
        },
      },
    });

    if (requestedStatus === 'APPROVED') {
      await this.applyLeaveToRegister(tenantId, studentId, startDate, endDate, actor);
    }

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'LEAVE_REQUEST_CREATED',
        resource: 'StudentLeaveRequest',
        details: { leaveId: leave.id, studentId, status: requestedStatus },
      },
    });

    return { success: true, leave: await this.mapLeave(leave) };
  }

  private async applyLeaveToRegister(
    tenantId: string,
    studentId: string,
    startDate: Date,
    endDate: Date,
    actor: JwtPayload
  ) {
    const ops = [];
    for (let d = startDate; d.getTime() <= endDate.getTime(); d = addDays(d, 1)) {
      if (isSunday(d)) continue;
      ops.push(
        this.prisma.dailyAttendance.upsert({
          where: {
            tenantId_studentId_date: { tenantId, studentId, date: d },
          },
          update: {
            status: 'ON_LEAVE',
            isManuallyEdited: true,
            editedBy: actor.email || 'Leave Workflow',
            editReason: 'Approved student leave',
          },
          create: {
            tenantId,
            studentId,
            date: d,
            status: 'ON_LEAVE',
            isManuallyEdited: true,
            editedBy: actor.email || 'Leave Workflow',
            editReason: 'Approved student leave',
          },
        })
      );
    }
    if (ops.length) await this.prisma.$transaction(ops);
  }

  async reviewLeave(
    tenantId: string,
    leaveId: string,
    actor: JwtPayload,
    body: { action?: string; remarks?: string }
  ) {
    const action = String(body?.action || '').toUpperCase();
    if (action !== 'APPROVE' && action !== 'REJECT') {
      throw new BadRequestException('action must be APPROVE or REJECT.');
    }
    const leave = await this.prisma.studentLeaveRequest.findFirst({
      where: { id: leaveId, tenantId },
    });
    if (!leave) throw new NotFoundException('Leave request not found.');
    if (leave.status !== 'PENDING') {
      throw new BadRequestException('Only pending leave requests can be reviewed.');
    }

    const updated = await this.prisma.studentLeaveRequest.update({
      where: { id: leave.id },
      data: {
        status: (action === 'APPROVE' ? 'APPROVED' : 'REJECTED') as any,
        reviewedByName: actor.email || 'Reviewer',
        reviewedById: actor.sub || null,
        reviewedAt: new Date(),
        reviewRemarks: body?.remarks?.trim() || null,
      },
      include: {
        student: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            rollNo: true,
            section: { select: { name: true, class: { select: { name: true } } } },
            guardians: {
              where: { isPrimary: true },
              take: 1,
              select: { fullName: true, phone: true },
            },
          },
        },
      },
    });

    if (action === 'APPROVE') {
      await this.applyLeaveToRegister(tenantId, leave.studentId, leave.startDate, leave.endDate, actor);
    }

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: action === 'APPROVE' ? 'LEAVE_REQUEST_APPROVED' : 'LEAVE_REQUEST_REJECTED',
        resource: 'StudentLeaveRequest',
        details: { leaveId: leave.id },
      },
    });

    return { success: true, leave: await this.mapLeave(updated) };
  }

  async cancelLeave(tenantId: string, leaveId: string, actor: JwtPayload) {
    const leave = await this.prisma.studentLeaveRequest.findFirst({
      where: { id: leaveId, tenantId },
    });
    if (!leave) throw new NotFoundException('Leave request not found.');
    const updated = await this.prisma.studentLeaveRequest.update({
      where: { id: leave.id },
      data: { status: 'CANCELLED' },
    });
    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'LEAVE_REQUEST_CANCELLED',
        resource: 'StudentLeaveRequest',
        details: { leaveId: leave.id },
      },
    });
    return { success: true, id: updated.id };
  }

  // -----------------------------------------------------------------------
  // Corrections
  // -----------------------------------------------------------------------

  private async mapCorrection(row: any) {
    const isStudent = row.target === 'STUDENT';
    const student = row.student;
    const membership = row.membership;
    const personName = isStudent
      ? student
        ? `${student.firstName} ${student.lastName || ''}`.trim()
        : 'Student'
      : membership?.user?.name || membership?.user?.email || 'Staff Member';
    const identifier = isStudent
      ? student?.rollNo || student?.admissionNo || ''
      : membership
        ? employeeCode(membership.id)
        : '';
    const classOrDepartment = isStudent
      ? `${student?.section?.class?.name || ''}${student?.section?.name ? `-${student.section.name}` : ''}`
      : departmentFor(membership?.role || 'TEACHER', membership?.designation);

    return {
      id: row.id,
      personType: isStudent ? 'Student' : 'Staff',
      personId: isStudent ? row.studentId : row.membershipId,
      personName,
      identifier,
      classOrDepartment,
      date: isoDate(row.date),
      originalStatus: statusLabel(row.originalStatus),
      requestedStatus: statusLabel(row.requestedStatus),
      reason: row.reason,
      requestedBy: row.requestedByName || 'School Office',
      requestedAt: row.createdAt?.toISOString?.() || '',
      approvalStatus: CORRECTION_STATUS_LABEL[row.status] || 'Pending',
      reviewedBy: row.reviewedByName || undefined,
      reviewRemarks: row.reviewRemarks || undefined,
      actionDate: row.reviewedAt?.toISOString?.() || undefined,
    };
  }

  private correctionInclude() {
    return {
      student: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          rollNo: true,
          admissionNo: true,
          section: { select: { name: true, class: { select: { name: true } } } },
        },
      },
      membership: {
        select: {
          id: true,
          role: true,
          designation: true,
          user: { select: { name: true, email: true } },
        },
      },
    } as const;
  }

  async listCorrections(
    tenantId: string,
    query: { status?: string; target?: string; search?: string }
  ) {
    const rows = await this.prisma.attendanceCorrectionRequest.findMany({
      where: {
        tenantId,
        ...(query?.status && query.status !== 'All'
          ? { status: String(query.status).toUpperCase() as any }
          : {}),
        ...(query?.target && query.target !== 'All'
          ? { target: String(query.target).toUpperCase() as any }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: this.correctionInclude(),
    });

    let corrections = await Promise.all(rows.map((r) => this.mapCorrection(r)));
    if (query?.search) {
      const q = query.search.toLowerCase();
      corrections = corrections.filter(
        (c) =>
          c.personName.toLowerCase().includes(q) ||
          c.identifier.toLowerCase().includes(q) ||
          c.classOrDepartment.toLowerCase().includes(q) ||
          c.reason.toLowerCase().includes(q)
      );
    }

    return {
      success: true,
      corrections,
      counts: {
        total: corrections.length,
        pending: corrections.filter((c) => c.approvalStatus === 'Pending').length,
        approved: corrections.filter((c) => c.approvalStatus === 'Approved').length,
        rejected: corrections.filter((c) => c.approvalStatus === 'Rejected').length,
      },
    };
  }

  async createCorrection(tenantId: string, actor: JwtPayload, body: Record<string, any>) {
    const target = String(body?.target || body?.personType || 'STUDENT').toUpperCase() === 'STAFF'
      ? 'STAFF'
      : 'STUDENT';
    const date = parseDateOnly(body?.date);
    const reason = String(body?.reason || '').trim();
    if (!reason) throw new BadRequestException('reason is required.');

    let studentId: string | null = null;
    let membershipId: string | null = null;

    if (target === 'STUDENT') {
      studentId = String(body?.studentId || '').trim() || null;
      if (!studentId) throw new BadRequestException('studentId is required for student corrections.');
      const student = await this.prisma.student.findFirst({
        where: { id: studentId, tenantId },
        select: { id: true },
      });
      if (!student) throw new NotFoundException('Student not found for this school.');
    } else {
      membershipId = String(body?.membershipId || '').trim() || null;
      if (!membershipId) throw new BadRequestException('membershipId is required for staff corrections.');
      const member = await this.prisma.tenantMembership.findFirst({
        where: { id: membershipId, tenantId },
        select: { id: true },
      });
      if (!member) throw new NotFoundException('Staff member not found for this school.');
    }

    const requestedStatus = statusEnum(body?.requestedStatus);
    const originalStatus = body?.originalStatus ? statusEnum(body.originalStatus) : null;

    const row = await this.prisma.attendanceCorrectionRequest.create({
      data: {
        tenantId,
        target: target as any,
        studentId,
        membershipId,
        date,
        originalStatus: originalStatus as any,
        requestedStatus: requestedStatus as any,
        reason,
        requestedByName: actor.email || 'School Office',
        requestedById: actor.sub || null,
        status: 'PENDING',
      },
      include: this.correctionInclude(),
    });

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'ATTENDANCE_CORRECTION_CREATED',
        resource: 'AttendanceCorrectionRequest',
        details: { correctionId: row.id, target },
      },
    });

    return { success: true, correction: await this.mapCorrection(row) };
  }

  async reviewCorrection(
    tenantId: string,
    correctionId: string,
    actor: JwtPayload,
    body: { action?: string; remarks?: string }
  ) {
    const action = String(body?.action || '').toUpperCase();
    if (action !== 'APPROVE' && action !== 'REJECT') {
      throw new BadRequestException('action must be APPROVE or REJECT.');
    }
    const row = await this.prisma.attendanceCorrectionRequest.findFirst({
      where: { id: correctionId, tenantId },
    });
    if (!row) throw new NotFoundException('Correction request not found.');
    if (row.status !== 'PENDING') {
      throw new BadRequestException('Only pending correction requests can be reviewed.');
    }

    if (action === 'APPROVE') {
      const editor = actor.email || 'Correction Workflow';
      if (row.target === 'STUDENT' && row.studentId) {
        await this.prisma.dailyAttendance.upsert({
          where: {
            tenantId_studentId_date: {
              tenantId,
              studentId: row.studentId,
              date: row.date,
            },
          },
          update: {
            status: row.requestedStatus,
            isManuallyEdited: true,
            editedBy: editor,
            editReason: row.reason,
          },
          create: {
            tenantId,
            studentId: row.studentId,
            date: row.date,
            status: row.requestedStatus,
            isManuallyEdited: true,
            editedBy: editor,
            editReason: row.reason,
          },
        });
      } else if (row.target === 'STAFF' && row.membershipId) {
        await this.prisma.staffAttendance.upsert({
          where: {
            tenantId_membershipId_date: {
              tenantId,
              membershipId: row.membershipId,
              date: row.date,
            },
          },
          update: {
            status: row.requestedStatus,
            source: 'MANUAL',
            editedBy: editor,
            remarks: row.reason,
          },
          create: {
            tenantId,
            membershipId: row.membershipId,
            date: row.date,
            status: row.requestedStatus,
            source: 'MANUAL',
            editedBy: editor,
            remarks: row.reason,
          },
        });
      }
    }

    const updated = await this.prisma.attendanceCorrectionRequest.update({
      where: { id: row.id },
      data: {
        status: (action === 'APPROVE' ? 'APPROVED' : 'REJECTED') as any,
        reviewedByName: actor.email || 'Reviewer',
        reviewedById: actor.sub || null,
        reviewedAt: new Date(),
        reviewRemarks: body?.remarks?.trim() || null,
      },
      include: this.correctionInclude(),
    });

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action:
          action === 'APPROVE'
            ? 'ATTENDANCE_CORRECTION_APPROVED'
            : 'ATTENDANCE_CORRECTION_REJECTED',
        resource: 'AttendanceCorrectionRequest',
        details: { correctionId: row.id },
      },
    });

    return { success: true, correction: await this.mapCorrection(updated) };
  }

  // -----------------------------------------------------------------------
  // Alerts (derived statutory compliance engine)
  // -----------------------------------------------------------------------

  async getAlerts(tenantId: string) {
    const policy = await this.ensurePolicy(tenantId);
    const threshold = policy.minimumPercentage;
    const consecutiveTrigger = policy.consecutiveDaysAlertTrigger;
    const today = parseDateOnly();
    const windowStart = addDays(today, -120);

    const [students, records, sections, ackRows] = await Promise.all([
      this.prisma.student.findMany({
        where: { tenantId, status: 'ACTIVE', recordType: 'REGULAR' },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          rollNo: true,
          admissionNo: true,
          section: { select: { id: true, name: true, class: { select: { name: true } } } },
        },
      }),
      this.prisma.dailyAttendance.findMany({
        where: { tenantId, date: { gte: windowStart, lte: today } },
        orderBy: { date: 'desc' },
        select: { studentId: true, status: true, date: true },
      }),
      this.prisma.section.findMany({
        where: { class: { tenantId } },
        select: { id: true, name: true, class: { select: { name: true } } },
      }),
      this.prisma.attendanceAlertAck.findMany({ where: { tenantId } }),
    ]);

    const ackSet = new Set(ackRows.map((a) => a.alertKey));
    const recordsByStudent = new Map<string, Array<{ status: string; date: Date }>>();
    for (const r of records) {
      const list = recordsByStudent.get(r.studentId) || [];
      list.push({ status: r.status, date: r.date });
      recordsByStudent.set(r.studentId, list);
    }

    const alerts: any[] = [];
    const studentBysection = new Map<string, any[]>();

    for (const student of students) {
      const list = recordsByStudent.get(student.id) || [];
      const name = `${student.firstName} ${student.lastName || ''}`.trim();
      const meta = `${student.section?.class?.name || ''}-${student.section?.name || ''} • Roll #${student.rollNo || '--'} • ${student.admissionNo}`;

      if (!studentBysection.has(student.section?.id || '')) {
        studentBysection.set(student.section?.id || '', []);
      }

      // 1. Below statutory threshold
      if (list.length >= 10) {
        const present = list.filter((r) => r.status === 'PRESENT' || r.status === 'LATE').length +
          list.filter((r) => r.status === 'HALF_DAY').length * 0.5;
        const pct = Math.round((present / list.length) * 100);
        if (pct < threshold) {
          alerts.push({
            id: `low-${student.id}`,
            alertKey: `low-${student.id}`,
            type: 'Below 75% Threshold',
            severity: pct < threshold - 10 ? 'high' : 'medium',
            title: `Attendance below statutory ${threshold}% threshold`,
            description: `${name} stands at ${pct}% across ${list.length} recorded instructional days, below the CBSE ${threshold}% admit-card requirement.`,
            targetId: student.id,
            targetName: name,
            targetMeta: meta,
            attendancePercentage: pct,
            dateTriggered: isoDate(list[0]?.date || today),
          });
        }
      }

      // 2. Consecutive absences
      let consecutive = 0;
      for (const r of list) {
        if (r.status === 'ABSENT') consecutive += 1;
        else break;
      }
      if (consecutive >= consecutiveTrigger) {
        alerts.push({
          id: `consec-${student.id}`,
          alertKey: `consec-${student.id}`,
          type: 'Consecutive Absences',
          severity: 'high',
          title: `${consecutive} consecutive unexcused absences`,
          description: `${name} has been marked absent for ${consecutive} consecutive instructional days without an approved leave request.`,
          targetId: student.id,
          targetName: name,
          targetMeta: meta,
          consecutiveDays: consecutive,
          dateTriggered: isoDate(list[0]?.date || today),
        });
      }

      // 3. Frequent late arrivals (last 30 days)
      const last30 = list.filter(
        (r) => r.date.getTime() >= addDays(today, -30).getTime()
      );
      const lateCount = last30.filter((r) => r.status === 'LATE').length;
      if (lateCount >= 5) {
        alerts.push({
          id: `late-${student.id}`,
          alertKey: `late-${student.id}`,
          type: 'Frequent Late Arrival',
          severity: 'medium',
          title: `Frequent late arrival (${lateCount} times in 30 days)`,
          description: `${name} has reported late ${lateCount} times in the last 30 days. Punctuality counselling and parent communication are recommended.`,
          targetId: student.id,
          targetName: name,
          targetMeta: meta,
          consecutiveDays: lateCount,
          dateTriggered: isoDate(today),
        });
      }
    }

    // 4. Class absentee spike (today)
    const todayRecords = records.filter((r) => r.date.getTime() === today.getTime());
    const todayBySection = new Map<string, { present: number; total: number }>();
    const studentSection = new Map(students.map((s) => [s.id, s.section?.id || '']));
    const sectionMeta = new Map(sections.map((s) => [s.id, s]));
    for (const r of todayRecords) {
      const sid = studentSection.get(r.studentId) || '';
      if (!sid) continue;
      const agg = todayBySection.get(sid) || { present: 0, total: 0 };
      agg.total += 1;
      if (r.status === 'PRESENT' || r.status === 'LATE') agg.present += 1;
      todayBySection.set(sid, agg);
    }
    for (const [sid, agg] of todayBySection.entries()) {
      if (agg.total >= 10) {
        const pct = Math.round((agg.present / agg.total) * 100);
        if (pct < 85) {
          const sec = sectionMeta.get(sid);
          const label = `${sec?.class?.name || ''}-${sec?.name || ''}`;
          alerts.push({
            id: `class-${sid}-${isoDate(today)}`,
            alertKey: `class-${sid}-${isoDate(today)}`,
            type: 'Class Absentee Spike',
            severity: pct < 75 ? 'high' : 'medium',
            title: `Class-wide absentee spike in ${label}`,
            description: `${label} recorded ${pct}% turnout today (${agg.present}/${agg.total}). Investigate possible local event, transport disruption or exam absence.`,
            targetId: sid,
            targetName: label,
            targetMeta: `${agg.total} students marked`,
            attendancePercentage: pct,
            dateTriggered: isoDate(today),
          });
        }
      }
    }

    // 5. Staff absentees today
    const staff = await this.getStaffMemberships(tenantId);
    const staffRecords = await this.prisma.staffAttendance.findMany({
      where: { tenantId, date: today, status: { in: ['ABSENT', 'ON_LEAVE'] } },
    });
    const staffById = new Map(staff.map((s) => [s.id, s]));
    for (const rec of staffRecords) {
      const member = staffById.get(rec.membershipId);
      if (!member) continue;
      const name = member.user?.name || member.user?.email || 'Staff Member';
      alerts.push({
        id: `staff-${rec.membershipId}-${isoDate(today)}`,
        alertKey: `staff-${rec.membershipId}-${isoDate(today)}`,
        type: 'Staff Absentee',
        severity: rec.status === 'ABSENT' ? 'medium' : 'low',
        title: rec.status === 'ABSENT' ? 'Unauthorised staff absence' : 'Staff on approved leave',
        description: `${name} (${departmentFor(member.role, member.designation)}) is marked ${STATUS_LABEL[rec.status]} today. Review substitution or duty allocation.`,
        targetId: rec.membershipId,
        targetName: name,
        targetMeta: `${employeeCode(rec.membershipId)} • ${departmentFor(member.role, member.designation)}`,
        dateTriggered: isoDate(today),
      });
    }

    const active = alerts.filter((a) => !ackSet.has(a.alertKey));
    const rank: Record<string, number> = { high: 0, medium: 1, low: 2 };
    active.sort((a, b) => {
      const r = (rank[a.severity] ?? 3) - (rank[b.severity] ?? 3);
      if (r !== 0) return r;
      return String(b.dateTriggered).localeCompare(String(a.dateTriggered));
    });

    return { success: true, alerts: active, counts: this.alertCounts(active) };
  }

  private alertCounts(alerts: any[]) {
    return {
      total: alerts.length,
      high: alerts.filter((a) => a.severity === 'high').length,
      medium: alerts.filter((a) => a.severity === 'medium').length,
      low: alerts.filter((a) => a.severity === 'low').length,
      below75: alerts.filter((a) => a.type === 'Below 75% Threshold').length,
    };
  }

  async acknowledgeAlert(tenantId: string, alertKey: string, actor: JwtPayload) {
    const clean = String(alertKey || '').trim();
    if (!clean) throw new BadRequestException('alertKey is required.');
    await this.prisma.attendanceAlertAck.upsert({
      where: { tenantId_alertKey: { tenantId, alertKey: clean } },
      update: { acknowledgedBy: actor.email || 'Reviewer', acknowledgedAt: new Date() },
      create: { tenantId, alertKey: clean, acknowledgedBy: actor.email || 'Reviewer' },
    });
    return { success: true, alertKey: clean };
  }

  async notifyGuardian(
    tenantId: string,
    actor: JwtPayload,
    body: { studentId?: string; message?: string; channel?: string }
  ) {
    const studentId = String(body?.studentId || '').trim();
    if (!studentId) throw new BadRequestException('studentId is required.');
    const student = await this.prisma.student.findFirst({
      where: { id: studentId, tenantId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        guardians: { where: { isPrimary: true }, take: 1, select: { fullName: true, phone: true } },
      },
    });
    if (!student) throw new NotFoundException('Student not found.');
    const guardian = student.guardians[0];
    if (!guardian?.phone) {
      throw new BadRequestException('No primary guardian contact number is recorded for this student.');
    }
    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'ATTENDANCE_NOTICE_DISPATCHED',
        resource: 'Student',
        details: {
          studentId,
          channel: body?.channel || 'SMS',
          message: body?.message || '',
          guardianPhone: guardian.phone,
        },
      },
    });
    return {
      success: true,
      channel: body?.channel || 'SMS',
      guardianName: guardian.fullName,
      guardianContact: guardian.phone,
      dispatchedAt: new Date().toISOString(),
    };
  }

  // -----------------------------------------------------------------------
  // Dashboard
  // -----------------------------------------------------------------------

  async getDashboard(tenantId: string, dateStr?: string) {
    const targetDate = parseDateOnly(dateStr);
    const policy = await this.ensurePolicy(tenantId);

    const [totalStudents, studentRecords, staff, staffRecords, pendingLeaves, pendingCorrections, sections, alertsResult] =
      await Promise.all([
        this.prisma.student.count({
          where: { tenantId, status: 'ACTIVE', recordType: 'REGULAR' },
        }),
        this.prisma.dailyAttendance.findMany({
          where: { tenantId, date: targetDate },
          select: { status: true },
        }),
        this.getStaffMemberships(tenantId),
        this.prisma.staffAttendance.findMany({
          where: { tenantId, date: targetDate },
          select: { status: true },
        }),
        this.prisma.studentLeaveRequest.count({ where: { tenantId, status: 'PENDING' } }),
        this.prisma.attendanceCorrectionRequest.count({ where: { tenantId, status: 'PENDING' } }),
        this.prisma.section.findMany({
          where: { class: { tenantId } },
          select: { id: true },
        }),
        this.getAlerts(tenantId),
      ]);

    const countStatus = (rows: Array<{ status: string }>) => {
      const out = { PRESENT: 0, ABSENT: 0, LATE: 0, HALF_DAY: 0, ON_LEAVE: 0 };
      for (const r of rows) {
        if (r.status in out) (out as any)[r.status] += 1;
      }
      return out;
    };

    const student = countStatus(studentRecords);
    const staffCounts = countStatus(staffRecords);
    const markedStudents = studentRecords.length;
    const studentRate = markedStudents
      ? Math.round(((student.PRESENT + student.LATE + student.HALF_DAY * 0.5) / markedStudents) * 1000) / 10
      : 0;
    const markedStaff = staffRecords.length;
    const staffRate = markedStaff
      ? Math.round(((staffCounts.PRESENT + staffCounts.LATE + staffCounts.HALF_DAY * 0.5) / markedStaff) * 1000) / 10
      : 0;

    const sectionsWithRecords = new Set(
      (
        await this.prisma.dailyAttendance.findMany({
          where: { tenantId, date: targetDate },
          select: { student: { select: { sectionId: true } } },
        })
      ).map((r) => r.student?.sectionId)
    );

    // 7-day trend
    const trendStart = addDays(targetDate, -6);
    const [studentTrendRows, staffTrendRows] = await Promise.all([
      this.prisma.dailyAttendance.findMany({
        where: { tenantId, date: { gte: trendStart, lte: targetDate } },
        select: { date: true, status: true },
      }),
      this.prisma.staffAttendance.findMany({
        where: { tenantId, date: { gte: trendStart, lte: targetDate } },
        select: { date: true, status: true },
      }),
    ]);

    const dailyTrend: Array<{ date: string; studentRate: number; staffRate: number }> = [];
    for (let i = 0; i < 7; i += 1) {
      const day = addDays(trendStart, i);
      const key = isoDate(day);
      const sRows = studentTrendRows.filter((r) => isoDate(r.date) === key);
      const tRows = staffTrendRows.filter((r) => isoDate(r.date) === key);
      const sp = sRows.filter((r) => r.status === 'PRESENT' || r.status === 'LATE').length;
      const tp = tRows.filter((r) => r.status === 'PRESENT' || r.status === 'LATE').length;
      dailyTrend.push({
        date: day.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
        studentRate: sRows.length ? Math.round((sp / sRows.length) * 1000) / 10 : 0,
        staffRate: tRows.length ? Math.round((tp / tRows.length) * 1000) / 10 : 0,
      });
    }

    // Class-wise rates for the selected date
    const classRows = await this.prisma.dailyAttendance.findMany({
      where: { tenantId, date: targetDate },
      select: {
        status: true,
        student: {
          select: { section: { select: { class: { select: { name: true } } } } },
        },
      },
    });
    const classAgg = new Map<string, { present: number; total: number }>();
    for (const row of classRows) {
      const name = row.student?.section?.class?.name || 'Unassigned';
      const agg = classAgg.get(name) || { present: 0, total: 0 };
      agg.total += 1;
      if (row.status === 'PRESENT' || row.status === 'LATE') agg.present += 1;
      classAgg.set(name, agg);
    }
    const classwise = Array.from(classAgg.entries())
      .map(([className, agg]) => ({
        class: className,
        rate: agg.total ? Math.round((agg.present / agg.total) * 1000) / 10 : 0,
      }))
      .sort((a, b) => a.class.localeCompare(b.class, undefined, { numeric: true }));

    const pendingLeaveList = await this.prisma.studentLeaveRequest.findMany({
      where: { tenantId, status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
      take: 5,
      include: {
        student: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            rollNo: true,
            section: { select: { name: true, class: { select: { name: true } } } },
            guardians: {
              where: { isPrimary: true },
              take: 1,
              select: { fullName: true, phone: true },
            },
          },
        },
      },
    });

    const todayHoliday = await this.prisma.attendanceHoliday.findFirst({
      where: { tenantId, date: targetDate },
    });

    return {
      success: true,
      date: isoDate(targetDate),
      holiday: todayHoliday
        ? { name: todayHoliday.name, type: todayHoliday.type }
        : isSunday(targetDate)
          ? { name: 'Sunday', type: 'WEEKLY_OFF' }
          : null,
      policy: this.policyToConfig(policy),
      kpis: {
        totalStudents,
        studentsPresentToday: student.PRESENT,
        studentsAbsentToday: student.ABSENT,
        studentsOnLeaveToday: student.ON_LEAVE,
        studentsLateToday: student.LATE,
        studentsHalfDayToday: student.HALF_DAY,
        markedStudentsToday: markedStudents,
        studentAttendanceRate: studentRate,
        totalStaff: staff.length,
        staffPresentToday: staffCounts.PRESENT,
        staffAbsentToday: staffCounts.ABSENT,
        staffOnLeaveToday: staffCounts.ON_LEAVE,
        staffAttendanceRate: staffRate,
        pendingLeaveApprovals: pendingLeaves,
        pendingCorrectionRequests: pendingCorrections,
        activeLowAttendanceAlerts: alertsResult.counts.below75,
        activeAlerts: alertsResult.counts.total,
        unsubmittedClassSections: Math.max(0, sections.length - sectionsWithRecords.size),
        totalSections: sections.length,
      },
      distribution: [
        { name: 'Present', value: student.PRESENT, color: '#10b981' },
        { name: 'Late', value: student.LATE, color: '#f59e0b' },
        { name: 'Half Day', value: student.HALF_DAY, color: '#8b5cf6' },
        { name: 'On Leave', value: student.ON_LEAVE, color: '#3b82f6' },
        { name: 'Absent', value: student.ABSENT, color: '#f43f5e' },
        { name: 'Not Marked', value: Math.max(0, totalStudents - markedStudents), color: '#cbd5e1' },
      ],
      dailyTrend,
      classwise,
      alerts: alertsResult.alerts.slice(0, 5),
      alertCounts: alertsResult.counts,
      pendingLeaves: await Promise.all(pendingLeaveList.map((l) => this.mapLeave(l))),
    };
  }

  // -----------------------------------------------------------------------
  // Monthly register (students + staff)
  // -----------------------------------------------------------------------

  async getRegister(
    tenantId: string,
    query: { month?: string; sectionId?: string; type?: string }
  ) {
    const { year, month, start, end } = parseMonth(query?.month);
    const type = (query?.type || 'student').toLowerCase();

    const holidays = await this.prisma.attendanceHoliday.findMany({
      where: { tenantId, date: { gte: start, lt: end } },
    });
    const holidayMap = new Map(holidays.map((h) => [isoDate(h.date), h]));

    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const dayMeta: Array<{ day: number; date: string; type: 'working' | 'sunday' | 'holiday'; name?: string }> = [];
    for (let day = 1; day <= daysInMonth; day += 1) {
      const d = new Date(Date.UTC(year, month - 1, day));
      const key = isoDate(d);
      const holiday = holidayMap.get(key);
      dayMeta.push({
        day,
        date: key,
        type: holiday ? 'holiday' : isSunday(d) ? 'sunday' : 'working',
        name: holiday?.name,
      });
    }

    if (type === 'staff') {
      const memberships = await this.getStaffMemberships(tenantId);
      const ids = memberships.map((m) => m.id);
      const records = ids.length
        ? await this.prisma.staffAttendance.findMany({
            where: { tenantId, date: { gte: start, lt: end }, membershipId: { in: ids } },
          })
        : [];
      const byMembership = new Map<string, Array<{ date: Date; status: string }>>();
      for (const r of records) {
        const list = byMembership.get(r.membershipId) || [];
        list.push({ date: r.date, status: r.status });
        byMembership.set(r.membershipId, list);
      }
      const rows = memberships.map((m) => {
        const list = byMembership.get(m.id) || [];
        const dayMap: Record<string, string> = {};
        for (const d of dayMeta) {
          const rec = list.find((r) => isoDate(r.date) === d.date);
          dayMap[String(d.day)] =
            d.type === 'holiday' ? 'Holiday' : d.type === 'sunday' ? 'Sunday' : rec ? STATUS_LABEL[rec.status] : 'Not Marked';
        }
        const present = list.filter((r) => r.status === 'PRESENT' || r.status === 'LATE').length;
        const absent = list.filter((r) => r.status === 'ABSENT').length;
        const leave = list.filter((r) => r.status === 'ON_LEAVE').length;
        const late = list.filter((r) => r.status === 'LATE').length;
        return {
          employeeId: employeeCode(m.id),
          membershipId: m.id,
          employeeName: m.user?.name || m.user?.email || 'Staff Member',
          department: departmentFor(m.role, m.designation),
          designation: m.designation || ROLE_LABEL[m.role] || 'Staff',
          days: dayMap,
          totalPresent: present,
          totalAbsent: absent,
          totalLeave: leave,
          totalLate: late,
          markedDays: list.length,
          attendancePercentage: list.length ? Math.round((present / list.length) * 100) : 0,
        };
      });
      return {
        success: true,
        month: `${year}-${String(month).padStart(2, '0')}`,
        type: 'staff',
        days: dayMeta,
        rows,
      };
    }

    const students = await this.prisma.student.findMany({
      where: {
        tenantId,
        status: 'ACTIVE',
        recordType: 'REGULAR',
        ...(query?.sectionId ? { sectionId: query.sectionId } : {}),
      },
      orderBy: [{ rollNo: 'asc' }, { firstName: 'asc' }],
      select: {
        id: true,
        firstName: true,
        lastName: true,
        admissionNo: true,
        rollNo: true,
        section: { select: { id: true, name: true, class: { select: { name: true } } } },
      },
    });
    const ids = students.map((s) => s.id);
    const records = ids.length
      ? await this.prisma.dailyAttendance.findMany({
          where: { tenantId, date: { gte: start, lt: end }, studentId: { in: ids } },
        })
      : [];
    const byStudent = new Map<string, Array<{ date: Date; status: string }>>();
    for (const r of records) {
      const list = byStudent.get(r.studentId) || [];
      list.push({ date: r.date, status: r.status });
      byStudent.set(r.studentId, list);
    }

    const rows = students.map((s) => {
      const list = byStudent.get(s.id) || [];
      const dayMap: Record<string, string> = {};
      for (const d of dayMeta) {
        const rec = list.find((r) => isoDate(r.date) === d.date);
        dayMap[String(d.day)] =
          d.type === 'holiday' ? 'Holiday' : d.type === 'sunday' ? 'Sunday' : rec ? STATUS_LABEL[rec.status] : 'Not Marked';
      }
      const present = list.filter((r) => r.status === 'PRESENT' || r.status === 'LATE').length;
      const absent = list.filter((r) => r.status === 'ABSENT').length;
      const leave = list.filter((r) => r.status === 'ON_LEAVE').length;
      const late = list.filter((r) => r.status === 'LATE').length;
      return {
        studentId: s.id,
        admissionNo: s.admissionNo,
        rollNumber: s.rollNo || '',
        studentName: `${s.firstName} ${s.lastName || ''}`.trim(),
        className: s.section?.class?.name || '',
        sectionName: s.section?.name || '',
        days: dayMap,
        totalPresent: present,
        totalAbsent: absent,
        totalLeave: leave,
        totalLate: late,
        markedDays: list.length,
        attendancePercentage: list.length
          ? Math.round(((present + late * 0) / list.length) * 100)
          : 0,
      };
    });

    return {
      success: true,
      month: `${year}-${String(month).padStart(2, '0')}`,
      type: 'student',
      days: dayMeta,
      rows,
    };
  }

  // -----------------------------------------------------------------------
  // Calendar / holidays
  // -----------------------------------------------------------------------

  async getCalendar(tenantId: string, query: { month?: string; scope?: string }) {
    const { year, month, start, end } = parseMonth(query?.month);
    const scope = (query?.scope || 'school').toLowerCase();

    const [holidays, studentRows, staffRows] = await Promise.all([
      this.prisma.attendanceHoliday.findMany({
        where: { tenantId, date: { gte: start, lt: end } },
        orderBy: { date: 'asc' },
      }),
      this.prisma.dailyAttendance.findMany({
        where: { tenantId, date: { gte: start, lt: end } },
        select: { date: true, status: true },
      }),
      this.prisma.staffAttendance.findMany({
        where: { tenantId, date: { gte: start, lt: end } },
        select: { date: true, status: true },
      }),
    ]);

    const holidayMap = new Map(holidays.map((h) => [isoDate(h.date), h]));
    const rows = scope === 'staff' ? staffRows : studentRows;
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const days = [];
    let workingDays = 0;
    let holidayCount = 0;
    let sundayCount = 0;

    for (let day = 1; day <= daysInMonth; day += 1) {
      const d = new Date(Date.UTC(year, month - 1, day));
      const key = isoDate(d);
      const holiday = holidayMap.get(key);
      const isSun = isSunday(d);
      if (holiday) holidayCount += 1;
      else if (isSun) sundayCount += 1;
      else workingDays += 1;

      const dayRows = rows.filter((r) => isoDate(r.date) === key);
      const present = dayRows.filter((r) => r.status === 'PRESENT' || r.status === 'LATE').length;
      const absent = dayRows.filter((r) => r.status === 'ABSENT').length;
      const onLeave = dayRows.filter((r) => r.status === 'ON_LEAVE').length;
      const late = dayRows.filter((r) => r.status === 'LATE').length;
      const rate = dayRows.length ? Math.round((present / dayRows.length) * 1000) / 10 : 0;

      days.push({
        day,
        date: key,
        type: holiday ? 'holiday' : isSun ? 'sunday' : 'working',
        holidayName: holiday?.name || undefined,
        holidayType: holiday?.type || undefined,
        studentAttendanceRate: dayRows.length ? rate : undefined,
        totalPresent: present,
        totalAbsent: absent,
        totalOnLeave: onLeave,
        lateArrivals: late,
        marked: dayRows.length,
      });
    }

    return {
      success: true,
      month: `${year}-${String(month).padStart(2, '0')}`,
      scope,
      summary: { workingDays, holidays: holidayCount, sundays: sundayCount, daysInMonth },
      holidays: holidays.map((h) => ({
        id: h.id,
        date: isoDate(h.date),
        name: h.name,
        type: h.type,
        description: h.description || undefined,
      })),
      days,
    };
  }

  async addHoliday(tenantId: string, body: Record<string, any>, actor?: JwtPayload) {
    const date = parseDateOnly(body?.date);
    const name = String(body?.name || '').trim();
    if (!name) throw new BadRequestException('name is required.');
    const typeRaw = String(body?.type || 'HOLIDAY').toUpperCase();
    const allowed = new Set(['HOLIDAY', 'WEEKLY_OFF', 'EXAM', 'EVENT']);
    const type = allowed.has(typeRaw) ? typeRaw : 'HOLIDAY';

    const holiday = await this.prisma.attendanceHoliday.upsert({
      where: { tenantId_date: { tenantId, date } },
      update: { name, type: type as any, description: body?.description || null },
      create: { tenantId, date, name, type: type as any, description: body?.description || null },
    });

    await this.prisma.auditLog
      .create({
        data: {
          tenantId,
          userId: actor?.sub || null,
          action: 'SCHOOL_HOLIDAY_DECLARED',
          resource: 'AttendanceHoliday',
          details: {
            holidayId: holiday.id,
            date: isoDate(holiday.date),
            name: holiday.name,
            type: holiday.type,
            broadcastToStaff: true,
            broadcastToParents: true,
          },
        },
      })
      .catch(() => {});

    return {
      success: true,
      holiday: {
        id: holiday.id,
        date: isoDate(holiday.date),
        name: holiday.name,
        type: holiday.type,
        description: holiday.description || undefined,
      },
    };
  }

  async deleteHoliday(tenantId: string, holidayId: string) {
    const holiday = await this.prisma.attendanceHoliday.findFirst({
      where: { id: holidayId, tenantId },
    });
    if (!holiday) throw new NotFoundException('Holiday not found.');
    await this.prisma.attendanceHoliday.delete({ where: { id: holiday.id } });
    return { success: true, id: holiday.id };
  }

  // -----------------------------------------------------------------------
  // Reports
  // -----------------------------------------------------------------------

  async getReport(
    tenantId: string,
    query: { type?: string; date?: string; month?: string; sectionId?: string }
  ) {
    const type = (query?.type || 'daily-summary').toLowerCase();

    if (type === 'daily-summary') {
      const date = parseDateOnly(query?.date);
      const sections = await this.prisma.section.findMany({
        where: { class: { tenantId } },
        orderBy: [{ class: { numericGrade: 'asc' } }, { name: 'asc' }],
        select: {
          id: true,
          name: true,
          class: { select: { name: true } },
          students: {
            where: { status: 'ACTIVE', recordType: 'REGULAR' },
            select: { id: true },
          },
        },
      });
      const records = await this.prisma.dailyAttendance.findMany({
        where: { tenantId, date },
        select: { student: { select: { sectionId: true } }, status: true },
      });
      const rows = sections.map((sec) => {
        const secRecords = records.filter((r) => r.student?.sectionId === sec.id);
        const present = secRecords.filter((r) => r.status === 'PRESENT').length;
        const absent = secRecords.filter((r) => r.status === 'ABSENT').length;
        const onLeave = secRecords.filter((r) => r.status === 'ON_LEAVE').length;
        const late = secRecords.filter((r) => r.status === 'LATE').length;
        const halfDay = secRecords.filter((r) => r.status === 'HALF_DAY').length;
        const enrolled = sec.students.length;
        return {
          sectionId: sec.id,
          classSection: `${sec.class?.name || ''}-${sec.name}`,
          enrolled,
          present,
          absent,
          onLeave,
          late,
          halfDay,
          marked: secRecords.length,
          percentage: secRecords.length
            ? Math.round(((present + late + halfDay * 0.5) / secRecords.length) * 1000) / 10
            : 0,
          submitted: secRecords.length > 0,
        };
      });
      return { success: true, type, date: isoDate(date), rows };
    }

    if (type === 'chronic-absenteeism' || type === 'cbse-certificate') {
      const { start, end } = parseMonth(query?.month);
      const students = await this.prisma.student.findMany({
        where: {
          tenantId,
          status: 'ACTIVE',
          recordType: 'REGULAR',
          ...(query?.sectionId ? { sectionId: query.sectionId } : {}),
        },
        orderBy: [{ rollNo: 'asc' }],
        select: {
          id: true,
          firstName: true,
          lastName: true,
          admissionNo: true,
          rollNo: true,
          section: { select: { name: true, class: { select: { name: true } } } },
        },
      });
      const ids = students.map((s) => s.id);
      const records = ids.length
        ? await this.prisma.dailyAttendance.findMany({
            where: { tenantId, date: { gte: start, lt: end }, studentId: { in: ids } },
            select: { studentId: true, status: true },
          })
        : [];
      const threshold = (await this.ensurePolicy(tenantId)).minimumPercentage;
      const rows = students
        .map((s) => {
          const list = records.filter((r) => r.studentId === s.id);
          const attended = list.filter((r) => r.status === 'PRESENT' || r.status === 'LATE').length;
          const pct = list.length ? Math.round((attended / list.length) * 1000) / 10 : 0;
          return {
            studentId: s.id,
            rollNumber: s.rollNo || '',
            studentName: `${s.firstName} ${s.lastName || ''}`.trim(),
            admissionNo: s.admissionNo,
            classSection: `${s.section?.class?.name || ''}-${s.section?.name || ''}`,
            totalHeld: list.length,
            attended,
            percentage: pct,
            eligible: pct >= threshold,
          };
        })
        .filter((r) => (type === 'chronic-absenteeism' ? r.totalHeld > 0 && r.percentage < threshold : true))
        .sort((a, b) => a.percentage - b.percentage);
      return { success: true, type, month: query?.month || null, threshold, rows };
    }

    if (type === 'monthly-class') {
      return this.getRegister(tenantId, {
        month: query?.month,
        sectionId: query?.sectionId,
        type: 'student',
      });
    }

    if (type === 'staff-biometric-lop') {
      return this.getRegister(tenantId, { month: query?.month, type: 'staff' });
    }

    throw new BadRequestException(`Unknown report type: ${type}`);
  }

  async exportReportCsv(
    tenantId: string,
    query: { type?: string; date?: string; month?: string; sectionId?: string }
  ): Promise<{ filename: string; csv: string }> {
    const type = (query?.type || 'daily-summary').toLowerCase();
    const report: any = await this.getReport(tenantId, query);
    const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    let rows: any[] = [];
    let columns: Array<{ key: string; label: string }> = [];

    if (type === 'daily-summary') {
      columns = [
        { key: 'classSection', label: 'Class & Section' },
        { key: 'enrolled', label: 'Enrolled' },
        { key: 'present', label: 'Present' },
        { key: 'absent', label: 'Absent' },
        { key: 'onLeave', label: 'On Leave' },
        { key: 'late', label: 'Late' },
        { key: 'percentage', label: 'Turnout %' },
      ];
      rows = report.rows;
    } else if (type === 'staff-biometric-lop') {
      columns = [
        { key: 'employeeId', label: 'Employee ID' },
        { key: 'employeeName', label: 'Employee Name' },
        { key: 'department', label: 'Department' },
        { key: 'totalPresent', label: 'Present' },
        { key: 'totalAbsent', label: 'Absent' },
        { key: 'totalLeave', label: 'On Leave' },
        { key: 'totalLate', label: 'Late' },
        { key: 'attendancePercentage', label: 'Attendance %' },
      ];
      rows = report.rows;
    } else if (type === 'chronic-absenteeism' || type === 'cbse-certificate') {
      columns = [
        { key: 'rollNumber', label: 'Roll No' },
        { key: 'studentName', label: 'Student Name' },
        { key: 'admissionNo', label: 'Admission No' },
        { key: 'classSection', label: 'Class & Section' },
        { key: 'totalHeld', label: 'Total Held' },
        { key: 'attended', label: 'Attended' },
        { key: 'percentage', label: 'Attendance %' },
        { key: 'eligible', label: 'Exam Eligible' },
      ];
      rows = report.rows;
    } else {
      columns = [
        { key: 'rollNumber', label: 'Roll No' },
        { key: 'studentName', label: 'Student Name' },
        { key: 'totalPresent', label: 'Present' },
        { key: 'totalAbsent', label: 'Absent' },
        { key: 'totalLeave', label: 'On Leave' },
        { key: 'totalLate', label: 'Late' },
        { key: 'attendancePercentage', label: 'Attendance %' },
      ];
      rows = report.rows || [];
    }

    const header = columns.map((c) => escape(c.label)).join(',');
    const body = rows
      .map((row) => columns.map((c) => escape(row[c.key])).join(','))
      .join('\r\n');
    const suffix = query?.month || query?.date || isoDate(parseDateOnly());
    return {
      filename: `attendance-${type}-${suffix}.csv`,
      csv: `\uFEFF${header}\r\n${body}`,
    };
  }

  // -----------------------------------------------------------------------
  // Kiosk (hardware punch ingestion)
  // -----------------------------------------------------------------------

  async getKioskStudents(tenantId: string, query: { search?: string }) {
    const students = await this.prisma.student.findMany({
      where: {
        tenantId,
        status: 'ACTIVE',
        ...(query?.search
          ? {
              OR: [
                { firstName: { contains: query.search, mode: 'insensitive' } },
                { lastName: { contains: query.search, mode: 'insensitive' } },
                { admissionNo: { contains: query.search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: [{ rollNo: 'asc' }],
      take: 100,
      select: {
        id: true,
        admissionNo: true,
        rollNo: true,
        firstName: true,
        lastName: true,
        photoUrl: true,
        section: { select: { name: true, class: { select: { name: true } } } },
      },
    });
    return {
      success: true,
      students: students.map((s) => ({
        id: s.id,
        admissionNo: s.admissionNo,
        rollNumber: s.rollNo || '',
        fullName: `${s.firstName} ${s.lastName || ''}`.trim(),
        photoUrl: s.photoUrl || null,
        className: s.section?.class?.name || '',
        sectionName: s.section?.name || '',
      })),
    };
  }

  async getKioskLogs(tenantId: string, dateStr?: string) {
    const targetDate = parseDateOnly(dateStr);
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    const istStart = new Date(targetDate.getTime() - istOffsetMs);
    const istEnd = new Date(addDays(targetDate, 1).getTime() - istOffsetMs);
    const events = await this.prisma.attendanceEvent.findMany({
      where: {
        tenantId,
        eventTimestamp: { gte: istStart, lt: istEnd },
      },
      orderBy: { eventTimestamp: 'desc' },
      take: 200,
      include: {
        student: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            admissionNo: true,
            rollNo: true,
            photoUrl: true,
            section: { select: { name: true, class: { select: { name: true } } } },
          },
        },
        device: { select: { name: true } },
      },
    });

    return {
      success: true,
      date: isoDate(targetDate),
      count: events.length,
      logs: events.map((e) => ({
        id: e.id,
        studentId: e.studentId,
        studentName: `${e.student?.firstName || ''} ${e.student?.lastName || ''}`.trim(),
        admissionNo: e.student?.admissionNo || '',
        rollNumber: e.student?.rollNo || '',
        className: e.student?.section?.class?.name || '',
        sectionName: e.student?.section?.name || '',
        photoUrl: e.student?.photoUrl || null,
        punchTimestamp: e.eventTimestamp.toISOString(),
        punchTimeDisplay: e.eventTimestamp.toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
          timeZone: 'Asia/Kolkata',
        }),
        source:
          e.source === 'REALTIME_FACE_TERMINAL'
            ? 'REALTIME_304MINI_FACE'
            : e.source === 'RFID_GATE_READER'
              ? 'RFID_GATE'
              : 'POSIFLOW_T6900_QR',
        deviceName: e.device?.name || (e.source === 'REALTIME_FACE_TERMINAL' ? 'Realtime Pro 304 Mini' : 'Posiflow QR Scanner'),
        direction: e.direction,
      })),
    };
  }

  async kioskPunch(tenantId: string, actor: JwtPayload, body: Record<string, any>) {
    const rawCode = String(body?.code || body?.admissionNo || '')
      .replace(/[\r\n\t]+/g, '')
      .trim();
    if (!rawCode) throw new BadRequestException('Student admission number / code is required.');

    const code = rawCode.startsWith('sqiqstudent.')
      ? rawCode.slice('sqiqstudent.'.length).trim()
      : rawCode;

    const isQrToken = code.startsWith('sqiq1.');
    const qrTokenHash = isQrToken ? createHash('sha256').update(code).digest('hex') : null;

    const student = await this.prisma.student.findFirst({
      where: {
        tenantId,
        status: 'ACTIVE',
        ...(qrTokenHash
          ? { qrTokenHash }
          : {
              OR: [
                { admissionNo: { equals: code, mode: 'insensitive' } },
                { id: code },
              ],
            }),
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        admissionNo: true,
        rollNo: true,
        photoUrl: true,
        qrTokenRevoked: true,
        sectionId: true,
        section: { select: { name: true, class: { select: { name: true } } } },
      },
    });
    if (!student) {
      // Check if code belongs to a Staff ID Card QR (sqiqstaff.<membershipId> or EMP-XXXX)
      const staffMembershipId = code.startsWith('sqiqstaff.')
        ? code.slice('sqiqstaff.'.length).trim()
        : null;

      const staffList = await this.prisma.tenantMembership.findMany({
        where: {
          tenantId,
          isActive: true,
          role: { not: 'PLATFORM_SUPER_ADMIN' },
          ...(staffMembershipId ? { id: staffMembershipId } : {}),
        },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          role: true,
          designation: true,
          assignedScope: true,
          user: { select: { id: true, name: true, email: true } },
        },
      });

      const targetLower = code.toLowerCase();
      const matchedStaffIndex = staffMembershipId
        ? staffList.length > 0
          ? 0
          : -1
        : staffList.findIndex((m, idx) => {
            const scope = (m.assignedScope as Record<string, any>) || {};
            const scopeEmpId = String(scope.employeeId || '').toLowerCase();
            const genEmpId = `emp-${String(idx + 1).padStart(4, '0')}`;
            return (
              m.id.toLowerCase() === targetLower ||
              scopeEmpId === targetLower ||
              genEmpId === targetLower
            );
          });

      if (matchedStaffIndex !== -1) {
        const staffMember = staffList[matchedStaffIndex];
        const scope = (staffMember.assignedScope as Record<string, any>) || {};
        const empCode =
          String(scope.employeeId || '').trim() ||
          `EMP-${String(matchedStaffIndex + 1).padStart(4, '0')}`;
        const department =
          String(scope.department || '').trim() ||
          departmentFor(staffMember.role, staffMember.designation);

        const today = parseDateOnly(undefined);
        const now = new Date();
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        const nowTime = `${hh}:${mm}`;

        const existingRec = await this.prisma.staffAttendance.findUnique({
          where: {
            tenantId_membershipId_date: {
              tenantId,
              membershipId: staffMember.id,
              date: today,
            },
          },
        });

        let direction: 'IN' | 'OUT' = 'IN';
        let alreadyMarked = false;
        let checkInOutTime = nowTime;
        let computedWorkMinutes: number | null = null;

        if (!existingRec) {
          await this.prisma.staffAttendance.create({
            data: {
              tenantId,
              membershipId: staffMember.id,
              date: today,
              status: 'PRESENT',
              checkInTime: nowTime,
              source: 'BIOMETRIC',
              remarks: 'QR ID Card Check-In',
              editedBy: actor.sub,
            },
          });
        } else if (existingRec.checkInTime && !existingRec.checkOutTime) {
          direction = 'OUT';
          const [inH, inM] = existingRec.checkInTime.split(':').map(Number);
          computedWorkMinutes =
            Number.isFinite(inH) && Number.isFinite(inM)
              ? Math.max(0, now.getHours() * 60 + now.getMinutes() - (inH * 60 + inM))
              : existingRec.workMinutes;
          await this.prisma.staffAttendance.update({
            where: { id: existingRec.id },
            data: {
              checkOutTime: nowTime,
              workMinutes: computedWorkMinutes,
              remarks: 'QR ID Card Check-Out',
              editedBy: actor.sub,
            },
          });
        } else {
          alreadyMarked = true;
          direction = existingRec.checkOutTime ? 'OUT' : 'IN';
          checkInOutTime = existingRec.checkOutTime || existingRec.checkInTime || nowTime;
        }

        if (!alreadyMarked && staffMember.user?.email) {
          void this.sendStaffAttendanceEmail({
            tenantId,
            recipientEmail: staffMember.user.email,
            recipientName: staffMember.user.name || staffMember.user.email,
            employeeId: empCode,
            date: isoDate(today),
            status: 'Present',
            direction,
            checkInTime: direction === 'IN' ? checkInOutTime : existingRec?.checkInTime,
            checkOutTime: direction === 'OUT' ? checkInOutTime : null,
            workMinutes: computedWorkMinutes,
            sourceLabel: 'QR ID Card Scanner',
          });
        }

        return {
          success: true,
          entityType: 'STAFF',
          direction,
          status: 'PRESENT',
          alreadyMarked,
          student: {
            id: staffMember.id,
            fullName: staffMember.user?.name || staffMember.user?.email || 'Staff Member',
            admissionNo: empCode,
            className: staffMember.designation || staffMember.role,
            sectionName: department,
            photoUrl: typeof scope.avatarUrl === 'string' ? scope.avatarUrl : null,
          },
          staff: {
            membershipId: staffMember.id,
            employeeId: empCode,
            fullName: staffMember.user?.name || staffMember.user?.email || 'Staff Member',
            designation: staffMember.designation || staffMember.role,
            department,
          },
        };
      }

      throw new NotFoundException(`No active student or staff found for code "${code}".`);
    }
    if (isQrToken && student.qrTokenRevoked) {
      throw new BadRequestException('This student QR ID token has been revoked. Please rotate QR.');
    }

    const requestedSource = String(body?.source || 'POSIFLOW_T6900_QR').toUpperCase();
    const source =
      requestedSource === 'REALTIME_304MINI_FACE'
        ? 'REALTIME_FACE_TERMINAL'
        : requestedSource === 'RFID_GATE'
          ? 'RFID_GATE_READER'
          : 'POSIFLOW_USB_SCANNER';

    const policy = await this.ensurePolicy(tenantId);
    const now = new Date();
    const cooldownSec = Math.max(5, policy.duplicateScanCooldownSec ?? 60);
    const cooldownWindow = Math.floor(now.getTime() / (cooldownSec * 1000));
    const idempotencyKey = createHash('sha256')
      .update(`${student.id}:${source}:${cooldownWindow}`)
      .digest('hex');

    const existingEvent = await this.prisma.attendanceEvent.findUnique({
      where: { idempotencyKey },
    });

    const today = parseDateOnly();
    const existingDaily = await this.prisma.dailyAttendance.findUnique({
      where: { tenantId_studentId_date: { tenantId, studentId: student.id, date: today } },
    });

    const recordingMode = policy.studentRecordingMode === 'IN_ONLY' ? 'IN_ONLY' : 'IN_AND_OUT';
    const minGapMs = Math.max(1, policy.minPunchGapMinutes ?? 60) * 60 * 1000;
    const elapsedFromIn = existingDaily?.firstPunchIn
      ? now.getTime() - existingDaily.firstPunchIn.getTime()
      : 0;

    let direction: 'IN' | 'OUT' = 'IN';
    let isDuplicate = Boolean(existingEvent);

    if (existingDaily?.firstPunchIn) {
      if (recordingMode === 'IN_ONLY') {
        isDuplicate = true;
      } else if (elapsedFromIn < minGapMs) {
        isDuplicate = true;
      } else {
        direction = 'OUT';
      }
    }

    if (!existingEvent && !isDuplicate) {
      await this.prisma.attendanceEvent.create({
        data: {
          tenantId,
          studentId: student.id,
          source: source as any,
          direction: direction as any,
          eventTimestamp: now,
          idempotencyKey,
          rawPayload: {
            code,
            gate: body?.gateName || 'Main Gate',
            confidenceScore: body?.confidenceScore ?? null,
            actor: actor.email || null,
          },
        },
      });
    }

    const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
    const nowMinutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();
    const cutoff = /^(\d{1,2}):(\d{2})/.exec(policy.lateCutoffTime || '08:15');
    const cutoffMinutes = cutoff ? Number(cutoff[1]) * 60 + Number(cutoff[2]) : 8 * 60 + 15;
    const grace = policy.lateGracePeriodMinutes || 0;
    const nextStatus = nowMinutes > cutoffMinutes + grace ? 'LATE' : 'PRESENT';

    let dailyStatus: string = nextStatus;
    if (existingDaily) {
      const wasAutoAbsent =
        existingDaily.status === 'ABSENT' &&
        existingDaily.editedBy === 'AUTO_ABSENT' &&
        (policy.overwriteAutoAbsentOnLateScan ?? true);

      dailyStatus =
        existingDaily.status === 'PRESENT'
          ? 'PRESENT'
          : wasAutoAbsent
            ? 'LATE'
            : existingDaily.status === 'ABSENT'
              ? 'ABSENT'
              : (nextStatus as string);

      if (existingDaily.finalizationStatus !== 'FINALIZED') {
        await this.prisma.dailyAttendance.update({
          where: { id: existingDaily.id },
          data: {
            firstPunchIn: existingDaily.firstPunchIn || now,
            ...(recordingMode === 'IN_AND_OUT' && direction === 'OUT'
              ? { lastPunchOut: now }
              : {}),
            status: dailyStatus as any,
            ...(wasAutoAbsent
              ? { isManuallyEdited: false, editReason: 'Updated on late scan' }
              : {}),
          },
        });
      }
    } else {
      await this.prisma.dailyAttendance.create({
        data: {
          tenantId,
          studentId: student.id,
          date: today,
          status: dailyStatus as any,
          firstPunchIn: now,
          lastPunchOut: null,
          punchSource: source as any,
          isManuallyEdited: false,
          editedBy: actor.email || 'Kiosk',
        },
      });

      if (student.sectionId) {
        const [totalStudents, markedCount] = await Promise.all([
          this.prisma.student.count({
            where: { tenantId, sectionId: student.sectionId, status: 'ACTIVE', recordType: 'REGULAR' },
          }),
          this.prisma.dailyAttendance.count({
            where: {
              tenantId,
              date: today,
              student: { sectionId: student.sectionId, status: 'ACTIVE', recordType: 'REGULAR' },
            },
          }),
        ]);
        await this.prisma.dailyAttendanceSession.upsert({
          where: {
            tenantId_sectionId_date: {
              tenantId,
              sectionId: student.sectionId,
              date: today,
            },
          },
          update: { totalStudents, markedCount },
          create: {
            tenantId,
            sectionId: student.sectionId,
            date: today,
            status: 'DRAFT',
            totalStudents,
            markedCount,
          },
        });
      }
    }

    const name = `${student.firstName} ${student.lastName || ''}`.trim();
    return {
      success: true,
      isDuplicate,
      direction,
      recordingMode,
      status: statusLabel(dailyStatus),
      student: {
        id: student.id,
        admissionNumber: student.admissionNo,
        rollNo: student.rollNo || '',
        fullName: name,
        firstName: student.firstName,
        lastName: student.lastName || '',
        currentClass: student.section?.class?.name || '',
        currentSection: student.section?.name || '',
        photoUrl: student.photoUrl || null,
      },
      punchLog: {
        id: existingEvent?.id || idempotencyKey,
        studentId: student.id,
        studentName: name,
        admissionNo: student.admissionNo,
        rollNumber: student.rollNo || '',
        className: student.section?.class?.name || '',
        sectionName: student.section?.name || '',
        photoUrl: student.photoUrl || null,
        direction,
        punchTimestamp: now.toISOString(),
        punchTimeDisplay: now.toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
          timeZone: 'Asia/Kolkata',
        }),
        source: requestedSource,
        deviceName:
          source === 'REALTIME_FACE_TERMINAL'
            ? 'Realtime Pro 304 Mini'
            : 'Posiflow T-6900',
        gateName: body?.gateName || 'Main Gate',
        status: statusLabel(dailyStatus),
        confidenceScore: body?.confidenceScore ?? undefined,
      },
    };
  }

  // -----------------------------------------------------------------------
  // Enterprise Staff Payroll Engine & Advance Salary
  // -----------------------------------------------------------------------

  private async getTenantPayrollState(tenantId: string): Promise<{
    advances: Array<{
      id: string;
      membershipId: string;
      employeeId: string;
      staffName: string;
      designation: string;
      amount: number;
      reason: string;
      issueDate: string;
      deductMonth: string;
      status: 'Pending Recovery' | 'Recovered';
    }>;
    paidMap: Record<string, { paid: boolean; paidAt?: string; paidBy?: string }>;
  }> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const settings =
      tenant?.systemSettings && typeof tenant.systemSettings === 'object'
        ? (tenant.systemSettings as Record<string, any>)
        : {};
    return {
      advances: Array.isArray(settings.advanceSalaries) ? settings.advanceSalaries : [],
      paidMap:
        settings.payrollPaidMap && typeof settings.payrollPaidMap === 'object'
          ? settings.payrollPaidMap
          : {},
    };
  }

  private async saveTenantPayrollState(
    tenantId: string,
    patch: {
      advances?: any[];
      paidMap?: Record<string, any>;
    }
  ): Promise<void> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const settings =
      tenant?.systemSettings && typeof tenant.systemSettings === 'object'
        ? (tenant.systemSettings as Record<string, any>)
        : {};
    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        systemSettings: {
          ...settings,
          ...(patch.advances !== undefined ? { advanceSalaries: patch.advances } : {}),
          ...(patch.paidMap !== undefined ? { payrollPaidMap: patch.paidMap } : {}),
        },
      },
    });
  }

  async getStaffPayroll(tenantId: string, monthParam?: string) {
    const { year, month, start, end } = parseMonth(monthParam);
    const monthKey = `${year}-${String(month).padStart(2, '0')}`;
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

    const [memberships, holidays, state] = await Promise.all([
      this.getStaffMemberships(tenantId),
      this.prisma.attendanceHoliday.findMany({
        where: {
          tenantId,
          date: { gte: start, lt: end },
        },
        orderBy: { date: 'asc' },
      }),
      this.getTenantPayrollState(tenantId),
    ]);

    const ids = memberships.map((m) => m.id);
    const monthRecords = ids.length
      ? await this.prisma.staffAttendance.findMany({
          where: {
            tenantId,
            membershipId: { in: ids },
            date: { gte: start, lt: end },
          },
        })
      : [];

    // Count Sundays + declared School Holidays (without double-counting if holiday falls on Sunday)
    const holidayDaySet = new Set<number>();
    const sundayDaySet = new Set<number>();
    for (let d = 1; d <= daysInMonth; d++) {
      if (new Date(Date.UTC(year, month - 1, d)).getUTCDay() === 0) {
        sundayDaySet.add(d);
      }
    }
    for (const h of holidays) {
      holidayDaySet.add(h.date.getUTCDate());
    }
    const nonWorkingPaidDays = new Set([...sundayDaySet, ...holidayDaySet]).size;

    const recordsByMember = new Map<string, typeof monthRecords>();
    for (const r of monthRecords) {
      const list = recordsByMember.get(r.membershipId) || [];
      list.push(r);
      recordsByMember.set(r.membershipId, list);
    }

    const pendingAdvances = state.advances.filter(
      (a) => a.deductMonth === monthKey && a.status === 'Pending Recovery'
    );

    const rows = memberships.map((m, idx) => {
      const scope = (m.assignedScope as Record<string, any>) || {};
      const empId =
        String(scope.employeeId || '').trim() || `EMP-${String(idx + 1).padStart(4, '0')}`;
      const designation = m.designation || ROLE_LABEL[m.role] || m.role;
      const department =
        String(scope.department || '').trim() || departmentFor(m.role, m.designation);
      const baseSalary =
        typeof scope.baseSalary === 'number' && scope.baseSalary > 0
          ? scope.baseSalary
          : 30000;

      const perDayRate = baseSalary / daysInMonth;
      const recs = recordsByMember.get(m.id) || [];

      let presentDays = 0;
      let lateDays = 0;
      let halfDays = 0;
      let paidLeaveDays = 0;
      let absentDays = 0;

      for (const r of recs) {
        const dayNum = r.date.getUTCDate();
        const isPaidHoliday = sundayDaySet.has(dayNum) || holidayDaySet.has(dayNum);
        if (isPaidHoliday) continue; // Sundays & School Holidays are already counted in nonWorkingPaidDays
        if (r.status === 'PRESENT') presentDays += 1;
        else if (r.status === 'LATE') lateDays += 1;
        else if (r.status === 'HALF_DAY') halfDays += 1;
        else if (r.status === 'ON_LEAVE') paidLeaveDays += 1;
        else if (r.status === 'ABSENT') absentDays += 1;
      }

      const accountedWorkingDays =
        presentDays + lateDays + halfDays + paidLeaveDays + absentDays;
      const totalWorkingDaysInMonth = Math.max(0, daysInMonth - nonWorkingPaidDays);
      const unmarkedDays = Math.max(0, totalWorkingDaysInMonth - accountedWorkingDays);

      const paidDays =
        presentDays + lateDays + halfDays * 0.5 + paidLeaveDays + nonWorkingPaidDays;
      const deductibleDays = absentDays + halfDays * 0.5 + unmarkedDays;

      const earnedSalary =
        paidDays >= daysInMonth
          ? baseSalary
          : Math.round(paidDays * perDayRate);
      const absenceDeduction = Math.max(0, baseSalary - earnedSalary);
      const advanceDeduction = pendingAdvances
        .filter((a) => a.membershipId === m.id)
        .reduce((sum, a) => sum + Number(a.amount || 0), 0);
      const netPayable = Math.max(0, earnedSalary - advanceDeduction);
      const paidInfo = state.paidMap[`${monthKey}:${m.id}`];

      return {
        membershipId: m.id,
        userId: m.user?.id || '',
        employeeId: empId,
        name: m.user?.name || m.user?.email || 'Staff Member',
        email: m.user?.email || '',
        designation,
        department,
        baseSalary,
        daysInMonth,
        perDayRate: Number(perDayRate.toFixed(2)),
        sundaysCount: sundayDaySet.size,
        schoolHolidaysCount: holidayDaySet.size,
        paidNonWorkingDays: nonWorkingPaidDays,
        presentDays,
        lateDays,
        halfDays,
        paidLeaveDays,
        absentDays,
        unmarkedDays,
        paidDays,
        earnedSalary,
        deductibleDays,
        absenceDeduction,
        advanceDeduction,
        netPayable,
        isPaid: Boolean(paidInfo?.paid),
        paidAt: paidInfo?.paidAt || null,
      };
    });

    return {
      success: true,
      month: monthKey,
      daysInMonth,
      sundaysCount: sundayDaySet.size,
      schoolHolidaysCount: holidayDaySet.size,
      holidays: holidays.map((h) => ({
        id: h.id,
        date: isoDate(h.date),
        name: h.name,
        type: h.type,
      })),
      staff: rows,
    };
  }

  async getMyStaffPayroll(tenantId: string, actor: JwtPayload, monthParam?: string) {
    const payroll = await this.getStaffPayroll(tenantId, monthParam);
    const mine =
      payroll.staff.find(
        (s) =>
          s.userId === actor.sub ||
          (actor.email && s.email.toLowerCase() === actor.email.toLowerCase())
      ) || null;
    if (!mine) {
      throw new NotFoundException('Staff payroll record not found for current user.');
    }
    return {
      success: true,
      month: payroll.month,
      daysInMonth: payroll.daysInMonth,
      sundaysCount: payroll.sundaysCount,
      schoolHolidaysCount: payroll.schoolHolidaysCount,
      holidays: payroll.holidays,
      payroll: mine,
    };
  }

  async getStaffPayrollHistory(
    tenantId: string,
    membershipId: string,
    monthsParam?: number,
    endMonthParam?: string
  ) {
    const count = Math.min(12, Math.max(1, Number(monthsParam) || 5));
    const { year, month } = parseMonth(endMonthParam);
    const monthKeys: string[] = [];
    for (let i = count - 1; i >= 0; i--) {
      const dt = new Date(Date.UTC(year, month - 1 - i, 1));
      const y = dt.getUTCFullYear();
      const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
      monthKeys.push(`${y}-${m}`);
    }

    const monthlyResults = await Promise.all(
      monthKeys.map((mKey) => this.getStaffPayroll(tenantId, mKey))
    );

    const history = monthlyResults.map((res) => {
      const row = res.staff.find((s) => s.membershipId === membershipId) || null;
      return {
        month: res.month,
        daysInMonth: res.daysInMonth,
        sundaysCount: res.sundaysCount,
        schoolHolidaysCount: res.schoolHolidaysCount,
        holidays: res.holidays,
        ...(row || {}),
      };
    });

    const latestRow = monthlyResults[monthlyResults.length - 1]?.staff.find(
      (s) => s.membershipId === membershipId
    );
    if (!latestRow) {
      throw new NotFoundException('Staff member not found for payroll history.');
    }

    return {
      success: true,
      staff: {
        membershipId: latestRow.membershipId,
        employeeId: latestRow.employeeId,
        name: latestRow.name,
        email: latestRow.email,
        designation: latestRow.designation,
        department: latestRow.department,
        baseSalary: latestRow.baseSalary,
      },
      history,
    };
  }

  async getMyStaffPayrollHistory(
    tenantId: string,
    actor: JwtPayload,
    monthsParam?: number,
    endMonthParam?: string
  ) {
    const current = await this.getMyStaffPayroll(tenantId, actor, endMonthParam);
    return this.getStaffPayrollHistory(
      tenantId,
      current.payroll.membershipId,
      monthsParam,
      endMonthParam
    );
  }

  async toggleStaffPayrollPaid(
    tenantId: string,
    actor: JwtPayload,
    body: { month?: string; membershipId?: string; paid?: boolean }
  ) {
    const monthKey = (body?.month || '').trim();
    const membershipId = (body?.membershipId || '').trim();
    if (!monthKey || !membershipId) {
      throw new BadRequestException('month and membershipId are required.');
    }
    const state = await this.getTenantPayrollState(tenantId);
    const key = `${monthKey}:${membershipId}`;
    const nextPaid = body?.paid !== undefined ? Boolean(body.paid) : !state.paidMap[key]?.paid;
    const nextPaidMap = {
      ...state.paidMap,
      [key]: {
        paid: nextPaid,
        paidAt: nextPaid ? new Date().toISOString() : undefined,
        paidBy: actor.email || actor.sub,
      },
    };
    await this.saveTenantPayrollState(tenantId, { paidMap: nextPaidMap });
    return { success: true, key, isPaid: nextPaid };
  }

  async listAdvanceSalaries(tenantId: string) {
    const state = await this.getTenantPayrollState(tenantId);
    return { success: true, records: state.advances };
  }

  async createAdvanceSalary(
    tenantId: string,
    actor: JwtPayload,
    body: {
      membershipId?: string;
      amount?: number;
      reason?: string;
      deductMonth?: string;
    }
  ) {
    const membershipId = (body?.membershipId || '').trim();
    const amount = Number(body?.amount || 0);
    if (!membershipId || !Number.isFinite(amount) || amount <= 0) {
      throw new BadRequestException('Valid membershipId and amount > 0 are required.');
    }

    const member = await this.prisma.tenantMembership.findFirst({
      where: { id: membershipId, tenantId, isActive: true },
      select: {
        id: true,
        role: true,
        designation: true,
        assignedScope: true,
        user: { select: { name: true, email: true } },
      },
    });
    if (!member) {
      throw new NotFoundException('Staff member not found in this school.');
    }

    const scope = (member.assignedScope as Record<string, any>) || {};
    const empId = String(scope.employeeId || '').trim() || employeeCode(member.id);
    const now = new Date();
    const defaultMonth = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;

    const newRec = {
      id: `adv-${Date.now()}`,
      membershipId: member.id,
      employeeId: empId,
      staffName: member.user?.name || member.user?.email || 'Staff Member',
      designation: member.designation || ROLE_LABEL[member.role] || member.role,
      amount: Math.round(amount),
      reason: (body?.reason || '').trim() || 'Personal Advance',
      issueDate: isoDate(parseDateOnly(undefined)),
      deductMonth: (body?.deductMonth || defaultMonth).trim(),
      status: 'Pending Recovery' as const,
      issuedBy: actor.email || actor.sub,
    };

    const state = await this.getTenantPayrollState(tenantId);
    const nextAdvances = [newRec, ...state.advances];
    await this.saveTenantPayrollState(tenantId, { advances: nextAdvances });
    return { success: true, record: newRec };
  }

  async updateAdvanceSalary(
    tenantId: string,
    id: string,
    body: { status?: 'Pending Recovery' | 'Recovered' }
  ) {
    const state = await this.getTenantPayrollState(tenantId);
    const nextAdvances = state.advances.map((a) =>
      a.id === id
        ? {
            ...a,
            status:
              body?.status === 'Recovered' || body?.status === 'Pending Recovery'
                ? body.status
                : a.status === 'Pending Recovery'
                ? ('Recovered' as const)
                : ('Pending Recovery' as const),
          }
        : a
    );
    await this.saveTenantPayrollState(tenantId, { advances: nextAdvances });
    return { success: true };
  }

  async deleteAdvanceSalary(tenantId: string, id: string) {
    const state = await this.getTenantPayrollState(tenantId);
    const nextAdvances = state.advances.filter((a) => a.id !== id);
    await this.saveTenantPayrollState(tenantId, { advances: nextAdvances });
    return { success: true };
  }

  // -----------------------------------------------------------------------
  // Staff Leave Requests & Balances (persisted in Tenant.systemSettings)
  // -----------------------------------------------------------------------

  private async getTenantStaffLeaves(tenantId: string): Promise<Array<Record<string, any>>> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const settings = (tenant?.systemSettings as Record<string, any>) || {};
    return Array.isArray(settings.staffLeaves) ? settings.staffLeaves : [];
  }

  private async saveTenantStaffLeaves(tenantId: string, leaves: Array<Record<string, any>>) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const settings = (tenant?.systemSettings as Record<string, any>) || {};
    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        systemSettings: {
          ...settings,
          staffLeaves: leaves,
        } as any,
      },
    });
  }

  async listStaffLeaves(tenantId: string) {
    const [requests, memberships] = await Promise.all([
      this.getTenantStaffLeaves(tenantId),
      this.getStaffMemberships(tenantId),
    ]);

    const staff = memberships.map((m, idx) => {
      const scope = (m.assignedScope as Record<string, any>) || {};
      const employeeId =
        String(scope.employeeId || '').trim() || `EMP-${String(idx + 1).padStart(4, '0')}`;
      return {
        membershipId: m.id,
        userId: m.user?.id || '',
        employeeId,
        name: m.user?.name || m.user?.email || 'Staff Member',
        email: m.user?.email || '',
        designation: m.designation || ROLE_LABEL[m.role] || m.role,
        department:
          String(scope.department || '').trim() || departmentFor(m.role, m.designation),
        avatarUrl: typeof scope.avatarUrl === 'string' ? scope.avatarUrl : '',
      };
    });

    const todayIso = isoDate(parseDateOnly(undefined));
    const currentMonth = todayIso.slice(0, 7);

    const pending = requests.filter((r) => r.status === 'Pending').length;
    const approvedThisMonth = requests.filter(
      (r) =>
        r.status === 'Approved' &&
        (String(r.reviewedOn || r.startDate || '').startsWith(currentMonth))
    ).length;
    const onLeaveToday = requests.filter(
      (r) =>
        r.status === 'Approved' &&
        String(r.startDate || '') <= todayIso &&
        String(r.endDate || '') >= todayIso
    ).length;

    return {
      success: true,
      requests,
      staff,
      counts: {
        total: requests.length,
        pending,
        approvedThisMonth,
        onLeaveToday,
      },
    };
  }

  async createStaffLeave(
    tenantId: string,
    actor: JwtPayload,
    body: {
      membershipId?: string;
      leaveType?: string;
      startDate?: string;
      endDate?: string;
      reason?: string;
    }
  ) {
    const memberships = await this.getStaffMemberships(tenantId);
    const targetMembershipId = (body?.membershipId || '').trim();
    const member =
      (targetMembershipId
        ? memberships.find((m) => m.id === targetMembershipId)
        : memberships.find(
            (m) =>
              m.user?.id === actor.sub ||
              (actor.email && m.user?.email?.toLowerCase() === actor.email.toLowerCase())
          )) || null;

    if (!member) {
      throw new NotFoundException('Staff member not found for leave application.');
    }

    const start = parseDateOnly(body?.startDate);
    const end = parseDateOnly(body?.endDate || body?.startDate);
    if (end.getTime() < start.getTime()) {
      throw new BadRequestException('End date cannot be before start date.');
    }
    const reason = String(body?.reason || '').trim();
    if (!reason) {
      throw new BadRequestException('Reason is required.');
    }

    const totalDays = Math.max(
      1,
      Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1
    );
    const scope = (member.assignedScope as Record<string, any>) || {};
    const empId = String(scope.employeeId || '').trim() || employeeCode(member.id);
    const dept =
      String(scope.department || '').trim() || departmentFor(member.role, member.designation);

    const newReq = {
      id: `LR-${Date.now()}`,
      membershipId: member.id,
      employeeId: empId,
      employeeName: member.user?.name || member.user?.email || 'Staff Member',
      designation: member.designation || ROLE_LABEL[member.role] || member.role,
      department: dept,
      avatarUrl: typeof scope.avatarUrl === 'string' ? scope.avatarUrl : '',
      leaveType: String(body?.leaveType || 'Casual Leave').trim(),
      startDate: isoDate(start),
      endDate: isoDate(end),
      totalDays,
      reason,
      status: 'Pending',
      appliedOn: isoDate(parseDateOnly(undefined)),
    };

    const existing = await this.getTenantStaffLeaves(tenantId);
    await this.saveTenantStaffLeaves(tenantId, [newReq, ...existing]);
    return { success: true, request: newReq };
  }

  async reviewStaffLeave(
    tenantId: string,
    id: string,
    actor: JwtPayload,
    body: { action?: 'Approve' | 'Reject'; reviewRemarks?: string }
  ) {
    const existing = await this.getTenantStaffLeaves(tenantId);
    const target = existing.find((r) => r.id === id);
    if (!target) {
      throw new NotFoundException('Leave request not found.');
    }

    const action = body?.action === 'Reject' ? 'Reject' : 'Approve';
    const nextStatus = action === 'Approve' ? 'Approved' : 'Rejected';
    const todayIso = isoDate(parseDateOnly(undefined));

    const updated = existing.map((r) =>
      r.id === id
        ? {
            ...r,
            status: nextStatus,
            reviewedBy: actor.name || actor.email || 'School Admin',
            reviewedOn: todayIso,
            reviewRemarks: String(body?.reviewRemarks || '').trim(),
          }
        : r
    );
    await this.saveTenantStaffLeaves(tenantId, updated);

    // Automatically sync approved leave dates into staff_attendances for payroll & report accuracy
    if (action === 'Approve' && target.membershipId && target.startDate && target.endDate) {
      const start = parseDateOnly(target.startDate);
      const end = parseDateOnly(target.endDate);
      const attStatus =
        String(target.leaveType || '').toLowerCase() === 'unpaid leave'
          ? 'ABSENT'
          : 'ON_LEAVE';
      for (
        let cur = new Date(start.getTime());
        cur.getTime() <= end.getTime();
        cur = new Date(cur.getTime() + 86_400_000)
      ) {
        await this.prisma.staffAttendance
          .upsert({
            where: {
              tenantId_membershipId_date: {
                tenantId,
                membershipId: String(target.membershipId),
                date: cur,
              },
            },
            update: {
              status: attStatus as any,
              remarks: `Approved ${target.leaveType || 'Leave'}`,
              editedBy: actor.email || actor.sub,
            },
            create: {
              tenantId,
              membershipId: String(target.membershipId),
              date: cur,
              status: attStatus as any,
              remarks: `Approved ${target.leaveType || 'Leave'}`,
              editedBy: actor.email || actor.sub,
            },
          })
          .catch(() => {});
      }
    }

    return { success: true, status: nextStatus };
  }

  async deleteStaffLeave(tenantId: string, id: string) {
    const existing = await this.getTenantStaffLeaves(tenantId);
    const next = existing.filter((r) => r.id !== id);
    await this.saveTenantStaffLeaves(tenantId, next);
    return { success: true };
  }

  // -----------------------------------------------------------------------
  // Staff Weekly Timetable (persisted in Tenant.systemSettings.staffTimetableSlots)
  // -----------------------------------------------------------------------

  private async getTenantTimetableSlots(tenantId: string): Promise<Array<Record<string, any>>> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const settings = (tenant?.systemSettings as Record<string, any>) || {};
    return Array.isArray(settings.staffTimetableSlots) ? settings.staffTimetableSlots : [];
  }

  private async saveTenantTimetableSlots(tenantId: string, slots: Array<Record<string, any>>) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const settings = (tenant?.systemSettings as Record<string, any>) || {};
    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        systemSettings: {
          ...settings,
          staffTimetableSlots: slots,
        } as any,
      },
    });
  }

  async getStaffTimetable(tenantId: string, membershipId?: string) {
    const [memberships, slots, classes, subjects] = await Promise.all([
      this.getStaffMemberships(tenantId),
      this.getTenantTimetableSlots(tenantId),
      this.prisma.class.findMany({
        where: { tenantId },
        orderBy: [{ numericGrade: 'asc' }, { name: 'asc' }],
        select: {
          id: true,
          name: true,
          sections: { orderBy: { name: 'asc' }, select: { id: true, name: true } },
        },
      }),
      this.prisma.subject.findMany({
        where: { tenantId, isActive: true },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, code: true },
      }),
    ]);

    const teachers = memberships.map((m, idx) => {
      const scope = (m.assignedScope as Record<string, any>) || {};
      const employeeId =
        String(scope.employeeId || '').trim() || `EMP-${String(idx + 1).padStart(4, '0')}`;
      return {
        membershipId: m.id,
        employeeId,
        name: m.user?.name || m.user?.email || 'Staff Member',
        designation: m.designation || ROLE_LABEL[m.role] || m.role,
        department:
          String(scope.department || '').trim() || departmentFor(m.role, m.designation),
        avatarUrl: typeof scope.avatarUrl === 'string' ? scope.avatarUrl : '',
      };
    });

    const filteredSlots = membershipId
      ? slots.filter((s) => s.membershipId === membershipId)
      : slots;

    return {
      success: true,
      teachers,
      classes,
      subjects,
      slots: filteredSlots,
    };
  }

  async upsertStaffTimetableSlot(
    tenantId: string,
    body: {
      membershipId?: string;
      day?: string;
      periodNumber?: number;
      startTime?: string;
      endTime?: string;
      subjectName?: string;
      className?: string;
      roomNo?: string;
      slotType?: string;
    }
  ) {
    const membershipId = String(body?.membershipId || '').trim();
    const day = String(body?.day || '').trim();
    const periodNumber = Number(body?.periodNumber || 0);
    const subjectName = String(body?.subjectName || '').trim();
    if (!membershipId || !day || !periodNumber || !subjectName) {
      throw new BadRequestException(
        'membershipId, day, periodNumber, and subjectName are required.'
      );
    }

    const slots = await this.getTenantTimetableSlots(tenantId);
    const existingIdx = slots.findIndex(
      (s) =>
        s.membershipId === membershipId &&
        s.day === day &&
        Number(s.periodNumber) === periodNumber
    );

    const newSlot = {
      id: existingIdx >= 0 ? slots[existingIdx].id : `tt-${Date.now()}`,
      membershipId,
      day,
      periodNumber,
      startTime: String(body?.startTime || '').trim() || '08:30 AM',
      endTime: String(body?.endTime || '').trim() || '09:15 AM',
      subjectName,
      className: String(body?.className || '').trim() || 'General',
      roomNo: String(body?.roomNo || '').trim() || 'Room 101',
      slotType: String(body?.slotType || '').trim() || 'Lecture',
    };

    const nextSlots =
      existingIdx >= 0
        ? slots.map((s, idx) => (idx === existingIdx ? newSlot : s))
        : [...slots, newSlot];

    await this.saveTenantTimetableSlots(tenantId, nextSlots);
    return { success: true, slot: newSlot };
  }

  async deleteStaffTimetableSlot(tenantId: string, id: string) {
    const slots = await this.getTenantTimetableSlots(tenantId);
    const nextSlots = slots.filter((s) => s.id !== id);
    await this.saveTenantTimetableSlots(tenantId, nextSlots);
    return { success: true };
  }

  // -----------------------------------------------------------------------
  // Staff Documents Locker (persisted in Tenant.systemSettings.staffDocuments)
  // -----------------------------------------------------------------------

  private async getTenantStaffDocuments(tenantId: string): Promise<Array<Record<string, any>>> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const settings = (tenant?.systemSettings as Record<string, any>) || {};
    return Array.isArray(settings.staffDocuments) ? settings.staffDocuments : [];
  }

  private async saveTenantStaffDocuments(tenantId: string, docs: Array<Record<string, any>>) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const settings = (tenant?.systemSettings as Record<string, any>) || {};
    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        systemSettings: {
          ...settings,
          staffDocuments: docs,
        } as any,
      },
    });
  }

  async listStaffDocuments(tenantId: string) {
    const [documents, memberships] = await Promise.all([
      this.getTenantStaffDocuments(tenantId),
      this.getStaffMemberships(tenantId),
    ]);

    const staff = memberships.map((m, idx) => {
      const scope = (m.assignedScope as Record<string, any>) || {};
      const employeeId =
        String(scope.employeeId || '').trim() || `EMP-${String(idx + 1).padStart(4, '0')}`;
      return {
        membershipId: m.id,
        employeeId,
        name: m.user?.name || m.user?.email || 'Staff Member',
        designation: m.designation || ROLE_LABEL[m.role] || m.role,
        department:
          String(scope.department || '').trim() || departmentFor(m.role, m.designation),
      };
    });

    return { success: true, documents, staff };
  }

  async createStaffDocument(
    tenantId: string,
    actor: JwtPayload,
    body: {
      membershipId?: string;
      title?: string;
      category?: string;
      fileName?: string;
      fileSize?: string;
      mimeType?: string;
      fileDataUrl?: string;
    }
  ) {
    const membershipId = String(body?.membershipId || '').trim();
    const title = String(body?.title || '').trim();
    if (!membershipId || !title) {
      throw new BadRequestException('membershipId and title are required.');
    }

    const memberships = await this.getStaffMemberships(tenantId);
    const member = memberships.find((m) => m.id === membershipId);
    if (!member) {
      throw new NotFoundException('Staff member not found.');
    }

    const scope = (member.assignedScope as Record<string, any>) || {};
    const empId = String(scope.employeeId || '').trim() || employeeCode(member.id);

    const newDoc = {
      id: `doc-${Date.now()}`,
      membershipId: member.id,
      employeeId: empId,
      employeeName: member.user?.name || member.user?.email || 'Staff Member',
      designation: member.designation || ROLE_LABEL[member.role] || member.role,
      title,
      category: String(body?.category || 'Identity Proof').trim(),
      fileName: String(body?.fileName || '').trim() || `${title.replace(/\s+/g, '_')}.pdf`,
      fileSize: String(body?.fileSize || '').trim() || '1.0 MB',
      mimeType: String(body?.mimeType || '').trim() || 'application/pdf',
      fileDataUrl: typeof body?.fileDataUrl === 'string' ? body.fileDataUrl : '',
      uploadDate: isoDate(parseDateOnly(undefined)),
      status: 'Pending Verification',
      uploadedBy: actor.email || actor.sub,
    };

    const existing = await this.getTenantStaffDocuments(tenantId);
    await this.saveTenantStaffDocuments(tenantId, [newDoc, ...existing]);
    return { success: true, document: newDoc };
  }

  async updateStaffDocumentStatus(
    tenantId: string,
    id: string,
    body: { status?: 'Pending Verification' | 'Verified' | 'Rejected' }
  ) {
    const existing = await this.getTenantStaffDocuments(tenantId);
    const nextStatus =
      body?.status === 'Verified' || body?.status === 'Rejected'
        ? body.status
        : 'Pending Verification';
    const next = existing.map((d) => (d.id === id ? { ...d, status: nextStatus } : d));
    await this.saveTenantStaffDocuments(tenantId, next);
    return { success: true, status: nextStatus };
  }

  async deleteStaffDocument(tenantId: string, id: string) {
    const existing = await this.getTenantStaffDocuments(tenantId);
    const next = existing.filter((d) => d.id !== id);
    await this.saveTenantStaffDocuments(tenantId, next);
    return { success: true };
  }

  // -----------------------------------------------------------------------
  // Staff Performance Appraisals (persisted in Tenant.systemSettings.staffPerformanceReviews)
  // -----------------------------------------------------------------------

  private async getTenantPerformanceReviews(
    tenantId: string
  ): Promise<Array<Record<string, any>>> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const settings = (tenant?.systemSettings as Record<string, any>) || {};
    return Array.isArray(settings.staffPerformanceReviews)
      ? settings.staffPerformanceReviews
      : [];
  }

  private async saveTenantPerformanceReviews(
    tenantId: string,
    reviews: Array<Record<string, any>>
  ) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const settings = (tenant?.systemSettings as Record<string, any>) || {};
    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        systemSettings: {
          ...settings,
          staffPerformanceReviews: reviews,
        } as any,
      },
    });
  }

  async listStaffPerformance(tenantId: string, actor?: JwtPayload) {
    const [reviews, memberships] = await Promise.all([
      this.getTenantPerformanceReviews(tenantId),
      this.getStaffMemberships(tenantId),
    ]);

    const staff = memberships.map((m, idx) => {
      const scope = (m.assignedScope as Record<string, any>) || {};
      const employeeId =
        String(scope.employeeId || '').trim() || `EMP-${String(idx + 1).padStart(4, '0')}`;
      return {
        membershipId: m.id,
        userId: m.user?.id || '',
        email: m.user?.email || '',
        employeeId,
        name: m.user?.name || m.user?.email || 'Staff Member',
        designation: m.designation || ROLE_LABEL[m.role] || m.role,
        department:
          String(scope.department || '').trim() || departmentFor(m.role, m.designation),
        avatarUrl: typeof scope.avatarUrl === 'string' ? scope.avatarUrl : '',
      };
    });

    const isTeacher = String(actor?.role || '').toUpperCase() === 'TEACHER';
    if (isTeacher && actor) {
      const myMember = staff.find(
        (s) =>
          s.userId === actor.sub ||
          (actor.email && s.email.toLowerCase() === actor.email.toLowerCase())
      );
      const filteredReviews = myMember
        ? reviews.filter((r) => r.membershipId === myMember.membershipId)
        : [];
      return { success: true, reviews: filteredReviews, staff: myMember ? [myMember] : [] };
    }

    return { success: true, reviews, staff };
  }

  async createStaffPerformance(
    tenantId: string,
    actor: JwtPayload,
    body: {
      membershipId?: string;
      cycle?: string;
      teachingEffectivenessScore?: number;
      curriculumCompletionScore?: number;
      studentEngagementScore?: number;
      punctualityScore?: number;
      goals?: string;
      feedback?: string;
      recommendation?: string;
    }
  ) {
    const membershipId = String(body?.membershipId || '').trim();
    if (!membershipId) {
      throw new BadRequestException('membershipId is required.');
    }

    const memberships = await this.getStaffMemberships(tenantId);
    const member = memberships.find((m) => m.id === membershipId);
    if (!member) {
      throw new NotFoundException('Staff member not found.');
    }

    const tScore = Math.min(5, Math.max(1, Number(body?.teachingEffectivenessScore || 5)));
    const cScore = Math.min(5, Math.max(1, Number(body?.curriculumCompletionScore || 5)));
    const sScore = Math.min(5, Math.max(1, Number(body?.studentEngagementScore || 5)));
    const pScore = Math.min(5, Math.max(1, Number(body?.punctualityScore || 5)));
    const overallRating = Number(((tScore + cScore + sScore + pScore) / 4).toFixed(1));

    const scope = (member.assignedScope as Record<string, any>) || {};
    const empId = String(scope.employeeId || '').trim() || employeeCode(member.id);

    const newRev = {
      id: `perf-${Date.now()}`,
      membershipId: member.id,
      employeeId: empId,
      employeeName: member.user?.name || member.user?.email || 'Staff Member',
      designation: member.designation || ROLE_LABEL[member.role] || member.role,
      department:
        String(scope.department || '').trim() || departmentFor(member.role, member.designation),
      avatarUrl: typeof scope.avatarUrl === 'string' ? scope.avatarUrl : '',
      cycle: String(body?.cycle || 'Annual Academic Appraisal 2026-2027').trim(),
      reviewDate: isoDate(parseDateOnly(undefined)),
      teachingEffectivenessScore: tScore,
      curriculumCompletionScore: cScore,
      studentEngagementScore: sScore,
      punctualityScore: pScore,
      overallRating,
      goalsAchieved: String(body?.goals || '').trim()
        ? [String(body?.goals || '').trim()]
        : [],
      managerFeedback: String(body?.feedback || '').trim(),
      recommendation: String(body?.recommendation || 'Annual Increment').trim(),
      reviewerName: actor.name || actor.email || 'Principal',
      reviewerDesignation: actor.role || 'School Admin',
      status: 'Completed',
    };

    const existing = await this.getTenantPerformanceReviews(tenantId);
    await this.saveTenantPerformanceReviews(tenantId, [newRev, ...existing]);

    await this.prisma.auditLog
      .create({
        data: {
          tenantId,
          userId: actor.sub || null,
          action: 'FACULTY_APPRAISAL_PUBLISHED',
          resource: 'PerformanceReview',
          details: {
            reviewId: newRev.id,
            targetUserId: member.user?.id || '',
            targetEmail: member.user?.email || '',
            employeeName: newRev.employeeName,
            overallRating: newRev.overallRating,
            cycle: newRev.cycle,
            recommendation: newRev.recommendation,
          },
        },
      })
      .catch(() => {});

    return { success: true, review: newRev };
  }

  async deleteStaffPerformance(tenantId: string, id: string) {
    const existing = await this.getTenantPerformanceReviews(tenantId);
    const next = existing.filter((r) => r.id !== id);
    await this.saveTenantPerformanceReviews(tenantId, next);
    return { success: true };
  }
}
