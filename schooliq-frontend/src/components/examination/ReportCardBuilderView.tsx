"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronRight,
  FileText,
  Home,
  Lock,
  Printer,
  Send,
} from "lucide-react";
import { useToast } from "@/components/ui/Toast";

interface ReportCardRow {
  id: string;
  termKey: string;
  totalObtained: string | number;
  totalMaxMarks: string | number;
  percentage: string | number;
  overallGrade: string | null;
  resultStatus: string;
  attendancePercent: string | number | null;
  workflowState: string;
  isLocked: boolean;
  verificationId: string | null;
  student: { firstName: string; lastName: string; admissionNo: string; rollNo?: string | null };
  class: { name: string };
  section?: { name: string } | null;
}

export const ReportCardBuilderView: React.FC = () => {
  const { success, error } = useToast();
  const [cards, setCards] = useState<ReportCardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<ReportCardRow | null>(null);

  const loadCards = () => {
    fetch("/api/report-card/report-cards", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => {
        if (Array.isArray(list)) {
          setCards(list);
          if (list[0]) setSelected(list[0]);
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCards();
  }, []);

  const handleSubmit = async (id: string) => {
    try {
      const res = await fetch(`/api/report-card/report-cards/${id}/submit`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || "Submit failed.");
      }
      success("Report Card submitted & locked for Principal approval.");
      loadCards();
    } catch (e) {
      error(e instanceof Error ? e.message : "Submit failed.");
    }
  };

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-lg">
            <FileText className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">
              Fill Report Card &amp; Final Submit
            </h1>
            <p className="text-xs font-medium text-slate-500">
              Auto-aggregated totals, grades, attendance % and permanent lock on submit
            </p>
          </div>
        </div>
        <nav className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          <Link href="/" className="hover:text-blue-600"><Home className="h-3.5 w-3.5" /></Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          <span>Examination</span>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          <span className="text-blue-700">Fill Report Card</span>
        </nav>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243456] dark:bg-[#111B30] xl:col-span-7">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0B1E47] text-[10px] font-bold uppercase text-white">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-3 py-3">Class</th>
                  <th className="px-3 py-3 text-center">Marks</th>
                  <th className="px-3 py-3 text-center">Grade</th>
                  <th className="px-3 py-3 text-center">State</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#243456]">
                {loading ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">Loading report cards...</td></tr>
                ) : cards.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                      Save marks in <Link href="/examination/marks-entry" className="font-bold text-blue-600 underline">Marks Entry</Link> to auto-generate report cards here.
                    </td>
                  </tr>
                ) : (
                  cards.map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => setSelected(c)}
                      className={`cursor-pointer hover:bg-blue-50/50 dark:hover:bg-white/5 ${selected?.id === c.id ? "bg-blue-50/70 dark:bg-blue-500/10" : ""}`}
                    >
                      <td className="px-4 py-2.5">
                        <div className="font-bold">{c.student.firstName} {c.student.lastName}</div>
                        <div className="text-[10px] text-slate-400">{c.student.admissionNo}</div>
                      </td>
                      <td className="px-3 py-2.5 font-semibold">{c.class.name}{c.section ? ` - ${c.section.name}` : ""}</td>
                      <td className="px-3 py-2.5 text-center font-bold">{Number(c.totalObtained)} / {Number(c.totalMaxMarks)} ({Number(c.percentage).toFixed(1)}%)</td>
                      <td className="px-3 py-2.5 text-center font-extrabold text-blue-700">{c.overallGrade || "—"}</td>
                      <td className="px-3 py-2.5 text-center">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${c.isLocked ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
                          {c.workflowState}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {!c.isLocked ? (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleSubmit(c.id); }}
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1 text-[10px] font-bold text-white hover:bg-blue-700"
                          >
                            <Send className="h-3 w-3" /> Submit
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500">
                            <Lock className="h-3 w-3" /> Locked
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Live Preview Panel */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#243456] dark:bg-[#111B30] xl:col-span-5">
          <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-[#243456]">
            <h3 className="text-sm font-extrabold">Report Card Preview</h3>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-blue-700">
                <Printer className="h-3.5 w-3.5" /> Class Packet PDF
              </button>
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-bold hover:bg-slate-50">
                Print One
              </button>
            </div>
          </div>
          {!selected ? (
            <div className="py-12 text-center text-xs text-slate-400">Select a student row to preview their compiled report card.</div>
          ) : (
            <div className="space-y-3 rounded-xl border-2 border-[#0B1E47] p-4 text-xs">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <div>
                  <h4 className="text-sm font-black text-[#0B1E47]">{selected.student.firstName} {selected.student.lastName}</h4>
                  <p className="text-[11px] font-semibold text-slate-500">{selected.class.name}{selected.section ? ` - ${selected.section.name}` : ""} &bull; Adm {selected.student.admissionNo}</p>
                </div>
                <span className="rounded-full bg-blue-600 px-3 py-1 text-[10px] font-bold text-white">{selected.termKey}</span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="rounded-xl bg-blue-50 p-3">
                  <p className="text-[10px] font-bold text-slate-500">Grand Total</p>
                  <p className="text-lg font-black text-blue-800">{Number(selected.totalObtained)} / {Number(selected.totalMaxMarks)}</p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-3">
                  <p className="text-[10px] font-bold text-slate-500">Percentage &amp; Grade</p>
                  <p className="text-lg font-black text-emerald-700">{Number(selected.percentage).toFixed(1)}% ({selected.overallGrade || "—"})</p>
                </div>
              </div>
              <div className="flex justify-between rounded-xl bg-slate-50 px-3 py-2 font-bold">
                <span>Result Status</span>
                <span className="text-emerald-700">{selected.resultStatus}</span>
              </div>
              <div className="flex justify-between rounded-xl bg-slate-50 px-3 py-2 font-bold">
                <span>Auto Attendance</span>
                <span>{selected.attendancePercent != null ? `${Number(selected.attendancePercent).toFixed(1)}%` : "Not recorded"}</span>
              </div>
              {selected.verificationId && (
                <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-800">
                  <span className="flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> Verified QR ID</span>
                  <Link href={`/verify/${selected.verificationId}`} className="underline">{selected.verificationId}</Link>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
