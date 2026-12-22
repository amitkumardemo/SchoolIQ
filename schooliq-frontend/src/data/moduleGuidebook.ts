export interface GuidebookMenuRow {
  menu: string;
  purpose: string;
}

export interface GuidebookChapter {
  title: string;
  whenToUse: string;
  steps: string[];
  buttonFunctions?: Array<{ name: string; desc: string }>;
  note?: string;
}

export interface ModuleGuidebookEntry {
  id: string;
  title: string;
  iconName: string;
  updatedAt: string;
  quickGuide: string[];
  menuGuide: GuidebookMenuRow[];
  chapters: GuidebookChapter[];
}

export const MODULE_GUIDEBOOK_DATA: ModuleGuidebookEntry[] = [
  {
    id: "student-management",
    title: "Student Management",
    iconName: "Users",
    updatedAt: "22 Dec, 2026",
    quickGuide: [
      "Add a new student: Student > Add New Student (or Direct Admission)",
      "Search for a student: Student > Student Directory > Choose Class & Section",
      "Set login passwords for students: Student > Bulk Login Update > Update",
      "Remove or disable students: Student > Disabled Students / Recycle Bin",
      "Process student transfer / TC: Academics > Students > Transfer & TC",
      "Online admission for Student: Admissions > Enquiries / Online Admission QR",
      "Create Houses: Student > Houses > Create (Red, Blue, Green, Yellow)",
    ],
    menuGuide: [
      { menu: "Student Directory", purpose: "View, filter, and edit all enrolled students" },
      { menu: "Add New Student", purpose: "Register a new student directly into a class & section" },
      { menu: "Bulk Import", purpose: "Import multiple students from Excel/CSV at once" },
      { menu: "Student Promotion", purpose: "Promote students to the next academic session & class" },
      { menu: "ID Cards", purpose: "Generate & print official student ID cards" },
      { menu: "Houses", purpose: "Create and assign school houses" },
      { menu: "Transfer & TC", purpose: "Mark student transferred and print official TC" },
    ],
    chapters: [
      {
        title: "View & Filter Students",
        whenToUse: "To search for a student, view their profile, or update their details.",
        steps: [
          "Go to Student > Student Directory.",
          "Select the Class and Section (or search by Name / Admission No).",
          "Click any student row to open their full profile, documents, and fee ledger.",
        ],
        buttonFunctions: [
          { name: "Student List", desc: "Displays all active students matching your filters" },
          { name: "Details View", desc: "Opens full student profile, parent info, and photo" },
          { name: "New Student", desc: "Opens the Add New Student / Direct Admission form" },
          { name: "ID Card", desc: "Generates printable student ID card with school logo" },
        ],
        note: "Each student's Admission Number must be unique within your school tenant.",
      },
      {
        title: "Admission & Enrollment of a Student",
        whenToUse: "To process a new admission manually, via Excel, or from an Online Form.",
        steps: [
          "Blank Form: Go to Student > Add New Student, fill mandatory (*) fields, upload photo, and Save.",
          "Online Admission QR: Share your school's unique Online Admission QR/link from Admissions CRM; once submitted, review and click Enroll Student.",
          "Bulk Import: Download the sample sheet under Bulk Import, fill student rows, and upload.",
        ],
        note: "Enrolling a student automatically generates their Parent Portal credentials and sends an email.",
      },
    ],
  },
  {
    id: "admissions-crm",
    title: "Admissions CRM",
    iconName: "UserPlus",
    updatedAt: "22 Dec, 2026",
    quickGuide: [
      "Share Public Enquiry QR: Admissions CRM > Enquiries > Show/Download QR Code",
      "Share Online Admission Form: Admissions CRM > Applications > Online Admission Link & QR",
      "Log a phone/walk-in enquiry: Admissions CRM > Enquiries > New Enquiry",
      "Schedule a follow-up call: Admissions CRM > Follow-ups > Add Follow-up",
      "Convert applicant to enrolled student: Admissions CRM > Applications > Enroll Student",
    ],
    menuGuide: [
      { menu: "Admissions Overview", purpose: "Live funnel metrics, conversion rate & daily leads" },
      { menu: "Enquiries", purpose: "Manage walk-in, phone & QR enquiry leads" },
      { menu: "Applications", purpose: "Review online/offline admission forms & documents" },
      { menu: "Follow-ups", purpose: "Track counsellor calls and scheduled campus visits" },
      { menu: "Admission Pipeline", purpose: "Move leads stage-by-stage (New → Contacted → Enrolled)" },
    ],
    chapters: [
      {
        title: "Using Public Enquiry & Online Admission QR Codes",
        whenToUse: "For hoardings, pamphlets, WhatsApp campaigns, or front-desk walk-in parents.",
        steps: [
          "Go to Admissions CRM > Enquiries (or Applications).",
          "Click the QR Code / Share Link button to view your school's unique domain link.",
          "Download the QR poster or copy the link and share it with parents.",
          "All submitted forms land directly inside your school's Enquiries / Applications list.",
        ],
        note: "Always share your production domain link (never localhost) on printed banners.",
      },
    ],
  },
  {
    id: "academics",
    title: "Academics & Timetable",
    iconName: "BookOpen",
    updatedAt: "22 Dec, 2026",
    quickGuide: [
      "Create Classes & Sections: Academics > Classes / Sections",
      "Assign Class Teacher: Academics > Classes > Edit Class Teacher",
      "Create Subjects & Subject Groups: Academics > Subjects / Subject Groups",
      "Build Timetable: Academics > Timetable > Add Period Slot",
      "Publish Homework: Academics > Homework > Publish Homework",
      "Plan Lessons: Academics > Lesson Planning > Create Lesson Plan",
    ],
    menuGuide: [
      { menu: "Classes & Sections", purpose: "Manage classes, sections, and class teacher assignments" },
      { menu: "Subjects & Groups", purpose: "Configure Theory/Practical subjects and class groups" },
      { menu: "Timetable", purpose: "Assign teachers, subjects, days, and room numbers" },
      { menu: "Homework", purpose: "Publish class-wise homework and due dates" },
      { menu: "Lesson Planning", purpose: "Track weekly syllabus and teaching objectives" },
      { menu: "Academic Sessions", purpose: "Create and switch active academic years (e.g. 2026-2027)" },
    ],
    chapters: [
      {
        title: "Setting Up Classes, Sections & Subjects",
        whenToUse: "At the start of a new academic session or when adding new grades.",
        steps: [
          "Open Academics > Sessions and verify the current active session.",
          "Go to Academics > Sections to create sections (A, B, C, Mars, Venus, etc.).",
          "Go to Academics > Classes to create classes and link sections + class teachers.",
          "Add subjects in Academics > Subjects and map them in Subject Groups.",
        ],
        note: "Deleting a class moves it to Recycle Bin; you can restore or permanently delete it anytime.",
      },
    ],
  },
  {
    id: "fees-finance",
    title: "Fees & Finance",
    iconName: "Wallet",
    updatedAt: "22 Dec, 2026",
    quickGuide: [
      "Create Fee Heads (Tuition, Transport, Exam): Fees > Fee Heads",
      "Configure Class-wise Fee Plan: Fees > Fee Structure / Fees Plan",
      "Collect Student Fee & Print Receipt: Fees > Fees Receipt Console",
      "Generate Monthly Demand Bills: Fees > Demand Bill",
      "Check Collection & Discount Reports: Fees > Fees Report / Discount Fees Report",
      "Set Route-wise Transport Fees: Fees > Transport Fee",
    ],
    menuGuide: [
      { menu: "Fees Receipt Console", purpose: "Search student, collect payment & print dual-copy receipt" },
      { menu: "Fees Plan / Structure", purpose: "Set monthly/annual fee amounts per class & month" },
      { menu: "Demand Bill", purpose: "Generate printable pending fee demand slips" },
      { menu: "Fees Report", purpose: "Filter receipts by class/date & export Excel/CSV/PDF" },
      { menu: "Discount Report", purpose: "Track fee concessions and scholarship discounts" },
    ],
    chapters: [
      {
        title: "Collecting Fees & Printing Receipts",
        whenToUse: "When a parent pays monthly tuition, transport, or admission fees at the counter.",
        steps: [
          "Go to Fees > Fees Receipt.",
          "Search and select the student by Name, Admission No, or Roll No.",
          "Select applicable months and verify any Discount or Late Fine.",
          "Enter Amount Received, select Payment Mode (Cash/UPI/Card/Bank), and click Complete & Print Receipt.",
        ],
        note: "Every receipt automatically updates the student's ledger balance and appears in Fees Report.",
      },
    ],
  },
  {
    id: "transport-fleet",
    title: "Transport & Fleet",
    iconName: "Bus",
    updatedAt: "22 Dec, 2026",
    quickGuide: [
      "Create Driver Login first: Settings > User Management > Role: Bus Driver",
      "Register Bus & Link Driver: Transport > Vehicles > Select Driver Account & Save",
      "Add Bus Stops: Transport > Pickup Points",
      "Create Routes & Map Stops: Transport > Route Master & Route Pickup Points",
      "Link Bus to Route: Transport > Assign Vehicle",
      "Assign Students to Route: Transport > Route Assign Master",
    ],
    menuGuide: [
      { menu: "Route Master", purpose: "Create bus routes and base monthly route fees" },
      { menu: "Pickup Points", purpose: "Add stop names and landmarks" },
      { menu: "Route Pickup Points", purpose: "Set stop sequence, pickup/drop timings & stop fee" },
      { menu: "Vehicles", purpose: "Register buses and link them to Bus Driver login accounts" },
      { menu: "Assign Vehicle", purpose: "Map registered buses to routes & shifts" },
      { menu: "Route Assign Master", purpose: "Assign students to routes and pickup points" },
      { menu: "Transport Route List", purpose: "View complete route-wise student & driver manifest" },
    ],
    chapters: [
      {
        title: "Driver Onboarding & Vehicle Assignment Flow",
        whenToUse: "When onboarding a new school bus driver and assigning them to a bus and route.",
        steps: [
          "Go to Settings > User Management and create a login with Assigned Role = Bus Driver (or Transport Manager for Fleet Head).",
          "Go to Transport > Vehicles, select the Driver from 'Assign Driver Account', enter Vehicle No, and Save Vehicle.",
          "Go to Transport > Assign Vehicle and link that Vehicle to its Route.",
          "When the Driver logs in, they only see their view-only Transport Route List, Pickup Points, and Vehicles — no Admin or Fee pages.",
        ],
        note: "Only Principal, Vice Principal, and Transport Manager can add/edit/delete routes and vehicles.",
      },
    ],
  },
  {
    id: "attendance",
    title: "Attendance",
    iconName: "CalendarCheck",
    updatedAt: "22 Dec, 2026",
    quickGuide: [
      "Mark Daily Student Attendance: Attendance > Student Attendance",
      "Mark Staff Attendance: Attendance > Staff Attendance",
      "Review Leave Requests: Attendance > Student Leaves",
      "Approve Attendance Corrections: Attendance > Corrections",
      "View Monthly Register & Export: Attendance > Register / Reports",
    ],
    menuGuide: [
      { menu: "Student Attendance", purpose: "Mark Present / Absent / Late per class & section" },
      { menu: "Staff Attendance", purpose: "Track daily faculty & staff check-ins" },
      { menu: "Attendance Register", purpose: "Monthly day-by-day attendance matrix" },
      { menu: "Student Leaves", purpose: "Approve or reject parent/student leave applications" },
      { menu: "Kiosk / Biometric", purpose: "Live QR / biometric punch logs" },
    ],
    chapters: [
      {
        title: "Daily Class Attendance Workflow",
        whenToUse: "Every morning during first period to record student presence.",
        steps: [
          "Open Attendance > Student Attendance.",
          "Select Class, Section, and Date.",
          "Mark any Absent or Late students (all others default to Present) and click Save Attendance.",
        ],
        note: "Saved attendance immediately updates the Dashboard KPI and monthly register.",
      },
    ],
  },
  {
    id: "staff-hr",
    title: "Staff & HR Management",
    iconName: "Briefcase",
    updatedAt: "22 Dec, 2026",
    quickGuide: [
      "Add Staff Login & Role: Settings > User Management",
      "View Staff Directory & Profiles: Staff > Directory",
      "Allocate Weekly Teaching Periods: Staff > Workload",
      "Process Monthly Payroll: Staff > Payroll",
      "Print Staff ID Cards: Staff > ID Cards",
    ],
    menuGuide: [
      { menu: "Staff Directory", purpose: "Manage teacher & staff profiles, edit/enable/disable" },
      { menu: "Workload", purpose: "Assign weekly periods per teacher, class & subject" },
      { menu: "Leave Management", purpose: "Review staff leave requests and leave types" },
      { menu: "Payroll & Advance", purpose: "Manage monthly salaries and advance salary requests" },
      { menu: "Staff Recycle Bin", purpose: "Restore or permanently remove deleted staff records" },
    ],
    chapters: [
      {
        title: "Managing Teacher Profiles & Workload",
        whenToUse: "To update teacher details, disable/enable staff, or assign weekly periods.",
        steps: [
          "Go to Staff > Directory to edit, disable, or update any teacher's profile.",
          "Go to Staff > Workload, pick a Teacher, Class, Subject, and Periods/Week, then click Assign Workload.",
        ],
      },
    ],
  },
  {
    id: "examination-lms",
    title: "Examination & LMS",
    iconName: "Award",
    updatedAt: "22 Dec, 2026",
    quickGuide: [
      "Create Exam & Schedule: Examination > Examinations",
      "Generate AI Question Paper: Examination > AI Question Paper",
      "Scan & Evaluate OMR Sheets: Examination > OMR Scanner / OMR Upload",
      "Enter Marks & Print Marksheet PDF: Examination > Evaluation / Results",
    ],
    menuGuide: [
      { menu: "Examinations", purpose: "Configure unit tests, mid-terms, and annual exams" },
      { menu: "OMR Scanner & Upload", purpose: "Generate OMR sheets and bulk-evaluate scanned sheets" },
      { menu: "Evaluation & Results", purpose: "Enter marks and download official marksheet PDFs" },
      { menu: "AI Question Paper", purpose: "Auto-generate formatted question papers by subject" },
    ],
    chapters: [
      {
        title: "Conducting Exams & Generating Marksheets",
        whenToUse: "During term examinations and result publication.",
        steps: [
          "Create the exam under Examination > Examinations.",
          "Enter subject marks under Evaluation (or upload OMR scans).",
          "Download individual or bulk marksheet PDFs with school branding from Results.",
        ],
      },
    ],
  },
  {
    id: "communication",
    title: "Communication Hub",
    iconName: "Megaphone",
    updatedAt: "22 Dec, 2026",
    quickGuide: [
      "Publish School Notice / Circular: Communication > Notices",
      "Schedule Parent-Teacher Meeting: Communication > PTM Management",
      "Message Parents / Drivers: Communication > Parent Communication",
    ],
    menuGuide: [
      { menu: "Notices & Circulars", purpose: "Broadcast announcements to Parents, Staff, or Drivers" },
      { menu: "PTM Scheduler", purpose: "Schedule date, time slot & venue for PTMs" },
    ],
    chapters: [
      {
        title: "Publishing Notices & Scheduling PTMs",
        whenToUse: "For holiday announcements, exam circulars, bus alerts, or PTM invites.",
        steps: [
          "Open Communication > Notices, select target audience (All Parents, Staff, or Transport & Bus Drivers), enter message, and click Publish Notice.",
          "Switch to the PTM Scheduler tab to create and publish upcoming PTM dates.",
        ],
      },
    ],
  },
  {
    id: "operations-library",
    title: "Operations & Library",
    iconName: "Package",
    updatedAt: "22 Dec, 2026",
    quickGuide: [
      "Add Books to Library: Operations > Library > Add Book",
      "Issue & Return Books: Operations > Library > Issue Book / Return",
      "Track Campus Inventory: Operations > Inventory > Save Item",
    ],
    menuGuide: [
      { menu: "Library Catalog", purpose: "Manage book titles, ISBNs, and available copies" },
      { menu: "Book Issue Register", purpose: "Issue books to students/staff and mark returns" },
      { menu: "Campus Inventory", purpose: "Track furniture, lab equipment, and store stock" },
    ],
    chapters: [
      {
        title: "Library Issue & Return Workflow",
        whenToUse: "When issuing books to students or staff and tracking returns.",
        steps: [
          "Add books under Operations > Library with total copies.",
          "Select an available book in Issue Book, enter borrower name and due date, and click Issue Book.",
          "When returned, click Return in the register — available copy count updates automatically.",
        ],
      },
    ],
  },
  {
    id: "settings-users",
    title: "Settings & User Access",
    iconName: "ShieldCheck",
    updatedAt: "22 Dec, 2026",
    quickGuide: [
      "Create Staff / Driver Login: Settings > User Management > Create Staff Login",
      "Customize User Modules: Settings > User Management > Modules Button",
      "Copy Staff Portal Login Link: Settings > User Management > Copy Staff Portal Link",
      "Update School Logo & Profile: Settings > School Profile",
    ],
    menuGuide: [
      { menu: "User Management", purpose: "Create logins, assign roles & customize module access" },
      { menu: "Roles & Permissions", purpose: "Manage staff access across Principal, Teacher, Driver, etc." },
      { menu: "School Profile", purpose: "Update school name, logo, address & affiliation details" },
      { menu: "Email Notifications", purpose: "View notification delivery logs and test alerts" },
    ],
    chapters: [
      {
        title: "Creating Staff Accounts with Custom Module Access",
        whenToUse: "Whenever a new Teacher, Accountant, Transport Manager, or Bus Driver joins.",
        steps: [
          "Go to Settings > User Management.",
          "Enter Name, Work Email, Initial Password (use Eye icon to verify), and select Assigned Role.",
          "Review the auto-suggested Module Access checkboxes — check or uncheck any module as needed.",
          "Click Create School User. Credentials and a Quick-Start Guide email are sent automatically.",
        ],
        note: "Admins can edit any user's modules later by clicking the Modules button in the directory table.",
      },
    ],
  },
];
