"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Receipt, FileText, Users, TrendingUp, Printer, Loader2, CheckCircle2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { FeesErpNav } from "./FeesErpNav";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";

interface StudentOpt {
  id: string;
  admissionNo: string;
  name: string;
  rollNo: string;
  familyId: string;
  className: string;
  sectionName: string;
  fatherName: string;
  guardianMobile: string;
}

interface FeeLedgerItem {
  id: string;
  studentId: string;
  title: string;
  month: string;
  amount: number;
  status: string;
}

interface ReceiptItem {
  id: string;
  receiptNo: string;
  studentId: string;
  studentName: string;
  className: string;
  rollNo: string;
  familyId: string;
  month: string;
  total: number;
  paidAmount: number;
  discount: number;
  balance: number;
  mode: string;
  date: string;
  isSibling?: boolean;
  siblingsLabel?: string;
  reverted?: boolean;
}

export const FeesReceiptConsoleView: React.FC = () => {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"receipt" | "report" | "sibling" | "siblingReport">("receipt");
  const [isLoading, setIsLoading] = useState(true);
  const [isCollecting, setIsCollecting] = useState(false);

  const [students, setStudents] = useState<StudentOpt[]>([]);
  const [ledger, setLedger] = useState<FeeLedgerItem[]>([]);
  const [receipts, setReceipts] = useState<ReceiptItem[]>([]);

  // Student Selector
  const [admQuery, setAdmQuery] = useState("");
  const [nameQuery, setNameQuery] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");

  // Collection Terminal
  const [discountAmt, setDiscountAmt] = useState("0");
  const [lateFine, setLateFine] = useState("0");
  const [amountReceived, setAmountReceived] = useState("");
  const [paymentMode, setPaymentMode] = useState("Cash");
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [remarks, setRemarks] = useState("");

  // Sibling Search
  const [familyQuery, setFamilyQuery] = useState("");

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/school/fees/bootstrap", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      const stus: StudentOpt[] = Array.isArray(json?.students) ? json.students : [];
      setStudents(stus);
      setLedger(Array.isArray(json?.studentFeeLedger) ? json.studentFeeLedger : []);
      setReceipts(Array.isArray(json?.receipts) ? json.receipts : []);
      if (!selectedStudentId && stus.length > 0) setSelectedStudentId(stus[0].id);
    } finally {
      setIsLoading(false);
    }
  }, [selectedStudentId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const matchedStudents = useMemo(() => {
    return students.filter((s) => {
      const okAdm = !admQuery.trim() || s.admissionNo.toLowerCase().includes(admQuery.toLowerCase());
      const okName = !nameQuery.trim() || s.name.toLowerCase().includes(nameQuery.toLowerCase());
      return okAdm && okName;
    });
  }, [students, admQuery, nameQuery]);

  const activeStudent = useMemo(
    () =>
      matchedStudents.find((s) => s.id === selectedStudentId) ||
      matchedStudents[0] ||
      null,
    [matchedStudents, selectedStudentId]
  );

  const studentDues = useMemo(() => {
    if (!activeStudent) return [];
    return ledger.filter((f) => f.studentId === activeStudent.id && f.status !== "Paid");
  }, [ledger, activeStudent]);

  const totalHeads = useMemo(
    () => studentDues.reduce((s, f) => s + Number(f.amount || 0), 0),
    [studentDues]
  );

  const netPayable = Math.max(
    0,
    totalHeads - (Number(discountAmt) || 0) + (Number(lateFine) || 0)
  );
  const effectivePaid = Number(amountReceived) || netPayable;
  const balanceLeft = Math.max(0, netPayable - effectivePaid);

  const handleCollect = async (isSibling = false) => {
    if (!activeStudent) return;
    if (effectivePaid <= 0) {
      toast({ title: "Enter Amount Received > 0.", variant: "danger" });
      return;
    }
    setIsCollecting(true);
    try {
      const res = await fetch("/api/school/fees/receipts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: activeStudent.id,
          studentName: activeStudent.name,
          admissionNo: activeStudent.admissionNo,
          className: `${activeStudent.className}-${activeStudent.sectionName}`,
          rollNo: activeStudent.rollNo,
          familyId: activeStudent.familyId,
          totalHeads: totalHeads || effectivePaid,
          discount: Number(discountAmt) || 0,
          lateFine: Number(lateFine) || 0,
          amountPaid: effectivePaid,
          paymentMode,
          paymentDate,
          remarks,
          feeIds: studentDues.map((d) => d.id),
          isSibling,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed");
      toast({
        title: `Receipt ${json?.receipt?.receiptNo || ""} collected & Parent notified!`,
        variant: "success",
      });
      setAmountReceived("");
      setRemarks("");
      await loadData();
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not collect fee",
        variant: "danger",
      });
    } finally {
      setIsCollecting(false);
    }
  };

  const reportStats = useMemo(() => {
    const active = receipts.filter((r) => !r.reverted);
    return {
      billed: active.reduce((s, r) => s + Number(r.total || 0), 0),
      collected: active.reduce((s, r) => s + Number(r.paidAmount || 0), 0),
      discounts: active.reduce((s, r) => s + Number(r.discount || 0), 0),
      outstanding: active.reduce((s, r) => s + Number(r.balance || 0), 0),
    };
  }, [receipts]);

  const siblingGroups = useMemo(() => {
    const q = familyQuery.trim().toLowerCase();
    if (!q) return [];
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.familyId.toLowerCase().includes(q) ||
        s.guardianMobile.includes(q)
    );
  }, [students, familyQuery]);

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Fees Receipt Console"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Fees", href: "/finance/fees-configure" },
          { label: "Fees Receipt" },
        ]}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            leftIcon={<Printer className="h-3.5 w-3.5" />}
          >
            Print Receipt
          </Button>
        }
      />
      <FeesErpNav />

      {/* 4 Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5">
        {[
          { id: "receipt", label: "Fees Receipt", icon: Receipt },
          { id: "report", label: "Fees Report", icon: FileText },
          { id: "sibling", label: "Sibling Fees", icon: Users },
          { id: "siblingReport", label: "Sibling Fees Report", icon: TrendingUp },
        ].map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as typeof activeTab)}
              className={cn(
                "flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-bold transition-colors",
                active
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <Card className="p-12 text-center text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
          Loading Fees Receipt Console...
        </Card>
      ) : (
        <>
          {activeTab === "receipt" && (
            <div className="space-y-4">
              {/* Find & Select Student */}
              <Card>
                <CardContent className="p-4 space-y-3">
                  <p className="font-bold">Find &amp; Select Student</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <input
                      type="text"
                      value={admQuery}
                      onChange={(e) => setAdmQuery(e.target.value)}
                      placeholder="Admission No..."
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <input
                      type="text"
                      value={nameQuery}
                      onChange={(e) => setNameQuery(e.target.value)}
                      placeholder="Search Student Name..."
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <select
                      value={activeStudent?.id || ""}
                      onChange={(e) => setSelectedStudentId(e.target.value)}
                      className="md:col-span-2 p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold"
                    >
                      {matchedStudents.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.admissionNo} • {s.className}-{s.sectionName} • {s.guardianMobile})
                        </option>
                      ))}
                    </select>
                  </div>
                </CardContent>
              </Card>

              {/* Applicable Dues */}
              <Card className="overflow-hidden">
                <div className="p-3 border-b border-slate-200 dark:border-slate-800 font-bold">
                  Fee Heads &amp; Applicable Dues ({studentDues.length} pending)
                </div>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[10px] font-bold uppercase text-slate-500">
                      <th className="py-2.5 px-4">Fee Head &amp; Month</th>
                      <th className="py-2.5 px-4 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {studentDues.length === 0 ? (
                      <tr>
                        <td colSpan={2} className="py-6 text-center text-slate-400">
                          No pending assigned fee heads for this student. You can still collect
                          custom payment below.
                        </td>
                      </tr>
                    ) : (
                      studentDues.map((d) => (
                        <tr key={d.id}>
                          <td className="py-2.5 px-4 font-semibold">
                            {d.title} ({d.month})
                          </td>
                          <td className="py-2.5 px-4 text-right font-bold">
                            ₹{Number(d.amount || 0).toLocaleString("en-IN")}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </Card>

              {/* Adjustments & Payment Terminal */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card>
                  <CardContent className="p-4 space-y-3">
                    <p className="font-bold">Fee Adjustments &amp; Breakdown</p>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold mb-1">Total Fee Heads (₹)</label>
                        <input
                          type="number"
                          readOnly
                          value={totalHeads}
                          className="w-full p-2 rounded-lg border border-slate-200 bg-slate-50 dark:bg-slate-950 font-bold"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold mb-1">Discount Amount (₹)</label>
                        <input
                          type="number"
                          value={discountAmt}
                          onChange={(e) => setDiscountAmt(e.target.value)}
                          className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold mb-1">Late Fine / Extra (₹)</label>
                        <input
                          type="number"
                          value={lateFine}
                          onChange={(e) => setLateFine(e.target.value)}
                          className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold mb-1">Remarks</label>
                        <input
                          type="text"
                          value={remarks}
                          onChange={(e) => setRemarks(e.target.value)}
                          placeholder="Transaction ref..."
                          className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-4 space-y-3">
                    <p className="font-bold">Payment Collection Terminal</p>
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 dark:bg-emerald-950/20 p-3">
                      <label className="block font-bold text-emerald-700 mb-1">
                        Amount Received (₹) *
                      </label>
                      <input
                        type="number"
                        value={amountReceived}
                        onChange={(e) => setAmountReceived(e.target.value)}
                        placeholder={String(netPayable || 0)}
                        className="w-full p-2 rounded-lg border border-emerald-300 bg-white dark:bg-slate-950 font-extrabold text-sm"
                      />
                    </div>
                    <div className="flex justify-between font-semibold text-slate-500">
                      <span>Balance Left</span>
                      <span>₹{balanceLeft.toLocaleString("en-IN")}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        type="date"
                        value={paymentDate}
                        onChange={(e) => setPaymentDate(e.target.value)}
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                      <select
                        value={paymentMode}
                        onChange={(e) => setPaymentMode(e.target.value)}
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        <option value="Cash">Cash</option>
                        <option value="UPI / QR">UPI / QR</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="Card">Card</option>
                      </select>
                    </div>
                    <Button
                      className="w-full bg-indigo-600 hover:bg-indigo-700 text-white"
                      isLoading={isCollecting}
                      onClick={() => void handleCollect(false)}
                      leftIcon={<CheckCircle2 className="h-4 w-4" />}
                    >
                      Complete &amp; Generate Receipt
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {(activeTab === "report" || activeTab === "siblingReport") && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card>
                  <CardContent className="p-4">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Total Billed</p>
                    <p className="text-lg font-extrabold mt-1">
                      ₹{reportStats.billed.toLocaleString("en-IN")}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Total Collected</p>
                    <p className="text-lg font-extrabold text-emerald-600 mt-1">
                      ₹{reportStats.collected.toLocaleString("en-IN")}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Total Discounts</p>
                    <p className="text-lg font-extrabold text-blue-600 mt-1">
                      ₹{reportStats.discounts.toLocaleString("en-IN")}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Outstanding</p>
                    <p className="text-lg font-extrabold text-rose-600 mt-1">
                      ₹{reportStats.outstanding.toLocaleString("en-IN")}
                    </p>
                  </CardContent>
                </Card>
              </div>

              <Card className="overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[10px] font-bold uppercase text-slate-500">
                      <th className="py-3 px-4">Receipt No</th>
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Class</th>
                      <th className="py-3 px-4">Paid Amt</th>
                      <th className="py-3 px-4">Mode</th>
                      <th className="py-3 px-4">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {receipts
                      .filter((r) => !r.reverted && (activeTab === "report" || r.isSibling))
                      .map((r) => (
                        <tr key={r.id}>
                          <td className="py-3 px-4 font-mono font-bold">{r.receiptNo}</td>
                          <td className="py-3 px-4 font-bold">{r.studentName}</td>
                          <td className="py-3 px-4">{r.className}</td>
                          <td className="py-3 px-4 font-bold text-emerald-600">
                            ₹{Number(r.paidAmount || 0).toLocaleString("en-IN")}
                          </td>
                          <td className="py-3 px-4">{r.mode}</td>
                          <td className="py-3 px-4 font-mono">{r.date}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </Card>
            </div>
          )}

          {activeTab === "sibling" && (
            <Card>
              <CardContent className="p-4 space-y-3">
                <p className="font-bold">Find Family for Consolidated Sibling Fees</p>
                <input
                  type="text"
                  value={familyQuery}
                  onChange={(e) => setFamilyQuery(e.target.value)}
                  placeholder="Type Student Name, Family ID or Mobile Number..."
                  className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                {siblingGroups.length > 0 && (
                  <div className="space-y-2 pt-2">
                    {siblingGroups.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 p-3"
                      >
                        <div>
                          <p className="font-bold">{s.name}</p>
                          <p className="text-[11px] text-slate-500">
                            Family ID: {s.familyId} • {s.className}-{s.sectionName} • {s.guardianMobile}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => {
                            setSelectedStudentId(s.id);
                            setActiveTab("receipt");
                          }}
                        >
                          Collect Sibling Fee
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
};
