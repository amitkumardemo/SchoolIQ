import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ParentPortalView } from "@/components/students/portal/ParentPortalView";

export const metadata = { title: "Monthly Fee Dues — Parent Portal" };

export default function PortalFeesPage() {
  return (
    <DashboardLayout>
      <ParentPortalView section="fees" />
    </DashboardLayout>
  );
}
