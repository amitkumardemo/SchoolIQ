import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StaffAttendanceReportView } from "@/components/staff/attendance/StaffAttendanceReportView";

export const metadata = {
  title: "Staff Attendance Report — SchoolIQ",
  description: "Monthly staff attendance matrix and analytics.",
};

export default function StaffAttendanceReportPage() {
  return (
    <DashboardLayout>
      <StaffAttendanceReportView />
    </DashboardLayout>
  );
}
