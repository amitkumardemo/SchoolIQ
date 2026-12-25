import { Suspense } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ExaminationDashboardView } from "@/components/examination/ExaminationDashboardView";

export const metadata = { title: "Examination Dashboard | SchoolIQ" };

export default function ExaminationDashboardPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<div className="p-8 text-xs text-slate-400">Loading dashboard...</div>}>
        <ExaminationDashboardView />
      </Suspense>
    </DashboardLayout>
  );
}
