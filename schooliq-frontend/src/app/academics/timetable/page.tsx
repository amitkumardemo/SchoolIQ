import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ClassTimetableConsoleView } from "@/components/academics/ClassTimetableConsoleView";

export const metadata = { title: "Class Timetable — Academics | SchoolIQ" };

export default function AcademicsTimetablePage() {
  return (
    <DashboardLayout>
      <ClassTimetableConsoleView />
    </DashboardLayout>
  );
}
