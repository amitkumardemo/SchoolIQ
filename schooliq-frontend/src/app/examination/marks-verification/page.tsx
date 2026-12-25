import { Suspense } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { MarksVerificationView } from "@/components/examination/MarksVerificationView";

export const metadata = { title: "Marks Verification | SchoolIQ" };

export default function MarksVerificationPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<div className="p-8 text-xs text-slate-400">Loading verification...</div>}>
        <MarksVerificationView />
      </Suspense>
    </DashboardLayout>
  );
}
