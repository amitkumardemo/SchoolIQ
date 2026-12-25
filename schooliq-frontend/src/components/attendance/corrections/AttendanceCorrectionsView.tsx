"use client";

import React, { useState, useMemo, useRef } from "react";
import {
  CheckSquare,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Plus,
  ArrowRight,
  User,
  GraduationCap,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { AttendanceNav } from "@/components/attendance/AttendanceNav";
import { MOCK_ATTENDANCE_CORRECTIONS } from "@/data/attendance/mockData";
import {
  AttendanceCorrectionRequest,
  CorrectionApprovalStatus,
  AttendanceStatus,
} from "@/types/attendance";

export const AttendanceCorrectionsView: React.FC = () => {
  const [corrections, setCorrections] = useState<AttendanceCorrectionRequest[]>(
    MOCK_ATTENDANCE_CORRECTIONS
  );
  const [selectedStatusTab, setSelectedStatusTab] = useState<"All" | CorrectionApprovalStatus>("All");
  const [selectedPersonType, setSelectedPersonType] = useState<"All" | "Student" | "Staff">("All");
  const [searchQuery, setSearchQuery] = useState("");

  // Modals
  const [showNewModal, setShowNewModal] = useState(false);
  const [selectedItemForAction, setSelectedItemForAction] = useState<AttendanceCorrectionRequest | null>(null);
  const [actionType, setActionType] = useState<"Approve" | "Reject" | null>(null);
  const [reviewRemarks, setReviewRemarks] = useState("");

  // New Request Form
  const nextIdRef = useRef(200);
  const [formPersonType, setFormPersonType] = useState<"Student" | "Staff">("Student");
  const [formName, setFormName] = useState("");
  const [formIdentifier, setFormIdentifier] = useState("");
  const [formClassOrDept, setFormClassOrDept] = useState("Class 10-A");
  const [formDate, setFormDate] = useState("2026-11-04");
  const [formOriginalStatus, setFormOriginalStatus] = useState<AttendanceStatus>("Absent");
  const [formRequestedStatus, setFormRequestedStatus] = useState<AttendanceStatus>("Present");
  const [formReason, setFormReason] = useState("");

  // Filtered requests
  const filteredCorrections = useMemo(() => {
    return corrections.filter((item) => {
      const matchesTab = selectedStatusTab === "All" || item.approvalStatus === selectedStatusTab;
      const matchesType = selectedPersonType === "All" || item.personType === selectedPersonType;
      const matchesSearch =
        item.personName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.identifier.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.classOrDepartment.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.reason.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesTab && matchesType && matchesSearch;
    });
  }, [corrections, selectedStatusTab, selectedPersonType, searchQuery]);

  // Statistics
  const stats = useMemo(() => {
    const total = corrections.length;
    const pending = corrections.filter((c) => c.approvalStatus === "Pending").length;
    const approved = corrections.filter((c) => c.approvalStatus === "Approved").length;
    const rejected = corrections.filter((c) => c.approvalStatus === "Rejected").length;
    return { total, pending, approved, rejected };
  }, [corrections]);

  // Action handlers
  const handleOpenAction = (item: AttendanceCorrectionRequest, type: "Approve" | "Reject") => {
    setSelectedItemForAction(item);
    setActionType(type);
    setReviewRemarks(
      type === "Approve"
        ? "Verified and approved in statutory register."
        : "Discrepancy cannot be substantiated with proof."
    );
  };

  const handleConfirmAction = () => {
    if (!selectedItemForAction || !actionType) return;
    const newStatus: CorrectionApprovalStatus = actionType === "Approve" ? "Approved" : "Rejected";

    setCorrections((prev) =>
      prev.map((c) =>
        c.id === selectedItemForAction.id
          ? {
              ...c,
              approvalStatus: newStatus,
              reviewedBy: "Vice Principal Dr. K. Raman",
              actionDate: "2026-11-05 10:45 AM",
            }
          : c
      )
    );

    setSelectedItemForAction(null);
    setActionType(null);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName || !formReason) return;

    const newReq: AttendanceCorrectionRequest = {
      id: `cor-${++nextIdRef.current}`,
      personType: formPersonType,
      personId: `pid-${nextIdRef.current}`,
      personName: formName,
      identifier: formIdentifier || "N/A",
      classOrDepartment: formClassOrDept,
      date: formDate,
      originalStatus: formOriginalStatus,
      requestedStatus: formRequestedStatus,
      reason: formReason,
      requestedBy: "Administrative Office",
      requestedAt: "Today 10:30 AM",
      approvalStatus: "Approved",
      reviewedBy: "Immediate Admin Override",
      actionDate: "2026-11-05 10:30 AM",
    };

    setCorrections([newReq, ...corrections]);
    setShowNewModal(false);
    // Reset form
    setFormName("");
    setFormReason("");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Corrections"
        subtitle="Audited rectification requests, attendance disputes, proxy corrections, and administrative ledger overrides."
        breadcrumbs={[
          { label: "Attendance", href: "/attendance" },
          { label: "Corrections" },
        ]}
        actions={
          <Button
            variant="primary"
            size="sm"
            iconOnly
            tooltip="Submit Correction Request"
            onClick={() => setShowNewModal(true)}
            leftIcon={<Plus className="w-4 h-4" />}
          />
        }
      />

      <AttendanceNav />

      {/* KPI Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="border border-slate-200/80 bg-white shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Requests</span>
            <CheckSquare className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{stats.total}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Academic Term 2026-27</div>
        </Card>

        <Card className="border border-amber-200 bg-amber-50/40 shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-700 uppercase tracking-wider">Pending Review</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-700">{stats.pending}</div>
          <div className="text-[11px] text-amber-600/90 mt-0.5">Awaiting VP / Principal decision</div>
        </Card>

        <Card className="border border-emerald-200 bg-emerald-50/40 shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">Approved Overrides</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-700">{stats.approved}</div>
          <div className="text-[11px] text-emerald-600/90 mt-0.5">Updated in official muster roll</div>
        </Card>

        <Card className="border border-rose-200 bg-rose-50/40 shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-700 uppercase tracking-wider">Rejected Requests</span>
            <XCircle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-700">{stats.rejected}</div>
          <div className="text-[11px] text-rose-600/90 mt-0.5">Original record preserved</div>
        </Card>
      </div>

      {/* Filter and Tab Controls */}
      <Card className="border border-slate-200/80 bg-white shadow-xs">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            {/* Status Tabs */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs font-medium">
              {(["All", "Pending", "Approved", "Rejected"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setSelectedStatusTab(tab)}
                  className={`px-3 py-1.5 rounded-md font-semibold transition-all ${
                    selectedStatusTab === tab
                      ? "bg-white text-blue-600 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab}
                  {tab === "Pending" && stats.pending > 0 && (
                    <span className="ml-1.5 px-1.5 py-0.2 bg-amber-500 text-white rounded-full text-[10px]">
                      {stats.pending}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* Scope Filter */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">Person Type:</span>
              <select
                value={selectedPersonType}
                onChange={(e) => setSelectedPersonType(e.target.value as "All" | "Student" | "Staff")}
                className="h-8 px-2.5 rounded-md border border-slate-300 text-xs font-medium text-slate-800 bg-white"
              >
                <option value="All">All Individuals</option>
                <option value="Student">Students Only</option>
                <option value="Staff">Faculty / Staff Only</option>
              </select>
            </div>
          </div>

          {/* Search Bar */}
          <div className="relative">
            <input
              type="text"
              placeholder="Search by student or staff name, ID, class, or justification reason..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-xs text-slate-800 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          </div>
        </CardContent>
      </Card>

      {/* Requests Table */}
      <Card className="border border-slate-200/80 bg-white shadow-xs overflow-hidden">
        <CardHeader className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/50 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2.5">
            <CardTitle className="text-sm font-semibold text-slate-900">
              Attendance Rectification Requests
            </CardTitle>
            <span className="text-xs bg-slate-200 text-slate-700 font-medium px-2 py-0.5 rounded-full">
              {filteredCorrections.length} entries
            </span>
          </div>
          <div className="text-xs text-slate-500">
            Immutable Audit Trail Enabled
          </div>
        </CardHeader>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/80 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Req ID</th>
                <th className="py-3 px-4">Individual Name</th>
                <th className="py-3 px-4">Class / Department</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Original &rarr; Requested</th>
                <th className="py-3 px-4 min-w-[220px]">Justification Reason</th>
                <th className="py-3 px-4">Requested By</th>
                <th className="py-3 px-4">Status & Decision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredCorrections.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    No correction requests found matching criteria.
                  </td>
                </tr>
              ) : (
                filteredCorrections.map((corr) => {
                  const isPending = corr.approvalStatus === "Pending";
                  const isApproved = corr.approvalStatus === "Approved";

                  return (
                    <tr key={corr.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        {corr.id}
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                          {corr.personType === "Student" ? (
                            <User className="w-3.5 h-3.5 text-blue-600" />
                          ) : (
                            <GraduationCap className="w-3.5 h-3.5 text-teal-600" />
                          )}
                          {corr.personName}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          {corr.identifier} • {corr.personType}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span className="font-medium text-slate-800">{corr.classOrDepartment}</span>
                      </td>

                      <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                        {corr.date}
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 text-xs font-semibold">
                          <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800">
                            {corr.originalStatus}
                          </span>
                          <ArrowRight className="w-3 h-3 text-slate-400" />
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                            {corr.requestedStatus}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-xs text-slate-600">
                        <p className="line-clamp-2">{corr.reason}</p>
                        {corr.reviewedBy && (
                          <div className="text-[10px] text-slate-400 italic mt-0.5">
                            Signed: {corr.reviewedBy}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <div className="text-slate-800 font-medium">{corr.requestedBy}</div>
                        <div className="text-[10px] text-slate-400">{corr.requestedAt}</div>
                      </td>

                      <td className="py-3 px-4">
                        {isPending ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              title="Approve Correction"
                              aria-label="Approve Correction"
                              onClick={() => handleOpenAction(corr, "Approve")}
                              className="uiverse-pill-btn uiverse-pill-sm bg-emerald-600 hover:bg-emerald-700 text-white"
                            >
                              <span className="uiverse-pill-icon"><CheckCircle2 className="w-3.5 h-3.5" /></span>
                              <span className="uiverse-pill-label">Approve</span>
                            </button>
                            <button
                              type="button"
                              title="Reject Correction"
                              aria-label="Reject Correction"
                              onClick={() => handleOpenAction(corr, "Reject")}
                              className="uiverse-pill-btn uiverse-pill-sm bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:border-rose-800 dark:text-rose-300"
                            >
                              <span className="uiverse-pill-icon"><XCircle className="w-3.5 h-3.5" /></span>
                              <span className="uiverse-pill-label">Reject</span>
                            </button>
                          </div>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              isApproved
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {isApproved ? (
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <XCircle className="w-3 h-3 text-rose-600" />
                            )}
                            {corr.approvalStatus}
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

      {/* Approve / Reject Confirmation Modal */}
      <Modal
        isOpen={Boolean(selectedItemForAction && actionType)}
        onClose={() => {
          setSelectedItemForAction(null);
          setActionType(null);
        }}
        title={`${actionType} Attendance Rectification`}
        size="md"
      >
        {selectedItemForAction && (
          <div className="space-y-4 text-xs">
            <p className="text-slate-600">
              You are resolving correction request <strong>{selectedItemForAction.id}</strong> for{" "}
              <strong>{selectedItemForAction.personName}</strong> on date{" "}
              <strong>{selectedItemForAction.date}</strong>.
            </p>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
              <div className="flex items-center justify-between font-semibold text-slate-800">
                <span>Requested Rectification:</span>
                <span className="text-emerald-700">
                  {selectedItemForAction.originalStatus} &rarr; {selectedItemForAction.requestedStatus}
                </span>
              </div>
              <div className="text-slate-600">
                <strong>Justification:</strong> {selectedItemForAction.reason}
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Audit Log Sign-off Remark:
              </label>
              <textarea
                rows={2}
                value={reviewRemarks}
                onChange={(e) => setReviewRemarks(e.target.value)}
                className="w-full p-2 border border-slate-300 rounded-md text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedItemForAction(null);
                  setActionType(null);
                }}
              >
                Cancel
              </Button>
              <Button
                variant={actionType === "Approve" ? "primary" : "outline"}
                size="sm"
                onClick={handleConfirmAction}
                className={actionType === "Reject" ? "bg-rose-600 hover:bg-rose-700 text-white" : ""}
              >
                Confirm {actionType}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* New Correction Request Modal */}
      <Modal
        isOpen={showNewModal}
        onClose={() => setShowNewModal(false)}
        title="Submit Retroactive Correction Request"
        size="lg"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Person Type</label>
              <select
                value={formPersonType}
                onChange={(e) => setFormPersonType(e.target.value as "Student" | "Staff")}
                className="w-full h-8 px-2 border border-slate-300 rounded text-slate-800 text-xs"
              >
                <option value="Student">Student</option>
                <option value="Staff">Faculty / Staff</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Kabir Mehta"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="w-full h-8 px-3 border border-slate-300 rounded text-slate-800 text-xs"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {formPersonType === "Student" ? "Roll No / Admission No" : "Employee ID"}
              </label>
              <input
                type="text"
                placeholder="e.g. Roll 03 / EMP-0104"
                value={formIdentifier}
                onChange={(e) => setFormIdentifier(e.target.value)}
                className="w-full h-8 px-3 border border-slate-300 rounded text-slate-800 text-xs"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {formPersonType === "Student" ? "Class & Section" : "Department"}
              </label>
              <input
                type="text"
                value={formClassOrDept}
                onChange={(e) => setFormClassOrDept(e.target.value)}
                className="w-full h-8 px-3 border border-slate-300 rounded text-slate-800 text-xs"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Date of Attendance</label>
              <input
                type="date"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className="w-full h-8 px-2 border border-slate-300 rounded text-slate-800 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Original Status</label>
                <select
                  value={formOriginalStatus}
                  onChange={(e) => setFormOriginalStatus(e.target.value as AttendanceStatus)}
                  className="w-full h-8 px-2 border border-slate-300 rounded text-slate-800 text-xs"
                >
                  <option value="Absent">Absent</option>
                  <option value="Late">Late</option>
                  <option value="Present">Present</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Corrected Status</label>
                <select
                  value={formRequestedStatus}
                  onChange={(e) => setFormRequestedStatus(e.target.value as AttendanceStatus)}
                  className="w-full h-8 px-2 border border-slate-300 rounded text-slate-800 text-xs"
                >
                  <option value="Present">Present</option>
                  <option value="Late">Late</option>
                  <option value="On Leave">On Leave</option>
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Reason & Justification *</label>
            <textarea
              required
              rows={2}
              placeholder="Provide evidence or context for retroactive correction..."
              value={formReason}
              onChange={(e) => setFormReason(e.target.value)}
              className="w-full p-2 border border-slate-300 rounded text-slate-800 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="outline" size="sm" type="button" onClick={() => setShowNewModal(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Submit Rectification
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

