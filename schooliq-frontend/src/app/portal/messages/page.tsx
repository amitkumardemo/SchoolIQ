import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ParentPortalView } from "@/components/students/portal/ParentPortalView";

export const metadata = { title: "Messages & Holidays — Parent Portal" };

export default function PortalMessagesPage() {
  return (
    <DashboardLayout>
      <ParentPortalView section="messages" />
    </DashboardLayout>
  );
}
