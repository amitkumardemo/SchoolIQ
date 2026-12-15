"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Download,
  Lock,
  Printer,
  RefreshCw,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { AttendanceNav } from "@/components/attendance/AttendanceNav";
import { useToast } from "@/components/ui/Toast";

type ReportType =
  | "analytics"
  | "submissions"
  | "predictive-risk"
  | "daily-summary"
  | "chronic-absenteeism";

interface TrendPoint {
  date: string;
  rate: number;
  present: number;
  absent: number;
  late: number;
}

interface ClassComparisonItem {
  sectionId: string;
  label: string;
  enrolledStudents: number;
  totalMarks: number;
  absentMarks: number;
  lateMarks: number;
  attendanceRate: number;
  todaySessionStatus: string;
  todaySubmittedBy: string | null;
  todayFinalizedBy: string | null;
}

interface PredictiveRiskItem {
  studentId: string;
  admissionNo: string;
  rollNo: string;
  fullName: string;
  className: string;
  sectionName: string;
  overallPct: number;
  recent7Pct: number;
  projectedPct: number;
  trendDelta: number;
  absentStreak: number;
  riskLevel: "CRITICAL" | "AT_RISK" | "WATCHLIST";
}

interface SubmissionSummary {
  date: string;
  totalSections: number;
  draft: number;
  submitted: number;
  finalized: number;
  reopened: number;
  periodSessionsToday: number;
  periodSessionsSubmittedOrFinalized: number;
}

