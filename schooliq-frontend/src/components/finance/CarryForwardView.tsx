"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Save,
  Loader2,
  Download,
  FileSpreadsheet,
  Copy,
  FileText,
  Printer,
  Upload,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { FeesErpNav } from "./FeesErpNav";
import { useToast } from "@/components/ui/Toast";

interface StudentOpt {
  id: string;
  admissionNo: string;
  name: string;
  fatherName: string;
  className: string;
  sectionName: string;
}

interface ClassOpt {
  id: string;
  name: string;
  sections: { id: string; name: string }[];
}

interface FeeLedgerItem {
  id: string;
  studentId: string;
  amount: number;
  status: string;
}

export const CarryForwardView: React.FC = () => {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [students, setStudents] = useState<StudentOpt[]>([]);
  const [classes, setClasses] = useState<ClassOpt[]>([]);
  const [ledger, setLedger] = useState<FeeLedgerItem[]>([]);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [classFilter, setClassFilter] = useState("ALL");
  const [sectionFilter, setSectionFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/school/fees/bootstrap", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      const stus: StudentOpt[] = Array.isArray(json?.students) ? json.students : [];
      const led: FeeLedgerItem[] = Array.isArray(json?.studentFeeLedger)
        ? json.studentFeeLedger
        : [];
      setStudents(stus);
      setClasses(Array.isArray(json?.classes) ? json.classes : []);
      setLedger(led);

      const map: Record<string, string> = {};
      if (Array.isArray(json?.carryForwards)) {
        for (const cf of json.carryForwards as Array<{ studentId: string; amount: number }>) {
          map[cf.studentId] = Number(cf.amount || 0).toFixed(2);
        }
      }
      // Pre-fill unset students with their current pending balance
      for (const s of stus) {
        if (map[s.id] === undefined) {
          const bal = led
            .filter((f) => f.studentId === s.id && f.status !== "Paid")
            .reduce((sum, f) => sum + Number(f.amount || 0), 0);
          map[s.id] = bal.toFixed(2);
        }
      }
      setAmounts(map);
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

  const currentBalanceMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const f of ledger) {
      if (f.status !== "Paid") {
        map[f.studentId] = (map[f.studentId] || 0) + Number(f.amount || 0);
      }
    }
    return map;
  }, [ledger]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (classFilter !== "ALL" && s.className !== classFilter) return false;
      if (sectionFilter !== "ALL" && s.sectionName !== sectionFilter) return false;
      if (q) {
        const hay = `${s.admissionNo} ${s.name} ${s.fatherName} ${s.className} ${s.sectionName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [students, classFilter, sectionFilter, search]);

  const handleSaveAll = async () => {
    setIsSaving(true);
    try {
      const targetStudents =
        selectedIds.length > 0
          ? students.filter((s) => selectedIds.includes(s.id))
          : students;
      const entries = targetStudents.map((s) => ({
        studentId: s.id,
        admissionNo: s.admissionNo,
        studentName: s.name,
        fatherName: s.fatherName,
        amount: Number(amounts[s.id] || 0),
      }));
      const res = await fetch("/api/school/fees/carry-forward", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entries }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Carry forward balances saved!", variant: "success" });
    } catch {
      toast({ title: "Could not save carry forward balances", variant: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadSample = () => {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      ["Admission No", "Student Name", "Father Name", "Current Balance", "Carry Forward Amount"]
        .map(esc)
        .join(","),
      ...filteredStudents.map((s) =>
        [
          s.admissionNo,
          s.name,
          s.fatherName,
          (currentBalanceMap[s.id] || 0).toFixed(2),
          amounts[s.id] ?? "0.00",
        ]
          .map(esc)
          .join(",")
      ),
    ].join("\n");
    const blob = new Blob([rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "carry-forward-sample.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) {
      toast({ title: "CSV file is empty.", variant: "danger" });
      return;
    }
    const nextAmounts = { ...amounts };
    let matched = 0;
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",").map((c) => c.replace(/^"|"$/g, "").trim());
      const adm = cols[0];
      const val = Number(cols[cols.length - 1]);
      const stu = students.find((s) => s.admissionNo === adm);
      if (stu && !Number.isNaN(val)) {
        nextAmounts[stu.id] = val.toFixed(2);
        matched += 1;
      }
    }
    setAmounts(nextAmounts);
    toast({ title: `Imported carry forward amounts for ${matched} student(s).`, variant: "success" });
    e.target.value = "";
  };

  const handleCopy = async () => {
    const text = [
      ["Admission No", "Student Name", "Father Name", "Current Balance (₹)", "Carry Forward Amount"].join("\t"),
      ...filteredStudents.map((s) =>
        [
          s.admissionNo,
          s.name,
          s.fatherName,
          (currentBalanceMap[s.id] || 0).toFixed(2),
          amounts[s.id] ?? "0.00",
        ].join("\t")
      ),
    ].join("\n");
    await navigator.clipboard?.writeText(text).catch(() => {});
    toast({ title: "Carry forward table copied to clipboard.", variant: "success" });
  };

  const handleExport = (ext: "csv" | "xls") => {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      ["Admission No", "Student Name", "Father Name", "Current Balance (₹)", "Carry Forward Amount"]
        .map(esc)
        .join(","),
      ...filteredStudents.map((s) =>
        [
          s.admissionNo,
          s.name,
          s.fatherName,
          (currentBalanceMap[s.id] || 0).toFixed(2),
          amounts[s.id] ?? "0.00",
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
    a.download = `fees-carry-forward-${new Date().toISOString().slice(0, 10)}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Fees Carry Forward (Next Session)"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Fees", href: "/finance/fees-configure" },
          { label: "Carry Forward" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownloadSample}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              Download Sample
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt"
              onChange={(e) => void handleImportCsv(e)}
              className="hidden"
            />
            <Button
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              className="cursor-pointer bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold"
              leftIcon={<Upload className="h-3.5 w-3.5" />}
            >
              Import Excel
            </Button>
            <Button
              size="sm"
              isLoading={isSaving}
              onClick={() => void handleSaveAll()}
              leftIcon={<Save className="h-3.5 w-3.5" />}
            >
              Save Carry Forward
            </Button>
          </div>
        }
      />
      <FeesErpNav />

      {/* Class & Section Filter */}
      <Card>
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
              Class *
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
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
              Section *
            </label>
            <select
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              className="cursor-pointer w-full h-9 px-3 rounded-lg border border-indigo-300/80 dark:border-slate-700 bg-white dark:bg-slate-950 font-medium outline-none"
            >
              <option value="ALL">All Sections</option>
              {sectionOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Register Table */}
      <Card className="overflow-hidden">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-end gap-2 bg-slate-50/40 dark:bg-slate-900/30">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">Search:</span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Admission No, Student, Father..."
              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none w-48"
            />
          </div>
          <button
            type="button"
            title="Copy Table"
            aria-label="Copy Table"
            onClick={() => void handleCopy()}
            className="uiverse-pill-btn uiverse-pill-sm bg-indigo-500 hover:bg-indigo-600 text-white"
          >
            <span className="uiverse-pill-icon"><Copy className="h-3.5 w-3.5" /></span>
            <span className="uiverse-pill-label">Copy</span>
          </button>
          <button
            type="button"
            title="Export Excel"
            aria-label="Export Excel"
            onClick={() => handleExport("xls")}
            className="uiverse-pill-btn uiverse-pill-sm bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            <span className="uiverse-pill-icon"><FileSpreadsheet className="h-3.5 w-3.5" /></span>
            <span className="uiverse-pill-label">Excel</span>
          </button>
          <button
            type="button"
            title="Export CSV"
            aria-label="Export CSV"
            onClick={() => handleExport("csv")}
            className="uiverse-pill-btn uiverse-pill-sm bg-cyan-600 hover:bg-cyan-700 text-white"
          >
            <span className="uiverse-pill-icon"><Download className="h-3.5 w-3.5" /></span>
            <span className="uiverse-pill-label">CSV</span>
          </button>
          <button
            type="button"
            title="Export PDF"
            aria-label="Export PDF"
            onClick={() => window.print()}
            className="uiverse-pill-btn uiverse-pill-sm bg-rose-600 hover:bg-rose-700 text-white"
          >
            <span className="uiverse-pill-icon"><FileText className="h-3.5 w-3.5" /></span>
            <span className="uiverse-pill-label">PDF</span>
          </button>
          <button
            type="button"
            title="Print Register"
            aria-label="Print Register"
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
                <th className="py-3 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={
                      filteredStudents.length > 0 &&
                      filteredStudents.every((s) => selectedIds.includes(s.id))
                    }
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedIds(filteredStudents.map((s) => s.id));
                      } else {
                        setSelectedIds([]);
                      }
                    }}
                    className="cursor-pointer rounded border-slate-300"
                  />
                </th>
                <th className="py-3 px-4">Admission No</th>
                <th className="py-3 px-4">Student Name</th>
                <th className="py-3 px-4">Father Name</th>
                <th className="py-3 px-4 text-right">Current Balance (₹)</th>
                <th className="py-3 px-4 text-right">Carry Forward Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center">
                    <OrbitLoader size="sm" label="loading" />
                  </td>
                </tr>
              ) : filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    No students found for the selected class &amp; section.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((s) => {
                  const curBal = currentBalanceMap[s.id] || 0;
                  return (
                    <tr
                      key={s.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
                    >
                      <td className="py-2.5 px-4">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(s.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedIds((prev) => [...prev, s.id]);
                            } else {
                              setSelectedIds((prev) => prev.filter((id) => id !== s.id));
                            }
                          }}
                          className="cursor-pointer rounded border-slate-300"
                        />
                      </td>
                      <td className="py-2.5 px-4 font-mono">{s.admissionNo}</td>
                      <td className="py-2.5 px-4 font-bold text-slate-800 dark:text-slate-100">
                        {s.name}
                      </td>
                      <td className="py-2.5 px-4">{s.fatherName || "-"}</td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-700 dark:text-slate-200">
                        {curBal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <input
                          type="number"
                          step="0.01"
                          min={0}
                          value={amounts[s.id] ?? "0.00"}
                          onChange={(e) =>
                            setAmounts((prev) => ({ ...prev, [s.id]: e.target.value }))
                          }
                          className="w-44 h-8 px-3 text-right rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold text-slate-800 dark:text-slate-100 outline-none focus:border-indigo-500"
                        />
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
