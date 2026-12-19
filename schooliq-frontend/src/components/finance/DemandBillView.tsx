"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FileText, Users, Bell, Mail, Printer, Loader2 } from "lucide-react";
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
  month: string;
  amount: number;
  status: string;
}

export const DemandBillView: React.FC = () => {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"standard" | "sibling">("standard");
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [classFilter, setClassFilter] = useState("ALL");
  const [students, setStudents] = useState<StudentOpt[]>([]);
  const [ledger, setLedger] = useState<FeeLedgerItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isNotifying, setIsNotifying] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/school/fees/bootstrap", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      setStudents(Array.isArray(json?.students) ? json.students : []);
      setLedger(Array.isArray(json?.studentFeeLedger) ? json.studentFeeLedger : []);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const classes = useMemo(
    () => Array.from(new Set(students.map((s) => s.className).filter(Boolean))),
    [students]
  );

  const rows = useMemo(() => {
    return students
      .filter((s) => classFilter === "ALL" || s.className === classFilter)
      .map((s) => {
        const items = ledger.filter((f) => f.studentId === s.id);
        const pending = items.filter((f) => f.status !== "Paid");
        const paid = items.filter((f) => f.status === "Paid");
        const totalPending = pending.reduce((sum, f) => sum + Number(f.amount || 0), 0);
        const totalPaid = paid.reduce((sum, f) => sum + Number(f.amount || 0), 0);
        const dueMonths = Array.from(new Set(pending.map((p) => p.month)));
        return { ...s, totalPending, totalPaid, dueMonths };
      });
  }, [students, ledger, classFilter]);

  const handleBulkNotify = async (sendEmail: boolean) => {
    setIsNotifying(true);
    try {
      const res = await fetch("/api/school/fees/demand-bill/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentIds: rows.map((r) => r.id),
          month,
          sendEmail,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error("Failed");
      toast({
        title: `Sent Demand Bill alerts to ${json?.notifiedCount || rows.length} parent(s)!`,
        variant: "success",
      });
    } catch {
      toast({ title: "Could not send demand bill notifications", variant: "danger" });
    } finally {
      setIsNotifying(false);
    }
  };

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Demand Bill Console"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Fees", href: "/finance/fees-configure" },
          { label: "Demand Bill" },
        ]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              isLoading={isNotifying}
              onClick={() => void handleBulkNotify(false)}
              leftIcon={<Bell className="h-3.5 w-3.5 text-amber-500" />}
            >
              Send Bulk (App)
            </Button>
            <Button
              size="sm"
              isLoading={isNotifying}
              onClick={() => void handleBulkNotify(true)}
              leftIcon={<Mail className="h-3.5 w-3.5" />}
            >
              Send Bulk (Email)
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              leftIcon={<Printer className="h-3.5 w-3.5" />}
            >
              Print
            </Button>
          </div>
        }
      />
      <FeesErpNav />

      <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5">
        <button
          type="button"
          onClick={() => setActiveTab("standard")}
          className={cn(
            "flex items-center justify-center gap-2 py-2.5 rounded-lg font-bold",
            activeTab === "standard" ? "bg-indigo-600 text-white" : "text-slate-600 dark:text-slate-300"
          )}
        >
          <FileText className="h-3.5 w-3.5" /> Standard Demand Bill
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("sibling")}
          className={cn(
            "flex items-center justify-center gap-2 py-2.5 rounded-lg font-bold",
            activeTab === "sibling" ? "bg-indigo-600 text-white" : "text-slate-600 dark:text-slate-300"
          )}
        >
          <Users className="h-3.5 w-3.5" /> Sibling Demand Bill
        </button>
      </div>

      <Card>
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="ALL">All Classes</option>
            {classes.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[10px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Adm No</th>
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Class</th>
                <th className="py-3 px-4">Father / Mobile</th>
                <th className="py-3 px-4">Due Months</th>
                <th className="py-3 px-4 text-right">Paid</th>
                <th className="py-3 px-4 text-right">Balance Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
                    Loading demand bills...
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4 font-mono">{r.admissionNo}</td>
                    <td className="py-3 px-4 font-bold">{r.name}</td>
                    <td className="py-3 px-4">
                      {r.className}-{r.sectionName}
                    </td>
                    <td className="py-3 px-4">
                      {r.fatherName} ({r.guardianMobile})
                    </td>
                    <td className="py-3 px-4">
                      {r.dueMonths.length > 0 ? r.dueMonths.join(", ") : "Clear"}
                    </td>
                    <td className="py-3 px-4 text-right text-emerald-600 font-bold">
                      ₹{r.totalPaid.toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 px-4 text-right text-rose-600 font-extrabold">
                      ₹{r.totalPending.toLocaleString("en-IN")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
