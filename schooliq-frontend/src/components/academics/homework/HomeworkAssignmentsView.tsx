"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BookMarked, Plus, Search, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { AcademicsNav } from "@/components/academics/AcademicsNav";
import { useToast } from "@/components/ui/Toast";

interface HomeworkItem {
  id: string;
  title: string;
  subject: string;
  className: string;
  sectionName: string;
  dueDate: string;
  teacherName: string;
  description: string;
  status: string;
  createdAt: string;
}

export const HomeworkAssignmentsView: React.FC = () => {
  const { toast } = useToast();
  const [items, setItems] = useState<HomeworkItem[]>([]);
  const [classes, setClasses] = useState<string[]>([]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const [form, setForm] = useState({
    title: "",
    subject: "",
    className: "",
    sectionName: "All",
    dueDate: "",
    teacherName: "",
    description: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [hwRes, bootRes] = await Promise.all([
        fetch("/api/academics/erp/homework", { cache: "no-store" }),
        fetch("/api/academics/erp/bootstrap", { cache: "no-store" }),
      ]);
      const hwJson = hwRes.ok ? await hwRes.json().catch(() => ({})) : {};
      const bootJson = bootRes.ok ? await bootRes.json().catch(() => ({})) : {};
      setItems(Array.isArray(hwJson?.items) ? hwJson.items : []);
      const clsNames = Array.isArray(bootJson?.classes)
        ? bootJson.classes.map((c: any) => c.name).filter(Boolean)
        : [];
      const subNames = Array.isArray(bootJson?.subjects)
        ? bootJson.subjects.map((s: any) => s.name).filter(Boolean)
        : [];
      setClasses(clsNames);
      setSubjects(subNames);
      if (clsNames.length > 0) {
        setForm((p) => ({ ...p, className: p.className || clsNames[0] }));
      }
      if (subNames.length > 0) {
        setForm((p) => ({ ...p, subject: p.subject || subNames[0] }));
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
      toast({ title: "Homework title is required.", variant: "danger" });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/academics/erp/homework", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Homework published!", variant: "success" });
      setForm((p) => ({ ...p, title: "", description: "" }));
      await loadData();
    } catch {
      toast({ title: "Could not save homework.", variant: "danger" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/academics/erp/homework/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Homework deleted.", variant: "success" });
      await loadData();
    } catch {
      toast({ title: "Could not delete homework.", variant: "danger" });
    }
  };

  const filtered = items.filter((i) =>
    `${i.title} ${i.subject} ${i.className} ${i.teacherName}`
      .toLowerCase()
      .includes(searchTerm.trim().toLowerCase())
  );

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Homework & Assignments"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Academics", href: "/academics" },
          { label: "Homework" },
        ]}
      />
      <AcademicsNav />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-4">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
              <BookMarked className="h-4 w-4 text-indigo-600" />
              <span>Assign Homework</span>
            </div>
            <form onSubmit={handleSave} className="space-y-2.5">
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Homework Title *"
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
                  list="hw-subjects"
                  placeholder="Subject"
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 outline-none"
                />
                <datalist id="hw-subjects">
                  {subjects.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={form.dueDate}
                  onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 outline-none"
                />
                <input
                  type="text"
                  value={form.teacherName}
                  onChange={(e) => setForm({ ...form, teacherName: e.target.value })}
                  placeholder="Teacher Name"
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 outline-none"
                />
              </div>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Instructions..."
                className="w-full p-2.5 rounded-lg border border-slate-200 outline-none"
              />
              <Button
                type="submit"
                isLoading={saving}
                className="cursor-pointer w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
              >
                Publish Homework
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-8">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-sm text-slate-900">
                Published Homework ({filtered.length})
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
              <p className="py-10 text-center text-slate-400">No homework assignments found.</p>
            ) : (
              <div className="space-y-2.5">
                {filtered.map((hw) => (
                  <div
                    key={hw.id}
                    className="p-3.5 rounded-xl border border-slate-200 flex items-start justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 text-sm">{hw.title}</span>
                        {hw.className && (
                          <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                            {hw.className}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 text-[10px] font-bold">
                          {hw.subject}
                        </span>
                      </div>
                      {hw.description && <p className="text-slate-600 mt-1">{hw.description}</p>}
                      <p className="text-[10.5px] text-slate-400 mt-1">
                        By {hw.teacherName} • Due: {hw.dueDate || "Not specified"}
                      </p>
                    </div>
                    <button
                      type="button"
                      title="Delete Homework"
                      aria-label="Delete Homework"
                      onClick={() => void handleDelete(hw.id)}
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
