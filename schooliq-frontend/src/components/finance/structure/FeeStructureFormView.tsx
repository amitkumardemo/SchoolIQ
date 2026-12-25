"use client";

import React, { useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Layers,
  Plus,
  Trash2,
  Save,
  ArrowLeft,
  CheckCircle2,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { FinanceNav } from "@/components/finance/FinanceNav";
import { MOCK_CLASSES } from "@/data/academics/mockData";
import { FeeCategory, FeeFrequency, FeeHeadItem } from "@/types/finance";

const FEE_CATEGORIES: FeeCategory[] = [
  "Tuition Fee",
  "Admission Fee",
  "Registration Fee",
  "Examination Fee",
  "Transport Fee",
  "Library Fee",
  "Laboratory Fee",
  "Activity Fee",
  "Other Charges",
];

const FREQUENCIES: FeeFrequency[] = [
  "Annually",
  "Quarterly",
  "Half-Yearly",
  "Monthly",
  "One-time",
];

export const FeeStructureFormView: React.FC = () => {
  const router = useRouter();
  const nextIdRef = useRef(100);

  const [name, setName] = useState("Middle Wing Composite Structure (Class 6 - 8)");
  const [code, setCode] = useState("FEE-2026-MID");
  const [session, setSession] = useState("2026-2027");
  const [classId, setClassId] = useState("cls-10");
  const [installmentsCount, setInstallmentsCount] = useState(4);
  const [lateFeeDailyRate, setLateFeeDailyRate] = useState(50);
  const [gracePeriodDays, setGracePeriodDays] = useState(10);
  const [isSaved, setIsSaved] = useState(false);

  // Dynamic heads list
  const [heads, setHeads] = useState<FeeHeadItem[]>([
    { id: "h-01", name: "Annual Tuition Fee", category: "Tuition Fee", amount: 36000, isMandatory: true, frequency: "Quarterly" },
    { id: "h-02", name: "Science & STEM Lab Charges", category: "Laboratory Fee", amount: 5000, isMandatory: true, frequency: "Annually" },
    { id: "h-03", name: "Library & E-Resources", category: "Library Fee", amount: 2500, isMandatory: true, frequency: "Annually" },
    { id: "h-04", name: "Term Assessment & Report Card", category: "Examination Fee", amount: 3500, isMandatory: true, frequency: "Half-Yearly" },
    { id: "h-05", name: "Sports, Yoga & Cultural Activities", category: "Activity Fee", amount: 4000, isMandatory: true, frequency: "Annually" },
  ]);

  const totalAnnualAmount = heads.reduce((sum, h) => sum + (Number(h.amount) || 0), 0);

  const addHead = () => {
    const newHead: FeeHeadItem = {
      id: `head-${++nextIdRef.current}`,
      name: "",
      category: "Other Charges",
      amount: 1000,
      isMandatory: true,
      frequency: "Quarterly",
    };
    setHeads([...heads, newHead]);
  };

  const removeHead = (id: string) => {
    setHeads(heads.filter((h) => h.id !== id));
  };

  const updateHead = (id: string, field: keyof FeeHeadItem, value: unknown) => {
    setHeads(
      heads.map((h) => (h.id === id ? { ...h, [field]: value } : h))
    );
  };

  const formatINR = (val: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(val);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaved(true);
    setTimeout(() => {
      router.push("/finance/fee-structure");
    }, 1200);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Create New Fee Structure"
        subtitle="Define fee heads, installment schedules, mandatory vs optional categories, and institutional penalty rules."
        breadcrumbs={[
          { label: "Finance", href: "/finance" },
          { label: "Fee Structures", href: "/finance/fee-structure" },
          { label: "New Structure" },
        ]}
        actions={
          <Link href="/finance/fee-structure">
            <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="w-4 h-4" />}>
              Back to Structures
            </Button>
          </Link>
        }
      />

      <FinanceNav />

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Structure Configuration */}
        <Card className="border border-slate-200/80 bg-white shadow-xs">
          <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center gap-2">
            <Layers className="w-4 h-4 text-blue-600" />
            <CardTitle className="text-sm font-bold text-slate-900">
              Basic Structure Parameters
            </CardTitle>
          </CardHeader>

          <CardContent className="p-5 space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">
                  Structure Display Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Senior Secondary Science Wing Structure"
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg text-slate-800 text-xs focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Structure Code *
                </label>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="e.g. FEE-2026-SR-SCI"
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg text-slate-800 font-mono text-xs focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Academic Session *
                </label>
                <select
                  value={session}
                  onChange={(e) => setSession(e.target.value)}
                  className="w-full h-9 px-2.5 border border-slate-300 rounded-lg text-slate-800 text-xs"
                >
                  <option value="2026-2027">Session 2026-2027</option>
                  <option value="2025-2026">Session 2025-2026</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Applicable Grade / Class *
                </label>
                <select
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  className="w-full h-9 px-2.5 border border-slate-300 rounded-lg text-slate-800 text-xs"
                >
                  {MOCK_CLASSES.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Installments Plan
                </label>
                <select
                  value={installmentsCount}
                  onChange={(e) => setInstallmentsCount(Number(e.target.value))}
                  className="w-full h-9 px-2.5 border border-slate-300 rounded-lg text-slate-800 text-xs"
                >
                  <option value={1}>1 Installment (Annual Lumpsum)</option>
                  <option value={2}>2 Installments (Half-Yearly)</option>
                  <option value={4}>4 Installments (Quarterly - Standard)</option>
                  <option value={10}>10 Installments (Monthly)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Late Fee Fine (₹/Day)
                </label>
                <input
                  type="number"
                  min="0"
                  value={lateFeeDailyRate}
                  onChange={(e) => setLateFeeDailyRate(Number(e.target.value))}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg text-slate-800 text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Grace Period (Days from Due Date)
                </label>
                <input
                  type="number"
                  min="0"
                  value={gracePeriodDays}
                  onChange={(e) => setGracePeriodDays(Number(e.target.value))}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg text-slate-800 text-xs"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Dynamic Fee Heads Section */}
        <Card className="border border-slate-200/80 bg-white shadow-xs">
          <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm font-bold text-slate-900">
                Fee Component Heads Breakdown
              </CardTitle>
              <p className="text-xs text-slate-500 mt-0.5">
                Itemize individual charges and configure mandatory vs optional components
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addHead}
              leftIcon={<Plus className="w-3.5 h-3.5" />}
            >
              Add Fee Head
            </Button>
          </CardHeader>

          <CardContent className="p-4 space-y-3">
            <div className="space-y-2.5">
              {heads.map((head, idx) => (
                <div
                  key={head.id}
                  className="grid grid-cols-1 md:grid-cols-12 gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50/50 items-center text-xs"
                >
                  <div className="md:col-span-1 text-slate-400 font-mono font-bold text-center">
                    #{idx + 1}
                  </div>

                  <div className="md:col-span-4">
                    <input
                      type="text"
                      required
                      placeholder="Head Name (e.g. Tuition Fee)"
                      value={head.name}
                      onChange={(e) => updateHead(head.id, "name", e.target.value)}
                      className="w-full h-8 px-2.5 border border-slate-300 rounded bg-white text-slate-800 text-xs font-medium"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <select
                      value={head.category}
                      onChange={(e) => updateHead(head.id, "category", e.target.value as FeeCategory)}
                      className="w-full h-8 px-2 border border-slate-300 rounded bg-white text-slate-800 text-xs"
                    >
                      {FEE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <select
                      value={head.frequency}
                      onChange={(e) => updateHead(head.id, "frequency", e.target.value as FeeFrequency)}
                      className="w-full h-8 px-2 border border-slate-300 rounded bg-white text-slate-800 text-xs"
                    >
                      {FREQUENCIES.map((freq) => (
                        <option key={freq} value={freq}>
                          {freq}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <div className="relative">
                      <span className="absolute left-2.5 top-2 text-slate-400 font-bold">₹</span>
                      <input
                        type="number"
                        min="0"
                        required
                        value={head.amount}
                        onChange={(e) => updateHead(head.id, "amount", Number(e.target.value))}
                        className="w-full h-8 pl-6 pr-2 border border-slate-300 rounded bg-white text-slate-800 font-mono font-bold text-xs"
                      />
                    </div>
                  </div>

                  <div className="md:col-span-1 flex justify-center">
                    <button
                      type="button"
                      onClick={() => removeHead(head.id)}
                      disabled={heads.length <= 1}
                      className="uiverse-pill-btn uiverse-pill-sm text-rose-600 hover:bg-rose-50"
                      title="Remove Head"
                      aria-label="Remove Head"
                    >
                      <span className="uiverse-pill-icon"><Trash2 className="w-4 h-4" /></span>
                      <span className="uiverse-pill-label">Remove</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Total Calculation Banner */}
            <div className="p-4 rounded-xl bg-slate-900 text-white flex items-center justify-between mt-4">
              <div>
                <span className="text-xs text-slate-300 uppercase tracking-wider font-semibold">
                  Computed Annual Fee per Student
                </span>
                <div className="text-2xl font-extrabold text-white mt-0.5 font-mono">
                  {formatINR(totalAnnualAmount)}
                </div>
              </div>
              <div className="text-right text-xs">
                <span className="text-slate-300 block">
                  Per Installment ({installmentsCount} quarters):
                </span>
                <span className="text-base font-bold text-emerald-400 font-mono">
                  ~{formatINR(Math.round(totalAnnualAmount / installmentsCount))}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Submit Actions */}
        <div className="flex items-center justify-end gap-3 pt-2">
          {isSaved && (
            <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> Fee structure saved successfully! Redirecting...
            </span>
          )}
          <Link href="/finance/fee-structure">
            <Button variant="outline" size="md">
              Cancel
            </Button>
          </Link>
          <Button
            type="submit"
            variant="primary"
            size="md"
            leftIcon={<Save className="w-4 h-4" />}
          >
            Publish Fee Structure
          </Button>
        </div>
      </form>
    </div>
  );
};
