"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BookOpen, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { AcademicsNav } from "@/components/academics/AcademicsNav";
import { useToast } from "@/components/ui/Toast";

interface SubjectRow {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  _count?: { teacherAllocs: number; timetablePeriods: number };
}

export const SubjectsCurriculumView: React.FC = () => {
  const { toast } = useToast();
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    code: "",
    description: "",
  });

  const loadSubjects = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/academics/subjects", { cache: "no-store" });
      const json = await res.json();
      if (json?.success) setSubjects(json.subjects || []);
    } catch {
      toast({ title: "Unable to load subjects", variant: "danger" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadSubjects();
    }, 0);
    return () => clearTimeout(t);
  }, [loadSubjects]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/academics/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.message || "Failed to add subject");
      toast({ title: `Subject "${form.name}" saved`, variant: "success" });
      setIsModalOpen(false);
      setForm({ name: "", code: "", description: "" });
      await loadSubjects();
    } catch (err: unknown) {
      toast({ title: err instanceof Error ? err.message : "Error", variant: "danger" });
    }
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/academics/subjects/${encodeURIComponent(id)}`, { method: "DELETE" });
    toast({ title: "Subject archived", variant: "success" });
    await loadSubjects();
  };

  const filtered = subjects.filter((s) => {
    const q = searchQuery.trim().toLowerCase();
    return !q || s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subjects"
        subtitle="Manage school subjects used in Timetables, Period Attendance, and Examinations."
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
            <BookOpen className="h-3.5 w-3.5" /> {subjects.length} Active Subjects
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" iconOnly tooltip="Refresh" onClick={loadSubjects} leftIcon={<RefreshCw className="w-4 h-4" />} />
            <Button variant="primary" size="sm" iconOnly tooltip="Add Subject" onClick={() => setIsModalOpen(true)} leftIcon={<Plus className="h-4 w-4" />} />
          </div>
        }
      />

      <AcademicsNav />

      <Card>
        <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between gap-4">
          <CardTitle className="text-sm font-bold">School Subject Catalog</CardTitle>
          <div className="relative">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search subject or code..."
              className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 w-64"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-400">Loading subjects...</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              No subjects configured yet. Add subjects like Mathematics (MATH), English (ENG), Science (SCI).
            </div>
          ) : (
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="p-3">Subject Name</th>
                  <th className="p-3">Code</th>
                  <th className="p-3">Description</th>
                  <th className="p-3 text-right">Timetable Periods</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => (
                  <tr key={s.id}>
                    <td className="p-3 font-bold text-slate-900">{s.name}</td>
                    <td className="p-3 font-mono text-blue-700 font-semibold">{s.code}</td>
                    <td className="p-3 text-slate-500">{s.description || "—"}</td>
                    <td className="p-3 text-right">{s._count?.timetablePeriods ?? 0}</td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        title="Delete Subject"
                        aria-label="Delete Subject"
                        onClick={() => handleDelete(s.id)}
                        className="uiverse-pill-btn uiverse-pill-sm bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300"
                      >
                        <span className="uiverse-pill-icon"><Trash2 className="w-3.5 h-3.5" /></span>
                        <span className="uiverse-pill-label">Delete</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleCreate} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-slate-900 text-base">Add Subject</h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="text-slate-400 cursor-pointer">
                ✕
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Subject Name (e.g. Mathematics)"
                className="w-full p-2.5 rounded-lg border border-slate-200"
              />
              <input
                type="text"
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="Code (e.g. MATH-05)"
                className="w-full p-2.5 rounded-lg border border-slate-200 uppercase font-mono"
              />
              <textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Optional syllabus description"
                rows={2}
                className="w-full p-2.5 rounded-lg border border-slate-200"
              />
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Save Subject
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
