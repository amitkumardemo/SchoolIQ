"use client";

import React, { useState, useMemo } from "react";
import {
  Receipt,
  Search,
  Printer,
  Download,
  Eye,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { AnimatedDownloadButton } from "@/components/ui/AnimatedDownloadButton";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { FinanceNav } from "@/components/finance/FinanceNav";
import { MOCK_RECEIPTS } from "@/data/finance/mockData";
import { FeeReceipt } from "@/types/finance";

export const FeeReceiptsView: React.FC = () => {
  const [receipts] = useState<FeeReceipt[]>(MOCK_RECEIPTS);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedModeFilter, setSelectedModeFilter] = useState("All");
  const [selectedReceiptForPreview, setSelectedReceiptForPreview] =
    useState<FeeReceipt | null>(MOCK_RECEIPTS[0] || null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const formatINR = (val: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(val);
  };

  const filteredReceipts = useMemo(() => {
    return receipts.filter((rec) => {
      const matchesMode =
        selectedModeFilter === "All" || rec.paymentMode === selectedModeFilter;
      const matchesSearch =
        rec.receiptNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        rec.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        rec.admissionNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
        rec.transactionRef.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesMode && matchesSearch;
    });
  }, [receipts, selectedModeFilter, searchQuery]);

  const handleOpenReceipt = (rec: FeeReceipt) => {
    setSelectedReceiptForPreview(rec);
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fee Receipts Repository"
        subtitle="Search, view, audit, and re-print official institutional payment vouchers with counter signatures."
        breadcrumbs={[
          { label: "Finance", href: "/finance" },
          { label: "Receipts" },
        ]}
      />

      <FinanceNav />

      {/* Filter and Search Bar */}
      <Card className="border border-slate-200/80 bg-white shadow-xs">
        <CardContent className="p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Payment Mode</label>
              <select
                value={selectedModeFilter}
                onChange={(e) => setSelectedModeFilter(e.target.value)}
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-medium text-slate-800 bg-white"
              >
                <option value="All">All Payment Modes</option>
                <option value="UPI">UPI (GooglePay / PhonePe)</option>
                <option value="Card">Card / POS Terminal</option>
                <option value="Cash">Cash Counter</option>
                <option value="Bank Transfer">Bank Transfer (NEFT)</option>
                <option value="Cheque">Bank Cheque</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Search Receipts</label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Receipt number (REC-2026-####), student name, admission no, or UPI ref..."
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

      {/* Receipts Table */}
      <Card className="border border-slate-200/80 bg-white shadow-xs overflow-hidden">
        <CardHeader className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/50 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-blue-600" />
            <CardTitle className="text-sm font-semibold text-slate-900">
              Generated Payment Receipts
            </CardTitle>
            <span className="text-xs bg-slate-200 text-slate-700 font-semibold px-2 py-0.5 rounded-full">
              {filteredReceipts.length} Records
            </span>
          </div>
          <div className="text-xs text-slate-500">
            Immutable Financial Vouchers
          </div>
        </CardHeader>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/80 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Receipt No</th>
                <th className="py-3 px-4">Student & Class</th>
                <th className="py-3 px-4">Fee Period</th>
                <th className="py-3 px-4">Paid Amount</th>
                <th className="py-3 px-4">Payment Mode</th>
                <th className="py-3 px-4">Date & Time</th>
                <th className="py-3 px-4">Cashier</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredReceipts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    No receipt records found matching search.
                  </td>
                </tr>
              ) : (
                filteredReceipts.map((rec) => (
                  <tr key={rec.receiptNumber} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-blue-600">
                      {rec.receiptNumber}
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{rec.studentName}</div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        {rec.admissionNo} • {rec.className}-{rec.sectionName}
                      </div>
                    </td>

                    <td className="py-3 px-4 text-slate-700 font-medium">
                      {rec.feePeriod}
                    </td>

                    <td className="py-3 px-4 font-mono font-bold text-slate-900">
                      {formatINR(rec.paidAmount)}
                    </td>

                    <td className="py-3 px-4">
                      <span className="inline-block px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-800">
                        {rec.paymentMode}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-slate-600">
                      <div>{rec.date}</div>
                      <div className="text-[10px] text-slate-400">{rec.time}</div>
                    </td>

                    <td className="py-3 px-4 text-slate-600 text-[11px] truncate max-w-[150px]">
                      {rec.cashierName}
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenReceipt(rec)}
                          className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 hover:border-blue-500 hover:bg-blue-50 text-blue-600"
                          title="View & Print Voucher"
                          aria-label="View & Print Voucher"
                        >
                          <span className="uiverse-pill-icon"><Eye className="w-3.5 h-3.5" /></span>
                          <span className="uiverse-pill-label">View Receipt</span>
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

      {/* Printable Receipt Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Official School Fee Receipt"
        size="lg"
      >
        {selectedReceiptForPreview && (
          <div className="space-y-4 text-xs">
            {/* The Receipt Document Container */}
            <div className="p-6 border-2 border-slate-300 rounded-xl bg-white space-y-4 shadow-sm text-slate-800">
              {/* Institutional Header */}
              <div className="text-center border-b border-slate-200 pb-4">
                <div className="font-extrabold text-base uppercase tracking-wider text-slate-900">
                  DELHI PUBLIC ACADEMY
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Sector 14, Institutional Area, New Delhi • Affiliation No. 2130000
                </div>
                <div className="inline-block px-3 py-1 bg-slate-100 text-slate-800 font-bold uppercase tracking-wider text-[11px] rounded-full mt-2">
                  OFFICIAL FEE RECEIPT (STUDENT COPY)
                </div>
              </div>

              {/* Receipt & Student Details 2-Column Grid */}
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div className="space-y-1">
                  <div>
                    <span className="text-slate-500">Student Name: </span>
                    <strong className="text-slate-900">{selectedReceiptForPreview.studentName}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Admission No: </span>
                    <strong className="font-mono text-slate-900">{selectedReceiptForPreview.admissionNo}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Class & Section: </span>
                    <strong className="text-slate-900">
                      {selectedReceiptForPreview.className}-{selectedReceiptForPreview.sectionName} (Roll #{selectedReceiptForPreview.rollNumber})
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Parent / Guardian: </span>
                    <strong className="text-slate-900">{selectedReceiptForPreview.fatherName}</strong>
                  </div>
                </div>

                <div className="space-y-1 text-right">
                  <div>
                    <span className="text-slate-500">Receipt Number: </span>
                    <strong className="font-mono text-blue-700 font-bold">
                      {selectedReceiptForPreview.receiptNumber}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Date & Time: </span>
                    <strong className="font-mono text-slate-800">
                      {selectedReceiptForPreview.date}, {selectedReceiptForPreview.time}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Academic Session: </span>
                    <strong className="text-slate-800">{selectedReceiptForPreview.academicSession}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Payment Instrument: </span>
                    <strong className="text-slate-800">{selectedReceiptForPreview.paymentMode}</strong>
                  </div>
                </div>
              </div>

              {/* Itemized Table */}
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200 text-[11px]">
                      <th className="p-2.5">S.No</th>
                      <th className="p-2.5">Fee Head Description</th>
                      <th className="p-2.5 text-right">Amount (INR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedReceiptForPreview.breakdown.map((item, i) => (
                      <tr key={i}>
                        <td className="p-2.5 font-mono text-slate-400">{i + 1}</td>
                        <td className="p-2.5 font-semibold text-slate-800">{item.headName}</td>
                        <td className="p-2.5 text-right font-mono font-bold text-slate-900">
                          {formatINR(item.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t border-slate-200 bg-slate-50 font-bold">
                    <tr>
                      <td colSpan={2} className="p-2.5 text-right">
                        Total Amount Received:
                      </td>
                      <td className="p-2.5 text-right font-mono text-emerald-700 text-sm">
                        {formatINR(selectedReceiptForPreview.paidAmount)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Balances & Settlement Summary */}
              <div className="grid grid-cols-2 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                <div>
                  <span className="text-slate-500">Transaction Reference: </span>
                  <span className="font-mono text-slate-800 font-semibold">
                    {selectedReceiptForPreview.transactionRef}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-slate-500">Remaining Dues Balance: </span>
                  <strong className={selectedReceiptForPreview.currentBalance > 0 ? "text-rose-600 font-mono" : "text-emerald-700 font-mono"}>
                    {formatINR(selectedReceiptForPreview.currentBalance)}
                  </strong>
                </div>
              </div>

              {/* Signatures */}
              <div className="flex justify-between items-end pt-8 text-xs text-slate-500">
                <div className="text-center">
                  <div className="border-t border-slate-300 pt-1 w-36">Depositor Signature</div>
                </div>
                <div className="text-center">
                  <div className="font-semibold text-slate-800">{selectedReceiptForPreview.cashierName}</div>
                  <div className="border-t border-slate-300 pt-1 w-44">Authorized Cashier Stamp</div>
                </div>
              </div>
            </div>

            {/* Modal Controls */}
            <div className="flex justify-between items-center pt-2 border-t border-slate-100">
              <AnimatedDownloadButton
                label="Download"
                doneLabel="Open"
                onClick={() => alert("Downloading PDF copy of receipt...")}
                title="Download PDF"
              />
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsModalOpen(false)}
                >
                  Close
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => alert("Sending print job to connected laser printer...")}
                  leftIcon={<Printer className="w-4 h-4" />}
                >
                  Print Receipt
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
