export type Feb29Policy = 'FEB_28' | 'MAR_01' | 'SKIP';

export interface IstDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  hour: number; // 0..23
  minute: number; // 0..59
  second: number; // 0..59
  dateStr: string; // YYYY-MM-DD
  displayDate: string; // e.g. "Fri, 25 Dec 2026"
  shortDate: string; // e.g. "25/12"
  isLeapYear: boolean;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getIstDateParts(date: Date = new Date()): IstDateParts {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    weekday: 'short',
  });

  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }

  const year = Number(map.year);
  const month = Number(map.month);
  const day = Number(map.day);
  const hour = Number(map.hour === '24' ? '0' : map.hour);
  const minute = Number(map.minute);
  const second = Number(map.second);
  const pad = (n: number) => String(n).padStart(2, '0');
  const dateStr = `${year}-${pad(month)}-${pad(day)}`;

  const monthNames = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const displayDate = `${map.weekday || ''}, ${pad(day)} ${monthNames[month - 1] || ''} ${year}`.trim();

  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    dateStr,
    displayDate,
    shortDate: `${pad(day)}/${pad(month)}`,
    isLeapYear: isLeapYear(year),
  };
}

export function addDaysToIstDate(dateStr: string, offsetDays: number): IstDateParts {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + offsetDays, 6, 30, 0));
  return getIstDateParts(utc);
}

export function extractDobMonthDay(dobRaw: Date | string | null | undefined): {
  month: number;
  day: number;
  year: number;
} | null {
  if (!dobRaw) return null;
  if (typeof dobRaw === 'string') {
    const clean = dobRaw.trim().slice(0, 10);
    const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
    if (iso) {
      return { year: Number(iso[1]), month: Number(iso[2]), day: Number(iso[3]) };
    }
    const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(clean);
    if (dmy) {
      return { year: Number(dmy[3]), month: Number(dmy[2]), day: Number(dmy[1]) };
    }
  }
  const dt = dobRaw instanceof Date ? dobRaw : new Date(dobRaw);
  if (Number.isNaN(dt.getTime())) return null;
  // Student.dateOfBirth is @db.Date (stored at midnight UTC)
  return {
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    day: dt.getUTCDate(),
  };
}

export function doesBirthdayMatchIstDate(
  dobRaw: Date | string | null | undefined,
  target: { year: number; month: number; day: number; isLeapYear: boolean },
  feb29Policy: Feb29Policy = 'FEB_28'
): boolean {
  const parsed = extractDobMonthDay(dobRaw);
  if (!parsed) return false;

  if (parsed.month === 2 && parsed.day === 29 && !target.isLeapYear) {
    if (feb29Policy === 'FEB_28') {
      return target.month === 2 && target.day === 28;
    }
    if (feb29Policy === 'MAR_01') {
      return target.month === 3 && target.day === 1;
    }
    return false;
  }

  return parsed.month === target.month && parsed.day === target.day;
}

export function computeNextRunUtcForIstTime(
  sendTime: string,
  now: Date = new Date()
): Date {
  const m = /^(\d{1,2}):(\d{2})$/.exec((sendTime || '06:00').trim());
  const hh = Math.min(23, Math.max(0, Number(m?.[1] ?? 6)));
  const mm = Math.min(59, Math.max(0, Number(m?.[2] ?? 0)));
  const ist = getIstDateParts(now);

  // Convert IST HH:mm to UTC (-05:30)
  const buildUtc = (dateStr: string) => {
    const [y, mo, d] = dateStr.split('-').map(Number);
    return new Date(Date.UTC(y, mo - 1, d, hh, mm, 0) - 5.5 * 60 * 60 * 1000);
  };

  const todayTarget = buildUtc(ist.dateStr);
  if (todayTarget.getTime() > now.getTime()) {
    return todayTarget;
  }
  const tomorrow = addDaysToIstDate(ist.dateStr, 1);
  return buildUtc(tomorrow.dateStr);
}

export function normalizeIndianMobile(raw?: string | null): {
  valid: boolean;
  e164WithoutPlus: string;
  last10: string;
  reason?: string;
} {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) {
    return { valid: false, e164WithoutPlus: '', last10: '', reason: 'Mobile number missing' };
  }
  let last10 = digits;
  if (digits.length === 12 && digits.startsWith('91')) {
    last10 = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    last10 = digits.slice(1);
  }

  if (last10.length !== 10 || !/^[6-9]\d{9}$/.test(last10)) {
    return {
      valid: false,
      e164WithoutPlus: '',
      last10: '',
      reason: `Invalid mobile number (${raw})`,
    };
  }

  return {
    valid: true,
    e164WithoutPlus: `91${last10}`,
    last10,
  };
}

export interface BirthdayVariableContext {
  student_name?: string;
  staff_name?: string;
  class?: string;
  section?: string;
  school_name: string;
  designation?: string;
  birthday_date: string;
  academic_year?: string;
}

export function renderBirthdayMessageVariables(
  templateBody: string,
  vars: BirthdayVariableContext
): {
  renderedText: string;
  unresolvedTokens: string[];
} {
  const map: Record<string, string> = {
    student_name: vars.student_name ?? '',
    staff_name: vars.staff_name ?? '',
    class: vars.class ?? '',
    section: vars.section ?? '',
    school_name: vars.school_name ?? '',
    designation: vars.designation ?? '',
    birthday_date: vars.birthday_date ?? '',
    academic_year: vars.academic_year ?? '',
  };

  const unresolved = new Set<string>();
  const renderedText = String(templateBody || '').replace(
    /\{([a-zA-Z0-9_]+)\}/g,
    (full, key: string) => {
      const lower = key.toLowerCase();
      if (!(lower in map)) {
        unresolved.add(full);
        return full;
      }
      const val = String(map[lower] || '').trim();
      if (!val) {
        unresolved.add(full);
        return full;
      }
      return val;
    }
  );

  return {
    renderedText,
    unresolvedTokens: Array.from(unresolved),
  };
}
