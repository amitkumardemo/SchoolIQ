import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { CastesConsoleView } from "@/components/academics/CastesConsoleView";

export const metadata = { title: "Castes — Academics | SchoolIQ" };

export default function AcademicsCastesPage() {
  return (
    <DashboardLayout>
      <CastesConsoleView />
    </DashboardLayout>
  );
}
