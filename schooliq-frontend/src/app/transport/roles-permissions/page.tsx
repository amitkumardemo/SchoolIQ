import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { TransportRolesPermissionsView } from "@/components/transport/TransportRolesPermissionsView";

export const metadata = { title: "Transport Roles & Permissions — SchoolIQ" };

export default function TransportRolesPermissionsPage() {
  return (
    <DashboardLayout>
      <TransportRolesPermissionsView />
    </DashboardLayout>
  );
}
