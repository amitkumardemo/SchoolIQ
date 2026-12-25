"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Brain,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  IdCard,
  IndianRupee,
  Layers,
  LayoutDashboard,
  Palette,
  PenTool,
  Plus,
  QrCode,
  Rocket,
  Settings,
  ShieldCheck,
  TrendingUp,
  Users,
} from "lucide-react";

interface DashboardPayload {
  kpis: {
    totalExams: number;
    admitCardsCount: number;
    marksProgressPct: number;
    pendingApprovals: number;
    publishedReportCards: number;
  };
  classPerformance: Array<{
    classId: string;
    className: string;
    studentCount: number;
    avgPercent: number;
    passPercent: number;
  }>;
  pendingApprovalsList: Array<{
    id: string;
    studentName: string;
    admissionNo: string;
    className: string;
    termKey: string;
    percentage: number;
    status: string;
  }>;
}

const ECOSYSTEM_MODULES = [
  { num: 1, title: "Dashboard", href: "/examination/dashboard", icon: LayoutDashboard, color: "text-blue-600 bg-blue-50" },
  { num: 2, title: "Exam Config", href: "/examination/configuration", icon: Settings, color: "text-indigo-600 bg-indigo-50" },
  { num: 3, title: "Create Exam", href: "/examination/create-exam", icon: Plus, color: "text-emerald-600 bg-emerald-50" },
  { num: 4, title: "Timetable", href: "/examination/timetable", icon: Calendar, color: "text-sky-600 bg-sky-50" },
  { num: 5, title: "Admit Card", href: "/examination/admit-cards", icon: IdCard, color: "text-cyan-600 bg-cyan-50" },
  { num: 6, title: "Fee Clearance", href: "/examination/fee-clearance", icon: IndianRupee, color: "text-amber-600 bg-amber-50" },
  { num: 7, title: "Marks Entry", href: "/examination/evaluation", icon: PenTool, color: "text-orange-600 bg-orange-50" },
  { num: 8, title: "Verification", href: "/examination/evaluation", icon: ShieldCheck, color: "text-teal-600 bg-teal-50" },
  { num: 9, title: "Fill Report Card", href: "/examination/results", icon: FileText, color: "text-violet-600 bg-violet-50" },
  { num: 10, title: "Approval", href: "/examination/results", icon: CheckCircle2, color: "text-green-600 bg-green-50" },
  { num: 11, title: "Live Report Card", href: "/examination/results", icon: FileCheck2, color: "text-blue-700 bg-blue-50" },
  { num: 12, title: "Mirror Report", href: "/examination/mirror-report", icon: BarChart3, color: "text-purple-600 bg-purple-50" },
  { num: 13, title: "AI Insights", href: "/examination/ai-insights", icon: Brain, color: "text-fuchsia-600 bg-fuchsia-50" },
  { num: 14, title: "Parent Portal", href: "/portal/performance", icon: Users, color: "text-sky-700 bg-sky-50" },
  { num: 15, title: "QR Verify", href: "/examination/results", icon: QrCode, color: "text-slate-700 bg-slate-100" },
  { num: 16, title: "Templates", href: "/examination/admit-cards", icon: Palette, color: "text-pink-600 bg-pink-50" },
  { num: 17, title: "Notifications", href: "/communication/notices", icon: Bell, color: "text-amber-700 bg-amber-50" },
  { num: 18, title: "Promotion", href: "/students/promote", icon: Rocket, color: "text-emerald-700 bg-emerald-50" },
  { num: 19, title: "Q-Paper & OMR", href: "/examination/paper-designer", icon: BookOpen, color: "text-rose-600 bg-rose-50" },
];

