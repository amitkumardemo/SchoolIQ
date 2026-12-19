import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StudentFeesView } from "@/components/students/fees/StudentFeesView";

export const metadata = {
  title: "Student Fee Dues & Payments — SchoolIQ",
};

export default function StudentFeesPage() {
  return (
    <DashboardLayout>
      <StudentFeesView />
    </DashboardLayout>
  );
}
