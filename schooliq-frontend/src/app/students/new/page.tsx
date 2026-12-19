import { Suspense } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { DirectAdmissionFormView } from "@/components/students/direct-admission/DirectAdmissionFormView";

export const metadata = {
  title: "Add New Student — SchoolIQ",
  description: "Direct student admission with Parent Portal credentials and automated welcome email.",
};

export default function AddNewStudentPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading student registration form...</div>}>
        <DirectAdmissionFormView />
      </Suspense>
    </DashboardLayout>
  );
}
