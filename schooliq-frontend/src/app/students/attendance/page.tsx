import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StudentAttendanceView } from "@/components/students/attendance/StudentAttendanceView";

export const metadata = {
  title: "Student Attendance — SchoolIQ",
  description: "QR voice scanner and daily student attendance register.",
};

export default function StudentAttendancePage() {
  return (
    <DashboardLayout>
      <StudentAttendanceView />
    </DashboardLayout>
  );
}
