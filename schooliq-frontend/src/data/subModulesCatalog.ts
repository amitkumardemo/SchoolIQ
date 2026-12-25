import { ModuleKey } from "@/types/masterAdmin";

export interface SubModuleItem {
  id: string;
  name: string;
  description: string;
  routePath: string;
  badge?: string;
  hardwareRequired?: string;
}

export interface ParentModuleCatalog {
  key: ModuleKey;
  name: string;
  shortCode: string;
  category: string;
  iconName: string;
  description: string;
  subModules: SubModuleItem[];
}

export const CENTRAL_MODULES_CATALOG: ParentModuleCatalog[] = [
  // 1. ADMISSIONS CRM
  {
    key: "admissions",
    name: "Admissions CRM",
    shortCode: "CRM",
    category: "Core Academic",
    iconName: "UserPlus",
    description: "Lead intake, counselor follow-ups, applications, document verification, and direct admissions.",
    subModules: [
      {
        id: "crm-enquiries",
        name: "Enquiries & Lead Management",
        description: "Prospective student leads and enquiry intake pipeline with source attribution",
        routePath: "/admissions/enquiries",
      },
      {
        id: "crm-applications",
        name: "Applications Processing",
        description: "Submitted student admission forms, document verifications, and eligibility checks",
        routePath: "/admissions/applications",
      },
      {
        id: "crm-admissions",
        name: "Confirmed Admissions & Enrolment",
        description: "Confirmed enrolments, student onboarding, roll number generation, and registration",
        routePath: "/admissions/admissions",
      },
      {
        id: "crm-followups",
        name: "Counselor Follow-ups & Reminders",
        description: "Scheduled counselor calls, campus visits, parent interaction logs, and reminders",
        routePath: "/admissions/follow-ups",
      },
      {
        id: "crm-pipeline",
        name: "Admission Pipeline (Kanban)",
        description: "Visual stage progression from enquiry, assessment, and interview to enrollment",
        routePath: "/admissions/pipeline",
      },
    ],
  },

  // 2. ACADEMICS
  {
    key: "academics",
    name: "Academics",
    shortCode: "ACAD",
    category: "Core Academic",
    iconName: "GraduationCap",
    description: "Student Information System (SIS), faculty allocation, classes, timetable, and attendance.",
    subModules: [
      {
        id: "acad-students",
        name: "Student Information System (SIS)",
        description: "Universal student directory, demographics, parent links, house allocations, and TC",
        routePath: "/academics/students",
      },
      {
        id: "acad-classes",
        name: "Classes & Sections Master",
        description: "Grade configurations, room capacities, section teachers, and academic wings",
        routePath: "/academics/classes",
      },
      {
        id: "acad-curriculum",
        name: "Subjects & Curriculum Mapping",
        description: "Syllabus mapping, topic schedules, textbook chapters, and CBSE learning standards",
        routePath: "/academics/curriculum",
      },
      {
        id: "acad-timetable",
        name: "AI Timetable & Substitution Engine",
        description: "Automated schedule collision solver, lab allocations, and teacher substitute management",
        routePath: "/academics/timetable",
      },
      {
        id: "acad-attendance",
        name: "Attendance & Biometric Gate Kiosk",
        description: "Daily register, Posiflow USB QR scanner, Realtime face push, and 75% compliance tracking",
        routePath: "/academics/attendance",
        hardwareRequired: "Posiflow T-6900 USB & Realtime Pro 304 Mini",
        badge: "Hardware Ready",
      },
      {
        id: "acad-lesson-planning",
        name: "AI Lesson Planning",
        description: "AI-assisted lesson planner, syllabus milestones, and pedagogical approvals",
        routePath: "/academics/lesson-planning",
        badge: "AI Powered",
      },
      {
        id: "acad-homework",
        name: "Homework & Assignments",
        description: "Class assignments, homework broadcasts, digital submissions, and grading ledger",
        routePath: "/academics/homework",
      },
      {
        id: "acad-config",
        name: "Academic Configuration",
        description: "Academic sessions, terms, master bell schedule, and CBSE grading scales",
        routePath: "/academics/configuration",
      },
    ],
  },

  // 3. STAFF & HR MANAGEMENT
  {
    key: "staff",
    name: "Staff & HR Management",
    shortCode: "HR",
    category: "Operations & HR",
    iconName: "Briefcase",
    description: "Universal employee directory, biometric punch logs, leave approvals, workload, and payroll.",
    subModules: [
      {
        id: "hr-dashboard",
        name: "HR Command Dashboard",
        description: "Unified staff metrics, workforce analytics, daily attendance rate, and payroll preview",
        routePath: "/staff",
      },
      {
        id: "hr-directory",
        name: "Staff Directory",
        description: "Universal employee directory with single-identity records, qualifications, and KYC",
        routePath: "/staff/directory",
      },
      {
        id: "hr-registration",
        name: "Staff Registration & Onboarding",
        description: "Multi-step employee onboarding, designation mapping, and identity badge issuance",
        routePath: "/staff/new",
      },
      {
        id: "hr-departments",
        name: "Departments Master",
        description: "Academic & operational wings, faculty departments, and HOD appointments",
        routePath: "/staff/departments",
      },
      {
        id: "hr-designations",
        name: "Designations & Hierarchy",
        description: "Faculty grade levels, pay scales, designation hierarchy, and job descriptions",
        routePath: "/staff/designations",
      },
      {
        id: "hr-attendance",
        name: "Staff Attendance Register",
        description: "Daily register, shift timings, biometric machine sync, and half-day calculations",
        routePath: "/staff/attendance",
        hardwareRequired: "Realtime Biometric Device",
      },
      {
        id: "hr-leaves",
        name: "Leave Management & Approvals",
        description: "Casual, sick, and earned leave applications with multi-tier principal approvals",
        routePath: "/staff/leaves",
      },
      {
        id: "hr-workload",
        name: "Workload Allocation",
        description: "Curriculum period allocations, teaching hour limits, and substitute distribution",
        routePath: "/staff/workload",
      },
      {
        id: "hr-timetable",
        name: "Teacher Timetable",
        description: "Weekly educator schedules, free period slots, and substitution matrix",
        routePath: "/staff/timetable",
      },
      {
        id: "hr-documents",
        name: "Staff Documents Locker",
        description: "Encrypted digital locker for KYC, contracts, degrees, and statutory certificates",
        routePath: "/staff/documents",
      },
      {
        id: "hr-performance",
        name: "Performance Appraisal",
        description: "Annual reviews, teaching competency evaluations, student feedback, and increments",
        routePath: "/staff/performance",
      },
      {
        id: "hr-reports",
        name: "HR Reports & Audits",
        description: "Workforce demographics, STR audits, PF/ESI summaries, and compliance ledgers",
        routePath: "/staff/reports",
      },
    ],
  },

  // 4. EXAMINATION & LEARNING
  {
    key: "examinations",
    name: "Examination & Learning",
    shortCode: "EXAM",
    category: "Core Academic",
    iconName: "FileCheck",
    description: "Bloom's question bank, AI question papers, CBT exam scheduling, evaluation, and CBSE report cards.",
    subModules: [
      {
        id: "exam-question-bank",
        name: "Bloom's Question Bank",
        description: "Bloom's taxonomy question repository across all grades, subjects, and difficulty tiers",
        routePath: "/examination/question-bank",
      },
      {
        id: "exam-ai-question-paper",
        name: "AI Question Paper Generator",
        description: "Generates board-pattern question papers with blueprints and marking schemes in seconds",
        routePath: "/examination/ai-question-paper",
        badge: "AI Generator",
      },
      {
        id: "exam-examinations",
        name: "Exam Scheduling & Hall Tickets",
        description: "Exam schedules, hall tickets, seating plans, room arrangements, and invigilator duties",
        routePath: "/examination/examinations",
      },
      {
        id: "exam-online-exam",
        name: "Online Examination (CBT)",
        description: "Computer-Based Test platform with AI proctoring, auto-timer, and instant MCQ evaluation",
        routePath: "/examination/online-examination",
      },
      {
        id: "exam-evaluation",
        name: "Evaluation & Marks Entry",
        description: "Subject marks entry, moderation workflows, grade verification, and internal assessments",
        routePath: "/examination/evaluation",
      },
      {
        id: "exam-results",
        name: "Results & Report Cards",
        description: "CBSE/ICSE compliant automated report card generation with digital QR verification",
        routePath: "/examination/results",
      },
      {
        id: "exam-learning-intelligence",
        name: "Learning Intelligence",
        description: "Deep cognitive learning analytics, subject mastery diagnostics, and skill gaps",
        routePath: "/examination/learning-intelligence",
        badge: "Cognitive AI",
      },
      {
        id: "exam-remedial-engine",
        name: "Personalized Remedial Engine",
        description: "Tailored remedial worksheets and study material for students falling below benchmarks",
        routePath: "/examination/remedial-engine",
      },
    ],
  },

  // 5. FINANCE
  {
    key: "finance",
    name: "Finance",
    shortCode: "FIN",
    category: "Financials",
    iconName: "Receipt",
    description: "Class fee structures, counter collection, online gateway, defaulter dues, receipts, and scholarships.",
    subModules: [
      {
        id: "fin-overview",
        name: "Finance Overview & Cashflow KPIs",
        description: "Unified finance command center, revenue velocity, pending dues, and collection KPIs",
        routePath: "/finance",
      },
      {
        id: "fin-fee-management",
        name: "Fee Management & Structures",
        description: "Class fee structures, fee heads, installment schedules, fine policies, and terms",
        routePath: "/finance/fee-management",
      },
      {
        id: "fin-collections",
        name: "Collections & Counter POS",
        description: "Real-time payment gateway, POS counter, UPI, cheque, and bank reconciliation",
        routePath: "/finance/collections",
      },
      {
        id: "fin-pending-dues",
        name: "Pending Dues & Defaulters",
        description: "Defaulter reports, aging analysis, and automated WhatsApp/SMS payment reminders",
        routePath: "/finance/pending-dues",
      },
      {
        id: "fin-scholarships",
        name: "Scholarships & Concessions",
        description: "Merit concessions, sibling discounts, staff ward waivers, and RTE fee subsidies",
        routePath: "/finance/scholarships",
      },
      {
        id: "fin-refunds",
        name: "Caution Money & Refunds",
        description: "Security deposit and caution money refunds with multi-level approval workflows",
        routePath: "/finance/refunds",
      },
      {
        id: "fin-fees-configure",
        name: "Fees Configure",
        description: "Configure fee heads, payment frequencies, bank accounts, and class fees plans",
        routePath: "/finance/fees-configure",
      },
      {
        id: "fin-fees-receipt",
        name: "Fees Receipt & Sibling Collection",
        description: "Collect standard and sibling fees, generate receipts, and export registers",
        routePath: "/finance/fees-receipt",
      },
      {
        id: "fin-payment-revert",
        name: "Payment Revert",
        description: "Revert single or sibling fee payments and review reversion audit reports",
        routePath: "/finance/payment-revert",
      },
      {
        id: "fin-discount-fees",
        name: "Discount Fees",
        description: "Assign student fee concessions and scholarship discounts across fee heads",
        routePath: "/finance/discount-fees",
      },
      {
        id: "fin-demand-bill",
        name: "Demand Bill",
        description: "Generate standard or sibling demand bills and send bulk app/email fee reminders",
        routePath: "/finance/demand-bill",
      },
      {
        id: "fin-carry-forward",
        name: "Fees Carry Forward",
        description: "Carry forward previous session fee balances into the active academic year",
        routePath: "/finance/carry-forward",
      },
      {
        id: "fin-assign-fees",
        name: "Assign Fees",
        description: "Bulk assign configured fee plans to classes and individual students",
        routePath: "/finance/assign-fees",
      },
    ],
  },

  // 6. TRANSPORT
  {
    key: "transport",
    name: "Transport",
    shortCode: "TRP",
    category: "Logistics & Fleet",
    iconName: "Bus",
    description: "Bus fleet management, route builder & stops, driver background checks, and live AIS-140 GPS telematics.",
    subModules: [
      {
        id: "trp-live-tracking",
        name: "Live Bus Tracking Map",
        description: "Real-time telematics map, geofence alerts, speed monitor, and live student arrival ETA",
        routePath: "/transport/live-tracking",
        hardwareRequired: "AIS-140 GPS Vehicle Tracker",
        badge: "Live Telematics",
      },
      {
        id: "trp-routes-stops",
        name: "Routes & Stops Builder",
        description: "Optimized route planning, morning pickup/drop points, stop timings, and distance",
        routePath: "/transport/routes-stops",
      },
      {
        id: "trp-vehicles",
        name: "Vehicles & Fleet Master",
        description: "Bus fleet management, fitness certificates, insurance renewals, and maintenance logs",
        routePath: "/transport/vehicles",
      },
      {
        id: "trp-drivers",
        name: "Drivers & Conductors",
        description: "Driver verification, background checks, commercial licenses, and conductor rosters",
        routePath: "/transport/drivers",
      },
      {
        id: "trp-assignments",
        name: "Transport Seat Assignments",
        description: "Student and staff seat allocations, stop tagging, bus passes, and route manifests",
        routePath: "/transport/assignments",
      },
    ],
  },

  // 7. COMMUNICATION
  {
    key: "communication",
    name: "Communication",
    shortCode: "COMM",
    category: "Communication",
    iconName: "MessageSquare",
    description: "WhatsApp Cloud API, DLT bulk SMS, parent-teacher messaging, PTM management, and circulars.",
    subModules: [
      {
        id: "comm-parent",
        name: "Parent Communication",
        description: "Direct parent-teacher two-way messaging with administrative moderation",
        routePath: "/communication/parent-communication",
      },
      {
        id: "comm-ptm",
        name: "PTM Management & Slots",
        description: "Parent-Teacher meeting scheduling, slot bookings, attendance, and feedback logs",
        routePath: "/communication/ptm-management",
      },
      {
        id: "comm-notices",
        name: "Notices & Announcements",
        description: "School circulars, urgent push alerts, SMS broadcasts, and official newsletters",
        routePath: "/communication/notices",
      },
      {
        id: "comm-hub",
        name: "Communication Gateway Hub",
        description: "Omni-channel delivery logs, WhatsApp Cloud API templates, and DLT SMS delivery stats",
        routePath: "/communication/hub",
        badge: "WhatsApp Cloud API",
      },
    ],
  },

  // 8. AI INTELLIGENCE
  {
    key: "ai-intelligence",
    name: "AI Intelligence",
    shortCode: "AI",
    category: "AI & Analytics",
    iconName: "Sparkles",
    description: "IQ Teach, IQ Assess, IQ Learn, IQ Operate autopilot, IQ Command bar, and AI Principal Copilot.",
    subModules: [
      {
        id: "ai-teach",
        name: "IQ Teach (Educator Copilot)",
        description: "Copilot for educators: lesson plans, slide decks, and engaging student activities",
        routePath: "/ai/iq-teach",
        badge: "Copilot",
      },
      {
        id: "ai-assess",
        name: "IQ Assess (Automated Grading)",
        description: "Handwritten answer sheet digitizer and automated rubric grader using computer vision",
        routePath: "/ai/iq-assess",
        badge: "Vision AI",
      },
      {
        id: "ai-learn",
        name: "IQ Learn (Adaptive Tutor)",
        description: "Adaptive student learning companion tailored to each individual child's pace",
        routePath: "/ai/iq-learn",
      },
      {
        id: "ai-operate",
        name: "IQ Operate (School Autopilot)",
        description: "Autonomous school operational workflows and administrative autopilot triggers",
        routePath: "/ai/iq-operate",
      },
      {
        id: "ai-command",
        name: "IQ Command (Natural Language Bar)",
        description: "Natural language command bar to execute complex ERP actions instantly",
        routePath: "/ai/iq-command",
      },
      {
        id: "ai-copilot",
        name: "AI Principal Copilot",
        description: "Strategic executive assistant: school health analysis, financial forecasts, and proactive alerts",
        routePath: "/ai/copilot",
        badge: "Executive",
      },
      {
        id: "ai-search",
        name: "AI School Semantic Search",
        description: "Instant semantic vector search across all school databases, student files, and circulars",
        routePath: "/ai/school-search",
      },
    ],
  },

  // 9. OPERATIONS
  {
    key: "operations",
    name: "Operations",
    shortCode: "OPS",
    category: "Operations & HR",
    iconName: "Building2",
    description: "Workflows, digital documents locker, library ISBN catalog, hostel, gate visitor pass, and ID cards.",
    subModules: [
      {
        id: "ops-workflows",
        name: "Task & Workflow Engine",
        description: "Multi-level approvals, leave requests, purchase orders, and requisition workflows",
        routePath: "/operations/workflows",
      },
      {
        id: "ops-documents",
        name: "Document Management Locker",
        description: "Encrypted digital locker for student TC, birth certificates, and CBSE records",
        routePath: "/operations/documents",
      },
      {
        id: "ops-inventory",
        name: "Inventory & Stock Management",
        description: "Uniforms, books, stationery, lab equipment, assets, and reorder stock alerts",
        routePath: "/operations/inventory",
      },
      {
        id: "ops-library",
        name: "Digital Library Management",
        description: "Barcode book catalog, student issue/return counter, and automated overdue fines",
        routePath: "/operations/library",
        hardwareRequired: "1D/2D Barcode Scanner",
      },
      {
        id: "ops-hostel",
        name: "Hostel & Mess Management",
        description: "Room allotments, warden logs, mess meal schedules, and night biometric attendance",
        routePath: "/operations/hostel",
      },
      {
        id: "ops-discipline",
        name: "Discipline & Well-being",
        description: "Counselor case files, behavioral incident logs, and student wellness metrics",
        routePath: "/operations/discipline",
      },
      {
        id: "ops-events",
        name: "Event & Calendar Management",
        description: "Annual school sports day, inter-house festivals, exhibitions, and exam dates",
        routePath: "/operations/events",
      },
      {
        id: "ops-gate",
        name: "Gate & Visitor Management",
        description: "Digital visitor passes, OTP mobile verification, vehicle security logs, and badges",
        routePath: "/operations/gate-visitor",
      },
      {
        id: "ops-certificates",
        name: "Certificate & ID Card Generator",
        description: "Custom bulk ID card templates, Transfer Certificates (TC), and study certificates",
        routePath: "/operations/certificates",
      },
      {
        id: "ops-forms",
        name: "Smart Consent Forms",
        description: "Online parent consent slips, field trip permissions, and Olympiad enrolments",
        routePath: "/operations/smart-forms",
      },
      {
        id: "ops-migration",
        name: "Data Migration & Import",
        description: "One-click Excel/CSV import tool with schema validation and rollback capability",
        routePath: "/operations/data-migration",
      },
    ],
  },

  // 10. REPORTS & ANALYTICS
  {
    key: "reports",
    name: "Reports & Analytics",
    shortCode: "REP",
    category: "AI & Analytics",
    iconName: "BarChart3",
    description: "UDISE+ export engine, CBSE 75% compliance, attendance heatmaps, finance velocity, and Sunday AI brief.",
    subModules: [
      {
        id: "rep-overview",
        name: "Analytics & Executive Reports",
        description: "Executive dashboards, platform metrics, and regulatory compliance reporting portal",
        routePath: "/reports/overview",
      },
      {
        id: "rep-academic",
        name: "Academic Performance Analytics",
        description: "Grade-wise performance trends, subject averages, and teacher impact scores",
        routePath: "/reports/academic",
      },
      {
        id: "rep-attendance",
        name: "Attendance Analytics & Heatmaps",
        description: "Chronic absenteeism warnings, heatmaps, seasonal attendance drops, and CBSE 75% audits",
        routePath: "/reports/attendance",
      },
      {
        id: "rep-finance",
        name: "Financial Revenue Analytics",
        description: "Revenue forecasts, fee realization velocity, expense breakdowns, and collection charts",
        routePath: "/reports/finance",
      },
      {
        id: "rep-admission",
        name: "Admission Funnel Analytics",
        description: "Inquiry source attribution, conversion rates, and stage drop-off diagnostics",
        routePath: "/reports/admission",
      },
      {
        id: "rep-staff",
        name: "Staff Workload & Leave Analytics",
        description: "Faculty workload distribution, leave patterns, and teaching hours compliance audits",
        routePath: "/reports/staff",
      },
      {
        id: "rep-weekly-summary",
        name: "AI Weekly Executive Summary",
        description: "Automated executive brief sent to Principal and Trustees every Sunday morning",
        routePath: "/reports/ai-weekly-summary",
        badge: "Automated Brief",
      },
    ],
  },

  // 11. SETTINGS & ADMINISTRATION
  {
    key: "settings",
    name: "Settings & Administration",
    shortCode: "SET",
    category: "Administration",
    iconName: "Settings",
    description: "School profile, academic terms, user accounts, granular RBAC, device sessions, and integrations.",
    subModules: [
      {
        id: "set-profile",
        name: "School Institutional Profile",
        description: "School credentials, emblem logo, contact information, board affiliation codes, and UDISE",
        routePath: "/settings/school-profile",
      },
      {
        id: "set-academic-config",
        name: "Academic Configuration",
        description: "Active academic year, term definitions, grading scales (CBSE/ICSE/IB), and bell timings",
        routePath: "/settings/academic-config",
      },
      {
        id: "set-users",
        name: "User & Staff Accounts Management",
        description: "Staff accounts, teacher invites, parent credentials, password resets, and status",
        routePath: "/settings/user-management",
      },
      {
        id: "set-roles",
        name: "Roles & Granular RBAC",
        description: "Granular RBAC: Principal, Vice Principal, HOD, Teacher, Accountant, and Front Desk",
        routePath: "/settings/roles-permissions",
      },
      {
        id: "set-calendar",
        name: "School Calendar & Gazetted Holidays",
        description: "Official gazetted holidays, working Saturdays, term breaks, and annual festival schedule",
        routePath: "/settings/school-calendar",
      },
      {
        id: "set-integrations",
        name: "Hardware & Cloud Integrations",
        description: "WhatsApp Cloud API, Realtime biometric machines, Razorpay, Posiflow scanner, and SMS gateways",
        routePath: "/settings/integrations",
      },
      {
        id: "set-compliance",
        name: "Compliance & Regulatory Audit",
        description: "CBSE OASIS reporting, UDISE+ data sync, RTE regulatory filings, and statutory exports",
        routePath: "/settings/compliance-audit",
      },
      {
        id: "set-history",
        name: "Security Audit & Login History",
        description: "Detailed login logs, IP tracking, failed attempts, and multi-tenant security audit logs",
        routePath: "/settings/login-history",
      },
      {
        id: "set-sessions",
        name: "Session & Device Management",
        description: "Active browser sessions, device revocations, kiosk terminal tokens, and 2FA enforcement",
        routePath: "/settings/sessions",
      },
    ],
  },

  // 12. BIRTHDAY AUTOMATION
  {
    key: "birthday",
    name: "Birthday Automation",
    shortCode: "BDAY",
    category: "Communication",
    iconName: "Cake",
    description:
      "Multi-tenant 06:00 AM IST personalized Birthday Card Studio, class-wise placeholder templates, custom messages & WhatsApp/SMS delivery.",
    subModules: [
      {
        id: "bday-dashboard",
        name: "Birthday Dashboard",
        description: "Today's student & staff birthdays KPIs, pending list & automation health",
        routePath: "/birthday/dashboard",
        badge: "Core",
      },
      {
        id: "bday-students",
        name: "Student Birthdays",
        description: "Filterable class/section student birthday directory with preview & manual send",
        routePath: "/birthday/students",
      },
      {
        id: "bday-staff",
        name: "Staff Birthdays",
        description: "Separate faculty, principal & staff birthday management with official designations",
        routePath: "/birthday/staff",
      },
      {
        id: "bday-card-studio",
        name: "Birthday Card Studio",
        description: "Live PNG card renderer for Master-assigned Junior, Senior, Purple, Landscape & Staff themes",
        routePath: "/birthday/card-studio",
        badge: "Studio",
      },
      {
        id: "bday-template-assignment",
        name: "Template Assignment",
        description: "Class-wise student & category-wise staff template mapping with individual overrides",
        routePath: "/birthday/template-assignment",
      },
      {
        id: "bday-messages",
        name: "Message Customization",
        description: "Dynamic English & Hindi birthday message templates with variable validation",
        routePath: "/birthday/messages",
      },
      {
        id: "bday-scheduler",
        name: "Auto Wish Scheduler",
        description: "Daily 06:00 AM IST cron scheduler, evening preparation & authorized test dispatch",
        routePath: "/birthday/scheduler",
        badge: "06:00 AM IST",
      },
      {
        id: "bday-history",
        name: "Delivery History",
        description: "Complete audit logs, provider receipts, retries & CSV report exports",
        routePath: "/birthday/history",
      },
      {
        id: "bday-credentials",
        name: "Credentials Vault",
        description: "School-isolated Meta WhatsApp Cloud API, Webhook & APITXT DLT lockable vault",
        routePath: "/birthday/credentials",
      },
      {
        id: "bday-settings",
        name: "Birthday Settings",
        description: "Default school branding, Feb 29 leap-year policy, rate limits & retry settings",
        routePath: "/birthday/settings",
      },
    ],
  },
  {
    key: "report-card",
    name: "Report Card & Academic Intelligence",
    shortCode: "RCARD",
    category: "Core Academic",
    iconName: "GraduationCap",
    description: "Dynamic exams, admit cards, fee gate, Razorpay links, marks entry, approvals & analytics.",
    subModules: [
      { id: "rc-dashboard", name: "Examination Dashboard", description: "Live exam KPIs & class progress", routePath: "/examination/dashboard" },
      { id: "rc-config", name: "Exam Configuration", description: "Assessment patterns & grading slabs", routePath: "/examination/configuration" },
      { id: "rc-create", name: "Create Examination", description: "FA/SA/Annual exam setup", routePath: "/examination/create-exam" },
      { id: "rc-timetable", name: "Exam Timetable", description: "Schedule with room & invigilator conflict check", routePath: "/examination/timetable" },
      { id: "rc-admit", name: "Admit Card Management", description: "6 dynamic templates & QR preview", routePath: "/examination/admit-cards" },
      { id: "rc-fee", name: "Fee Clearance & Due Fee", description: "Green/Red WhatsApp & Razorpay UPI link", routePath: "/examination/fee-clearance" },
      { id: "rc-marks", name: "Marks Entry", description: "Auto-save, AB/ML/EX, CSV import/export", routePath: "/examination/marks-entry" },
      { id: "rc-verify-marks", name: "Marks Verification", description: "Quality & lock audit", routePath: "/examination/marks-verification" },
      { id: "rc-builder", name: "Fill Report Card", description: "Compiled totals, attendance % & lock", routePath: "/examination/report-card-builder" },
      { id: "rc-live", name: "Live Report Card Approval", description: "Accept/Reject, unlock & revaluations", routePath: "/examination/live-report-cards" },
      { id: "rc-mirror", name: "Mirror Report & Analytics", description: "Toppers, weak list & CSV export", routePath: "/examination/mirror-report" },
      { id: "rc-ai", name: "AI Academic Insights", description: "Advisory alerts & recommendations", routePath: "/examination/ai-insights" },
      { id: "rc-templates", name: "Template Studio", description: "Allocated placeholder templates", routePath: "/examination/template-studio" },
      { id: "rc-notif", name: "Exam Notifications", description: "Lifecycle messaging rules", routePath: "/examination/notifications" },
      { id: "rc-settings", name: "Exam Settings Vault", description: "Encrypted Razorpay, WhatsApp & SMS keys", routePath: "/examination/settings" },
      { id: "rc-qr", name: "Digital QR Verification", description: "Public zero-PII verification portal", routePath: "/verify/sample" },
    ],
  },
];
