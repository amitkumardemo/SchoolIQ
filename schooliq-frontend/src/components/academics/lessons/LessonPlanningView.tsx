"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FileText, Plus, Search, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { AcademicsNav } from "@/components/academics/AcademicsNav";
import { useToast } from "@/components/ui/Toast";

interface LessonItem {
  id: string;
  title: string;
  subject: string;
  className: string;
  teacherName: string;
  weekLabel: string;
  objectives: string;
  status: string;
  progress: number;
}

export const LessonPlanningView: React.FC = () => {
  const { toast } = useToast();
  const [items, setItems] = useState<LessonItem[]>([]);
  const [classes, setClasses] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const [form, setForm] = useState({
    title: "",
    subject: "",
    className: "",
    teacherName: "",
    weekLabel: "Week 1",
    objectives: "",
    status: "Planned",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [lesRes, bootRes] = await Promise.all([
        fetch("/api/academics/erp/lessons", { cache: "no-store" }),
        fetch("/api/academics/erp/bootstrap", { cache: "no-store" }),
      ]);
      const lesJson = lesRes.ok ? await lesRes.json().catch(() => ({})) : {};
      const bootJson = bootRes.ok ? await bootRes.json().catch(() => ({})) : {};
      setItems(Array.isArray(lesJson?.items) ? lesJson.items : []);
      const clsNames = Array.isArray(bootJson?.classes)
        ? bootJson.classes.map((c: any) => c.name).filter(Boolean)
        : [];
      setClasses(clsNames);
      if (clsNames.length > 0) {
        setForm((p) => ({ ...p, className: p.className || clsNames[0] }));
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
    if (!form.title.trim()) {
      toast({ title: "Lesson title is required.", variant: "danger" });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/academics/erp/lessons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Lesson plan saved!", variant: "success" });
      setForm((p) => ({ ...p, title: "", objectives: "" }));
      await loadData();
    } catch {
      toast({ title: "Could not save lesson plan.", variant: "danger" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/academics/erp/lessons/${encodeURIComponent(id)}`, { method: "DELETE" });
    toast({ title: "Lesson plan deleted.", variant: "success" });
    await loadData();
  };

  const filtered = items.filter((i) =>
    `${i.title} ${i.subject} ${i.className} ${i.teacherName}`
      .toLowerCase()
      .includes(searchTerm.trim().toLowerCase())
  );

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Lesson Planning"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Academics", href: "/academics" },
          { label: "Lesson Planning" },
        ]}
      />
      <AcademicsNav />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-4">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
              <FileText className="h-4 w-4 text-indigo-600" />
              <span>Create Lesson Plan</span>
            </div>
            <form onSubmit={handleSave} className="space-y-2.5">
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Chapter / Topic Title *"
                className="w-full h-9 px-3 rounded-lg border border-slate-200 outline-none"
              />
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
                  placeholder="Subject"
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={form.weekLabel}
                  onChange={(e) => setForm({ ...form, weekLabel: e.target.value })}
                  placeholder="Week / Term"
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 outline-none"
                />
                <input
                  type="text"
                  value={form.teacherName}
                  onChange={(e) => setForm({ ...form, teacherName: e.target.value })}
                  placeholder="Teacher"
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 outline-none"
                />
              </div>
              <textarea
                rows={3}
                value={form.objectives}
                onChange={(e) => setForm({ ...form, objectives: e.target.value })}
                placeholder="Learning objectives..."
                className="w-full p-2.5 rounded-lg border border-slate-200 outline-none"
              />
              <Button
                type="submit"
                isLoading={saving}
                className="cursor-pointer w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
              >
                Save Lesson Plan
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-8">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-sm text-slate-900">
                Lesson Plans ({filtered.length})
              </span>
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search..."
                  className="h-8 pl-8 pr-3 rounded-lg border border-slate-200 outline-none"
                />
              </div>
            </div>

            {loading ? (
              <div className="py-10 flex justify-center">
                <OrbitLoader size="sm" label="loading" />
              </div>
            ) : filtered.length === 0 ? (
              <p className="py-10 text-center text-slate-400">No lesson plans created yet.</p>
            ) : (
              <div className="space-y-2.5">
                {filtered.map((les) => (
                  <div
                    key={les.id}
                    className="p-3.5 rounded-xl border border-slate-200 flex items-start justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 text-sm">{les.title}</span>
                        {les.className && (
                          <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                            {les.className}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 text-[10px] font-bold">
                          {les.subject}
                        </span>
                      </div>
                      {les.objectives && <p className="text-slate-600 mt-1">{les.objectives}</p>}
                      <p className="text-[10.5px] text-slate-400 mt-1">
                        {les.weekLabel} • {les.teacherName}
                      </p>
                    </div>
                    <button
                      type="button"
                      title="Delete Lesson Plan"
                      aria-label="Delete Lesson Plan"
                      onClick={() => void handleDelete(les.id)}
                      className="uiverse-pill-btn uiverse-pill-sm bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300 shrink-0"
                    >
                      <span className="uiverse-pill-icon"><Trash2 className="h-3.5 w-3.5" /></span>
                      <span className="uiverse-pill-label">Delete</span>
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
