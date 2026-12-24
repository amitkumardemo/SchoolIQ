"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Receipt,
  FileText,
  Users,
  TrendingUp,
  Printer,
  Loader2,
  CheckCircle2,
  GraduationCap,
  CreditCard,
  User,
  Monitor,
  Layers,
  UserCheck,
  Phone,
  Hash,
  Search,
  Calculator,
  Tag,
  Percent,
  Clock,
  History,
  MessageSquare,
  Scale,
  Settings,
  X,
  Banknote,
  Filter,
  RotateCcw,
  Copy,
  FileSpreadsheet,
  Download,
  Check,
  Hourglass,
  MessageCircle,
} from "lucide-react";
import { openPrintableFeeReceipt } from "@/lib/printFeeReceipt";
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
  title: string;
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

interface ReceiptItem {
  id: string;
  receiptNo: string;
  studentId: string;
  studentName: string;
  className: string;
  rollNo: string;
  familyId: string;
  month: string;
  total: number;
  paidAmount: number;
  discount: number;
  balance: number;
  mode: string;
  date: string;
  isSibling?: boolean;
  siblingsLabel?: string;
  reverted?: boolean;
}

export const FeesReceiptConsoleView: React.FC = () => {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"receipt" | "report" | "sibling" | "siblingReport">(
    "receipt"
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isCollecting, setIsCollecting] = useState(false);

  const [students, setStudents] = useState<StudentOpt[]>([]);
  const [classes, setClasses] = useState<ClassOpt[]>([]);
  const [ledger, setLedger] = useState<FeeLedgerItem[]>([]);
  const [carryForwards, setCarryForwards] = useState<CarryForwardItem[]>([]);
  const [receipts, setReceipts] = useState<ReceiptItem[]>([]);

  // 7-field Find & Select Student filters
  const [admQuery, setAdmQuery] = useState("");
  const [nameQuery, setNameQuery] = useState("");
  const [classFilter, setClassFilter] = useState("ALL");
  const [sectionFilter, setSectionFilter] = useState("ALL");
  const [fatherQuery, setFatherQuery] = useState("");
  const [mobileQuery, setMobileQuery] = useState("");
  const [rollQuery, setRollQuery] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [selectedFeeIds, setSelectedFeeIds] = useState<string[]>([]);

  // Adjustments & Payment Terminal
  const [discountAmt, setDiscountAmt] = useState("");
  const [lateFine, setLateFine] = useState("");
  const [prevDuesOverride, setPrevDuesOverride] = useState<string | null>(null);
  const [amountReceived, setAmountReceived] = useState("");
  const [paymentMode, setPaymentMode] = useState("Cash");
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [printOrientation, setPrintOrientation] = useState<"portrait" | "landscape">("portrait");
  const [remarks, setRemarks] = useState("");

  // Receipt Settings Modal
  const [showSettings, setShowSettings] = useState(false);
  const [autoPrint, setAutoPrint] = useState(false);

  // Sibling Search
  const [familyQuery, setFamilyQuery] = useState("");

  // Fees Report Filters & Pagination
  const [reportClassFilter, setReportClassFilter] = useState("ALL");
  const [reportFromDate, setReportFromDate] = useState("");
  const [reportToDate, setReportToDate] = useState("");
  const [reportQuickSearch, setReportQuickSearch] = useState("");
  const [appliedReportFilters, setAppliedReportFilters] = useState({
    classFilter: "ALL",
    fromDate: "",
    toDate: "",
    quickSearch: "",
  });
  const [reportTableSearch, setReportTableSearch] = useState("");
  const [reportPage, setReportPage] = useState(1);
  const [selectedReceiptIds, setSelectedReceiptIds] = useState<string[]>([]);
  const [isRevertingId, setIsRevertingId] = useState<string | null>(null);
  const pageSize = 15;

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/school/fees/bootstrap", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      setStudents(Array.isArray(json?.students) ? json.students : []);
      setClasses(Array.isArray(json?.classes) ? json.classes : []);
      setLedger(Array.isArray(json?.studentFeeLedger) ? json.studentFeeLedger : []);
      setCarryForwards(Array.isArray(json?.carryForwards) ? json.carryForwards : []);
      setReceipts(Array.isArray(json?.receipts) ? json.receipts : []);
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
      if (cls && cls.sections.length > 0) return cls.sections.map((sec) => sec.name);
      return Array.from(
        new Set(
          students
            .filter((s) => s.className === classFilter)
            .map((s) => s.sectionName)
            .filter(Boolean)
        )
      );
    }
    const fromClasses = classes.flatMap((c) => c.sections.map((sec) => sec.name));
    if (fromClasses.length > 0) return Array.from(new Set(fromClasses));
    return Array.from(new Set(students.map((s) => s.sectionName).filter(Boolean)));
  }, [classes, students, classFilter]);

  const hasAnyFilter = Boolean(
    admQuery.trim() ||
      nameQuery.trim() ||
      classFilter !== "ALL" ||
      sectionFilter !== "ALL" ||
      fatherQuery.trim() ||
      mobileQuery.trim() ||
      rollQuery.trim()
  );

  const matchedStudents = useMemo(() => {
    return students.filter((s) => {
      const okAdm = !admQuery.trim() || s.admissionNo.toLowerCase().includes(admQuery.trim().toLowerCase());
      const okName = !nameQuery.trim() || s.name.toLowerCase().includes(nameQuery.trim().toLowerCase());
      const okCls = classFilter === "ALL" || s.className === classFilter;
      const okSec = sectionFilter === "ALL" || s.sectionName === sectionFilter;
      const okFather =
        !fatherQuery.trim() || s.fatherName.toLowerCase().includes(fatherQuery.trim().toLowerCase());
      const okMobile =
        !mobileQuery.trim() || s.guardianMobile.toLowerCase().includes(mobileQuery.trim().toLowerCase());
      const okRoll = !rollQuery.trim() || s.rollNo.toLowerCase().includes(rollQuery.trim().toLowerCase());
      return okAdm && okName && okCls && okSec && okFather && okMobile && okRoll;
    });
  }, [students, admQuery, nameQuery, classFilter, sectionFilter, fatherQuery, mobileQuery, rollQuery]);

  const activeStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) || null,
    [students, selectedStudentId]
  );

  const studentDues = useMemo(() => {
    if (!activeStudent) return [];
    return ledger.filter((f) => f.studentId === activeStudent.id && f.status !== "Paid");
  }, [ledger, activeStudent]);

  // Select all pending dues by default when activeStudent changes
  useEffect(() => {
    setSelectedFeeIds(studentDues.map((d) => d.id));
    setPrevDuesOverride(null);
  }, [activeStudent?.id, studentDues]);

  const calculatedPrevDues = useMemo(() => {
    if (!activeStudent) return 0;
    return carryForwards
      .filter((c) => c.studentId === activeStudent.id && c.status !== "Paid")
      .reduce((sum, c) => sum + Number(c.amount || 0), 0);
  }, [carryForwards, activeStudent]);

  const prevDues = prevDuesOverride !== null ? Number(prevDuesOverride) || 0 : calculatedPrevDues;

  const selectedDues = useMemo(
    () => studentDues.filter((d) => selectedFeeIds.includes(d.id)),
    [studentDues, selectedFeeIds]
  );

  const totalHeads = useMemo(
    () => selectedDues.reduce((s, f) => s + Number(f.amount || 0), 0),
    [selectedDues]
  );

  const netPayable = Math.max(
    0,
    totalHeads + prevDues - (Number(discountAmt) || 0) + (Number(lateFine) || 0)
  );
  const parsedReceived = amountReceived === "" ? 0 : Number(amountReceived) || 0;
  const effectivePaid = parsedReceived > 0 ? parsedReceived : netPayable;
  const balanceLeft = Math.max(0, netPayable - parsedReceived);

  const clearStudentSelection = () => {
    setSelectedStudentId("");
    setAdmQuery("");
    setNameQuery("");
    setClassFilter("ALL");
    setSectionFilter("ALL");
    setFatherQuery("");
    setMobileQuery("");
    setRollQuery("");
    setAmountReceived("");
    setDiscountAmt("0");
    setLateFine("0");
    setPrevDuesOverride(null);
    setRemarks("");
  };

  const handleSelectStudent = (stu: StudentOpt) => {
    setSelectedStudentId(stu.id);
    setAdmQuery(stu.admissionNo);
    setNameQuery(stu.name);
    setClassFilter(stu.className || "ALL");
    setSectionFilter(stu.sectionName || "ALL");
    setFatherQuery(stu.fatherName || "");
    setMobileQuery(stu.guardianMobile || "");
    setRollQuery(stu.rollNo || "");
  };

  const handleCollect = async (isSibling = false) => {
    if (!activeStudent) {
      toast({ title: "Please search and select a student first.", variant: "danger" });
      return;
    }
    if (effectivePaid <= 0) {
      toast({ title: "Enter Amount Received > 0.", variant: "danger" });
      return;
    }
    setIsCollecting(true);
    try {
      const res = await fetch("/api/school/fees/receipts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: activeStudent.id,
          studentName: activeStudent.name,
          admissionNo: activeStudent.admissionNo,
          className: `${activeStudent.className}-${activeStudent.sectionName}`,
          rollNo: activeStudent.rollNo,
          familyId: activeStudent.familyId,
          totalHeads: totalHeads + prevDues || effectivePaid,
          discount: Number(discountAmt) || 0,
          lateFine: Number(lateFine) || 0,
          amountPaid: effectivePaid,
          paymentMode,
          paymentDate,
          remarks,
          feeIds: selectedDues.map((d) => d.id),
          isSibling,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed");
      const receipt = json?.receipt;
      toast({
        title: `Receipt ${receipt?.receiptNo || ""} collected & Parent notified!`,
        variant: "success",
      });
      setAmountReceived("");
      setRemarks("");
      await loadData();
      if (receipt) {
        void openPrintableFeeReceipt({
          receiptNo: receipt.receiptNo,
          date: receipt.date || paymentDate,
          mode: receipt.mode || paymentMode,
          studentName: activeStudent.name,
          admissionNo: activeStudent.admissionNo,
          className: `${activeStudent.className} - ${activeStudent.sectionName}`,
          rollNo: activeStudent.rollNo,
          mobile: activeStudent.guardianMobile,
          fatherName: activeStudent.fatherName,
          months: receipt.month,
          items:
            selectedDues.length > 0
              ? selectedDues.map((d) => ({ title: d.title, amount: Number(d.amount || 0) }))
              : [{ title: "SCHOOL FEES", amount: effectivePaid }],
          totalApplied: Number(receipt.total || effectivePaid),
          discount: Number(receipt.discount || 0),
          paidAmount: Number(receipt.paidAmount || effectivePaid),
          balance: Number(receipt.balance || 0),
          orientation: printOrientation,
        });
      }
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not collect fee",
        variant: "danger",
      });
    } finally {
      setIsCollecting(false);
    }
  };

  const filteredReceipts = useMemo(() => {
    const base = receipts.filter((r) => !r.reverted && (activeTab === "report" || r.isSibling));
    const q = (appliedReportFilters.quickSearch || "").trim().toLowerCase();
    const tq = reportTableSearch.trim().toLowerCase();
    return base.filter((r) => {
      if (appliedReportFilters.classFilter !== "ALL") {
        const cls = (r.className || "").split("-")[0]?.trim();
        if (cls !== appliedReportFilters.classFilter && r.className !== appliedReportFilters.classFilter) {
          return false;
        }
      }
      if (appliedReportFilters.fromDate && r.date < appliedReportFilters.fromDate) return false;
      if (appliedReportFilters.toDate && r.date > appliedReportFilters.toDate) return false;
      if (q) {
        const hay = `${r.receiptNo} ${r.studentName} ${r.className} ${r.rollNo} ${r.mode} ${r.month}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (tq) {
        const hay = `${r.receiptNo} ${r.studentName} ${r.className} ${r.rollNo} ${r.mode} ${r.month}`.toLowerCase();
        if (!hay.includes(tq)) return false;
      }
      return true;
    });
  }, [receipts, activeTab, appliedReportFilters, reportTableSearch]);

  const totalReportPages = Math.max(1, Math.ceil(filteredReceipts.length / pageSize));
  const pagedReceipts = useMemo(() => {
    const start = (reportPage - 1) * pageSize;
    return filteredReceipts.slice(start, start + pageSize);
  }, [filteredReceipts, reportPage]);

  const reportStats = useMemo(() => {
    return {
      billed: filteredReceipts.reduce((s, r) => s + Number(r.total || 0), 0),
      collected: filteredReceipts.reduce((s, r) => s + Number(r.paidAmount || 0), 0),
      discounts: filteredReceipts.reduce((s, r) => s + Number(r.discount || 0), 0),
      outstanding: filteredReceipts.reduce((s, r) => s + Number(r.balance || 0), 0),
    };
  }, [filteredReceipts]);

  const handleApplyReportFilter = () => {
    setAppliedReportFilters({
      classFilter: reportClassFilter,
      fromDate: reportFromDate,
      toDate: reportToDate,
      quickSearch: reportQuickSearch,
    });
    setReportPage(1);
  };

  const handleResetReportFilter = () => {
    setReportClassFilter("ALL");
    setReportFromDate("");
    setReportToDate("");
    setReportQuickSearch("");
    setReportTableSearch("");
    setAppliedReportFilters({ classFilter: "ALL", fromDate: "", toDate: "", quickSearch: "" });
    setReportPage(1);
  };

  const handleCopyRegister = async () => {
    const rows = [
      ["#", "Receipt No", "Class", "Roll No", "Student", "Month", "Total", "Paid Amt", "Discount", "Balance Amt", "Mode", "Date"].join("\t"),
      ...filteredReceipts.map((r, idx) =>
        [
          idx + 1,
          r.receiptNo,
          r.className,
          r.rollNo,
          r.studentName,
          r.month,
          r.total,
          r.paidAmount,
          r.discount,
          r.balance,
          r.mode,
          r.date,
        ].join("\t")
      ),
    ].join("\n");
    await navigator.clipboard?.writeText(rows).catch(() => {});
    toast({ title: "Receipt register copied to clipboard.", variant: "success" });
  };

  const handleDownloadCsv = (ext: "csv" | "xls") => {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      ["#", "Receipt No", "Class", "Roll No", "Student", "Month", "Total", "Paid Amt", "Discount", "Balance Amt", "Mode", "Date"].map(esc).join(","),
      ...filteredReceipts.map((r, idx) =>
        [
          idx + 1,
          r.receiptNo,
          r.className,
          r.rollNo,
          r.studentName,
          r.month,
          r.total,
          r.paidAmount,
          r.discount,
          r.balance,
          r.mode,
          r.date,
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
    a.download = `fees-register-${new Date().toISOString().slice(0, 10)}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRevertReceipt = async (receiptId: string, receiptNo: string) => {
    setIsRevertingId(receiptId);
    try {
      const res = await fetch("/api/school/fees/revert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ receiptId, reason: "Reverted from Fees Report" }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed to revert receipt");
      toast({ title: `Receipt ${receiptNo} reverted.`, variant: "success" });
      await loadData();
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not revert receipt",
        variant: "danger",
      });
    } finally {
      setIsRevertingId(null);
    }
  };

  const siblingGroups = useMemo(() => {
    const q = familyQuery.trim().toLowerCase();
    if (!q) return [];
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.familyId.toLowerCase().includes(q) ||
        s.guardianMobile.includes(q)
    );
  }, [students, familyQuery]);

  const inputGroupClass =
    "flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 overflow-hidden focus-within:ring-2 focus-within:ring-indigo-500/30 focus-within:border-indigo-500 transition-all";
  const prefixClass =
    "flex items-center justify-center w-8 h-9 bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 text-slate-400 shrink-0";

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Fees Receipt Console"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Fees", href: "/finance/fees-configure" },
          { label: "Fees Receipt" },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowSettings(true)}
              leftIcon={<Settings className="h-3.5 w-3.5" />}
            >
              Receipt Settings
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              leftIcon={<Printer className="h-3.5 w-3.5" />}
            >
              Print Receipt
            </Button>
          </div>
        }
      />
      <FeesErpNav />

      {/* 4 Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 shadow-sm">
        {[
          { id: "receipt", label: "Fees Receipt", icon: Receipt },
          { id: "report", label: "Fees Report", icon: FileText },
          { id: "sibling", label: "Sibling Fees", icon: Users },
          { id: "siblingReport", label: "Sibling Fees Report", icon: TrendingUp },
        ].map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as typeof activeTab)}
              className={cn(
                "cursor-pointer flex items-center gap-1.5 px-4 py-2 rounded-lg font-bold transition-all",
                active
                  ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <Card className="p-10 flex items-center justify-center">
          <OrbitLoader size="sm" label="loading" />
        </Card>
      ) : (
        <>
          {activeTab === "receipt" && (
            <div className="space-y-4">
              {/* Card 1: Find & Select Student */}
              <Card>
                <CardContent className="p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-slate-100 dark:border-slate-800/80">
                    <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-100">
                      <GraduationCap className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                      <span>Find &amp; Select Student</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {activeStudent && (
                        <button
                          type="button"
                          onClick={clearStudentSelection}
                          className="cursor-pointer inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40"
                        >
                          <span>
                            Selected: {activeStudent.name} ({activeStudent.admissionNo})
                          </span>
                          <X className="h-3 w-3" />
                        </button>
                      )}
                      <span className="inline-flex items-center rounded-full bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800 px-2.5 py-0.5 text-[10px] font-bold text-indigo-600 dark:text-indigo-300">
                        Instant Live Search
                      </span>
                    </div>
                  </div>

                  {/* 7-field filter grid matching reference */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Admission No
                      </label>
                      <div className={inputGroupClass}>
                        <span className={prefixClass}>
                          <CreditCard className="h-3.5 w-3.5" />
                        </span>
                        <input
                          type="text"
                          value={admQuery}
                          onChange={(e) => {
                            setAdmQuery(e.target.value);
                            if (selectedStudentId) setSelectedStudentId("");
                          }}
                          placeholder="e.g. 1024"
                          className="w-full h-9 px-2.5 bg-transparent outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Student Name
                      </label>
                      <div className={inputGroupClass}>
                        <span className={prefixClass}>
                          <User className="h-3.5 w-3.5" />
                        </span>
                        <input
                          type="text"
                          value={nameQuery}
                          onChange={(e) => {
                            setNameQuery(e.target.value);
                            if (selectedStudentId) setSelectedStudentId("");
                          }}
                          placeholder="Search name..."
                          className="w-full h-9 px-2.5 bg-transparent outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Class
                      </label>
                      <div className={inputGroupClass}>
                        <span className={prefixClass}>
                          <Monitor className="h-3.5 w-3.5" />
                        </span>
                        <select
                          value={classFilter}
                          onChange={(e) => {
                            setClassFilter(e.target.value);
                            setSectionFilter("ALL");
                            if (selectedStudentId) setSelectedStudentId("");
                          }}
                          className="cursor-pointer w-full h-9 px-2 bg-transparent outline-none text-slate-800 dark:text-slate-100 dark:bg-slate-950 font-medium"
                        >
                          <option value="ALL">All Classes</option>
                          {classOptions.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Section
                      </label>
                      <div className={inputGroupClass}>
                        <span className={prefixClass}>
                          <Layers className="h-3.5 w-3.5" />
                        </span>
                        <select
                          value={sectionFilter}
                          onChange={(e) => {
                            setSectionFilter(e.target.value);
                            if (selectedStudentId) setSelectedStudentId("");
                          }}
                          className="cursor-pointer w-full h-9 px-2 bg-transparent outline-none text-slate-800 dark:text-slate-100 dark:bg-slate-950 font-medium"
                        >
                          <option value="ALL">All</option>
                          {sectionOptions.map((sec) => (
                            <option key={sec} value={sec}>
                              {sec}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Father Name
                      </label>
                      <div className={inputGroupClass}>
                        <span className={prefixClass}>
                          <UserCheck className="h-3.5 w-3.5" />
                        </span>
                        <input
                          type="text"
                          value={fatherQuery}
                          onChange={(e) => {
                            setFatherQuery(e.target.value);
                            if (selectedStudentId) setSelectedStudentId("");
                          }}
                          placeholder="Father name..."
                          className="w-full h-9 px-2.5 bg-transparent outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Mobile Number
                      </label>
                      <div className={inputGroupClass}>
                        <span className={prefixClass}>
                          <Phone className="h-3.5 w-3.5" />
                        </span>
                        <input
                          type="text"
                          value={mobileQuery}
                          onChange={(e) => {
                            setMobileQuery(e.target.value);
                            if (selectedStudentId) setSelectedStudentId("");
                          }}
                          placeholder="Mobile no..."
                          className="w-full h-9 px-2.5 bg-transparent outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Roll No
                      </label>
                      <div className={inputGroupClass}>
                        <span className={prefixClass}>
                          <Hash className="h-3.5 w-3.5" />
                        </span>
                        <input
                          type="text"
                          value={rollQuery}
                          onChange={(e) => {
                            setRollQuery(e.target.value);
                            if (selectedStudentId) setSelectedStudentId("");
                          }}
                          placeholder="Roll"
                          className="w-full h-9 px-2.5 bg-transparent outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Live Student Results Picker when searching and no student locked in */}
                  {hasAnyFilter && !activeStudent && (
                    <div className="rounded-lg border border-indigo-200/80 dark:border-indigo-800/60 bg-indigo-50/40 dark:bg-indigo-950/20 p-2.5">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                          Matching Students ({matchedStudents.length})
                        </span>
                        <button
                          type="button"
                          onClick={clearStudentSelection}
                          className="cursor-pointer text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                        >
                          Clear Filters
                        </button>
                      </div>
                      {matchedStudents.length === 0 ? (
                        <p className="text-[11px] text-slate-500 py-1">
                          No matching students found for the current filters.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-44 overflow-y-auto">
                          {matchedStudents.slice(0, 12).map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => handleSelectStudent(s)}
                              className="cursor-pointer text-left rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 hover:border-indigo-400 dark:hover:border-indigo-600 transition-colors"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-slate-800 dark:text-slate-100 truncate">
                                  {s.name}
                                </span>
                                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                  {s.admissionNo}
                                </span>
                              </div>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                                {s.className}-{s.sectionName} • Roll {s.rollNo} •{" "}
                                {s.fatherName ? `S/o ${s.fatherName} • ` : ""}
                                {s.guardianMobile}
                              </p>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Card 2: Fee Heads & Applicable Dues */}
              <Card className="overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-100">
                    <Layers className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                    <span>Fee Heads &amp; Applicable Dues</span>
                  </div>
                  <span className="inline-flex items-center rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[10px] font-bold text-slate-500 dark:text-slate-300">
                    {activeStudent ? `${studentDues.length} Pending` : "Head-wise Dues"}
                  </span>
                </div>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-4">Fees Head</th>
                      <th className="py-2.5 px-4 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {!activeStudent ? (
                      <tr>
                        <td colSpan={2} className="py-8 text-center text-slate-400 dark:text-slate-500">
                          <Search className="h-3.5 w-3.5 inline mr-1.5 -mt-0.5" />
                          Search and select a student above to load their fees structure.
                        </td>
                      </tr>
                    ) : studentDues.length === 0 ? (
                      <tr>
                        <td colSpan={2} className="py-7 text-center text-slate-400 dark:text-slate-500">
                          No pending assigned fee heads for {activeStudent.name}. You can still
                          collect a custom payment below.
                        </td>
                      </tr>
                    ) : (
                      studentDues.map((d) => {
                        const checked = selectedFeeIds.includes(d.id);
                        return (
                          <tr
                            key={d.id}
                            className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
                          >
                            <td className="py-2.5 px-4">
                              <label className="cursor-pointer inline-flex items-center gap-2.5 font-semibold text-slate-800 dark:text-slate-100">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setSelectedFeeIds((prev) => [...prev, d.id]);
                                    } else {
                                      setSelectedFeeIds((prev) => prev.filter((id) => id !== d.id));
                                    }
                                  }}
                                  className="cursor-pointer rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                />
                                <span>{d.title}</span>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-300">
                                  {d.month}
                                </span>
                              </label>
                            </td>
                            <td className="py-2.5 px-4 text-right font-bold text-slate-800 dark:text-slate-100">
                              ₹{Number(d.amount || 0).toLocaleString("en-IN")}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </Card>

              {/* Bottom 2-Column Grid: Adjustments & Payment Collection Terminal */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Left Card: Fee Adjustments & Breakdown */}
                <Card>
                  <CardContent className="p-4 space-y-3.5">
                    <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-slate-800/80">
                      <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-100">
                        <Calculator className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                        <span>Fee Adjustments &amp; Breakdown</span>
                      </div>
                      <span className="inline-flex items-center rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[10px] font-bold text-slate-500 dark:text-slate-300">
                        Summary
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                          Total Fee Heads (₹)
                        </label>
                        <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 overflow-hidden">
                          <span className={prefixClass}>
                            <Tag className="h-3.5 w-3.5" />
                          </span>
                          <input
                            type="number"
                            readOnly
                            value={totalHeads}
                            className="w-full h-9 px-2.5 bg-transparent font-bold text-slate-800 dark:text-slate-100 outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-1">
                          Discount Amount (₹)
                        </label>
                        <div className={inputGroupClass}>
                          <span className={cn(prefixClass, "text-emerald-500")}>
                            <Percent className="h-3.5 w-3.5" />
                          </span>
                          <input
                            type="number"
                            min={0}
                            value={discountAmt}
                            placeholder="0"
                            onChange={(e) => setDiscountAmt(e.target.value)}
                            className="w-full h-9 px-2.5 bg-transparent font-semibold text-emerald-600 dark:text-emerald-400 outline-none placeholder:text-slate-400"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                          Late Fine / Extra (₹)
                        </label>
                        <div className={inputGroupClass}>
                          <span className={cn(prefixClass, "text-amber-500")}>
                            <Clock className="h-3.5 w-3.5" />
                          </span>
                          <input
                            type="number"
                            min={0}
                            value={lateFine}
                            placeholder="0"
                            onChange={(e) => setLateFine(e.target.value)}
                            className="w-full h-9 px-2.5 bg-transparent font-semibold text-slate-800 dark:text-slate-100 outline-none placeholder:text-slate-400"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                          Ledger / Prev Dues (₹)
                        </label>
                        <div className={inputGroupClass}>
                          <span className={cn(prefixClass, "text-rose-500")}>
                            <History className="h-3.5 w-3.5" />
                          </span>
                          <input
                            type="number"
                            min={0}
                            value={
                              prevDuesOverride !== null
                                ? prevDuesOverride
                                : calculatedPrevDues > 0
                                  ? String(calculatedPrevDues)
                                  : ""
                            }
                            placeholder="0"
                            onChange={(e) => setPrevDuesOverride(e.target.value)}
                            className="w-full h-9 px-2.5 bg-transparent font-semibold text-slate-800 dark:text-slate-100 outline-none placeholder:text-slate-400"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Remarks / Transaction Note
                      </label>
                      <div className={inputGroupClass}>
                        <span className={prefixClass}>
                          <MessageSquare className="h-3.5 w-3.5" />
                        </span>
                        <input
                          type="text"
                          value={remarks}
                          onChange={(e) => setRemarks(e.target.value)}
                          placeholder="Optional transaction note or bank reference..."
                          className="w-full h-9 px-2.5 bg-transparent outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Right Card: Payment Collection Terminal */}
                <Card>
                  <CardContent className="p-4 space-y-3.5">
                    <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-slate-800/80">
                      <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-100">
                        <Banknote className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                        <span>Payment Collection Terminal</span>
                      </div>
                      <span className="inline-flex items-center rounded-full bg-indigo-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                        Ready
                      </span>
                    </div>

                    {/* Green Amount Received Box */}
                    <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/60 dark:bg-emerald-950/25 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                          <Banknote className="h-3.5 w-3.5" />
                          <span>Amount Received (₹) *</span>
                        </label>
                        <div className="flex items-center gap-1.5">
                          {netPayable > 0 && (
                            <button
                              type="button"
                              title={`Fill ₹${netPayable.toLocaleString("en-IN")}`}
                              aria-label="Fill Net Payable"
                              onClick={() => setAmountReceived(String(netPayable))}
                              className="uiverse-pill-btn uiverse-pill-sm bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50"
                            >
                              <span className="uiverse-pill-icon"><Banknote className="h-3.5 w-3.5" /></span>
                              <span className="uiverse-pill-label">
                                Fill ₹{netPayable.toLocaleString("en-IN")}
                              </span>
                            </button>
                          )}
                          <span className="inline-flex items-center rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            Cash In
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center rounded-lg border border-emerald-300/80 dark:border-emerald-800 bg-white dark:bg-slate-950 overflow-hidden">
                        <span className="flex items-center justify-center w-9 h-9 border-r border-emerald-200 dark:border-emerald-800 font-extrabold text-emerald-600 dark:text-emerald-400 text-sm">
                          ₹
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={amountReceived}
                          onChange={(e) => setAmountReceived(e.target.value)}
                          placeholder={
                            netPayable > 0 ? `Enter amount (Net: ₹${netPayable})` : "Enter amount..."
                          }
                          className="w-full h-9 px-3 bg-transparent font-extrabold text-sm text-emerald-700 dark:text-emerald-300 outline-none placeholder:text-slate-400 placeholder:font-medium"
                        />
                      </div>
                    </div>

                    {/* Balance Left */}
                    <div className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 px-3 py-2">
                      <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        <Scale className="h-3.5 w-3.5" />
                        <span>Balance Left (₹)</span>
                      </span>
                      <span className="font-extrabold text-rose-600 dark:text-rose-400">
                        ₹ {balanceLeft.toLocaleString("en-IN")}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                          Payment Date
                        </label>
                        <input
                          type="date"
                          value={paymentDate}
                          onChange={(e) => setPaymentDate(e.target.value)}
                          className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                          Payment Mode
                        </label>
                        <select
                          value={paymentMode}
                          onChange={(e) => setPaymentMode(e.target.value)}
                          className="cursor-pointer w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-semibold outline-none"
                        >
                          <option value="Cash">Cash</option>
                          <option value="UPI / QR">UPI / QR</option>
                          <option value="Bank Transfer">Bank Transfer</option>
                          <option value="Card">Card</option>
                          <option value="Cheque">Cheque</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Print Orientation
                      </label>
                      <select
                        value={printOrientation}
                        onChange={(e) =>
                          setPrintOrientation(e.target.value as "portrait" | "landscape")
                        }
                        className="cursor-pointer w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-medium outline-none"
                      >
                        <option value="portrait">Portrait Layout</option>
                        <option value="landscape">Landscape Layout</option>
                      </select>
                    </div>

                    <Button
                      className="cursor-pointer w-full h-10 bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-sm"
                      isLoading={isCollecting}
                      onClick={() => void handleCollect(false)}
                      leftIcon={<CheckCircle2 className="h-4 w-4" />}
                    >
                      Complete &amp; Print Receipt
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {(activeTab === "report" || activeTab === "siblingReport") && (
            <div className="space-y-4">
              {/* Filter Fees Register */}
              <Card>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-100 pb-1 border-b border-slate-100 dark:border-slate-800/80">
                    <Filter className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                    <span>
                      {activeTab === "siblingReport"
                        ? "Filter Sibling Fees Register"
                        : "Filter Fees Register"}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                    <div className="lg:col-span-2">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Class
                      </label>
                      <select
                        value={reportClassFilter}
                        onChange={(e) => setReportClassFilter(e.target.value)}
                        className="cursor-pointer w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-medium outline-none"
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
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        From Date
                      </label>
                      <input
                        type="date"
                        value={reportFromDate}
                        onChange={(e) => setReportFromDate(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 outline-none"
                      />
                    </div>

                    <div className="lg:col-span-2">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        To Date
                      </label>
                      <input
                        type="date"
                        value={reportToDate}
                        onChange={(e) => setReportToDate(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 outline-none"
                      />
                    </div>

                    <div className="lg:col-span-3">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Quick Search
                      </label>
                      <div className={inputGroupClass}>
                        <span className={prefixClass}>
                          <Search className="h-3.5 w-3.5" />
                        </span>
                        <input
                          type="text"
                          value={reportQuickSearch}
                          onChange={(e) => setReportQuickSearch(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleApplyReportFilter();
                          }}
                          placeholder="Student, receipt, mode..."
                          className="w-full h-9 px-2.5 bg-transparent outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
                        />
                      </div>
                    </div>

                    <div className="lg:col-span-3 flex items-center gap-2">
                      <Button
                        size="sm"
                        onClick={handleApplyReportFilter}
                        className="cursor-pointer flex-1 h-9 bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
                        leftIcon={<Search className="h-3.5 w-3.5" />}
                      >
                        Filter
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleResetReportFilter}
                        className="cursor-pointer h-9 border-rose-300 text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/30 font-bold"
                        leftIcon={<X className="h-3.5 w-3.5" />}
                      >
                        Reset
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* 4 KPI Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card>
                  <CardContent className="p-4 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Total Billed
                      </p>
                      <p className="text-lg font-extrabold text-slate-800 dark:text-slate-100 mt-1">
                        ₹{reportStats.billed.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                    <div className="h-9 w-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                      <FileText className="h-4 w-4" />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-4 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                        Total Collected
                      </p>
                      <p className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
                        ₹{reportStats.collected.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                    <div className="h-9 w-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                      <Check className="h-4 w-4" />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-4 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                        Total Discounts
                      </p>
                      <p className="text-lg font-extrabold text-sky-600 dark:text-sky-400 mt-1">
                        ₹{reportStats.discounts.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                    <div className="h-9 w-9 rounded-lg bg-sky-50 dark:bg-sky-950/40 flex items-center justify-center text-sky-600 dark:text-sky-400">
                      <Tag className="h-4 w-4" />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-4 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                        Total Outstanding
                      </p>
                      <p className="text-lg font-extrabold text-rose-600 dark:text-rose-400 mt-1">
                        ₹{reportStats.outstanding.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                    <div className="h-9 w-9 rounded-lg bg-rose-50 dark:bg-rose-950/40 flex items-center justify-center text-rose-600 dark:text-rose-400">
                      <Hourglass className="h-4 w-4" />
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Receipt Register Data */}
              <Card className="overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-100">
                    <Receipt className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                    <span>Receipt Register Data</span>
                  </div>
                  <span className="inline-flex items-center rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[10px] font-bold text-slate-500 dark:text-slate-300">
                    Live Records ({filteredReceipts.length})
                  </span>
                </div>

                {/* Search & Export Toolbar */}
                <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-end gap-2 bg-slate-50/40 dark:bg-slate-900/30">
                  <input
                    type="text"
                    value={reportTableSearch}
                    onChange={(e) => {
                      setReportTableSearch(e.target.value);
                      setReportPage(1);
                    }}
                    placeholder="Search..."
                    className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 outline-none w-48"
                  />
                  <button
                    type="button"
                    title="Copy"
                    aria-label="Copy"
                    onClick={() => void handleCopyRegister()}
                    className="uiverse-pill-btn uiverse-pill-sm bg-slate-500 hover:bg-slate-600 text-white"
                  >
                    <span className="uiverse-pill-icon"><Copy className="h-3.5 w-3.5" /></span>
                    <span className="uiverse-pill-label">Copy</span>
                  </button>
                  <button
                    type="button"
                    title="Excel"
                    aria-label="Excel"
                    onClick={() => handleDownloadCsv("xls")}
                    className="uiverse-pill-btn uiverse-pill-sm bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    <span className="uiverse-pill-icon"><FileSpreadsheet className="h-3.5 w-3.5" /></span>
                    <span className="uiverse-pill-label">Excel</span>
                  </button>
                  <button
                    type="button"
                    title="CSV"
                    aria-label="CSV"
                    onClick={() => handleDownloadCsv("csv")}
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
                        <th className="py-3 px-3 w-9">
                          <input
                            type="checkbox"
                            checked={
                              pagedReceipts.length > 0 &&
                              pagedReceipts.every((r) => selectedReceiptIds.includes(r.id))
                            }
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedReceiptIds(pagedReceipts.map((r) => r.id));
                              } else {
                                setSelectedReceiptIds([]);
                              }
                            }}
                            className="cursor-pointer rounded border-slate-300"
                          />
                        </th>
                        <th className="py-3 px-3">#</th>
                        <th className="py-3 px-3">Receipt No</th>
                        <th className="py-3 px-3">Class</th>
                        <th className="py-3 px-3">RollNo</th>
                        <th className="py-3 px-3">Student</th>
                        <th className="py-3 px-3">Month</th>
                        <th className="py-3 px-3 text-right">Total</th>
                        <th className="py-3 px-3 text-right">Paid Amt</th>
                        <th className="py-3 px-3 text-right">Discount</th>
                        <th className="py-3 px-3 text-right">Balance Amt</th>
                        <th className="py-3 px-3">Mode</th>
                        <th className="py-3 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {pagedReceipts.length === 0 ? (
                        <tr>
                          <td colSpan={13} className="py-8 text-center text-slate-400">
                            No data available in table
                          </td>
                        </tr>
                      ) : (
                        pagedReceipts.map((r, idx) => (
                          <tr
                            key={r.id}
                            className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
                          >
                            <td className="py-2.5 px-3">
                              <input
                                type="checkbox"
                                checked={selectedReceiptIds.includes(r.id)}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedReceiptIds((prev) => [...prev, r.id]);
                                  } else {
                                    setSelectedReceiptIds((prev) =>
                                      prev.filter((id) => id !== r.id)
                                    );
                                  }
                                }}
                                className="cursor-pointer rounded border-slate-300"
                              />
                            </td>
                            <td className="py-2.5 px-3 text-slate-500">
                              {(reportPage - 1) * pageSize + idx + 1}
                            </td>
                            <td className="py-2.5 px-3 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                              {r.receiptNo}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="inline-flex rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[10px] font-bold text-slate-700 dark:text-slate-200">
                                {r.className}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-mono">{r.rollNo || "-"}</td>
                            <td className="py-2.5 px-3 font-bold text-indigo-600 dark:text-indigo-400">
                              {r.studentName}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="inline-flex rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold">
                                {r.month}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold">
                              ₹{Number(r.total || 0).toLocaleString("en-IN")}
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400">
                              ₹{Number(r.paidAmount || 0).toLocaleString("en-IN")}
                            </td>
                            <td className="py-2.5 px-3 text-right text-sky-600 dark:text-sky-400">
                              ₹{Number(r.discount || 0).toLocaleString("en-IN")}
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-rose-600 dark:text-rose-400">
                              ₹{Number(r.balance || 0).toLocaleString("en-IN")}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="inline-flex rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-bold">
                                {r.mode}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  title="Print 2-Copy Receipt"
                                  aria-label="Print 2-Copy Receipt"
                                  onClick={() => {
                                    const stu = students.find((s) => s.id === r.studentId);
                                    void openPrintableFeeReceipt({
                                      receiptNo: r.receiptNo,
                                      date: r.date,
                                      mode: r.mode,
                                      studentName: r.studentName,
                                      admissionNo: stu?.admissionNo,
                                      className: r.className,
                                      rollNo: r.rollNo,
                                      mobile: stu?.guardianMobile,
                                      fatherName: stu?.fatherName,
                                      months: r.month,
                                      totalApplied: Number(r.total || r.paidAmount),
                                      discount: Number(r.discount || 0),
                                      paidAmount: Number(r.paidAmount || 0),
                                      balance: Number(r.balance || 0),
                                      orientation: printOrientation,
                                    });
                                  }}
                                  className="uiverse-pill-btn uiverse-pill-sm bg-indigo-600 hover:bg-indigo-700 text-white"
                                >
                                  <span className="uiverse-pill-icon"><Printer className="h-3.5 w-3.5" /></span>
                                  <span className="uiverse-pill-label">Print</span>
                                </button>
                                <button
                                  type="button"
                                  title="Send Receipt on WhatsApp"
                                  aria-label="Send Receipt on WhatsApp"
                                  onClick={() => {
                                    const stu = students.find((s) => s.id === r.studentId);
                                    const clean = (stu?.guardianMobile || "").replace(/\D/g, "");
                                    const phone = clean.length === 10 ? `91${clean}` : clean;
                                    if (!phone) {
                                      toast({ title: "No mobile number found.", variant: "danger" });
                                      return;
                                    }
                                    const msg = `Fee Receipt *${r.receiptNo}*\nStudent: *${r.studentName}* (${r.className})\nPaid: ₹${Number(r.paidAmount || 0).toFixed(2)}\nBalance: ₹${Number(r.balance || 0).toFixed(2)}\nMode: ${r.mode} | Date: ${r.date}`;
                                    window.open(
                                      `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`,
                                      "_blank"
                                    );
                                  }}
                                  className="uiverse-pill-btn uiverse-pill-sm bg-emerald-500 hover:bg-emerald-600 text-white"
                                >
                                  <span className="uiverse-pill-icon"><MessageCircle className="h-3.5 w-3.5" /></span>
                                  <span className="uiverse-pill-label">WhatsApp</span>
                                </button>
                                <button
                                  type="button"
                                  title="Revert Receipt"
                                  aria-label="Revert Receipt"
                                  disabled={isRevertingId === r.id}
                                  onClick={() => void handleRevertReceipt(r.id, r.receiptNo)}
                                  className="uiverse-pill-btn uiverse-pill-sm bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100"
                                >
                                  <span className="uiverse-pill-icon"><RotateCcw className="h-3.5 w-3.5" /></span>
                                  <span className="uiverse-pill-label">Revert</span>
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
                    Showing {filteredReceipts.length === 0 ? 0 : (reportPage - 1) * pageSize + 1} to{" "}
                    {Math.min(reportPage * pageSize, filteredReceipts.length)} of{" "}
                    {filteredReceipts.length} entries
                  </span>
                  <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                    <button
                      type="button"
                      disabled={reportPage <= 1}
                      onClick={() => setReportPage((p) => Math.max(1, p - 1))}
                      className="cursor-pointer px-3 py-1.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 font-semibold border-r border-slate-200 dark:border-slate-700"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={reportPage >= totalReportPages}
                      onClick={() => setReportPage((p) => Math.min(totalReportPages, p + 1))}
                      className="cursor-pointer px-3 py-1.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 font-semibold"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </Card>
            </div>
          )}

          {activeTab === "sibling" && (
            <Card>
              <CardContent className="p-4 space-y-3">
                <p className="font-bold">Find Family for Consolidated Sibling Fees</p>
                <input
                  type="text"
                  value={familyQuery}
                  onChange={(e) => setFamilyQuery(e.target.value)}
                  placeholder="Type Student Name, Family ID or Mobile Number..."
                  className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                {siblingGroups.length > 0 && (
                  <div className="space-y-2 pt-2">
                    {siblingGroups.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 p-3"
                      >
                        <div>
                          <p className="font-bold">{s.name}</p>
                          <p className="text-[11px] text-slate-500">
                            Family ID: {s.familyId} • {s.className}-{s.sectionName} •{" "}
                            {s.guardianMobile}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => {
                            handleSelectStudent(s);
                            setActiveTab("receipt");
                          }}
                        >
                          Collect Sibling Fee
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* Receipt Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                Receipt Print Settings
              </h3>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Default Print Orientation
                </label>
                <select
                  value={printOrientation}
                  onChange={(e) =>
                    setPrintOrientation(e.target.value as "portrait" | "landscape")
                  }
                  className="cursor-pointer w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="portrait">Portrait Layout</option>
                  <option value="landscape">Landscape Layout</option>
                </select>
              </div>
              <label className="cursor-pointer flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Auto-open Print Dialog after Receipt Generation
                </span>
                <input
                  type="checkbox"
                  checked={autoPrint}
                  onChange={(e) => setAutoPrint(e.target.checked)}
                  className="cursor-pointer rounded border-slate-300 text-indigo-600"
                />
              </label>
            </div>
            <div className="flex justify-end">
              <Button size="sm" onClick={() => setShowSettings(false)}>
                Done
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
