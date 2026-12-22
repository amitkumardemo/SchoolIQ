import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PaymentPlanMasterView } from "@/components/finance/PaymentPlanMasterView";

export const metadata = {
  title: "Payment Plan Master — SchoolIQ",
  description: "Monitor and manage all active student payment installment plans.",
};

export default function FeeManagementPage() {
  return (
    <DashboardLayout>
      <PaymentPlanMasterView />
    </DashboardLayout>
  );
}

