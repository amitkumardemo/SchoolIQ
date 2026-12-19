import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { AdvanceSalaryView } from "@/components/staff/payroll/AdvanceSalaryView";

export const metadata = {
  title: "Advance Salary — SchoolIQ",
  description: "Issue and track staff advance salary disbursements and payroll recovery.",
};

export default function AdvanceSalaryPage() {
  return (
    <DashboardLayout>
      <AdvanceSalaryView />
    </DashboardLayout>
  );
}
