export type ModuleKey =
  | "admissions"
  | "academics"
  | "staff"
  | "examinations"
  | "finance"
  | "transport"
  | "communication"
  | "ai-intelligence"
  | "operations"
  | "reports"
  | "settings"
  | "sis"
  | "timetable"
  | "attendance"
  | "library"
  | "birthday"
  | "report-card";

export interface ModuleDefinition {
  key: ModuleKey;
  name: string;
  shortCode: string;
  description: string;
  category: "Core Academic" | "Operations & HR" | "Financials" | "Logistics & Fleet" | "Communication" | "AI & Analytics" | "Administration";
  iconName: string;
  isPopular?: boolean;
}

export const PLATFORM_MODULES: ModuleDefinition[] = [
  {
    key: "admissions",
    name: "Admissions CRM",
    shortCode: "CRM",
    description: "Lead intake, counselor follow-ups, applications, document verification, and direct enrollments.",
    category: "Core Academic",
    iconName: "UserPlus",
    isPopular: true,
  },
  {
    key: "academics",
    name: "Academics",
    shortCode: "ACAD",
    description: "Student Information System (SIS), curriculum planner, classes & sections, timetable, and attendance.",
    category: "Core Academic",
    iconName: "GraduationCap",
    isPopular: true,
  },
  {
    key: "staff",
    name: "Staff & HR Management",
    shortCode: "HR",
    description: "Faculty directory, biometric punch logs, leave approvals, workload distribution, and payroll.",
    category: "Operations & HR",
    iconName: "Briefcase",
    isPopular: true,
  },
  {
    key: "examinations",
    name: "Examination & Learning",
    shortCode: "EXAM",
    description: "Bloom's question bank, AI question papers, CBT exam scheduling, evaluation, and CBSE report cards.",
    category: "Core Academic",
    iconName: "FileCheck",
    isPopular: true,
  },
  {
    key: "finance",
    name: "Finance",
    shortCode: "FIN",
    description: "Class fee structures, counter collection, online gateway, defaulter dues, receipts, and scholarships.",
    category: "Financials",
    iconName: "Receipt",
    isPopular: true,
  },
  {
    key: "transport",
    name: "Transport",
    shortCode: "TRP",
    description: "Bus fleet management, route builder & stops, driver background checks, and live AIS-140 GPS telematics.",
    category: "Logistics & Fleet",
    iconName: "Bus",
  },
  {
    key: "communication",
    name: "Communication",
    shortCode: "COMM",
    description: "WhatsApp Cloud API, DLT bulk SMS, parent-teacher messaging, PTM management, and circulars.",
    category: "Communication",
    iconName: "MessageSquare",
    isPopular: true,
  },
  {
    key: "ai-intelligence",
    name: "AI Intelligence",
    shortCode: "AI",
    description: "IQ Teach, IQ Assess, IQ Learn, IQ Operate autopilot, IQ Command bar, and AI Principal Copilot.",
    category: "AI & Analytics",
    iconName: "Sparkles",
    isPopular: true,
  },
  {
    key: "operations",
    name: "Operations",
    shortCode: "OPS",
    description: "Workflows, digital documents locker, library ISBN catalog, hostel, gate visitor pass, and ID cards.",
    category: "Operations & HR",
    iconName: "Building2",
  },
  {
    key: "reports",
    name: "Reports & Analytics",
    shortCode: "REP",
    description: "UDISE+ export engine, CBSE 75% compliance, attendance heatmaps, finance velocity, and Sunday AI brief.",
    category: "AI & Analytics",
    iconName: "BarChart3",
  },
  {
    key: "settings",
    name: "Settings & Administration",
    shortCode: "SET",
    description: "School profile, academic terms, user accounts, granular RBAC, device sessions, and integrations.",
    category: "Administration",
    iconName: "Settings",
  },
  {
    key: "birthday",
    name: "Birthday Automation",
    shortCode: "BDAY",
    description: "Multi-tenant Birthday Card Studio, placeholder template allocation, submodule licensing & 06:00 AM IST auto-delivery.",
    category: "Communication",
    iconName: "Cake",
    isPopular: true,
  },
  {
    key: "report-card",
    name: "Report Card & Academic Intelligence",
    shortCode: "RCARD",
    description: "Dynamic exams, admit cards, fee clearance gate, Razorpay links, marks entry, approvals, QR verify & AI insights.",
    category: "Core Academic",
    iconName: "GraduationCap",
    isPopular: true,
  },
];

