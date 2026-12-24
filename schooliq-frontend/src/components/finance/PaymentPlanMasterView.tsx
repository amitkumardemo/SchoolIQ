"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  RotateCcw,
  Copy,
  FileSpreadsheet,
  Download,
  FileText,
  Printer,
  Plus,
  Loader2,
  Pause,
  Play,
  Trash2,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { FeesErpNav } from "./FeesErpNav";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";

interface StudentOpt {
  id: string;
  admissionNo: string;
  name: string;
  className: string;
  sectionName: string;
  fatherName: string;
  guardianMobile: string;
}

interface ClassOpt {
  id: string;
  name: string;
  sections: { id: string; name: string }[];
}

interface SubscriptionItem {
  id: string;
  studentId: string;
  studentName: string;
  admissionNo: string;
  className: string;
  sectionName: string;
  totalDue: number;
  monthlyAmount: number;
  startDate: string;
  nextPayment: string;
  status: string;
  provider?: string;
}

export const PaymentPlanMasterView: React.FC = () => {
  const { toast } = useToast();
  const [subscriptions, setSubscriptions] = useState<SubscriptionItem[]>([]);
  const [students, setStudents] = useState<StudentOpt[]>([]);
  const [classes, setClasses] = useState<ClassOpt[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Filters
  const [classFilter, setClassFilter] = useState("ALL");
  const [sectionFilter, setSectionFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [applied, setApplied] = useState({
    classFilter: "ALL",
    sectionFilter: "ALL",
    fromDate: "",
    toDate: "",
  });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [form, setForm] = useState({
    studentId: "",
    totalDue: "12000",
    monthlyAmount: "2000",
    startDate: new Date().toISOString().slice(0, 10),
    nextPayment: new Date().toISOString().slice(0, 10),
    status: "Active",
  });

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/school/fees/bootstrap", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      setSubscriptions(Array.isArray(json?.subscriptions) ? json.subscriptions : []);
      setClasses(Array.isArray(json?.classes) ? json.classes : []);
      const stus: StudentOpt[] = Array.isArray(json?.students) ? json.students : [];
      setStudents(stus);
      setForm((prev) => ({ ...prev, studentId: prev.studentId || stus[0]?.id || "" }));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const classOptions = useMemo(() => {
    if (classes.length > 0) return classes.map((c) => c.name);
    return Array.from(new Set(students.map((s) => s.className).filter(Boolean)));
  }, [classes, students]);

  const sectionOptions = useMemo(() => {
    if (classFilter !== "ALL") {
      const cls = classes.find((c) => c.name === classFilter);
      if (cls && cls.sections.length > 0) return cls.sections.map((s) => s.name);
      return Array.from(
        new Set(
          students
            .filter((s) => s.className === classFilter)
            .map((s) => s.sectionName)
            .filter(Boolean)
        )
      );
    }
    const allSecs = classes.flatMap((c) => c.sections.map((s) => s.name));
    if (allSecs.length > 0) return Array.from(new Set(allSecs));
    return Array.from(new Set(students.map((s) => s.sectionName).filter(Boolean)));
  }, [classes, students, classFilter]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subscriptions.filter((sub) => {
      if (applied.classFilter !== "ALL" && sub.className !== applied.classFilter) return false;
      if (applied.sectionFilter !== "ALL" && sub.sectionName !== applied.sectionFilter) return false;
      if (applied.fromDate && sub.startDate < applied.fromDate) return false;
      if (applied.toDate && sub.startDate > applied.toDate) return false;
      if (q) {
        const hay = `${sub.studentName} ${sub.admissionNo} ${sub.className} ${sub.sectionName} ${sub.status}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [subscriptions, applied, search]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const pagedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, page]);

  const handleApplySearch = () => {
    setApplied({ classFilter, sectionFilter, fromDate, toDate });
    setPage(1);
  };

  const handleClear = () => {
    setClassFilter("ALL");
    setSectionFilter("ALL");
    setFromDate("");
    setToDate("");
    setSearch("");
    setApplied({ classFilter: "ALL", sectionFilter: "ALL", fromDate: "", toDate: "" });
    setPage(1);
  };

  const handleCreatePlan = async () => {
    const stu = students.find((s) => s.id === form.studentId);
    if (!stu || Number(form.monthlyAmount) <= 0) {
      toast({ title: "Select student and enter monthly amount > 0.", variant: "danger" });
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch("/api/school/fees/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: stu.id,
          studentName: stu.name,
          admissionNo: stu.admissionNo,
          className: stu.className,
          sectionName: stu.sectionName,
          totalDue: Number(form.totalDue || 0),
          monthlyAmount: Number(form.monthlyAmount || 0),
          startDate: form.startDate,
          nextPayment: form.nextPayment,
          status: form.status,
        }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: `Payment plan created for ${stu.name}!`, variant: "success" });
      setIsModalOpen(false);
      await loadData();
    } catch {
      toast({ title: "Could not save payment plan", variant: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async (sub: SubscriptionItem) => {
    const nextStatus = sub.status === "Active" ? "Paused" : "Active";
    try {
      const res = await fetch("/api/school/fees/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...sub, status: nextStatus }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: `Subscription ${nextStatus.toLowerCase()}.`, variant: "success" });
      await loadData();
    } catch {
      toast({ title: "Could not update status", variant: "danger" });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/school/fees/subscriptions/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Payment plan removed.", variant: "success" });
      await loadData();
    } catch {
      toast({ title: "Could not delete payment plan", variant: "danger" });
    }
  };

  const handleCopy = async () => {
    const text = [
      ["Student", "Adm No", "Class/Section", "Total Due", "Monthly Amount", "Start Date", "Next Payment", "Status"].join("\t"),
      ...filteredRows.map((r) =>
        [
          r.studentName,
          r.admissionNo,
          `${r.className} - ${r.sectionName}`,
          r.totalDue.toFixed(2),
          r.monthlyAmount.toFixed(2),
          r.startDate,
          r.nextPayment,
          r.status,
        ].join("\t")
      ),
    ].join("\n");
    await navigator.clipboard?.writeText(text).catch(() => {});
    toast({ title: "Payment plans copied to clipboard.", variant: "success" });
  };

  const handleExport = (ext: "csv" | "xls") => {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      ["Student", "Adm No", "Class/Section", "Total Due", "Monthly Amount", "Start Date", "Next Payment", "Status"]
        .map(esc)
        .join(","),
      ...filteredRows.map((r) =>
        [
          r.studentName,
          r.admissionNo,
          `${r.className} - ${r.sectionName}`,
          r.totalDue.toFixed(2),
          r.monthlyAmount.toFixed(2),
          r.startDate,
          r.nextPayment,
          r.status,
        ]
          .map(esc)
          .join(",")
      ),
    ].join("\n");
    const blob = new Blob([rows], {
      type: ext === "xls" ? "application/vnd.ms-excel;charset=utf-8;" : "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `payment-plan-master-${new Date().toISOString().slice(0, 10)}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Payment Plan Master"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Fees", href: "/finance/fees-configure" },
          { label: "Payment Plan Subscriptions" },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-amber-400 px-2.5 py-1 text-[10px] font-extrabold text-slate-900">
              Razorpay Auto
            </span>
            <Button
              size="sm"
              onClick={() => setIsModalOpen(true)}
              leftIcon={<Plus className="h-3.5 w-3.5" />}
            >
              Add Payment Plan
            </Button>
          </div>
        }
      />
      <FeesErpNav />

      {/* Filter Row */}
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
            <div className="lg:col-span-3">
              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                Class
              </label>
              <select
                value={classFilter}
                onChange={(e) => {
                  setClassFilter(e.target.value);
                  setSectionFilter("ALL");
                }}
                className="cursor-pointer w-full h-9 px-3 rounded-lg border border-indigo-300/80 dark:border-slate-700 bg-white dark:bg-slate-950 font-medium outline-none"
              >
                <option value="ALL">All Classes</option>
                {classOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                Section
              </label>
              <select
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                className="cursor-pointer w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-medium outline-none"
              >
                <option value="ALL">All Sections</option>
                {sectionOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                From
              </label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                To
              </label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
              />
            </div>

            <div className="lg:col-span-3 flex items-center gap-2">
              <Button
                size="sm"
                onClick={handleApplySearch}
                className="cursor-pointer flex-1 h-9 bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
                leftIcon={<Search className="h-3.5 w-3.5" />}
              >
                Search
              </Button>
              <Button
                size="sm"
                onClick={handleClear}
                className="cursor-pointer h-9 bg-rose-600 hover:bg-rose-700 text-white font-bold"
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              >
                Clear
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Table Card */}
      <Card className="overflow-hidden">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-end gap-2 bg-slate-50/40 dark:bg-slate-900/30">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">Search:</span>
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Student, Adm No..."
              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none w-44"
            />
          </div>
          <button
            type="button"
            title="Copy"
            aria-label="Copy"
            onClick={() => void handleCopy()}
            className="uiverse-pill-btn uiverse-pill-sm bg-indigo-500 hover:bg-indigo-600 text-white"
          >
            <span className="uiverse-pill-icon"><Copy className="h-3.5 w-3.5" /></span>
            <span className="uiverse-pill-label">Copy</span>
          </button>
          <button
            type="button"
            title="Excel"
            aria-label="Excel"
            onClick={() => handleExport("xls")}
            className="uiverse-pill-btn uiverse-pill-sm bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            <span className="uiverse-pill-icon"><FileSpreadsheet className="h-3.5 w-3.5" /></span>
            <span className="uiverse-pill-label">Excel</span>
          </button>
          <button
            type="button"
            title="CSV"
            aria-label="CSV"
            onClick={() => handleExport("csv")}
            className="uiverse-pill-btn uiverse-pill-sm bg-cyan-600 hover:bg-cyan-700 text-white"
          >
            <span className="uiverse-pill-icon"><Download className="h-3.5 w-3.5" /></span>
            <span className="uiverse-pill-label">CSV</span>
          </button>
          <button
            type="button"
            title="PDF"
            aria-label="PDF"
            onClick={() => window.print()}
            className="uiverse-pill-btn uiverse-pill-sm bg-rose-600 hover:bg-rose-700 text-white"
          >
            <span className="uiverse-pill-icon"><FileText className="h-3.5 w-3.5" /></span>
            <span className="uiverse-pill-label">PDF</span>
          </button>
          <button
            type="button"
            title="Print"
            aria-label="Print"
            onClick={() => window.print()}
            className="uiverse-pill-btn uiverse-pill-sm bg-amber-400 hover:bg-amber-500 text-slate-900"
          >
            <span className="uiverse-pill-icon"><Printer className="h-3.5 w-3.5" /></span>
            <span className="uiverse-pill-label">Print</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Student Details</th>
                <th className="py-3 px-4">Class/Section</th>
                <th className="py-3 px-4 text-right">Total Due</th>
                <th className="py-3 px-4 text-right">Monthly Amount</th>
                <th className="py-3 px-4">Start Date</th>
                <th className="py-3 px-4">Next Payment</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center">
                    <OrbitLoader size="sm" label="loading" />
                  </td>
                </tr>
              ) : pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    No data available in table
                  </td>
                </tr>
              ) : (
                pagedRows.map((r) => (
                  <tr
                    key={r.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
                  >
                    <td className="py-2.5 px-4">
                      <p className="font-bold text-slate-800 dark:text-slate-100">{r.studentName}</p>
                      <p className="text-[10px] text-slate-500 font-mono">Adm: {r.admissionNo}</p>
                    </td>
                    <td className="py-2.5 px-4 font-medium">
                      {r.className} / {r.sectionName}
                    </td>
                    <td className="py-2.5 px-4 text-right font-bold">
                      ₹{Number(r.totalDue || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-2.5 px-4 text-right font-bold text-indigo-600 dark:text-indigo-400">
                      ₹
                      {Number(r.monthlyAmount || 0).toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                      })}
                    </td>
                    <td className="py-2.5 px-4 font-mono">{r.startDate}</td>
                    <td className="py-2.5 px-4 font-mono">{r.nextPayment}</td>
                    <td className="py-2.5 px-4">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold",
                          r.status === "Active"
                            ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
                            : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300"
                        )}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          title={r.status === "Active" ? "Pause Plan" : "Resume Plan"}
                          aria-label={r.status === "Active" ? "Pause Plan" : "Resume Plan"}
                          onClick={() => void handleToggleStatus(r)}
                          className="uiverse-pill-btn uiverse-pill-sm bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 hover:bg-amber-100"
                        >
                          <span className="uiverse-pill-icon">
                            {r.status === "Active" ? (
                              <Pause className="h-3.5 w-3.5" />
                            ) : (
                              <Play className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <span className="uiverse-pill-label">
                            {r.status === "Active" ? "Pause" : "Resume"}
                          </span>
                        </button>
                        <button
                          type="button"
                          title="Delete Plan"
                          aria-label="Delete Plan"
                          onClick={() => void handleDelete(r.id)}
                          className="uiverse-pill-btn uiverse-pill-sm bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100"
                        >
                          <span className="uiverse-pill-icon"><Trash2 className="h-3.5 w-3.5" /></span>
                          <span className="uiverse-pill-label">Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
          <span>
            Showing {filteredRows.length === 0 ? 0 : (page - 1) * pageSize + 1} to{" "}
            {Math.min(page * pageSize, filteredRows.length)} of {filteredRows.length} entries
          </span>
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="cursor-pointer px-2.5 py-1.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 border-r border-slate-200 dark:border-slate-700"
            >
              <ChevronsLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="cursor-pointer px-2.5 py-1.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              <ChevronsRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </Card>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Add Student Payment Plan"
      >
        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
              Student
            </label>
            <select
              value={form.studentId}
              onChange={(e) => setForm({ ...form, studentId: e.target.value })}
              className="cursor-pointer w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.admissionNo} - {s.className}-{s.sectionName})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                Total Due (₹)
              </label>
              <input
                type="number"
                value={form.totalDue}
                onChange={(e) => setForm({ ...form, totalDue: e.target.value })}
                className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                Monthly Amount (₹)
              </label>
              <input
                type="number"
                value={form.monthlyAmount}
                onChange={(e) => setForm({ ...form, monthlyAmount: e.target.value })}
                className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                Next Payment
              </label>
              <input
                type="date"
                value={form.nextPayment}
                onChange={(e) => setForm({ ...form, nextPayment: e.target.value })}
                className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" isLoading={isSaving} onClick={() => void handleCreatePlan()}>
              Save Plan
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
