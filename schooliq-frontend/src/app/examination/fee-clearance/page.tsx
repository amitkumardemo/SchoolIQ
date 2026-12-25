import { Suspense } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { FeeClearanceView } from "@/components/examination/FeeClearanceView";

export const metadata = { title: "Fee Clearance & Due Fee | SchoolIQ" };

export default function FeeClearancePage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<div className="p-8 text-xs text-slate-400">Loading fee clearance...</div>}>
        <FeeClearanceView />
      </Suspense>
    </DashboardLayout>
  );
}
