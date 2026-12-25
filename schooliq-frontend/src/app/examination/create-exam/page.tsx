import { Suspense } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { CreateExaminationView } from "@/components/examination/CreateExaminationView";

export const metadata = { title: "Create Examination | SchoolIQ" };

export default function CreateExaminationPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<div className="p-8 text-xs text-slate-400">Loading create exam...</div>}>
        <CreateExaminationView />
      </Suspense>
    </DashboardLayout>
  );
}
