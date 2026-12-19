import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ParentMessagingView } from "@/components/students/messages/ParentMessagingView";

export const metadata = {
  title: "Parent Messaging — SchoolIQ",
};

export default function ParentMessagingPage() {
  return (
    <DashboardLayout>
      <ParentMessagingView />
    </DashboardLayout>
  );
}
