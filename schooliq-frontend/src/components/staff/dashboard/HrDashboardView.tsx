/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Users,
  GraduationCap,
  Briefcase,
  CheckCircle2,
  XCircle,
  Clock,
  UserPlus,
  AlertTriangle,
  Calendar,
  Cake,
  TrendingUp,
  FileSpreadsheet,
  Award,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  Legend,
} from "recharts";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { StaffNav } from "@/components/staff/StaffNav";
import {
  MOCK_HR_METRICS,
  MOCK_EMPLOYEES,
  MOCK_LEAVE_REQUESTS,
  MOCK_DEPARTMENT_DISTRIBUTION,
  MOCK_STAFF_TYPE_DISTRIBUTION,
  MOCK_MONTHLY_ATTENDANCE_TREND,
  MOCK_STAFF_JOINING_TREND,
  MOCK_UPCOMING_BIRTHDAYS,
} from "@/data/staff/mockData";

export const HrDashboardView: React.FC = () => {
  const metrics = MOCK_HR_METRICS;
  const recentJoinings = MOCK_EMPLOYEES.slice(0, 4);
  const pendingLeaves = MOCK_LEAVE_REQUESTS.filter((l) => l.status === "Pending").slice(0, 4);

  const [approvedList, setApprovedList] = useState<string[]>([]);
  const [rejectedList, setRejectedList] = useState<string[]>([]);

  const handleQuickApprove = (id: string) => {
    setApprovedList((prev) => [...prev, id]);
  };

  const handleQuickReject = (id: string) => {
    setRejectedList((prev) => [...prev, id]);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Staff & Human Resources Command Center"
        subtitle="Unified workforce intelligence, faculty allocations, attendance telemetry, and HR operations for Session 2026-2027"
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-[#00BFA6] text-xs font-bold shadow-2xs">
            <Sparkles className="h-3.5 w-3.5" /> Biometric Sync Active (96.4% Attendance)
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <Button
              href="/staff/new"
              variant="primary"
              size="sm"
              iconOnly
              tooltip="Add New Staff"
              leftIcon={<UserPlus className="h-4 w-4" />}
            />
            <Button
              href="/staff/attendance"
              variant="outline"
              size="sm"
              leftIcon={<Calendar className="h-4 w-4" />}
            >
              Mark Attendance
            </Button>
            <Button
              href="/staff/reports"
              variant="secondary"
              size="sm"
              leftIcon={<FileSpreadsheet className="h-4 w-4" />}
            >
              HR Reports
            </Button>
          </div>
        }
      />

      {/* Staff Module Top Nav */}
      <StaffNav />

      {/* 8 Primary KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
        {/* Total Staff */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/90 shadow-2xs hover:shadow-xs transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Staff</span>
            <span className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-deep-navy">{metrics.totalEmployees}</div>
          <div className="mt-1 flex items-center text-[10px] text-emerald-600 font-semibold">
            <span>+14 this year</span>
          </div>
        </div>

        {/* Teaching Faculty */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/90 shadow-2xs hover:shadow-xs transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Teaching</span>
            <span className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600">
              <GraduationCap className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-indigo-900">{metrics.teachingStaff}</div>
          <div className="mt-1 text-[10px] text-slate-500 font-medium">69% of workforce</div>
        </div>

        {/* Non-Teaching */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/90 shadow-2xs hover:shadow-xs transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Non-Teaching</span>
            <span className="p-1.5 rounded-lg bg-cyan-50 text-cyan-600">
              <Briefcase className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-800">{metrics.nonTeachingStaff}</div>
          <div className="mt-1 text-[10px] text-slate-500 font-medium">Admin & Ops</div>
        </div>

        {/* Present Today */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/90 shadow-2xs hover:shadow-xs transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Present Today</span>
            <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-600">{metrics.presentToday}</div>
          <div className="mt-1 text-[10px] text-emerald-700 font-semibold">92.2% on site</div>
        </div>

        {/* Absent */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/90 shadow-2xs hover:shadow-xs transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Absent Today</span>
            <span className="p-1.5 rounded-lg bg-rose-50 text-rose-600">
              <XCircle className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-600">{metrics.absentToday}</div>
          <div className="mt-1 text-[10px] text-rose-500 font-medium">Unexcused: 1</div>
        </div>

        {/* On Leave */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/90 shadow-2xs hover:shadow-xs transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">On Leave</span>
            <span className="p-1.5 rounded-lg bg-amber-50 text-amber-600">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-600">{metrics.onLeaveToday}</div>
          <div className="mt-1 text-[10px] text-amber-700 font-medium">Approved leaves</div>
        </div>

        {/* New Joinings */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/90 shadow-2xs hover:shadow-xs transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">New Joinings</span>
            <span className="p-1.5 rounded-lg bg-teal-50 text-teal-600">
              <UserPlus className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-teal-700">{metrics.newJoiningsThisSession}</div>
          <div className="mt-1 text-[10px] text-teal-600 font-medium">Session 2026-27</div>
        </div>

        {/* Pending Leaves */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/90 shadow-2xs hover:shadow-xs transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Pending Leaves</span>
            <span className="p-1.5 rounded-lg bg-purple-50 text-purple-600">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-purple-700">{metrics.pendingLeaveApprovals}</div>
          <div className="mt-1 text-[10px] text-purple-600 font-medium">Needs Principal sign</div>
        </div>
      </div>

      {/* Primary Analytics Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Attendance Trend Chart (2 cols) */}
        <Card className="lg:col-span-2 shadow-2xs border-slate-200/90">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-base font-bold text-deep-navy">Monthly Attendance Performance (%)</CardTitle>
              <p className="text-xs text-slate-500 mt-0.5">Faculty vs Non-Teaching biometric swipe compliance over last 6 months</p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Avg: 96.4%
            </span>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full pt-4">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={MOCK_MONTHLY_ATTENDANCE_TREND} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="teachingGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="nonTeachingGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#00CFE8" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#00CFE8" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#64748B" }} axisLine={{ stroke: "#CBD5E1" }} />
                  <YAxis domain={[90, 100]} tick={{ fontSize: 12, fill: "#64748B" }} axisLine={{ stroke: "#CBD5E1" }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#081B4B",
                      borderColor: "#1E293B",
                      borderRadius: "0.5rem",
                      color: "#FFFFFF",
                      fontSize: "12px",
                    }}
                  />
                  <Legend />
                  <Area
                    type="monotone"
                    dataKey="teaching"
                    name="Teaching Faculty (%)"
                    stroke="#2563EB"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#teachingGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="nonTeaching"
                    name="Support / Non-Teaching (%)"
                    stroke="#00CFE8"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#nonTeachingGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Workforce Distribution by Department (1 col) */}
        <Card className="shadow-2xs border-slate-200/90">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-bold text-deep-navy">Department Distribution</CardTitle>
            <p className="text-xs text-slate-500">Staff count by academic & operational wings</p>
          </CardHeader>
          <CardContent>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={MOCK_DEPARTMENT_DISTRIBUTION}
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {MOCK_DEPARTMENT_DISTRIBUTION.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#081B4B",
                      borderColor: "#1E293B",
                      borderRadius: "0.5rem",
                      color: "#FFFFFF",
                      fontSize: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-2 gap-x-2 gap-y-1.5 mt-2 max-h-24 overflow-y-auto text-xs">
              {MOCK_DEPARTMENT_DISTRIBUTION.map((d) => (
                <div key={d.name} className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                  <span className="truncate text-slate-600 font-medium text-[11px]">{d.name}</span>
                  <span className="ml-auto font-bold text-slate-800 text-[11px]">{d.value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Secondary Row: Teaching vs Non-Teaching & Staff Hiring Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Teaching vs Non-Teaching */}
        <Card className="shadow-2xs border-slate-200/90">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-base font-bold text-deep-navy">Teaching vs Non-Teaching Ratio</CardTitle>
              <p className="text-xs text-slate-500">Balanced educator-to-support personnel distribution</p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700">
              Ratio: 2.2 : 1
            </span>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4 items-center pt-2">
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={MOCK_STAFF_TYPE_DISTRIBUTION}
                      cx="50%"
                      cy="50%"
                      outerRadius={65}
                      innerRadius={35}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {MOCK_STAFF_TYPE_DISTRIBUTION.map((entry, index) => (
                        <Cell key={`cell-type-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-3">
                <div className="p-3 rounded-lg bg-blue-50/70 border border-blue-100">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-blue-900">Teaching Faculty</span>
                    <span className="text-sm font-bold text-blue-700">98 Staff</span>
                  </div>
                  <p className="text-[11px] text-blue-600 mt-1">PGTs, TGTs, PRTs, Lab Specialists & Sports Mentors</p>
                </div>
                <div className="p-3 rounded-lg bg-cyan-50/70 border border-cyan-100">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-cyan-900">Non-Teaching & Support</span>
                    <span className="text-sm font-bold text-cyan-700">44 Staff</span>
                  </div>
                  <p className="text-[11px] text-cyan-600 mt-1">Accounts, Admin, Bus Depot, Security & IT Infrastructure</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Staff Hiring Trend */}
        <Card className="shadow-2xs border-slate-200/90">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-base font-bold text-deep-navy">Annual Staff Onboarding (5-Year Growth)</CardTitle>
              <p className="text-xs text-slate-500">Recruitment trajectory and faculty expansion</p>
            </div>
            <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
              <TrendingUp className="h-3.5 w-3.5" /> +16.2% YoY
            </span>
          </CardHeader>
          <CardContent>
            <div className="h-48 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={MOCK_STAFF_JOINING_TREND} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="year" tick={{ fontSize: 12, fill: "#64748B" }} axisLine={{ stroke: "#CBD5E1" }} />
                  <YAxis tick={{ fontSize: 12, fill: "#64748B" }} axisLine={{ stroke: "#CBD5E1" }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#081B4B",
                      borderColor: "#1E293B",
                      borderRadius: "0.5rem",
                      color: "#FFFFFF",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="count" name="New Onboardings" fill="#2563EB" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Operational Widgets Row: Pending Leaves, Recent Joinings, Birthdays, Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Pending Leave Requests with Direct Action */}
        <Card className="shadow-2xs border-slate-200/90 lg:col-span-1">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-base font-bold text-deep-navy">Pending Leave Approvals</CardTitle>
              <p className="text-xs text-slate-500">Requires administrative sign-off</p>
            </div>
            <Link href="/staff/leaves" className="text-xs text-electric-blue hover:underline font-semibold flex items-center gap-0.5">
              View All <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {pendingLeaves.map((leave) => {
                const isApproved = approvedList.includes(leave.id);
                const isRejected = rejectedList.includes(leave.id);

                return (
                  <div key={leave.id} className="p-3 rounded-lg border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition-all">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-deep-navy">{leave.employeeName}</div>
                        <div className="text-[11px] text-slate-500">{leave.department}</div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                        {leave.leaveType} ({leave.totalDays}d)
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1 line-clamp-1 italic">
                      &quot;{leave.reason}&quot;
                    </p>
                    <div className="mt-2 flex items-center justify-between pt-2 border-t border-slate-200/70 text-[11px]">
                      <span className="text-slate-500 font-medium">
                        {leave.startDate} to {leave.endDate}
                      </span>
                      {isApproved ? (
                        <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approved
                        </span>
                      ) : isRejected ? (
                        <span className="text-xs font-bold text-rose-600 flex items-center gap-1">
                          <XCircle className="h-3.5 w-3.5" /> Rejected
                        </span>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleQuickReject(leave.id)}
                            className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 hover:bg-rose-100 text-[11px] font-bold transition-all"
                          >
                            Reject
                          </button>
                          <button
                            onClick={() => handleQuickApprove(leave.id)}
                            className="px-2.5 py-0.5 rounded bg-emerald-600 text-white hover:bg-emerald-700 text-[11px] font-bold transition-all shadow-2xs"
                          >
                            Approve
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Recent Joinings */}
        <Card className="shadow-2xs border-slate-200/90 lg:col-span-1">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-base font-bold text-deep-navy">Recent Faculty Joinings</CardTitle>
              <p className="text-xs text-slate-500">New members inducted this session</p>
            </div>
            <Link href="/staff/directory" className="text-xs text-electric-blue hover:underline font-semibold flex items-center gap-0.5">
              Directory <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recentJoinings.map((emp) => (
                <div key={emp.id} className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200/80 bg-white hover:border-blue-200 transition-all">
                  <div className="flex items-center gap-3">
                    <img
                      src={emp.avatarUrl}
                      alt={emp.fullName}
                      className="w-9 h-9 rounded-full object-cover border border-slate-200"
                    />
                    <div>
                      <Link
                        href={`/staff/${emp.id}`}
                        className="text-xs font-bold text-deep-navy hover:text-electric-blue transition-colors"
                      >
                        {emp.fullName}
                      </Link>
                      <div className="text-[11px] text-slate-500">{emp.designation}</div>
                      <div className="text-[10px] text-slate-400">{emp.department}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                      {emp.code}
                    </span>
                    <div className="text-[10px] text-slate-400 mt-1 font-medium">{emp.joiningDate}</div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Upcoming Birthdays & Quick Actions */}
        <div className="space-y-6 lg:col-span-1">
          {/* Birthdays Widget */}
          <Card className="shadow-2xs border-slate-200/90 bg-linear-to-br from-white to-amber-50/30">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-amber-100 text-amber-700">
                  <Cake className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-sm font-bold text-deep-navy">Upcoming Birthdays</CardTitle>
                  <p className="text-[11px] text-slate-500">Staff celebrations in November</p>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2.5">
                {MOCK_UPCOMING_BIRTHDAYS.map((b) => (
                  <div key={b.name} className="flex items-center justify-between p-2 rounded-lg bg-white border border-amber-200/60 shadow-2xs">
                    <div className="flex items-center gap-2.5">
                      <img src={b.avatar} alt={b.name} className="w-8 h-8 rounded-full object-cover border border-amber-200" />
                      <div>
                        <div className="text-xs font-bold text-slate-800">{b.name}</div>
                        <div className="text-[10px] text-slate-500">{b.role}</div>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800">
                      {b.date}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions Card */}
          <Card className="shadow-2xs border-slate-200/90">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold text-deep-navy">Quick HR Actions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <Button
                  href="/staff/new"
                  variant="outline"
                  size="sm"
                  className="w-full justify-start text-[11px] font-semibold"
                  leftIcon={<UserPlus className="h-3.5 w-3.5 text-blue-600" />}
                >
                  Onboard Staff
                </Button>
                <Button
                  href="/staff/attendance"
                  variant="outline"
                  size="sm"
                  className="w-full justify-start text-[11px] font-semibold"
                  leftIcon={<Calendar className="h-3.5 w-3.5 text-emerald-600" />}
                >
                  Daily Register
                </Button>
                <Button
                  href="/staff/workload"
                  variant="outline"
                  size="sm"
                  className="w-full justify-start text-[11px] font-semibold"
                  leftIcon={<Briefcase className="h-3.5 w-3.5 text-indigo-600" />}
                >
                  Workload Matrix
                </Button>
                <Button
                  href="/staff/timetable"
                  variant="outline"
                  size="sm"
                  className="w-full justify-start text-[11px] font-semibold"
                  leftIcon={<Clock className="h-3.5 w-3.5 text-purple-600" />}
                >
                  Faculty Schedule
                </Button>
                <Button
                  href="/staff/documents"
                  variant="outline"
                  size="sm"
                  className="w-full justify-start text-[11px] font-semibold"
                  leftIcon={<FileSpreadsheet className="h-3.5 w-3.5 text-teal-600" />}
                >
                  Staff Documents
                </Button>
                <Button
                  href="/staff/employee-master"
                  variant="outline"
                  size="sm"
                  className="w-full justify-start text-[11px] font-semibold"
                  leftIcon={<Award className="h-3.5 w-3.5 text-amber-600" />}
                >
                  ERP Master
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
