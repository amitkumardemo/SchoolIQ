"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  GraduationCap,
  CalendarCheck2,
  Clock,
  AlertTriangle,
  FileText,
  Calendar,
  ChevronRight,
  ArrowUpRight,
  UserCheck,
  UserX,
  Plus,
  ScanLine,
  RefreshCw,
} from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { AttendanceNav } from "@/components/attendance/AttendanceNav";

interface DashboardKPIs {
  totalStudents: number;
  studentsPresentToday: number;
  studentsAbsentToday: number;
  studentsOnLeaveToday: number;
  studentsLateToday: number;
  markedStudentsToday: number;
  studentAttendanceRate: number;
  totalStaff: number;
  staffPresentToday: number;
  staffAbsentToday: number;
  staffOnLeaveToday: number;
  staffAttendanceRate: number;
  pendingLeaveApprovals: number;
  pendingCorrectionRequests: number;
  activeLowAttendanceAlerts: number;
  activeAlerts: number;
  unsubmittedClassSections: number;
  totalSections: number;
}

interface DistributionSlice {
  name: string;
  value: number;
  color: string;
}

interface DailyTrendPoint {
  date: string;
  studentRate: number;
  staffRate: number;
}

interface ClasswisePoint {
  class: string;
  rate: number;
}

interface AlertRow {
  id: string;
  targetName: string;
  targetMeta: string;
  severity: string;
  description: string;
}

interface PendingLeaveRow {
  id: string;
  studentName: string;
  className: string;
  sectionName: string;
  leaveType: string;
  totalDays: number;
  startDate: string;
  reason: string;
}

