import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { DisabledStudentsView } from "@/components/students/DisabledStudentsView";

export const metadata = { title: "Disabled Students — SchoolIQ" };

export default function DisabledStudentsPage() {
  return (
    <DashboardLayout>
      <DisabledStudentsView />
    </DashboardLayout>
  );
}