export const AttendanceReportsView: React.FC = () => {
  const { toast } = useToast();
  const [selectedReport, setSelectedReport] = useState<ReportType>("analytics");
  const [days, setDays] = useState(30);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);

  const [trend, setTrend] = useState<TrendPoint[]>([]);
  const [classComparison, setClassComparison] = useState<ClassComparisonItem[]>([]);
  const [predictiveAlerts, setPredictiveAlerts] = useState<PredictiveRiskItem[]>([]);
  const [submissionSummary, setSubmissionSummary] = useState<SubmissionSummary | null>(null);
  const [minPct, setMinPct] = useState(75);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/attendance/analytics/advanced?days=${days}&date=${encodeURIComponent(date)}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (json?.success) {
        setTrend(json.trend || []);
        setClassComparison(json.classComparison || []);
        setPredictiveAlerts(json.predictiveAlerts || []);
        setSubmissionSummary(json.submissionSummary || null);
        setMinPct(json.minimumPercentage || 75);
      }
    } catch {
      toast({ title: "Unable to load live attendance analytics", variant: "danger" });
    } finally {
      setLoading(false);
    }
  }, [days, date, toast]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadAnalytics();
    }, 0);
    return () => clearTimeout(t);
  }, [loadAnalytics]);

  const handleBulkFinalize = async () => {
    try {
      const res = await fetch("/api/attendance/finalization/bulk-finalize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, adminOverride: false }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.message || "Bulk finalize failed");
      toast({
        title: `Finalized ${json.finalizedCount} complete sections (${json.skipped?.length || 0} skipped)`,
        variant: "success",
      });
      await loadAnalytics();
    } catch (err: unknown) {
      toast({ title: err instanceof Error ? err.message : "Error", variant: "danger" });
    }
  };

  const handleExportCsv = () => {
    const typeParam = selectedReport === "chronic-absenteeism" ? "chronic" : "daily";
    window.open(
      `/api/attendance/reports/export?type=${encodeURIComponent(typeParam)}&date=${encodeURIComponent(date)}`,
      "_blank"
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Reports"
        subtitle="Real-time trend analysis, class comparison, predictive low-attendance alerts, and teacher submission tracking."
        breadcrumbs={[
          { label: "Attendance", href: "/attendance" },
          { label: "Analytics & Reports" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Refresh"
              onClick={loadAnalytics}
              leftIcon={<RefreshCw className="w-4 h-4" />}
            />
            <Button
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Export CSV"
              onClick={handleExportCsv}
              leftIcon={<Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
            />
            <Button
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Print"
              onClick={() => window.print()}
              leftIcon={<Printer className="w-4 h-4 text-slate-600 dark:text-slate-300" />}
            />
          </div>
        }
      />

      <AttendanceNav />

      {/* Report Selection Tabs */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
        {[
          { id: "analytics", label: "Trends & Comparison", desc: "Charts & rates" },
          { id: "submissions", label: "Submission Tracker", desc: "Draft / Submitted / Final" },
          { id: "predictive-risk", label: "Predictive Alerts", desc: `<${minPct}% risk students` },
          { id: "daily-summary", label: "Class Summary", desc: "Section comparison table" },
          { id: "chronic-absenteeism", label: "Chronic List", desc: "CSV export ready" },
        ].map((tab) => {
          const isActive = selectedReport === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedReport(tab.id as ReportType)}
              className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                isActive
                  ? "border-blue-600 bg-blue-50/70 shadow-xs ring-1 ring-blue-600"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <div className={`text-xs font-bold ${isActive ? "text-blue-700" : "text-slate-800"}`}>
                {tab.label}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">{tab.desc}</div>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Target Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-8 px-2.5 rounded border border-slate-300 bg-white font-semibold"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Analysis Window</label>
              <select
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                className="h-8 px-2.5 rounded border border-slate-300 bg-white font-semibold"
              >
                <option value={7}>Last 7 Days</option>
                <option value={14}>Last 14 Days</option>
                <option value={30}>Last 30 Days</option>
                <option value={60}>Last 60 Days</option>
              </select>
            </div>
          </div>

          {submissionSummary && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded bg-slate-100 text-slate-700 font-bold">
                Draft: {submissionSummary.draft}
              </span>
              <span className="px-2.5 py-1 rounded bg-blue-50 text-blue-700 font-bold">
                Submitted: {submissionSummary.submitted}
              </span>
              <span className="px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 font-bold">
                Finalized: {submissionSummary.finalized}/{submissionSummary.totalSections}
              </span>
              <Button size="sm" variant="primary" onClick={handleBulkFinalize} leftIcon={<Lock className="w-3.5 h-3.5" />}>
                Finalize Complete Sections
              </Button>
            </div>
          )}
        </div>
      </Card>

      {loading ? (
        <Card className="p-8 text-center text-xs text-slate-500">
          Loading attendance analytics...
        </Card>
      ) : (
        <>
          {selectedReport === "analytics" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-blue-600" />
                  <CardTitle className="text-sm font-bold">Daily Attendance Rate Trend ({days}d)</CardTitle>
                </CardHeader>
                <CardContent className="p-4 h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(v) => String(v).slice(5)} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Area type="monotone" dataKey="rate" stroke="#0284c7" fill="#bae6fd" strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-teal-600" />
                  <CardTitle className="text-sm font-bold">Class-Wise Attendance Comparison (%)</CardTitle>
                </CardHeader>
                <CardContent className="p-4 h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={classComparison}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Bar dataKey="attendanceRate" fill="#0d9488" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>
          )}

          {(selectedReport === "submissions" || selectedReport === "daily-summary") && (
            <Card>
              <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-bold">
                  Section Submission &amp; Attendance Comparison ({date})
                </CardTitle>
                <span className="text-xs px-2.5 py-1 rounded bg-emerald-100 text-emerald-800 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Live DB
                </span>
              </CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="p-3">Class &amp; Section</th>
                      <th className="p-3 text-right">Enrolled</th>
                      <th className="p-3 text-right">Window Marks</th>
                      <th className="p-3 text-right">Absent</th>
                      <th className="p-3 text-right">Rate %</th>
                      <th className="p-3">Today Status</th>
                      <th className="p-3">Submitted / Finalized By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {classComparison.map((row) => (
                      <tr key={row.sectionId}>
                        <td className="p-3 font-bold text-slate-800">{row.label}</td>
                        <td className="p-3 text-right">{row.enrolledStudents}</td>
                        <td className="p-3 text-right">{row.totalMarks}</td>
                        <td className="p-3 text-right text-rose-700 font-semibold">{row.absentMarks}</td>
                        <td className="p-3 text-right font-bold text-blue-700">{row.attendanceRate}%</td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              row.todaySessionStatus === "FINALIZED"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : row.todaySessionStatus === "SUBMITTED"
                                  ? "bg-blue-50 text-blue-700 border-blue-200"
                                  : row.todaySessionStatus === "REOPENED"
                                    ? "bg-amber-50 text-amber-700 border-amber-200"
                                    : "bg-slate-100 text-slate-700 border-slate-200"
                            }`}
                          >
                            {row.todaySessionStatus}
                          </span>
                        </td>
                        <td className="p-3 text-[11px] text-slate-500">
                          {row.todayFinalizedBy || row.todaySubmittedBy || "Pending"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}

          {(selectedReport === "predictive-risk" || selectedReport === "chronic-absenteeism") && (
            <Card>
              <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <CardTitle className="text-sm font-bold">
                  Predictive Low-Attendance &amp; Chronic Absenteeism Roster (&lt;{minPct}%)
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="p-3">Student</th>
                      <th className="p-3">Class</th>
                      <th className="p-3 text-right">Overall %</th>
                      <th className="p-3 text-right">Last 7d %</th>
                      <th className="p-3 text-right">Projected %</th>
                      <th className="p-3 text-right">Streak</th>
                      <th className="p-3">Risk Level</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {predictiveAlerts.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-6 text-center text-slate-400">
                          No students currently flagged below {minPct}% threshold.
                        </td>
                      </tr>
                    ) : (
                      predictiveAlerts.map((a) => (
                        <tr key={a.studentId}>
                          <td className="p-3">
                            <div className="font-bold text-slate-800">{a.fullName}</div>
                            <div className="text-[10px] text-slate-400">
                              {a.admissionNo} · Roll {a.rollNo || "-"}
                            </div>
                          </td>
                          <td className="p-3">{a.className} — {a.sectionName}</td>
                          <td className="p-3 text-right font-bold">{a.overallPct}%</td>
                          <td className="p-3 text-right">{a.recent7Pct}%</td>
                          <td className="p-3 text-right font-semibold text-blue-700">{a.projectedPct}%</td>
                          <td className="p-3 text-right">{a.absentStreak}d</td>
                          <td className="p-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                a.riskLevel === "CRITICAL"
                                  ? "bg-rose-100 text-rose-800"
                                  : a.riskLevel === "AT_RISK"
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {a.riskLevel}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
};
