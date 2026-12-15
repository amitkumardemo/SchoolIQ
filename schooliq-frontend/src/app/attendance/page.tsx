import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { AttendanceDashboardView } from "@/components/attendance/dashboard/AttendanceDashboardView";

export const metadata = {
  title: "Attendance Command Center — SchoolIQ",
  description: "Live daily biometric, app, period, and RFID student & teacher attendance telemetry.",
};

export default function AttendanceCommandCenterPage() {
  return (
    <DashboardLayout>
      <AttendanceDashboardView />
    </DashboardLayout>
  );
}
