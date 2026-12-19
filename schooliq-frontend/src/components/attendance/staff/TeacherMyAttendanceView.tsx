"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  UserCheck,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/utils";

interface MyAttendanceResponse {
  success: boolean;
  month: string;
  profile: {
    membershipId: string;
    employeeId: string;
    name: string;
    email: string;
    role: string;
    designation: string;
    department: string;
  };
  today: {
    date: string;
    status: string;
    checkInTime: string;
    checkOutTime: string;
    workHours: string;
  };
  summary: {
    totalDays: number;
    present: number;
    late: number;
    absent: number;
    halfDay: number;
    onLeave: number;
    percentage: number;
  };
  records: Array<{
    id: string;
    date: string;
    status: string;
    checkInTime: string;
    checkOutTime: string;
    workHours: string;
    source: string;
    remarks: string;
  }>;
}

export const TeacherMyAttendanceView: React.FC = () => {
  const [selectedMonth, setSelectedMonth] = useState(() =>
    new Date().toISOString().slice(0, 7)
  );
  const [data, setData] = useState<MyAttendanceResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadMyAttendance = useCallback(async (monthVal: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(
        `/api/attendance/staff/me?month=${encodeURIComponent(monthVal)}`,
        { cache: "no-store" }
      );
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.success) {
        setData(json as MyAttendanceResponse);
      }
    } catch {
      // Backend unreachable
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMyAttendance(selectedMonth);
  }, [selectedMonth, loadMyAttendance]);

  const statusTone = (status: string) => {
    if (status === "Present") return "success";
    if (status === "Late" || status === "Half Day") return "warning";
    if (status === "Absent") return "danger";
    if (status === "On Leave") return "info";
    return "neutral";
  };

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="My Attendance Dashboard"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Attendance", href: "/attendance" },
          { label: "My Attendance" },
        ]}
        badge={
          data?.profile ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-[#2563EB] text-xs font-semibold">
              <UserCheck className="h-3.5 w-3.5" /> {data.profile.employeeId} ·{" "}
              {data.profile.designation}
            </span>
          ) : undefined
        }
        actions={
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-500">Month:</label>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
            />
          </div>
        }
      />

      {/* Today's Live Status Banner */}
      <Card className="border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <div className="bg-linear-to-r from-[#081B4B] via-[#0f2766] to-[#114B4F] px-5 py-4 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#19D3AE]">
              Today&apos;s Attendance ({data?.today.date || new Date().toISOString().slice(0, 10)})
            </div>
            <div className="mt-1 text-lg font-bold flex items-center gap-2.5">
              <span>{data?.profile?.name || "Faculty Member"}</span>
              <span
                className={cn(
                  "px-2.5 py-0.5 rounded-full text-xs font-bold",
                  data?.today.status === "Present"
                    ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/40"
                    : "bg-amber-500/20 text-amber-200 border border-amber-400/40"
                )}
              >
                {data?.today.status || "Not Marked"}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div className="px-3 py-2 rounded-xl bg-white/10 border border-white/15">
              <div className="text-[10px] text-slate-300 uppercase">Check-In</div>
              <div className="font-mono font-bold text-sm">
                {data?.today.checkInTime || "—"}
              </div>
            </div>
            <div className="px-3 py-2 rounded-xl bg-white/10 border border-white/15">
              <div className="text-[10px] text-slate-300 uppercase">Check-Out</div>
              <div className="font-mono font-bold text-sm">
                {data?.today.checkOutTime || "—"}
              </div>
            </div>
            <div className="px-3 py-2 rounded-xl bg-white/10 border border-white/15">
              <div className="text-[10px] text-slate-300 uppercase">Work Hours</div>
              <div className="font-mono font-bold text-sm">
                {data?.today.workHours || "—"}
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Monthly KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-slate-200/80 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Attendance Rate</span>
            <TrendingUp className="h-4 w-4 text-[#2563EB]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#081B4B] dark:text-white">
            {data?.summary.percentage ?? 0}%
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {data?.summary.totalDays ?? 0} recorded days
          </div>
        </Card>

        <Card className="border-emerald-200/70 bg-emerald-50/40 dark:bg-emerald-500/5 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-700">
            <span>Present Days</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-700">
            {data?.summary.present ?? 0}
          </div>
          <div className="text-[11px] text-emerald-600/80 mt-0.5">On-time &amp; verified</div>
        </Card>

        <Card className="border-amber-200/70 bg-amber-50/40 dark:bg-amber-500/5 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-amber-700">
            <span>Late / Half-Day</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-700">
            {(data?.summary.late ?? 0) + (data?.summary.halfDay ?? 0)}
          </div>
          <div className="text-[11px] text-amber-600/80 mt-0.5">
            {data?.summary.late ?? 0} late · {data?.summary.halfDay ?? 0} half-day
          </div>
        </Card>

        <Card className="border-rose-200/70 bg-rose-50/40 dark:bg-rose-500/5 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-rose-700">
            <span>Absent / Leave</span>
            <XCircle className="h-4 w-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-700">
            {(data?.summary.absent ?? 0) + (data?.summary.onLeave ?? 0)}
          </div>
          <div className="text-[11px] text-rose-600/80 mt-0.5">
            {data?.summary.absent ?? 0} absent · {data?.summary.onLeave ?? 0} leave
          </div>
        </Card>
      </div>

      {/* Daily Punch History Table */}
      <Card className="border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-sm font-bold text-[#081B4B] dark:text-white flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#2563EB]" />
              Daily Attendance Log ({selectedMonth})
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/60 border-y border-slate-200/80 dark:border-slate-800 text-slate-500 font-semibold uppercase text-[10px]">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Check-In</th>
                  <th className="py-3 px-4">Check-Out</th>
                  <th className="py-3 px-4">Work Hours</th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      <div className="inline-flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" />
                        Loading your attendance...
                      </div>
                    </td>
                  </tr>
                ) : !data?.records || data.records.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      <div className="inline-flex flex-col items-center gap-1.5">
                        <AlertCircle className="h-5 w-5 text-slate-300" />
                        <span>No attendance records found for {selectedMonth}.</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  data.records.map((rec) => (
                    <tr
                      key={rec.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-3 px-4 font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {rec.date}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge
                          status={statusTone(rec.status)}
                          label={rec.status}
                        />
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                        {rec.checkInTime}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                        {rec.checkOutTime}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-700 dark:text-slate-300">
                        {rec.workHours}
                      </td>
                      <td className="py-3 px-4 text-slate-500">{rec.source}</td>
                      <td className="py-3 px-4 text-slate-500">{rec.remarks || "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
