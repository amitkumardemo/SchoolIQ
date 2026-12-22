import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { RouteAssignMasterView } from "@/components/transport/RouteAssignMasterView";

export const metadata = { title: "Route Assign Master — SchoolIQ" };

export default function RouteAssignMasterPage() {
  return (
    <DashboardLayout>
      <RouteAssignMasterView />
    </DashboardLayout>
  );
}
