import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { BulkLoginView } from "@/components/students/BulkLoginView";

export const metadata = { title: "Bulk Login Update — SchoolIQ" };

export default function BulkLoginPage() {
  return (
    <DashboardLayout>
      <BulkLoginView />
    </DashboardLayout>
  );
}
