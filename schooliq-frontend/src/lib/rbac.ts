export type SchoolRole =
  | "PLATFORM_SUPER_ADMIN"
  | "PRINCIPAL"
  | "VICE_PRINCIPAL"
  | "TEACHER"
  | "FEE_ACCOUNTANT"
  | "TRANSPORT_MANAGER"
  | "DRIVER"
  | "LIBRARIAN"
  | "GATE_OPERATOR"
  | "STUDENT"
  | "PARENT";

export interface RolePolicy {
  label: string;
  workspaceSubtitle: string;
  allowedGroups: string[];
  allowedPathPrefixes: string[];
  visibleKpiIds: string[];
  visibleQuickActions: string[];
  canManageUsers: boolean;
  canViewAdmissions: boolean;
  canViewFinance: boolean;
  canViewTransport: boolean;
}

const ALL_SCHOOL_GROUPS = [
  "overview",
  "admissions",
  "students",
  "academics",
  "staff-hr",
  "attendance",
  "report-card",
  "finance",
  "transport",
  "communication",
  "ai-intelligence",
  "gatepass",
  "make-pass",
  "birthday",
  "reports",
  "settings",
];

const ALL_SCHOOL_PATH_PREFIXES = [
  "/",
  "/admissions",
  "/students",
  "/academics",
  "/attendance",
  "/staff",
  "/examination",
  "/finance",
  "/transport",
  "/communication",
  "/ai",
  "/ai-intelligence",
  "/gatepass",
  "/make-pass",
  "/birthday",
  "/reports",
  "/settings",
];

