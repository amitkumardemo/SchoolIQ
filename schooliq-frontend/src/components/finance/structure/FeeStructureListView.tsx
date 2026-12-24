"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  Eye,
  Users,
  Clock,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { FinanceNav } from "@/components/finance/FinanceNav";
import { MOCK_FEE_STRUCTURES } from "@/data/finance/mockData";
import { FeeStructure } from "@/types/finance";

export const FeeStructureListView: React.FC = () => {
  const [structures] = useState<FeeStructure[]>(MOCK_FEE_STRUCTURES);
  const [selectedSession, setSelectedSession] = useState("2026-2027");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStructureForPreview, setSelectedStructureForPreview] = useState<FeeStructure | null>(null);

  const formatINR = (val: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(val);
  };

  const filteredStructures = useMemo(() => {
    return structures.filter((st) => {
      const matchesSession = selectedSession === "All" || st.session === selectedSession;
      const matchesSearch =
        st.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        st.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        st.className.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesSession && matchesSearch;
    });
  }, [structures, selectedSession, searchQuery]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fee Structure Management"
        subtitle="Configure grade-wise fee heads, quarterly installment plans, mandatory charges, and late fee rules."
        breadcrumbs={[
          { label: "Finance", href: "/finance" },
          { label: "Fee Structures" },
        ]}
        actions={
          <Button
            href="/finance/fee-structure/new"
            variant="primary"
            size="sm"
            iconOnly
            tooltip="Create New Fee Structure"
            leftIcon={<Plus className="w-4 h-4" />}
          />
        }
      />

      <FinanceNav />

      {/* Filter and Search Bar */}
      <Card className="border border-slate-200/80 bg-white shadow-xs">
        <CardContent className="p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Academic Session
              </label>
              <select
                value={selectedSession}
                onChange={(e) => setSelectedSession(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs font-medium text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="All">All Sessions</option>
                <option value="2026-2027">Session 2026-2027 (Active)</option>
                <option value="2025-2026">Session 2025-2026</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Search Fee Structures
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search by structure title, code (e.g. FEE-2026-SEC), or class..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-xs text-slate-800 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Fee Structures Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {filteredStructures.map((item) => (
          <Card
            key={item.id}
            className="border border-slate-200/80 bg-white shadow-xs hover:border-blue-400 transition-all flex flex-col justify-between"
          >
            <div className="p-5 space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-mono font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded uppercase">
                    {item.code}
                  </span>
                  <h3 className="font-bold text-sm text-slate-900 mt-1.5 leading-snug">
                    {item.name}
                  </h3>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Target Grade: <strong className="text-slate-800">{item.className}</strong> • {item.session}
                  </div>
                </div>

                <span
                  className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${
                    item.status === "Active"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {item.status}
                </span>
              </div>

              {/* Total Annual Amount Highlight */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-slate-500 font-medium">Total Annual Fee</div>
                  <div className="text-xl font-bold text-slate-900 mt-0.5 font-mono">
                    {formatINR(item.totalAnnualAmount)}
                  </div>
                </div>
                <div className="text-right text-xs">
                  <span className="font-semibold text-blue-700 block">
                    {item.installmentsCount} Installments
                  </span>
                  <span className="text-[11px] text-slate-500">
                    ~{formatINR(Math.round(item.totalAnnualAmount / item.installmentsCount))}/quarter
                  </span>
                </div>
              </div>

              {/* Meta metrics */}
              <div className="grid grid-cols-2 gap-2 text-xs pt-1 text-slate-600">
                <div className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    <strong>{item.assignedStudentsCount}</strong> Students Assigned
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    Grace: <strong>{item.gracePeriodDays} days</strong>
                  </span>
                </div>
              </div>

              {/* Fee Heads preview list */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Fee Heads ({item.heads.length})
                </div>
                {item.heads.slice(0, 3).map((head) => (
                  <div
                    key={head.id}
                    className="flex items-center justify-between text-xs text-slate-700"
                  >
                    <span className="truncate pr-2">{head.name}</span>
                    <span className="font-mono font-medium text-slate-900 shrink-0">
                      {formatINR(head.amount)}
                    </span>
                  </div>
                ))}
                {item.heads.length > 3 && (
                  <div className="text-[11px] text-blue-600 font-medium pt-0.5">
                    +{item.heads.length - 3} more components...
                  </div>
                )}
              </div>
            </div>

            {/* Actions Footer */}
            <div className="p-3 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                title="Full Breakdown"
                aria-label="Full Breakdown"
                onClick={() => setSelectedStructureForPreview(item)}
                className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 bg-white text-slate-700 hover:text-blue-600 hover:border-blue-300"
              >
                <span className="uiverse-pill-icon"><Eye className="w-3.5 h-3.5" /></span>
                <span className="uiverse-pill-label">Full Breakdown</span>
              </button>
              <Link
                href={`/finance/assignments?structure=${item.id}`}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                Assign to Students &rarr;
              </Link>
            </div>
          </Card>
        ))}
      </div>

      {/* Structure Breakdown Preview Modal */}
      <Modal
        isOpen={Boolean(selectedStructureForPreview)}
        onClose={() => setSelectedStructureForPreview(null)}
        title={selectedStructureForPreview?.name || "Fee Structure Details"}
        size="lg"
      >
        {selectedStructureForPreview && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div>
                <span className="text-slate-500 block">Structure Code:</span>
                <span className="font-mono font-bold text-slate-900">
                  {selectedStructureForPreview.code}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Applicable Grade:</span>
                <span className="font-bold text-slate-900">
                  {selectedStructureForPreview.className}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Total Annual Fee:</span>
                <span className="font-bold text-emerald-700 font-mono">
                  {formatINR(selectedStructureForPreview.totalAnnualAmount)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Late Fee Fine:</span>
                <span className="font-semibold text-slate-900">
                  ₹{selectedStructureForPreview.lateFeeDailyRate}/day
                </span>
              </div>
            </div>

            <div>
              <h4 className="font-bold text-sm text-slate-900 mb-2">
                Itemized Fee Component Heads
              </h4>
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 font-semibold text-[11px] border-b border-slate-200">
                      <th className="p-2.5">Component Head Name</th>
                      <th className="p-2.5">Category</th>
                      <th className="p-2.5">Frequency</th>
                      <th className="p-2.5">Mandatory?</th>
                      <th className="p-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedStructureForPreview.heads.map((head) => (
                      <tr key={head.id} className="hover:bg-slate-50">
                        <td className="p-2.5 font-semibold text-slate-900">{head.name}</td>
                        <td className="p-2.5 text-slate-600">{head.category}</td>
                        <td className="p-2.5 text-slate-600">{head.frequency}</td>
                        <td className="p-2.5">
                          {head.isMandatory ? (
                            <span className="text-emerald-700 font-semibold">Mandatory</span>
                          ) : (
                            <span className="text-slate-400">Optional</span>
                          )}
                        </td>
                        <td className="p-2.5 text-right font-mono font-bold text-slate-900">
                          {formatINR(head.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50 font-bold border-t border-slate-200 text-slate-900">
                      <td colSpan={4} className="p-2.5 text-right">
                        Annual Total:
                      </td>
                      <td className="p-2.5 text-right font-mono text-emerald-700 text-sm">
                        {formatINR(selectedStructureForPreview.totalAnnualAmount)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedStructureForPreview(null)}
              >
                Close Preview
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
