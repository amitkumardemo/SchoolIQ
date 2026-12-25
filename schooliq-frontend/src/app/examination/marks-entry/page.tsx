import { Suspense } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { MarksEntryView } from "@/components/examination/MarksEntryView";

export const metadata = { title: "Marks Entry | SchoolIQ" };

export default function MarksEntryPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<div className="p-8 text-xs text-slate-400">Loading marks entry...</div>}>
        <MarksEntryView />
      </Suspense>
    </DashboardLayout>
  );
}
