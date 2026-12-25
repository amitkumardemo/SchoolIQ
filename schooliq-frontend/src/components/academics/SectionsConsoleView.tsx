"use client";

import React, { useMemo, useState } from "react";
import { Layers, Plus, Pencil, Trash2, Search, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { AcademicsErpNav, useAcademicsBootstrap } from "./AcademicsErpShared";
import { OrbitLoader } from "@/components/ui/OrbitLoader";

export const SectionsConsoleView: React.FC = () => {
  const { toast } = useToast();
  const { data, setData, loading, reload } = useAcademicsBootstrap();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);

  const sections = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.sections || []).filter((s) =>
      !q || s.name.toLowerCase().includes(q)
    );
  }, [data?.sections, search]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim().toUpperCase();
    if (!cleanName) return;
    setSaving(true);
    try {
      const res = await fetch("/api/academics/erp/sections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editingId || undefined, name: cleanName }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error("Failed to save section");
      const savedSec = json?.section || { id: editingId || `sec-${Date.now()}`, name: cleanName };
      setData((prev) => {
        if (!prev) return prev;
        const exists = prev.sections.some((s) => s.id === savedSec.id);
        const nextSections = exists
          ? prev.sections.map((s) => (s.id === savedSec.id ? savedSec : s))
          : [...prev.sections, savedSec];
        return { ...prev, sections: nextSections };
      });
      toast({ title: editingId ? "Section updated" : "Section added", variant: "success" });
      setEditingId(null);
      setName("");
    } catch {
      toast({ title: "Could not save section", variant: "danger" });
      void reload();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const prevSections = data?.sections || [];
    setData((prev) =>
      prev ? { ...prev, sections: prev.sections.filter((s) => s.id !== id) } : prev
    );
    toast({ title: "Section deleted", variant: "info" });

    try {
      const res = await fetch(`/api/academics/erp/sections/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
    } catch {
      setData((prev) => (prev ? { ...prev, sections: prevSections } : prev));
      toast({ title: "Could not delete section on server", variant: "danger" });
    }
  };

  return (
    <div className="space-y-5 pb-12">
      <div className="rounded-2xl bg-linear-to-r from-[#081B4B] via-[#0F2A6B] to-[#2563EB] px-5 py-4 text-white shadow-md flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center">
            <Layers className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold">Sections Management Console</h1>
            <p className="text-xs text-blue-100">
              Configure academic section names for student groupings
            </p>
          </div>
        </div>
        <span className="px-3.5 py-1.5 rounded-full bg-white text-[#081B4B] text-xs font-bold shadow-xs">
          {(data?.sections || []).length} Sections Active
        </span>
      </div>

      <AcademicsErpNav />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Card className="lg:col-span-4 border-slate-200/80 dark:border-slate-800">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 flex items-center justify-between">
            <span className="text-xs font-bold text-[#081B4B] dark:text-sky-400 flex items-center gap-1.5">
              <Plus className="h-4 w-4" />
              {editingId ? "Edit Section" : "Create New Section"}
            </span>
          </div>
          <CardContent className="p-4">
            <form onSubmit={(e) => void handleSave(e)} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold uppercase text-[11px] text-slate-600 mb-1">
                  Section Name *
                </label>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. A, B, C, MARS, VENUS"
                />
              </div>
              <Button
                type="submit"
                isLoading={saving}
                className="w-full bg-[#081B4B] hover:bg-[#0F2A6B] text-white font-bold"
              >
                {editingId ? "Update Section" : "Add Section"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-8 border-slate-200/80 dark:border-slate-800 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-[#081B4B] dark:text-sky-400">Active Section List</span>
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search section..."
                className="h-8 pl-8 pr-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-slate-900/60 border-b text-[11px] font-bold uppercase text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-4">#</th>
                  <th className="py-3 px-4">Section Name</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-slate-500">
                      <OrbitLoader size="sm" label="loading" />
                    </td>
                  </tr>
                ) : (
                  sections.map((s, idx) => (
                    <tr key={s.id}>
                      <td className="py-3 px-4 font-mono text-slate-500">#{idx + 1}</td>
                      <td className="py-3 px-4">
                        <span className="px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-[#081B4B] text-[11px] font-bold">
                          Section {s.name}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            title="Edit Section"
                            aria-label="Edit Section"
                            onClick={() => {
                              setEditingId(s.id);
                              setName(s.name);
                            }}
                            className="uiverse-pill-btn uiverse-pill-sm bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300"
                          >
                            <span className="uiverse-pill-icon"><Pencil className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Edit</span>
                          </button>
                          <button
                            type="button"
                            title="Delete Section"
                            aria-label="Delete Section"
                            onClick={() => void handleDelete(s.id)}
                            className="uiverse-pill-btn uiverse-pill-sm bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300"
                          >
                            <span className="uiverse-pill-icon"><Trash2 className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
};
