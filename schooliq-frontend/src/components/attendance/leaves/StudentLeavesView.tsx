"use client";

import React, { useState, useMemo, useRef } from "react";
import {
  FileText,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Plus,
  Paperclip,
  Phone,
  User,
  Calendar,
  AlertCircle,
  Check,
  X,
  FileCheck,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { AttendanceNav } from "@/components/attendance/AttendanceNav";
import { MOCK_STUDENT_LEAVES } from "@/data/attendance/mockData";
import { MOCK_CLASSES } from "@/data/academics/mockData";
import { StudentLeaveRequest, LeaveApprovalStatus } from "@/types/attendance";

export const StudentLeavesView: React.FC = () => {
  const [leaves, setLeaves] = useState<StudentLeaveRequest[]>(MOCK_STUDENT_LEAVES);
  const [selectedStatusTab, setSelectedStatusTab] = useState<"All" | LeaveApprovalStatus>("All");
  const [selectedTypeFilter, setSelectedTypeFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  // Modals state
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [selectedRequestForAction, setSelectedRequestForAction] = useState<StudentLeaveRequest | null>(null);
  const [actionType, setActionType] = useState<"Approve" | "Reject" | null>(null);
  const [actionRemarks, setActionRemarks] = useState("");

  // Apply form state
  const nextIdRef = useRef(100);
  const [formStudentName, setFormStudentName] = useState("");
  const [formRollNumber, setFormRollNumber] = useState("");
  const [formClass, setFormClass] = useState("Class 10");
  const [formSection, setFormSection] = useState("A");
  const [formParentName, setFormParentName] = useState("");
  const [formParentPhone, setFormParentPhone] = useState("");
  const [formLeaveType, setFormLeaveType] = useState<StudentLeaveRequest["leaveType"]>("Medical / Sickness");
  const [formStartDate, setFormStartDate] = useState("2026-11-06");
  const [formEndDate, setFormEndDate] = useState("2026-11-08");
  const [formReason, setFormReason] = useState("");

  // Filtered leaves
  const filteredLeaves = useMemo(() => {
    return leaves.filter((item) => {
      const matchesTab = selectedStatusTab === "All" || item.status === selectedStatusTab;
      const matchesType = selectedTypeFilter === "All" || item.leaveType === selectedTypeFilter;
      const matchesSearch =
        item.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.rollNumber.includes(searchQuery) ||
        item.parentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.reason.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesTab && matchesType && matchesSearch;
    });
  }, [leaves, selectedStatusTab, selectedTypeFilter, searchQuery]);

  // Statistics
  const stats = useMemo(() => {
    const total = leaves.length;
    const pending = leaves.filter((l) => l.status === "Pending").length;
    const approved = leaves.filter((l) => l.status === "Approved").length;
    const rejected = leaves.filter((l) => l.status === "Rejected").length;
    return { total, pending, approved, rejected };
  }, [leaves]);

  // Handlers
  const openActionModal = (req: StudentLeaveRequest, type: "Approve" | "Reject") => {
    setSelectedRequestForAction(req);
    setActionType(type);
    setActionRemarks(type === "Approve" ? "Approved as per parental communication." : "Insufficient medical documentation provided.");
  };

  const handleConfirmAction = () => {
    if (!selectedRequestForAction || !actionType) return;
    const newStatus: LeaveApprovalStatus = actionType === "Approve" ? "Approved" : "Rejected";

    setLeaves((prev) =>
      prev.map((item) =>
        item.id === selectedRequestForAction.id
          ? {
              ...item,
              status: newStatus,
              reviewedBy: "Principal Dr. Rajesh Sharma",
              reviewRemarks: actionRemarks,
            }
          : item
      )
    );

    setSelectedRequestForAction(null);
    setActionType(null);
  };

  const handleApplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formStudentName || !formReason) return;

    const newReq: StudentLeaveRequest = {
      id: `sl-${++nextIdRef.current}`,
      studentId: `stu-custom-${nextIdRef.current}`,
      studentName: formStudentName,
      rollNumber: formRollNumber || "00",
      className: formClass,
      sectionName: formSection,
      parentName: formParentName || "Guardian",
      parentContact: formParentPhone || "+91 98765 00000",
      leaveType: formLeaveType,
      startDate: formStartDate,
      endDate: formEndDate,
      totalDays: 3,
      reason: formReason,
      status: "Approved", // Direct admin entry default
      appliedDate: "2026-11-05",
      reviewedBy: "Admin Portal",
      reviewRemarks: "Recorded directly by administrative desk.",
    };

    setLeaves([newReq, ...leaves]);
    setShowApplyModal(false);
    // Reset form
    setFormStudentName("");
    setFormReason("");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Leaves"
        subtitle="Review, approve, and sanction student leave applications with parental verification & attendance ledger sync."
        breadcrumbs={[
          { label: "Attendance", href: "/attendance" },
          { label: "Student Leaves" },
        ]}
        actions={
          <Button
            variant="primary"
            size="sm"
            iconOnly
            tooltip="Apply Leave (Desk Entry)"
            onClick={() => setShowApplyModal(true)}
            leftIcon={<Plus className="w-4 h-4" />}
          />
        }
      />

      <AttendanceNav />

      {/* KPI Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="border border-slate-200/80 bg-white shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Applications</span>
            <FileText className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{stats.total}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Current Academic Term</div>
        </Card>

        <Card className="border border-amber-200 bg-amber-50/40 shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-700 uppercase tracking-wider">Pending Review</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-700">{stats.pending}</div>
          <div className="text-[11px] text-amber-600/90 mt-0.5">Requires class teacher / admin sign-off</div>
        </Card>

        <Card className="border border-emerald-200 bg-emerald-50/40 shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">Approved</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-700">{stats.approved}</div>
          <div className="text-[11px] text-emerald-600/90 mt-0.5">Excused in statutory register</div>
        </Card>

        <Card className="border border-rose-200 bg-rose-50/40 shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-700 uppercase tracking-wider">Rejected</span>
            <XCircle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-700">{stats.rejected}</div>
          <div className="text-[11px] text-rose-600/90 mt-0.5">Treated as unexcused absence</div>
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

            {/* Leave Type Filter */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">Leave Category:</span>
              <select
                value={selectedTypeFilter}
                onChange={(e) => setSelectedTypeFilter(e.target.value)}
                className="h-8 px-2.5 rounded-md border border-slate-300 text-xs font-medium text-slate-800 bg-white"
              >
                <option value="All">All Categories</option>
                <option value="Medical / Sickness">Medical / Sickness</option>
                <option value="Family Event">Family Event</option>
                <option value="Bereavement">Bereavement</option>
                <option value="Sports / Olympiad">Sports / Olympiad</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          {/* Search Bar */}
          <div className="relative">
            <input
              type="text"
              placeholder="Search by student name, roll number, parent, or reason..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-xs text-slate-800 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          </div>
        </CardContent>
      </Card>

      {/* Applications Roster */}
      <div className="space-y-3">
        {filteredLeaves.length === 0 ? (
          <Card className="p-12 text-center border-dashed border-2 border-slate-200">
            <FileText className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <h3 className="text-sm font-semibold text-slate-800">No Leave Applications Found</h3>
            <p className="text-xs text-slate-500 mt-1">
              No leave requests match the selected tab and search criteria.
            </p>
          </Card>
        ) : (
          filteredLeaves.map((leave) => {
            const isPending = leave.status === "Pending";
            const isApproved = leave.status === "Approved";

            return (
              <Card
                key={leave.id}
                className="border border-slate-200/80 bg-white shadow-xs hover:border-slate-300 transition-colors overflow-hidden"
              >
                <div className="p-4 sm:p-5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    {/* Student & Leave Info */}
                    <div className="space-y-1.5 flex-1">
                      <div className="flex items-center gap-2.5">
                        <span className="font-bold text-sm text-slate-900">{leave.studentName}</span>
                        <span className="text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-mono font-medium">
                          Roll #{leave.rollNumber} • {leave.className}-{leave.sectionName}
                        </span>
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                            leave.leaveType === "Medical / Sickness"
                              ? "bg-rose-100 text-rose-800"
                              : leave.leaveType === "Sports / Olympiad"
                              ? "bg-purple-100 text-purple-800"
                              : "bg-blue-100 text-blue-800"
                          }`}
                        >
                          {leave.leaveType}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-0.5">
                        <span className="flex items-center gap-1">
                          <User className="w-3.5 h-3.5 text-slate-400" />
                          Parent: <strong className="text-slate-700">{leave.parentName}</strong>
                        </span>
                        <span className="flex items-center gap-1 font-mono text-[11px]">
                          <Phone className="w-3.5 h-3.5 text-slate-400" />
                          {leave.parentContact}
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-blue-600" />
                          {leave.startDate} to {leave.endDate} (
                          <strong className="text-slate-700">{leave.totalDays} days</strong>)
                        </span>
                      </div>

                      <div className="text-xs text-slate-700 bg-slate-50/80 p-2.5 rounded-lg border border-slate-100 mt-2">
                        <span className="font-semibold text-slate-800">Reason: </span>
                        {leave.reason}
                        {leave.supportingDocName && (
                          <div className="mt-1.5 flex items-center gap-1.5 text-blue-600 hover:underline cursor-pointer text-[11px] font-medium">
                            <Paperclip className="w-3 h-3" />
                            <span>Attachment: {leave.supportingDocName}</span>
                          </div>
                        )}
                      </div>

                      {leave.reviewRemarks && (
                        <div className="text-[11px] text-slate-500 italic mt-1">
                          Reviewed by {leave.reviewedBy}: &ldquo;{leave.reviewRemarks}&rdquo;
                        </div>
                      )}
                    </div>

                    {/* Status & Actions Column */}
                    <div className="flex flex-col items-end gap-2.5 shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
                          isApproved
                            ? "bg-emerald-100 text-emerald-800"
                            : isPending
                            ? "bg-amber-100 text-amber-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {isApproved && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                        {isPending && <Clock className="w-3.5 h-3.5 text-amber-600" />}
                        {!isApproved && !isPending && <XCircle className="w-3.5 h-3.5 text-rose-600" />}
                        {leave.status}
                      </span>

                      {isPending && (
                        <div className="flex items-center gap-1.5 mt-2">
                          <button
                            type="button"
                            title="Approve Leave"
                            aria-label="Approve Leave"
                            onClick={() => openActionModal(leave, "Approve")}
                            className="uiverse-pill-btn uiverse-pill-sm bg-emerald-600 text-white hover:bg-emerald-700"
                          >
                            <span className="uiverse-pill-icon"><Check className="w-3.5 h-3.5" /></span>
                            <span className="uiverse-pill-label">Approve</span>
                          </button>
                          <button
                            type="button"
                            title="Reject Leave"
                            aria-label="Reject Leave"
                            onClick={() => openActionModal(leave, "Reject")}
                            className="uiverse-pill-btn uiverse-pill-sm bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 dark:bg-rose-950/60 dark:border-rose-800 dark:text-rose-300"
                          >
                            <span className="uiverse-pill-icon"><X className="w-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Reject</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* Approve / Reject Modal */}
      <Modal
        isOpen={Boolean(selectedRequestForAction && actionType)}
        onClose={() => {
          setSelectedRequestForAction(null);
          setActionType(null);
        }}
        title={`${actionType} Leave Request`}
        size="md"
      >
        {selectedRequestForAction && (
          <div className="space-y-4 text-xs">
            <p className="text-slate-600">
              You are about to <strong>{actionType?.toLowerCase()}</strong> the leave application for{" "}
              <strong>{selectedRequestForAction.studentName}</strong> (
              {selectedRequestForAction.className}-{selectedRequestForAction.sectionName}) from{" "}
              {selectedRequestForAction.startDate} to {selectedRequestForAction.endDate}.
            </p>

            {actionType === "Approve" ? (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  Approving this will automatically flag these dates as <strong>On Leave (Excused)</strong> in the
                  daily attendance roll call and monthly register without lowering the student&apos;s CBSE compliance standing.
                </span>
              </div>
            ) : (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>
                  Rejecting this application will cause any missed dates during this period to be flagged as{" "}
                  <strong>Unexcused Absences</strong>.
                </span>
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Official Review Remarks:
              </label>
              <textarea
                rows={2}
                value={actionRemarks}
                onChange={(e) => setActionRemarks(e.target.value)}
                className="w-full p-2 border border-slate-300 rounded-md text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedRequestForAction(null);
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

      {/* Apply Leave (Desk Entry) Modal */}
      <Modal
        isOpen={showApplyModal}
        onClose={() => setShowApplyModal(false)}
        title="Record Student Leave (Front-Desk Entry)"
        size="lg"
      >
        <form onSubmit={handleApplySubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Student Full Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Vihaan Patel"
                value={formStudentName}
                onChange={(e) => setFormStudentName(e.target.value)}
                className="w-full h-8 px-3 border border-slate-300 rounded text-slate-800 text-xs"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Roll Number</label>
              <input
                type="text"
                placeholder="e.g. 15"
                value={formRollNumber}
                onChange={(e) => setFormRollNumber(e.target.value)}
                className="w-full h-8 px-3 border border-slate-300 rounded text-slate-800 text-xs"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Class</label>
              <select
                value={formClass}
                onChange={(e) => setFormClass(e.target.value)}
                className="w-full h-8 px-2 border border-slate-300 rounded text-slate-800 text-xs"
              >
                {MOCK_CLASSES.map((cls) => (
                  <option key={cls.id} value={cls.name}>
                    {cls.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Section</label>
              <select
                value={formSection}
                onChange={(e) => setFormSection(e.target.value)}
                className="w-full h-8 px-2 border border-slate-300 rounded text-slate-800 text-xs"
              >
                <option value="A">Section A</option>
                <option value="B">Section B</option>
                <option value="C">Section C</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Parent / Guardian Name</label>
              <input
                type="text"
                placeholder="e.g. Rajesh Patel"
                value={formParentName}
                onChange={(e) => setFormParentName(e.target.value)}
                className="w-full h-8 px-3 border border-slate-300 rounded text-slate-800 text-xs"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Parent Contact Mobile</label>
              <input
                type="text"
                placeholder="+91 98765 43210"
                value={formParentPhone}
                onChange={(e) => setFormParentPhone(e.target.value)}
                className="w-full h-8 px-3 border border-slate-300 rounded text-slate-800 text-xs"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Leave Category</label>
              <select
                value={formLeaveType}
                onChange={(e) => setFormLeaveType(e.target.value as StudentLeaveRequest["leaveType"])}
                className="w-full h-8 px-2 border border-slate-300 rounded text-slate-800 text-xs"
              >
                <option value="Medical / Sickness">Medical / Sickness</option>
                <option value="Family Event">Family Event</option>
                <option value="Bereavement">Bereavement</option>
                <option value="Sports / Olympiad">Sports / Olympiad</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Start Date</label>
                <input
                  type="date"
                  value={formStartDate}
                  onChange={(e) => setFormStartDate(e.target.value)}
                  className="w-full h-8 px-2 border border-slate-300 rounded text-slate-800 text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">End Date</label>
                <input
                  type="date"
                  value={formEndDate}
                  onChange={(e) => setFormEndDate(e.target.value)}
                  className="w-full h-8 px-2 border border-slate-300 rounded text-slate-800 text-xs"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Reason for Leave *</label>
            <textarea
              required
              rows={2}
              placeholder="Detailed explanation of absence..."
              value={formReason}
              onChange={(e) => setFormReason(e.target.value)}
              className="w-full p-2 border border-slate-300 rounded text-slate-800 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="outline" size="sm" type="button" onClick={() => setShowApplyModal(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" leftIcon={<FileCheck className="w-4 h-4" />}>
              Record & Approve Leave
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

