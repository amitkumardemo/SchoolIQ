"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  IndianRupee,
  CheckCircle2,
  Printer,
  Search,
  Loader2,
  Pencil,
  Check,
  Wallet,
  CalendarPlus,
  CalendarDays,
  Trash2,
  Info,
  History,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";

interface SchoolHoliday {
  id: string;
  date: string;
  name: string;
  type: string;
}

interface PayrollRow {
  membershipId: string;
  userId: string;
  employeeId: string;
  name: string;
  email: string;
  designation: string;
  department: string;
  baseSalary: number;
  daysInMonth: number;
  perDayRate: number;
  sundaysCount: number;
  schoolHolidaysCount: number;
  paidNonWorkingDays: number;
  presentDays: number;
  lateDays: number;
  halfDays: number;
  paidLeaveDays: number;
  absentDays: number;
  unmarkedDays?: number;
  paidDays?: number;
  earnedSalary?: number;
  deductibleDays: number;
  absenceDeduction: number;
  advanceDeduction: number;
  netPayable: number;
  isPaid: boolean;
  paidAt?: string | null;
}

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  if (!y || !m) return ym;
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export const StaffPayrollView: React.FC = () => {
  const { toast } = useToast();
  const [selectedMonth, setSelectedMonth] = useState(() =>
    new Date().toISOString().slice(0, 7)
  );
  const [rows, setRows] = useState<PayrollRow[]>([]);
  const [holidays, setHolidays] = useState<SchoolHoliday[]>([]);
  const [daysInMonth, setDaysInMonth] = useState(30);
  const [sundaysCount, setSundaysCount] = useState(4);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Edit base salary modal
  const [editingRow, setEditingRow] = useState<PayrollRow | null>(null);
  const [salaryInput, setSalaryInput] = useState("");
  const [isSavingSalary, setIsSavingSalary] = useState(false);

  // Breakdown modal
  const [breakdownRow, setBreakdownRow] = useState<PayrollRow | null>(null);

  // 5-Month History Statement modal
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyStaff, setHistoryStaff] = useState<{
    employeeId: string;
    name: string;
    designation: string;
    department: string;
    baseSalary: number;
  } | null>(null);
  const [historyRows, setHistoryRows] = useState<
    Array<PayrollRow & { month: string }>
  >([]);

  // Add school holiday modal
  const [isHolidayModalOpen, setIsHolidayModalOpen] = useState(false);
  const [holidayDate, setHolidayDate] = useState(() => `${new Date().toISOString().slice(0, 7)}-01`);
  const [holidayName, setHolidayName] = useState("");
  const [holidayType, setHolidayType] = useState("SCHOOL_HOLIDAY");
  const [isSavingHoliday, setIsSavingHoliday] = useState(false);

  const loadPayroll = useCallback(async (monthVal: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(
        `/api/attendance/staff/payroll?month=${encodeURIComponent(monthVal)}`,
        { cache: "no-store" }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || "Could not load payroll data");
      }
      setDaysInMonth(Number(json?.daysInMonth || 30));
      setSundaysCount(Number(json?.sundaysCount || 0));
      setHolidays(Array.isArray(json?.holidays) ? json.holidays : []);
      setRows(Array.isArray(json?.staff) ? json.staff : []);
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Failed to load payroll",
        variant: "danger",
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadPayroll(selectedMonth);
    setHolidayDate((prev) =>
      prev.startsWith(selectedMonth) ? prev : `${selectedMonth}-01`
    );
  }, [selectedMonth, loadPayroll]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.employeeId.toLowerCase().includes(q) ||
        r.designation.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q)
    );
  }, [rows, search]);

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => {
        acc.gross += r.baseSalary;
        acc.deductions += r.absenceDeduction + r.advanceDeduction;
        acc.net += r.netPayable;
        if (r.isPaid) acc.paidCount += 1;
        return acc;
      },
      { gross: 0, deductions: 0, net: 0, paidCount: 0 }
    );
  }, [rows]);

  const togglePaid = async (row: PayrollRow) => {
    setTogglingId(row.membershipId);
    try {
      const res = await fetch("/api/attendance/staff/payroll/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          month: selectedMonth,
          membershipId: row.membershipId,
          paid: !row.isPaid,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed to update payment status");
      setRows((prev) =>
        prev.map((item) =>
          item.membershipId === row.membershipId
            ? { ...item, isPaid: Boolean(json?.isPaid) }
            : item
        )
      );
      toast({
        title: json?.isPaid
          ? `Marked ${row.name} as Paid`
          : `Reverted ${row.name} to Pending`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not update payment status",
        variant: "danger",
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleSaveSalary = async () => {
    if (!editingRow) return;
    const val = Math.max(0, Number(salaryInput) || 0);
    setIsSavingSalary(true);
    try {
      const res = await fetch(
        `/api/school/users/${encodeURIComponent(editingRow.membershipId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ assignedScope: { baseSalary: val } }),
        }
      );
      if (!res.ok) throw new Error("Failed to update salary");
      toast({
        title: `Base salary updated to ₹${val.toLocaleString("en-IN")}`,
        variant: "success",
      });
      setEditingRow(null);
      await loadPayroll(selectedMonth);
    } catch {
      toast({ title: "Could not update salary", variant: "danger" });
    } finally {
      setIsSavingSalary(false);
    }
  };

  const handleAddHoliday = async () => {
    if (!holidayDate || !holidayName.trim()) {
      toast({ title: "Please provide a date and holiday name.", variant: "danger" });
      return;
    }
    setIsSavingHoliday(true);
    try {
      const res = await fetch("/api/attendance/holidays", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: holidayDate,
          name: holidayName.trim(),
          type: holidayType,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed to add holiday");
      toast({
        title: `Holiday "${holidayName.trim()}" added. Payroll recalculated.`,
        variant: "success",
      });
      setHolidayName("");
      setIsHolidayModalOpen(false);
      await loadPayroll(selectedMonth);
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not add holiday",
        variant: "danger",
      });
    } finally {
      setIsSavingHoliday(false);
    }
  };

  const handleDeleteHoliday = async (holiday: SchoolHoliday) => {
    try {
      const res = await fetch(
        `/api/attendance/holidays/${encodeURIComponent(holiday.id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed to remove holiday");
      toast({ title: `Removed holiday "${holiday.name}"`, variant: "info" });
      await loadPayroll(selectedMonth);
    } catch {
      toast({ title: "Could not remove holiday", variant: "danger" });
    }
  };

  const openHistoryStatement = async (membershipId: string) => {
    setHistoryOpen(true);
    setHistoryLoading(true);
    try {
      const res = await fetch(
        `/api/attendance/staff/payroll/history?membershipId=${encodeURIComponent(
          membershipId
        )}&months=5&endMonth=${encodeURIComponent(selectedMonth)}`,
        { cache: "no-store" }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed to load 5-month statement");
      setHistoryStaff(json?.staff || null);
      setHistoryRows(Array.isArray(json?.history) ? json.history : []);
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not load 5-month history",
        variant: "danger",
      });
      setHistoryOpen(false);
    } finally {
      setHistoryLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Staff Payroll Engine"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Staff & HR", href: "/staff" },
          { label: "Payroll" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const target =
                  rows.find((r) => r.employeeId === "EMP-0004") || rows[0];
                if (target) void openHistoryStatement(target.membershipId);
              }}
              disabled={rows.length === 0}
              leftIcon={<History className="h-3.5 w-3.5" />}
            >
              5-Month Demo
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsHolidayModalOpen(true)}
              leftIcon={<CalendarPlus className="h-3.5 w-3.5" />}
            >
              Add School Holiday
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              leftIcon={<Printer className="h-3.5 w-3.5" />}
            >
              Print Sheet
            </Button>
          </div>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center">
              <IndianRupee className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Gross Monthly Payroll
              </p>
              <p className="text-xl font-bold text-slate-900 dark:text-white">
                ₹{totals.gross.toLocaleString("en-IN")}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Absence & Advance Deductions
              </p>
              <p className="text-xl font-bold text-rose-600">
                -₹{totals.deductions.toLocaleString("en-IN")}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Net Payable ({totals.paidCount}/{rows.length} Paid)
              </p>
              <p className="text-xl font-bold text-emerald-600">
                ₹{totals.net.toLocaleString("en-IN")}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Calendar Basis ({formatMonthLabel(selectedMonth)})
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {daysInMonth} Days • {sundaysCount} Sun • {holidays.length} Holidays
              </p>
              <p className="text-[10px] text-slate-500">
                Per-Day = Base ÷ {daysInMonth} (No holiday cut)
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Declared School Holidays Bar */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-amber-600" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                School Holidays in {formatMonthLabel(selectedMonth)} (Paid — No Salary Deduction)
              </span>
            </div>
            <button
              type="button"
              title="Declare School Holiday"
              aria-label="Declare School Holiday"
              onClick={() => setIsHolidayModalOpen(true)}
              className="uiverse-pill-btn uiverse-pill-sm bg-blue-50 text-blue-700 hover:bg-blue-100"
            >
              <span className="uiverse-pill-icon"><CalendarPlus className="h-3.5 w-3.5" /></span>
              <span className="uiverse-pill-label">Declare Holiday</span>
            </button>
          </div>
          {holidays.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">
              No school holidays declared for {selectedMonth}. Sundays ({sundaysCount}) and approved
              paid leaves are automatically exempt from salary deductions.
            </p>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              {holidays.map((h) => (
                <div
                  key={h.id}
                  className="inline-flex items-center gap-2 rounded-lg border border-amber-200 dark:border-amber-800/50 bg-amber-50 dark:bg-amber-950/30 px-2.5 py-1 text-xs"
                >
                  <span className="font-mono font-semibold text-amber-800 dark:text-amber-300">
                    {h.date}
                  </span>
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    {h.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleDeleteHoliday(h)}
                    className="uiverse-pill-btn uiverse-pill-sm text-rose-500 hover:text-rose-600 hover:bg-rose-50"
                    title="Remove holiday"
                    aria-label="Remove holiday"
                  >
                    <span className="uiverse-pill-icon"><Trash2 className="h-3.5 w-3.5" /></span>
                    <span className="uiverse-pill-label">Remove</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Search */}
      <div className="flex items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search staff by name, ID, designation..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-xs"
          />
        </div>
      </div>

      {/* Payroll Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Staff Member</th>
                <th className="py-3 px-4">Base & Per-Day Rate</th>
                <th className="py-3 px-4 text-center">Attendance ({daysInMonth}d)</th>
                <th className="py-3 px-4 text-right">Absence Cut</th>
                <th className="py-3 px-4 text-right">Advance Cut</th>
                <th className="py-3 px-4 text-right">Net Payable</th>
                <th className="py-3 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
                    Calculating payroll from attendance & holidays...
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    No active staff records found.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr
                    key={row.membershipId}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40"
                  >
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900 dark:text-white">{row.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {row.employeeId} • {row.designation}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          ₹{row.baseSalary.toLocaleString("en-IN")}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRow(row);
                            setSalaryInput(String(row.baseSalary));
                          }}
                          className="uiverse-pill-btn uiverse-pill-sm hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600"
                          title="Edit Base Salary"
                          aria-label="Edit Base Salary"
                        >
                          <span className="uiverse-pill-icon"><Pencil className="h-3 w-3" /></span>
                          <span className="uiverse-pill-label">Edit Salary</span>
                        </button>
                      </div>
                      <p className="text-[10px] text-slate-500 font-mono">
                        ₹{row.perDayRate.toFixed(2)}/day (÷{row.daysInMonth}d)
                      </p>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex flex-wrap items-center justify-center gap-1">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-semibold">
                          P:{row.presentDays + row.lateDays}
                        </span>
                        {row.halfDays > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-400 font-semibold">
                            HD:{row.halfDays}
                          </span>
                        )}
                        {row.paidLeaveDays > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-700 dark:text-blue-400 font-semibold">
                            PL:{row.paidLeaveDays}
                          </span>
                        )}
                        <span className="px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-700 dark:text-rose-400 font-semibold">
                          A:{row.absentDays}
                        </span>
                        {(row.unmarkedDays ?? 0) > 0 && (
                          <span
                            className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold"
                            title="Unmarked working days (not paid until attendance is marked)"
                          >
                            Unm:{row.unmarkedDays}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setBreakdownRow(row)}
                          className="uiverse-pill-btn uiverse-pill-sm hover:bg-slate-200 dark:hover:bg-slate-800 text-blue-600"
                          title="View Exact Calculation Breakdown"
                          aria-label="View Calculation Breakdown"
                        >
                          <span className="uiverse-pill-icon"><Info className="h-3.5 w-3.5" /></span>
                          <span className="uiverse-pill-label">Breakdown</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void openHistoryStatement(row.membershipId)}
                          className="uiverse-pill-btn uiverse-pill-sm hover:bg-slate-200 dark:hover:bg-slate-800 text-indigo-600"
                          title="View 5-Month Salary Statement"
                          aria-label="View 5-Month Salary Statement"
                        >
                          <span className="uiverse-pill-icon"><History className="h-3.5 w-3.5" /></span>
                          <span className="uiverse-pill-label">Statement</span>
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right text-rose-600 font-medium">
                      {row.absenceDeduction > 0
                        ? `-₹${row.absenceDeduction.toLocaleString("en-IN")}`
                        : "₹0"}
                    </td>
                    <td className="py-3 px-4 text-right text-amber-600 font-medium">
                      {row.advanceDeduction > 0
                        ? `-₹${row.advanceDeduction.toLocaleString("en-IN")}`
                        : "₹0"}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-slate-900 dark:text-white">
                      ₹{row.netPayable.toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        disabled={togglingId === row.membershipId}
                        onClick={() => void togglePaid(row)}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition-colors disabled:opacity-50",
                          row.isPaid
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-blue-50 hover:text-blue-700"
                        )}
                      >
                        {row.isPaid ? (
                          <>
                            <Check className="h-3 w-3" /> Paid
                          </>
                        ) : (
                          "Mark Paid"
                        )}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Edit Base Salary Modal */}
      <Modal
        isOpen={Boolean(editingRow)}
        onClose={() => setEditingRow(null)}
        title={`Update Base Salary — ${editingRow?.name || ""}`}
      >
        <div className="space-y-4">
          <Input
            label="Monthly Base Salary (₹)"
            type="number"
            value={salaryInput}
            onChange={(e) => setSalaryInput(e.target.value)}
            placeholder="e.g. 35000"
          />
          <p className="text-[11px] text-slate-500">
            Per-day rate for {selectedMonth} ({daysInMonth} days) will be{" "}
            <span className="font-bold text-slate-800 dark:text-slate-200">
              ₹{((Number(salaryInput) || 0) / daysInMonth).toFixed(2)}/day
            </span>
            .
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditingRow(null)}>
              Cancel
            </Button>
            <Button onClick={() => void handleSaveSalary()} isLoading={isSavingSalary}>
              Save Salary
            </Button>
          </div>
        </div>
      </Modal>

      {/* Exact Calculation Breakdown Modal */}
      <Modal
        isOpen={Boolean(breakdownRow)}
        onClose={() => setBreakdownRow(null)}
        title={`Salary Breakdown — ${breakdownRow?.name || ""} (${formatMonthLabel(selectedMonth)})`}
      >
        {breakdownRow && (() => {
          const computedPaidDays =
            breakdownRow.paidDays ??
            breakdownRow.presentDays +
              breakdownRow.lateDays +
              breakdownRow.halfDays * 0.5 +
              breakdownRow.paidLeaveDays +
              breakdownRow.paidNonWorkingDays;
          const computedUnmarked =
            breakdownRow.unmarkedDays ??
            Math.max(
              0,
              breakdownRow.daysInMonth -
                breakdownRow.paidNonWorkingDays -
                (breakdownRow.presentDays +
                  breakdownRow.lateDays +
                  breakdownRow.halfDays +
                  breakdownRow.paidLeaveDays +
                  breakdownRow.absentDays)
            );
          const computedEarned =
            breakdownRow.earnedSalary ??
            (computedPaidDays >= breakdownRow.daysInMonth
              ? breakdownRow.baseSalary
              : Math.round(computedPaidDays * breakdownRow.perDayRate));
          const computedUnpaidDays =
            breakdownRow.absentDays + breakdownRow.halfDays * 0.5 + computedUnmarked;
          const computedReduction = Math.max(0, breakdownRow.baseSalary - computedEarned);
          const computedNet = Math.max(0, computedEarned - breakdownRow.advanceDeduction);

          return (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-3 border border-slate-200 dark:border-slate-800 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Salary Month</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {formatMonthLabel(selectedMonth)} ({breakdownRow.daysInMonth} days)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Monthly Base Salary</span>
                <span className="font-bold">₹{breakdownRow.baseSalary.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Per-Day Rate (Base ÷ {breakdownRow.daysInMonth})</span>
                <span className="font-mono font-bold text-blue-600">
                  ₹{breakdownRow.perDayRate.toFixed(2)} / day
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
              <p className="font-bold text-[11px] uppercase tracking-wider text-slate-500 mb-1">
                Paid Days Calculation (Present + Leave + Holidays)
              </p>
              <div className="flex justify-between">
                <span>Present / Late</span>
                <span className="font-semibold text-emerald-600">
                  {breakdownRow.presentDays} present + {breakdownRow.lateDays} late
                </span>
              </div>
              <div className="flex justify-between">
                <span>Half-Days (counted as 0.5 day each)</span>
                <span className="font-semibold text-amber-600">
                  {breakdownRow.halfDays} ({breakdownRow.halfDays * 0.5} paid days)
                </span>
              </div>
              <div className="flex justify-between">
                <span>Approved Paid Leaves</span>
                <span className="font-semibold text-emerald-600">
                  {breakdownRow.paidLeaveDays} days
                </span>
              </div>
              <div className="flex justify-between">
                <span>Sundays + School Holidays (No Deduction)</span>
                <span className="font-semibold text-emerald-600">
                  {breakdownRow.sundaysCount} Sun + {breakdownRow.schoolHolidaysCount} Hol ({breakdownRow.paidNonWorkingDays} unique days)
                </span>
              </div>
              <div className="pt-1.5 border-t border-slate-200 dark:border-slate-800 flex justify-between font-bold">
                <span>Total Paid Days</span>
                <span className="text-blue-600">
                  {computedPaidDays} / {breakdownRow.daysInMonth} days
                </span>
              </div>
              <div className="flex justify-between font-bold">
                <span>
                  Earned Salary ({computedPaidDays} × ₹{breakdownRow.perDayRate.toFixed(2)})
                </span>
                <span className="text-slate-900 dark:text-white">
                  ₹{computedEarned.toLocaleString("en-IN")}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-rose-200 dark:border-rose-900/40 bg-rose-50/40 dark:bg-rose-950/20 p-3 space-y-1.5">
              <p className="font-bold text-[11px] uppercase tracking-wider text-rose-600 mb-1">
                Unpaid / Deductions & Net Payable
              </p>
              <div className="flex justify-between">
                <span>
                  Marked Absent ({breakdownRow.absentDays}d) + Half-Day Cut ({breakdownRow.halfDays * 0.5}d) + Unmarked ({computedUnmarked}d)
                </span>
                <span className="font-semibold text-rose-600">
                  {computedUnpaidDays} unpaid days
                </span>
              </div>
              <div className="flex justify-between">
                <span>Unpaid / Absence Reduction</span>
                <span className="font-bold text-rose-600">
                  -₹{computedReduction.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Advance Salary Recovery</span>
                <span className="font-bold text-amber-600">
                  -₹{breakdownRow.advanceDeduction.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="pt-2 border-t border-rose-200 dark:border-rose-800 flex justify-between text-sm font-extrabold">
                <span>Net Payable ({formatMonthLabel(selectedMonth)})</span>
                <span className="text-emerald-600">
                  ₹{computedNet.toLocaleString("en-IN")}
                </span>
              </div>
            </div>
          </div>
          );
        })()}
      </Modal>

      {/* Add School Holiday Modal */}
      <Modal
        isOpen={isHolidayModalOpen}
        onClose={() => setIsHolidayModalOpen(false)}
        title="Declare School Holiday"
      >
        <div className="space-y-4">
          <Input
            label="Holiday Date"
            type="date"
            value={holidayDate}
            onChange={(e) => setHolidayDate(e.target.value)}
          />
          <Input
            label="Holiday Name"
            value={holidayName}
            onChange={(e) => setHolidayName(e.target.value)}
            placeholder="e.g. Republic Day / Winter Break"
          />
          <Select
            label="Holiday Type"
            value={holidayType}
            onChange={(e) => setHolidayType(e.target.value)}
            options={[
              { value: "SCHOOL_HOLIDAY", label: "School Holiday" },
              { value: "PUBLIC_HOLIDAY", label: "Public / Gazetted Holiday" },
              { value: "FESTIVAL", label: "Festival Holiday" },
            ]}
          />
          <p className="text-[11px] text-slate-500">
            Declared school holidays are automatically excluded from salary deductions for all
            staff members.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setIsHolidayModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void handleAddHoliday()} isLoading={isSavingHoliday}>
              Save Holiday
            </Button>
          </div>
        </div>
      </Modal>

      {/* 5-Month Salary Statement Modal */}
      <Modal
        isOpen={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title={`5-Month Salary Statement — ${historyStaff?.name || ""} (${historyStaff?.employeeId || ""})`}
        size="xl"
      >
        {historyLoading ? (
          <div className="py-10 text-center text-xs text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
            Loading 5-month backend payroll statement...
          </div>
        ) : (
          <div className="space-y-4 text-xs">
            {historyStaff && (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">
                    {historyStaff.name} • {historyStaff.designation}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {historyStaff.employeeId} • {historyStaff.department}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] uppercase font-bold text-slate-500">Fixed Base Salary</p>
                  <p className="text-sm font-extrabold text-blue-600">
                    ₹{historyStaff.baseSalary.toLocaleString("en-IN")}/month
                  </p>
                </div>
              </div>
            )}

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-3">Month (Days)</th>
                    <th className="py-2.5 px-3">Per-Day Rate</th>
                    <th className="py-2.5 px-3">Attendance & Holidays</th>
                    <th className="py-2.5 px-3 text-right">Absence Cut</th>
                    <th className="py-2.5 px-3 text-right">Advance Cut</th>
                    <th className="py-2.5 px-3 text-right">Net Payable</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {historyRows.map((h) => (
                    <tr key={h.month} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/30">
                      <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">
                        {formatMonthLabel(h.month)}{" "}
                        <span className="text-[10px] font-normal text-slate-500">
                          ({h.daysInMonth}d)
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-blue-600">
                        ₹{Number(h.perDayRate || 0).toFixed(2)}/d
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex flex-wrap gap-1">
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                            P:{(h.presentDays || 0) + (h.lateDays || 0)}
                          </span>
                          {(h.halfDays || 0) > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-700">
                              HD:{h.halfDays}
                            </span>
                          )}
                          {(h.paidLeaveDays || 0) > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-700">
                              PL:{h.paidLeaveDays}
                            </span>
                          )}
                          <span className="px-1.5 py-0.5 rounded bg-slate-500/10 text-slate-600 dark:text-slate-300">
                            Hol:{h.schoolHolidaysCount}+Sun:{h.sundaysCount}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-700">
                            A:{h.absentDays}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right text-rose-600 font-medium">
                        {h.absenceDeduction > 0
                          ? `-₹${h.absenceDeduction.toLocaleString("en-IN")} (${h.deductibleDays}d)`
                          : "₹0"}
                      </td>
                      <td className="py-2.5 px-3 text-right text-amber-600 font-medium">
                        {h.advanceDeduction > 0
                          ? `-₹${h.advanceDeduction.toLocaleString("en-IN")}`
                          : "₹0"}
                      </td>
                      <td className="py-2.5 px-3 text-right font-extrabold text-emerald-600">
                        ₹{Number(h.netPayable || 0).toLocaleString("en-IN")}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-full text-[10px] font-bold",
                            h.isPaid
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                              : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                          )}
                        >
                          {h.isPaid ? "Paid" : "Pending"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="text-[11px] text-slate-500">
              Formula: <span className="font-mono">Per-Day Rate = Base Salary ÷ Calendar Days in Month</span>.
              Sundays, School Holidays (Hol), and Paid Leaves (PL) carry zero deduction. Only Unpaid
              Absents (A) and Half-Days (0.5d) + scheduled Advance Recovery are deducted.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
};
