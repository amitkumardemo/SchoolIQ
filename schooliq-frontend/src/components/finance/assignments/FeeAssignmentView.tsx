"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  Search,
  Plus,
  Eye,
  CreditCard,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { FinanceNav } from "@/components/finance/FinanceNav";
import {
  MOCK_STUDENT_FEE_ASSIGNMENTS,
  MOCK_FEE_STRUCTURES,
  MOCK_SCHOLARSHIPS,
} from "@/data/finance/mockData";
import { MOCK_CLASSES } from "@/data/academics/mockData";
import { StudentFeeAssignment } from "@/types/finance";

export const FeeAssignmentView: React.FC = () => {
  const [assignments, setAssignments] = useState<StudentFeeAssignment[]>(
    MOCK_STUDENT_FEE_ASSIGNMENTS
  );
  const [selectedClassId, setSelectedClassId] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  // Modals
  const [selectedAssignmentForLedger, setSelectedAssignmentForLedger] =
    useState<StudentFeeAssignment | null>(null);
  const [showAssignModal, setShowAssignModal] = useState(false);

  // New assignment modal form
  const [formStudentName, setFormStudentName] = useState("");
  const [formAdmissionNo, setFormAdmissionNo] = useState("");
  const [formClass, setFormClass] = useState("Class 10");
  const [formSection, setFormSection] = useState("A");
  const [formStructureId, setFormStructureId] = useState("fs-10");
  const [formScholarshipId, setFormScholarshipId] = useState("none");

  const formatINR = (val: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(val);
  };

  const filteredAssignments = useMemo(() => {
    return assignments.filter((item) => {
      const matchesClass =
        selectedClassId === "all" || item.className.includes(selectedClassId);
      const matchesStatus =
        selectedStatus === "All" || item.status === selectedStatus;
      const matchesSearch =
        item.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.admissionNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.rollNumber.includes(searchQuery) ||
        item.parentName.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesClass && matchesStatus && matchesSearch;
    });
  }, [assignments, selectedClassId, selectedStatus, searchQuery]);

  const handleCreateAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formStudentName || !formAdmissionNo) return;

    const structure =
      MOCK_FEE_STRUCTURES.find((s) => s.id === formStructureId) ||
      MOCK_FEE_STRUCTURES[0];
    if (!structure) return;

    const baseAmount = structure.totalAnnualAmount;
    let discount = 0;
    if (formScholarshipId !== "none") {
      const sch = MOCK_SCHOLARSHIPS.find((s) => s.id === formScholarshipId);
      if (sch) {
        discount =
          sch.discountType === "Percentage"
            ? (baseAmount * sch.discountValue) / 100
            : sch.discountValue;
      }
    }
    const net = baseAmount - discount;
    const perQuarter = Math.round(net / 4);

    const newAssignment: StudentFeeAssignment = {
      id: `sfa-${Date.now()}`,
      studentId: `stu-custom-${Date.now()}`,
      admissionNo: formAdmissionNo,
      studentName: formStudentName,
      rollNumber: "15",
      className: formClass,
      sectionName: formSection,
      parentName: "Parent / Guardian",
      parentContact: "+91 98000 00000",
      feeStructureId: structure.id,
      feeStructureName: structure.name,
      totalPayable: baseAmount,
      scholarshipDiscount: discount,
      netPayable: net,
      totalPaid: 0,
      balanceDue: net,
      status: "Unpaid",
      installments: [
        { installmentNumber: 1, title: "Q1 Installment (Apr - Jun)", dueDate: "2026-04-15", amount: perQuarter, paidAmount: 0, lateFee: 0, status: "Pending" },
        { installmentNumber: 2, title: "Q2 Installment (Jul - Sep)", dueDate: "2026-07-15", amount: perQuarter, paidAmount: 0, lateFee: 0, status: "Pending" },
        { installmentNumber: 3, title: "Q3 Installment (Oct - Dec)", dueDate: "2026-10-15", amount: perQuarter, paidAmount: 0, lateFee: 0, status: "Pending" },
        { installmentNumber: 4, title: "Q4 Installment (Jan - Mar)", dueDate: "2027-01-15", amount: perQuarter, paidAmount: 0, lateFee: 0, status: "Pending" },
      ],
    };

    setAssignments([newAssignment, ...assignments]);
    setShowAssignModal(false);
    setFormStudentName("");
    setFormAdmissionNo("");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Fee Assignment & Ledger"
        subtitle="Map annual fee structures to enrolled students, apply sibling/merit scholarships, and track individual ledgers."
        breadcrumbs={[
          { label: "Finance", href: "/finance" },
          { label: "Student Assignments" },
        ]}
        actions={
          <Button
            variant="primary"
            size="sm"
            iconOnly
            tooltip="Assign Fee Structure"
            onClick={() => setShowAssignModal(true)}
            leftIcon={<Plus className="w-4 h-4" />}
          />
        }
      />

      <FinanceNav />

      {/* Filter & Search Bar */}
      <Card className="border border-slate-200/80 bg-white shadow-xs">
        <CardContent className="p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Grade / Class</label>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-medium text-slate-800 bg-white"
              >
                <option value="all">All Classes</option>
                {MOCK_CLASSES.map((cls) => (
                  <option key={cls.id} value={cls.name}>
                    {cls.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Payment Status</label>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-medium text-slate-800 bg-white"
              >
                <option value="All">All Statuses</option>
                <option value="Paid">Fully Paid (Nil Dues)</option>
                <option value="Partial">Partial Paid</option>
                <option value="Overdue">Overdue / Defaulter</option>
                <option value="Unpaid">Unpaid</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Search Student
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search by student name, roll no, admission number..."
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

      {/* Assignment Table */}
      <Card className="border border-slate-200/80 bg-white shadow-xs overflow-hidden">
        <CardHeader className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/50 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <CardTitle className="text-sm font-semibold text-slate-900">
              Student Fee Schedules & Realization
            </CardTitle>
            <span className="text-xs bg-blue-100 text-blue-800 font-semibold px-2 py-0.5 rounded-full">
              {filteredAssignments.length} Students
            </span>
          </div>
          <div className="text-xs text-slate-500">
            Automated Sibling & Merit Concessions Enabled
          </div>
        </CardHeader>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/80 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Adm No</th>
                <th className="py-3 px-4">Student & Class</th>
                <th className="py-3 px-4">Assigned Structure</th>
                <th className="py-3 px-4">Gross Fee</th>
                <th className="py-3 px-4 text-emerald-700">Scholarship</th>
                <th className="py-3 px-4">Net Payable</th>
                <th className="py-3 px-4 text-emerald-700">Paid</th>
                <th className="py-3 px-4 text-rose-700">Balance Due</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Ledger</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredAssignments.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-slate-500">
                    No fee assignment records match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredAssignments.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900">
                      {row.admissionNo}
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{row.studentName}</div>
                      <div className="text-[11px] text-slate-400">
                        Roll #{row.rollNumber} • {row.className}-{row.sectionName}
                      </div>
                    </td>

                    <td className="py-3 px-4 text-xs font-medium text-slate-700 max-w-[170px] truncate" title={row.feeStructureName}>
                      {row.feeStructureName}
                    </td>

                    <td className="py-3 px-4 font-mono text-slate-800">
                      {formatINR(row.totalPayable)}
                    </td>

                    <td className="py-3 px-4 font-mono text-emerald-700 font-semibold">
                      {row.scholarshipDiscount > 0 ? `-${formatINR(row.scholarshipDiscount)}` : "—"}
                    </td>

                    <td className="py-3 px-4 font-mono font-bold text-slate-900">
                      {formatINR(row.netPayable)}
                    </td>

                    <td className="py-3 px-4 font-mono font-bold text-emerald-700">
                      {formatINR(row.totalPaid)}
                    </td>

                    <td className="py-3 px-4 font-mono font-bold text-rose-700">
                      {formatINR(row.balanceDue)}
                    </td>

                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          row.status === "Paid"
                            ? "bg-emerald-100 text-emerald-800"
                            : row.status === "Partial"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedAssignmentForLedger(row)}
                        className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 hover:border-blue-500 hover:bg-blue-50 text-blue-600"
                        title="View Full Installments Ledger"
                        aria-label="View Full Installments Ledger"
                      >
                        <span className="uiverse-pill-icon"><Eye className="w-3.5 h-3.5" /></span>
                        <span className="uiverse-pill-label">Ledger</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Student Fee Ledger Slideover / Modal */}
      <Modal
        isOpen={Boolean(selectedAssignmentForLedger)}
        onClose={() => setSelectedAssignmentForLedger(null)}
        title={`Student Fee Ledger: ${selectedAssignmentForLedger?.studentName}`}
        size="lg"
      >
        {selectedAssignmentForLedger && (
          <div className="space-y-4 text-xs">
            {/* Student Info Top Box */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div>
                <span className="text-slate-500 block">Admission No:</span>
                <span className="font-mono font-bold text-slate-900">
                  {selectedAssignmentForLedger.admissionNo}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Class & Section:</span>
                <span className="font-bold text-slate-900">
                  {selectedAssignmentForLedger.className}-{selectedAssignmentForLedger.sectionName}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Parent / Mobile:</span>
                <span className="font-semibold text-slate-800">
                  {selectedAssignmentForLedger.parentName}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Balance Outstanding:</span>
                <span className="font-mono font-bold text-rose-700 text-sm">
                  {formatINR(selectedAssignmentForLedger.balanceDue)}
                </span>
              </div>
            </div>

            {/* Installments Table */}
            <div>
              <h4 className="font-bold text-sm text-slate-900 mb-2">
                Installment Schedule Breakdown
              </h4>
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200 text-[11px]">
                      <th className="p-2.5">Installment</th>
                      <th className="p-2.5">Due Date</th>
                      <th className="p-2.5">Amount</th>
                      <th className="p-2.5 text-emerald-700">Paid</th>
                      <th className="p-2.5 text-rose-700">Late Fine</th>
                      <th className="p-2.5">Status</th>
                      <th className="p-2.5">Receipt #</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedAssignmentForLedger.installments.map((inst) => (
                      <tr key={inst.installmentNumber} className="hover:bg-slate-50">
                        <td className="p-2.5 font-semibold text-slate-900">{inst.title}</td>
                        <td className="p-2.5 font-mono text-slate-600">{inst.dueDate}</td>
                        <td className="p-2.5 font-mono font-bold text-slate-900">
                          {formatINR(inst.amount)}
                        </td>
                        <td className="p-2.5 font-mono font-bold text-emerald-700">
                          {formatINR(inst.paidAmount)}
                        </td>
                        <td className="p-2.5 font-mono text-rose-700">
                          {inst.lateFee > 0 ? `+${formatINR(inst.lateFee)}` : "—"}
                        </td>
                        <td className="p-2.5">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              inst.status === "Paid"
                                ? "bg-emerald-100 text-emerald-800"
                                : inst.status === "Overdue"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {inst.status}
                          </span>
                        </td>
                        <td className="p-2.5 font-mono font-medium text-blue-600">
                          {inst.receiptNo || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-100">
              <Link href={`/finance/collection?adm=${selectedAssignmentForLedger.admissionNo}`}>
                <Button variant="primary" size="sm" leftIcon={<CreditCard className="w-4 h-4" />}>
                  Collect Fee for this Student
                </Button>
              </Link>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedAssignmentForLedger(null)}
              >
                Close Ledger
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Assign Fee Structure Modal */}
      <Modal
        isOpen={showAssignModal}
        onClose={() => setShowAssignModal(false)}
        title="Assign Fee Structure to Student"
        size="md"
      >
        <form onSubmit={handleCreateAssignment} className="space-y-4 text-xs">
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

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Admission No. *</label>
              <input
                type="text"
                required
                placeholder="ADM-2026-0042"
                value={formAdmissionNo}
                onChange={(e) => setFormAdmissionNo(e.target.value)}
                className="w-full h-8 px-2 border border-slate-300 rounded text-slate-800 text-xs font-mono"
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
                {["A", "B", "C", "D"].map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Fee Structure Plan *</label>
            <select
              value={formStructureId}
              onChange={(e) => setFormStructureId(e.target.value)}
              className="w-full h-8 px-2 border border-slate-300 rounded text-slate-800 text-xs"
            >
              {MOCK_FEE_STRUCTURES.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name} ({formatINR(st.totalAnnualAmount)}/yr)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Apply Scholarship / Concession
            </label>
            <select
              value={formScholarshipId}
              onChange={(e) => setFormScholarshipId(e.target.value)}
              className="w-full h-8 px-2 border border-slate-300 rounded text-slate-800 text-xs"
            >
              <option value="none">No Concession (Standard Fee)</option>
              {MOCK_SCHOLARSHIPS.map((sch) => (
                <option key={sch.id} value={sch.id}>
                  {sch.name} ({sch.discountValue}
                  {sch.discountType === "Percentage" ? "%" : " INR"})
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={() => setShowAssignModal(false)}
            >
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Confirm Assignment
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
