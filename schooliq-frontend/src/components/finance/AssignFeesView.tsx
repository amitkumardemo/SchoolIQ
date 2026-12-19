"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckSquare, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { FeesErpNav } from "./FeesErpNav";
import { useToast } from "@/components/ui/Toast";

interface FeePlan {
  id: string;
  headName: string;
  classes: string[];
  value: number;
}

export const AssignFeesView: React.FC = () => {
  const { toast } = useToast();
  const [plans, setPlans] = useState<FeePlan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [isLoading, setIsLoading] = useState(true);
  const [isAssigning, setIsAssigning] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/school/fees/bootstrap", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      const list: FeePlan[] = Array.isArray(json?.plans) ? json.plans : [];
      setPlans(list);
      if (list.length > 0 && !selectedPlanId) setSelectedPlanId(list[0].id);
    } finally {
      setIsLoading(false);
    }
  }, [selectedPlanId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAssign = async () => {
    if (!selectedPlanId) {
      toast({ title: "Create a Fee Plan in Fees Configure first.", variant: "warning" });
      return;
    }
    setIsAssigning(true);
    try {
      const res = await fetch("/api/school/fees/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: selectedPlanId, month }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed");
      toast({
        title: `Assigned fee plan to ${json?.assignedCount || 0} student(s)!`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not assign fees",
        variant: "danger",
      });
    } finally {
      setIsAssigning(false);
    }
  };

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Assign Fees to Students & Classes"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Fees", href: "/finance/fees-configure" },
          { label: "Assign Fees" },
        ]}
      />
      <FeesErpNav />

      <Card>
        <CardContent className="p-5 space-y-4">
          {isLoading ? (
            <div className="py-6 text-center text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
              Loading fee plans...
            </div>
          ) : plans.length === 0 ? (
            <p className="text-slate-500">
              No Fee Plans configured yet. Go to <strong>Fees Configure → Fees Plan</strong> to
              create one first.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block font-semibold mb-1">Select Fee Plan</label>
                <select
                  value={selectedPlanId}
                  onChange={(e) => setSelectedPlanId(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.headName} — ₹{p.value} ({p.classes.length ? p.classes.join(", ") : "All Classes"})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Billing Month</label>
                <input
                  type="month"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <Button
                isLoading={isAssigning}
                onClick={() => void handleAssign()}
                leftIcon={<CheckSquare className="h-4 w-4" />}
              >
                Assign Fee Plan Now
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
