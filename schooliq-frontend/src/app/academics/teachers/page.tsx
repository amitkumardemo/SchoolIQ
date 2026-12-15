import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { TeachersFacultyView } from "@/components/academics/teachers/TeachersFacultyView";

export const metadata = {
  title: "Teachers & Academic Faculty — SchoolIQ",
  description: "Academic faculty roster, class teacher assignments, and subject allocations.",
};

export default function TeachersPage() {
  return (
    <DashboardLayout>
      <TeachersFacultyView />
    </DashboardLayout>
  );
}

