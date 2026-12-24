"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  History,
  Search,
  CheckCircle2,
  Clock,
  Eye,
  FileSpreadsheet,
  Receipt,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { FinanceNav } from "@/components/finance/FinanceNav";
import { MOCK_TRANSACTIONS } from "@/data/finance/mockData";
import { FeeTransaction } from "@/types/finance";

export const TransactionsView: React.FC = () => {
  const [transactions] = useState<FeeTransaction[]>(MOCK_TRANSACTIONS);
  const [selectedMode, setSelectedMode] = useState<string>("All");
  const [selectedStatus, setSelectedStatus] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTxForDetail, setSelectedTxForDetail] = useState<FeeTransaction | null>(null);

  const formatINR = (val: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(val);
  };

  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      const matchesMode = selectedMode === "All" || tx.paymentMode === selectedMode;
      const matchesStatus = selectedStatus === "All" || tx.status === selectedStatus;
      const matchesSearch =
        tx.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tx.receiptNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tx.transactionRef.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tx.admissionNo.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesMode && matchesStatus && matchesSearch;
    });
  }, [transactions, selectedMode, selectedStatus, searchQuery]);

  const stats = useMemo(() => {
    const totalVolume = transactions.reduce((sum, tx) => sum + tx.amountPaid, 0);
    const successful = transactions.filter((tx) => tx.status === "Successful").length;
    const pending = transactions.filter((tx) => tx.status === "Pending").length;
    return { totalVolume, count: transactions.length, successful, pending };
  }, [transactions]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Transactions & Payment History"
        subtitle="Chronological transaction audit logs, payment gateway reconciliations, and counter cashier journals."
        breadcrumbs={[
          { label: "Finance", href: "/finance" },
          { label: "Transactions" },
        ]}
        actions={
          <Button
            variant="outline"
            size="sm"
            iconOnly
            tooltip="Export Journal (.xlsx)"
            onClick={() => alert("Exporting transaction journals in Excel format...")}
            leftIcon={<FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
          />
        }
      />

      <FinanceNav />

      {/* KPI Stats Strip */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="border border-slate-200/80 bg-white shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Transactions
            </span>
            <History className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{stats.count} Logs</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Session 2026-27 to date</div>
        </Card>

        <Card className="border border-emerald-200 bg-emerald-50/40 shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
              Settled Volume
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-700 font-mono">
            {formatINR(stats.totalVolume)}
          </div>
          <div className="text-[11px] text-emerald-600/90 mt-0.5">Directly reconciled in bank</div>
        </Card>

        <Card className="border border-amber-200 bg-amber-50/40 shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-700 uppercase tracking-wider">
              Pending Clearing
            </span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-700">{stats.pending} Cheques</div>
          <div className="text-[11px] text-amber-600/90 mt-0.5">Under 48-hr clearing cycle</div>
        </Card>

        <Card className="border border-blue-200 bg-blue-50/40 shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-blue-700 uppercase tracking-wider">
              Reconciliation Rate
            </span>
            <CheckCircle2 className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-blue-700">99.8%</div>
          <div className="text-[11px] text-blue-600/90 mt-0.5">Zero unallocated suspense</div>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <Card className="border border-slate-200/80 bg-white shadow-xs">
        <CardContent className="p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Payment Mode</label>
              <select
                value={selectedMode}
                onChange={(e) => setSelectedMode(e.target.value)}
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-medium text-slate-800 bg-white"
              >
                <option value="All">All Modes</option>
                <option value="UPI">UPI</option>
                <option value="Card">Card</option>
                <option value="Cash">Cash</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Cheque">Cheque</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Status</label>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-medium text-slate-800 bg-white"
              >
                <option value="All">All Statuses</option>
                <option value="Successful">Successful</option>
                <option value="Pending">Pending Clearance</option>
                <option value="Failed">Failed / Bounced</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Search Logs</label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search receipt no, transaction reference, student name, or admission no..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-8 pl-8 pr-2.5 rounded-md border border-slate-300 text-slate-800 bg-white placeholder:text-slate-400"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Transactions Table */}
      <Card className="border border-slate-200/80 bg-white shadow-xs overflow-hidden">
        <CardHeader className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/50 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-blue-600" />
            <CardTitle className="text-sm font-semibold text-slate-900">
              Audit Journal Records
            </CardTitle>
            <span className="text-xs bg-slate-200 text-slate-700 font-semibold px-2 py-0.5 rounded-full">
              {filteredTransactions.length} Entries
            </span>
          </div>
          <div className="text-xs text-slate-500">
            Cryptographically Hash-Chained Ledgers
          </div>
        </CardHeader>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/80 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Receipt No</th>
                <th className="py-3 px-4">Student & Class</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Instrument</th>
                <th className="py-3 px-4">Bank Ref / Details</th>
                <th className="py-3 px-4">Date & Time</th>
                <th className="py-3 px-4">Cashier</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredTransactions.map((tx) => (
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

                  <td className="py-3 px-4 font-mono font-extrabold text-slate-900">
                    {formatINR(tx.amountPaid)}
                  </td>

                  <td className="py-3 px-4">
                    <span className="inline-block px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-800">
                      {tx.paymentMode}
                    </span>
                  </td>

                  <td className="py-3 px-4 font-mono text-[11px] text-slate-500 max-w-[150px] truncate" title={tx.transactionRef}>
                    {tx.transactionRef}
                    {tx.chequeNumber && (
                      <div className="text-[10px] text-slate-400">
                        Chq #{tx.chequeNumber}
                      </div>
                    )}
                  </td>

                  <td className="py-3 px-4 text-slate-600">
                    <div>{tx.paymentDate}</div>
                    <div className="text-[10px] text-slate-400">{tx.paymentTime}</div>
                  </td>

                  <td className="py-3 px-4 text-slate-600 text-[11px] truncate max-w-[140px]">
                    {tx.collectedBy}
                  </td>

                  <td className="py-3 px-4">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        tx.status === "Successful"
                          ? "bg-emerald-100 text-emerald-800"
                          : tx.status === "Pending"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {tx.status}
                    </span>
                  </td>

                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedTxForDetail(tx)}
                      className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 hover:border-blue-500 hover:bg-blue-50 text-blue-600"
                      title="Inspect Transaction"
                      aria-label="Inspect Transaction"
                    >
                      <span className="uiverse-pill-icon"><Eye className="w-3.5 h-3.5" /></span>
                      <span className="uiverse-pill-label">Inspect</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Transaction Details Modal */}
      <Modal
        isOpen={Boolean(selectedTxForDetail)}
        onClose={() => setSelectedTxForDetail(null)}
        title={`Transaction Audit: ${selectedTxForDetail?.receiptNumber}`}
        size="md"
      >
        {selectedTxForDetail && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <span className="text-slate-500 block">Student:</span>
                <span className="font-bold text-slate-900">{selectedTxForDetail.studentName}</span>
                <span className="text-[11px] text-slate-400 block font-mono">
                  {selectedTxForDetail.admissionNo} • {selectedTxForDetail.className}
                </span>
              </div>
              <div className="text-right">
                <span className="text-slate-500 block">Amount Settled:</span>
                <span className="font-mono font-extrabold text-emerald-700 text-base">
                  {formatINR(selectedTxForDetail.amountPaid)}
                </span>
                <span className="text-[11px] text-slate-400 block">
                  Via {selectedTxForDetail.paymentMode}
                </span>
              </div>
            </div>

            <div className="space-y-2 text-slate-700">
              <div className="flex justify-between border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">Transaction Reference:</span>
                <span className="font-mono font-semibold">{selectedTxForDetail.transactionRef}</span>
              </div>
              {selectedTxForDetail.bankName && (
                <div className="flex justify-between border-b border-slate-100 pb-1.5">
                  <span className="text-slate-500">Bank / Drawee:</span>
                  <span className="font-medium">{selectedTxForDetail.bankName}</span>
                </div>
              )}
              {selectedTxForDetail.upiRef && (
                <div className="flex justify-between border-b border-slate-100 pb-1.5">
                  <span className="text-slate-500">Payer VPA:</span>
                  <span className="font-mono">{selectedTxForDetail.upiRef}</span>
                </div>
              )}
              <div className="flex justify-between border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">Time of Deposit:</span>
                <span>
                  {selectedTxForDetail.paymentDate} at {selectedTxForDetail.paymentTime}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">Cashier / Staff:</span>
                <span>{selectedTxForDetail.collectedBy}</span>
              </div>
            </div>

            {/* Fee Breakdown */}
            <div>
              <div className="font-semibold text-slate-800 mb-1.5">Component Breakdown:</div>
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-left text-xs">
                  <tbody className="divide-y divide-slate-100">
                    {selectedTxForDetail.breakdown.map((item, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="p-2 text-slate-700">{item.headName}</td>
                        <td className="p-2 text-right font-mono font-bold text-slate-900">
                          {formatINR(item.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-100">
              <Link href={`/finance/receipts?rec=${selectedTxForDetail.receiptNumber}`}>
                <Button variant="outline" size="sm" leftIcon={<Receipt className="w-4 h-4" />}>
                  Open Printable Receipt
                </Button>
              </Link>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setSelectedTxForDetail(null)}
              >
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
