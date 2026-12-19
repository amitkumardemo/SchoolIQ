import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StudentBulkIdCardsView } from "@/components/students/idcard/StudentBulkIdCardsView";

export const metadata = {
  title: "Student ID Cards — SchoolIQ",
  description: "Generate QR attendance student ID cards and bulk print.",
};

export default function StudentIdCardsPage() {
  return (
    <DashboardLayout>
      <StudentBulkIdCardsView />
    </DashboardLayout>
  );
}
