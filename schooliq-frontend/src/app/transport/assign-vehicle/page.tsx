import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { AssignVehicleView } from "@/components/transport/AssignVehicleView";

export const metadata = { title: "Assign Vehicle — SchoolIQ" };

export default function AssignVehiclePage() {
  return (
    <DashboardLayout>
      <AssignVehicleView />
    </DashboardLayout>
  );
}
