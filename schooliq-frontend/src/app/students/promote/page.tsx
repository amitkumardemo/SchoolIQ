import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StudentPromotionView } from "@/components/students/promotion/StudentPromotionView";

export const metadata = {
  title: "Promote Students — SchoolIQ",
  description: "Promote students to the next class and academic session.",
};

export default function PromoteStudentsPage() {
  return (
    <DashboardLayout>
      <StudentPromotionView />
    </DashboardLayout>
  );
}
