"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Loader2,
  Search,
  ListChecks,
  Copy,
  FileSpreadsheet,
  Download,
  FileText,
  Printer,
  ChevronRight,
  ChevronDown,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { FeesErpNav } from "./FeesErpNav";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";

interface DiscountItem {
  id: string;
  studentId?: string;
  admissionNo: string;
  studentName: string;
  className: string;
  rollNo: string;
  feeHead: string;
  discountType: string;
  amount: number;
  grantedBy?: string;
  createdAt?: string;
}

interface StudentOpt {
  id: string;
  admissionNo: string;
  name: string;
  className: string;
  sectionName: string;
  rollNo: string;
}

interface ClassOpt {
  id: string;
  name: string;
  sections: { id: string; name: string }[];
}

interface FeeHeadOpt {
  id: string;
  name: string;
}

interface GroupedStudentDiscount {
  key: string;
  admissionNo: string;
  studentName: string;
  className: string;
  sectionName: string;
  rollNo: string;
  items: DiscountItem[];
  totalDiscount: number;
}

export const DiscountFeesView: React.FC = () => {
  const { toast } = useToast();
  const [discounts, setDiscounts] = useState<DiscountItem[]>([]);
  const [students, setStudents] = useState<StudentOpt[]>([]);
  const [classes, setClasses] = useState<ClassOpt[]>([]);
  const [heads, setHeads] = useState<FeeHeadOpt[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Select Criteria Filters
  const [classFilter, setClassFilter] = useState("ALL");
  const [sectionFilter, setSectionFilter] = useState("ALL");
  const [planFilter, setPlanFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});

  const [form, setForm] = useState({
    studentId: "",
    feeHead: "TUITION FEE",
    discountType: "Assigned Discount",
    amount: "500",
  });

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/school/fees/bootstrap", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      setDiscounts(Array.isArray(json?.discounts) ? json.discounts : []);
      setClasses(Array.isArray(json?.classes) ? json.classes : []);
      setHeads(Array.isArray(json?.heads) ? json.heads : []);
      const stus: StudentOpt[] = Array.isArray(json?.students) ? json.students : [];
      setStudents(stus);
      setForm((prev) => ({
        ...prev,
        studentId: prev.studentId || stus[0]?.id || "",
        feeHead:
          Array.isArray(json?.heads) && json.heads.length > 0
            ? json.heads[0].name
            : prev.feeHead,
      }));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const classOptions = useMemo(() => {
    if (classes.length > 0) return classes.map((c) => c.name);
    return Array.from(
      new Set(
        discounts
          .map((d) => (d.className || "").split("-")[0]?.trim())
          .filter(Boolean)
      )
    );
  }, [classes, discounts]);

  const sectionOptions = useMemo(() => {
    if (classFilter !== "ALL") {
      const cls = classes.find((c) => c.name === classFilter);
      if (cls && cls.sections.length > 0) return cls.sections.map((s) => s.name);
    }
    const allSecs = classes.flatMap((c) => c.sections.map((s) => s.name));
    if (allSecs.length > 0) return Array.from(new Set(allSecs));
    return Array.from(
      new Set(
        discounts
          .map((d) => (d.className || "").split("-")[1]?.trim())
          .filter(Boolean)
      )
    );
  }, [classes, classFilter, discounts]);

  const feePlanOptions = useMemo(() => {
    const set = new Set<string>();
    heads.forEach((h) => h.name && set.add(h.name));
    discounts.forEach((d) => d.feeHead && set.add(d.feeHead));
    return Array.from(set);
  }, [heads, discounts]);

  const discountTypeOptions = useMemo(() => {
    const set = new Set<string>([
      "Assigned Discount",
      "Updated monthly discount",
      "Monthly Discount",
      "Sibling Concession",
      "Scholarship",
    ]);
    discounts.forEach((d) => d.discountType && set.add(d.discountType));
    return Array.from(set);
  }, [discounts]);

  const filteredDiscounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return discounts.filter((d) => {
      const [clsPart = "", secPart = ""] = (d.className || "").split("-").map((x) => x.trim());
      if (classFilter !== "ALL" && clsPart !== classFilter && d.className !== classFilter) {
        return false;
      }
      if (sectionFilter !== "ALL" && secPart !== sectionFilter) {
        return false;
      }
      if (planFilter !== "ALL" && d.feeHead !== planFilter) {
        return false;
      }
      if (typeFilter !== "ALL" && d.discountType !== typeFilter) {
        return false;
      }
      if (q) {
        const hay = `${d.studentName} ${d.rollNo} ${d.admissionNo} ${d.feeHead} ${d.discountType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [discounts, classFilter, sectionFilter, planFilter, typeFilter, search]);

  const groupedStudents = useMemo<GroupedStudentDiscount[]>(() => {
    const map = new Map<string, GroupedStudentDiscount>();
    for (const d of filteredDiscounts) {
      const key = d.studentId || `${d.admissionNo}-${d.studentName}`;
      const [clsPart = d.className, secPart = ""] = (d.className || "")
        .split("-")
        .map((x) => x.trim());
      const existing = map.get(key);
      if (existing) {
        existing.items.push(d);
        existing.totalDiscount += Number(d.amount || 0);
      } else {
        map.set(key, {
          key,
          admissionNo: d.admissionNo || "-",
          studentName: d.studentName || "Student",
          className: clsPart || "-",
          sectionName: secPart,
          rollNo: d.rollNo || d.admissionNo || "-",
          items: [d],
          totalDiscount: Number(d.amount || 0),
        });
      }
    }
    return Array.from(map.values());
  }, [filteredDiscounts]);

  const totalDiscount = useMemo(
    () => groupedStudents.reduce((s, g) => s + g.totalDiscount, 0),
    [groupedStudents]
  );

  const avgDiscount = useMemo(
    () => (groupedStudents.length > 0 ? totalDiscount / groupedStudents.length : 0),
    [totalDiscount, groupedStudents.length]
  );

  const handleSave = async () => {
    const stu = students.find((s) => s.id === form.studentId);
    if (!stu || Number(form.amount) <= 0) {
      toast({ title: "Select student and enter discount > 0.", variant: "danger" });
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch("/api/school/fees/discounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: stu.id,
          admissionNo: stu.admissionNo,
          studentName: stu.name,
          className: `${stu.className}-${stu.sectionName}`,
          rollNo: stu.rollNo,
          feeHead: form.feeHead,
          discountType: form.discountType,
          amount: Number(form.amount),
        }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: `Discount granted to ${stu.name}!`, variant: "success" });
      setIsModalOpen(false);
      await loadData();
    } catch {
      toast({ title: "Could not grant discount", variant: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopy = async () => {
    const lines = [
      ["#", "Adm. No.", "Student Name", "Class", "Roll No.", "Discounts", "Total Discount (₹)"].join(
        "\t"
      ),
      ...groupedStudents.map((g, i) =>
        [
          i + 1,
          g.admissionNo,
          g.studentName,
          g.sectionName ? `${g.className}-${g.sectionName}` : g.className,
          g.rollNo,
          g.items.map((it) => `${it.feeHead}: ₹${Number(it.amount).toFixed(2)} (${it.discountType})`).join("; "),
          g.totalDiscount.toFixed(2),
        ].join("\t")
      ),
    ].join("\n");
    await navigator.clipboard?.writeText(lines).catch(() => {});
    toast({ title: "Discount report copied to clipboard.", variant: "success" });
  };

  const handleExport = (ext: "csv" | "xls") => {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      ["#", "Adm. No.", "Student Name", "Class", "Roll No.", "Discounts", "Total Discount (₹)"]
        .map(esc)
        .join(","),
      ...groupedStudents.map((g, i) =>
        [
          i + 1,
          g.admissionNo,
          g.studentName,
          g.sectionName ? `${g.className}-${g.sectionName}` : g.className,
          g.rollNo,
          g.items.map((it) => `${it.feeHead}: ₹${Number(it.amount).toFixed(2)} (${it.discountType})`).join("; "),
          g.totalDiscount.toFixed(2),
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
    a.download = `discount-fees-report-${new Date().toISOString().slice(0, 10)}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Discount Fees Report"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Fees", href: "/finance/fees-configure" },
          { label: "Discount Fees" },
        ]}
        actions={
          <Button
            size="sm"
            onClick={() => setIsModalOpen(true)}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Grant Discount
          </Button>
        }
      />
      <FeesErpNav />

      {/* Select Criteria */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <p className="text-sm font-bold text-slate-800 dark:text-slate-100">Select Criteria</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <select
              value={classFilter}
              onChange={(e) => {
                setClassFilter(e.target.value);
                setSectionFilter("ALL");
              }}
              className="cursor-pointer h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 font-medium outline-none"
            >
              <option value="ALL">Select Class</option>
              {classOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              className="cursor-pointer h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 font-medium outline-none"
            >
              <option value="ALL">Select section</option>
              {sectionOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value)}
              className="cursor-pointer h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 font-medium outline-none"
            >
              <option value="ALL">Select Fees Plan</option>
              {feePlanOptions.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="cursor-pointer h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 font-medium outline-none"
            >
              <option value="ALL">All Discount Types</option>
              {discountTypeOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 overflow-hidden focus-within:ring-2 focus-within:ring-indigo-500/30">
              <span className="flex items-center justify-center w-9 h-9 bg-sky-50 dark:bg-sky-950/40 border-r border-slate-200 dark:border-slate-800 text-sky-600 dark:text-sky-400 shrink-0">
                <Search className="h-3.5 w-3.5" />
              </span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search By Student Name, Roll Number..."
                className="w-full h-9 px-2.5 bg-transparent outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 3 Centered Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Students
            </p>
            <p className="text-xl font-extrabold text-indigo-600 dark:text-indigo-400 mt-1">
              {groupedStudents.length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Discount Given
            </p>
            <p className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
              ₹{totalDiscount.toFixed(2)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Avg Discount / Student
            </p>
            <p className="text-xl font-extrabold text-amber-500 dark:text-amber-400 mt-1">
              ₹{avgDiscount.toFixed(2)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Discount Student List */}
      <Card className="overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-100">
            <ListChecks className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>Discount Student List</span>
          </div>
          <span className="inline-flex items-center rounded-full bg-indigo-600 px-3 py-0.5 text-[10px] font-bold text-white">
            {groupedStudents.length} Students
          </span>
        </div>

        {/* Export Toolbar */}
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-end gap-1.5 bg-slate-50/40 dark:bg-slate-900/30">
          <button
            type="button"
            title="Copy"
            aria-label="Copy"
            onClick={() => void handleCopy()}
            className="uiverse-pill-btn uiverse-pill-sm bg-slate-500 hover:bg-slate-600 text-white"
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
                <th className="py-3 px-3 w-8" />
                <th className="py-3 px-3">#</th>
                <th className="py-3 px-3">Adm. No.</th>
                <th className="py-3 px-3">Student Name</th>
                <th className="py-3 px-3">Class</th>
                <th className="py-3 px-3">Roll No.</th>
                <th className="py-3 px-3">Discounts</th>
                <th className="py-3 px-3 text-right">Total Discount (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center">
                    <OrbitLoader size="sm" label="loading" />
                  </td>
                </tr>
              ) : groupedStudents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    No discount records found matching your criteria.
                  </td>
                </tr>
              ) : (
                groupedStudents.map((g, idx) => {
                  const isExpanded = Boolean(expandedKeys[g.key]);
                  return (
                    <React.Fragment key={g.key}>
                      <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors align-top">
                        <td className="py-3 px-3">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedKeys((prev) => ({ ...prev, [g.key]: !prev[g.key] }))
                            }
                            className="cursor-pointer p-1 rounded text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                          >
                            {isExpanded ? (
                              <ChevronDown className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </td>
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{idx + 1}</td>
                        <td className="py-3 px-3 font-mono text-slate-700 dark:text-slate-200">
                          {g.admissionNo}
                        </td>
                        <td className="py-3 px-3 font-bold text-indigo-600 dark:text-indigo-400">
                          {g.studentName}
                        </td>
                        <td className="py-3 px-3 font-medium text-slate-700 dark:text-slate-200">
                          {g.sectionName ? `${g.className}-${g.sectionName}` : g.className}
                        </td>
                        <td className="py-3 px-3 font-mono text-slate-700 dark:text-slate-200">
                          {g.rollNo}
                        </td>
                        <td className="py-3 px-3">
                          <div className="space-y-1">
                            {g.items.map((it) => (
                              <div key={it.id} className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase">
                                  {it.feeHead}:
                                </span>
                                <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                                  ₹{Number(it.amount || 0).toFixed(2)}
                                </span>
                                {it.discountType && (
                                  <span
                                    className={cn(
                                      "inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-semibold",
                                      "bg-cyan-50 dark:bg-cyan-950/50 text-cyan-700 dark:text-cyan-300 border border-cyan-200/70 dark:border-cyan-800/60"
                                    )}
                                  >
                                    {it.discountType}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-extrabold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                          ₹{g.totalDiscount.toFixed(2)}
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-slate-50/70 dark:bg-slate-900/50">
                          <td colSpan={8} className="px-10 py-2.5 text-[11px] text-slate-500">
                            <div className="flex flex-wrap gap-4">
                              {g.items.map((it) => (
                                <span key={it.id}>
                                  • <strong>{it.feeHead}</strong>: ₹{Number(it.amount).toFixed(2)}{" "}
                                  {it.grantedBy ? `(By ${it.grantedBy})` : ""}{" "}
                                  {it.createdAt ? `on ${it.createdAt}` : ""}
                                </span>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Grant Student Fee Discount"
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
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
              Fee Head
            </label>
            {feePlanOptions.length > 0 ? (
              <select
                value={form.feeHead}
                onChange={(e) => setForm({ ...form, feeHead: e.target.value })}
                className="cursor-pointer w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {feePlanOptions.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={form.feeHead}
                onChange={(e) => setForm({ ...form, feeHead: e.target.value })}
                placeholder="Fee Head (e.g. TUITION FEE)"
                className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            )}
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
              Discount Type
            </label>
            <select
              value={form.discountType}
              onChange={(e) => setForm({ ...form, discountType: e.target.value })}
              className="cursor-pointer w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              {discountTypeOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
              Discount Amount (₹)
            </label>
            <input
              type="number"
              min={1}
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              placeholder="Discount Amount (₹)"
              className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" isLoading={isSaving} onClick={() => void handleSave()}>
              Save Discount
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
