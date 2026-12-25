import { Suspense } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ReportCardBuilderView } from "@/components/examination/ReportCardBuilderView";

export const metadata = { title: "Fill Report Card | SchoolIQ" };

export default function ReportCardBuilderPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<div className="p-8 text-xs text-slate-400">Loading report card builder...</div>}>
        <ReportCardBuilderView />
      </Suspense>
    </DashboardLayout>
  );
}
