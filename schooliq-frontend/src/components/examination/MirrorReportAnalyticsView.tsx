"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Download,
  Printer,
  Send,
  TrendingUp,
  Trophy,
  Users,
} from "lucide-react";

interface MirrorPayload {
  kpis: {
    totalStudents: number;
    passRate: number;
    avgMarks: number;
    topper: {
      studentName: string;
      className: string;
      percentage: number;
    } | null;
    hasPublished: boolean;
  };
  distribution: {
    pass: number;
    compartment: number;
    fail: number;
  };
  classPerformance: Array<{
    classId: string;
    className: string;
    passPercent: number;
    avgPercent: number;
    studentsCount: number;
  }>;
  subjectPerformance: Array<{
    subjectId: string;
    subjectName: string;
    avgPercent: number;
    passPercent: number;
    entriesCount: number;
  }>;
  toppers: Array<{
    rank: number;
    studentId: string;
    studentName: string;
    className: string;
    percentage: number;
    grade: string;
  }>;
}

const TABS = [
  "Academic Overview",
  "Class Performance",
  "Subject Analysis",
  "Student Analysis",
  "Comparison Report",
  "Trend Analysis",
];

export const MirrorReportAnalyticsView: React.FC = () => {
  const [data, setData] = useState<MirrorPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("Academic Overview");

  useEffect(() => {
    fetch("/api/report-card/mirror-report", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setData(j))
      .catch(() => null)
      .finally(() => setLoading(false));
  }, []);

  const kpis = data?.kpis || {
    totalStudents: 0,
    passRate: 0,
    avgMarks: 0,
    topper: null,
    hasPublished: false,
  };
  const dist = data?.distribution || { pass: 0, compartment: 0, fail: 0 };
  const strokeDash = `${(kpis.passRate / 100) * 283} 283`;

  return (
    <div className="space-y-5 pb-10">
      {/* Hero Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0B5ED7] via-[#1D4ED8] to-[#0B1E47] p-5 text-white shadow-lg">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
            <BarChart3 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold sm:text-2xl">Mirror Report – Analytics</h1>
            <p className="text-xs font-medium text-sky-100">
              Real-Time Insights &bull; Complete Academic Analysis &bull; Data-Driven Decisions
            </p>
          </div>
        </div>
      </div>

      {/* 5 KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-blue-100 bg-white p-4 shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-blue-600"><Users className="h-3.5 w-3.5" /> Total Students</div>
          <div className="mt-1.5 text-2xl font-black">{loading ? "—" : kpis.totalStudents}</div>
        </div>
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4 shadow-sm dark:border-emerald-500/20 dark:bg-emerald-500/10">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700"><Trophy className="h-3.5 w-3.5" /> Overall Pass %</div>
          <div className="mt-1.5 text-2xl font-black text-emerald-800 dark:text-emerald-200">{loading ? "—" : `${kpis.passRate}%`}</div>
        </div>
        <div className="rounded-2xl border border-amber-100 bg-amber-50/60 p-4 shadow-sm dark:border-amber-500/20 dark:bg-amber-500/10">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-700"><Award className="h-3.5 w-3.5" /> Top Performer</div>
          <div className="mt-1.5 truncate text-sm font-black text-slate-900 dark:text-white">{kpis.topper ? kpis.topper.studentName : "—"}</div>
          <p className="text-[10px] font-bold text-amber-700">{kpis.topper ? `${kpis.topper.percentage}%` : "No marks yet"}</p>
        </div>
        <div className="rounded-2xl border border-violet-100 bg-violet-50/60 p-4 shadow-sm dark:border-violet-500/20 dark:bg-violet-500/10">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-violet-700"><TrendingUp className="h-3.5 w-3.5" /> Average Marks</div>
          <div className="mt-1.5 text-2xl font-black text-violet-800 dark:text-violet-200">{loading ? "—" : `${kpis.avgMarks}%`}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Result Published</div>
          <div className="mt-1.5 text-lg font-black">{kpis.hasPublished ? "Yes" : "Draft"}</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setActiveTab(t)}
            className={`no-btn-anim whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition ${activeTab === t ? "bg-blue-600 text-white shadow" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5"}`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="flex flex-col items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#243456] dark:bg-[#111B30] lg:col-span-4">
          <h3 className="w-full text-sm font-extrabold">Performance Overview</h3>
          <div className="relative my-3 h-36 w-36">
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
              <circle cx="50" cy="50" r="45" fill="none" stroke="#E2E8F0" strokeWidth="10" />
              <circle cx="50" cy="50" r="45" fill="none" stroke="#10B981" strokeWidth="10" strokeLinecap="round" strokeDasharray={strokeDash} />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-black">{kpis.passRate}%</span>
              <span className="text-[10px] font-bold text-slate-400">Pass Rate</span>
            </div>
          </div>
          <div className="grid w-full grid-cols-3 gap-2 text-center text-[10px] font-bold">
            <div className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700">Pass: {dist.pass}</div>
            <div className="rounded-lg bg-amber-50 p-1.5 text-amber-700">Comp: {dist.compartment}</div>
            <div className="rounded-lg bg-rose-50 p-1.5 text-rose-700">Fail: {dist.fail}</div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#243456] dark:bg-[#111B30] lg:col-span-8">
          <h3 className="mb-3 text-sm font-extrabold">Class-Wise Performance</h3>
          {(!data?.classPerformance || data.classPerformance.length === 0) ? (
            <div className="flex h-40 items-center justify-center text-xs text-slate-400">No class performance data recorded yet.</div>
          ) : (
            <div className="flex h-44 items-end gap-4 overflow-x-auto pb-2 pt-6">
              {data.classPerformance.map((c) => (
                <div key={c.classId} className="flex min-w-[54px] flex-1 flex-col items-center gap-1">
                  <span className="text-[10px] font-extrabold text-blue-700">{c.passPercent}%</span>
                  <div style={{ height: `${Math.max(8, c.passPercent)}%` }} className="w-8 rounded-t-lg bg-gradient-to-t from-blue-700 to-sky-400 transition-all" />
                  <span className="truncate text-[10px] font-bold text-slate-500">{c.className}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Top Performers + Subject Average + Quick Actions */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#243456] dark:bg-[#111B30] lg:col-span-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold"><Trophy className="h-4 w-4 text-amber-500" /> Top Performers</h3>
          <div className="space-y-2.5">
            {(!data?.toppers || data.toppers.length === 0) ? (
              <p className="py-6 text-center text-xs text-slate-400">Toppers will appear automatically once marks are saved.</p>
            ) : (
              data.toppers.slice(0, 5).map((t) => (
                <div key={t.studentId} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 dark:bg-[#0D1628]">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-100 text-[10px] font-black text-amber-700">{t.rank}</span>
                    <div>
                      <p className="text-xs font-bold">{t.studentName}</p>
                      <p className="text-[10px] text-slate-500">{t.className}</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-700">{t.percentage.toFixed(1)}%</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#243456] dark:bg-[#111B30] lg:col-span-5">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold"><BookOpen className="h-4 w-4 text-blue-600" /> Subject-Wise Average</h3>
          <div className="space-y-3">
            {(!data?.subjectPerformance || data.subjectPerformance.length === 0) ? (
              <p className="py-6 text-center text-xs text-slate-400">Enter subject marks to populate subject analytics.</p>
            ) : (
              data.subjectPerformance.map((s) => (
                <div key={s.subjectId} className="space-y-1">
                  <div className="flex justify-between text-xs font-bold">
                    <span>{s.subjectName}</span>
                    <span className="text-blue-600">{s.avgPercent}% avg &bull; {s.passPercent}% pass</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div style={{ width: `${Math.min(100, s.avgPercent)}%` }} className="h-full rounded-full bg-gradient-to-r from-blue-600 to-emerald-500" />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#243456] dark:bg-[#111B30] lg:col-span-3">
          <h3 className="mb-3 text-sm font-extrabold">Quick Actions</h3>
          <div className="grid grid-cols-2 gap-2.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => {
                const header = "Rank,Student,Class,Percentage,Grade";
                const rows = (data?.toppers || []).map(
                  (t) => `${t.rank},"${t.studentName}","${t.className}",${t.percentage},${t.grade}`
                );
                const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv" });
                const a = document.createElement("a");
                a.href = URL.createObjectURL(blob);
                a.download = "mirror-report-analytics.csv";
                a.click();
              }}
              className="flex flex-col items-center gap-1 rounded-xl bg-emerald-50 p-3 text-emerald-700"
            >
              <Download className="h-4 w-4" /> Export CSV
            </button>
            <button type="button" onClick={() => window.print()} className="flex flex-col items-center gap-1 rounded-xl bg-amber-50 p-3 text-amber-700"><Printer className="h-4 w-4" /> Print PDF</button>
            <Link href="/examination/ai-insights" className="flex flex-col items-center gap-1 rounded-xl bg-purple-50 p-3 text-purple-700"><TrendingUp className="h-4 w-4" /> AI Insights</Link>
            <Link href="/communication/notices" className="flex flex-col items-center gap-1 rounded-xl bg-blue-50 p-3 text-blue-700"><Send className="h-4 w-4" /> Notify PTM</Link>
          </div>
        </div>
      </div>
    </div>
  );
};
