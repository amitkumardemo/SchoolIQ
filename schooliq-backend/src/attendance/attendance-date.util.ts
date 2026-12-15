import { BadRequestException } from '@nestjs/common';

export function parseDateOnly(raw?: string): Date {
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
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    throw new BadRequestException('Invalid calendar date.');
  }
  return dt;
}

export function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * 24 * 60 * 60 * 1000);
}

/**
 * ISO day of week: 1 = Monday ... 7 = Sunday
 */
export function isoDayOfWeek(d: Date): number {
  const day = d.getUTCDay();
  return day === 0 ? 7 : day;
}

export function parseTimeToMinutes(hhmm: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec((hhmm || '').trim());
  if (!match) {
    throw new BadRequestException(`Invalid time format "${hhmm}". Expected HH:MM.`);
  }
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) {
    throw new BadRequestException(`Invalid clock time "${hhmm}".`);
  }
  return h * 60 + m;
}

export function getTenantId(user: { tenantId?: string | null }, fallback?: string): string {
  const tid = (user?.tenantId || fallback || '').trim();
  if (!tid) throw new BadRequestException('School tenantId is required.');
  return tid;
}

export const ATTENDANCE_STATUS_ENUM: Record<string, 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'ON_LEAVE'> = {
  Present: 'PRESENT',
  PRESENT: 'PRESENT',
  Absent: 'ABSENT',
  ABSENT: 'ABSENT',
  Late: 'LATE',
  LATE: 'LATE',
  'Half Day': 'HALF_DAY',
  HALF_DAY: 'HALF_DAY',
  'On Leave': 'ON_LEAVE',
  ON_LEAVE: 'ON_LEAVE',
};

export function normalizeAttendanceStatus(
  raw?: string | null
): 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'ON_LEAVE' {
  const key = String(raw || '').trim();
  if (ATTENDANCE_STATUS_ENUM[key]) return ATTENDANCE_STATUS_ENUM[key];
  const upper = key.toUpperCase().replace(/\s+/g, '_');
  if (ATTENDANCE_STATUS_ENUM[upper]) return ATTENDANCE_STATUS_ENUM[upper];
  return 'PRESENT';
}
