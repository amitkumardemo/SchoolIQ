"use client";

import React, { useCallback, useEffect, useState } from "react";
import { GraduationCap, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { StaffNav } from "@/components/staff/StaffNav";
import { useToast } from "@/components/ui/Toast";

interface WorkloadItem {
  id: string;
  teacherId: string;
  teacherName: string;
  subject: string;
  className: string;
  periodsPerWeek: number;
  roleNote?: string;
}

export const WorkloadAllocationView: React.FC = () => {
  const { toast } = useToast();
  const [items, setItems] = useState<WorkloadItem[]>([]);
  const [teachers, setTeachers] = useState<Array<{ id: string; name: string }>>([]);
  const [classes, setClasses] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    teacherId: "",
    teacherName: "",
    subject: "",
    className: "",
    periodsPerWeek: "6",
    roleNote: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [wlRes, bootRes] = await Promise.all([
        fetch("/api/academics/erp/workload", { cache: "no-store" }),
        fetch("/api/academics/erp/bootstrap", { cache: "no-store" }),
      ]);
      const wlJson = wlRes.ok ? await wlRes.json().catch(() => ({})) : {};
      const bootJson = bootRes.ok ? await bootRes.json().catch(() => ({})) : {};
      setItems(Array.isArray(wlJson?.items) ? wlJson.items : []);
      const tList = Array.isArray(bootJson?.teachers) ? bootJson.teachers : [];
      const cList = Array.isArray(bootJson?.classes)
        ? bootJson.classes.map((c: any) => c.name).filter(Boolean)
        : [];
      setTeachers(tList);
      setClasses(cList);
      if (tList.length > 0) {
        setForm((p) => ({
          ...p,
          teacherId: p.teacherId || tList[0].id,
          teacherName: p.teacherName || tList[0].name,
        }));
      }
      if (cList.length > 0) {
        setForm((p) => ({ ...p, className: p.className || cList[0] }));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.teacherName.trim()) {
      toast({ title: "Teacher is required.", variant: "danger" });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/academics/erp/workload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          periodsPerWeek: Number(form.periodsPerWeek || 6),
        }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Workload allocated!", variant: "success" });
      setForm((p) => ({ ...p, subject: "", roleNote: "" }));
      await loadData();
    } catch {
      toast({ title: "Could not save workload.", variant: "danger" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/academics/erp/workload/${encodeURIComponent(id)}`, { method: "DELETE" });
    toast({ title: "Allocation removed.", variant: "success" });
    await loadData();
  };

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Teacher Workload Allocation"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Staff", href: "/staff" },
          { label: "Workload" },
        ]}
      />
      <StaffNav />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-4">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
              <GraduationCap className="h-4 w-4 text-indigo-600" />
              <span>Assign Weekly Workload</span>
            </div>
            <form onSubmit={handleSave} className="space-y-2.5">
              <select
                value={form.teacherId}
                onChange={(e) => {
                  const found = teachers.find((t) => t.id === e.target.value);
                  setForm({
                    ...form,
                    teacherId: e.target.value,
                    teacherName: found?.name || form.teacherName,
                  });
                }}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white outline-none"
              >
                <option value="">Select Teacher</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={form.className}
                  onChange={(e) => setForm({ ...form, className: e.target.value })}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white outline-none"
                >
                  <option value="">Select Class</option>
                  {classes.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  placeholder="Subject *"
                  required
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 outline-none"
                />
              </div>
              <input
                type="number"
                min={1}
                value={form.periodsPerWeek}
                onChange={(e) => setForm({ ...form, periodsPerWeek: e.target.value })}
                placeholder="Periods / Week"
                className="w-full h-9 px-3 rounded-lg border border-slate-200 outline-none"
              />
              <Button
                type="submit"
                isLoading={saving}
                className="cursor-pointer w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
              >
                Assign Workload
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-8">
          <CardContent className="p-4 space-y-3">
            <h3 className="font-bold text-sm text-slate-900">
              Active Workload Allocations ({items.length})
            </h3>
            {loading ? (
              <div className="py-10 flex justify-center">
                <OrbitLoader size="sm" label="loading" />
              </div>
            ) : items.length === 0 ? (
              <p className="py-10 text-center text-slate-400">No workload allocations yet.</p>
            ) : (
              <div className="space-y-2">
                {items.map((w) => (
                  <div
                    key={w.id}
                    className="p-3 rounded-xl border border-slate-200 flex items-center justify-between"
                  >
                    <div>
                      <p className="font-bold text-slate-900">{w.teacherName}</p>
                      <p className="text-[11px] text-slate-500">
                        {w.className} • {w.subject} • {w.periodsPerWeek} periods/week
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDelete(w.id)}
                      className="cursor-pointer p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
