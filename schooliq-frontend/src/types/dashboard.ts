export * from "./navigation";

export interface KPICardData {
  id: string;
  title: string;
  value: string;
  trend: string;
  trendDirection: "up" | "down" | "neutral";
  iconName: string;
  accentColor: string; // e.g. '#2563EB'
  waveColors: [string, string, string]; // [back, middle, front]
  subtitle?: string;
}

export interface AdmissionDataPoint {
  month: string;
  enquiries: number;
  admissions: number;
}

export interface FeeCollectionDataPoint {
  period: string;
  collected: number; // in Lakhs
  pending: number; // in Lakhs
}

export interface BusTrackingItem {
  id: string;
  routeName: string;
  routeCode: string;
  vehicleNo: string;
  driverName: string;
  driverPhone: string;
  status: "on-time" | "delayed" | "at-stop" | "depot";
  currentStop: string;
  nextStop: string;
  speedKmH: number;
  studentsOnboard: number;
  totalCapacity: number;
  eta: string;
  delayMinutes?: number;
  routeProgressPercent: number;
}

export interface UpcomingPTMItem {
  id: string;
  title: string;
  className: string;
  section: string;
  subject: string;
  teacherName: string;
  date: string;
  timeSlot: string;
  bookedSlots: number;
  totalSlots: number;
  mode: "In-Person" | "Online (Google Meet)";
}

export interface RecentActivityItem {
  id: string;
  title: string;
  description: string;
  category: "enquiry" | "fee" | "ptm" | "attendance" | "transport" | "academic";
  timestamp: string;
  timeAgo: string;
  href?: string;
  amount?: string;
  statusBadge?: string;
  actor?: string;
}

export interface QuickActionItem {
  id: string;
  title: string;
  description: string;
  iconName: string;
  color: string;
  actionKey: "new-enquiry" | "add-student" | "record-attendance" | "schedule-ptm";
}

export interface SchoolProfile {
  schoolName: string;
  branchName: string;
  tenantId: string;
  affiliationNumber: string;
  board: string;
  academicYear: string;
  currentTerm: string;
  logoUrl?: string;
}

export interface UserSession {
  name: string;
  role: string;
  email: string;
  avatarUrl?: string;
  lastLogin: string;
}
