import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { SubjectsConsoleView } from "@/components/academics/SubjectsConsoleView";

export const metadata = { title: "Subjects — Academics | SchoolIQ" };

export default function AcademicsSubjectsPage() {
  return (
    <DashboardLayout>
      <SubjectsConsoleView />
    </DashboardLayout>
  );
}