export const ROLE_POLICIES: Record<SchoolRole, RolePolicy> = {
  PLATFORM_SUPER_ADMIN: {
    label: "Platform Super Admin",
    workspaceSubtitle: "Platform Operations & Tenant Governance",
    allowedGroups: ALL_SCHOOL_GROUPS,
    allowedPathPrefixes: ALL_SCHOOL_PATH_PREFIXES,
    visibleKpiIds: [
      "total-students",
      "total-teachers",
      "new-enquiries",
      "today-attendance",
      "fee-collection",
      "pending-dues",
    ],
    visibleQuickActions: ["new-enquiry", "add-student", "record-attendance", "schedule-ptm"],
    canManageUsers: false,
    canViewAdmissions: false,
    canViewFinance: false,
    canViewTransport: true,
  },
  PRINCIPAL: {
    label: "Principal & School Admin",
    workspaceSubtitle: "Executive School CRM & ERP Workspace",
    allowedGroups: ALL_SCHOOL_GROUPS,
    allowedPathPrefixes: ALL_SCHOOL_PATH_PREFIXES,
    visibleKpiIds: [
      "total-students",
      "total-teachers",
      "new-enquiries",
      "today-attendance",
      "fee-collection",
      "pending-dues",
    ],
    visibleQuickActions: ["new-enquiry", "add-student", "record-attendance", "schedule-ptm"],
    canManageUsers: true,
    canViewAdmissions: true,
    canViewFinance: true,
    canViewTransport: true,
  },
  VICE_PRINCIPAL: {
    label: "Vice Principal",
    workspaceSubtitle: "Academic & Admissions Operations Workspace",
    allowedGroups: ALL_SCHOOL_GROUPS,
    allowedPathPrefixes: ALL_SCHOOL_PATH_PREFIXES,
    visibleKpiIds: [
      "total-students",
      "total-teachers",
      "new-enquiries",
      "today-attendance",
      "fee-collection",
      "pending-dues",
    ],
    visibleQuickActions: ["new-enquiry", "add-student", "record-attendance", "schedule-ptm"],
    canManageUsers: true,
    canViewAdmissions: true,
    canViewFinance: true,
    canViewTransport: true,
  },
  TEACHER: {
    label: "Teacher",
    workspaceSubtitle: "Report Card & Marks Workspace",
    allowedGroups: ["report-card"],
    allowedPathPrefixes: [
      "/examination/marks-entry",
      "/examination/report-card-builder",
      "/help",
    ],
    visibleKpiIds: [],
    visibleQuickActions: [],
    canManageUsers: false,
    canViewAdmissions: false,
    canViewFinance: false,
    canViewTransport: false,
  },
  FEE_ACCOUNTANT: {
    label: "Fee Cashier & Accountant",
    workspaceSubtitle: "Fee Collection, Dues & Finance Workspace",
    allowedGroups: ["overview", "students", "finance", "reports"],
    allowedPathPrefixes: ["/", "/students/fees", "/finance", "/reports"],
    visibleKpiIds: ["total-students", "fee-collection", "pending-dues"],
    visibleQuickActions: [],
    canManageUsers: false,
    canViewAdmissions: false,
    canViewFinance: true,
    canViewTransport: false,
  },
  TRANSPORT_MANAGER: {
    label: "Transport Manager (Fleet Head)",
    workspaceSubtitle: "School Fleet & Route Telemetry Workspace",
    allowedGroups: ["overview", "transport", "communication"],
    allowedPathPrefixes: ["/", "/transport", "/communication"],
    visibleKpiIds: ["total-students", "today-attendance"],
    visibleQuickActions: [],
    canManageUsers: false,
    canViewAdmissions: false,
    canViewFinance: false,
    canViewTransport: true,
  },
  DRIVER: {
    label: "Bus Driver",
    workspaceSubtitle: "Bus Boarding & Trip Attendance",
    allowedGroups: ["transport"],
    allowedPathPrefixes: [
      "/transport/boarding",
      "/transport/live-tracking",
      "/transport/route-list",
      "/transport/pickup-points",
      "/transport/route-pickup-points",
    ],
    visibleKpiIds: [],
    visibleQuickActions: [],
    canManageUsers: false,
    canViewAdmissions: false,
    canViewFinance: false,
    canViewTransport: true,
  },
  LIBRARIAN: {
    label: "Librarian",
    workspaceSubtitle: "Library & Digital Catalog Workspace",
    allowedGroups: ["overview", "operations"],
    allowedPathPrefixes: ["/", "/operations"],
    visibleKpiIds: ["total-students"],
    visibleQuickActions: [],
    canManageUsers: false,
    canViewAdmissions: false,
    canViewFinance: false,
    canViewTransport: false,
  },
  GATE_OPERATOR: {
    label: "Gate & Biometric Operator",
    workspaceSubtitle: "Campus Gate, GatePass & Biometric Kiosk Workspace",
    allowedGroups: ["overview", "attendance", "gatepass"],
    allowedPathPrefixes: ["/", "/attendance", "/gatepass"],
    visibleKpiIds: ["total-students", "today-attendance"],
    visibleQuickActions: ["record-attendance"],
    canManageUsers: false,
    canViewAdmissions: false,
    canViewFinance: false,
    canViewTransport: false,
  },
  STUDENT: {
    label: "Student",
    workspaceSubtitle: "Student Learning & Attendance Portal",
    allowedGroups: ["overview", "parent-portal", "academics", "attendance", "communication"],
    allowedPathPrefixes: ["/", "/portal", "/academics", "/attendance", "/communication"],
    visibleKpiIds: ["today-attendance"],
    visibleQuickActions: [],
    canManageUsers: false,
    canViewAdmissions: false,
    canViewFinance: false,
    canViewTransport: false,
  },
  PARENT: {
    label: "Parent / Guardian",
    workspaceSubtitle: "Parent Engagement & Student Updates",
    allowedGroups: ["overview", "parent-portal", "academics", "attendance", "communication", "finance"],
    allowedPathPrefixes: ["/", "/portal", "/academics", "/attendance", "/communication", "/finance"],
    visibleKpiIds: ["today-attendance", "pending-dues"],
    visibleQuickActions: [],
    canManageUsers: false,
    canViewAdmissions: false,
    canViewFinance: true,
    canViewTransport: true,
  },
};

export function normalizeRole(rawRole?: string | null): SchoolRole {
  const upper = (rawRole || "").trim().toUpperCase().replace(/\s+/g, "_");
  if (upper in ROLE_POLICIES) {
    return upper as SchoolRole;
  }
  return "TEACHER";
}

export function getRolePolicy(rawRole?: string | null): RolePolicy {
  return ROLE_POLICIES[normalizeRole(rawRole)];
}

export function getRoleLabel(rawRole?: string | null): string {
  return getRolePolicy(rawRole).label;
}

export interface AssignableModuleDefinition {
  id: string;
  label: string;
  description: string;
  prefixes: string[];
}

