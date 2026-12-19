"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Save, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FeesErpNav } from "./FeesErpNav";
import { useToast } from "@/components/ui/Toast";

interface StudentOpt {
  id: string;
  admissionNo: string;
  name: string;
  fatherName: string;
  className: string;
  sectionName: string;
}

export const CarryForwardView: React.FC = () => {
  const { toast } = useToast();
  const [students, setStudents] = useState<StudentOpt[]>([]);
  const [amounts, setAmounts] = useState<Record<string, number>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/school/fees/bootstrap", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      const stus: StudentOpt[] = Array.isArray(json?.students) ? json.students : [];
      setStudents(stus);
      const map: Record<string, number> = {};
      if (Array.isArray(json?.carryForwards)) {
        for (const cf of json.carryForwards as Array<{ studentId: string; amount: number }>) {
          map[cf.studentId] = Number(cf.amount || 0);
        }
      }
      setAmounts(map);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveAll = async () => {
    setIsSaving(true);
    try {
      const entries = students.map((s) => ({
        studentId: s.id,
        admissionNo: s.admissionNo,
        studentName: s.name,
        fatherName: s.fatherName,
        amount: Number(amounts[s.id] || 0),
      }));
      const res = await fetch("/api/school/fees/carry-forward", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entries }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Carry forward balances saved!", variant: "success" });
    } catch {
      toast({ title: "Could not save carry forward balances", variant: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Fees Carry Forward (Next Session)"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Fees", href: "/finance/fees-configure" },
          { label: "Carry Forward" },
        ]}
        actions={
          <Button
            size="sm"
            isLoading={isSaving}
            onClick={() => void handleSaveAll()}
            leftIcon={<Save className="h-3.5 w-3.5" />}
          >
            Save Carry Forward
          </Button>
        }
      />
      <FeesErpNav />

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[10px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Admission No</th>
                <th className="py-3 px-4">Student Name</th>
                <th className="py-3 px-4">Father Name</th>
                <th className="py-3 px-4">Class</th>
                <th className="py-3 px-4 text-right">Carry Forward Amount (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
                    Loading carry forward register...
                  </td>
                </tr>
              ) : (
                students.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 px-4 font-mono">{s.admissionNo}</td>
                    <td className="py-2.5 px-4 font-bold">{s.name}</td>
                    <td className="py-2.5 px-4">{s.fatherName}</td>
                    <td className="py-2.5 px-4">
                      {s.className}-{s.sectionName}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <input
                        type="number"
                        value={amounts[s.id] ?? 0}
                        onChange={(e) =>
                          setAmounts({ ...amounts, [s.id]: Number(e.target.value) || 0 })
                        }
                        className="w-32 p-1.5 text-right rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold"
                      />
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
