"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Users,
  Bell,
  Printer,
  Loader2,
  User,
  MessageCircle,
  Copy,
  FileSpreadsheet,
  Download,
  FileText,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { FeesErpNav } from "./FeesErpNav";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";

interface StudentOpt {
  id: string;
  admissionNo: string;
  name: string;
  rollNo: string;
  familyId: string;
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

interface FeeLedgerItem {
  id: string;
  studentId: string;
  month: string;
  amount: number;
  status: string;
}

interface CarryForwardItem {
  id: string;
  studentId: string;
  amount: number;
  status?: string;
}

export const DemandBillView: React.FC = () => {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"standard" | "sibling">("standard");
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [classFilter, setClassFilter] = useState("ALL");
  const [sectionFilter, setSectionFilter] = useState("ALL");
  const [printSetting, setPrintSetting] = useState("4");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [students, setStudents] = useState<StudentOpt[]>([]);
  const [classes, setClasses] = useState<ClassOpt[]>([]);
  const [ledger, setLedger] = useState<FeeLedgerItem[]>([]);
  const [carryForwards, setCarryForwards] = useState<CarryForwardItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isNotifying, setIsNotifying] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/school/fees/bootstrap", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      setStudents(Array.isArray(json?.students) ? json.students : []);
      setClasses(Array.isArray(json?.classes) ? json.classes : []);
      setLedger(Array.isArray(json?.studentFeeLedger) ? json.studentFeeLedger : []);
      setCarryForwards(Array.isArray(json?.carryForwards) ? json.carryForwards : []);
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

  const monthLabel = useMemo(() => {
    if (!month) return "";
    const [y, m] = month.split("-");
    const names = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    const idx = Number(m) - 1;
    return idx >= 0 && idx < 12 ? `${names[idx]} ${y}` : month;
  }, [month]);

