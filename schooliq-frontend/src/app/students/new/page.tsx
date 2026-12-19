import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { DirectAdmissionFormView } from "@/components/students/direct-admission/DirectAdmissionFormView";

export const metadata = {
  title: "Add New Student — SchoolIQ",
  description: "Direct student admission with Parent Portal credentials and automated welcome email.",
};

export default function AddNewStudentPage() {
  return (
    <DashboardLayout>
      <DirectAdmissionFormView />
    </DashboardLayout>
  );
}
