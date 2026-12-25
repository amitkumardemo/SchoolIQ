/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Plus,
  Calendar,
  Search,
  Loader2,
  Trash2,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Modal } from "@/components/ui/Modal";
import { StaffNav } from "@/components/staff/StaffNav";
import { useToast } from "@/components/ui/Toast";

interface StaffLeaveRequest {
  id: string;
  membershipId: string;
  employeeId: string;
  employeeName: string;
  designation: string;
  department: string;
  avatarUrl?: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  status: "Pending" | "Approved" | "Rejected";
  appliedOn: string;
  reviewedBy?: string;
  reviewedOn?: string;
  reviewRemarks?: string;
}

interface BackendStaffOption {
  membershipId: string;
  employeeId: string;
  name: string;
  designation: string;
  department: string;
  avatarUrl?: string;
}

const DEFAULT_QUOTAS = [
  { leaveType: "Casual Leave", totalQuota: 12 },
  { leaveType: "Sick Leave", totalQuota: 10 },
  { leaveType: "Earned Leave", totalQuota: 15 },
];

export const LeaveManagementView: React.FC = () => {
  const { toast } = useToast();
  const [requests, setRequests] = useState<StaffLeaveRequest[]>([]);
  const [staffList, setStaffList] = useState<BackendStaffOption[]>([]);
  const [counts, setCounts] = useState({
    total: 0,
    pending: 0,
    approvedThisMonth: 0,
    onLeaveToday: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"pending" | "all" | "balances">("pending");
  const [searchQuery, setSearchQuery] = useState("");

  // Review modal state
  const [reviewingRequest, setReviewingRequest] = useState<StaffLeaveRequest | null>(null);
  const [reviewAction, setReviewAction] = useState<"Approve" | "Reject">("Approve");
  const [reviewRemarks, setReviewRemarks] = useState("");
  const [isReviewing, setIsReviewing] = useState(false);

  // Apply Leave Modal state
  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newLeave, setNewLeave] = useState({
    membershipId: "",
    leaveType: "Casual Leave",
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    reason: "",
  });

  const loadLeaves = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/attendance/staff/leaves", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed to load leave records");
      setRequests(Array.isArray(json?.requests) ? json.requests : []);
      const staff = Array.isArray(json?.staff) ? (json.staff as BackendStaffOption[]) : [];
      setStaffList(staff);
      setNewLeave((prev) => ({
        ...prev,
        membershipId: prev.membershipId || staff[0]?.membershipId || "",
      }));
      if (json?.counts) {
        setCounts({
          total: Number(json.counts.total || 0),
          pending: Number(json.counts.pending || 0),
          approvedThisMonth: Number(json.counts.approvedThisMonth || 0),
          onLeaveToday: Number(json.counts.onLeaveToday || 0),
        });
      }
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not load staff leaves",
        variant: "danger",
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadLeaves();
  }, [loadLeaves]);

  const pendingRequests = useMemo(
    () => requests.filter((r) => r.status === "Pending"),
    [requests]
  );

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return requests;
    return requests.filter(
      (r) =>
        r.employeeName.toLowerCase().includes(q) ||
        r.employeeId.toLowerCase().includes(q) ||
        r.leaveType.toLowerCase().includes(q)
    );
  }, [requests, searchQuery]);

  const staffBalances = useMemo(() => {
    const totalQuotaSum = DEFAULT_QUOTAS.reduce((s, q) => s + q.totalQuota, 0);
    return staffList.map((emp) => {
      const approved = requests.filter(
        (r) => r.membershipId === emp.membershipId && r.status === "Approved"
      );
      const balances = DEFAULT_QUOTAS.map((q) => {
        const used = approved
          .filter((r) => r.leaveType === q.leaveType)
          .reduce((s, r) => s + Number(r.totalDays || 0), 0);
        return {
          leaveType: q.leaveType,
          totalQuota: q.totalQuota,
          available: Math.max(0, q.totalQuota - used),
        };
      });
      const totalAvailable = balances.reduce((s, b) => s + b.available, 0);
      return { ...emp, balances, totalAvailable, totalQuotaSum };
    });
  }, [staffList, requests]);

  const avgBalance = useMemo(() => {
    if (staffBalances.length === 0) return 0;
    const sum = staffBalances.reduce((s, e) => s + e.totalAvailable, 0);
    return Number((sum / staffBalances.length).toFixed(1));
  }, [staffBalances]);

  const handleOpenReview = (req: StaffLeaveRequest, action: "Approve" | "Reject") => {
    setReviewingRequest(req);
    setReviewAction(action);
    setReviewRemarks(
      action === "Approve"
        ? "Approved. Reliever coverage confirmed."
        : "Rejected due to academic schedule requirements."
    );
  };

  const handleConfirmReview = async () => {
    if (!reviewingRequest) return;
    setIsReviewing(true);
    try {
      const res = await fetch(
        `/api/attendance/staff/leaves/${encodeURIComponent(reviewingRequest.id)}/review`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: reviewAction,
            reviewRemarks,
          }),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Could not review leave");
      toast({
        title:
          reviewAction === "Approve"
            ? "Leave approved & synced to Staff Attendance (Paid Leave)."
            : "Leave application rejected.",
        variant: reviewAction === "Approve" ? "success" : "info",
      });
      setReviewingRequest(null);
      await loadLeaves();
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Failed to review leave",
        variant: "danger",
      });
    } finally {
      setIsReviewing(false);
    }
  };

  const handleApplyLeave = async () => {
    if (!newLeave.membershipId) {
      toast({ title: "Please select an employee.", variant: "danger" });
      return;
    }
    if (!newLeave.reason.trim()) {
      toast({ title: "Please enter a reason for the leave application.", variant: "danger" });
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/attendance/staff/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newLeave),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Could not submit leave");
      toast({ title: "Leave application submitted!", variant: "success" });
      setIsApplyModalOpen(false);
      setNewLeave((prev) => ({ ...prev, reason: "" }));
      await loadLeaves();
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Failed to submit leave",
        variant: "danger",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteLeave = async (id: string) => {
    try {
      const res = await fetch(`/api/attendance/staff/leaves/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to remove leave");
      toast({ title: "Leave record removed", variant: "info" });
      await loadLeaves();
    } catch {
      toast({ title: "Could not remove leave record", variant: "danger" });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Faculty & Staff Leave Administration"
        subtitle="Process absence applications, manage leave entitlement quotas, and auto-sync approved leaves with Payroll."
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
            <Clock className="h-3.5 w-3.5" /> {counts.pending} Pending Approval
          </span>
        }
        actions={
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsApplyModalOpen(true)}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Apply Leave
          </Button>
        }
      />

      <StaffNav />

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Pending Approvals</span>
            <AlertTriangle className="h-4 w-4 text-purple-600" />
          </div>
          <div className="text-2xl font-bold text-purple-700 mt-2">{counts.pending}</div>
          <div className="text-[11px] text-purple-600 font-medium mt-0.5">Awaiting Admin sign</div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Approved This Month</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-600 mt-2">{counts.approvedThisMonth}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Synced with Payroll</div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Currently On Leave</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-amber-600 mt-2">{counts.onLeaveToday} Staff</div>
          <div className="text-[11px] text-amber-700 mt-0.5">Active today</div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Average Leave Balance</span>
            <Calendar className="h-4 w-4 text-electric-blue" />
          </div>
          <div className="text-2xl font-bold text-deep-navy dark:text-white mt-2">
            {avgBalance} Days
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Per employee remaining</div>
        </div>
      </div>

      {/* Sub Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-2">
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
            Employee Leave Balances ({staffBalances.length})
          </button>
        </div>

        <div className="relative">
          <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search staff or leave type..."
            className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 w-52"
          />
        </div>
      </div>

      {isLoading ? (
        <Card className="p-8 text-center">
          <OrbitLoader size="sm" label="loading" />
        </Card>
      ) : (
        <>
          {/* TAB 1: PENDING QUEUE */}
          {activeTab === "pending" && (
            <div className="space-y-4">
              {pendingRequests.length === 0 ? (
                <Card className="p-8 text-center text-slate-400 text-xs">
                  <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto mb-2" />
                  No pending leave applications. Click &quot;Apply Leave&quot; to submit one.
                </Card>
              ) : (
                pendingRequests.map((req) => (
                  <Card
                    key={req.id}
                    className="shadow-2xs border-slate-200 hover:border-purple-200 transition-all"
                  >
                    <CardContent className="p-4">
                      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          {req.avatarUrl ? (
                            <img
                              src={req.avatarUrl}
                              alt={req.employeeName}
                              className="w-11 h-11 rounded-full object-cover border border-slate-200"
                            />
                          ) : (
                            <div className="w-11 h-11 rounded-full bg-blue-600/10 text-blue-700 flex items-center justify-center font-bold text-sm border border-blue-200">
                              {req.employeeName.slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-deep-navy dark:text-white text-sm">
                                {req.employeeName}
                              </span>
                              <span className="text-[10px] font-mono text-slate-400">
                                ({req.employeeId})
                              </span>
                            </div>
                            <div className="text-xs text-slate-500">
                              {req.designation} • {req.department}
                            </div>
                            <div className="mt-1 flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                {req.leaveType}
                              </span>
                              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                {req.startDate} to {req.endDate} ({req.totalDays} Days)
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-end md:self-center">
                          <button
                            type="button"
                            title="Reject Leave"
                            aria-label="Reject Leave"
                            onClick={() => handleOpenReview(req, "Reject")}
                            className="uiverse-pill-btn uiverse-pill-sm border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                          >
                            <span className="uiverse-pill-icon"><XCircle className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Reject</span>
                          </button>
                          <button
                            type="button"
                            title="Approve Leave"
                            aria-label="Approve Leave"
                            onClick={() => handleOpenReview(req, "Approve")}
                            className="uiverse-pill-btn uiverse-pill-sm bg-emerald-600 text-white hover:bg-emerald-700 shadow-2xs"
                          >
                            <span className="uiverse-pill-icon"><CheckCircle2 className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Approve Leave</span>
                          </button>
                        </div>
                      </div>

                      <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 bg-slate-50/60 dark:bg-slate-900/40 p-2.5 rounded-lg">
                        <strong className="text-slate-700 dark:text-slate-200">Reason:</strong> &quot;
                        {req.reason}&quot;
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          )}

          {/* TAB 2: ALL APPLICATIONS */}
          {activeTab === "all" && (
            <Card className="shadow-2xs border-slate-200 dark:border-slate-800">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-slate-500 font-semibold uppercase text-[11px]">
                        <th className="py-3 px-4">Applicant</th>
                        <th className="py-3 px-4">Leave Type</th>
                        <th className="py-3 px-4">Duration</th>
                        <th className="py-3 px-4">Applied On</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Review Remarks</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredRequests.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-slate-400">
                            No leave applications found.
                          </td>
                        </tr>
                      ) : (
                        filteredRequests.map((r) => (
                          <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/30">
                            <td className="py-3 px-4 font-bold text-deep-navy dark:text-white">
                              {r.employeeName}
                              <div className="text-[10px] text-slate-400 font-mono font-normal">
                                {r.employeeId}
                              </div>
                            </td>
                            <td className="py-3 px-4 font-semibold text-slate-700 dark:text-slate-200">
                              {r.leaveType}
                            </td>
                            <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                              {r.startDate} to {r.endDate} ({r.totalDays}d)
                            </td>
                            <td className="py-3 px-4 font-mono text-slate-500">{r.appliedOn}</td>
                            <td className="py-3 px-4">
                              <StatusBadge
                                status={
                                  r.status === "Approved"
                                    ? "success"
                                    : r.status === "Pending"
                                    ? "warning"
                                    : "error"
                                }
                                label={r.status}
                              />
                            </td>
                            <td className="py-3 px-4 text-slate-500 italic max-w-xs truncate">
                              {r.reviewRemarks || r.reason}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => void handleDeleteLeave(r.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                title="Delete record"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* TAB 3: BALANCES */}
          {activeTab === "balances" && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {staffBalances
                .filter(
                  (e) =>
                    !searchQuery.trim() ||
                    e.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    e.employeeId.toLowerCase().includes(searchQuery.toLowerCase())
                )
                .map((emp) => (
                  <Card key={emp.membershipId} className="shadow-2xs border-slate-200 dark:border-slate-800">
                    <CardHeader className="pb-2">
                      <div className="flex items-center gap-3">
                        {emp.avatarUrl ? (
                          <img
                            src={emp.avatarUrl}
                            alt={emp.name}
                            className="w-9 h-9 rounded-full object-cover border"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-blue-600/10 text-blue-700 flex items-center justify-center font-bold text-xs border border-blue-200">
                            {emp.name.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <CardTitle className="text-sm font-bold text-deep-navy dark:text-white">
                            {emp.name}
                          </CardTitle>
                          <div className="text-[11px] text-slate-400">
                            {emp.employeeId} • {emp.designation}
                          </div>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-2 text-xs">
                      {emp.balances.map((b) => (
                        <div
                          key={b.leaveType}
                          className="flex items-center justify-between py-1 border-b border-slate-100 dark:border-slate-800 last:border-0"
                        >
                          <span className="text-slate-600 dark:text-slate-300">{b.leaveType}:</span>
                          <span className="font-bold text-deep-navy dark:text-white">
                            {b.available} Left{" "}
                            <span className="text-slate-400 font-normal">/ {b.totalQuota}</span>
                          </span>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                ))}
            </div>
          )}
        </>
      )}

      {/* Review Dialog */}
      <Modal
        isOpen={Boolean(reviewingRequest)}
        onClose={() => setReviewingRequest(null)}
        title={`${reviewAction} Leave Application`}
      >
        {reviewingRequest && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500">
              {reviewAction} application for <strong>{reviewingRequest.employeeName}</strong> (
              {reviewingRequest.leaveType}, {reviewingRequest.totalDays} Days).
            </p>

            <div className="text-xs">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Administrative Remarks / Decision Note *
              </label>
              <textarea
                rows={3}
                value={reviewRemarks}
                onChange={(e) => setReviewRemarks(e.target.value)}
                className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setReviewingRequest(null)}>
                Cancel
              </Button>
              <Button
                variant={reviewAction === "Approve" ? "primary" : "secondary"}
                size="sm"
                isLoading={isReviewing}
                onClick={() => void handleConfirmReview()}
              >
                Confirm {reviewAction}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Apply Leave Modal */}
      <Modal
        isOpen={isApplyModalOpen}
        onClose={() => setIsApplyModalOpen(false)}
        title="Submit Leave Application"
      >
        <div className="space-y-4">
          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Select Employee *
              </label>
              <select
                value={newLeave.membershipId}
                onChange={(e) => setNewLeave({ ...newLeave, membershipId: e.target.value })}
                className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {staffList.map((e) => (
                  <option key={e.membershipId} value={e.membershipId}>
                    {e.name} ({e.employeeId} - {e.designation})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Leave Type *
              </label>
              <select
                value={newLeave.leaveType}
                onChange={(e) => setNewLeave({ ...newLeave, leaveType: e.target.value })}
                className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="Casual Leave">Casual Leave (CL)</option>
                <option value="Sick Leave">Sick Leave (SL)</option>
                <option value="Earned Leave">Earned Leave (EL)</option>
                <option value="Compensatory Off">Compensatory Off (CO)</option>
                <option value="Maternity Leave">Maternity Leave</option>
                <option value="Paternity Leave">Paternity Leave</option>
                <option value="Unpaid Leave">Unpaid Leave (LWP)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={newLeave.startDate}
                  onChange={(e) => setNewLeave({ ...newLeave, startDate: e.target.value })}
                  className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={newLeave.endDate}
                  onChange={(e) => setNewLeave({ ...newLeave, endDate: e.target.value })}
                  className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Reason for Leave *
              </label>
              <textarea
                rows={3}
                value={newLeave.reason}
                onChange={(e) => setNewLeave({ ...newLeave, reason: e.target.value })}
                placeholder="State the justification, illness symptoms, or travel details..."
                className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setIsApplyModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={isSubmitting}
              onClick={() => void handleApplyLeave()}
            >
              Submit Application
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
