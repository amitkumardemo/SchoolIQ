import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StaffPayrollView } from "@/components/staff/payroll/StaffPayrollView";

export const metadata = {
  title: "Staff Payroll — SchoolIQ",
  description: "Monthly staff payroll calculation, deductions, and salary disbursement.",
};

export default function StaffPayrollPage() {
  return (
    <DashboardLayout>
      <StaffPayrollView />
    </DashboardLayout>
  );
}
