"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { IndianRupee, Plus, CheckCircle2, Loader2, Printer } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { StudentsNav } from "@/components/students/StudentsNav";
import { useToast } from "@/components/ui/Toast";

interface FeeRecord {
  id: string;
  studentId: string;
  admissionNo: string;
  studentName: string;
  className: string;
  month: string;
  title: string;
  amount: number;
  dueDate: string;
  status: "Pending" | "Paid";
  receiptNo?: string | null;
}

interface StudentOpt {
  id: string;
  admissionNo: string;
  name: string;
  className: string;
}

export const StudentFeesView: React.FC = () => {
  const { toast } = useToast();
  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [students, setStudents] = useState<StudentOpt[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [form, setForm] = useState({
    studentId: "",
    month: new Date().toISOString().slice(0, 7),
    title: "Monthly Tuition Fee",
    amount: "2500",
    dueDate: new Date().toISOString().slice(0, 10),
    status: "Pending" as "Pending" | "Paid",
  });

  const loadFees = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/school/students/fees", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      setFees(Array.isArray(json?.fees) ? json.fees : []);
      const stuList: StudentOpt[] = Array.isArray(json?.students) ? json.students : [];
      setStudents(stuList);
      setForm((prev) => ({ ...prev, studentId: prev.studentId || stuList[0]?.id || "" }));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFees();
  }, [loadFees]);

  const totals = useMemo(() => {
    return fees.reduce(
      (acc, f) => {
        if (f.status === "Paid") acc.paid += Number(f.amount || 0);
        else acc.pending += Number(f.amount || 0);
        return acc;
      },
      { paid: 0, pending: 0 }
    );
  }, [fees]);

  const handleSave = async () => {
    if (!form.studentId || Number(form.amount) <= 0) {
      toast({ title: "Select student and enter valid amount.", variant: "danger" });
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch("/api/school/students/fees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, amount: Number(form.amount) }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Fee entry saved & parent notified!", variant: "success" });
      setIsModalOpen(false);
      await loadFees();
    } catch {
      toast({ title: "Could not save fee entry", variant: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleMarkPaid = async (id: string) => {
    try {
      const res = await fetch("/api/school/students/fees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status: "Paid", paymentMode: "UPI / Counter" }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Fee marked Paid & receipt generated!", variant: "success" });
      await loadFees();
    } catch {
      toast({ title: "Could not update fee status", variant: "danger" });
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Student Fee Dues & Monthly Payments"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Students", href: "/students" },
          { label: "Fee Dues" },
        ]}
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              leftIcon={<Printer className="h-4 w-4" />}
            >
              Print
            </Button>
            <Button
              size="sm"
              onClick={() => setIsModalOpen(true)}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Add Fee Due / Payment
            </Button>
          </div>
        }
      />

      <StudentsNav />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center">
              <IndianRupee className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase text-slate-500">Total Pending Dues</p>
              <p className="text-xl font-bold text-rose-600">
                ₹{totals.pending.toLocaleString("en-IN")}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase text-slate-500">Total Collected</p>
              <p className="text-xl font-bold text-emerald-600">
                ₹{totals.paid.toLocaleString("en-IN")}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Fee Title &amp; Month</th>
                <th className="py-3 px-4">Due Date</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4 text-center">Status / Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
                    Loading fee ledger...
                  </td>
                </tr>
              ) : fees.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    No fee dues recorded yet. Click &quot;Add Fee Due / Payment&quot; to issue a
                    monthly fee challan.
                  </td>
                </tr>
              ) : (
                fees.map((f) => (
                  <tr key={f.id}>
                    <td className="py-3 px-4 font-bold">
                      {f.studentName}
                      <div className="text-[10px] font-normal text-slate-500">
                        {f.admissionNo} • {f.className}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {f.title} ({f.month})
                    </td>
                    <td className="py-3 px-4 font-mono">{f.dueDate}</td>
                    <td className="py-3 px-4 text-right font-bold">
                      ₹{Number(f.amount || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {f.status === "Paid" ? (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 text-[11px] font-bold">
                          Paid ({f.receiptNo || "Receipt"})
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleMarkPaid(f.id)}
                          className="px-3 py-1 rounded-full bg-blue-600 text-white text-[11px] font-bold hover:bg-blue-700"
                        >
                          Collect Payment
                        </button>
                      )}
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
        title="Add Monthly Fee Due / Payment"
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Student *</label>
            <select
              value={form.studentId}
              onChange={(e) => setForm({ ...form, studentId: e.target.value })}
              className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.admissionNo} - {s.className})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Fee Title</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Month</label>
              <input
                type="month"
                value={form.month}
                onChange={(e) => setForm({ ...form, month: e.target.value })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Amount (₹)</label>
              <input
                type="number"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Due Date</label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" isLoading={isSaving} onClick={() => void handleSave()}>
              Save &amp; Notify Parent
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
