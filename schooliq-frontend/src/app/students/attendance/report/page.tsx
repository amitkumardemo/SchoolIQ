import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StudentAttendanceReportView } from "@/components/students/attendance/StudentAttendanceReportView";

export const metadata = {
  title: "Student Attendance Report — SchoolIQ",
  description: "Excel-style monthly student attendance matrix.",
};

export default function StudentAttendanceReportPage() {
  return (
    <DashboardLayout>
      <StudentAttendanceReportView />
    </DashboardLayout>
  );
}
