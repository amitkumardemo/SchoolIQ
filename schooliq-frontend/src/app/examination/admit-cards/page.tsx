import { Suspense } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { AdmitCardManagerView } from "@/components/examination/AdmitCardManagerView";

export const metadata = { title: "Admit Card Management | SchoolIQ" };

export default function AdmitCardManagementPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<div className="p-8 text-xs text-slate-400">Loading admit card studio...</div>}>
        <AdmitCardManagerView />
      </Suspense>
    </DashboardLayout>
  );
}