export type SchoolStatus = "Active" | "Pending_Setup" | "Suspended" | "Trial";
export type SubscriptionPlan = "Starter" | "Standard" | "Enterprise" | "Custom";
export type BoardAffiliation = "CBSE" | "ICSE" | "IB" | "Cambridge" | "State Board";
export type SchoolCategory = "Co-Educational" | "Boys Only" | "Girls Only";
export type SchoolType = "Day School" | "Boarding" | "Day-Boarding";

export interface BankDetails {
  accountName: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  branch: string;
  upiVpa?: string;
}

export interface SchoolBranding {
  logoUrl?: string;
  crestUrl?: string;
  primaryColor: string; // e.g. "#081B4B"
  secondaryColor: string; // e.g. "#00BFA6"
  tagline?: string;
  receiptHeader?: string;
  receiptFooter?: string;
  subdomain?: string; // e.g. "dpsrkp.schooliq.in"
}

export interface SchoolTenant {
  id: string; // Internal UUID
  schoolCode: string; // Unique tenant identifier, e.g. "ANVAYROBO-01", "DPS-RKP"
  subdomain?: string;
  name: string;
  legalName?: string;
  trustSocietyName?: string;
  board: BoardAffiliation;
  affiliationNumber?: string;
  udiseNumber?: string;
  schoolCategory: SchoolCategory;
  schoolType: SchoolType;
  mediumOfInstruction: "English" | "Hindi" | "Bilingual";

  // Campus Address
  campusAddress: string;
  landmark?: string;
  villageOrSector?: string;
  city: string;
  district?: string;
  state: string;
  postalCode: string;
  latitude?: string;
  longitude?: string;

  // Capacity & Infrastructure
  totalClassrooms: number;
  studentCapacity: number;
  currentStudentCount: number;
  staffCapacity: number;
  currentStaffCount: number;
  totalBusFleet?: number;

  // Stakeholders
  principalName: string;
  principalEmail: string;
  principalPhone: string;
  chairmanName?: string;
  chairmanContact?: string;
  chiefAccountantName?: string;
  chiefAccountantContact?: string;
  contactEmail: string;
  contactPhone: string;
  schoolWebsite?: string;

  // Plan & Session
  status: SchoolStatus;
  plan: SubscriptionPlan;
  academicSession: string; // e.g. "2026-2027"
  sessionStartMonth: "April" | "June";
  regType?: string;
  subscriptionStartDate: string;
  subscriptionEndDate: string;
  contractValueInr?: number;
  dedicatedTableName?: string;

  // Modules & Hardware
  enabledModules: ModuleKey[];
  hardwareEntitlements: {
    posiflowScannerEnabled: boolean;
    realtimeBiometricsEnabled: boolean;
    realtimeTerminalSerial?: string;
    rfidGateBoomBarrier: boolean;
    gpsTrackingEnabled: boolean;
  };

  // Financials & Branding
  bankDetails?: BankDetails;
  branding?: SchoolBranding;
  systemSettings?: {
    general?: Record<string, string>;
    loginPage?: Record<string, unknown>;
    printing?: Record<string, unknown>;
    receiptSettings?: Record<string, unknown>;
    idAutoNumber?: Record<string, unknown>;
    feeStructure?: Record<string, unknown>;
    menuVisibility?: { hiddenGroups?: string[] };
    mobileApp?: { appName?: string; apkUrl?: string; customDomain?: string };
    ai?: Record<string, unknown>;
    birthdayControl?: {
      allowedSubmodules?: string[];
      allowCustomArtworkUpload?: boolean;
      updatedAt?: string;
      updatedBy?: string;
    };
  } | null;

  // Super Admin Credentials
  adminUserId?: string;
  adminUsername: string;
  adminPasswordPreview: string; // Temporary display only at initial creation time
  createdAt: string;
}

// User Credential Account System
export type RoleScope = "INTERNAL_ORG" | "SCHOOL_ROLE";

