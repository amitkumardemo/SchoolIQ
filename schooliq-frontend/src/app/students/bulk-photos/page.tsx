import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { BulkPhotoUploadView } from "@/components/students/BulkPhotoUploadView";

export const metadata = { title: "Bulk Photo Upload — SchoolIQ" };

export default function BulkPhotoUploadPage() {
  return (
    <DashboardLayout>
      <BulkPhotoUploadView />
    </DashboardLayout>
  );
}
