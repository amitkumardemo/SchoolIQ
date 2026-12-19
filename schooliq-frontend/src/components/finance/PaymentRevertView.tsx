"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RotateCcw, Users, FileText, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FeesErpNav } from "./FeesErpNav";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";

interface ReceiptItem {
  id: string;
  receiptNo: string;
  studentName: string;
  admissionNo: string;
  className: string;
  paidAmount: number;
  date: string;
  mode: string;
  isSibling?: boolean;
  reverted?: boolean;
}

interface RevertItem {
  id: string;
  revertedAt: string;
  admissionNo: string;
  studentName: string;
  receiptNo: string;
  amount: number;
  reason: string;
}

export const PaymentRevertView: React.FC = () => {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"default" | "sibling" | "report">("default");
  const [receipts, setReceipts] = useState<ReceiptItem[]>([]);
  const [reverts, setReverts] = useState<RevertItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/school/fees/bootstrap", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      setReceipts(Array.isArray(json?.receipts) ? json.receipts : []);
      setReverts(Array.isArray(json?.reverts) ? json.reverts : []);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRevert = async (r: ReceiptItem) => {
    const reason = window.prompt(`Reason to revert Receipt ${r.receiptNo}?`, "Entry correction");
    if (reason === null) return;
    const res = await fetch("/api/school/fees/revert", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ receiptId: r.id, reason }),
    });
    if (res.ok) {
      toast({ title: `Reverted receipt ${r.receiptNo}`, variant: "success" });
      await loadData();
    } else {
      toast({ title: "Could not revert receipt", variant: "danger" });
    }
  };

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Payment Revert Console"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Fees", href: "/finance/fees-configure" },
          { label: "Payment Revert" },
        ]}
      />
      <FeesErpNav />

      <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5">
        {[
          { id: "default", label: "Default Revert", icon: RotateCcw },
          { id: "sibling", label: "Sibling Revert", icon: Users },
          { id: "report", label: "Revert Report", icon: FileText },
        ].map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as typeof activeTab)}
              className={cn(
                "flex items-center justify-center gap-2 py-2.5 rounded-lg font-bold transition-colors",
                active
                  ? "bg-purple-600 text-white"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="p-10 text-center text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
              Loading receipts...
            </div>
          ) : activeTab === "report" ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[10px] font-bold uppercase text-slate-500">
                  <th className="py-3 px-4">Reverted At</th>
                  <th className="py-3 px-4">Admission No</th>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4">Receipt No</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {reverts.map((rv) => (
                  <tr key={rv.id}>
                    <td className="py-3 px-4 font-mono">{rv.revertedAt.slice(0, 16)}</td>
                    <td className="py-3 px-4">{rv.admissionNo}</td>
                    <td className="py-3 px-4 font-bold">{rv.studentName}</td>
                    <td className="py-3 px-4 font-mono">{rv.receiptNo}</td>
                    <td className="py-3 px-4 font-bold text-rose-600">
                      ₹{Number(rv.amount || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 px-4">{rv.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[10px] font-bold uppercase text-slate-500">
                  <th className="py-3 px-4">Receipt No</th>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4">Paid Amount</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {receipts
                  .filter((r) => !r.reverted && (activeTab === "default" || r.isSibling))
                  .map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 px-4 font-mono font-bold">{r.receiptNo}</td>
                      <td className="py-3 px-4 font-bold">{r.studentName}</td>
                      <td className="py-3 px-4">{r.className}</td>
                      <td className="py-3 px-4 font-bold text-emerald-600">
                        ₹{Number(r.paidAmount || 0).toLocaleString("en-IN")}
                      </td>
                      <td className="py-3 px-4 font-mono">{r.date}</td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void handleRevert(r)}
                        >
                          Revert Payment
                        </Button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>
    </div>
  );
};
