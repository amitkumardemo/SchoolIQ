"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Wallet, Plus, CheckCircle2, Trash2, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";

interface BackendSchoolUser {
  membershipId: string;
  name: string;
  email: string;
  role: string;
  designation?: string | null;
  isActive: boolean;
  assignedScope?: { employeeId?: string } | null;
}

interface AdvanceSalaryRecord {
  id: string;
  membershipId: string;
  employeeId: string;
  staffName: string;
  designation: string;
  amount: number;
  reason: string;
  issueDate: string;
  deductMonth: string;
  status: "Pending Recovery" | "Recovered";
}

export const AdvanceSalaryView: React.FC = () => {
  const { toast } = useToast();
  const [records, setRecords] = useState<AdvanceSalaryRecord[]>([]);
  const [staffList, setStaffList] = useState<
    Array<{ membershipId: string; employeeId: string; name: string; designation: string }>
  >([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [amount, setAmount] = useState("5000");
  const [reason, setReason] = useState("");
  const [deductMonth, setDeductMonth] = useState(() => new Date().toISOString().slice(0, 7));

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const [usersRes, advRes] = await Promise.all([
        fetch("/api/school/users", { cache: "no-store" }),
        fetch("/api/attendance/staff/advance-salary", { cache: "no-store" }),
      ]);
      const usersJson = await usersRes.json().catch(() => ({}));
      const advJson = await advRes.json().catch(() => ({}));

      if (usersRes.ok && Array.isArray(usersJson?.users)) {
        const active = (usersJson.users as BackendSchoolUser[])
          .filter((u) => u.isActive)
          .map((u, idx) => ({
            membershipId: u.membershipId,
            employeeId: u.assignedScope?.employeeId || `EMP-${String(idx + 1).padStart(4, "0")}`,
            name: u.name || u.email,
            designation: u.designation || u.role,
          }));
        setStaffList(active);
        setSelectedMemberId((prev) => prev || active[0]?.membershipId || "");
      }
      if (advRes.ok && Array.isArray(advJson?.records)) {
        setRecords(advJson.records);
      }
    } catch {
      toast({ title: "Could not load advance salary records", variant: "danger" });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleIssueAdvance = async () => {
    const numAmt = Math.max(0, Number(amount) || 0);
    if (!selectedMemberId || numAmt <= 0) {
      toast({ title: "Select staff and enter a valid amount.", variant: "danger" });
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/attendance/staff/advance-salary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          membershipId: selectedMemberId,
          amount: numAmt,
          reason: reason.trim() || "Personal Advance",
          deductMonth,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed to issue advance");
      if (json?.record) {
        setRecords((prev) => [json.record, ...prev]);
      } else {
        await loadAll();
      }
      setIsModalOpen(false);
      setReason("");
      toast({ title: `Advance of ₹${numAmt.toLocaleString("en-IN")} issued!`, variant: "success" });
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not issue advance",
        variant: "danger",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const toggleRecovered = async (rec: AdvanceSalaryRecord) => {
    const nextStatus =
      rec.status === "Pending Recovery" ? "Recovered" : "Pending Recovery";
    try {
      const res = await fetch(
        `/api/attendance/staff/advance-salary/${encodeURIComponent(rec.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      if (!res.ok) throw new Error("Failed to update status");
      setRecords((prev) =>
        prev.map((r) => (r.id === rec.id ? { ...r, status: nextStatus } : r))
      );
    } catch {
      toast({ title: "Could not update advance status", variant: "danger" });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(
        `/api/attendance/staff/advance-salary/${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed to delete");
      setRecords((prev) => prev.filter((r) => r.id !== id));
      toast({ title: "Advance record removed", variant: "info" });
    } catch {
      toast({ title: "Could not delete advance record", variant: "danger" });
    }
  };

  const totalPending = records
    .filter((r) => r.status === "Pending Recovery")
    .reduce((sum, r) => sum + r.amount, 0);

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Advance Salary"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Staff & HR", href: "/staff" },
          { label: "Advance Salary" },
        ]}
        actions={
          <Button
            onClick={() => setIsModalOpen(true)}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Issue Advance
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Pending Recovery
              </p>
              <p className="text-xl font-bold text-slate-900 dark:text-white">
                ₹{totalPending.toLocaleString("en-IN")}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Active Advances
            </p>
            <p className="text-xl font-bold text-slate-900 dark:text-white">
              {records.filter((r) => r.status === "Pending Recovery").length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Recovered Advances
            </p>
            <p className="text-xl font-bold text-emerald-600">
              {records.filter((r) => r.status === "Recovered").length}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Staff Member</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4">Deduct Month</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
                    Loading advance salary records...
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No advance salary issued yet. Advances issued here are automatically deducted in
                    Payroll for the chosen recovery month.
                  </td>
                </tr>
              ) : (
                records.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-900/40">
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900 dark:text-white">{rec.staffName}</p>
                      <p className="text-[11px] text-slate-500">
                        {rec.employeeId} • {rec.designation}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                      ₹{rec.amount.toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{rec.reason}</td>
                    <td className="py-3 px-4 font-mono">{rec.deductMonth}</td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => void toggleRecovered(rec)}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                          rec.status === "Recovered"
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                            : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                        )}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {rec.status}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => void handleDelete(rec.id)}
                        className="uiverse-pill-btn uiverse-pill-sm text-rose-600 hover:bg-rose-50"
                        title="Remove"
                        aria-label="Remove"
                      >
                        <span className="uiverse-pill-icon"><Trash2 className="h-4 w-4" /></span>
                        <span className="uiverse-pill-label">Remove</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Issue Advance Salary"
      >
        <div className="space-y-4">
          <Select
            label="Select Staff Member"
            value={selectedMemberId}
            onChange={(e) => setSelectedMemberId(e.target.value)}
            options={staffList.map((s) => ({
              value: s.membershipId,
              label: `${s.name} (${s.employeeId} - ${s.designation})`,
            }))}
          />
          <Input
            label="Advance Amount (₹)"
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <Input
            label="Recovery Month (Auto-deducted in Payroll)"
            type="month"
            value={deductMonth}
            onChange={(e) => setDeductMonth(e.target.value)}
          />
          <Input
            label="Reason / Remarks"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Medical / Family emergency"
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void handleIssueAdvance()} isLoading={isSaving}>
              Issue Advance
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
