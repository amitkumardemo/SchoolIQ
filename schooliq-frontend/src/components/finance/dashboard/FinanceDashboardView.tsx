"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Receipt,
  Plus,
  ChevronRight,
  ExternalLink,
} from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { FinanceNav } from "@/components/finance/FinanceNav";
import {
  MOCK_FINANCE_KPIS,
  MOCK_MONTHLY_COLLECTION_TREND,
  MOCK_CLASSWISE_COLLECTION_DATA,
  MOCK_PAYMENT_MODE_DISTRIBUTION,
  MOCK_TRANSACTIONS,
  MOCK_PENDING_DUES,
} from "@/data/finance/mockData";

export const FinanceDashboardView: React.FC = () => {
  const kpis = MOCK_FINANCE_KPIS;

  const formatINR = (val: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Finance & Fee Management Command Center"
        subtitle="Institutional revenue intelligence, fee collection counter, installment ledger, and statutory audit compliance."
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Finance" },
        ]}
        actions={
          <div className="flex items-center gap-2.5">
            <Link href="/finance/reports">
              <Button variant="outline" size="sm">
                Financial Reports
              </Button>
            </Link>
            <Button
              href="/finance/collection"
              variant="primary"
              size="sm"
              iconOnly
              tooltip="New Fee Collection"
              leftIcon={<Plus className="w-4 h-4" />}
            />
          </div>
        }
      />

      <FinanceNav />

      {/* 8 Primary Financial KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
        <Card className="border border-slate-200/80 bg-white shadow-xs p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Total Expected
          </div>
          <div className="mt-1.5 text-lg font-bold text-slate-900 truncate">
            {formatINR(kpis.totalFeeExpected)}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Session 2026-27</div>
        </Card>

        <Card className="border border-emerald-200 bg-emerald-50/40 shadow-xs p-3.5">
          <div className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">
            Collected
          </div>
          <div className="mt-1.5 text-lg font-bold text-emerald-700 truncate">
            {formatINR(kpis.totalFeeCollected)}
          </div>
          <div className="text-[10px] text-emerald-600/90 font-medium mt-0.5">
            {kpis.collectionRatePercentage}% Realized
          </div>
        </Card>

        <Card className="border border-amber-200 bg-amber-50/40 shadow-xs p-3.5">
          <div className="text-[11px] font-bold text-amber-700 uppercase tracking-wider">
            Pending Dues
          </div>
          <div className="mt-1.5 text-lg font-bold text-amber-700 truncate">
            {formatINR(kpis.pendingDues)}
          </div>
          <div className="text-[10px] text-amber-600 mt-0.5">Scheduled installm.</div>
        </Card>

        <Card className="border border-rose-200 bg-rose-50/40 shadow-xs p-3.5">
          <div className="text-[11px] font-bold text-rose-700 uppercase tracking-wider">
            Overdue
          </div>
          <div className="mt-1.5 text-lg font-bold text-rose-700 truncate">
            {formatINR(kpis.overdueAmount)}
          </div>
          <div className="text-[10px] text-rose-600 font-semibold mt-0.5">
            Late fee applied
          </div>
        </Card>

        <Card className="border border-blue-200 bg-blue-50/40 shadow-xs p-3.5">
          <div className="text-[11px] font-bold text-blue-700 uppercase tracking-wider">
            This Month
          </div>
          <div className="mt-1.5 text-lg font-bold text-blue-700 truncate">
            {formatINR(kpis.collectionThisMonth)}
          </div>
          <div className="text-[10px] text-blue-600 mt-0.5">November 2026</div>
        </Card>

        <Card className="border border-teal-200 bg-teal-50/40 shadow-xs p-3.5">
          <div className="text-[11px] font-bold text-[#00BFA6] uppercase tracking-wider">
            Today
          </div>
          <div className="mt-1.5 text-lg font-bold text-slate-900 truncate">
            {formatINR(kpis.todayCollection)}
          </div>
          <div className="text-[10px] text-teal-700 font-semibold mt-0.5">
            Live Counter Sync
          </div>
        </Card>

        <Card className="border border-slate-200/80 bg-white shadow-xs p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Due Students
          </div>
          <div className="mt-1.5 text-lg font-bold text-slate-900">
            {kpis.studentsWithPendingFees}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Of 1,420 Enrolled</div>
        </Card>

        <Card className="border border-purple-200 bg-purple-50/40 shadow-xs p-3.5">
          <div className="text-[11px] font-bold text-purple-700 uppercase tracking-wider">
            Realization
          </div>
          <div className="mt-1.5 text-lg font-bold text-purple-700">
            {kpis.collectionRatePercentage}%
          </div>
          <div className="text-[10px] text-purple-600 mt-0.5">+4.2% YoY growth</div>
        </Card>
      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Collection Trend Area Chart (2 Cols) */}
        <Card className="lg:col-span-2 border border-slate-200/80 bg-white shadow-xs">
          <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm font-bold text-slate-900">
                Monthly Revenue Realization Trend (FY 2026-27)
              </CardTitle>
              <p className="text-xs text-slate-500 mt-0.5">
                Expected budget vs actual fee deposited through all channels
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" />
                <span className="text-slate-600">Collected Fee</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300 inline-block" />
                <span className="text-slate-500">Expected</span>
              </span>
            </div>
          </CardHeader>

          <CardContent className="p-4 pt-6">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={MOCK_MONTHLY_COLLECTION_TREND}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="colorCollected" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 11, fill: "#64748B" }}
                    axisLine={{ stroke: "#CBD5E1" }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "#64748B" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`}
                  />
                  <Tooltip
                    formatter={(val: unknown) => [
                      formatINR(Number(val)),
                      "Amount",
                    ]}
                    contentStyle={{
                      backgroundColor: "#081B4B",
                      color: "#FFFFFF",
                      borderRadius: "8px",
                      border: "none",
                      fontSize: "12px",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="expected"
                    stroke="#94A3B8"
                    strokeDasharray="4 4"
                    fill="none"
                    strokeWidth={1.5}
                  />
                  <Area
                    type="monotone"
                    dataKey="collected"
                    stroke="#2563EB"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#colorCollected)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Payment Mode Distribution Donut (1 Col) */}
        <Card className="border border-slate-200/80 bg-white shadow-xs">
          <CardHeader className="p-4 border-b border-slate-100">
            <CardTitle className="text-sm font-bold text-slate-900">
              Payment Mode Distribution
            </CardTitle>
            <p className="text-xs text-slate-500 mt-0.5">
              Breakdown by transaction volume & instrument
            </p>
          </CardHeader>

          <CardContent className="p-4 flex flex-col items-center justify-between">
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={MOCK_PAYMENT_MODE_DISTRIBUTION}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={75}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {MOCK_PAYMENT_MODE_DISTRIBUTION.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: unknown) => [`${value}% Share`, "Share"]}
                    contentStyle={{
                      backgroundColor: "#081B4B",
                      color: "#FFFFFF",
                      borderRadius: "8px",
                      border: "none",
                      fontSize: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* Legend List */}
            <div className="w-full space-y-2 mt-2 pt-2 border-t border-slate-100 text-xs">
              {MOCK_PAYMENT_MODE_DISTRIBUTION.map((mode) => (
                <div key={mode.name} className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: mode.color }}
                    />
                    <span className="text-slate-700 font-medium">{mode.name}</span>
                  </span>
                  <span className="font-bold text-slate-900">{mode.value}%</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Second Row: Class-wise Bar Chart & Defaulter Watchlist */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Class-wise Fee Realization Bar Chart (2 Cols) */}
        <Card className="lg:col-span-2 border border-slate-200/80 bg-white shadow-xs">
          <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm font-bold text-slate-900">
                Class-wise Fee Realization & Dues Breakdown
              </CardTitle>
              <p className="text-xs text-slate-500 mt-0.5">
                Collected vs outstanding balance comparison per academic grade
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-blue-600 inline-block" />
                <span className="text-slate-600">Collected</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 inline-block" />
                <span className="text-slate-600">Pending Dues</span>
              </span>
            </div>
          </CardHeader>

          <CardContent className="p-4 pt-6">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={MOCK_CLASSWISE_COLLECTION_DATA}
                  margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis
                    dataKey="className"
                    tick={{ fontSize: 11, fill: "#64748B" }}
                    axisLine={{ stroke: "#CBD5E1" }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "#64748B" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`}
                  />
                  <Tooltip
                    formatter={(val: unknown) => [
                      formatINR(Number(val)),
                      "Amount",
                    ]}
                    contentStyle={{
                      backgroundColor: "#081B4B",
                      color: "#FFFFFF",
                      borderRadius: "8px",
                      border: "none",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="collected" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="pending" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Defaulter / Overdue Watchlist (1 Col) */}
        <Card className="border border-slate-200/80 bg-white shadow-xs flex flex-col justify-between">
          <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600" />
              <CardTitle className="text-sm font-bold text-slate-900">
                Critical Defaulter Watchlist
              </CardTitle>
            </div>
            <Link
              href="/finance/dues"
              className="text-xs text-blue-600 font-semibold hover:underline flex items-center"
            >
              View All 182
            </Link>
          </CardHeader>

          <CardContent className="p-4 space-y-3 flex-1 overflow-y-auto max-h-72">
            {MOCK_PENDING_DUES.slice(0, 4).map((due) => (
              <div
                key={due.id}
                className="p-3 rounded-lg border border-slate-200 hover:border-slate-300 transition-colors bg-slate-50/50 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-bold text-slate-900 flex items-center gap-1.5">
                    {due.studentName}
                    <span className="text-[10px] font-mono bg-slate-200 px-1 rounded">
                      {due.className}-{due.sectionName}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {due.installmentTitle} •{" "}
                    <span className="text-rose-600 font-semibold">
                      {due.daysOverdue} days overdue
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <div className="font-bold text-slate-900 font-mono">
                    {formatINR(due.totalDue)}
                  </div>
                  <span className="text-[10px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.2 rounded">
                    High Priority
                  </span>
                </div>
              </div>
            ))}
          </CardContent>

          <div className="p-3 border-t border-slate-100 bg-slate-50/60 flex items-center justify-between text-xs">
            <span className="text-slate-500">Total 4 Defaulters Shown</span>
            <Link
              href="/finance/dues"
              className="text-blue-600 font-semibold hover:underline flex items-center gap-1"
            >
              Issue Notice Batch <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </Card>
      </div>

      {/* Third Row: Recent Transactions Table */}
      <Card className="border border-slate-200/80 bg-white shadow-xs overflow-hidden">
        <CardHeader className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/50 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-blue-600" />
            <CardTitle className="text-sm font-semibold text-slate-900">
              Recent Fee Counter Transactions
            </CardTitle>
            <span className="text-xs bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full">
              Live
            </span>
          </div>
          <Link
            href="/finance/transactions"
            className="text-xs text-blue-600 font-semibold hover:underline flex items-center gap-1"
          >
            All Transactions <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </CardHeader>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/80 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Receipt No</th>
                <th className="py-3 px-4">Student & Class</th>
                <th className="py-3 px-4">Amount Paid</th>
                <th className="py-3 px-4">Mode</th>
                <th className="py-3 px-4">Transaction Ref</th>
                <th className="py-3 px-4">Date & Time</th>
                <th className="py-3 px-4">Cashier / Collected By</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {MOCK_TRANSACTIONS.map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-4 font-mono font-bold text-blue-600">
                    {tx.receiptNumber}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900">{tx.studentName}</div>
                    <div className="text-[11px] text-slate-400 font-mono">
                      {tx.admissionNo} • {tx.className}-{tx.sectionName}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono font-bold text-slate-900">
                    {formatINR(tx.amountPaid)}
                  </td>
                  <td className="py-3 px-4">
                    <span className="inline-block px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700">
                      {tx.paymentMode}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-slate-500 truncate max-w-[140px]">
                    {tx.transactionRef}
                  </td>
                  <td className="py-3 px-4 text-slate-600">
                    <div>{tx.paymentDate}</div>
                    <div className="text-[10px] text-slate-400">{tx.paymentTime}</div>
                  </td>
                  <td className="py-3 px-4 text-slate-600 text-[11px]">
                    {tx.collectedBy}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <Link
                      href={`/finance/receipts?rec=${tx.receiptNumber}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800"
                    >
                      Receipt <ExternalLink className="w-3 h-3" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
