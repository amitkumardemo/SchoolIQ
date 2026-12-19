"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FileSpreadsheet,
  Download,
  Printer,
  Users,
  Building2,
  Clock,
  TrendingUp,
  Calendar,
  Loader2,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { StaffNav } from "@/components/staff/StaffNav";
import { useToast } from "@/components/ui/Toast";

interface BackendUser {
  membershipId: string;
  name: string;
  email: string;
  role: string;
  designation?: string | null;
  isActive: boolean;
  createdAt?: string;
  assignedScope?: {
    employeeId?: string;
    department?: string;
    baseSalary?: number;
  } | null;
}

interface PayrollStaffRow {
  membershipId: string;
  employeeId: string;
  name: string;
  designation: string;
  department: string;
  baseSalary: number;
  daysInMonth: number;
  presentDays: number;
  lateDays: number;
  halfDays: number;
  paidLeaveDays: number;
  absentDays: number;
  netPayable: number;
}

interface LeaveRecord {
  id: string;
  membershipId: string;
  employeeId: string;
  employeeName: string;
  leaveType: string;
  totalDays: number;
  startDate: string;
  endDate: string;
  status: string;
}

interface PerformanceRecord {
  id: string;
  employeeName: string;
  overallRating: number;
  recommendation: string;
}

const CHART_COLORS = [
  "#2563EB",
  "#10B981",
  "#F59E0B",
  "#8B5CF6",
  "#EC4899",
  "#06B6D4",
  "#F43F5E",
];

