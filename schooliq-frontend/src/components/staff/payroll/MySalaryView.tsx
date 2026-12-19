"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  IndianRupee,
  Printer,
  Loader2,
  CheckCircle2,
  Clock,
  MessageSquareWarning,
  CalendarDays,
} from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { getActiveAuthSession } from "@/services/masterAdminStore";

interface MyPayrollSlip {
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

export const MySalaryView: React.FC = () => {
  const { toast } = useToast();
  const sessionRole = String(getActiveAuthSession()?.user?.role || "").toUpperCase();
  const isAdminViewer = [
    "SCHOOL_ADMIN",
    "ADMIN",
    "PRINCIPAL",
    "PLATFORM_SUPER_ADMIN",
    "SUPER_ADMIN",
    "FEE_ACCOUNTANT",
  ].includes(sessionRole);
  const [selectedMonth, setSelectedMonth] = useState(() =>
    new Date().toISOString().slice(0, 7)
  );
  const [slip, setSlip] = useState<MyPayrollSlip | null>(null);
  const [historyRows, setHistoryRows] = useState<Array<MyPayrollSlip & { month: string }>>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Raise Salary Doubt modal (routes to School Admin /support inbox)
  const [isDoubtOpen, setIsDoubtOpen] = useState(false);
  const [doubtSubject, setDoubtSubject] = useState("");
  const [doubtMessage, setDoubtMessage] = useState("");
  const [doubtPriority, setDoubtPriority] = useState("NORMAL");
  const [isSubmittingDoubt, setIsSubmittingDoubt] = useState(false);

  const loadMySalary = useCallback(async (monthVal: string) => {
    setIsLoading(true);
    try {
      const [res, histRes] = await Promise.all([
        fetch(
          `/api/attendance/staff/payroll/me?month=${encodeURIComponent(monthVal)}`,
          { cache: "no-store" }
        ),
        fetch(
          `/api/attendance/staff/payroll/me/history?months=5&endMonth=${encodeURIComponent(monthVal)}`,
          { cache: "no-store" }
        ),
      ]);
      const json = await res.json().catch(() => ({}));
      const histJson = await histRes.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || "Could not load salary slip");
      }
      setSlip(json?.payroll || null);
      if (histRes.ok && Array.isArray(histJson?.history)) {
        setHistoryRows(histJson.history);
      }
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not load salary slip",
        variant: "danger",
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (isAdminViewer) {
      setIsLoading(false);
      return;
    }
    void loadMySalary(selectedMonth);
  }, [selectedMonth, loadMySalary, isAdminViewer]);

  const handleOpenDoubt = () => {
    setDoubtSubject(`Salary / Attendance Doubt (${selectedMonth})`);
    setDoubtMessage("");
    setDoubtPriority("NORMAL");
    setIsDoubtOpen(true);
  };

