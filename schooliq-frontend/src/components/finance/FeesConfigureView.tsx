"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Sliders,
  Clock,
  CalendarDays,
  Check,
  Trash2,
  Loader2,
  Save,
  Search,
  Plus,
  Pencil,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { ExportToolbar } from "@/components/academics/AcademicsErpShared";
import { FeesErpNav } from "./FeesErpNav";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";

const MONTHS = [
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
  "Jan",
  "Feb",
  "Mar",
];

interface FeeHead {
  id: string;
  name: string;
  groupName: string;
  frequency: string;
  accountName: string;
  months: string[];
}

interface FeeFrequency {
  id: string;
  name: string;
  months: string[];
}

interface FeePlan {
  id: string;
  headName: string;
  classes: string[];
  category: string;
  dueDate: string;
  value: number;
}

const STANDARD_CLASSES = [
  "Nursery",
  "LKG",
  "UKG",
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "11",
  "12",
];

export const FeesConfigureView: React.FC = () => {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"head" | "frequency" | "plan">("head");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [search, setSearch] = useState("");

  const [heads, setHeads] = useState<FeeHead[]>([]);
  const [frequencies, setFrequencies] = useState<FeeFrequency[]>([]);
  const [plans, setPlans] = useState<FeePlan[]>([]);
  const [dbClasses, setDbClasses] = useState<string[]>([]);

  // Head Form
  const [editingHeadId, setEditingHeadId] = useState<string | null>(null);
  const [headName, setHeadName] = useState("");
  const [groupName, setGroupName] = useState("TUITION FEE");
  const [headFreq, setHeadFreq] = useState("MONTHLY");
  const [accountName, setAccountName] = useState("TUITION FEE");
  const [headMonths, setHeadMonths] = useState<string[]>(MONTHS);

  // Dynamic Dropdown Lists + Quick Add Modal
  const [groupOptions, setGroupOptions] = useState<string[]>([
    "TUITION FEE",
    "ADMISSION FEE",
    "Miscellaneous",
    "Transport Fee",
    "Examination Fee",
    "Academic Fee",
  ]);
  const [accountOptions, setAccountOptions] = useState<string[]>([
    "TUITION FEE",
    "ADMISSION FEE",
    "EXAMINATION FEE",
    "DIARY & ID CARD",
  ]);
  const [categoryOptions, setCategoryOptions] = useState<string[]>([
    "NA",
    "GENERAL",
    "BPL",
    "SIBLING",
    "SPORTS",
  ]);
  const [quickAddType, setQuickAddType] = useState<"group" | "account" | "category" | null>(null);
  const [quickAddVal, setQuickAddVal] = useState("");

  // Frequency Form
  const [freqName, setFreqName] = useState("");
  const [freqMonths, setFreqMonths] = useState<string[]>([]);

  // Plan Form
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planHead, setPlanHead] = useState("");
  const [planClasses, setPlanClasses] = useState<string[]>([]);
  const [planDueDate, setPlanDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [planCategory, setPlanCategory] = useState("NA");
  const [planValue, setPlanValue] = useState("");

  const loadBootstrap = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/school/fees/bootstrap", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      const loadedHeads: FeeHead[] = Array.isArray(json?.heads) ? json.heads : [];
      setHeads(loadedHeads);
      setFrequencies(Array.isArray(json?.frequencies) ? json.frequencies : []);
      setPlans(Array.isArray(json?.plans) ? json.plans : []);
      if (Array.isArray(json?.classes)) {
        setDbClasses(json.classes.map((c: { name: string }) => c.name).filter(Boolean));
      }
      if (loadedHeads.length > 0 && !planHead) {
        setPlanHead(loadedHeads[0].name);
      }
    } finally {
      setIsLoading(false);
    }
  }, [planHead]);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  const toggleMonth = (list: string[], setList: (v: string[]) => void, m: string) => {
    setList(list.includes(m) ? list.filter((x) => x !== m) : [...list, m]);
  };

  const handleSaveHead = async () => {
    if (!headName.trim()) {
      toast({ title: "Enter Fees Head name.", variant: "danger" });
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch("/api/school/fees/heads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingHeadId || undefined,
          name: headName,
          groupName,
          frequency: headFreq,
          accountName,
          months: headMonths,
        }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({
        title: editingHeadId
          ? `Fee Head "${headName.toUpperCase()}" updated!`
          : `Fee Head "${headName.toUpperCase()}" saved!`,
        variant: "success",
      });
      setEditingHeadId(null);
      setHeadName("");
      await loadBootstrap();
    } catch {
      toast({ title: "Could not save Fee Head", variant: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteHead = async (id: string) => {
    const res = await fetch(`/api/school/fees/heads/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      toast({ title: "Fee Head deleted", variant: "info" });
      await loadBootstrap();
    }
  };

  const handleSaveFrequency = async () => {
    if (!freqName.trim()) {
      toast({ title: "Enter Frequency name.", variant: "danger" });
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch("/api/school/fees/frequencies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: freqName, months: freqMonths }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: `Frequency "${freqName.toUpperCase()}" saved!`, variant: "success" });
      setFreqName("");
      setFreqMonths([]);
      await loadBootstrap();
    } catch {
      toast({ title: "Could not save frequency", variant: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteFrequency = async (id: string) => {
    const res = await fetch(`/api/school/fees/frequencies/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      toast({ title: "Frequency deleted", variant: "info" });
      await loadBootstrap();
    }
  };

  const handleSavePlan = async () => {
    if (!planHead || Number(planValue) <= 0) {
      toast({ title: "Select Fee Head and enter Fees Value > 0.", variant: "danger" });
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch("/api/school/fees/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingPlanId || undefined,
          headName: planHead,
          classes: planClasses,
          dueDate: planDueDate,
          category: planCategory,
          value: Number(planValue),
        }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: editingPlanId ? "Fee Plan updated!" : "Fee Plan saved!", variant: "success" });
      setEditingPlanId(null);
      setPlanValue("");
      setPlanClasses([]);
      await loadBootstrap();
    } catch {
      toast({ title: "Could not save Fee Plan", variant: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeletePlan = async (id: string) => {
    const res = await fetch(`/api/school/fees/plans/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      toast({ title: "Fee Plan deleted", variant: "info" });
      await loadBootstrap();
    }
  };

  const allClasses = Array.from(new Set([...dbClasses, ...STANDARD_CLASSES]));

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Fees Configuration Console"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Fees", href: "/finance/fees-configure" },
          { label: "Fees Configure" },
        ]}
      />
      <FeesErpNav />

      {/* 3 Sub-Tabs */}
      <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5">
        {[
          { id: "head", label: "Fees Head", icon: Sliders },
          { id: "frequency", label: "Frequency", icon: Clock },
          { id: "plan", label: "Fees Plan", icon: CalendarDays },
        ].map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as typeof activeTab)}
              className={cn(
                "flex items-center justify-center gap-2 py-2.5 rounded-lg font-bold transition-colors",
                active
                  ? "bg-blue-600 text-white shadow-2xs"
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
        <Card className="p-8 text-center">
          <OrbitLoader size="sm" label="loading" />
        </Card>
      ) : (
        <>
          {/* TAB 1: FEES HEAD */}
          {activeTab === "head" && (
            <div className="space-y-4">
              <Card>
                <CardContent className="p-4 space-y-4">
                  <p className="font-bold text-sm">+ Add New Fees Heading</p>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">Fees Head *</label>
                      <input
                        type="text"
                        value={headName}
                        onChange={(e) => setHeadName(e.target.value)}
                        placeholder="e.g. TUITION FEE"
                        className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Group Name *</label>
                      <div className="flex gap-1.5">
                        <select
                          value={groupName}
                          onChange={(e) => setGroupName(e.target.value)}
                          className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                        >
                          {groupOptions.map((g) => (
                            <option key={g} value={g}>
                              {g}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            setQuickAddVal("");
                            setQuickAddType("group");
                          }}
                          title="Add Group"
                          aria-label="Add Group"
                          className="uiverse-pill-btn uiverse-pill-sm border border-blue-200 bg-blue-50 text-blue-600 hover:bg-blue-100"
                        >
                          <span className="uiverse-pill-icon"><Plus className="h-3.5 w-3.5" /></span>
                          <span className="uiverse-pill-label">Add Group</span>
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Frequency *</label>
                      <select
                        value={headFreq}
                        onChange={(e) => setHeadFreq(e.target.value)}
                        className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        {frequencies.map((f) => (
                          <option key={f.id} value={f.name}>
                            {f.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Account Name *</label>
                      <div className="flex gap-1.5">
                        <select
                          value={accountName}
                          onChange={(e) => setAccountName(e.target.value)}
                          className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                        >
                          {accountOptions.map((a) => (
                            <option key={a} value={a}>
                              {a}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            setQuickAddVal("");
                            setQuickAddType("account");
                          }}
                          title="Add Account"
                          aria-label="Add Account"
                          className="uiverse-pill-btn uiverse-pill-sm border border-blue-200 bg-blue-50 text-blue-600 hover:bg-blue-100"
                        >
                          <span className="uiverse-pill-icon"><Plus className="h-3.5 w-3.5" /></span>
                          <span className="uiverse-pill-label">Add Account</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">Select Months *</span>
                      <button
                        type="button"
                        onClick={() =>
                          setHeadMonths(headMonths.length === MONTHS.length ? [] : MONTHS)
                        }
                        className="text-blue-600 font-semibold hover:underline"
                      >
                        {headMonths.length === MONTHS.length ? "Clear All" : "Select All"}
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {MONTHS.map((m) => {
                        const active = headMonths.includes(m);
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => toggleMonth(headMonths, setHeadMonths, m)}
                            className={cn(
                              "px-3 py-1.5 rounded-lg border font-semibold transition-colors",
                              active
                                ? "bg-blue-600 text-white border-blue-600"
                                : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700"
                            )}
                          >
                            {m}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      isLoading={isSaving}
                      onClick={() => void handleSaveHead()}
                      leftIcon={<Save className="h-3.5 w-3.5" />}
                    >
                      Save Heading
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card className="overflow-hidden">
                <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <span className="font-bold">Fees Heads List ({heads.length})</span>
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search head..."
                      className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[10px] font-bold uppercase text-slate-500">
                        <th className="py-2.5 px-3">Fees Heading</th>
                        <th className="py-2.5 px-3">Group</th>
                        <th className="py-2.5 px-3">Frequency</th>
                        {MONTHS.map((m) => (
                          <th key={m} className="py-2.5 px-1.5 text-center">
                            {m}
                          </th>
                        ))}
                        <th className="py-2.5 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {heads
                        .filter((h) => !search.trim() || h.name.toLowerCase().includes(search.toLowerCase()))
                        .map((h) => (
                          <tr key={h.id}>
                            <td className="py-2.5 px-3 font-bold">{h.name}</td>
                            <td className="py-2.5 px-3">{h.groupName}</td>
                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 font-bold text-[10px]">
                                {h.frequency}
                              </span>
                            </td>
                            {MONTHS.map((m) => (
                              <td key={m} className="py-2.5 px-1.5 text-center">
                                {h.months.includes(m) ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-600 inline" />
                                ) : (
                                  <X className="h-3.5 w-3.5 text-rose-500 inline" />
                                )}
                              </td>
                            ))}
                            <td className="py-2.5 px-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingHeadId(h.id);
                                    setHeadName(h.name);
                                    setGroupName(h.groupName);
                                    setHeadFreq(h.frequency);
                                    setAccountName(h.accountName);
                                    setHeadMonths(h.months);
                                  }}
                                  title="Edit Fees Head"
                                  aria-label="Edit Fees Head"
                                  className="uiverse-pill-btn uiverse-pill-sm bg-blue-50 text-blue-600 hover:bg-blue-100"
                                >
                                  <span className="uiverse-pill-icon"><Pencil className="h-3.5 w-3.5" /></span>
                                  <span className="uiverse-pill-label">Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteHead(h.id)}
                                  title="Delete Fees Head"
                                  aria-label="Delete Fees Head"
                                  className="uiverse-pill-btn uiverse-pill-sm bg-rose-50 text-rose-600 hover:bg-rose-100"
                                >
                                  <span className="uiverse-pill-icon"><Trash2 className="h-3.5 w-3.5" /></span>
                                  <span className="uiverse-pill-label">Delete</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {/* TAB 2: FREQUENCY */}
          {activeTab === "frequency" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <Card>
                <CardContent className="p-4 space-y-3">
                  <p className="font-bold text-sm">Add Frequency</p>
                  <input
                    type="text"
                    value={freqName}
                    onChange={(e) => setFreqName(e.target.value)}
                    placeholder="e.g. Monthly, Quarterly"
                    className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {MONTHS.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => toggleMonth(freqMonths, setFreqMonths, m)}
                        className={cn(
                          "px-2.5 py-1 rounded border text-[11px] font-semibold",
                          freqMonths.includes(m)
                            ? "bg-emerald-600 text-white border-emerald-600"
                            : "border-slate-200 dark:border-slate-700"
                        )}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  <Button
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                    size="sm"
                    isLoading={isSaving}
                    onClick={() => void handleSaveFrequency()}
                  >
                    Save Frequency
                  </Button>
                </CardContent>
              </Card>

              <Card className="lg:col-span-2 overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[10px] font-bold uppercase text-slate-500">
                      <th className="py-3 px-4">Frequency Name</th>
                      <th className="py-3 px-4">Months</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {frequencies.map((f) => (
                      <tr key={f.id}>
                        <td className="py-3 px-4 font-bold">{f.name}</td>
                        <td className="py-3 px-4 flex flex-wrap gap-1">
                          {f.months.map((m) => (
                            <span
                              key={m}
                              className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-700 text-[10px] font-semibold"
                            >
                              {m}
                            </span>
                          ))}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            title="Delete Frequency"
                            aria-label="Delete Frequency"
                            onClick={() => void handleDeleteFrequency(f.id)}
                            className="uiverse-pill-btn uiverse-pill-sm text-rose-600 hover:bg-rose-50"
                          >
                            <span className="uiverse-pill-icon"><Trash2 className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Delete</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            </div>
          )}

          {/* TAB 3: FEES PLAN */}
          {activeTab === "plan" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <Card className="lg:col-span-4">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-sm">Add Fees Plan</p>
                    <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                      Session: 2026-2027
                    </span>
                  </div>
                  <div>
                    <label className="block font-semibold uppercase text-[11px] mb-1">
                      Fees Heading *
                    </label>
                    <div className="flex gap-1.5">
                      <select
                        value={planHead}
                        onChange={(e) => setPlanHead(e.target.value)}
                        className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        <option value="">Select Heading</option>
                        {heads.map((h) => (
                          <option key={h.id} value={h.name}>
                            {h.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setActiveTab("head")}
                        title="Create New Fees Heading"
                        aria-label="Create New Fees Heading"
                        className="uiverse-pill-btn uiverse-pill-sm border border-blue-200 bg-blue-50 text-blue-600 hover:bg-blue-100"
                      >
                        <span className="uiverse-pill-icon"><Plus className="h-3.5 w-3.5" /></span>
                        <span className="uiverse-pill-label">New Heading</span>
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold uppercase text-[11px] mb-1">
                      Class *
                    </label>
                    <div className="flex flex-wrap gap-1.5 p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40">
                      {allClasses.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => toggleMonth(planClasses, setPlanClasses, c)}
                          className={cn(
                            "px-2.5 py-1 rounded-md border text-[10px] font-semibold",
                            planClasses.includes(c)
                              ? "bg-blue-600 text-white border-blue-600"
                              : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
                          )}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold uppercase text-[11px] mb-1">
                      Due Date
                    </label>
                    <input
                      type="date"
                      value={planDueDate}
                      onChange={(e) => setPlanDueDate(e.target.value)}
                      className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold uppercase text-[11px] mb-1">
                      Category
                    </label>
                    <div className="flex gap-1.5">
                      <select
                        value={planCategory}
                        onChange={(e) => setPlanCategory(e.target.value)}
                        className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        {categoryOptions.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat === "NA" ? "Select Category (NA)" : cat}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          setQuickAddVal("");
                          setQuickAddType("category");
                        }}
                        title="Add Category"
                        aria-label="Add Category"
                        className="uiverse-pill-btn uiverse-pill-sm border border-blue-200 bg-blue-50 text-blue-600 hover:bg-blue-100"
                      >
                        <span className="uiverse-pill-icon"><Plus className="h-3.5 w-3.5" /></span>
                        <span className="uiverse-pill-label">Add Category</span>
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold uppercase text-[11px] mb-1">
                      Fees Value (₹) *
                    </label>
                    <input
                      type="number"
                      value={planValue}
                      onChange={(e) => setPlanValue(e.target.value)}
                      placeholder="e.g., 500.00"
                      className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                  <Button
                    className="w-full"
                    size="sm"
                    isLoading={isSaving}
                    onClick={() => void handleSavePlan()}
                  >
                    Save Plan
                  </Button>
                </CardContent>
              </Card>

              <Card className="lg:col-span-8 overflow-hidden">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-sm">Fees Plans List</span>
                    <span className="px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold">
                      2026-2027 ({plans.length} Plans)
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="relative">
                      <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search plans..."
                        className="h-8 pl-8 pr-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                      />
                    </div>
                    <ExportToolbar
                      filename="fees-plans"
                      headers={["Fees Head", "Classes", "Categories", "Value", "Due Date"]}
                      rows={plans.map((p) => [
                        p.headName,
                        p.classes.join(", ") || "All",
                        p.category || "NA",
                        String(p.value || 0),
                        p.dueDate,
                      ])}
                    />
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[10px] font-bold uppercase text-slate-500">
                        <th className="py-3 px-4">Fees Head</th>
                        <th className="py-3 px-4">Classes</th>
                        <th className="py-3 px-4">Categories</th>
                        <th className="py-3 px-4">Value</th>
                        <th className="py-3 px-4">Due Date</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {plans.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-slate-400">
                            No fee plans configured yet.
                          </td>
                        </tr>
                      ) : (
                        plans
                          .filter(
                            (p) =>
                              !search.trim() ||
                              p.headName.toLowerCase().includes(search.toLowerCase()) ||
                              p.classes.join(" ").toLowerCase().includes(search.toLowerCase())
                          )
                          .map((p) => (
                            <tr key={p.id}>
                              <td className="py-3 px-4 font-bold">{p.headName}</td>
                              <td className="py-3 px-4">
                                <div className="flex flex-wrap gap-1">
                                  {(p.classes.length > 0 ? p.classes : ["All"]).map((c) => (
                                    <span
                                      key={c}
                                      className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[10px] font-semibold"
                                    >
                                      {c}
                                    </span>
                                  ))}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-slate-500 font-medium">
                                {p.category || "NA"}
                              </td>
                              <td className="py-3 px-4 font-bold text-emerald-600">
                                {Number(p.value || 0).toFixed(2)}
                              </td>
                              <td className="py-3 px-4">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 text-[10px] font-mono">
                                  {p.dueDate}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingPlanId(p.id);
                                      setPlanHead(p.headName);
                                      setPlanClasses(p.classes);
                                      setPlanCategory(p.category || "NA");
                                      setPlanDueDate(p.dueDate);
                                      setPlanValue(String(p.value || ""));
                                    }}
                                    title="Edit Plan"
                                    aria-label="Edit Plan"
                                    className="uiverse-pill-btn uiverse-pill-sm bg-blue-50 text-blue-600 hover:bg-blue-100"
                                  >
                                    <span className="uiverse-pill-icon"><Pencil className="h-3.5 w-3.5" /></span>
                                    <span className="uiverse-pill-label">Edit</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeletePlan(p.id)}
                                    title="Delete Plan"
                                    aria-label="Delete Plan"
                                    className="uiverse-pill-btn uiverse-pill-sm bg-rose-50 text-rose-600 hover:bg-rose-100"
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
              </Card>
            </div>
          )}
        </>
      )}

      <Modal
        isOpen={Boolean(quickAddType)}
        onClose={() => setQuickAddType(null)}
        title={
          quickAddType === "group"
            ? "Add Fee Group"
            : quickAddType === "account"
            ? "Add Bank / Ledger Account"
            : "Add Fee Category"
        }
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const val = quickAddVal.trim();
            if (!val) return;
            if (quickAddType === "group") {
              setGroupOptions((prev) => (prev.includes(val) ? prev : [...prev, val]));
              setGroupName(val);
            } else if (quickAddType === "account") {
              setAccountOptions((prev) => (prev.includes(val) ? prev : [...prev, val]));
              setAccountName(val);
            } else if (quickAddType === "category") {
              setCategoryOptions((prev) => (prev.includes(val) ? prev : [...prev, val]));
              setPlanCategory(val);
            }
            setQuickAddType(null);
          }}
          className="space-y-3 text-xs"
        >
          <input
            autoFocus
            required
            value={quickAddVal}
            onChange={(e) => setQuickAddVal(e.target.value)}
            placeholder="Enter name..."
            className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setQuickAddType(null)}>
              Cancel
            </Button>
            <Button type="submit" size="sm">
              Add
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
