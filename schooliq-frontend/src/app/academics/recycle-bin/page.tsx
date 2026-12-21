import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { AcademicsRecycleBinView } from "@/components/academics/AcademicsRecycleBinView";

export const metadata = { title: "Recycle Bin — Academics | SchoolIQ" };

export default function AcademicsRecycleBinPage() {
  return (
    <DashboardLayout>
      <AcademicsRecycleBinView />
    </DashboardLayout>
  );
}