  const standardRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .filter((s) => {
        if (classFilter !== "ALL" && s.className !== classFilter) return false;
        if (sectionFilter !== "ALL" && s.sectionName !== sectionFilter) return false;
        if (q) {
          const hay = `${s.admissionNo} ${s.rollNo} ${s.name} ${s.className} ${s.sectionName} ${s.fatherName} ${s.guardianMobile}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map((s) => {
        const items = ledger.filter((f) => f.studentId === s.id);
        const pending = items.filter((f) => f.status !== "Paid");
        const paid = items.filter((f) => f.status === "Paid");
        const totalPending = pending.reduce((sum, f) => sum + Number(f.amount || 0), 0);
        const totalPaid = paid.reduce((sum, f) => sum + Number(f.amount || 0), 0);
        const ledgerAmt = carryForwards
          .filter((c) => c.studentId === s.id && c.status !== "Paid")
          .reduce((sum, c) => sum + Number(c.amount || 0), 0);
        const dueMonths = Array.from(new Set(pending.map((p) => p.month)));
        const balance = totalPending + ledgerAmt;
        return {
          ...s,
          studentIds: [s.id],
          classLabel: `${s.className}-${s.sectionName}`,
          totalPending,
          totalPaid,
          ledgerAmt,
          balance,
          dueMonths,
        };
      });
  }, [students, ledger, carryForwards, classFilter, sectionFilter, search]);

  const siblingRows = useMemo(() => {
    const byFamily = new Map<string, typeof standardRows>();
    for (const r of standardRows) {
      const fKey = r.familyId || r.guardianMobile || r.id;
      const list = byFamily.get(fKey) || [];
      list.push(r);
      byFamily.set(fKey, list);
    }
    return Array.from(byFamily.entries()).map(([fKey, members]) => {
      const first = members[0];
      return {
        id: fKey,
        studentIds: members.map((m) => m.id),
        admissionNo: members.map((m) => m.admissionNo).join(", "),
        rollNo: members.map((m) => m.rollNo).join(", "),
        name: members.map((m) => m.name).join(" & "),
        classLabel: Array.from(new Set(members.map((m) => m.classLabel))).join(", "),
        fatherName: first.fatherName,
        guardianMobile: first.guardianMobile,
        dueMonths: Array.from(new Set(members.flatMap((m) => m.dueMonths))),
        totalPending: members.reduce((s, m) => s + m.totalPending, 0),
        totalPaid: members.reduce((s, m) => s + m.totalPaid, 0),
        ledgerAmt: members.reduce((s, m) => s + m.ledgerAmt, 0),
        balance: members.reduce((s, m) => s + m.balance, 0),
      };
    });
  }, [standardRows]);

  const activeRows = activeTab === "standard" ? standardRows : siblingRows;
  const totalPages = Math.max(1, Math.ceil(activeRows.length / pageSize));
  const pagedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return activeRows.slice(start, start + pageSize);
  }, [activeRows, page, pageSize]);

  const handleBulkNotify = async (targetIds: string[], sendEmail: boolean) => {
    if (targetIds.length === 0) {
      toast({ title: "No students to notify.", variant: "danger" });
      return;
    }
    setIsNotifying(true);
    try {
      const res = await fetch("/api/school/fees/demand-bill/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentIds: targetIds,
          month,
          sendEmail,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error("Failed");
      toast({
        title: `Sent Demand Bill alerts to ${json?.notifiedCount || targetIds.length} parent(s)!`,
        variant: "success",
      });
    } catch {
      toast({ title: "Could not send demand bill notifications", variant: "danger" });
    } finally {
      setIsNotifying(false);
    }
  };

  const handleWhatsAppRow = (row: (typeof activeRows)[number]) => {
    const cleanPhone = (row.guardianMobile || "").replace(/\D/g, "");
    const phone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const msg = `Dear ${row.fatherName || "Parent"},\nFee Demand Bill for *${row.name}* (${row.classLabel}) - ${monthLabel}:\nDue Amount: ₹${row.balance.toFixed(2)}\nDue Months: ${row.dueMonths.join(", ") || "Clear"}\nPlease pay at the earliest.`;
    if (!phone) {
      toast({ title: `No mobile number found for ${row.name}`, variant: "danger" });
      return;
    }
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  const handleBulkWhatsApp = () => {
    const targets =
      selectedIds.length > 0
        ? activeRows.filter((r) => selectedIds.includes(r.id))
        : activeRows;
    const firstWithMobile = targets.find((r) => (r.guardianMobile || "").replace(/\D/g, "").length >= 10);
    if (!firstWithMobile) {
      toast({ title: "No valid mobile numbers in selected list.", variant: "danger" });
      return;
    }
    handleWhatsAppRow(firstWithMobile);
    toast({
      title: `Opened WhatsApp for ${firstWithMobile.name} (${targets.length} selected).`,
      variant: "success",
    });
  };

  const handleCopy = async () => {
    const text = [
      ["Adm No", "Roll No", "Student", "Class", "Father Name", "Mobile", "Due Months", "Amount", "Paid", "Ledger Amt", "Balance"].join("\t"),
      ...activeRows.map((r) =>
        [
          r.admissionNo,
          r.rollNo,
          r.name,
          r.classLabel,
          r.fatherName,
          r.guardianMobile,
          r.dueMonths.join(", ") || "Clear",
          r.totalPending.toFixed(2),
          r.totalPaid.toFixed(2),
          r.ledgerAmt.toFixed(2),
          r.balance.toFixed(2),
        ].join("\t")
      ),
    ].join("\n");
    await navigator.clipboard?.writeText(text).catch(() => {});
    toast({ title: "Demand bill table copied to clipboard.", variant: "success" });
  };

  const handleExport = (ext: "csv" | "xls") => {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rowsCsv = [
      ["Adm No", "Roll No", "Student", "Class", "Father Name", "Mobile", "Due Months", "Amount", "Paid", "Ledger Amt", "Balance"].map(esc).join(","),
      ...activeRows.map((r) =>
        [
          r.admissionNo,
          r.rollNo,
          r.name,
          r.classLabel,
          r.fatherName,
          r.guardianMobile,
          r.dueMonths.join(", ") || "Clear",
          r.totalPending.toFixed(2),
          r.totalPaid.toFixed(2),
          r.ledgerAmt.toFixed(2),
          r.balance.toFixed(2),
        ]
          .map(esc)
          .join(",")
      ),
    ].join("\n");
    const blob = new Blob([rowsCsv], {
      type: ext === "xls" ? "application/vnd.ms-excel;charset=utf-8;" : "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `demand-bill-${month}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formatMonthChip = (mStr: string) => {
    const parts = mStr.split("-");
    if (parts.length === 2) {
      const mIdx = Number(parts[1]) - 1;
      const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      if (mIdx >= 0 && mIdx < 12) return names[mIdx];
    }
    return mStr;
  };

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Demand Bill Console"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Fees", href: "/finance/fees-configure" },
          { label: "Demand Bill" },
        ]}
        actions={
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1">
            <span className="text-[11px] font-bold text-amber-500">Print Setting:</span>
            <select
              value={printSetting}
              onChange={(e) => setPrintSetting(e.target.value)}
              className="cursor-pointer bg-transparent text-[11px] font-bold text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="1">1 Copy / Page</option>
              <option value="2">2 Copies / Page</option>
              <option value="4">4 Copies / Page</option>
            </select>
          </div>
        }
      />
      <FeesErpNav />

