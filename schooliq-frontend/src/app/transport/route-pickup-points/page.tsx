import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { RoutePickupPointsView } from "@/components/transport/RoutePickupPointsView";

export const metadata = { title: "Route Pickup Points — SchoolIQ" };

export default function RoutePickupPointsPage() {
  return (
    <DashboardLayout>
      <RoutePickupPointsView />
    </DashboardLayout>
  );
}
