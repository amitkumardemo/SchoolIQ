import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { BulkExcelUploadView } from "@/components/students/BulkExcelUploadView";

export const metadata = { title: "Bulk Excel Upload — SchoolIQ" };

export default function BulkExcelUploadPage() {
  return (
    <DashboardLayout>
      <BulkExcelUploadView />
    </DashboardLayout>
  );
}
