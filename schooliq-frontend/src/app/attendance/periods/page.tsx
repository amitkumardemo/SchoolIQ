import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PeriodAttendanceView } from "@/components/attendance/periods/PeriodAttendanceView";

export const metadata = {
  title: "Period-Wise Attendance & Timetable — SchoolIQ",
  description: "Manage class timetables, teacher allocations, period-wise roll call, and subject attendance reports.",
};

export default function PeriodAttendancePage() {
  return (
    <DashboardLayout>
      <PeriodAttendanceView />
    </DashboardLayout>
  );
}
