import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ParentPortalView } from "@/components/students/portal/ParentPortalView";

export const metadata = { title: "Child Performance — Parent Portal" };

export default function PortalPerformancePage() {
  return (
    <DashboardLayout>
      <ParentPortalView section="performance" />
    </DashboardLayout>
  );
}
