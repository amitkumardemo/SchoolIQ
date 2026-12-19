import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { LeaveTypesView } from "@/components/staff/leaves/LeaveTypesView";

export const metadata = {
  title: "Leave Types — SchoolIQ",
  description: "Configure staff leave categories, annual quotas, and pay rules.",
};

export default function LeaveTypesPage() {
  return (
    <DashboardLayout>
      <LeaveTypesView />
    </DashboardLayout>
  );
}
