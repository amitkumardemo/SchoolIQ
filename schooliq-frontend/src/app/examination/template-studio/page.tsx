import { Suspense } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { TemplateStudioView } from "@/components/examination/TemplateStudioView";

export const metadata = { title: "Templates & Design Studio | SchoolIQ" };

export default function TemplateStudioPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<div className="p-8 text-xs text-slate-400">Loading template studio...</div>}>
        <TemplateStudioView />
      </Suspense>
    </DashboardLayout>
  );
}
