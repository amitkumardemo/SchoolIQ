/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Users,
  GraduationCap,
  Briefcase,
  CheckCircle2,
  UserPlus,
  Calendar,
  FileSpreadsheet,
  ChevronRight,
  Clock,
  ShieldCheck,
  CalendarDays,
  Building2,
  Loader2,
  Eye,
} from "lucide-react";
import {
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
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";

interface BackendSchoolUser {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  role: string;
  designation?: string | null;
  assignedScope?: {
    employeeId?: string;
    department?: string;
    phone?: string;
    employmentType?: string;
    joiningDate?: string;
    avatarUrl?: string;
    modules?: string[];
    classes?: string[];
    subjects?: string[];
  } | null;
  isActive: boolean;
  createdAt?: string;
}

const PIE_COLORS = ["#2563EB", "#00BFA6", "#6366F1", "#F59E0B"];

export const HrDashboardView: React.FC = () => {
  const [users, setUsers] = useState<BackendSchoolUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadStaff = async () => {
      setIsLoading(true);
      try {
        const res = await fetch("/api/school/users", { cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (active && res.ok && Array.isArray(json?.users)) {
          setUsers(json.users as BackendSchoolUser[]);
        }
      } catch {
        // Backend unreachable
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void loadStaff();
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    const total = users.length;
    const activeCount = users.filter((u) => u.isActive).length;
    const teaching = users.filter((u) => u.role === "TEACHER").length;
    const nonTeaching = total - teaching;
    const teachingPct = total > 0 ? Math.round((teaching / total) * 100) : 0;
    const nonTeachingPct = total > 0 ? 100 - teachingPct : 0;
    const withModules = users.filter(
      (u) => Array.isArray(u.assignedScope?.modules) && u.assignedScope!.modules!.length > 0
    ).length;

    const ratio =
      nonTeaching > 0
        ? `${(teaching / nonTeaching).toFixed(1)} : 1`
        : teaching > 0
        ? `${teaching} : 0`
        : "0 : 0";

    // Group by department
    const deptMap = new Map<string, number>();
    users.forEach((u) => {
      const dept =
        u.assignedScope?.department ||
        (u.role === "TEACHER" ? "Academics" : "Administration");
      deptMap.set(dept, (deptMap.get(dept) || 0) + 1);
    });
    const departmentData = Array.from(deptMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    // Role / Cadre breakdown for PieChart
    const cadreData = [
      { name: "Teaching Faculty", value: teaching },
      { name: "Admin & Support", value: nonTeaching },
    ].filter((d) => d.value > 0);

    // Recent joinings sorted by joiningDate or createdAt desc
    const recentJoinings = users
      .map((u, idx) => {
        const empId =
          u.assignedScope?.employeeId || `EMP-${String(idx + 1).padStart(4, "0")}`;
        const joiningDate =
          u.assignedScope?.joiningDate ||
          (u.createdAt ? u.createdAt.slice(0, 10) : "—");
        return {
          ...u,
          empId,
          joiningDate,
          department:
            u.assignedScope?.department ||
            (u.role === "TEACHER" ? "Academics" : "Administration"),
        };
      })
      .sort((a, b) => b.joiningDate.localeCompare(a.joiningDate))
      .slice(0, 5);

    return {
      total,
      activeCount,
      inactiveCount: total - activeCount,
      teaching,
      nonTeaching,
      teachingPct,
      nonTeachingPct,
      withModules,
      ratio,
      departmentData,
      cadreData,
      recentJoinings,
    };
  }, [users]);

  return (
    <div className="space-y-6 pb-8">
      {/* Page Header */}
      <PageHeader
        title="Staff & HR Command Center"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Staff & HR" },
        ]}
        badge={
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-[11px] font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            {isLoading ? "Syncing..." : `${stats.activeCount} Active Personnel`}
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <Button
              href="/staff/directory"
              variant="outline"
              size="sm"
              leftIcon={<Users className="h-3.5 w-3.5" />}
            >
              Directory
            </Button>
            <Button
              href="/staff/attendance"
              variant="outline"
              size="sm"
              leftIcon={<Calendar className="h-3.5 w-3.5" />}
            >
              Attendance
            </Button>
            <Button
              href="/staff/new"
              variant="primary"
              size="sm"
              leftIcon={<UserPlus className="h-3.5 w-3.5" />}
            >
              Onboard Staff
            </Button>
          </div>
        }
      />

      {/* 4 Enterprise KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-slate-200/80 dark:border-slate-800">
          <CardContent className="p-4 sm:p-5 flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Total Workforce
              </div>
              <div className="mt-1.5 text-2xl font-bold text-[#081B4B] dark:text-white">
                {isLoading ? "—" : stats.total}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {stats.activeCount} active · {stats.inactiveCount} inactive
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-400 flex items-center justify-center shrink-0">
              <Users className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 dark:border-slate-800">
          <CardContent className="p-4 sm:p-5 flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Teaching Faculty
              </div>
              <div className="mt-1.5 text-2xl font-bold text-[#081B4B] dark:text-white">
                {isLoading ? "—" : stats.teaching}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {stats.teachingPct}% of total staff
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <GraduationCap className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 dark:border-slate-800">
          <CardContent className="p-4 sm:p-5 flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Admin &amp; Support
              </div>
              <div className="mt-1.5 text-2xl font-bold text-[#081B4B] dark:text-white">
                {isLoading ? "—" : stats.nonTeaching}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {stats.nonTeachingPct}% of total staff
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-500/15 text-[#00BFA6] flex items-center justify-center shrink-0">
              <Briefcase className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 dark:border-slate-800">
          <CardContent className="p-4 sm:p-5 flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Module-Enabled Accounts
              </div>
              <div className="mt-1.5 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {isLoading ? "—" : stats.withModules}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {stats.departmentData.length} active departments
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Analytics Row: Department Distribution + Workforce Ratio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Department Distribution */}
        <Card className="lg:col-span-7 border-slate-200/80 dark:border-slate-800 flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-sm font-bold text-[#081B4B] dark:text-white">
                Department Distribution
              </CardTitle>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Live staff headcount grouped by academic &amp; operational departments
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              {stats.departmentData.length} Depts
            </span>
          </CardHeader>
          <CardContent className="flex-1 pt-2">
            {isLoading ? (
              <div className="h-64 flex items-center justify-center text-slate-400 text-xs gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" /> Loading chart...
              </div>
            ) : stats.departmentData.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center text-center text-xs text-slate-400 gap-2">
                <Building2 className="h-6 w-6 text-slate-300" />
                <span>No staff departments recorded yet.</span>
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={stats.departmentData}
                    margin={{ top: 10, right: 16, left: -16, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: "#64748B" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: "#64748B" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #E2E8F0",
                        fontSize: "12px",
                      }}
                    />
                    <Bar
                      dataKey="count"
                      name="Staff Count"
                      fill="#2563EB"
                      radius={[8, 8, 0, 0]}
                      maxBarSize={48}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Teaching vs Non-Teaching Ratio */}
        <Card className="lg:col-span-5 border-slate-200/80 dark:border-slate-800 flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-sm font-bold text-[#081B4B] dark:text-white">
                Teaching vs Non-Teaching Ratio
              </CardTitle>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Live educator-to-administration distribution
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-[#2563EB] dark:text-blue-400 text-[11px] font-bold">
              Ratio: {stats.ratio}
            </span>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-between gap-4 pt-2">
            {isLoading ? (
              <div className="h-44 flex items-center justify-center text-slate-400 text-xs gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" /> Loading breakdown...
              </div>
            ) : stats.cadreData.length === 0 ? (
              <div className="h-44 flex items-center justify-center text-xs text-slate-400">
                No workforce data available yet.
              </div>
            ) : (
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats.cadreData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={70}
                      paddingAngle={4}
                    >
                      {stats.cadreData.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #E2E8F0",
                        fontSize: "12px",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="space-y-2.5">
              <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/70 dark:border-blue-500/20 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-[#081B4B] dark:text-white">
                    Teaching Faculty
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Subject teachers, PGTs, TGTs &amp; mentors
                  </div>
                </div>
                <span className="text-sm font-bold text-[#2563EB] dark:text-blue-400">
                  {stats.teaching} Staff
                </span>
              </div>

              <div className="p-3 rounded-xl bg-teal-50/70 dark:bg-teal-500/10 border border-teal-200/70 dark:border-teal-500/20 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-[#081B4B] dark:text-white">
                    Admin &amp; Support
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Principals, HR, accounts &amp; operations
                  </div>
                </div>
                <span className="text-sm font-bold text-[#00BFA6]">
                  {stats.nonTeaching} Staff
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row: Recent Staff Joinings + Quick HR Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Recent Staff Joinings */}
        <Card className="lg:col-span-7 border-slate-200/80 dark:border-slate-800">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-sm font-bold text-[#081B4B] dark:text-white">
                Recent Staff &amp; Faculty Joinings
              </CardTitle>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Latest members registered in this school workspace
              </p>
            </div>
            <Link
              href="/staff/directory"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:underline"
            >
              View Directory <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="pt-1">
            {isLoading ? (
              <div className="py-10 flex items-center justify-center text-xs text-slate-400 gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" /> Loading staff...
              </div>
            ) : stats.recentJoinings.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-xs text-slate-400">No staff members onboarded yet.</p>
                <Button href="/staff/new" variant="primary" size="xs" leftIcon={<UserPlus className="h-3.5 w-3.5" />}>
                  Onboard First Staff
                </Button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {stats.recentJoinings.map((emp) => (
                  <div
                    key={emp.membershipId}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {emp.assignedScope?.avatarUrl ? (
                        <img
                          src={emp.assignedScope.avatarUrl}
                          alt={emp.name}
                          className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-blue-50 dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 border border-blue-200/70 dark:border-blue-500/20 flex items-center justify-center shrink-0">
                          {emp.role === "TEACHER" ? (
                            <GraduationCap className="h-4 w-4" />
                          ) : (
                            <span className="text-xs font-bold">
                              {emp.name.charAt(0).toUpperCase()}
                            </span>
                          )}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#081B4B] dark:text-white truncate">
                            {emp.name}
                          </span>
                          <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {emp.empId}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {emp.designation || emp.role} · {emp.department}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="hidden sm:inline-block text-[11px] font-mono text-slate-400">
                        {emp.joiningDate}
                      </span>
                      <Button
                        href={`/staff/${emp.empId}`}
                        variant="outline"
                        size="xs"
                        leftIcon={<Eye className="h-3 w-3" />}
                      >
                        View
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick HR Actions */}
        <Card className="lg:col-span-5 border-slate-200/80 dark:border-slate-800 flex flex-col justify-between">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold text-[#081B4B] dark:text-white">
              Quick HR Operations
            </CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Direct shortcuts to daily faculty &amp; staff workflows
            </p>
          </CardHeader>
          <CardContent className="pt-1">
            <div className="grid grid-cols-2 gap-2.5">
              <QuickActionTile
                href="/staff/new"
                icon={<UserPlus className="h-4 w-4 text-[#2563EB]" />}
                label="Onboard Staff"
                desc="Create ID & login"
              />
              <QuickActionTile
                href="/staff/directory"
                icon={<Users className="h-4 w-4 text-indigo-600" />}
                label="Staff Directory"
                desc="Search & manage"
              />
              <QuickActionTile
                href="/staff/teachers"
                icon={<ShieldCheck className="h-4 w-4 text-emerald-600" />}
                label="Module Access"
                desc="Role permissions"
              />
              <QuickActionTile
                href="/staff/attendance"
                icon={<Calendar className="h-4 w-4 text-amber-600" />}
                label="Daily Register"
                desc="Staff attendance"
              />
              <QuickActionTile
                href="/staff/timetable"
                icon={<CalendarDays className="h-4 w-4 text-purple-600" />}
                label="Teacher Timetable"
                desc="Period schedules"
              />
              <QuickActionTile
                href="/staff/leaves"
                icon={<Clock className="h-4 w-4 text-rose-600" />}
                label="Leave Requests"
                desc="Approvals & quota"
              />
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Need full HR analytics?</span>
              <Link
                href="/staff/reports"
                className="inline-flex items-center gap-1 font-semibold text-[#2563EB] dark:text-blue-400 hover:underline"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" /> Open HR Reports
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

const QuickActionTile: React.FC<{
  href: string;
  icon: React.ReactNode;
  label: string;
  desc: string;
}> = ({ href, icon, label, desc }) => (
  <Link
    href={href}
    className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 hover:bg-white dark:hover:bg-slate-800/80 hover:border-blue-300 dark:hover:border-blue-500/40 transition-all flex items-start gap-2.5 group"
  >
    <div className="w-8 h-8 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
      {icon}
    </div>
    <div className="min-w-0">
      <div className="text-xs font-bold text-[#081B4B] dark:text-white truncate">{label}</div>
      <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{desc}</div>
    </div>
  </Link>
);
