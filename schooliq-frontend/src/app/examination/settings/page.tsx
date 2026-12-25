import { Suspense } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ExamSettingsVaultView } from "@/components/examination/ExamSettingsVaultView";

export const metadata = { title: "Examination Settings & Vault | SchoolIQ" };

export default function ExamSettingsPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<div className="p-8 text-xs text-slate-400">Loading settings...</div>}>
        <ExamSettingsVaultView />
      </Suspense>
    </DashboardLayout>
  );
}
