import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { RouteMasterView } from "@/components/transport/RouteMasterView";

export const metadata = { title: "Route Master — SchoolIQ" };

export default function RouteMasterPage() {
  return (
    <DashboardLayout>
      <RouteMasterView />
    </DashboardLayout>
  );
}