export const HrReportsView: React.FC = () => {
  const { toast } = useToast();
  const [selectedMonth, setSelectedMonth] = useState(() =>
    new Date().toISOString().slice(0, 7)
  );
  const [activeReport, setActiveReport] = useState<
    "workforce" | "department" | "attendance" | "leave" | "attrition"
  >("workforce");
  const [isLoading, setIsLoading] = useState(true);

  const [users, setUsers] = useState<BackendUser[]>([]);
  const [payrollRows, setPayrollRows] = useState<PayrollStaffRow[]>([]);
  const [leaves, setLeaves] = useState<LeaveRecord[]>([]);
  const [reviews, setReviews] = useState<PerformanceRecord[]>([]);

  const loadReports = useCallback(async (monthVal: string) => {
    setIsLoading(true);
    try {
      const [uRes, pRes, lRes, perfRes] = await Promise.all([
        fetch("/api/school/users", { cache: "no-store" }),
        fetch(`/api/attendance/staff/payroll?month=${encodeURIComponent(monthVal)}`, {
          cache: "no-store",
        }),
        fetch("/api/attendance/staff/leaves", { cache: "no-store" }),
        fetch("/api/attendance/staff/performance", { cache: "no-store" }),
      ]);

      const uJson = uRes.ok ? await uRes.json().catch(() => ({})) : {};
      const pJson = pRes.ok ? await pRes.json().catch(() => ({})) : {};
      const lJson = lRes.ok ? await lRes.json().catch(() => ({})) : {};
      const perfJson = perfRes.ok ? await perfRes.json().catch(() => ({})) : {};

      if (Array.isArray(uJson?.users)) setUsers(uJson.users);
      if (Array.isArray(pJson?.staff)) setPayrollRows(pJson.staff);
      if (Array.isArray(lJson?.requests)) setLeaves(lJson.requests);
      if (Array.isArray(perfJson?.reviews)) setReviews(perfJson.reviews);
    } catch {
      toast({ title: "Could not load HR reports", variant: "danger" });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadReports(selectedMonth);
  }, [selectedMonth, loadReports]);

  const activeUsers = useMemo(() => users.filter((u) => u.isActive), [users]);
  const teachingCount = useMemo(
    () =>
      activeUsers.filter((u) =>
        ["TEACHER", "PRINCIPAL", "VICE_PRINCIPAL", "ACADEMIC_COORDINATOR"].includes(
          String(u.role || "").toUpperCase()
        )
      ).length,
    [activeUsers]
  );

  const departmentSummary = useMemo(() => {
    const map = new Map<
      string,
      { department: string; count: number; grossSalary: number; netPayroll: number }
    >();
    const source =
      payrollRows.length > 0
        ? payrollRows
        : activeUsers.map((u) => ({
            department: u.assignedScope?.department || u.role || "General",
            baseSalary: Number(u.assignedScope?.baseSalary || 30000),
            netPayable: Number(u.assignedScope?.baseSalary || 30000),
          }));

    for (const row of source) {
      const dept = row.department || "General";
      const cur = map.get(dept) || {
        department: dept,
        count: 0,
        grossSalary: 0,
        netPayroll: 0,
      };
      cur.count += 1;
      cur.grossSalary += Number(row.baseSalary || 0);
      cur.netPayroll += Number(row.netPayable || 0);
      map.set(dept, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [payrollRows, activeUsers]);

  const roleBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const u of activeUsers) {
      const label = u.designation || u.role || "Staff";
      counts.set(label, (counts.get(label) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([role, count]) => ({ role, count }))
      .sort((a, b) => b.count - a.count);
  }, [activeUsers]);

  const leaveStatusChart = useMemo(() => {
    const counts: Record<string, number> = { Approved: 0, Pending: 0, Rejected: 0 };
    for (const l of leaves) {
      counts[l.status] = (counts[l.status] || 0) + 1;
    }
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [leaves]);

  const attendanceTotalsChart = useMemo(() => {
    const totals = payrollRows.reduce(
      (acc, r) => {
        acc.Present += r.presentDays;
        acc.Late += r.lateDays;
        acc["Half-Day"] += r.halfDays;
        acc["Paid Leave"] += r.paidLeaveDays;
        acc.Absent += r.absentDays;
        return acc;
      },
      { Present: 0, Late: 0, "Half-Day": 0, "Paid Leave": 0, Absent: 0 }
    );
    return Object.entries(totals)
      .filter(([, v]) => v > 0)
      .map(([name, value]) => ({ name, value }));
  }, [payrollRows]);

  const handleExportCsv = () => {
    let headers: string[] = [];
    let rows: Array<Array<string | number>> = [];

    if (activeReport === "department") {
      headers = ["Department", "Staff Count", "Gross Monthly Salary", "Net Payable"];
      rows = departmentSummary.map((d) => [d.department, d.count, d.grossSalary, d.netPayroll]);
    } else if (activeReport === "attendance") {
      headers = ["Employee ID", "Name", "Department", "Present", "Late", "Half-Day", "Paid Leave", "Absent"];
      rows = payrollRows.map((r) => [
        r.employeeId,
        r.name,
        r.department,
        r.presentDays,
        r.lateDays,
        r.halfDays,
        r.paidLeaveDays,
        r.absentDays,
      ]);
    } else if (activeReport === "leave") {
      headers = ["Employee ID", "Staff Name", "Leave Type", "Start Date", "End Date", "Days", "Status"];
      rows = leaves.map((l) => [
        l.employeeId,
        l.employeeName,
        l.leaveType,
        l.startDate,
        l.endDate,
        l.totalDays,
        l.status,
      ]);
    } else {
      headers = ["Employee ID", "Name", "Email", "Role", "Designation", "Department", "Status"];
      rows = users.map((u, idx) => [
        u.assignedScope?.employeeId || `EMP-${String(idx + 1).padStart(4, "0")}`,
        u.name,
        u.email,
        u.role,
        u.designation || u.role,
        u.assignedScope?.department || "General",
        u.isActive ? "Active" : "Inactive",
      ]);
    }

    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hr-${activeReport}-${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: `Exported hr-${activeReport}-${selectedMonth}.csv`, variant: "success" });
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Human Resources Intelligence & Compliance Reports"
        subtitle="Live workforce demographics, department staffing, attendance punctuality, leave utilization, and appraisal analytics."
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold">
            <FileSpreadsheet className="h-3.5 w-3.5" /> Live Backend Analytics
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              leftIcon={<Printer className="h-4 w-4" />}
            >
              Print
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleExportCsv}
              leftIcon={<Download className="h-4 w-4" />}
            >
              Export CSV
            </Button>
          </div>
        }
      />

      <StaffNav />

      {/* Report Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-200 dark:border-slate-800 pb-2 text-xs">
        {[
          { id: "workforce", label: "Workforce Demographics", icon: Users },
          { id: "department", label: "Department-wise Staffing", icon: Building2 },
          { id: "attendance", label: "Attendance & Punctuality", icon: Clock },
          { id: "leave", label: "Leave Liabilities & Quota", icon: Calendar },
          { id: "attrition", label: "Retention & Appraisals", icon: TrendingUp },
        ].map((rep) => {
          const Icon = rep.icon;
          const isActive = activeReport === rep.id;
          return (
            <button
              key={rep.id}
              onClick={() => setActiveReport(rep.id as typeof activeReport)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-semibold transition-all whitespace-nowrap ${
                isActive
                  ? "bg-deep-navy text-white shadow-xs font-bold"
                  : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{rep.label}</span>
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <Card>
          <CardContent className="p-12 text-center text-xs text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
            Aggregating live HR & Attendance reports from backend...
          </CardContent>
        </Card>
      ) : (
        <>
          {activeReport === "workforce" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card>
                  <CardContent className="p-4">
                    <p className="text-[11px] font-bold uppercase text-slate-500">Active Staff</p>
                    <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                      {activeUsers.length}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-[11px] font-bold uppercase text-slate-500">Teaching Faculty</p>
                    <p className="text-2xl font-bold text-blue-600 mt-1">{teachingCount}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-[11px] font-bold uppercase text-slate-500">Departments</p>
                    <p className="text-2xl font-bold text-emerald-600 mt-1">
                      {departmentSummary.length}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-[11px] font-bold uppercase text-slate-500">
                      Monthly Net Payroll
                    </p>
                    <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                      ₹
                      {payrollRows
                        .reduce((s, r) => s + Number(r.netPayable || 0), 0)
                        .toLocaleString("en-IN")}
                    </p>
                  </CardContent>
                </Card>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm">Designation & Role Distribution</CardTitle>
                  </CardHeader>
                  <CardContent className="h-72">
                    {roleBreakdown.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-xs text-slate-400">
                        No staff data yet
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={roleBreakdown}
                            dataKey="count"
                            nameKey="role"
                            cx="50%"
                            cy="50%"
                            innerRadius={55}
                            outerRadius={90}
                            paddingAngle={3}
                          >
                            {roleBreakdown.map((entry, idx) => (
                              <Cell
                                key={entry.role}
                                fill={CHART_COLORS[idx % CHART_COLORS.length]}
                              />
                            ))}
                          </Pie>
                          <Tooltip />
                          <Legend wrapperStyle={{ fontSize: "11px" }} />
                        </PieChart>
                      </ResponsiveContainer>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm">Staff Headcount by Department</CardTitle>
                  </CardHeader>
                  <CardContent className="h-72">
                    {departmentSummary.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-xs text-slate-400">
                        No department data yet
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={departmentSummary}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="department" tick={{ fontSize: 11 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Bar dataKey="count" name="Staff Count" fill="#2563EB" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {activeReport === "department" && (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">
                    Department Payroll Comparison ({selectedMonth})
                  </CardTitle>
                </CardHeader>
                <CardContent className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={departmentSummary}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="department" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                      <Bar dataKey="grossSalary" name="Gross Base (₹)" fill="#6366F1" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="netPayroll" name="Net Payable (₹)" fill="#10B981" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[11px] font-bold uppercase text-slate-500">
                        <th className="py-3 px-4">Department</th>
                        <th className="py-3 px-4 text-center">Staff Count</th>
                        <th className="py-3 px-4 text-right">Gross Base Salary</th>
                        <th className="py-3 px-4 text-right">Net Payable ({selectedMonth})</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {departmentSummary.map((d) => (
                        <tr key={d.department}>
                          <td className="py-3 px-4 font-bold">{d.department}</td>
                          <td className="py-3 px-4 text-center font-semibold">{d.count}</td>
                          <td className="py-3 px-4 text-right">
                            ₹{d.grossSalary.toLocaleString("en-IN")}
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-emerald-600">
                            ₹{d.netPayroll.toLocaleString("en-IN")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {activeReport === "attendance" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card className="lg:col-span-2">
                  <CardHeader>
                    <CardTitle className="text-sm">
                      Staff Attendance Breakdown ({selectedMonth})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={payrollRows}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: "11px" }} />
                        <Bar dataKey="presentDays" name="Present" stackId="a" fill="#10B981" />
                        <Bar dataKey="lateDays" name="Late" stackId="a" fill="#F59E0B" />
                        <Bar dataKey="paidLeaveDays" name="Paid Leave" stackId="a" fill="#3B82F6" />
                        <Bar dataKey="absentDays" name="Absent" stackId="a" fill="#F43F5E" />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm">Overall Mix</CardTitle>
                  </CardHeader>
                  <CardContent className="h-72">
                    {attendanceTotalsChart.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-xs text-slate-400">
                        No attendance logs yet
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={attendanceTotalsChart}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={48}
                            outerRadius={80}
                          >
                            {attendanceTotalsChart.map((entry, idx) => (
                              <Cell
                                key={entry.name}
                                fill={CHART_COLORS[idx % CHART_COLORS.length]}
                              />
                            ))}
                          </Pie>
                          <Tooltip />
                          <Legend wrapperStyle={{ fontSize: "11px" }} />
                        </PieChart>
                      </ResponsiveContainer>
                    )}
                  </CardContent>
                </Card>
              </div>

              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[11px] font-bold uppercase text-slate-500">
                        <th className="py-3 px-4">Staff Member</th>
                        <th className="py-3 px-4">Department</th>
                        <th className="py-3 px-4 text-center">Present</th>
                        <th className="py-3 px-4 text-center">Late</th>
                        <th className="py-3 px-4 text-center">Half-Day</th>
                        <th className="py-3 px-4 text-center">Paid Leave</th>
                        <th className="py-3 px-4 text-center">Absent</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {payrollRows.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-slate-400">
                            No attendance records for {selectedMonth}.
                          </td>
                        </tr>
                      ) : (
                        payrollRows.map((r) => (
                          <tr key={r.membershipId}>
                            <td className="py-3 px-4 font-bold">
                              {r.name}{" "}
                              <span className="text-[10px] font-normal text-slate-400">
                                ({r.employeeId})
                              </span>
                            </td>
                            <td className="py-3 px-4 text-slate-500">{r.department}</td>
                            <td className="py-3 px-4 text-center font-bold text-emerald-600">
                              {r.presentDays}
                            </td>
                            <td className="py-3 px-4 text-center text-amber-600">{r.lateDays}</td>
                            <td className="py-3 px-4 text-center text-amber-600">{r.halfDays}</td>
                            <td className="py-3 px-4 text-center text-blue-600">{r.paidLeaveDays}</td>
                            <td className="py-3 px-4 text-center font-bold text-rose-600">
                              {r.absentDays}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {activeReport === "leave" && (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Leave Applications by Status</CardTitle>
                </CardHeader>
                <CardContent className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={leaveStatusChart}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="value" name="Applications" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[11px] font-bold uppercase text-slate-500">
                        <th className="py-3 px-4">Staff Member</th>
                        <th className="py-3 px-4">Leave Type</th>
                        <th className="py-3 px-4">Dates</th>
                        <th className="py-3 px-4 text-center">Days</th>
                        <th className="py-3 px-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {leaves.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-10 text-center text-slate-400">
                            No staff leave applications recorded yet.
                          </td>
                        </tr>
                      ) : (
                        leaves.map((l) => (
                          <tr key={l.id}>
                            <td className="py-3 px-4 font-bold">
                              {l.employeeName} ({l.employeeId})
                            </td>
                            <td className="py-3 px-4">{l.leaveType}</td>
                            <td className="py-3 px-4 font-mono">
                              {l.startDate} to {l.endDate}
                            </td>
                            <td className="py-3 px-4 text-center font-bold">{l.totalDays}</td>
                            <td className="py-3 px-4 font-semibold">{l.status}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {activeReport === "attrition" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                  <CardContent className="p-4">
                    <p className="text-[11px] font-bold uppercase text-slate-500">
                      Active Retention Rate
                    </p>
                    <p className="text-2xl font-bold text-emerald-600 mt-1">
                      {users.length > 0
                        ? `${Math.round((activeUsers.length / users.length) * 100)}%`
                        : "100%"}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {activeUsers.length} active of {users.length} total accounts
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-[11px] font-bold uppercase text-slate-500">
                      Appraisals Completed
                    </p>
                    <p className="text-2xl font-bold text-blue-600 mt-1">{reviews.length}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-[11px] font-bold uppercase text-slate-500">
                      Avg Appraisal Rating
                    </p>
                    <p className="text-2xl font-bold text-amber-600 mt-1">
                      {reviews.length > 0
                        ? (
                            reviews.reduce((s, r) => s + Number(r.overallRating || 0), 0) /
                            reviews.length
                          ).toFixed(1)
                        : "N/A"}
                    </p>
                  </CardContent>
                </Card>
              </div>

              {reviews.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm">Faculty Appraisal Ratings (Out of 5)</CardTitle>
                  </CardHeader>
                  <CardContent className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={reviews}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="employeeName" tick={{ fontSize: 11 }} />
                        <YAxis domain={[0, 5]} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="overallRating" name="Rating / 5" fill="#F59E0B" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
