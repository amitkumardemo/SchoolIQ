import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ClassesConsoleView } from "@/components/academics/ClassesConsoleView";

export const metadata = { title: "Classes — Academics | SchoolIQ" };

export default function AcademicsClassesPage() {
  return (
    <DashboardLayout>
      <ClassesConsoleView />
    </DashboardLayout>
  );
}
