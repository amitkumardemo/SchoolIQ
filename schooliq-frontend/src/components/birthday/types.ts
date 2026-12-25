export interface BirthdayTemplateDto {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  recipientScope: "STUDENT" | "STAFF";
  themeKey: string;
  categoryLabel: string;
  orientation: "PORTRAIT" | "LANDSCAPE";
  artworkUrl?: string | null;
  preserveAspect: boolean;
  priority: number;
  isDefault: boolean;
  isActive: boolean;
  isSystem: boolean;
  _count?: {
    assignments: number;
    overrides: number;
    generatedCards: number;
  };
}

export interface BirthdayPersonRow {
  id: string;
  recipientType: "STUDENT" | "STAFF";
  name: string;
  admissionNo?: string;
  employeeId?: string;
  fatherName?: string;
  motherName?: string;
  className?: string;
  sectionName?: string;
  designation?: string;
  department?: string;
  staffCategory?: string;
  dob: string;
  dobShort?: string;
  dateOfBirthRaw?: string;
  birthdayDateIst?: string;
  photoUrl?: string | null;
  mobile: string;
  templateId?: string | null;
  templateName: string;
  themeKey: string;
  deliveryStatus: string;
  historyId?: string | null;
  generatedCardUrl?: string | null;
  messageText?: string;
  unresolvedTokens?: string[];
  hasOverride?: boolean;
}

export interface BirthdayStatusStyle {
  label: string;
  cls: string;
}

export const BIRTHDAY_STATUS_STYLES: Record<string, BirthdayStatusStyle> = {
  DELIVERED: {
    label: "Delivered",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  },
  SENT: {
    label: "Sent",
    cls: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30",
  },
  SCHEDULED: {
    label: "Scheduled",
    cls: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30",
  },
  QUEUED: {
    label: "Queued",
    cls: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30",
  },
  PROCESSING: {
    label: "Processing",
    cls: "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30",
  },
  PENDING: {
    label: "Pending",
    cls: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  },
  FAILED: {
    label: "Failed",
    cls: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
  },
  SKIPPED: {
    label: "Skipped",
    cls: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  },
};
