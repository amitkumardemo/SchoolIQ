import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { SessionsConsoleView } from "@/components/academics/SessionsConsoleView";

export const metadata = { title: "Sessions — Academics | SchoolIQ" };

export default function AcademicsSessionsPage() {
  return (
    <DashboardLayout>
      <SessionsConsoleView />
    </DashboardLayout>
  );
}