  const handleSubmitDoubt = async () => {
    if (!doubtSubject.trim() || !doubtMessage.trim()) {
      toast({ title: "Please describe your salary or attendance doubt.", variant: "danger" });
      return;
    }
    setIsSubmittingDoubt(true);
    try {
      const res = await fetch("/api/support/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: doubtSubject.trim(),
          message: doubtMessage.trim(),
          moduleKey: "teacher_payroll_doubt",
          priority: doubtPriority,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || "Could not send doubt to School Admin");
      }
      toast({
        title: "Your salary doubt has been sent to School Admin.",
        variant: "success",
      });
      setIsDoubtOpen(false);
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Failed to submit doubt",
        variant: "danger",
      });
    } finally {
      setIsSubmittingDoubt(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="My Salary & Payslip"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Staff & HR", href: "/staff" },
          { label: "My Salary" },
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
              onClick={handleOpenDoubt}
              leftIcon={<MessageSquareWarning className="h-3.5 w-3.5" />}
            >
              Raise Salary Doubt
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              leftIcon={<Printer className="h-3.5 w-3.5" />}
            >
              Print Payslip
            </Button>
          </div>
        }
      />

      {isAdminViewer ? (
        <Card className="max-w-xl">
          <CardContent className="p-6 space-y-3 text-xs">
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              Teacher-Only Payslip View
            </p>
            <p className="text-slate-600 dark:text-slate-300">
              This page (<span className="font-mono">/staff/my-salary</span>) is strictly for
              teachers and staff members to view their own monthly salary breakdown and raise salary
              doubts. As an Admin, please use the Staff Payroll Engine to manage all staff
              salaries.
            </p>
            <Link href="/staff/payroll">
              <Button size="sm">Open Staff Payroll Engine →</Button>
            </Link>
          </CardContent>
        </Card>
      ) : isLoading || !slip ? (
        <Card>
          <CardContent className="p-12 text-center text-slate-500 text-xs">
            <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
            Loading your payslip & attendance breakdown...
          </CardContent>
        </Card>
      ) : (
        <div className="max-w-3xl space-y-4">
          {/* Transparent Per-Day Formula Banner */}
          <Card className="border-blue-200 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/20">
            <CardContent className="p-4 flex items-start gap-3 text-xs">
              <CalendarDays className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold text-slate-900 dark:text-white">
                  Transparent Per-Day Calculation ({formatMonthLabel(selectedMonth)} — {slip.daysInMonth} Calendar Days)
                </p>
                <p className="text-slate-600 dark:text-slate-300">
                  Per-Day Rate = ₹{slip.baseSalary.toLocaleString("en-IN")} ÷ {slip.daysInMonth} days ={" "}
                  <span className="font-mono font-bold text-blue-700 dark:text-blue-400">
                    ₹{slip.perDayRate.toFixed(2)}/day
                  </span>
                  . Sundays ({slip.sundaysCount}), School Holidays ({slip.schoolHolidaysCount}), and
                  Approved Paid Leaves ({slip.paidLeaveDays}) have{" "}
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    zero deduction
                  </span>
                  .
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b border-slate-200 dark:border-slate-800 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">{slip.name}</CardTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  {slip.employeeId} • {slip.designation} • {slip.department} • Payslip for{" "}
                  {formatMonthLabel(selectedMonth)}
                </p>
              </div>
              {slip.isPaid ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Paid
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-700 dark:text-amber-400">
                  <Clock className="h-3.5 w-3.5" /> Processing
                </span>
              )}
            </CardHeader>

            <CardContent className="p-6 space-y-5 text-xs">
              {/* Attendance Summary Chips */}
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-2.5 border border-slate-200 dark:border-slate-800">
                  <p className="text-[10px] font-bold uppercase text-slate-500">Present/Late</p>
                  <p className="text-base font-bold text-emerald-600 mt-0.5">
                    {slip.presentDays + slip.lateDays}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-2.5 border border-slate-200 dark:border-slate-800">
                  <p className="text-[10px] font-bold uppercase text-slate-500">Half-Days</p>
                  <p className="text-base font-bold text-amber-600 mt-0.5">{slip.halfDays}</p>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-2.5 border border-slate-200 dark:border-slate-800">
                  <p className="text-[10px] font-bold uppercase text-slate-500">Paid Leaves</p>
                  <p className="text-base font-bold text-blue-600 mt-0.5">{slip.paidLeaveDays}</p>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-2.5 border border-slate-200 dark:border-slate-800">
                  <p className="text-[10px] font-bold uppercase text-slate-500">Sundays</p>
                  <p className="text-base font-bold text-slate-700 dark:text-slate-200 mt-0.5">
                    {slip.sundaysCount}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-2.5 border border-slate-200 dark:border-slate-800">
                  <p className="text-[10px] font-bold uppercase text-slate-500">Holidays</p>
                  <p className="text-base font-bold text-slate-700 dark:text-slate-200 mt-0.5">
                    {slip.schoolHolidaysCount}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-2.5 border border-slate-200 dark:border-slate-800">
                  <p className="text-[10px] font-bold uppercase text-slate-500">Absent Cut</p>
                  <p className="text-base font-bold text-rose-600 mt-0.5">
                    {slip.deductibleDays}d
                  </p>
                </div>
              </div>

              {/* Earnings & Deductions Table */}
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="flex items-center justify-between p-3.5">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    Earned Salary ({slip.paidDays ?? slip.daysInMonth} Paid Days × ₹{slip.perDayRate.toFixed(2)})
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    ₹{(slip.earnedSalary ?? slip.netPayable).toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="flex items-center justify-between p-3.5">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    Unpaid / Absence Reduction ({slip.deductibleDays} days × ₹{slip.perDayRate.toFixed(2)})
                  </span>
                  <span className="font-bold text-rose-600">
                    -₹{slip.absenceDeduction.toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="flex items-center justify-between p-3.5">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    Advance Salary Recovery ({selectedMonth})
                  </span>
                  <span className="font-bold text-amber-600">
                    -₹{slip.advanceDeduction.toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="flex items-center justify-between p-4 bg-emerald-50/70 dark:bg-emerald-950/30">
                  <span className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <IndianRupee className="h-4 w-4 text-emerald-600" /> Net Payable Salary
                  </span>
                  <span className="text-xl font-extrabold text-emerald-600">
                    ₹{slip.netPayable.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500">
                <span>Have a question about your attendance or salary calculation?</span>
                <button
                  type="button"
                  onClick={handleOpenDoubt}
                  className="font-semibold text-blue-600 hover:underline"
                >
                  Raise Doubt to School Admin →
                </button>
              </div>
            </CardContent>
          </Card>

          {/* 5-Month Salary History Statement */}
          {historyRows.length > 0 && (
            <Card>
              <CardHeader className="border-b border-slate-200 dark:border-slate-800">
                <CardTitle className="text-sm">
                  5-Month Salary & Calculation Statement
                </CardTitle>
              </CardHeader>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-4">Month (Days)</th>
                      <th className="py-2.5 px-4">Per-Day Rate</th>
                      <th className="py-2.5 px-4">P / HD / PL / Hol / A</th>
                      <th className="py-2.5 px-4 text-right">Absence Cut</th>
                      <th className="py-2.5 px-4 text-right">Advance Cut</th>
                      <th className="py-2.5 px-4 text-right">Net Payable</th>
                      <th className="py-2.5 px-4 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {historyRows.map((h) => (
                      <tr key={h.month}>
                        <td className="py-2.5 px-4 font-bold">
                          {formatMonthLabel(h.month)} ({h.daysInMonth}d)
                        </td>
                        <td className="py-2.5 px-4 font-mono text-blue-600">
                          ₹{Number(h.perDayRate || 0).toFixed(2)}/d
                        </td>
                        <td className="py-2.5 px-4 text-[11px] text-slate-600 dark:text-slate-300">
                          P:{(h.presentDays || 0) + (h.lateDays || 0)} • HD:{h.halfDays || 0} • PL:
                          {h.paidLeaveDays || 0} • Hol:{h.schoolHolidaysCount || 0} • A:
                          {h.absentDays || 0}
                        </td>
                        <td className="py-2.5 px-4 text-right text-rose-600">
                          {h.absenceDeduction > 0
                            ? `-₹${h.absenceDeduction.toLocaleString("en-IN")}`
                            : "₹0"}
                        </td>
                        <td className="py-2.5 px-4 text-right text-amber-600">
                          {h.advanceDeduction > 0
                            ? `-₹${h.advanceDeduction.toLocaleString("en-IN")}`
                            : "₹0"}
                        </td>
                        <td className="py-2.5 px-4 text-right font-bold text-emerald-600">
                          ₹{Number(h.netPayable || 0).toLocaleString("en-IN")}
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          <span
                            className={
                              h.isPaid
                                ? "px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700"
                                : "px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700"
                            }
                          >
                            {h.isPaid ? "Paid" : "Processing"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Raise Salary Doubt Modal */}
      <Modal
        isOpen={isDoubtOpen}
        onClose={() => setIsDoubtOpen(false)}
        title="Raise Salary / Attendance Doubt"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            This message goes directly to your School Admin&apos;s Support Inbox for review.
          </p>
          <Input
            label="Subject"
            value={doubtSubject}
            onChange={(e) => setDoubtSubject(e.target.value)}
          />
          <Select
            label="Priority"
            value={doubtPriority}
            onChange={(e) => setDoubtPriority(e.target.value)}
            options={[
              { value: "NORMAL", label: "Normal" },
              { value: "HIGH", label: "High" },
            ]}
          />
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Describe Your Doubt
            </label>
            <textarea
              rows={4}
              value={doubtMessage}
              onChange={(e) => setDoubtMessage(e.target.value)}
              placeholder="e.g. I was present on 12th Dec via QR scan, please check my absent count..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setIsDoubtOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void handleSubmitDoubt()} isLoading={isSubmittingDoubt}>
              Send to School Admin
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
