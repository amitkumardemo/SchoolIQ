import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ParentPortalView } from "@/components/students/portal/ParentPortalView";

export const metadata = { title: "Attendance & Leave — Parent Portal" };

export default function PortalAttendancePage() {
  return (
    <DashboardLayout>
      <ParentPortalView section="attendance" />
    </DashboardLayout>
  );
}
