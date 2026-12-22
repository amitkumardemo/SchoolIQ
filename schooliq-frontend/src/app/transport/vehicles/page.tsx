import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { VehiclesView } from "@/components/transport/VehiclesView";

export const metadata = { title: "Vehicles — SchoolIQ" };

export default function VehiclesPage() {
  return (
    <DashboardLayout>
      <VehiclesView />
    </DashboardLayout>
  );
}
