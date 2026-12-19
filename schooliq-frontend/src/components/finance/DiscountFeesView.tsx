"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Percent, Plus, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { FeesErpNav } from "./FeesErpNav";
import { useToast } from "@/components/ui/Toast";

interface DiscountItem {
  id: string;
  admissionNo: string;
  studentName: string;
  className: string;
  rollNo: string;
  feeHead: string;
  discountType: string;
  amount: number;
}

interface StudentOpt {
  id: string;
  admissionNo: string;
  name: string;
  className: string;
  sectionName: string;
  rollNo: string;
}

export const DiscountFeesView: React.FC = () => {
  const { toast } = useToast();
  const [discounts, setDiscounts] = useState<DiscountItem[]>([]);
  const [students, setStudents] = useState<StudentOpt[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState({
    studentId: "",
    feeHead: "TUITION FEE",
    discountType: "Monthly Discount",
    amount: "500",
  });

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/school/fees/bootstrap", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      setDiscounts(Array.isArray(json?.discounts) ? json.discounts : []);
      const stus: StudentOpt[] = Array.isArray(json?.students) ? json.students : [];
      setStudents(stus);
      setForm((prev) => ({ ...prev, studentId: prev.studentId || stus[0]?.id || "" }));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const totalDiscount = useMemo(
    () => discounts.reduce((s, d) => s + Number(d.amount || 0), 0),
    [discounts]
  );

  const handleSave = async () => {
    const stu = students.find((s) => s.id === form.studentId);
    if (!stu || Number(form.amount) <= 0) {
      toast({ title: "Select student and enter discount > 0.", variant: "danger" });
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch("/api/school/fees/discounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: stu.id,
          admissionNo: stu.admissionNo,
          studentName: stu.name,
          className: `${stu.className}-${stu.sectionName}`,
          rollNo: stu.rollNo,
          feeHead: form.feeHead,
          discountType: form.discountType,
          amount: Number(form.amount),
        }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: `Discount granted to ${stu.name}!`, variant: "success" });
      setIsModalOpen(false);
      await loadData();
    } catch {
      toast({ title: "Could not grant discount", variant: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Discount Fees Report"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Fees", href: "/finance/fees-configure" },
          { label: "Discount Fees" },
        ]}
        actions={
          <Button
            size="sm"
            onClick={() => setIsModalOpen(true)}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Grant Discount
          </Button>
        }
      />
      <FeesErpNav />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-[10px] font-bold uppercase text-slate-500">Total Students</p>
            <p className="text-xl font-extrabold text-indigo-600 mt-1">{discounts.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[10px] font-bold uppercase text-slate-500">Total Discount Given</p>
            <p className="text-xl font-extrabold text-emerald-600 mt-1">
              ₹{totalDiscount.toLocaleString("en-IN")}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[10px] font-bold uppercase text-slate-500">Avg Discount / Student</p>
            <p className="text-xl font-extrabold text-amber-600 mt-1">
              ₹
              {discounts.length > 0
                ? Math.round(totalDiscount / discounts.length).toLocaleString("en-IN")
                : 0}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="font-bold">Discount Student List</span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student..."
            className="p-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[10px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Adm. No</th>
                <th className="py-3 px-4">Student Name</th>
                <th className="py-3 px-4">Class</th>
                <th className="py-3 px-4">Fee Head &amp; Type</th>
                <th className="py-3 px-4 text-right">Discount (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
                    Loading discounts...
                  </td>
                </tr>
              ) : (
                discounts
                  .filter(
                    (d) =>
                      !search.trim() ||
                      d.studentName.toLowerCase().includes(search.toLowerCase()) ||
                      d.admissionNo.toLowerCase().includes(search.toLowerCase())
                  )
                  .map((d) => (
                    <tr key={d.id}>
                      <td className="py-3 px-4 font-mono">{d.admissionNo}</td>
                      <td className="py-3 px-4 font-bold">{d.studentName}</td>
                      <td className="py-3 px-4">{d.className}</td>
                      <td className="py-3 px-4">
                        {d.feeHead} • {d.discountType}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-600">
                        ₹{Number(d.amount || 0).toLocaleString("en-IN")}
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
        title="Grant Student Fee Discount"
      >
        <div className="space-y-3">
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
          <input
            type="text"
            value={form.feeHead}
            onChange={(e) => setForm({ ...form, feeHead: e.target.value })}
            placeholder="Fee Head (e.g. TUITION FEE)"
            className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <input
            type="number"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            placeholder="Discount Amount (₹)"
            className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" isLoading={isSaving} onClick={() => void handleSave()}>
              Save Discount
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
