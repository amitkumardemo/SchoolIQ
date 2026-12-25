import { Suspense } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { LiveReportCardView } from "@/components/examination/LiveReportCardView";

export const metadata = { title: "Live Report Card Approval | SchoolIQ" };

export default function LiveReportCardPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<div className="p-8 text-xs text-slate-400">Loading live approvals...</div>}>
        <LiveReportCardView />
      </Suspense>
    </DashboardLayout>
  );
}