export const ExaminationDashboardView: React.FC = () => {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/report-card/dashboard", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => setData(json))
      .catch(() => null)
      .finally(() => setLoading(false));
  }, []);

  const kpis = data?.kpis || {
    totalExams: 0,
    admitCardsCount: 0,
    marksProgressPct: 0,
    pendingApprovals: 0,
    publishedReportCards: 0,
  };

  const pct = kpis.marksProgressPct;
  const strokeDash = `${(pct / 100) * 283} 283`;

  return (
    <div className="space-y-5 pb-10">
      {/* Header Banner */}
      <div className="flex flex-col gap-3 rounded-2xl bg-gradient-to-r from-[#0B1E47] via-[#103D8C] to-[#1D4ED8] p-5 text-white shadow-lg sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
            <GraduationCap className="h-6 w-6 text-sky-200" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
              Examination Dashboard
            </h1>
            <p className="text-xs font-medium text-sky-100">
              Smart Examination &amp; Academic Intelligence Command Center
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/examination/mirror-report"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#0B1E47] shadow hover:bg-sky-50"
          >
            View Detailed Report &rarr;
          </Link>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* LEFT 8 COLS */}
        <div className="space-y-5 xl:col-span-8">
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-white p-4 shadow-sm dark:border-blue-500/20 dark:from-blue-500/15 dark:to-[#111B30]">
              <div className="flex items-center gap-2 text-xs font-bold text-blue-700 dark:text-blue-300">
                <Calendar className="h-4 w-4" /> Total Exams
              </div>
              <div className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
                {loading ? "—" : kpis.totalExams}
              </div>
              <p className="mt-0.5 text-[10px] font-semibold text-blue-600/80">
                Configured cycles
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50 to-white p-4 shadow-sm dark:border-emerald-500/20 dark:from-emerald-500/15 dark:to-[#111B30]">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                <IdCard className="h-4 w-4" /> Admit Cards
              </div>
              <div className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
                {loading ? "—" : kpis.admitCardsCount}
              </div>
              <p className="mt-0.5 text-[10px] font-semibold text-emerald-600/80">
                Active students eligible
              </p>
            </div>

            <div className="rounded-2xl border border-violet-100 bg-gradient-to-br from-violet-50 to-white p-4 shadow-sm dark:border-violet-500/20 dark:from-violet-500/15 dark:to-[#111B30]">
              <div className="flex items-center gap-2 text-xs font-bold text-violet-700 dark:text-violet-300">
                <TrendingUp className="h-4 w-4" /> Marks Progress
              </div>
              <div className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
                {loading ? "—" : `${kpis.marksProgressPct}%`}
              </div>
              <p className="mt-0.5 text-[10px] font-semibold text-violet-600/80">
                Verified / Submitted
              </p>
            </div>

            <div className="rounded-2xl border border-amber-100 bg-gradient-to-br from-amber-50 to-white p-4 shadow-sm dark:border-amber-500/20 dark:from-amber-500/15 dark:to-[#111B30]">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-300">
                <Clock className="h-4 w-4" /> Pending Approvals
              </div>
              <div className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
                {loading ? "—" : kpis.pendingApprovals}
              </div>
              <p className="mt-0.5 text-[10px] font-semibold text-amber-600/80">
                Awaiting Principal
              </p>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
            {/* Completion Donut */}
            <div className="flex flex-col items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-[#243456] dark:bg-[#111B30] md:col-span-5">
              <div className="flex w-full items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Exam Completion
                </h3>
                <Link
                  href="/examination/results"
                  className="text-[11px] font-bold text-blue-600 hover:underline"
                >
                  Details &rarr;
                </Link>
              </div>
              <div className="relative my-3 h-36 w-36">
                <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
                  <circle cx="50" cy="50" r="45" fill="none" stroke="#E2E8F0" strokeWidth="10" />
                  <circle
                    cx="50"
                    cy="50"
                    r="45"
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={strokeDash}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-black text-slate-900 dark:text-white">
                    {pct}%
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">Completed</span>
                </div>
              </div>
              <div className="flex w-full justify-center gap-4 text-[11px] font-bold">
                <span className="flex items-center gap-1.5 text-emerald-600">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" /> Done {pct}%
                </span>
                <span className="flex items-center gap-1.5 text-amber-600">
                  <span className="h-2 w-2 rounded-full bg-amber-500" /> Pending {100 - pct}%
                </span>
              </div>
            </div>

            {/* Class Performance Bar Chart */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-[#243456] dark:bg-[#111B30] md:col-span-7">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Class Performance
                </h3>
                <span className="text-[10px] font-bold text-slate-400">Avg % vs Pass %</span>
              </div>
              {(!data?.classPerformance || data.classPerformance.length === 0) ? (
                <div className="flex h-40 items-center justify-center text-xs text-slate-400">
                  Enter marks to populate live class performance bars.
                </div>
              ) : (
                <div className="flex h-44 items-end gap-3 overflow-x-auto pb-2 pt-4">
                  {data.classPerformance.map((c) => (
                    <div key={c.classId} className="flex min-w-[44px] flex-1 flex-col items-center gap-1">
                      <div className="flex h-32 w-full items-end justify-center gap-1">
                        <div
                          title={`Avg: ${c.avgPercent}%`}
                          style={{ height: `${Math.max(4, c.avgPercent)}%` }}
                          className="w-3 rounded-t-md bg-blue-600 transition-all"
                        />
                        <div
                          title={`Pass: ${c.passPercent}%`}
                          style={{ height: `${Math.max(4, c.passPercent)}%` }}
                          className="w-3 rounded-t-md bg-emerald-500 transition-all"
                        />
                      </div>
                      <span className="truncate text-[10px] font-bold text-slate-500">
                        {c.className.replace("Class ", "C")}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Pending Report Card Approvals Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-[#243456]">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Pending Report Card Approvals
              </h3>
              <Link href="/examination/results" className="text-xs font-bold text-blue-600 hover:underline">
                View All &rarr;
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-400 dark:bg-[#0D1628]">
                  <tr>
                    <th className="px-5 py-2.5">Student</th>
                    <th className="px-4 py-2.5">Class</th>
                    <th className="px-4 py-2.5">Term</th>
                    <th className="px-4 py-2.5 text-center">Percentage</th>
                    <th className="px-4 py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#243456]">
                  {(!data?.pendingApprovalsList || data.pendingApprovalsList.length === 0) ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-8 text-center text-xs text-slate-400">
                        No pending approvals right now.
                      </td>
                    </tr>
                  ) : (
                    data.pendingApprovalsList.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-white/5">
                        <td className="px-5 py-2.5 font-bold text-slate-800 dark:text-slate-100">
                          {row.studentName}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-slate-600 dark:text-slate-300">
                          {row.className}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-slate-500">
                          {row.termKey}
                        </td>
                        <td className="px-4 py-2.5 text-center font-extrabold text-blue-600">
                          {row.percentage.toFixed(1)}%
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-700">
                            {row.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* RIGHT 4 COLS: 19 MODULES ECOSYSTEM */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-[#243456] dark:bg-[#111B30] xl:col-span-4">
          <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-[#243456]">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              All 19 Modules – One Ecosystem
            </h3>
            <Layers className="h-4 w-4 text-blue-600" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            {ECOSYSTEM_MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <Link
                  key={mod.num}
                  href={mod.href}
                  className="group flex flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-center transition hover:border-blue-300 hover:bg-blue-50/60 dark:border-[#243456] dark:bg-[#0D1628] dark:hover:border-blue-500/40"
                >
                  <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${mod.color}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="text-[10px] font-bold leading-tight text-slate-700 group-hover:text-blue-700 dark:text-slate-200">
                    {mod.num}. {mod.title}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {/* Three Foundation Engines Strip */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-[#243456] dark:bg-[#111B30] md:grid-cols-4">
        <div className="flex items-center gap-2.5">
          <Award className="h-6 w-6 text-amber-500" />
          <div>
            <p className="text-xs font-extrabold text-slate-900 dark:text-white">
              Three Foundation Engines
            </p>
            <p className="text-[10px] font-semibold text-slate-500">Live Backend Active</p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-blue-50/70 px-3 py-2 dark:bg-blue-500/10">
          <Settings className="h-4 w-4 text-blue-600" />
          <div className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
            1. Exam Configuration Engine
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50/70 px-3 py-2 dark:bg-emerald-500/10">
          <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
          <div className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
            2. Marks &amp; Calculation Engine
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-indigo-50/70 px-3 py-2 dark:bg-indigo-500/10">
          <ClipboardCheck className="h-4 w-4 text-indigo-600" />
          <div className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
            3. Approval &amp; Version Engine
          </div>
        </div>
      </div>

      {!loading && kpis.totalExams === 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-semibold text-blue-800 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          Start by activating an assessment pattern inside{" "}
          <Link href="/examination/configuration" className="underline font-bold">
            Exam Configuration
          </Link>{" "}
          or creating your first cycle in{" "}
          <Link href="/examination/create-exam" className="underline font-bold">
            Create Examination
          </Link>
          .
        </div>
      )}
    </div>
  );
};
