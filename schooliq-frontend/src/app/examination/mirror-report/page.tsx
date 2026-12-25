import { Suspense } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { MirrorReportAnalyticsView } from "@/components/examination/MirrorReportAnalyticsView";

export const metadata = { title: "Mirror Report – Analytics | SchoolIQ" };

export default function MirrorReportPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<div className="p-8 text-xs text-slate-400">Loading analytics...</div>}>
        <MirrorReportAnalyticsView />
      </Suspense>
    </DashboardLayout>
  );
}
