"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckSquare,
  Loader2,
  FileText,
  Gem,
  GraduationCap,
  Layers,
  Search,
  Trash2,
  X,
  CheckCircle2,
  Link2,
  ChevronDown,
  Hand,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { FeesErpNav } from "./FeesErpNav";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";

interface FeePlan {
  id: string;
  headName: string;
  classes: string[];
  value: number;
}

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
  title: string;
  month: string;
  amount: number;
  status: string;
}

export const AssignFeesView: React.FC = () => {
  const { toast } = useToast();
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const [activeTab, setActiveTab] = useState<"standard" | "extra">("standard");
  const [plans, setPlans] = useState<FeePlan[]>([]);
  const [students, setStudents] = useState<StudentOpt[]>([]);
  const [classes, setClasses] = useState<ClassOpt[]>([]);
  const [ledger, setLedger] = useState<FeeLedgerItem[]>([]);

  // Filters
  const [classFilter, setClassFilter] = useState("ALL");
  const [sectionFilter, setSectionFilter] = useState("ALL");
  const [admQuery, setAdmQuery] = useState("");
  const [nameQuery, setNameQuery] = useState("");
  const [selectedPlanIds, setSelectedPlanIds] = useState<string[]>([]);
  const [planDropdownOpen, setPlanDropdownOpen] = useState(false);

  // Extra Fee Form
  const [extraHead, setExtraHead] = useState("");
  const [extraAmount, setExtraAmount] = useState("");
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));

  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAssigning, setIsAssigning] = useState(false);
  const [isUnassigning, setIsUnassigning] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/school/fees/bootstrap", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      const list: FeePlan[] = Array.isArray(json?.plans) ? json.plans : [];
      setPlans(list);
      setStudents(Array.isArray(json?.students) ? json.students : []);
      setClasses(Array.isArray(json?.classes) ? json.classes : []);
      setLedger(Array.isArray(json?.studentFeeLedger) ? json.studentFeeLedger : []);
      if (list.length > 0 && selectedPlanIds.length === 0) {
        setSelectedPlanIds([list[0].id]);
      }
    } finally {
      setIsLoading(false);
    }
  }, [selectedPlanIds.length]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setPlanDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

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

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (classFilter !== "ALL" && s.className !== classFilter) return false;
      if (sectionFilter !== "ALL" && s.sectionName !== sectionFilter) return false;
      if (admQuery.trim() && !s.admissionNo.toLowerCase().includes(admQuery.trim().toLowerCase())) {
        return false;
      }
      if (nameQuery.trim() && !s.name.toLowerCase().includes(nameQuery.trim().toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [students, classFilter, sectionFilter, admQuery, nameQuery]);

  const selectedPlans = useMemo(
    () => plans.filter((p) => selectedPlanIds.includes(p.id)),
    [plans, selectedPlanIds]
  );

  const togglePlan = (planId: string) => {
    setSelectedPlanIds((prev) =>
      prev.includes(planId) ? prev.filter((id) => id !== planId) : [...prev, planId]
    );
  };

  const handleAssign = async () => {
    const targetIds =
      selectedStudentIds.length > 0 ? selectedStudentIds : filteredStudents.map((s) => s.id);
    if (targetIds.length === 0) {
      toast({ title: "No students selected.", variant: "danger" });
      return;
    }
    if (activeTab === "standard" && selectedPlanIds.length === 0) {
      toast({ title: "Select at least one Fee Plan.", variant: "warning" });
      return;
    }
    if (activeTab === "extra" && (!extraHead.trim() || Number(extraAmount) <= 0)) {
      toast({ title: "Enter Extra Fee Head and Amount > 0.", variant: "warning" });
      return;
    }

    setIsAssigning(true);
    try {
      const payload =
        activeTab === "standard"
          ? { planIds: selectedPlanIds, studentIds: targetIds, month }
          : {
              extraHead: extraHead.trim(),
              extraAmount: Number(extraAmount),
              studentIds: targetIds,
              month,
            };
      const res = await fetch("/api/school/fees/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed");
      toast({
        title: `Assigned fees (${json?.assignedCount || 0} entries) successfully!`,
        variant: "success",
      });
      await loadData();
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not assign fees",
        variant: "danger",
      });
    } finally {
      setIsAssigning(false);
    }
  };

  const handleUnassign = async () => {
    const targetIds =
      selectedStudentIds.length > 0 ? selectedStudentIds : filteredStudents.map((s) => s.id);
    if (targetIds.length === 0) {
      toast({ title: "No students selected.", variant: "danger" });
      return;
    }
    const headNames =
      activeTab === "standard"
        ? selectedPlans.map((p) => p.headName)
        : extraHead.trim()
          ? [extraHead.trim()]
          : [];

    setIsUnassigning(true);
    try {
      const res = await fetch("/api/school/fees/unassign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentIds: targetIds, headNames }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed");
      toast({
        title: `Unassigned ${json?.removedCount || 0} pending fee entry(s).`,
        variant: "success",
      });
      await loadData();
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not unassign fees",
        variant: "danger",
      });
    } finally {
      setIsUnassigning(false);
    }
  };

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Fee Assignment Console"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Fees", href: "/finance/fees-configure" },
          { label: "Assign Fees" },
        ]}
      />
      <FeesErpNav />

      {/* 2-Tab Toggle */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 shadow-sm">
        <button
          type="button"
          onClick={() => setActiveTab("standard")}
          className={cn(
            "cursor-pointer flex items-center justify-center gap-2 py-2.5 rounded-lg font-bold uppercase tracking-wide transition-all",
            activeTab === "standard"
              ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm"
              : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          )}
        >
          <FileText className="h-3.5 w-3.5" /> Assign Fees
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("extra")}
          className={cn(
            "cursor-pointer flex items-center justify-center gap-2 py-2.5 rounded-lg font-bold uppercase tracking-wide transition-all",
            activeTab === "extra"
              ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm"
              : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          )}
        >
          <Gem className="h-3.5 w-3.5" /> Assign Extra Fees
        </button>
      </div>

      {/* Filters & Fee Plans Card */}
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-start">
            <div className="lg:col-span-3">
              <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                <GraduationCap className="h-3.5 w-3.5" />
                <span>Select Class</span>
              </label>
              <select
                value={classFilter}
                onChange={(e) => {
                  setClassFilter(e.target.value);
                  setSectionFilter("ALL");
                }}
                className="cursor-pointer w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-medium outline-none"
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
              <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                <Layers className="h-3.5 w-3.5" />
                <span>Select Section</span>
              </label>
              <select
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                className="cursor-pointer w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-medium outline-none"
              >
                <option value="ALL">-- All Sections --</option>
                {sectionOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            {activeTab === "standard" ? (
              <div className="lg:col-span-4 relative" ref={dropdownRef}>
                <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  <Hand className="h-3.5 w-3.5" />
                  <span>Fee Plans</span>
                </label>
                <div
                  onClick={() => setPlanDropdownOpen((o) => !o)}
                  className="cursor-pointer min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 flex items-center justify-between gap-2"
                >
                  <div className="flex flex-wrap gap-1.5 items-center">
                    {selectedPlans.length === 0 ? (
                      <span className="text-slate-400">Select fee plans...</span>
                    ) : (
                      selectedPlans.map((p) => (
                        <span
                          key={p.id}
                          className="inline-flex items-center gap-1 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              togglePlan(p.id);
                            }}
                            className="cursor-pointer text-slate-400 hover:text-rose-500"
                          >
                            <X className="h-3 w-3" />
                          </button>
                          <span>
                            {p.headName} - ₹{Number(p.value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </span>
                        </span>
                      ))
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {selectedPlanIds.length > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPlanIds([]);
                        }}
                        className="cursor-pointer text-slate-400 hover:text-slate-700"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                  </div>
                </div>

                {planDropdownOpen && (
                  <div className="absolute z-30 mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg max-h-56 overflow-y-auto">
                    {plans.length === 0 ? (
                      <div className="p-3 text-slate-400">
                        No Fee Plans configured in Fees Configure.
                      </div>
                    ) : (
                      plans.map((p) => {
                        const isSel = selectedPlanIds.includes(p.id);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => togglePlan(p.id)}
                            className={cn(
                              "cursor-pointer w-full text-left px-3 py-2 text-[12px] font-medium transition-colors flex items-center justify-between",
                              isSel
                                ? "bg-indigo-600 text-white"
                                : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            )}
                          >
                            <span>
                              {p.headName} - ₹
                              {Number(p.value || 0).toLocaleString("en-IN", {
                                minimumFractionDigits: 2,
                              })}
                            </span>
                            {p.classes.length > 0 && (
                              <span
                                className={cn(
                                  "text-[10px]",
                                  isSel ? "text-indigo-100" : "text-slate-400"
                                )}
                              >
                                {p.classes.join(", ")}
                              </span>
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="lg:col-span-4 grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Extra Fee Head *
                  </label>
                  <input
                    type="text"
                    value={extraHead}
                    onChange={(e) => setExtraHead(e.target.value)}
                    placeholder="e.g. ANNUAL PICNIC"
                    className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Amount (₹) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={extraAmount}
                    onChange={(e) => setExtraAmount(e.target.value)}
                    placeholder="500"
                    className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
                  />
                </div>
              </div>
            )}

            <div className="lg:col-span-3">
              <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                <Search className="h-3.5 w-3.5" />
                <span>Student Filters</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={admQuery}
                  onChange={(e) => setAdmQuery(e.target.value)}
                  placeholder="Adm No"
                  className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 outline-none"
                />
                <input
                  type="text"
                  value={nameQuery}
                  onChange={(e) => setNameQuery(e.target.value)}
                  placeholder="Name"
                  className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 outline-none"
                />
              </div>
            </div>
          </div>

          {/* 3 Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Button
              onClick={() => void loadData()}
              className="cursor-pointer h-10 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold uppercase tracking-wide"
              leftIcon={<Search className="h-3.5 w-3.5" />}
            >
              Fetch Student List
            </Button>
            <Button
              isLoading={isAssigning}
              onClick={() => void handleAssign()}
              className="cursor-pointer h-10 bg-emerald-500 hover:bg-emerald-600 text-white font-bold uppercase tracking-wide"
              leftIcon={<CheckSquare className="h-3.5 w-3.5" />}
            >
              Assign Selected Fees
            </Button>
            <Button
              isLoading={isUnassigning}
              onClick={() => void handleUnassign()}
              className="cursor-pointer h-10 bg-gradient-to-r from-rose-500 to-red-500 hover:from-rose-600 hover:to-red-600 text-white font-bold uppercase tracking-wide"
              leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            >
              Unassign Fees
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Student List Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={
                      filteredStudents.length > 0 &&
                      filteredStudents.every((s) => selectedStudentIds.includes(s.id))
                    }
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedStudentIds(filteredStudents.map((s) => s.id));
                      } else {
                        setSelectedStudentIds([]);
                      }
                    }}
                    className="cursor-pointer rounded border-slate-300 text-indigo-600"
                  />
                </th>
                <th className="py-3 px-4">Student Identity</th>
                <th className="py-3 px-4">Parentage</th>
                <th className="py-3 px-4">Class</th>
                <th className="py-3 px-4">Assigned Fees</th>
                <th className="py-3 px-4 text-right">Status</th>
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
                    No students match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((s) => {
                  const stuFees = ledger.filter((f) => f.studentId === s.id);
                  const allPaid = stuFees.length > 0 && stuFees.every((f) => f.status === "Paid");
                  const hasAssigned = stuFees.length > 0;
                  return (
                    <tr
                      key={s.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          checked={selectedStudentIds.includes(s.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedStudentIds((prev) => [...prev, s.id]);
                            } else {
                              setSelectedStudentIds((prev) => prev.filter((id) => id !== s.id));
                            }
                          }}
                          className="cursor-pointer rounded border-slate-300 text-indigo-600"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-bold text-slate-800 dark:text-slate-100">{s.name}</p>
                        <p className="text-[10px] text-slate-400 font-mono">#{s.admissionNo}</p>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {s.fatherName || "-"}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                          {s.className}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {stuFees.length === 0 ? (
                          <span className="text-slate-400 text-[11px]">None assigned</span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {stuFees.slice(0, 4).map((f) => (
                              <span
                                key={f.id}
                                className="inline-flex items-center rounded-full border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 px-2.5 py-0.5 text-[10px] font-bold text-indigo-600 dark:text-indigo-300"
                              >
                                ₹{Number(f.amount || 0).toFixed(2)} ({f.title})
                              </span>
                            ))}
                            {stuFees.length > 4 && (
                              <span className="text-[10px] font-bold text-slate-400">
                                +{stuFees.length - 4} more
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {allPaid ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" /> PAID
                          </span>
                        ) : hasAssigned ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-800 px-2.5 py-0.5 text-[10px] font-bold text-cyan-700 dark:text-cyan-300">
                            <Link2 className="h-3 w-3" /> ASSIGNED
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[10px] font-bold text-slate-500">
                            UNASSIGNED
                          </span>
                        )}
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
