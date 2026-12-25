export interface CatalogModuleDef {
  key: string;
  name: string;
  shortCode: string;
  category:
    | 'CORE_ACADEMIC'
    | 'OPERATIONS_HR'
    | 'FINANCIALS'
    | 'LOGISTICS_FLEET'
    | 'COMMUNICATION';
  description: string;
  iconName: string;
  hardwareRequired?: string;
  version: string;
}

export const PLATFORM_MODULE_CATALOG: CatalogModuleDef[] = [
  {
    key: 'admissions',
    name: 'Admissions CRM',
    shortCode: 'CRM',
    category: 'CORE_ACADEMIC',
    description:
      'Lead intake, counselor follow-ups, applications, document verification, and direct admissions.',
    iconName: 'UserPlus',
    version: 'v2.1.0',
  },
  {
    key: 'academics',
    name: 'Academics',
    shortCode: 'ACAD',
    category: 'CORE_ACADEMIC',
    description:
      'Curriculum mapping, student information system, syllabus and classes setup.',
    iconName: 'GraduationCap',
    version: 'v2.0.5',
  },
  {
    key: 'sis',
    name: 'Student Information System',
    shortCode: 'SIS',
    category: 'CORE_ACADEMIC',
    description:
      'Student directory, promotions, transfers, section changes, and digital ID cards.',
    iconName: 'Users',
    version: 'v2.0.5',
  },
  {
    key: 'timetable',
    name: 'Timetable & Scheduling',
    shortCode: 'TTBL',
    category: 'CORE_ACADEMIC',
    description:
      'Automated period scheduling, faculty substitution, and class timetable generation.',
    iconName: 'CalendarDays',
    version: 'v2.0.2',
  },
  {
    key: 'attendance',
    name: 'Attendance Management',
    shortCode: 'ATTN',
    category: 'OPERATIONS_HR',
    description:
      'Hybrid biometric scanning, gate kiosk, staff punch sync and statutory alerts.',
    iconName: 'Clock',
    hardwareRequired: 'Posiflow T-6900 USB & Realtime Pro 304 Mini',
    version: 'v2.2.0',
  },
  {
    key: 'finance',
    name: 'Finance & Fee Management',
    shortCode: 'FIN',
    category: 'FINANCIALS',
    description:
      'Class fee structures, counter fee collection, online gateway, receipts, and outstanding dues.',
    iconName: 'Receipt',
    version: 'v2.1.0',
  },
  {
    key: 'staff',
    name: 'Staff & HR Management',
    shortCode: 'HR',
    category: 'OPERATIONS_HR',
    description:
      'Universal staff directory, biometric punch logs, leave approvals, workload, and payroll.',
    iconName: 'Briefcase',
    version: 'v2.0.8',
  },
  {
    key: 'examinations',
    name: 'Examination & Learning',
    shortCode: 'EXAM',
    category: 'CORE_ACADEMIC',
    description:
      'Exam scheduling, marks entry, term assessments, and CBSE report cards.',
    iconName: 'FileCheck',
    version: 'v2.1.0',
  },
  {
    key: 'transport',
    name: 'Transport Management',
    shortCode: 'TRP',
    category: 'LOGISTICS_FLEET',
    description:
      'Bus fleet master, route builder, stops, driver allocations, and live GPS telematics.',
    iconName: 'Bus',
    hardwareRequired: 'AIS-140 GPS Vehicle Telematics Tracker',
    version: 'v2.0.5',
  },
  {
    key: 'library',
    name: 'Digital Library',
    shortCode: 'LIB',
    category: 'OPERATIONS_HR',
    description:
      'Barcode book catalog, student issue/return workflows, and automated fine calculation.',
    iconName: 'BookOpen',
    hardwareRequired: '1D/2D Barcode Scanner',
    version: 'v2.0.4',
  },
  {
    key: 'operations',
    name: 'Operations & Gate Suite',
    shortCode: 'OPS',
    category: 'OPERATIONS_HR',
    description:
      'Workflows, digital documents locker, library catalog, gate visitor pass, and ID cards.',
    iconName: 'Building2',
    version: 'v2.0.3',
  },
  {
    key: 'communication',
    name: 'Communication',
    shortCode: 'COMM',
    category: 'COMMUNICATION',
    description:
      'WhatsApp Cloud API, DLT approved SMS gateway, emergency circulars, and events.',
    iconName: 'MessageSquare',
    version: 'v2.1.0',
  },
  {
    key: 'birthday',
    name: 'Birthday Automation',
    shortCode: 'BDAY',
    category: 'COMMUNICATION',
    description:
      'Master-controlled 06:00 AM IST automated student & staff birthday cards, WhatsApp/DLT SMS dispatch & template studio.',
    iconName: 'Cake',
    version: 'v2.0.0',
  },
  {
    key: 'ai-intelligence',
    name: 'AI Intelligence',
    shortCode: 'AI',
    category: 'CORE_ACADEMIC',
    description:
      'IQ Teach, IQ Assess, IQ Learn, IQ Operate autopilot, and AI Principal Copilot.',
    iconName: 'Sparkles',
    version: 'v2.1.0',
  },
  {
    key: 'reports',
    name: 'Reports & Analytics',
    shortCode: 'REP',
    category: 'CORE_ACADEMIC',
    description:
      'UDISE+ statutory annual exports, CBSE compliance audits, and school analytics.',
    iconName: 'BarChart3',
    version: 'v2.1.0',
  },
  {
    key: 'settings',
    name: 'Administration & Security',
    shortCode: 'SET',
    category: 'OPERATIONS_HR',
    description:
      'Role permissions, staff account management, security audits, and campus setup.',
    iconName: 'Settings',
    version: 'v2.1.0',
  },
];

