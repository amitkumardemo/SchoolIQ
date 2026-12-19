import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StudentHousesView } from "@/components/students/StudentHousesView";

export const metadata = { title: "Student Houses — SchoolIQ" };

export default function StudentHousesPage() {
  return (
    <DashboardLayout>
      <StudentHousesView />
    </DashboardLayout>
  );
}
