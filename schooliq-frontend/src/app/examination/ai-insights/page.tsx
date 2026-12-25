import { Suspense } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { AiAcademicInsightsView } from "@/components/examination/AiAcademicInsightsView";

export const metadata = { title: "AI Academic Insights | SchoolIQ" };

export default function AiAcademicInsightsPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<div className="p-8 text-xs text-slate-400">Loading AI insights...</div>}>
        <AiAcademicInsightsView />
      </Suspense>
    </DashboardLayout>
  );
}
