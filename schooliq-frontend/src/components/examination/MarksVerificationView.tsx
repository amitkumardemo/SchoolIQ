"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ChevronRight, Home, Lock, ShieldCheck } from "lucide-react";

interface VerificationRow {
  id: string;
  studentName: string;
  admissionNo: string;
  className: string;
  subjectName: string;
  obtainedMarks: number | null;
  maxMarks: number;
  markStatus: string;
  workflowState: string;
  isLocked: boolean;
}

export const MarksVerificationView: React.FC = () => {
  const [rows, setRows] = useState<VerificationRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/report-card/marks", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => {
        if (Array.isArray(list)) {
          setRows(
            list.map((m: Record<string, unknown>) => {
              const stu = (m.student || {}) as Record<string, string>;
              const sub = (m.subject || {}) as Record<string, string>;
              return {
                id: String(m.id || ""),
                studentName: `${stu.firstName || ""} ${stu.lastName || ""}`.trim(),
                admissionNo: stu.admissionNo || "—",
                className: String(m.classId || "").slice(0, 8),
                subjectName: sub.name || "—",
                obtainedMarks: m.obtainedMarks != null ? Number(m.obtainedMarks) : null,
                maxMarks: Number(m.maxMarks || 100),
                markStatus: String(m.markStatus || "PRESENT"),
                workflowState: String(m.workflowState || "DRAFT"),
                isLocked: Boolean(m.isLocked),
              };
            })
          );
        }
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-lg">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">
              Marks Verification &amp; Quality Audit
            </h1>
            <p className="text-xs font-medium text-slate-500">
              Review AB/ML flags, missing marks, and lock states across entered assessments
            </p>
          </div>
        </div>
        <nav className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          <Link href="/" className="hover:text-blue-600"><Home className="h-3.5 w-3.5" /></Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          <span>Examination</span>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          <span className="text-blue-700">Marks Verification</span>
        </nav>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#0B1E47] text-[10px] font-bold uppercase text-white">
            <tr>
              <th className="px-4 py-3">Student</th>
              <th className="px-3 py-3">Subject</th>
              <th className="px-3 py-3 text-center">Marks</th>
              <th className="px-3 py-3 text-center">Attendance Status</th>
              <th className="px-3 py-3 text-center">Workflow</th>
              <th className="px-4 py-3 text-right">Lock</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-[#243456]">
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">Loading mark entries...</td></tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                  No marks entered yet. Enter marks inside{" "}
                  <Link href="/examination/marks-entry" className="font-bold text-blue-600 underline">Marks Entry</Link>.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-2.5 font-bold">{r.studentName} <span className="text-[10px] font-normal text-slate-400">({r.admissionNo})</span></td>
                  <td className="px-3 py-2.5 font-semibold">{r.subjectName}</td>
                  <td className="px-3 py-2.5 text-center font-extrabold text-blue-700">{r.obtainedMarks != null ? `${r.obtainedMarks} / ${r.maxMarks}` : "—"}</td>
                  <td className="px-3 py-2.5 text-center">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${r.markStatus === "PRESENT" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
                      {r.markStatus}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-center font-semibold">{r.workflowState}</td>
                  <td className="px-4 py-2.5 text-right">
                    {r.isLocked ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700"><Lock className="h-3 w-3" /> Locked</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500"><CheckCircle2 className="h-3 w-3" /> Editable</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