export const AVAILABLE_ASSIGNABLE_MODULES: AssignableModuleDefinition[] = [
  { id: "overview", label: "Overview / Dashboard", description: "Main dashboard & daily summary", prefixes: ["/"] },
  { id: "admissions", label: "Admissions CRM", description: "Enquiries, online admission & leads", prefixes: ["/admissions"] },
  { id: "students", label: "Student Directory", description: "Student profiles, ID cards & records", prefixes: ["/students"] },
  { id: "academics", label: "Academics", description: "Classes, sections, subjects & timetable", prefixes: ["/academics"] },
  { id: "attendance", label: "Attendance", description: "Daily student & class attendance", prefixes: ["/attendance"] },
  { id: "staff-hr", label: "Human Resource", description: "Teachers, payroll, leaves & directory", prefixes: ["/staff"] },
  { id: "report-card", label: "Report Cards", description: "Generate Admit Cards, Send Admit Card, All Templates, Test Report Sheets, CBSE Report Studio & Report Setting", prefixes: ["/examination/generate-admit-card", "/examination/send-admit-card", "/examination/all-templates", "/examination/test-report-sheet", "/examination/cbse-report-studio", "/examination/report-settings"] },
  { id: "finance", label: "Fees & Finance", description: "Fee collection, receipts & demand bills", prefixes: ["/finance"] },
  { id: "transport", label: "Transport & Fleet", description: "Routes, buses, drivers & pickup points", prefixes: ["/transport"] },
  { id: "communication", label: "Communication", description: "Parent alerts, notices & circulars", prefixes: ["/communication"] },
  { id: "ai-intelligence", label: "AI Intelligence", description: "IQ Teach & AI analytics", prefixes: ["/ai", "/ai-intelligence"] },
  { id: "gatepass", label: "Gate Pass", description: "Student, visitor & staff gate passes + OTP", prefixes: ["/gatepass"] },
  { id: "birthday", label: "Birthday Management", description: "Automated 06:00 AM IST birthday cards, studio & delivery", prefixes: ["/birthday"] },
  { id: "reports", label: "Reports & Analytics", description: "School-wide MIS & audit reports", prefixes: ["/reports"] },
  { id: "settings", label: "Settings & Admin", description: "School config, users & roles", prefixes: ["/settings"] },
];

export function isGroupAllowedForRole(
  rawRole: string | null | undefined,
  groupId: string,
  customAllowedModules?: string[] | null
): boolean {
  if (Array.isArray(customAllowedModules) && customAllowedModules.length > 0) {
    return customAllowedModules.includes(groupId);
  }
  const policy = getRolePolicy(rawRole);
  return policy.allowedGroups.includes(groupId);
}

export const GROUP_MODULE_REQUIREMENTS: Record<string, string[]> = {
  overview: [],
  admissions: ["admissions"],
  students: ["academics", "sis", "admissions"],
  "parent-portal": [],
  academics: ["academics", "sis", "timetable", "attendance"],
  attendance: ["academics", "attendance"],
  staff: ["staff"],
  "staff-hr": ["staff"],
  "report-card": ["report-card"],
  finance: ["finance"],
  transport: ["transport"],
  library: ["operations", "library"],
  communication: ["communication"],
  "ai-intelligence": ["ai-intelligence", "reports"],
  gatepass: [],
  "make-pass": [],
  birthday: ["birthday"],
  reports: ["reports"],
  settings: [],
  support: [],
};

const PATH_MODULE_REQUIREMENTS: Array<{ prefix: string; modules: string[] }> = [
  { prefix: "/admissions", modules: ["admissions"] },
  { prefix: "/students", modules: ["academics", "sis", "admissions"] },
  { prefix: "/academics", modules: ["academics", "sis", "timetable", "attendance"] },
  { prefix: "/attendance", modules: ["academics", "attendance"] },
  { prefix: "/staff", modules: ["staff"] },
  { prefix: "/examination", modules: ["report-card"] },
  { prefix: "/finance", modules: ["finance"] },
  { prefix: "/transport", modules: ["transport"] },
  { prefix: "/library", modules: ["operations", "library"] },
  { prefix: "/communication", modules: ["communication"] },
  { prefix: "/ai", modules: ["ai-intelligence", "reports"] },
  { prefix: "/ai-intelligence", modules: ["ai-intelligence", "reports"] },
  { prefix: "/gatepass", modules: [] },
  { prefix: "/make-pass", modules: [] },
  { prefix: "/birthday", modules: ["birthday"] },
  { prefix: "/reports", modules: ["reports"] },
  { prefix: "/settings/exam-branding", modules: ["report-card"] },
  { prefix: "/settings", modules: [] },
];

export function isGroupAllowedForTenant(
  rawRole: string | null | undefined,
  enabledModules: string[] | null | undefined,
  groupId: string,
  customAllowedModules?: string[] | null
): boolean {
  if (!isGroupAllowedForRole(rawRole, groupId, customAllowedModules)) {
    return false;
  }
  const required = GROUP_MODULE_REQUIREMENTS[groupId];
  if (!required || required.length === 0) {
    return true;
  }
  const tenantModules = Array.isArray(enabledModules) ? enabledModules : [];
  return required.some((mod) => tenantModules.includes(mod));
}

