import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StaffQrAttendanceView } from "@/components/staff/attendance/StaffQrAttendanceView";

export const metadata = {
  title: "QR Attendance — SchoolIQ",
  description: "Dedicated QR attendance scanner for teachers and staff.",
};

export default function StaffQrAttendancePage() {
  return (
    <DashboardLayout>
      <StaffQrAttendanceView />
    </DashboardLayout>
  );
}
