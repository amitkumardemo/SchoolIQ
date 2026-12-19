import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { MySalaryView } from "@/components/staff/payroll/MySalaryView";

export const metadata = {
  title: "My Salary & Payslip — SchoolIQ",
  description: "View fixed monthly salary, attendance deductions, and printable payslips.",
};

export default function MySalaryPage() {
  return (
    <DashboardLayout>
      <MySalaryView />
    </DashboardLayout>
  );
}
