/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState } from "react";
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Calendar,
  Search,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { StaffNav } from "@/components/staff/StaffNav";
import { MOCK_LEAVE_REQUESTS, MOCK_EMPLOYEES } from "@/data/staff/mockData";
import { LeaveRequest, LeaveType } from "@/types/staff";

export const LeaveManagementView: React.FC = () => {
  const [requests, setRequests] = useState<LeaveRequest[]>(MOCK_LEAVE_REQUESTS);
  const [activeTab, setActiveTab] = useState<"pending" | "all" | "balances">("pending");
  const [searchQuery, setSearchQuery] = useState("");

  // Review modal state
  const [reviewingRequest, setReviewingRequest] = useState<LeaveRequest | null>(null);
  const [reviewAction, setReviewAction] = useState<"Approve" | "Reject">("Approve");
  const [reviewRemarks, setReviewRemarks] = useState("");

  // Apply Leave Modal state
  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);
  const [newLeave, setNewLeave] = useState({
    employeeId: "EMP-0101",
    leaveType: "Casual Leave" as LeaveType,
    startDate: "2026-11-15",
    endDate: "2026-11-16",
    reason: "",
  });

  const pendingRequests = requests.filter((r) => r.status === "Pending");
  const filteredRequests = requests.filter(
    (r) =>
      r.employeeName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.employeeId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.leaveType.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleOpenReview = (req: LeaveRequest, action: "Approve" | "Reject") => {
    setReviewingRequest(req);
    setReviewAction(action);
    setReviewRemarks(
      action === "Approve" ? "Approved. Reliever coverage confirmed." : "Rejected due to critical examination duties."
    );
  };

  const handleConfirmReview = () => {
    if (!reviewingRequest) return;

    setRequests((prev) =>
      prev.map((r) =>
        r.id === reviewingRequest.id
          ? {
              ...r,
              status: reviewAction === "Approve" ? "Approved" : "Rejected",
              reviewedBy: "Dr. Arvind Swaminathan (Principal)",
              reviewedOn: "2026-11-04",
              reviewRemarks,
            }
          : r
      )
    );

    setReviewingRequest(null);
  };

  const handleApplyLeave = () => {
    if (!newLeave.reason) {
      alert("Please enter a reason for the leave application.");
      return;
    }

    const emp = MOCK_EMPLOYEES.find((e) => e.id === newLeave.employeeId) || MOCK_EMPLOYEES[0];
    const created: LeaveRequest = {
      id: `LR-2026-${Date.now().toString().slice(-3)}`,
      employeeId: emp.id,
      employeeName: emp.fullName,
      department: emp.department,
      avatarUrl: emp.avatarUrl,
      leaveType: newLeave.leaveType,
      startDate: newLeave.startDate,
      endDate: newLeave.endDate,
      totalDays: 2,
      reason: newLeave.reason,
      status: "Pending",
      appliedOn: "2026-11-04",
    };

    setRequests([created, ...requests]);
    setIsApplyModalOpen(false);
    setNewLeave({
      employeeId: "EMP-0101",
      leaveType: "Casual Leave",
      startDate: "2026-11-15",
      endDate: "2026-11-16",
      reason: "",
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title="Faculty & Staff Leave Administration"
        subtitle="Process absence applications, manage leave entitlement quotas, and oversee substitute coverage."
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
            <Clock className="h-3.5 w-3.5" /> {pendingRequests.length} Pending Approval
          </span>
        }
        actions={
          <Button
            variant="primary"
            size="sm"
            iconOnly
            tooltip="Apply for Leave"
            onClick={() => setIsApplyModalOpen(true)}
            leftIcon={<Plus className="h-4 w-4" />}
          />
        }
      />

      <StaffNav />

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Pending Approvals</span>
            <AlertTriangle className="h-4 w-4 text-purple-600" />
          </div>
          <div className="text-2xl font-bold text-purple-700 mt-2">{pendingRequests.length}</div>
          <div className="text-[11px] text-purple-600 font-medium mt-0.5">Awaiting Principal sign</div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Approved This Month</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-600 mt-2">18</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Reliever assigned</div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Currently On Leave</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-amber-600 mt-2">6 Staff</div>
          <div className="text-[11px] text-amber-700 mt-0.5">Today (04-Nov)</div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Average Leave Balance</span>
            <Calendar className="h-4 w-4 text-electric-blue" />
          </div>
          <div className="text-2xl font-bold text-deep-navy mt-2">14.2 Days</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Per employee remaining</div>
        </div>
      </div>

      {/* Sub Tabs */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab("pending")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
              activeTab === "pending"
                ? "bg-purple-50 text-purple-800 border border-purple-200 font-bold"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span>Pending Approvals Queue</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-purple-600 text-white font-bold">
              {pendingRequests.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab("all")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === "all"
                ? "bg-electric-blue text-white font-bold"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            All Applications History ({requests.length})
          </button>

          <button
            onClick={() => setActiveTab("balances")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === "balances"
                ? "bg-electric-blue text-white font-bold"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Employee Leave Balances
          </button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search staff or leave type..."
            className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 w-48"
          />
        </div>
      </div>

      {/* TAB 1: PENDING QUEUE */}
      {activeTab === "pending" && (
        <div className="space-y-4">
          {pendingRequests.length === 0 ? (
            <Card className="p-8 text-center text-slate-400 text-xs">
              <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto mb-2" />
              All leave applications have been reviewed!
            </Card>
          ) : (
            pendingRequests.map((req) => (
              <Card key={req.id} className="shadow-2xs border-slate-200 hover:border-purple-200 transition-all">
                <CardContent className="p-4">
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={req.avatarUrl}
                        alt={req.employeeName}
                        className="w-11 h-11 rounded-full object-cover border border-slate-200"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-deep-navy text-sm">{req.employeeName}</span>
                          <span className="text-[10px] font-mono text-slate-400">({req.employeeId})</span>
                        </div>
                        <div className="text-xs text-slate-500">{req.department}</div>
                        <div className="mt-1 flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            {req.leaveType}
                          </span>
                          <span className="text-xs font-semibold text-slate-700">
                            {req.startDate} to {req.endDate} ({req.totalDays} Days)
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end md:self-center">
                      <button
                        onClick={() => handleOpenReview(req, "Reject")}
                        className="px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-bold transition-all"
                      >
                        Reject
                      </button>
                      <button
                        onClick={() => handleOpenReview(req, "Approve")}
                        className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-bold transition-all shadow-2xs"
                      >
                        Approve Leave
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-600 bg-slate-50/60 p-2.5 rounded-lg">
                    <strong className="text-slate-700">Reason:</strong> &quot;{req.reason}&quot;
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* TAB 2: ALL APPLICATIONS */}
      {activeTab === "all" && (
        <Card className="shadow-2xs border-slate-200">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b text-slate-500 font-semibold uppercase text-[11px]">
                    <th className="py-3 px-4">Applicant</th>
                    <th className="py-3 px-4">Leave Type</th>
                    <th className="py-3 px-4">Duration</th>
                    <th className="py-3 px-4">Applied On</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Review Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRequests.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-bold text-deep-navy">
                        {r.employeeName}
                        <div className="text-[10px] text-slate-400 font-mono font-normal">{r.employeeId}</div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-700">{r.leaveType}</td>
                      <td className="py-3 px-4 text-slate-600">
                        {r.startDate} to {r.endDate} ({r.totalDays}d)
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-500">{r.appliedOn}</td>
                      <td className="py-3 px-4">
                        <StatusBadge
                          status={r.status === "Approved" ? "success" : r.status === "Pending" ? "warning" : "error"}
                          label={r.status}
                        />
                      </td>
                      <td className="py-3 px-4 text-slate-500 italic max-w-xs truncate">
                        {r.reviewRemarks || r.reason}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 3: BALANCES */}
      {activeTab === "balances" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {MOCK_EMPLOYEES.map((emp) => (
            <Card key={emp.id} className="shadow-2xs border-slate-200">
              <CardHeader className="pb-2">
                <div className="flex items-center gap-3">
                  <img src={emp.avatarUrl} alt={emp.fullName} className="w-9 h-9 rounded-full object-cover border" />
                  <div>
                    <CardTitle className="text-sm font-bold text-deep-navy">{emp.fullName}</CardTitle>
                    <div className="text-[11px] text-slate-400">{emp.designation}</div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {emp.leaveBalances.map((b) => (
                  <div key={b.leaveType} className="flex items-center justify-between py-1 border-b border-slate-100 last:border-0">
                    <span className="text-slate-600">{b.leaveType}:</span>
                    <span className="font-bold text-deep-navy">
                      {b.available} Left <span className="text-slate-400 font-normal">/ {b.totalQuota}</span>
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Review Dialog */}
      {reviewingRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl animate-in zoom-in-95 duration-200">
            <h3 className="font-bold text-deep-navy text-base">
              {reviewAction} Leave Application
            </h3>
            <p className="text-xs text-slate-500">
              {reviewAction} application for <strong>{reviewingRequest.employeeName}</strong> ({reviewingRequest.leaveType}, {reviewingRequest.totalDays} Days).
            </p>

            <div className="text-xs">
              <label className="block font-semibold text-slate-700 mb-1">Administrative Remarks / Decision Note *</label>
              <textarea
                rows={3}
                value={reviewRemarks}
                onChange={(e) => setReviewRemarks(e.target.value)}
                className="w-full p-2.5 rounded-lg border border-slate-200 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setReviewingRequest(null)}>
                Cancel
              </Button>
              <Button
                variant={reviewAction === "Approve" ? "primary" : "secondary"}
                size="sm"
                onClick={handleConfirmReview}
              >
                Confirm {reviewAction}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Apply Leave Modal */}
      {isApplyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-deep-navy text-base">Submit Leave Application</h3>
              <button onClick={() => setIsApplyModalOpen(false)} className="text-slate-400">✕</button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Select Employee *</label>
                <select
                  value={newLeave.employeeId}
                  onChange={(e) => setNewLeave({ ...newLeave, employeeId: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-slate-200 bg-white"
                >
                  {MOCK_EMPLOYEES.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.fullName} ({e.id} - {e.designation})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Leave Type *</label>
                <select
                  value={newLeave.leaveType}
                  onChange={(e) => setNewLeave({ ...newLeave, leaveType: e.target.value as LeaveType })}
                  className="w-full p-2.5 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="Casual Leave">Casual Leave (CL)</option>
                  <option value="Sick Leave">Sick Leave (SL)</option>
                  <option value="Earned Leave">Earned Leave (EL)</option>
                  <option value="Compensatory Off">Compensatory Off (CO)</option>
                  <option value="Maternity Leave">Maternity Leave</option>
                  <option value="Paternity Leave">Paternity Leave</option>
                  <option value="Unpaid Leave">Unpaid Leave</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={newLeave.startDate}
                    onChange={(e) => setNewLeave({ ...newLeave, startDate: e.target.value })}
                    className="w-full p-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">End Date</label>
                  <input
                    type="date"
                    value={newLeave.endDate}
                    onChange={(e) => setNewLeave({ ...newLeave, endDate: e.target.value })}
                    className="w-full p-2 rounded-lg border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Reason for Leave *</label>
                <textarea
                  rows={3}
                  value={newLeave.reason}
                  onChange={(e) => setNewLeave({ ...newLeave, reason: e.target.value })}
                  placeholder="State the justification, illness symptoms, or travel details..."
                  className="w-full p-2.5 rounded-lg border border-slate-200"
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setIsApplyModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleApplyLeave}>
                Submit Application
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
