"use client";

import React, { useState } from "react";
import {
  FileSpreadsheet,
  Printer,
  CheckCircle2,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { FinanceNav } from "@/components/finance/FinanceNav";
import { MOCK_CLASSES } from "@/data/academics/mockData";

type ReportType =
  | "daily-collection"
  | "monthly-matrix"
  | "student-ledger"
  | "outstanding-dues"
  | "scholarships"
  | "refunds";

export const FinanceReportsView: React.FC = () => {
  const [selectedReport, setSelectedReport] = useState<ReportType>("daily-collection");
  const [selectedSession, setSelectedSession] = useState("2026-2027");
  const [selectedMonth, setSelectedMonth] = useState("November 2026");
  const [selectedClassId, setSelectedClassId] = useState("cls-10");

  const formatINR = (val: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(val);
  };

  const handleExport = (format: "Excel" | "PDF" | "CSV") => {
    alert(`Generating ${selectedReport.toUpperCase()} report in ${format} format... Download starting.`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Finance Reports & Revenue Analytics"
        subtitle="Generate statutory auditor schedules, collection summaries, class-wise realization matrices, and refund ledgers."
        breadcrumbs={[
          { label: "Finance", href: "/finance" },
          { label: "Reports" },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Export Excel"
              onClick={() => handleExport("Excel")}
              leftIcon={<FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
            />
            <Button
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Print Report"
              onClick={() => handleExport("PDF")}
              leftIcon={<Printer className="w-4 h-4 text-slate-600 dark:text-slate-300" />}
            />
          </div>
        }
      />

      <FinanceNav />

      {/* Report Switcher Tabs */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-2.5">
        {[
          { id: "daily-collection", label: "Daily Cashier Summary", desc: "Day-end reconciliation" },
          { id: "monthly-matrix", label: "Monthly Class Matrix", desc: "Realization by grade" },
          { id: "outstanding-dues", label: "Defaulter & Dues List", desc: "Aging breakdown" },
          { id: "student-ledger", label: "Student Ledger", desc: "Individual statements" },
          { id: "scholarships", label: "Scholarship Audit", desc: "Concession subsidies" },
          { id: "refunds", label: "Caution Refund Log", desc: "Security returns" },
        ].map((tab) => {
          const isActive = selectedReport === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedReport(tab.id as ReportType)}
              className={`p-3 rounded-xl border text-left transition-all ${
                isActive
                  ? "border-blue-600 bg-blue-50/70 shadow-2xs ring-1 ring-blue-600"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <div className={`text-xs font-bold ${isActive ? "text-blue-700" : "text-slate-800"}`}>
                {tab.label}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">{tab.desc}</div>
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <Card className="border border-slate-200/80 bg-white shadow-xs">
        <CardContent className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Academic Session</label>
              <select
                value={selectedSession}
                onChange={(e) => setSelectedSession(e.target.value)}
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-medium text-slate-800 bg-white"
              >
                <option value="2026-2027">Session 2026-2027</option>
                <option value="2025-2026">Session 2025-2026</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Target Month</label>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-medium text-slate-800 bg-white"
              >
                <option value="November 2026">November 2026</option>
                <option value="October 2026">October 2026</option>
                <option value="September 2026">September 2026</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Class</label>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-medium text-slate-800 bg-white"
              >
                <option value="all">All Grades</option>
                {MOCK_CLASSES.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Document Report Preview Card */}
      <Card className="border border-slate-200/80 bg-white shadow-xs overflow-hidden">
        <div className="p-6 border-b border-slate-200 bg-slate-50/60 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600 mb-1">
              ANVAYROBO SchoolIQ Financial Intelligence Engine
            </div>
            <h3 className="text-base font-bold text-slate-900">
              {selectedReport === "daily-collection" && "Daily Cashier Collection & Payment Mode Reconciliation"}
              {selectedReport === "monthly-matrix" && `Monthly Class-wise Fee Realization Matrix (${selectedMonth})`}
              {selectedReport === "outstanding-dues" && "Comprehensive Defaulter & Aging Fee Dues Statement"}
              {selectedReport === "student-ledger" && "Individual Student Fee Ledger & Balance Summary"}
              {selectedReport === "scholarships" && "Statutory Scholarship & Concession Sanction Audit"}
              {selectedReport === "refunds" && "Caution Money & Security Deposit Refund Ledger"}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Verified by Chief Bursar &bull; Formatted for Board of Governors Audit
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs px-2.5 py-1 rounded bg-emerald-100 text-emerald-800 font-bold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Books Reconciled
            </span>
          </div>
        </div>

        {/* Dynamic Table Preview */}
        <div className="overflow-x-auto p-4 sm:p-6">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100/70 font-semibold text-slate-700">
                <th className="py-2.5 px-3">Grade / Category</th>
                <th className="py-2.5 px-3">Enrolled</th>
                <th className="py-2.5 px-3 text-right">Expected Budget</th>
                <th className="py-2.5 px-3 text-right text-emerald-700">Collected</th>
                <th className="py-2.5 px-3 text-right text-rose-700">Pending Dues</th>
                <th className="py-2.5 px-3 text-right">Realization %</th>
                <th className="py-2.5 px-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {[
                { cls: "Class 10 (Secondary)", enrolled: 114, exp: 7387200, col: 6520000, pen: 867200, pct: "88.3%" },
                { cls: "Class 11 (Senior Science)", enrolled: 88, exp: 7260000, col: 6240000, pen: 1020000, pct: "86.0%" },
                { cls: "Class 12 (Senior Commerce)", enrolled: 90, exp: 7425000, col: 6710000, pen: 715000, pct: "90.4%" },
                { cls: "Class 9 (High School)", enrolled: 110, exp: 6840000, col: 5690000, pen: 1150000, pct: "83.2%" },
                { cls: "Class 8 (Middle Wing)", enrolled: 120, exp: 5400000, col: 4590000, pen: 810000, pct: "85.0%" },
                { cls: "Primary Wing (Class 1-5)", enrolled: 520, exp: 9200000, col: 7920000, pen: 1280000, pct: "86.1%" },
              ].map((row, i) => (
                <tr key={i} className="hover:bg-slate-50/80">
                  <td className="py-2.5 px-3 font-semibold text-slate-900">{row.cls}</td>
                  <td className="py-2.5 px-3 font-mono">{row.enrolled}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-medium">{formatINR(row.exp)}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700">{formatINR(row.col)}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-700">{formatINR(row.pen)}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">{row.pct}</td>
                  <td className="py-2.5 px-3 text-center">
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full">
                      On Track
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 border-t-2 border-slate-300 font-bold text-slate-900">
                <td className="py-3 px-3">Institutional Total:</td>
                <td className="py-3 px-3 font-mono">1,042</td>
                <td className="py-3 px-3 text-right font-mono">{formatINR(43512200)}</td>
                <td className="py-3 px-3 text-right font-mono text-emerald-700">{formatINR(37670000)}</td>
                <td className="py-3 px-3 text-right font-mono text-rose-700">{formatINR(5842200)}</td>
                <td className="py-3 px-3 text-right font-mono">86.6%</td>
                <td className="py-3 px-3 text-center text-xs text-blue-700 font-semibold">Audited</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>
    </div>
  );
};