export const ALL_BIRTHDAY_SUBMODULE_KEYS = [
  "dashboard",
  "students",
  "staff",
  "card-studio",
  "template-assignment",
  "messages",
  "scheduler",
  "history",
  "credentials",
  "settings",
] as const;

export function extractBirthdaySubmoduleKey(pathOrKey: string): string {
  const clean = String(pathOrKey || "").trim().toLowerCase();
  if (clean.startsWith("/birthday/")) {
    return clean.slice("/birthday/".length).split(/[/?#]/)[0] || "dashboard";
  }
  if (clean === "/birthday") {
    return "dashboard";
  }
  return clean;
}

export function isBirthdaySubmoduleAllowed(
  pathOrKey: string,
  systemSettings?: Record<string, unknown> | null
): boolean {
  const sub = extractBirthdaySubmoduleKey(pathOrKey);
  if (
    !ALL_BIRTHDAY_SUBMODULE_KEYS.includes(
      sub as (typeof ALL_BIRTHDAY_SUBMODULE_KEYS)[number]
    )
  ) {
    return true;
  }
  const ctrl =
    systemSettings &&
    typeof systemSettings === "object" &&
    systemSettings.birthdayControl &&
    typeof systemSettings.birthdayControl === "object"
      ? (systemSettings.birthdayControl as { allowedSubmodules?: unknown })
      : null;

  if (!ctrl || !Array.isArray(ctrl.allowedSubmodules)) {
    return true;
  }
  return ctrl.allowedSubmodules.map(String).includes(sub);
}

export function isPathAllowedForRole(
  rawRole: string | null | undefined,
  userType: string | null | undefined,
  pathname: string,
  enabledModules?: string[] | null,
  customAllowedModules?: string[] | null,
  systemSettings?: Record<string, unknown> | null
): boolean {
  if (
    pathname === "/" ||
    pathname === "/support" ||
    pathname.startsWith("/support/") ||
    pathname.startsWith("/portal/") ||
    pathname === "/master-admin/login"
  ) {
    return true;
  }

  if (pathname.startsWith("/master-admin")) {
    return userType === "MASTER_ADMIN" && normalizeRole(rawRole) === "PLATFORM_SUPER_ADMIN";
  }

  const hasCustomModules =
    Array.isArray(customAllowedModules) && customAllowedModules.length > 0;
  const normalizedRole = normalizeRole(rawRole);

  let roleOk = false;
  if (hasCustomModules) {
    const allowedPrefixes = AVAILABLE_ASSIGNABLE_MODULES.filter((m) =>
      customAllowedModules!.includes(m.id)
    ).flatMap((m) => {
      // Keep Driver's Transport access scoped to driver-relevant routes only
      if (normalizedRole === "DRIVER" && m.id === "transport") {
        return ROLE_POLICIES.DRIVER.allowedPathPrefixes.filter((p) =>
          p.startsWith("/transport")
        );
      }
      return m.prefixes;
    });
    roleOk = allowedPrefixes.some(
      (prefix) =>
        prefix !== "/" &&
        (pathname === prefix || pathname.startsWith(`${prefix}/`))
    );
  } else {
    const policy = getRolePolicy(rawRole);
    roleOk = policy.allowedPathPrefixes.some(
      (prefix) =>
        prefix !== "/" &&
        (pathname === prefix || pathname.startsWith(`${prefix}/`))
    );
  }
  if (!roleOk) {
    return false;
  }

  if (userType !== "MASTER_ADMIN" && Array.isArray(enabledModules)) {
    const matchedRule = PATH_MODULE_REQUIREMENTS.find(
      (rule) => pathname === rule.prefix || pathname.startsWith(`${rule.prefix}/`)
    );
    if (matchedRule && matchedRule.modules.length > 0) {
      const moduleAllowed = matchedRule.modules.some((m) =>
        enabledModules.includes(m)
      );
      if (!moduleAllowed) return false;
      if (pathname.startsWith("/birthday")) {
        return isBirthdaySubmoduleAllowed(pathname, systemSettings);
      }
      return true;
    }
  }

  if (userType !== "MASTER_ADMIN" && pathname.startsWith("/birthday")) {
    return isBirthdaySubmoduleAllowed(pathname, systemSettings);
  }

  return true;
}

