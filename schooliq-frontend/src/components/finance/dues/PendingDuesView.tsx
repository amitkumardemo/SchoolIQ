"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Search,
  Bell,
  Phone,
  Send,
  CheckCircle2,
  Download,
  CreditCard,
  RefreshCw,
  Loader2,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { FinanceNav } from "@/components/finance/FinanceNav";
import { OrbitLoader } from "@/components/ui/OrbitLoader";

interface BootstrapStudent {
  id: string;
  admissionNo: string;
  name: string;
  rollNo: string;
  className: string;
  sectionName: string;
  fatherName: string;
  phone: string;
  email?: string;
}

interface LedgerEntry {
  id: string;
  studentId: string;
  headName?: string;
  month?: string;
  amount: number;
  dueDate?: string;
  status?: string;
}

interface PendingDueRow {
  id: string;
  studentId: string;
  admissionNo: string;
  studentName: string;
  rollNumber: string;
  className: string;
  sectionName: string;
  parentName: string;
  parentPhone: string;
  parentEmail: string;
  installmentTitle: string;
  month: string;
  dueDate: string;
  daysOverdue: number;
  defaulterSeverity: "High" | "Medium" | "Low";
  originalAmount: number;
  lateFeeApplied: number;
  totalDue: number;
}

export const PendingDuesView: React.FC = () => {
  const [dues, setDues] = useState<PendingDueRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedSeverity, setSelectedSeverity] = useState<string>("All");
  const [selectedClass, setSelectedClass] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDueForReminder, setSelectedDueForReminder] =
    useState<PendingDueRow | null>(null);
  const [reminderNote, setReminderNote] = useState("");
  const [sendingReminder, setSendingReminder] = useState(false);
  const [isReminderSent, setIsReminderSent] = useState(false);
  const [dispatchedCount, setDispatchedCount] = useState(0);

  const loadDues = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/school/fees/bootstrap", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.message || "Failed to load pending dues from backend.");
      }

      const students: BootstrapStudent[] = Array.isArray(data.students) ? data.students : [];
      const studentMap = new Map<string, BootstrapStudent>();
      for (const s of students) studentMap.set(s.id, s);

      const ledger: LedgerEntry[] = Array.isArray(data.studentFeeLedger)
        ? data.studentFeeLedger
        : [];
      const todayMs = new Date().setHours(0, 0, 0, 0);

      const pendingRows: PendingDueRow[] = ledger
        .filter((f) => String(f.status || "Pending").toLowerCase() !== "paid" && Number(f.amount || 0) > 0)
        .map((f) => {
          const st = studentMap.get(f.studentId);
          const dueStr = f.dueDate || (f.month ? `${f.month}-10` : new Date().toISOString().slice(0, 10));
          const dueMs = new Date(dueStr).setHours(0, 0, 0, 0);
          const daysOverdue =
            Number.isFinite(dueMs) && todayMs > dueMs
              ? Math.floor((todayMs - dueMs) / 86400000)
              : 0;
          const defaulterSeverity: "High" | "Medium" | "Low" =
            daysOverdue > 20 ? "High" : daysOverdue >= 10 ? "Medium" : "Low";
          const principal = Number(f.amount || 0);
          const lateFee = 0;

          return {
            id: f.id,
            studentId: f.studentId,
            admissionNo: st?.admissionNo || "—",
            studentName: st?.name || "Student",
            rollNumber: st?.rollNo || "—",
            className: st?.className || "Unassigned",
            sectionName: st?.sectionName || "A",
            parentName: st?.fatherName || "Parent / Guardian",
            parentPhone: st?.phone || "—",
            parentEmail: st?.email || "",
            installmentTitle: `${f.headName || "Tuition Fee"}${f.month ? ` (${f.month})` : ""}`,
            month: f.month || new Date().toISOString().slice(0, 7),
            dueDate: dueStr,
            daysOverdue,
            defaulterSeverity,
            originalAmount: principal,
            lateFeeApplied: lateFee,
            totalDue: principal + lateFee,
          };
        })
        .sort((a, b) => b.daysOverdue - a.daysOverdue);

      setDues(pendingRows);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load pending dues.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDues();
  }, [loadDues]);

  const formatINR = (val: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(val);

  const classOptions = useMemo(() => {
    const set = new Set<string>();
    dues.forEach((d) => set.add(d.className));
    return ["All", ...Array.from(set).sort()];
  }, [dues]);

  const filteredDues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dues.filter((item) => {
      const matchesSeverity =
        selectedSeverity === "All" || item.defaulterSeverity === selectedSeverity;
      const matchesClass =
        selectedClass === "All" || item.className === selectedClass;
      const matchesSearch =
        !q ||
        item.studentName.toLowerCase().includes(q) ||
        item.admissionNo.toLowerCase().includes(q) ||
        item.parentName.toLowerCase().includes(q) ||
        item.className.toLowerCase().includes(q) ||
        item.installmentTitle.toLowerCase().includes(q);
      return matchesSeverity && matchesClass && matchesSearch;
    });
  }, [dues, selectedSeverity, selectedClass, searchQuery]);

  const stats = useMemo(() => {
    const totalOutstanding = filteredDues.reduce((s, d) => s + d.totalDue, 0);
    const uniqueStudents = new Set(filteredDues.map((d) => d.studentId)).size;
    const criticalOverdue = filteredDues
      .filter((d) => d.daysOverdue > 15)
      .reduce((s, d) => s + d.totalDue, 0);
    const criticalCount = filteredDues.filter((d) => d.daysOverdue > 15).length;
    return { totalOutstanding, uniqueStudents, criticalOverdue, criticalCount };
  }, [filteredDues]);

  const handleOpenReminder = (due: PendingDueRow) => {
    setSelectedDueForReminder(due);
    setIsReminderSent(false);
    setReminderNote(
      `Dear ${due.parentName}, this is a fee reminder for ${due.studentName} (${due.className}-${due.sectionName}). Outstanding installment: ${due.installmentTitle} of ${formatINR(due.totalDue)} (Due: ${due.dueDate}). Please clear the dues via the Parent Portal or school fee counter.`
    );
  };

  const handleSendReminder = async () => {
    if (!selectedDueForReminder) return;
    setSendingReminder(true);
    try {
      const res = await fetch("/api/school/fees/demand-bill/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentIds: [selectedDueForReminder.studentId],
          month: selectedDueForReminder.month,
          sendEmail: true,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d?.message || "Failed to send reminder.");
      }
      setDispatchedCount((c) => c + 1);
      setIsReminderSent(true);
      setTimeout(() => {
        setSelectedDueForReminder(null);
        setIsReminderSent(false);
      }, 1200);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to dispatch reminder.");
    } finally {
      setSendingReminder(false);
    }
  };

  const handleExportCsv = () => {
    const header = [
      "Admission No",
      "Student Name",
      "Class",
      "Section",
      "Parent Name",
      "Parent Phone",
      "Installment",
      "Due Date",
      "Overdue Days",
      "Total Due",
    ];
    const rows = filteredDues.map((d) => [
      d.admissionNo,
      d.studentName,
      d.className,
      d.sectionName,
      d.parentName,
      d.parentPhone,
      d.installmentTitle,
      d.dueDate,
      String(d.daysOverdue),
      String(d.totalDue),
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pending-dues-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pending Dues & Defaulter Tracking"
        subtitle="Live student fee ledger dues, aging brackets, and parental fee reminder dispatches."
        breadcrumbs={[
          { label: "Finance", href: "/finance" },
          { label: "Pending Dues" },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadDues()}
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />}
            >
              Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Export Defaulter CSV"
              onClick={handleExportCsv}
              leftIcon={<Download className="w-4 h-4" />}
            />
          </div>
        }
      />

      <FinanceNav />

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* KPI Stats Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border border-slate-200/80 bg-white shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Outstanding Dues
            </span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 font-mono">
            {formatINR(stats.totalOutstanding)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {stats.uniqueStudents} students across {filteredDues.length} pending fee entries
          </div>
        </Card>

        <Card className="border border-rose-200 bg-rose-50/40 shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-700 uppercase tracking-wider">
              Critical Overdue (&gt;15 Days)
            </span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-700 font-mono">
            {formatINR(stats.criticalOverdue)}
          </div>
          <div className="text-[11px] text-rose-600/90 mt-0.5">
            {stats.criticalCount} overdue installments requiring immediate follow-up
          </div>
        </Card>

        <Card className="border border-blue-200 bg-blue-50/40 shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-blue-700 uppercase tracking-wider">
              Session Reminders Sent
            </span>
            <Bell className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-blue-700">
            {dispatchedCount} Dispatches
          </div>
          <div className="text-[11px] text-blue-600/90 mt-0.5">
            Parent Portal notifications & email alerts via backend
          </div>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <Card className="border border-slate-200/80 bg-white shadow-xs">
        <CardContent className="p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Defaulter Severity
              </label>
              <select
                value={selectedSeverity}
                onChange={(e) => setSelectedSeverity(e.target.value)}
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-medium text-slate-800 bg-white"
              >
                <option value="All">All Severities</option>
                <option value="High">High Severity (&gt;20 days overdue)</option>
                <option value="Medium">Medium Severity (10-20 days)</option>
                <option value="Low">Low Severity (&lt;10 days)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Class Filter
              </label>
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-medium text-slate-800 bg-white"
              >
                {classOptions.map((c) => (
                  <option key={c} value={c}>
                    {c === "All" ? "All Classes" : c}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Search Students
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Student name, admission number, parent name, or class..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-8 pl-8 pr-2.5 rounded-md border border-slate-300 text-slate-800 bg-white placeholder:text-slate-400"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Dues Table */}
      <Card className="border border-slate-200/80 bg-white shadow-xs overflow-hidden">
        <CardHeader className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/50 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600" />
            <CardTitle className="text-sm font-semibold text-slate-900">
              Outstanding Dues Roster
            </CardTitle>
            <span className="text-xs bg-rose-100 text-rose-800 font-bold px-2 py-0.5 rounded-full">
              {filteredDues.length} Records
            </span>
          </div>
          <div className="text-xs text-slate-500">
            Synced live with Assign Fees & Fees Receipt
          </div>
        </CardHeader>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/80 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Adm No</th>
                <th className="py-3 px-4">Student & Class</th>
                <th className="py-3 px-4">Parent Details</th>
                <th className="py-3 px-4">Installment</th>
                <th className="py-3 px-4">Due Date</th>
                <th className="py-3 px-4">Overdue Days</th>
                <th className="py-3 px-4">Principal Due</th>
                <th className="py-3 px-4 text-rose-700">Total Payable</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-6 text-center text-slate-500">
                    <OrbitLoader size="sm" label="loading" />
                  </td>
                </tr>
              ) : filteredDues.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-500">
                    No pending dues found. Assign fees via{" "}
                    <Link href="/finance/assign-fees" className="text-blue-600 font-semibold underline">
                      Assign Fees
                    </Link>{" "}
                    to generate student fee dues.
                  </td>
                </tr>
              ) : (
                filteredDues.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900">
                      {item.admissionNo}
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{item.studentName}</div>
                      <div className="text-[11px] text-slate-400">
                        Roll #{item.rollNumber} • {item.className}-{item.sectionName}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="text-slate-800 font-medium">{item.parentName}</div>
                      <div className="text-[11px] text-slate-500 font-mono flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-400" />
                        {item.parentPhone}
                      </div>
                    </td>

                    <td className="py-3 px-4 font-medium text-slate-700">
                      {item.installmentTitle}
                    </td>

                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                      {item.dueDate}
                    </td>

                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                          item.daysOverdue > 20
                            ? "bg-rose-100 text-rose-800"
                            : item.daysOverdue >= 10
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {item.daysOverdue} days
                      </span>
                    </td>

                    <td className="py-3 px-4 font-mono font-semibold text-slate-800">
                      {formatINR(item.originalAmount)}
                    </td>

                    <td className="py-3 px-4 font-mono font-extrabold text-rose-700">
                      {formatINR(item.totalDue)}
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenReminder(item)}
                          className="uiverse-pill-btn uiverse-pill-sm bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200"
                          title="Send Overdue Notice"
                          aria-label="Send Overdue Notice"
                        >
                          <span className="uiverse-pill-icon"><Bell className="w-3.5 h-3.5" /></span>
                          <span className="uiverse-pill-label">Notice</span>
                        </button>
                        <Link
                          href="/finance/fees-receipt"
                          title="Pay Fees"
                          aria-label="Pay Fees"
                          className="uiverse-pill-btn uiverse-pill-sm bg-blue-600 text-white hover:bg-blue-700"
                        >
                          <span className="uiverse-pill-icon"><CreditCard className="w-3.5 h-3.5" /></span>
                          <span className="uiverse-pill-label">Pay</span>
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Reminder Preview Modal */}
      <Modal
        isOpen={Boolean(selectedDueForReminder)}
        onClose={() => setSelectedDueForReminder(null)}
        title="Fee Overdue Reminder Preview"
        size="md"
      >
        {selectedDueForReminder && (
          <div className="space-y-4 text-xs">
            {isReminderSent ? (
              <div className="p-6 text-center space-y-2">
                <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                <h4 className="font-bold text-sm text-slate-900">
                  Reminder Sent & Logged to Backend
                </h4>
                <p className="text-xs text-slate-500">
                  Official notice dispatched to {selectedDueForReminder.parentName}.
                </p>
              </div>
            ) : (
              <>
                <p className="text-slate-600">
                  Dispatching official overdue notice for{" "}
                  <strong>{selectedDueForReminder.studentName}</strong> (
                  {selectedDueForReminder.className}-{selectedDueForReminder.sectionName}).
                </p>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                  <div className="flex justify-between font-semibold text-slate-800">
                    <span>Outstanding Total:</span>
                    <span className="text-rose-700 font-mono font-bold">
                      {formatINR(selectedDueForReminder.totalDue)}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Recipient: {selectedDueForReminder.parentName} ({selectedDueForReminder.parentPhone})
                    {selectedDueForReminder.parentEmail ? ` • ${selectedDueForReminder.parentEmail}` : ""}
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Notice Message
                  </label>
                  <textarea
                    rows={4}
                    value={reminderNote}
                    onChange={(e) => setReminderNote(e.target.value)}
                    className="w-full p-2.5 rounded-md border border-slate-300 text-slate-800 bg-white"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedDueForReminder(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    disabled={sendingReminder}
                    onClick={() => void handleSendReminder()}
                    leftIcon={
                      sendingReminder ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )
                    }
                  >
                    {sendingReminder ? "Sending..." : "Send Reminder"}
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
