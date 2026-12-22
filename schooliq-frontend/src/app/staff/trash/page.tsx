import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { DisabledStaffView } from "@/components/staff/DisabledStaffView";

export const metadata = {
  title: "Disabled Teachers & Staff (Trash) — SchoolIQ",
  description: "Re-enable or permanently delete disabled teachers and staff.",
};

export default function StaffTrashPage() {
  return (
    <DashboardLayout>
      <DisabledStaffView />
    </DashboardLayout>
  );
}
