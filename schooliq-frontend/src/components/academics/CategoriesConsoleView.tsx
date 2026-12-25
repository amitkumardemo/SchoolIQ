"use client";

import React, { useMemo, useState } from "react";
import { Tag, Plus, Pencil, Trash2, Search, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { AcademicsErpNav, ExportToolbar, useAcademicsBootstrap } from "./AcademicsErpShared";
import { OrbitLoader } from "@/components/ui/OrbitLoader";

export const CategoriesConsoleView: React.FC = () => {
  const { toast } = useToast();
  const { data, loading, reload } = useAcademicsBootstrap();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);

  const categories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.categories || []).filter((c) => !q || c.name.toLowerCase().includes(q));
  }, [data?.categories, search]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/academics/erp/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editingId || undefined, name: name.trim() }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: editingId ? "Category updated" : "Category added", variant: "success" });
      setEditingId(null);
      setName("");
      await reload();
    } catch {
      toast({ title: "Could not save category", variant: "danger" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/academics/erp/categories/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      toast({ title: "Category deleted", variant: "info" });
      await reload();
    }
  };

  return (
    <div className="space-y-5 pb-12">
      <div className="rounded-2xl bg-linear-to-r from-[#081B4B] via-[#0F2A6B] to-[#2563EB] px-5 py-4 text-white shadow-md flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center">
            <Tag className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold">Category Master Console</h1>
            <p className="text-xs text-blue-100">
              Manage student categories (e.g. General, BPL, Sibling, Sports)
            </p>
          </div>
        </div>
        <span className="px-3.5 py-1.5 rounded-full bg-white text-[#081B4B] text-xs font-bold">
          {(data?.categories || []).length} Categories Active
        </span>
      </div>

      <AcademicsErpNav />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Card className="lg:col-span-4 border-slate-200/80 dark:border-slate-800">
          <div className="px-4 py-3 border-b border-slate-100">
            <span className="text-xs font-bold text-[#081B4B] flex items-center gap-1.5">
              <Plus className="h-4 w-4" /> {editingId ? "Edit Category" : "Create New Category"}
            </span>
          </div>
          <CardContent className="p-4">
            <form onSubmit={(e) => void handleSave(e)} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold uppercase text-[11px] text-slate-600 mb-1">
                  Category Name *
                </label>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. General, BPL, Sibling, Sports"
                />
              </div>
              <Button
                type="submit"
                isLoading={saving}
                className="w-full bg-[#081B4B] hover:bg-[#0F2A6B] text-white font-bold"
              >
                {editingId ? "Update Category" : "Add Category"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-8 border-slate-200/80 dark:border-slate-800 overflow-hidden">
          <div className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-bold text-[#081B4B]">Configured Category List</span>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search..."
                  className="h-8 pl-8 pr-2.5 rounded-lg border border-slate-300 text-xs"
                />
              </div>
              <ExportToolbar
                filename="categories"
                headers={["#", "Category Name"]}
                rows={categories.map((c, i) => [String(i + 1), c.name])}
              />
            </div>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b text-[11px] font-bold uppercase text-slate-600">
                <th className="py-3 px-4">#</th>
                <th className="py-3 px-4">Category Name</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={3} className="py-6 text-center text-slate-500">
                    <OrbitLoader size="sm" label="loading" />
                  </td>
                </tr>
              ) : (
                categories.map((c, i) => (
                  <tr key={c.id}>
                    <td className="py-3 px-4 font-mono text-slate-500">#{i + 1}</td>
                    <td className="py-3 px-4">
                      <span className="px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-[#081B4B] text-[11px] font-bold">
                        {c.name}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          title="Edit Category"
                          aria-label="Edit Category"
                          onClick={() => {
                            setEditingId(c.id);
                            setName(c.name);
                          }}
                          className="uiverse-pill-btn uiverse-pill-sm bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300"
                        >
                          <span className="uiverse-pill-icon"><Pencil className="h-3.5 w-3.5" /></span>
                          <span className="uiverse-pill-label">Edit</span>
                        </button>
                        <button
                          type="button"
                          title="Delete Category"
                          aria-label="Delete Category"
                          onClick={() => void handleDelete(c.id)}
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
        </Card>
      </div>
    </div>
  );
};
