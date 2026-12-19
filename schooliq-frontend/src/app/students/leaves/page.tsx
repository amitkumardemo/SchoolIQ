import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StudentLeavesView } from "@/components/students/leaves/StudentLeavesView";

export const metadata = {
  title: "Student Leave Requests — SchoolIQ",
};

export default function StudentLeavesPage() {
  return (
    <DashboardLayout>
      <StudentLeavesView />
    </DashboardLayout>
  );
}
