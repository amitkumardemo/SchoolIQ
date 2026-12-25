import { Suspense } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ExamConfigurationBuilderView } from "@/components/examination/ExamConfigurationBuilderView";

export const metadata = {
  title: "Exam Configuration – Dynamic Builder | SchoolIQ",
  description:
    "Configure examination policy, assessment patterns, subjects, grading system, and live preview.",
};

export default function ExamConfigurationPage() {
  return (
    <DashboardLayout>
      <Suspense
        fallback={
          <div className="flex h-64 items-center justify-center text-xs text-slate-400">
            Loading Exam Configuration...
          </div>
        }
      >
        <ExamConfigurationBuilderView />
      </Suspense>
    </DashboardLayout>
  );
}
