import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { SubjectGroupsConsoleView } from "@/components/academics/SubjectGroupsConsoleView";

export const metadata = { title: "Subject Group — Academics | SchoolIQ" };

export default function AcademicsSubjectGroupsPage() {
  return (
    <DashboardLayout>
      <SubjectGroupsConsoleView />
    </DashboardLayout>
  );
}
