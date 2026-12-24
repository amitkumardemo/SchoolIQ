"use client";

import React, { useMemo, useState } from "react";
import { Users, Plus, Pencil, Trash2, Search, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { AcademicsErpNav, ExportToolbar, useAcademicsBootstrap } from "./AcademicsErpShared";
import { OrbitLoader } from "@/components/ui/OrbitLoader";

export const CastesConsoleView: React.FC = () => {
  const { toast } = useToast();
  const { data, loading, reload } = useAcademicsBootstrap();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);

  const castes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.castes || []).filter((c) => !q || c.name.toLowerCase().includes(q));
  }, [data?.castes, search]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/academics/erp/castes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editingId || undefined, name: name.trim() }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: editingId ? "Caste updated" : "Caste added", variant: "success" });
      setEditingId(null);
      setName("");
      await reload();
    } catch {
      toast({ title: "Could not save caste", variant: "danger" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/academics/erp/castes/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      toast({ title: "Caste deleted", variant: "info" });
      await reload();
    }
  };

  return (
    <div className="space-y-5 pb-12">
      <div className="rounded-2xl bg-linear-to-r from-[#081B4B] via-[#0F2A6B] to-[#2563EB] px-5 py-4 text-white shadow-md flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center">
            <Users className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold">Caste Master Console</h1>
            <p className="text-xs text-blue-100">
              Manage student caste categories & classifications
            </p>
          </div>
        </div>
        <span className="px-3.5 py-1.5 rounded-full bg-white text-[#081B4B] text-xs font-bold">
          {(data?.castes || []).length} Castes Defined
        </span>
      </div>

      <AcademicsErpNav />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Card className="lg:col-span-4 border-slate-200/80 dark:border-slate-800">
          <div className="px-4 py-3 border-b border-slate-100">
            <span className="text-xs font-bold text-[#081B4B] flex items-center gap-1.5">
              <Plus className="h-4 w-4" /> {editingId ? "Edit Caste" : "Create New Caste"}
            </span>
          </div>
          <CardContent className="p-4">
            <form onSubmit={(e) => void handleSave(e)} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold uppercase text-[11px] text-slate-600 mb-1">
                  Caste Name *
                </label>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter Caste Name (e.g. GEN, OBC)"
                />
              </div>
              <Button
                type="submit"
                isLoading={saving}
                className="w-full bg-[#081B4B] hover:bg-[#0F2A6B] text-white font-bold"
              >
                {editingId ? "Update Caste" : "Add Caste"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-8 border-slate-200/80 dark:border-slate-800 overflow-hidden">
          <div className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-bold text-slate-800">Registered Caste List</span>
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
                filename="castes"
                headers={["#", "Caste Name"]}
                rows={castes.map((c, i) => [String(i + 1), c.name])}
              />
            </div>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">#</th>
                <th className="py-3 px-4">Caste Name</th>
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
                castes.map((c, i) => (
                  <tr key={c.id}>
                    <td className="py-3 px-4 font-mono text-slate-500">#{i + 1}</td>
                    <td className="py-3 px-4">
                      <span className="px-3 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[#081B4B] text-[11px] font-bold">
                        {c.name}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          title="Edit Caste"
                          aria-label="Edit Caste"
                          onClick={() => {
                            setEditingId(c.id);
                            setName(c.name);
                          }}
                          className="uiverse-pill-btn uiverse-pill-sm bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <span className="uiverse-pill-icon"><Pencil className="h-3.5 w-3.5" /></span>
                          <span className="uiverse-pill-label">Edit</span>
                        </button>
                        <button
                          type="button"
                          title="Delete Caste"
                          aria-label="Delete Caste"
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
