"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Download,
  Lightbulb,
  Rocket,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";

interface AiInsightsPayload {
  advisoryNotice: string;
  hasSufficientData: boolean;
  kpis: {
    passRate: number;
    avgMarks: number;
    topper: { studentName: string; className: string; percentage: number } | null;
    atRiskCount: number;
    expectedNextPassRate: number | null;
  };
  subjectInsights: Array<{
    subjectId: string;
    subjectName: string;
    avgPercent: number;
    passPercent: number;
  }>;
  atRiskStudents: Array<{
    studentId: string;
    studentName: string;
    className: string;
    percentage: number;
    attendancePercent: number | null;
    reason: string;
  }>;
  recommendations: string[];
}

export const AiAcademicInsightsView: React.FC = () => {
  const [data, setData] = useState<AiInsightsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/report-card/ai-insights", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setData(j))
      .catch(() => null)
      .finally(() => setLoading(false));
  }, []);

  const kpis = data?.kpis || {
    passRate: 0,
    avgMarks: 0,
    topper: null,
    atRiskCount: 0,
    expectedNextPassRate: null,
  };

  return (
    <div className="space-y-5 pb-10">
      {/* AI Hero Banner */}
      <div className="flex flex-col gap-3 rounded-2xl bg-gradient-to-r from-[#0B1E47] via-[#1D4ED8] to-[#0284C7] p-5 text-white shadow-lg sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
            <Brain className="h-6 w-6 text-sky-200" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold sm:text-2xl">AI Academic Insights</h1>
            <p className="text-xs font-medium text-sky-100">
              Smarter Insights &bull; Better Decisions &bull; Verified-Data Grounded Advisory Engine
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-[11px] font-bold">
          <Sparkles className="h-3.5 w-3.5 text-amber-300" /> Advisory Only
        </span>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-blue-100 bg-white p-4 shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
          <p className="text-xs font-bold text-blue-600">Academic Performance</p>
          <div className="mt-1.5 text-2xl font-black">{loading ? "—" : `${kpis.passRate}%`}</div>
          <p className="text-[10px] font-semibold text-slate-500">Overall Pass Rate</p>
        </div>
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4 shadow-sm dark:border-emerald-500/20 dark:bg-emerald-500/10">
          <p className="text-xs font-bold text-emerald-700">Class Average</p>
          <div className="mt-1.5 text-2xl font-black">{loading ? "—" : `${kpis.avgMarks}%`}</div>
          <p className="text-[10px] font-semibold text-emerald-700">Across evaluated classes</p>
        </div>
        <div className="rounded-2xl border border-amber-100 bg-amber-50/60 p-4 shadow-sm dark:border-amber-500/20 dark:bg-amber-500/10">
          <p className="text-xs font-bold text-amber-700">Top Performer</p>
          <div className="mt-1.5 truncate text-base font-black">{kpis.topper ? kpis.topper.studentName : "—"}</div>
          <p className="text-[10px] font-semibold text-amber-700">{kpis.topper ? `${kpis.topper.percentage}% (${kpis.topper.className})` : "Awaiting data"}</p>
        </div>
        <div className="rounded-2xl border border-rose-100 bg-rose-50/60 p-4 shadow-sm dark:border-rose-500/20 dark:bg-rose-500/10">
          <p className="text-xs font-bold text-rose-700">At-Risk Students</p>
          <div className="mt-1.5 text-2xl font-black text-rose-700">{loading ? "—" : kpis.atRiskCount}</div>
          <p className="text-[10px] font-semibold text-rose-600">Marks &lt; 50% or Low Attendance</p>
        </div>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* AI Recommendations */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#243456] dark:bg-[#111B30] lg:col-span-7">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold">
            <Lightbulb className="h-4 w-4 text-amber-500" /> AI Analysis Overview &amp; Recommendations
          </h3>
          <div className="space-y-2.5">
            {(data?.recommendations || []).map((rec, i) => (
              <div key={i} className="flex items-start gap-2.5 rounded-xl bg-blue-50/70 p-3 text-xs font-semibold text-slate-800 dark:bg-blue-500/10 dark:text-slate-200">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                <span>{rec}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-600 dark:border-[#243456] dark:bg-[#0D1628] dark:text-slate-300">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            {data?.advisoryNotice || "Advisory only — verified school records drive every insight."}
          </div>
        </div>

        {/* Prediction Card */}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50 to-white p-5 text-center shadow-sm dark:border-indigo-500/20 dark:from-indigo-500/15 dark:to-[#111B30] lg:col-span-5">
          <TrendingUp className="mb-2 h-8 w-8 text-indigo-600" />
          <p className="text-xs font-bold text-indigo-700 dark:text-indigo-300">Expected Next Term Pass Rate</p>
          <div className="my-2 text-4xl font-black text-indigo-900 dark:text-white">
            {kpis.expectedNextPassRate !== null ? `${kpis.expectedNextPassRate}%` : "N/A"}
          </div>
          <p className="text-[11px] font-medium text-slate-500">
            {data?.hasSufficientData
              ? "Based on current verified report card averages and pass distribution."
              : "Insufficient verified exam data to compute next-term forecast."}
          </p>
          <div className="mt-4 flex gap-2">
            <Link href="/examination/mirror-report" className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700">
              <Rocket className="mr-1 inline h-3.5 w-3.5" /> Open Mirror Report
            </Link>
            <button type="button" onClick={() => window.print()} className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">
              <Download className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Students Needing Attention Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3 dark:border-[#243456]">
          <h3 className="flex items-center gap-2 text-sm font-extrabold">
            <AlertTriangle className="h-4 w-4 text-rose-500" /> Students Needing Attention
          </h3>
          <span className="text-xs font-bold text-slate-500">{data?.atRiskStudents?.length || 0} flagged</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-400 dark:bg-[#0D1628]">
              <tr>
                <th className="px-5 py-2.5">Student</th>
                <th className="px-4 py-2.5">Class</th>
                <th className="px-4 py-2.5 text-center">Marks %</th>
                <th className="px-4 py-2.5 text-center">Attendance %</th>
                <th className="px-4 py-2.5">Risk Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#243456]">
              {(!data?.atRiskStudents || data.atRiskStudents.length === 0) ? (
                <tr><td colSpan={5} className="px-5 py-8 text-center text-xs text-slate-400">No students flagged as at-risk right now.</td></tr>
              ) : (
                data.atRiskStudents.map((st) => (
                  <tr key={st.studentId}>
                    <td className="px-5 py-2.5 font-bold">{st.studentName}</td>
                    <td className="px-4 py-2.5">{st.className}</td>
                    <td className="px-4 py-2.5 text-center font-bold text-rose-600">{st.percentage.toFixed(1)}%</td>
                    <td className="px-4 py-2.5 text-center">{st.attendancePercent !== null ? `${st.attendancePercent.toFixed(1)}%` : "—"}</td>
                    <td className="px-4 py-2.5 font-semibold text-amber-700">{st.reason}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