export type MasterTeamRole =
  | "Super_Admin"
  | "Sales_Executive"
  | "Onboarding_Specialist"
  | "Technical_Support";

export type SchoolRoleType =
  | "Principal_SchoolAdmin"
  | "VicePrincipal_AcademicHead"
  | "Fee_Accountant"
  | "Class_Teacher"
  | "HR_Payroll_Manager"
  | "Transport_Manager"
  | "Librarian"
  | "FrontDesk_Receptionist";

export interface UserCredentialAccount {
  id: string;
  tenantCode: string; // "ANVAYROBO" for internal or School Code e.g. "DPS-RKP"
  tenantName: string;
  scope: RoleScope;
  fullName: string;
  loginIdentifier: string; // Email or Username or Mobile
  plainPasswordPreview: string; // Visible for admin creation/dispatch
  roleKey: MasterTeamRole | SchoolRoleType;
  roleDisplayName: string;
  permissions: string[];
  contactPhone?: string;
  status: "Active" | "Suspended" | "Pending_Invite";
  mustChangePasswordOnLogin: boolean;
  createdAt: string;
  lastLoginAt: string;
}

export interface MasterTeamMember {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: MasterTeamRole;
  status: "Active" | "Inactive";
  assignedSchoolsCount: number;
  avatarUrl?: string;
  permissions: string[];
  lastLogin: string;
}

export interface ProvisioningAuditLog {
  id: string;
  timestamp: string;
  actorName: string;
  schoolName: string;
  schoolCode: string;
  action:
    | "SCHOOL_REGISTERED"
    | "MODULES_UPDATED"
    | "STATUS_CHANGED"
    | "PASSWORD_RESET"
    | "PLAN_UPGRADED"
    | "CREDENTIALS_DISPATCHED";
  details: string;
}

export interface AuthSession {
  isAuthenticated: boolean;
  userType: "SCHOOL_USER" | "MASTER_ADMIN" | "GUEST";
  token?: string;
  tenant?: SchoolTenant;
  user?: {
    id: string;
    name: string;
    email: string;
    role: string;
    designation?: string;
    avatar?: string;
    assignedScope?: {
      allowedModules?: string[];
      modules?: string[];
      [key: string]: unknown;
    } | null;
  };
}

// Module Availability & Testing Status (Requirement 5)
export type ModuleAvailabilityStatus = "Active" | "Inactive" | "Maintenance";

export type ModuleTestingStatus =
  | "Passed"
  | "Failed"
  | "Partially Tested"
  | "Not Tested"
  | "Running";

// 8 Testing Categories (Requirement 2)
export type TestingCategory =
  | "frontend_ui"
  | "backend_api"
  | "database"
  | "crud_operations"
  | "auth_rbac"
  | "tenant_isolation"
  | "integration"
  | "functional_workflow";

export interface IndividualTestResult {
  id: string;
  category: TestingCategory;
  categoryName: string;
  name: string;
  description: string;
  status: "Passed" | "Failed" | "Not Tested" | "Running";
  durationMs?: number;
  errorMessage?: string;
  executedAt?: string;
  hardwareNote?: string;
}

export interface ModuleReadinessSummary {
  isDeveloped: boolean;
  isFrontendReady: boolean;
  isBackendReady: boolean;
  isDatabaseReady: boolean;
  isHardwareVerified: boolean;
  readinessScore: number; // 0 - 100 percentage
  readinessLevel:
    | "Production Ready"
    | "Frontend Ready (Backend Pending)"
    | "Hardware Required"
    | "Under Testing";
  readinessNotes: string[];
}

export interface ModuleTestReport {
  moduleKey: ModuleKey;
  moduleName: string;
  version: string;
  testingStatus: ModuleTestingStatus;
  lastTestedAt: string | null;
  tests: IndividualTestResult[];
  passCount: number;
  failCount: number;
  notTestedCount: number;
  runningCount: number;
  readiness: ModuleReadinessSummary;
}

export interface TestHistoryRecord {
  id: string;
  timestamp: string;
  moduleKey: ModuleKey | "ALL_MODULES";
  moduleName: string;
  totalTests: number;
  passed: number;
  failed: number;
  notTested: number;
  triggeredBy: string;
  durationMs: number;
  summary: string;
}

