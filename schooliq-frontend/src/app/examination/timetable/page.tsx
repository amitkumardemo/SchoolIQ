import { Suspense } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ExamTimetableView } from "@/components/examination/ExamTimetableView";

export const metadata = { title: "Exam Timetable | SchoolIQ" };

export default function ExamTimetablePage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<div className="p-8 text-xs text-slate-400">Loading timetable...</div>}>
        <ExamTimetableView />
      </Suspense>
    </DashboardLayout>
  );
}
