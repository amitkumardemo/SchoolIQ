import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StudentsDirectoryView } from "@/components/students/directory/StudentsDirectoryView";

export const metadata = {
  title: "Student Directory — SchoolIQ",
  description: "Unified Student Information System (SIS) and permanent student identities",
};

export default function StudentsDirectoryPage() {
  return (
    <DashboardLayout>
      <StudentsDirectoryView />
    </DashboardLayout>
  );
}
