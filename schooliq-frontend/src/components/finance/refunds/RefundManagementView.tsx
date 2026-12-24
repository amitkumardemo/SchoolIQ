"use client";

import React, { useState, useMemo, useRef } from "react";
import {
  RotateCcw,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Plus,
  DollarSign,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { FinanceNav } from "@/components/finance/FinanceNav";
import { MOCK_REFUND_REQUESTS } from "@/data/finance/mockData";
import { RefundRequest, RefundStatus } from "@/types/finance";

export const RefundManagementView: React.FC = () => {
  const [refunds, setRefunds] = useState<RefundRequest[]>(MOCK_REFUND_REQUESTS);
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");

  // Modals state
  const [selectedRefundForAction, setSelectedRefundForAction] =
    useState<RefundRequest | null>(null);
  const [actionType, setActionType] = useState<"Approve" | "Reject" | null>(null);
  const [actionRemarks, setActionRemarks] = useState("");
  const [payoutMode, setPayoutMode] = useState<RefundRequest["payoutMode"]>(
    "Bank Transfer (NEFT)"
  );
  const [showCreateModal, setShowCreateModal] = useState(false);

  // New Request Form
  const nextIdRef = useRef(100);
  const [formStudentName, setFormStudentName] = useState("");
  const [formAdmissionNo, setFormAdmissionNo] = useState("");
  const [formClass, setFormClass] = useState("Class 10");
  const [formRefundAmount, setFormRefundAmount] = useState(15000);
  const [formHead, setFormHead] = useState<RefundRequest["refundableHead"]>("Caution Money");
  const [formReason, setFormReason] = useState("");

  const formatINR = (val: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(val);
  };

  const filteredRefunds = useMemo(() => {
    return refunds.filter((item) => {
      const matchesStatus =
        selectedStatusFilter === "All" || item.status === selectedStatusFilter;
      const matchesSearch =
        item.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.requestNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.admissionNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.originalReceiptNo.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesStatus && matchesSearch;
    });
  }, [refunds, selectedStatusFilter, searchQuery]);

  const stats = useMemo(() => {
    const total = refunds.length;
    const pending = refunds.filter((r) => r.status === "Pending").length;
    const approved = refunds.filter((r) => r.status === "Approved" || r.status === "Processed").length;
    const totalDisbursed = refunds
      .filter((r) => r.status === "Processed")
      .reduce((sum, r) => sum + r.requestedRefundAmount, 0);
    return { total, pending, approved, totalDisbursed };
  }, [refunds]);

  const handleOpenAction = (req: RefundRequest, type: "Approve" | "Reject") => {
    setSelectedRefundForAction(req);
    setActionType(type);
    setActionRemarks(
      type === "Approve"
        ? "Caution money clearance verified by Accounts & Library. Sanctioned."
        : "Rejection: Service term completed, caution money forfeited."
    );
  };

  const handleConfirmAction = () => {
    if (!selectedRefundForAction || !actionType) return;
    const newStatus: RefundStatus = actionType === "Approve" ? "Approved" : "Rejected";

    setRefunds((prev) =>
      prev.map((r) =>
        r.id === selectedRefundForAction.id
          ? {
              ...r,
              status: newStatus,
              reviewedBy: "Principal Dr. Rajesh Sharma",
              approvalRemarks: actionRemarks,
              payoutMode: actionType === "Approve" ? payoutMode : undefined,
              processedDate: actionType === "Approve" ? "2026-11-05" : undefined,
            }
          : r
      )
    );

    setSelectedRefundForAction(null);
    setActionType(null);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formStudentName || !formAdmissionNo) return;

    const newReq: RefundRequest = {
      id: `ref-${++nextIdRef.current}`,
      requestNumber: `REF-2026-00${nextIdRef.current}`,
      studentId: `stu-custom-${nextIdRef.current}`,
      studentName: formStudentName,
      admissionNo: formAdmissionNo,
      className: formClass,
      parentName: "Parent / Guardian",
      parentContact: "+91 98000 00000",
      originalReceiptNo: "REC-2026-0922",
      originalAmountPaid: 25000,
      requestedRefundAmount: Number(formRefundAmount),
      refundableHead: formHead,
      reason: formReason || "Caution money return upon school transfer",
      requestDate: "2026-11-05",
      status: "Pending",
    };

    setRefunds([newReq, ...refunds]);
    setShowCreateModal(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fee Refund & Caution Money Management"
        subtitle="Process security deposit refunds, TC clearance settlements, overpayment adjustments, and approval audit workflows."
        breadcrumbs={[
          { label: "Finance", href: "/finance" },
          { label: "Refunds" },
        ]}
        actions={
          <Button
            variant="primary"
            size="sm"
            iconOnly
            tooltip="Initiate Refund Request"
            onClick={() => setShowCreateModal(true)}
            leftIcon={<Plus className="w-4 h-4" />}
          />
        }
      />

      <FinanceNav />

      {/* KPI Stats Strip */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="border border-slate-200/80 bg-white shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Refund Claims
            </span>
            <RotateCcw className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{stats.total} Requests</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Session 2026-27</div>
        </Card>

        <Card className="border border-amber-200 bg-amber-50/40 shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-700 uppercase tracking-wider">
              Pending Clearance
            </span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-700">{stats.pending} Claims</div>
          <div className="text-[11px] text-amber-600/90 mt-0.5">Awaiting Bursar / Principal Sign-off</div>
        </Card>

        <Card className="border border-emerald-200 bg-emerald-50/40 shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
              Approved Claims
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-700">{stats.approved} Claims</div>
          <div className="text-[11px] text-emerald-600/90 mt-0.5">Sanctioned & Audited</div>
        </Card>

        <Card className="border border-purple-200 bg-purple-50/40 shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-purple-700 uppercase tracking-wider">
              Total Disbursed
            </span>
            <DollarSign className="w-4 h-4 text-purple-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-purple-700 font-mono">
            {formatINR(stats.totalDisbursed)}
          </div>
          <div className="text-[11px] text-purple-600 mt-0.5">Executed via NEFT</div>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <Card className="border border-slate-200/80 bg-white shadow-xs">
        <CardContent className="p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Status Filter</label>
              <select
                value={selectedStatusFilter}
                onChange={(e) => setSelectedStatusFilter(e.target.value)}
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-medium text-slate-800 bg-white"
              >
                <option value="All">All Statuses</option>
                <option value="Pending">Pending Review</option>
                <option value="Approved">Approved (Awaiting Payout)</option>
                <option value="Processed">Processed (Completed)</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Search Claims</label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Request number (REF-2026-####), student name, or original receipt..."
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

      {/* Table */}
      <Card className="border border-slate-200/80 bg-white shadow-xs overflow-hidden">
        <CardHeader className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/50 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-blue-600" />
            <CardTitle className="text-sm font-semibold text-slate-900">
              Refund & Caution Clearance Vouchers
            </CardTitle>
            <span className="text-xs bg-slate-200 text-slate-700 font-semibold px-2 py-0.5 rounded-full">
              {filteredRefunds.length} Claims
            </span>
          </div>
          <div className="text-xs text-slate-500">
            Mandatory Two-Tier Principal Authorization
          </div>
        </CardHeader>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/80 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Req No</th>
                <th className="py-3 px-4">Student & Class</th>
                <th className="py-3 px-4">Original Voucher</th>
                <th className="py-3 px-4">Refund Category</th>
                <th className="py-3 px-4">Requested Refund</th>
                <th className="py-3 px-4 min-w-[200px]">Reason & Audit Remarks</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredRefunds.map((row) => {
                const isPending = row.status === "Pending";

                return (
                  <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900">
                      {row.requestNumber}
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{row.studentName}</div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        {row.admissionNo} • {row.className}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-mono text-blue-600 font-medium">
                        {row.originalReceiptNo}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Paid: {formatINR(row.originalAmountPaid)}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-[11px] font-semibold">
                        {row.refundableHead}
                      </span>
                    </td>

                    <td className="py-3 px-4 font-mono font-extrabold text-rose-700 text-sm">
                      {formatINR(row.requestedRefundAmount)}
                    </td>

                    <td className="py-3 px-4 text-slate-600">
                      <p className="line-clamp-2">{row.reason}</p>
                      {row.approvalRemarks && (
                        <div className="text-[10px] text-emerald-700 italic mt-0.5 font-medium">
                          Signed: &ldquo;{row.approvalRemarks}&rdquo;
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          row.status === "Processed"
                            ? "bg-purple-100 text-purple-800"
                            : row.status === "Approved"
                            ? "bg-emerald-100 text-emerald-800"
                            : row.status === "Pending"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right">
                      {isPending ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            title="Sanction Refund"
                            aria-label="Sanction Refund"
                            onClick={() => handleOpenAction(row, "Approve")}
                            className="uiverse-pill-btn uiverse-pill-sm bg-emerald-600 hover:bg-emerald-700 text-white"
                          >
                            <span className="uiverse-pill-icon"><CheckCircle2 className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Sanction</span>
                          </button>
                          <button
                            type="button"
                            title="Reject Refund"
                            aria-label="Reject Refund"
                            onClick={() => handleOpenAction(row, "Reject")}
                            className="uiverse-pill-btn uiverse-pill-sm bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200"
                          >
                            <span className="uiverse-pill-icon"><XCircle className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Reject</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400 italic">Resolved</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Sanction / Reject Action Modal */}
      <Modal
        isOpen={Boolean(selectedRefundForAction && actionType)}
        onClose={() => {
          setSelectedRefundForAction(null);
          setActionType(null);
        }}
        title={`${actionType} Refund Claim: ${selectedRefundForAction?.requestNumber}`}
        size="md"
      >
        {selectedRefundForAction && (
          <div className="space-y-4 text-xs">
            <p className="text-slate-600">
              You are about to {actionType?.toLowerCase()} refund claim for{" "}
              <strong>{selectedRefundForAction.studentName}</strong> of amount{" "}
              <strong className="text-rose-700 font-mono">
                {formatINR(selectedRefundForAction.requestedRefundAmount)}
              </strong>
              .
            </p>

            {actionType === "Approve" && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Disbursement Payout Mode:
                </label>
                <select
                  value={payoutMode}
                  onChange={(e) =>
                    setPayoutMode(e.target.value as RefundRequest["payoutMode"])
                  }
                  className="w-full h-8 px-2.5 border border-slate-300 rounded text-slate-800 text-xs"
                >
                  <option value="Bank Transfer (NEFT)">Bank Transfer (NEFT Direct)</option>
                  <option value="Cheque">Account Payee Cheque</option>
                  <option value="Cash">Cash Counter Voucher</option>
                </select>
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Official Review Remark / Audit Stamp:
              </label>
              <textarea
                rows={2}
                value={actionRemarks}
                onChange={(e) => setActionRemarks(e.target.value)}
                className="w-full p-2 border border-slate-300 rounded text-slate-800 text-xs focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedRefundForAction(null);
                  setActionType(null);
                }}
              >
                Cancel
              </Button>
              <Button
                variant={actionType === "Approve" ? "primary" : "outline"}
                size="sm"
                onClick={handleConfirmAction}
                className={actionType === "Reject" ? "bg-rose-600 text-white hover:bg-rose-700" : ""}
              >
                Confirm {actionType}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Initiate Refund Desk Entry Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Initiate Security Deposit / Caution Refund"
        size="md"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Student Full Name *</label>
            <input
              type="text"
              required
              placeholder="e.g. Aditya Khurana"
              value={formStudentName}
              onChange={(e) => setFormStudentName(e.target.value)}
              className="w-full h-8 px-3 border border-slate-300 rounded text-slate-800 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Admission No *</label>
              <input
                type="text"
                required
                placeholder="ADM-2025-0911"
                value={formAdmissionNo}
                onChange={(e) => setFormAdmissionNo(e.target.value)}
                className="w-full h-8 px-3 border border-slate-300 rounded text-slate-800 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Class</label>
              <input
                type="text"
                value={formClass}
                onChange={(e) => setFormClass(e.target.value)}
                className="w-full h-8 px-3 border border-slate-300 rounded text-slate-800 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Refund Head</label>
              <select
                value={formHead}
                onChange={(e) =>
                  setFormHead(e.target.value as RefundRequest["refundableHead"])
                }
                className="w-full h-8 px-2 border border-slate-300 rounded text-slate-800 text-xs"
              >
                <option value="Caution Money">Caution Money</option>
                <option value="Security Deposit">Security Deposit</option>
                <option value="Tuition Fee Overpayment">Tuition Fee Overpayment</option>
                <option value="Admission Cancellation">Admission Cancellation</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Refund Amount (₹) *</label>
              <input
                type="number"
                min="1"
                required
                value={formRefundAmount}
                onChange={(e) => setFormRefundAmount(Number(e.target.value))}
                className="w-full h-8 px-3 border border-slate-300 rounded text-slate-800 text-xs font-mono font-bold"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Refund Justification / Reason *</label>
            <textarea
              required
              rows={2}
              placeholder="Reason for refund and clearance details..."
              value={formReason}
              onChange={(e) => setFormReason(e.target.value)}
              className="w-full p-2 border border-slate-300 rounded text-slate-800 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={() => setShowCreateModal(false)}
            >
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Submit Refund Claim
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
