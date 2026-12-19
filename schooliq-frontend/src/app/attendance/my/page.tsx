import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { TeacherMyAttendanceView } from "@/components/attendance/staff/TeacherMyAttendanceView";

export const metadata = {
  title: "My Attendance — SchoolIQ",
  description: "Personal faculty attendance status, monthly summary, and QR punch logs.",
};

export default function MyAttendancePage() {
  return (
    <DashboardLayout>
      <TeacherMyAttendanceView />
    </DashboardLayout>
  );
}
