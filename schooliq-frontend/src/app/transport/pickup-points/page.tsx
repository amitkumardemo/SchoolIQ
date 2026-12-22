import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PickupPointsView } from "@/components/transport/PickupPointsView";

export const metadata = { title: "Pickup Points — SchoolIQ" };

export default function PickupPointsPage() {
  return (
    <DashboardLayout>
      <PickupPointsView />
    </DashboardLayout>
  );
}
