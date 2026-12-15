"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Search,
  Bell,
  Phone,
  Send,
  CheckCircle2,
  Download,
  CreditCard,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { FinanceNav } from "@/components/finance/FinanceNav";
import { MOCK_PENDING_DUES } from "@/data/finance/mockData";
import { PendingDueItem } from "@/types/finance";

export const PendingDuesView: React.FC = () => {
  const [dues] = useState<PendingDueItem[]>(MOCK_PENDING_DUES);
  const [selectedSeverity, setSelectedSeverity] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDueForReminder, setSelectedDueForReminder] =
    useState<PendingDueItem | null>(null);
  const [reminderNote, setReminderNote] = useState("");
  const [isReminderSent, setIsReminderSent] = useState(false);

  const formatINR = (val: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(val);
  };

  const filteredDues = useMemo(() => {
    return dues.filter((item) => {
      const matchesSeverity =
        selectedSeverity === "All" || item.defaulterSeverity === selectedSeverity;
      const matchesSearch =
        item.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.admissionNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.parentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.className.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesSeverity && matchesSearch;
    });
  }, [dues, selectedSeverity, searchQuery]);

  const handleOpenReminder = (due: PendingDueItem) => {
    setSelectedDueForReminder(due);
    setIsReminderSent(false);
    setReminderNote(
      `Dear Parent of ${due.studentName} (${due.className}-${due.sectionName}), this is an official reminder from Delhi Public Academy. The outstanding installment for ${due.installmentTitle} of ${formatINR(due.totalDue)} was due on ${due.dueDate} (${due.daysOverdue} days overdue). Please clear the dues via online portal or school fee counter immediately.`
    );
  };

  const handleSendReminder = () => {
    setIsReminderSent(true);
    setTimeout(() => {
      setSelectedDueForReminder(null);
      setIsReminderSent(false);
    }, 1200);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pending Dues & Defaulter Tracking"
        subtitle="Monitor overdue installments, aging brackets, automated late fee computation, and parental fee notices."
        breadcrumbs={[
          { label: "Finance", href: "/finance" },
          { label: "Pending Dues" },
        ]}
        actions={
          <Button
            variant="outline"
            size="sm"
            iconOnly
            tooltip="Export Defaulter List"
            onClick={() => alert("Exporting defaulter list in Excel...")}
            leftIcon={<Download className="w-4 h-4" />}
          />
        }
      />

      <FinanceNav />

      {/* KPI Stats Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border border-slate-200/80 bg-white shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Outstanding Dues
            </span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 font-mono">
            {formatINR(6848000)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            182 Students with pending quarter installments
          </div>
        </Card>

        <Card className="border border-rose-200 bg-rose-50/40 shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-700 uppercase tracking-wider">
              Critical Overdue (&gt;15 Days)
            </span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-700 font-mono">
            {formatINR(1820000)}
          </div>
          <div className="text-[11px] text-rose-600/90 mt-0.5">
            Late fee fine actively accruing daily
          </div>
        </Card>

        <Card className="border border-blue-200 bg-blue-50/40 shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-blue-700 uppercase tracking-wider">
              Reminder Notices Sent
            </span>
            <Bell className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-blue-700">146 Dispatches</div>
          <div className="text-[11px] text-blue-600/90 mt-0.5">
            Audit logging enabled for admit card defense
          </div>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <Card className="border border-slate-200/80 bg-white shadow-xs">
        <CardContent className="p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Defaulter Severity
              </label>
              <select
                value={selectedSeverity}
                onChange={(e) => setSelectedSeverity(e.target.value)}
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-medium text-slate-800 bg-white"
              >
                <option value="All">All Severities</option>
                <option value="High">High Severity (&gt;20 days overdue)</option>
                <option value="Medium">Medium Severity (10-20 days)</option>
                <option value="Low">Low Severity (&lt;10 days)</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Search Students
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Student name, admission number, parent name, or class..."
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

      {/* Dues Table */}
      <Card className="border border-slate-200/80 bg-white shadow-xs overflow-hidden">
        <CardHeader className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/50 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600" />
            <CardTitle className="text-sm font-semibold text-slate-900">
              Outstanding Dues Roster
            </CardTitle>
            <span className="text-xs bg-rose-100 text-rose-800 font-bold px-2 py-0.5 rounded-full">
              {filteredDues.length} Records
            </span>
          </div>
          <div className="text-xs text-slate-500">
            Daily Fine: ₹50 / day after grace period
          </div>
        </CardHeader>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/80 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Adm No</th>
                <th className="py-3 px-4">Student & Class</th>
                <th className="py-3 px-4">Parent Details</th>
                <th className="py-3 px-4">Installment</th>
                <th className="py-3 px-4">Due Date</th>
                <th className="py-3 px-4">Overdue Days</th>
                <th className="py-3 px-4">Principal Due</th>
                <th className="py-3 px-4 text-rose-700">Late Fine</th>
                <th className="py-3 px-4 text-rose-700">Total Payable</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredDues.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-4 font-mono font-bold text-slate-900">
                    {item.admissionNo}
                  </td>

                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900">{item.studentName}</div>
                    <div className="text-[11px] text-slate-400">
                      Roll #{item.rollNumber} • {item.className}-{item.sectionName}
                    </div>
                  </td>

                  <td className="py-3 px-4">
                    <div className="text-slate-800 font-medium">{item.parentName}</div>
                    <div className="text-[11px] text-slate-500 font-mono flex items-center gap-1">
                      <Phone className="w-3 h-3 text-slate-400" />
                      {item.parentPhone}
                    </div>
                  </td>

                  <td className="py-3 px-4 font-medium text-slate-700">
                    {item.installmentTitle}
                  </td>

                  <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                    {item.dueDate}
                  </td>

                  <td className="py-3 px-4">
                    <span className="inline-block px-2 py-0.5 rounded text-[11px] font-bold bg-rose-100 text-rose-800">
                      {item.daysOverdue} days
                    </span>
                  </td>

                  <td className="py-3 px-4 font-mono font-semibold text-slate-800">
                    {formatINR(item.originalAmount)}
                  </td>

                  <td className="py-3 px-4 font-mono text-rose-700 font-bold">
                    {item.lateFeeApplied > 0 ? `+${formatINR(item.lateFeeApplied)}` : "—"}
                  </td>

                  <td className="py-3 px-4 font-mono font-extrabold text-rose-700">
                    {formatINR(item.totalDue)}
                  </td>

                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenReminder(item)}
                        className="px-2.5 py-1 rounded-md text-xs font-semibold bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200 transition-colors flex items-center gap-1"
                        title="Draft Reminder Notice"
                      >
                        <Bell className="w-3.5 h-3.5" /> Notice
                      </button>
                      <Link
                        href={`/finance/collection?adm=${item.admissionNo}`}
                        className="px-2.5 py-1 rounded-md text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-colors flex items-center gap-1"
                      >
                        <CreditCard className="w-3.5 h-3.5" /> Pay
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Reminder Preview Modal */}
      <Modal
        isOpen={Boolean(selectedDueForReminder)}
        onClose={() => setSelectedDueForReminder(null)}
        title="Fee Overdue Reminder Preview"
        size="md"
      >
        {selectedDueForReminder && (
          <div className="space-y-4 text-xs">
            {isReminderSent ? (
              <div className="p-6 text-center space-y-2">
                <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                <h4 className="font-bold text-sm text-slate-900">
                  Reminder Logged to Student Audit Trail
                </h4>
                <p className="text-xs text-slate-500">
                  Official notice dispatched to {selectedDueForReminder.parentPhone}.
                </p>
              </div>
            ) : (
              <>
                <p className="text-slate-600">
                  Drafting official overdue notice for{" "}
                  <strong>{selectedDueForReminder.studentName}</strong> (
                  {selectedDueForReminder.className}-{selectedDueForReminder.sectionName}).
                </p>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                  <div className="flex justify-between font-semibold text-slate-800">
                    <span>Outstanding Total:</span>
                    <span className="text-rose-700 font-mono font-bold">
                      {formatINR(selectedDueForReminder.totalDue)}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Recipient: {selectedDueForReminder.parentName} ({selectedDueForReminder.parentPhone})
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Notice Draft Text:
                  </label>
                  <textarea
                    rows={4}
                    value={reminderNote}
                    onChange={(e) => setReminderNote(e.target.value)}
                    className="w-full p-2.5 border border-slate-300 rounded-md text-xs text-slate-800 focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedDueForReminder(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleSendReminder}
                    leftIcon={<Send className="w-3.5 h-3.5" />}
                  >
                    Dispatch Notice
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
