import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { SectionsConsoleView } from "@/components/academics/SectionsConsoleView";

export const metadata = { title: "Sections — Academics | SchoolIQ" };

export default function AcademicsSectionsPage() {
  return (
    <DashboardLayout>
      <SectionsConsoleView />
    </DashboardLayout>
  );
}
