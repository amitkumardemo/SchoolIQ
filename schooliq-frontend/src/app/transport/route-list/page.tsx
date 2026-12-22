import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { TransportRouteListView } from "@/components/transport/TransportRouteListView";

export const metadata = { title: "Transport Route List — SchoolIQ" };

export default function TransportRouteListPage() {
  return (
    <DashboardLayout>
      <TransportRouteListView />
    </DashboardLayout>
  );
}