      {/* 2-Tab Toggle */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 shadow-sm">
        <button
          type="button"
          onClick={() => {
            setActiveTab("standard");
            setPage(1);
            setSelectedIds([]);
          }}
          className={cn(
            "cursor-pointer flex items-center justify-center gap-2 py-2.5 rounded-lg font-bold uppercase tracking-wide transition-all",
            activeTab === "standard"
              ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm"
              : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          )}
        >
          <User className="h-3.5 w-3.5" /> Standard Demand Bill
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab("sibling");
            setPage(1);
            setSelectedIds([]);
          }}
          className={cn(
            "cursor-pointer flex items-center justify-center gap-2 py-2.5 rounded-lg font-bold uppercase tracking-wide transition-all",
            activeTab === "sibling"
              ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm"
              : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          )}
        >
          <Users className="h-3.5 w-3.5" /> Sibling Demand Bill
        </button>
      </div>

      {/* Filters & Bulk Actions */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                Class
              </label>
              <select
                value={classFilter}
                onChange={(e) => {
                  setClassFilter(e.target.value);
                  setSectionFilter("ALL");
                  setPage(1);
                }}
                className="cursor-pointer w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-medium outline-none"
              >
                <option value="ALL">All Classes</option>
                {classOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                Section
              </label>
              <select
                value={sectionFilter}
                onChange={(e) => {
                  setSectionFilter(e.target.value);
                  setPage(1);
                }}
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
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                Month
              </label>
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-medium outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <Button
              size="sm"
              onClick={handleBulkWhatsApp}
              className="cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
              leftIcon={<MessageCircle className="h-3.5 w-3.5" />}
            >
              Send Bulk (WA)
            </Button>
            <Button
              size="sm"
              isLoading={isNotifying}
              onClick={() => {
                const targetStudentIds =
                  selectedIds.length > 0
                    ? activeRows
                        .filter((r) => selectedIds.includes(r.id))
                        .flatMap((r) => r.studentIds)
                    : activeRows.flatMap((r) => r.studentIds);
                void handleBulkNotify(targetStudentIds, true);
              }}
              className="cursor-pointer bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold"
              leftIcon={<Bell className="h-3.5 w-3.5" />}
            >
              Send Bulk (App)
            </Button>
            <Button
              size="sm"
              onClick={() => window.print()}
              className="cursor-pointer bg-indigo-500 hover:bg-indigo-600 text-white font-bold"
              leftIcon={<Printer className="h-3.5 w-3.5" />}
            >
              Print
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Demand List Table */}
      <Card className="overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
            {activeTab === "standard" ? "Standard Demand List" : "Sibling Demand List"} -{" "}
            <span className="text-indigo-600 dark:text-indigo-400">{monthLabel}</span>
          </div>
        </div>

        <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/40 dark:bg-slate-900/30">
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <span>Show</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="cursor-pointer h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold outline-none"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span>entries</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 font-medium">Search:</span>
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Name, Adm No, Mobile..."
                className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none w-44"
              />
            </div>
            <div className="flex items-center gap-1.5">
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
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase text-slate-500">
                <th className="py-3 px-3 w-9">
                  <input
                    type="checkbox"
                    checked={
                      pagedRows.length > 0 &&
                      pagedRows.every((r) => selectedIds.includes(r.id))
                    }
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedIds(pagedRows.map((r) => r.id));
                      } else {
                        setSelectedIds([]);
                      }
                    }}
                    className="cursor-pointer rounded border-slate-300"
                  />
                </th>
                <th className="py-3 px-3">Adm. No</th>
                <th className="py-3 px-3">Roll No</th>
                <th className="py-3 px-3">Student</th>
                <th className="py-3 px-3">Class</th>
                <th className="py-3 px-3">Father Name</th>
                <th className="py-3 px-3">Mobile</th>
                <th className="py-3 px-3">Due Months</th>
                <th className="py-3 px-3 text-right">Amount (₹)</th>
                <th className="py-3 px-3 text-right">Paid</th>
                <th className="py-3 px-3 text-right">Ledger Amt</th>
                <th className="py-3 px-3 text-right">Balance</th>
                <th className="py-3 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={13} className="py-10 text-center">
                    <OrbitLoader size="sm" label="loading" />
                  </td>
                </tr>
              ) : pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={13} className="py-10 text-center text-slate-400">
                    No demand bill records found.
                  </td>
                </tr>
              ) : (
                pagedRows.map((r) => (
                  <tr
                    key={r.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
                  >
                    <td className="py-2.5 px-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(r.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedIds((prev) => [...prev, r.id]);
                          } else {
                            setSelectedIds((prev) => prev.filter((id) => id !== r.id));
                          }
                        }}
                        className="cursor-pointer rounded border-slate-300"
                      />
                    </td>
                    <td className="py-2.5 px-3 font-mono">{r.admissionNo}</td>
                    <td className="py-2.5 px-3 font-mono">{r.rollNo}</td>
                    <td className="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-100">
                      {r.name}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="inline-flex rounded-full bg-sky-50 dark:bg-sky-950/40 border border-sky-200/70 dark:border-sky-800 px-2.5 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300 whitespace-nowrap">
                        {r.classLabel}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">{r.fatherName || "-"}</td>
                    <td className="py-2.5 px-3 font-mono">{r.guardianMobile || "-"}</td>
                    <td className="py-2.5 px-3">
                      {r.dueMonths.length > 0 ? (
                        <div className="flex flex-wrap gap-1 max-w-[180px]">
                          {r.dueMonths.map((mStr) => (
                            <span
                              key={mStr}
                              className="inline-flex rounded px-1.5 py-0.5 text-[10px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/60"
                            >
                              {formatMonthChip(mStr)}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="inline-flex rounded px-2 py-0.5 text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
                          Clear
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-800 dark:text-slate-100">
                      ₹{r.totalPending.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400">
                      ₹{r.totalPaid.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-amber-500 dark:text-amber-400">
                      ₹{r.ledgerAmt.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-2.5 px-3 text-right font-extrabold text-rose-600 dark:text-rose-400">
                      ₹{r.balance.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          title="Print Demand Bill"
                          aria-label="Print Demand Bill"
                          onClick={() => window.print()}
                          className="uiverse-pill-btn uiverse-pill-sm bg-indigo-600 hover:bg-indigo-700 text-white"
                        >
                          <span className="uiverse-pill-icon"><Printer className="h-3.5 w-3.5" /></span>
                          <span className="uiverse-pill-label">Print Bill</span>
                        </button>
                        <button
                          type="button"
                          title="Send WhatsApp"
                          aria-label="Send WhatsApp"
                          onClick={() => handleWhatsAppRow(r)}
                          className="uiverse-pill-btn uiverse-pill-sm bg-emerald-500 hover:bg-emerald-600 text-white"
                        >
                          <span className="uiverse-pill-icon"><MessageCircle className="h-3.5 w-3.5" /></span>
                          <span className="uiverse-pill-label">WhatsApp</span>
                        </button>
                        <button
                          type="button"
                          title="Send App & Email Notification"
                          aria-label="Send Notification"
                          disabled={isNotifying}
                          onClick={() => void handleBulkNotify(r.studentIds, true)}
                          className="uiverse-pill-btn uiverse-pill-sm bg-amber-400 hover:bg-amber-500 text-slate-900"
                        >
                          <span className="uiverse-pill-icon"><Bell className="h-3.5 w-3.5" /></span>
                          <span className="uiverse-pill-label">Notify</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
          <span>
            Showing {activeRows.length === 0 ? 0 : (page - 1) * pageSize + 1} to{" "}
            {Math.min(page * pageSize, activeRows.length)} of {activeRows.length} entries
          </span>
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="cursor-pointer px-3 py-1.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 font-semibold border-r border-slate-200 dark:border-slate-700"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="cursor-pointer px-3 py-1.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 font-semibold"
            >
              Next
            </button>
          </div>
        </div>
      </Card>
    </div>
  );
};
