export type StudentStatus =
  | "Active"
  | "Inactive"
  | "Alumni"
  | "Transferred"
  | "On Leave"
  | "Suspended";

export type Gender = "Male" | "Female" | "Other";

export type BloodGroup =
  | "A+"
  | "A-"
  | "B+"
  | "B-"
  | "O+"
  | "O-"
  | "AB+"
  | "AB-";

export type SocialCategory = "General" | "OBC" | "SC" | "ST" | "EWS";

export type GuardianRelationship =
  | "Father"
  | "Mother"
  | "Local Guardian"
  | "Grandparent"
  | "Other";

export interface Guardian {
  id: string;
  name: string;
  relationship: GuardianRelationship;
  mobile: string;
  email: string;
  occupation: string;
  organization?: string;
  isPrimaryContact: boolean;
  isEmergencyContact: boolean;
  address?: string;
}

export interface StudentAddress {
  residentialAddress: string;
  permanentAddress: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
}

export interface AcademicSessionRecord {
  session: string; // e.g. "2026-2027"
  class: string; // e.g. "Class 4"
  section: string; // e.g. "A"
  rollNumber: string; // e.g. "04"
  classTeacher: string;
  attendancePercentage: number;
  finalGrade?: string;
  status: "Promoted" | "Current" | "Retained";
}

export interface SubjectAllocation {
  subjectCode: string;
  subjectName: string;
  facultyName: string;
  periodsPerWeek: number;
  currentTermGrade: string;
}

export interface StudentAttendanceMonth {
  month: string;
  totalDays: number;
  presentDays: number;
  absentDays: number;
  leaveDays: number;
  lateDays: number;
  percentage: number;
}

export interface StudentAttendanceDay {
  date: string; // YYYY-MM-DD
  status: "Present" | "Absent" | "Leave" | "Late" | "Holiday";
  remark?: string;
}

export interface StudentFeeItem {
  id: string;
  invoiceNumber: string;
  term: string;
  amount: number;
  paidAmount: number;
  dueDate: string;
  paidDate?: string;
  receiptNumber?: string;
  paymentMode?: string;
  status: "Paid" | "Pending" | "Partial" | "Overdue";
}

export interface StudentDocument {
  id: string;
  title?: string;
  documentType: string;
  fileName: string;
  fileSize: string;
  uploadDate: string;
  uploadedDate?: string;
  verified: boolean;
  status?: "Verified" | "Pending" | "Rejected";
  verifiedBy?: string;
  fileUrl?: string;
  previewUrl?: string;
}

export interface StudentActivityLog {
  id: string;
  timestamp: string;
  category:
  | "Academic"
  | "Discipline"
  | "Admission"
  | "Attendance"
  | "Achievement"
  | "Sports";
  type?: string;
  title: string;
  description: string;
  actor: string;
  performedBy?: string;
}

export interface Student {
  // Permanent Immutable Identity
  id: string; // Internal primary key
  admissionNumber: string; // Official School Registration No (Permanent & Invariant across grades/sessions)
  admissionDate: string;
  applicationRef?: string; // Admissions CRM linkage (e.g. APP-2026-0079)
  enquiryRef?: string;

  // Personal Details
  firstName: string;
  lastName: string;
  fullName: string;
  avatarUrl?: string;
  dateOfBirth: string;
  gender: Gender;
  bloodGroup: BloodGroup;
  socialCategory: SocialCategory;
  nationality: string;
  religion?: string;
  caste?: string;
  aadhaarNumber?: string;
  penNumber?: string;
  rteType?: string;
  fatherName?: string;
  motherName?: string;
  motherTongue: string;

  // Medical & Emergency
  medicalAllergies?: string;
  emergencyContactName: string;
  emergencyContactNumber: string;
  emergencyContactRelation: string;

  // Current Academic Enrollment (Versioned/Mutable per academic year)
  currentClass: string;
  currentSection: string;
  currentRollNumber: string;
  currentSession: string;
  classTeacher: string;
  house: string; // e.g. "Agni (Red House)"
  status: StudentStatus;

  // Complex Nested Relations
  address: StudentAddress;
  guardians: Guardian[];
  academicHistory: AcademicSessionRecord[];
  subjectAllocations: SubjectAllocation[];

  // Attendance
  attendance: {
    overallPercentage: number;
    totalWorkingDays: number;
    attendedDays: number;
    monthlyBreakdown: StudentAttendanceMonth[];
    recentDailyRecords: StudentAttendanceDay[];
  };

  // Fees
  fees: {
    totalAnnualFee: number;
    totalPaid: number;
    totalPending: number;
    feeRecords: StudentFeeItem[];
  };

  // Documents & Timeline
  documents: StudentDocument[];
  activityTimeline: StudentActivityLog[];
}

export interface TransferCertificate {
  tcNumber: string;
  issueDate: string;
  studentId: string;
  admissionNumber: string;
  studentName: string;
  fatherName: string;
  motherName: string;
  nationality: string;
  dateOfAdmission?: string;
  classAdmitted?: string;
  classLeaving?: string;
  classLastStudied?: string;
  annualExamStatus?: string;
  qualifiedForPromotion?: boolean;
  duesPaidUpTo?: string;
  schoolLeavingDate?: string;
  reasonForLeaving: string;
  generalConduct: string;
  duesCleared?: boolean;
  academicSession?: string;
}

export interface PromotionCandidate {
  studentId: string;
  studentName?: string;
  fullName?: string;
  admissionNumber: string;
  currentClass: string;
  currentSection: string;
  currentRollNumber: string;
  currentAttendancePercentage?: number;
  attendancePercentage?: number;
  academicGrade: string;
  feesCleared?: boolean;
  eligible?: boolean;
  eligibility?: "Eligible" | "Review Required" | "Hold";
  remarks?: string;
  targetClass: string;
  targetSection: string;
  targetRollNumber: string;
}