export const AttendanceDashboardView: React.FC = () => {
  const [date, setDate] = useState(() => new Date().toLocaleDateString("en-CA"));
  const [loading, setLoading] = useState(true);
  const [kpis, setKpis] = useState<DashboardKPIs>({
    totalStudents: 0,
    studentsPresentToday: 0,
    studentsAbsentToday: 0,
    studentsOnLeaveToday: 0,
    studentsLateToday: 0,
    markedStudentsToday: 0,
    studentAttendanceRate: 0,
    totalStaff: 0,
    staffPresentToday: 0,
    staffAbsentToday: 0,
    staffOnLeaveToday: 0,
    staffAttendanceRate: 0,
    pendingLeaveApprovals: 0,
    pendingCorrectionRequests: 0,
    activeLowAttendanceAlerts: 0,
    activeAlerts: 0,
    unsubmittedClassSections: 0,
    totalSections: 0,
  });
  const [distribution, setDistribution] = useState<DistributionSlice[]>([]);
  const [dailyTrend, setDailyTrend] = useState<DailyTrendPoint[]>([]);
  const [classwise, setClasswise] = useState<ClasswisePoint[]>([]);
  const [recentAlerts, setRecentAlerts] = useState<AlertRow[]>([]);
  const [pendingLeaves, setPendingLeaves] = useState<PendingLeaveRow[]>([]);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/attendance/dashboard?date=${encodeURIComponent(date)}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (json?.success) {
        if (json.kpis) setKpis(json.kpis);
        setDistribution(json.distribution || []);
        setDailyTrend(json.dailyTrend || []);
        setClasswise(json.classwise || []);
        setRecentAlerts(json.alerts || []);
        setPendingLeaves(json.pendingLeaves || []);
      }
    } catch {
      // keep zeroed state if network fails
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadDashboard();
    }, 0);
    return () => clearTimeout(t);
  }, [loadDashboard]);

  return (
    <div className="space-y-6">
      {/* Top Command Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Attendance
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-xl border border-slate-200/90 bg-white shadow-2xs hover:border-blue-300 transition-colors">
            <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer"
            />
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={loadDashboard}
            className="h-8 rounded-xl px-2.5 text-xs"
            leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />}
          >
            Refresh
          </Button>
          <Button
            href="/attendance/kiosk"
            variant="outline"
            size="sm"
            className="h-8 rounded-xl px-2.5 text-xs bg-teal-50/80 text-teal-800 border-teal-200 hover:bg-teal-100"
          >
            <ScanLine className="h-3.5 w-3.5 mr-1.5 text-teal-600" /> Gate Kiosk
          </Button>
          <Button
            href="/attendance/register"
            variant="outline"
            size="sm"
            className="h-8 rounded-xl px-2.5 text-xs"
          >
            <Calendar className="h-3.5 w-3.5 mr-1.5 text-slate-500" /> View Register
          </Button>
          <Button
            href="/attendance/students"
            variant="primary"
            size="sm"
            className="h-8 rounded-xl px-3 text-xs whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5 mr-1" /> Take Attendance
          </Button>
        </div>
      </div>

      <AttendanceNav />

      {/* 8 Primary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card className="border-slate-200/90 shadow-2xs hover:border-blue-200/80 transition-colors">
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
                Total Enrolled Students
              </p>
              <p className="text-2xl font-black text-slate-900 mt-1">
                {kpis.totalStudents.toLocaleString()}
              </p>
              <div className="flex items-center gap-1 mt-1 text-[11px] text-slate-500">
                <span>{kpis.totalSections} Sections Active</span>
              </div>
            </div>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Users className="h-4 w-4" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/90 shadow-2xs bg-emerald-50/15 hover:border-emerald-200/80 transition-colors">
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Students Present
              </p>
              <p className="text-2xl font-black text-emerald-600 mt-1">
                {kpis.studentsPresentToday.toLocaleString()}
              </p>
              <div className="flex items-center gap-1 mt-1 text-[11px] font-bold text-emerald-700">
                <ArrowUpRight className="h-3 w-3 shrink-0" />
                <span>{kpis.studentAttendanceRate}% Rate ({kpis.markedStudentsToday} marked)</span>
              </div>
            </div>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <UserCheck className="h-4 w-4" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/90 shadow-2xs hover:border-rose-200/80 transition-colors">
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
                Students Absent
              </p>
              <p className="text-2xl font-black text-rose-600 mt-1">{kpis.studentsAbsentToday}</p>
              <div className="flex items-center gap-1 mt-1 text-[11px] text-slate-500">
                <span>Late today: {kpis.studentsLateToday}</span>
              </div>
            </div>
            <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <UserX className="h-4 w-4" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/90 shadow-2xs hover:border-blue-200/80 transition-colors">
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
                Approved Leaves
              </p>
              <p className="text-2xl font-black text-blue-600 mt-1">
                {kpis.studentsOnLeaveToday}
              </p>
              <div className="flex items-center gap-1 mt-1 text-[11px] text-slate-500">
                <span>Unsubmitted sections: {kpis.unsubmittedClassSections}</span>
              </div>
            </div>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <FileText className="h-4 w-4" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/90 shadow-2xs hover:border-teal-200/80 transition-colors">
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
                Staff Present Today
              </p>
              <p className="text-2xl font-black text-slate-900 mt-1">
                {kpis.staffPresentToday} / {kpis.totalStaff}
              </p>
              <div className="flex items-center gap-1 mt-1 text-[11px] font-bold text-emerald-700">
                <ArrowUpRight className="h-3 w-3 shrink-0" />
                <span>{kpis.staffAttendanceRate}% Faculty</span>
              </div>
            </div>
            <div className="w-8 h-8 rounded-lg bg-teal-50 text-[#00BFA6] flex items-center justify-center shrink-0">
              <GraduationCap className="h-4 w-4" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/90 shadow-2xs hover:border-amber-200/80 transition-colors">
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
                Staff Absent
              </p>
              <p className="text-2xl font-black text-rose-600 mt-1">{kpis.staffAbsentToday}</p>
              <div className="flex items-center gap-1 mt-1 text-[11px] text-slate-500">
                <span>On Leave: {kpis.staffOnLeaveToday}</span>
              </div>
            </div>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Clock className="h-4 w-4" />
            </div>
          </CardContent>
        </Card>

        <Link href="/attendance/student-leaves" className="block">
          <Card className="h-full border-slate-200/90 shadow-2xs hover:border-amber-300 transition-colors">
            <CardContent className="p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
                  Pending Leave Approvals
                </p>
                <p className="text-2xl font-black text-amber-600 mt-1">
                  {kpis.pendingLeaveApprovals}
                </p>
                <div className="flex items-center gap-1 mt-1 text-[11px] text-amber-700 font-semibold">
                  <span>Corrections pending: {kpis.pendingCorrectionRequests}</span>
                </div>
              </div>
              <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <CalendarCheck2 className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/attendance/alerts" className="block">
          <Card className="h-full border-slate-200/90 shadow-2xs hover:border-rose-300 transition-colors">
            <CardContent className="p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
                  Attendance At-Risk (&lt;75%)
                </p>
                <p className="text-2xl font-black text-rose-600 mt-1">
                  {kpis.activeLowAttendanceAlerts}
                </p>
                <div className="flex items-center gap-1 mt-1 text-[11px] text-rose-700 font-semibold">
                  <span>Active alerts: {kpis.activeAlerts}</span>
                </div>
              </div>
              <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 border-slate-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-base font-bold text-slate-900">
                7-Day Attendance Trend (Students vs. Faculty)
              </CardTitle>
            </div>
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600" /> Students
              </span>
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <span className="w-2.5 h-2.5 rounded-full bg-[#00BFA6]" /> Staff
              </span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={dailyTrend}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "var(--chart-tick)" }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "var(--chart-tick)" }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="studentRate"
                    stroke="#2563EB"
                    strokeWidth={2.5}
                    fill="#dbeafe"
                    name="Student Rate (%)"
                  />
                  <Area
                    type="monotone"
                    dataKey="staffRate"
                    stroke="#00BFA6"
                    strokeWidth={2.5}
                    fill="#ccfbf1"
                    name="Staff Rate (%)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="text-base font-bold text-slate-900">
              Status Breakdown ({date})
            </CardTitle>
            <p className="text-xs text-slate-500 mt-0.5">
              {kpis.totalStudents} Enrolled Students
            </p>
          </CardHeader>
          <CardContent>
            <div className="relative h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={distribution.filter((d) => d.value > 0)}
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {distribution
                      .filter((d) => d.value > 0)
                      .map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-black text-slate-900 leading-none">
                  {kpis.studentAttendanceRate}%
                </span>
                <span className="text-[10px] font-semibold text-slate-400 mt-1">
                  {kpis.markedStudentsToday}/{kpis.totalStudents} marked
                </span>
              </div>
            </div>
            <div className="space-y-2 pt-2 border-t border-slate-100">
              {distribution.map((item) => (
                <div key={item.name} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                    <span className="font-medium text-slate-700">{item.name}</span>
                  </div>
                  <span className="font-bold text-slate-900">
                    {item.value} (
                    {kpis.totalStudents > 0 ? Math.round((item.value / kpis.totalStudents) * 100) : 0}%)
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Class-wise Bar Chart */}
      <Card className="border-slate-200">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <div>
            <CardTitle className="text-base font-bold text-slate-900">
              Class-wise Attendance Rates ({date})
            </CardTitle>
            <p className="text-xs text-slate-500 mt-0.5">
              Target benchmark: &gt;95% | Statutory Minimum: 75%
            </p>
          </div>
          <Button href="/attendance/reports" variant="ghost" size="sm" className="text-xs text-blue-600">
            View Analytics <ChevronRight className="h-3.5 w-3.5 ml-1" />
          </Button>
        </CardHeader>
        <CardContent>
          {classwise.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No attendance marked for {date} yet. Click &ldquo;Take Student Attendance&rdquo; to mark roll call.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={classwise} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                  <XAxis dataKey="class" tick={{ fontSize: 11, fill: "var(--chart-tick)" }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "var(--chart-tick)" }} />
                  <Tooltip />
                  <Bar dataKey="rate" fill="#2563EB" radius={[4, 4, 0, 0]} name="Attendance %" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Bottom Widgets Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="border-slate-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 text-rose-600" /> Early Warning Alerts
            </CardTitle>
            <Link href="/attendance/alerts" className="text-xs font-bold text-blue-600 hover:underline">
              View All ({kpis.activeAlerts})
            </Link>
          </CardHeader>
          <CardContent className="space-y-3 pt-2">
            {recentAlerts.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No active compliance alerts.</p>
            ) : (
              recentAlerts.map((alt) => (
                <div key={alt.id} className="p-3 rounded-lg border border-slate-100 bg-slate-50/50 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">{alt.targetName}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-rose-100 text-rose-800">
                      {alt.severity}
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-slate-500">{alt.targetMeta}</p>
                  <p className="text-xs text-slate-600 leading-snug">{alt.description}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-amber-600" /> Pending Leave Approvals
            </CardTitle>
            <Link href="/attendance/student-leaves" className="text-xs font-bold text-blue-600 hover:underline">
              Review ({kpis.pendingLeaveApprovals})
            </Link>
          </CardHeader>
          <CardContent className="space-y-3 pt-2">
            {pendingLeaves.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No pending leave applications.</p>
            ) : (
              pendingLeaves.map((l) => (
                <div key={l.id} className="p-3 rounded-lg border border-slate-100 bg-white space-y-1.5 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">{l.studentName}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                      {l.totalDays} Days
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {l.className}-{l.sectionName} • {l.leaveType}
                  </p>
                  <p className="text-xs text-slate-600 line-clamp-1 italic">&ldquo;{l.reason}&rdquo;</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="text-sm font-bold text-slate-900">
              Quick Administrative Actions
            </CardTitle>
            <p className="text-xs text-slate-500">Attendance management operational shortcuts.</p>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <Link
              href="/attendance/students"
              className="flex items-center justify-between p-3 rounded-lg border border-slate-100 hover:border-blue-300 hover:bg-blue-50/30 transition-all"
            >
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-md bg-blue-100 text-blue-700">
                  <Users className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Take Class Roll Call</h4>
                  <p className="text-[11px] text-slate-500">Daily student roster marking</p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </Link>

            <Link
              href="/attendance/periods"
              className="flex items-center justify-between p-3 rounded-lg border border-slate-100 hover:border-blue-300 hover:bg-blue-50/30 transition-all"
            >
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-md bg-teal-100 text-[#00BFA6]">
                  <GraduationCap className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Period &amp; Timetable</h4>
                  <p className="text-[11px] text-slate-500">Subject-wise attendance marking</p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </Link>

            <Link
              href="/attendance/corrections"
              className="flex items-center justify-between p-3 rounded-lg border border-slate-100 hover:border-blue-300 hover:bg-blue-50/30 transition-all"
            >
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-md bg-purple-100 text-purple-700">
                  <CalendarCheck2 className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Approve Corrections</h4>
                  <p className="text-[11px] text-slate-500">
                    {kpis.pendingCorrectionRequests} pending adjustments
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </Link>

            <Link
              href="/attendance/reports"
              className="flex items-center justify-between p-3 rounded-lg border border-slate-100 hover:border-blue-300 hover:bg-blue-50/30 transition-all"
            >
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-md bg-slate-100 text-slate-700">
                  <FileText className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Analytics &amp; Reports</h4>
                  <p className="text-[11px] text-slate-500">Trends, submission tracker &amp; CSV</p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
