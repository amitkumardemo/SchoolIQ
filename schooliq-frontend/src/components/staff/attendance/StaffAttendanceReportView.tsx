"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FileSpreadsheet,
  QrCode,
  ListChecks,
  Printer,
  Download,
  Loader2,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";

interface ReportStaffRow {
  membershipId: string;
  employeeId: string;
  name: string;
  role: string;
  roleCode: string;
  department: string;
  days: Record<number, string>;
}

interface ReportResponse {
  success: boolean;
  month: string;
  year: number;
  monthNumber: number;
  daysInMonth: number;
  todayOverview: {
    totalStaff: number;
    present: number;
    late: number;
    absent: number;
    holiday: number;
    leaves: number;
  };
  staff: ReportStaffRow[];
}

const MONTHS = [
  { value: "01", label: "January" },
  { value: "02", label: "February" },
  { value: "03", label: "March" },
  { value: "04", label: "April" },
  { value: "05", label: "May" },
  { value: "06", label: "June" },
  { value: "07", label: "July" },
  { value: "08", label: "August" },
  { value: "09", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];

export const StaffAttendanceReportView: React.FC = () => {
  const now = new Date();
  const [year, setYear] = useState(String(now.getFullYear()));
  const [month, setMonth] = useState(String(now.getMonth() + 1).padStart(2, "0"));
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [deptFilter, setDeptFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [report, setReport] = useState<ReportResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        month: `${year}-${month}`,
        role: roleFilter,
        department: deptFilter,
      });
      const res = await fetch(`/api/attendance/staff/report?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.success) {
        setReport(json as ReportResponse);
        return;
      }

      // Fallback to /api/attendance/staff if backend hasn't been restarted for /staff/report yet
      const todayIso = new Date().toISOString().slice(0, 10);
      const fallbackRes = await fetch(`/api/attendance/staff?date=${todayIso}`, {
        cache: "no-store",
      });
      const fallbackJson = await fallbackRes.json().catch(() => ({}));
      if (fallbackRes.ok && Array.isArray(fallbackJson?.staff)) {
        const y = Number(year);
        const m = Number(month);
        const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
        const todayDay = new Date().getDate();
        const isCurrentMonth =
          y === new Date().getFullYear() && m === new Date().getMonth() + 1;

        const staffList = fallbackJson.staff as Array<{
          id: string;
          employeeId: string;
          employeeName: string;
          designation: string;
          role: string;
          department: string;
          status: string;
        }>;

        const mappedStaff: ReportStaffRow[] = staffList
          .filter((s) => (roleFilter === "ALL" || s.role === roleFilter))
          .filter((s) => (deptFilter === "ALL" || s.department === deptFilter))
          .map((s) => {
            const days: Record<number, string> = {};
            for (let d = 1; d <= daysInMonth; d++) {
              if (new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 0) days[d] = "H";
            }
            if (isCurrentMonth && s.status !== "Not Marked") {
              days[todayDay] =
                s.status === "Present"
                  ? "P"
                  : s.status === "Late"
                  ? "L"
                  : s.status === "Half Day"
                  ? "H"
                  : s.status === "On Leave"
                  ? "LV"
                  : "A";
            }
            return {
              membershipId: s.id,
              employeeId: s.employeeId,
              name: s.employeeName,
              role: s.designation || s.role,
              roleCode: s.role,
              department: s.department,
              days,
            };
          });

        const present = staffList.filter((s) => s.status === "Present").length;
        const late = staffList.filter((s) => s.status === "Late").length;
        const leaves = staffList.filter((s) => s.status === "On Leave").length;
        const absent = Math.max(0, staffList.length - present - late - leaves);

        setReport({
          success: true,
          month: `${year}-${month}`,
          year: y,
          monthNumber: m,
          daysInMonth,
          todayOverview: {
            totalStaff: staffList.length,
            present,
            late,
            absent,
            holiday: 0,
            leaves,
          },
          staff: mappedStaff,
        });
      }
    } catch {
      // ignore
    } finally {
      setIsLoading(false);
    }
  }, [year, month, roleFilter, deptFilter]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const departments = useMemo(() => {
    const list = report?.staff || [];
    return Array.from(new Set(list.map((s) => s.department).filter(Boolean))).sort();
  }, [report]);

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = report?.staff || [];
    if (!q) return list;
    return list.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.employeeId.toLowerCase().includes(q) ||
        s.role.toLowerCase().includes(q)
    );
  }, [report, search]);

  const dayColumns = useMemo(() => {
    const count = report?.daysInMonth || 30;
    const y = Number(year);
    const m = Number(month);
    return Array.from({ length: count }, (_, idx) => {
      const d = idx + 1;
      const dow = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
        weekday: "short",
        timeZone: "UTC",
      });
      return { day: d, dow: dow.slice(0, 2).toUpperCase() };
    });
  }, [report?.daysInMonth, year, month]);

  const handleExportCsv = () => {
    if (!report) return;
    const header = ["Employee ID", "Name", "Role", "Department", ...dayColumns.map((c) => `D${c.day}`)];
    const rows = filteredStaff.map((s) => [
      s.employeeId,
      s.name,
      s.role,
      s.department,
      ...dayColumns.map((c) => s.days[c.day] || "-"),
    ]);
    const csv = "data:text/csv;charset=utf-8," + [header, ...rows].map((r) => r.join(",")).join("\n");
    const link = document.createElement("a");
    link.href = encodeURI(csv);
    link.download = `Staff_Attendance_Report_${year}-${month}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const pillClass = (code?: string) => {
    if (code === "P") return "bg-emerald-100 text-emerald-700";
    if (code === "L") return "bg-amber-100 text-amber-700";
    if (code === "A") return "bg-rose-100 text-rose-700";
    if (code === "H") return "bg-slate-100 text-slate-500";
    if (code === "LV") return "bg-blue-100 text-blue-700";
    return "text-slate-300";
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Top Dark Header Bar */}
      <div className="rounded-2xl bg-[#0B1528] px-5 py-4 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/30 flex items-center justify-center shrink-0">
            <FileSpreadsheet className="h-5 w-5 text-amber-300" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold">Staff Attendance Report</h1>
            <p className="text-xs text-slate-300">
              Monthly staff attendance matrix, totals breakdown and export records
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            href="/staff/attendance"
            variant="outline"
            size="sm"
            className="bg-white text-slate-900 border-white hover:bg-slate-100"
            leftIcon={<ListChecks className="h-3.5 w-3.5" />}
          >
            Attendance Entry
          </Button>
          <Button
            href="/staff/attendance/qr"
            variant="outline"
            size="sm"
            className="bg-white/10 text-white border-white/25 hover:bg-white/20"
            leftIcon={<QrCode className="h-3.5 w-3.5" />}
          >
            QR Scan
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="border-slate-200/80 dark:border-slate-800 print:hidden">
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Select
            label="Role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            options={[
              { value: "ALL", label: "All Roles" },
              { value: "TEACHER", label: "Teacher" },
              { value: "PRINCIPAL", label: "Principal" },
              { value: "ADMIN", label: "Admin" },
              { value: "ACCOUNTANT", label: "Accountant" },
            ]}
          />
          <Select
            label="Department"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            options={[
              { value: "ALL", label: "All Departments" },
              ...departments.map((d) => ({ value: d, label: d })),
            ]}
          />
          <Select
            label="Month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            options={MONTHS}
          />
          <Select
            label="Year"
            value={year}
            onChange={(e) => setYear(e.target.value)}
            options={[
              { value: "2025", label: "2025" },
              { value: "2026", label: "2026" },
              { value: "2027", label: "2027" },
            ]}
          />
        </CardContent>
      </Card>

      {/* Today's Overview KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <Card className="p-3.5 border-slate-200 text-center">
          <div className="text-[10px] font-bold text-slate-400 uppercase">Total Staff</div>
          <div className="text-2xl font-bold text-[#081B4B] mt-1">
            {report?.todayOverview.totalStaff ?? 0}
          </div>
          <div className="text-[10px] text-slate-400">Active Staff</div>
        </Card>
        <Card className="p-3.5 border-emerald-300 bg-emerald-50/30 text-center">
          <div className="text-[10px] font-bold text-emerald-700 uppercase">Present (P)</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">
            {report?.todayOverview.present ?? 0}
          </div>
          <div className="text-[10px] text-emerald-600">Present Today</div>
        </Card>
        <Card className="p-3.5 border-amber-300 bg-amber-50/30 text-center">
          <div className="text-[10px] font-bold text-amber-700 uppercase">Late (L)</div>
          <div className="text-2xl font-bold text-amber-600 mt-1">
            {report?.todayOverview.late ?? 0}
          </div>
          <div className="text-[10px] text-amber-600">Late Arrivals</div>
        </Card>
        <Card className="p-3.5 border-rose-300 bg-rose-50/30 text-center">
          <div className="text-[10px] font-bold text-rose-700 uppercase">Absent (A)</div>
          <div className="text-2xl font-bold text-rose-600 mt-1">
            {report?.todayOverview.absent ?? 0}
          </div>
          <div className="text-[10px] text-rose-600">Absent Today</div>
        </Card>
        <Card className="p-3.5 border-slate-300 bg-slate-50/40 text-center">
          <div className="text-[10px] font-bold text-slate-500 uppercase">Holiday (H)</div>
          <div className="text-2xl font-bold text-slate-600 mt-1">
            {report?.todayOverview.holiday ?? 0}
          </div>
          <div className="text-[10px] text-slate-400">Holiday Today</div>
        </Card>
        <Card className="p-3.5 border-blue-300 bg-blue-50/30 text-center">
          <div className="text-[10px] font-bold text-blue-700 uppercase">Leaves (LV)</div>
          <div className="text-2xl font-bold text-blue-600 mt-1">
            {report?.todayOverview.leaves ?? 0}
          </div>
          <div className="text-[10px] text-blue-600">Approved Leaves</div>
        </Card>
      </div>

      {/* Search + Export Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="w-full sm:w-72">
          <Input
            leftIcon={<Search className="h-3.5 w-3.5" />}
            placeholder="Search staff name or ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            leftIcon={<Download className="h-3.5 w-3.5" />}
          >
            Export CSV
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => window.print()}
            leftIcon={<Printer className="h-3.5 w-3.5" />}
          >
            Print Matrix
          </Button>
        </div>
      </div>

      {/* Excel-Style Monthly Matrix Table */}
      <Card className="border-slate-300 dark:border-slate-700 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-900 text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                <th className="py-2.5 px-3 min-w-[200px] sticky left-0 bg-slate-100 dark:bg-slate-900 z-10 border border-slate-300 dark:border-slate-700">
                  Staff Member
                </th>
                {dayColumns.map((col) => (
                  <th
                    key={col.day}
                    className="py-2 px-1 text-center min-w-[32px] border border-slate-300 dark:border-slate-700"
                  >
                    <div>{col.day}</div>
                    <div className={cn("text-[9px]", col.dow === "SU" && "text-rose-500")}>
                      {col.dow}
                    </div>
                  </th>
                ))}
                <th className="py-2 px-2 text-center min-w-[34px] border border-slate-300 dark:border-slate-700 bg-emerald-50 text-emerald-700">
                  P
                </th>
                <th className="py-2 px-2 text-center min-w-[34px] border border-slate-300 dark:border-slate-700 bg-amber-50 text-amber-700">
                  L
                </th>
                <th className="py-2 px-2 text-center min-w-[34px] border border-slate-300 dark:border-slate-700 bg-rose-50 text-rose-700">
                  A
                </th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td
                    colSpan={dayColumns.length + 4}
                    className="py-12 text-center text-slate-400 border border-slate-200"
                  >
                    <div className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" />
                      Loading monthly attendance matrix...
                    </div>
                  </td>
                </tr>
              ) : filteredStaff.length === 0 ? (
                <tr>
                  <td
                    colSpan={dayColumns.length + 4}
                    className="py-12 text-center text-slate-400 border border-slate-200"
                  >
                    No staff records matched the selected filters.
                  </td>
                </tr>
              ) : (
                filteredStaff.map((row) => {
                  const vals = Object.values(row.days);
                  const pCount = vals.filter((v) => v === "P").length;
                  const lCount = vals.filter((v) => v === "L").length;
                  const aCount = vals.filter((v) => v === "A").length;
                  return (
                    <tr
                      key={row.membershipId}
                      className="even:bg-slate-50/50 dark:even:bg-slate-900/30 hover:bg-blue-50/30 transition-colors"
                    >
                      <td className="py-2 px-3 sticky left-0 bg-white dark:bg-[#111A2E] z-10 border border-slate-200 dark:border-slate-700">
                        <div className="font-bold text-[#081B4B] dark:text-white truncate max-w-[185px]">
                          {row.name}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate max-w-[185px]">
                          <span className="font-mono">{row.employeeId}</span> · {row.role}
                        </div>
                      </td>
                      {dayColumns.map((col) => {
                        const val = row.days[col.day];
                        return (
                          <td
                            key={col.day}
                            className="py-1.5 px-1 text-center border border-slate-200 dark:border-slate-700"
                          >
                            <span
                              className={cn(
                                "inline-flex items-center justify-center w-6 h-6 rounded-md text-[10px] font-bold",
                                pillClass(val)
                              )}
                            >
                              {val || "·"}
                            </span>
                          </td>
                        );
                      })}
                      <td className="py-1.5 px-2 text-center font-bold text-emerald-700 bg-emerald-50/40 border border-slate-200 dark:border-slate-700">
                        {pCount}
                      </td>
                      <td className="py-1.5 px-2 text-center font-bold text-amber-700 bg-amber-50/40 border border-slate-200 dark:border-slate-700">
                        {lCount}
                      </td>
                      <td className="py-1.5 px-2 text-center font-bold text-rose-700 bg-rose-50/40 border border-slate-200 dark:border-slate-700">
                        {aCount}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
