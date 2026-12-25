"use client";

import React, { useState } from "react";
import { BookOpen, Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { AcademicsErpNav, useAcademicsBootstrap } from "./AcademicsErpShared";
import { OrbitLoader } from "@/components/ui/OrbitLoader";

export const SubjectsConsoleView: React.FC = () => {
  const { toast } = useToast();
  const { data, loading, reload } = useAcademicsBootstrap();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [types, setTypes] = useState<string[]>(["Theory"]);
  const [mergeWithId, setMergeWithId] = useState("");
  const [saving, setSaving] = useState(false);

  const [showManageTypes, setShowManageTypes] = useState(false);
  const [newTypeName, setNewTypeName] = useState("");

  const subjects = data?.subjects || [];
  const subjectTypes = data?.subjectTypes || ["Theory", "Practical"];

  const toggleType = (t: string) => {
    setTypes((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/academics/erp/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingId || undefined,
          name: name.trim(),
          code: code.trim(),
          types: types.length > 0 ? types : ["Theory"],
          mergeWithId: mergeWithId || undefined,
        }),
      });
      if (!res.ok) throw new Error("Failed to save subject");
      toast({ title: editingId ? "Subject updated" : "Subject added", variant: "success" });
      setEditingId(null);
      setName("");
      setCode("");
      setTypes(["Theory"]);
      setMergeWithId("");
      await reload();
    } catch {
      toast({ title: "Could not save subject", variant: "danger" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/academics/erp/subjects/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      toast({ title: "Subject deleted", variant: "info" });
      await reload();
    }
  };

  const handleAddType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTypeName.trim()) return;
    const res = await fetch("/api/academics/erp/subject-types", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newTypeName.trim() }),
    });
    if (res.ok) {
      toast({ title: "Subject type added", variant: "success" });
      setNewTypeName("");
      setShowManageTypes(false);
      await reload();
    }
  };

  return (
    <div className="space-y-5 pb-12">
      <div className="rounded-2xl bg-linear-to-r from-[#081B4B] via-[#0F2A6B] to-[#2563EB] px-5 py-4 text-white shadow-md flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center">
            <BookOpen className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold">Subjects Master Console</h1>
            <p className="text-xs text-blue-100">
              Configure curriculum subjects, codes, and theory/practical types
            </p>
          </div>
        </div>
        <span className="px-3.5 py-1.5 rounded-full bg-white text-[#081B4B] text-xs font-bold shadow-xs">
          {subjects.length} Subjects Active
        </span>
      </div>

      <AcademicsErpNav />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Card className="lg:col-span-4 border-blue-200/80 dark:border-slate-800">
          <div className="px-4 py-3 border-b border-blue-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-bold text-blue-700 flex items-center gap-1.5">
              <Plus className="h-4 w-4" />
              {editingId ? "Edit Subject" : "Add New Subject"}
            </span>
          </div>
          <CardContent className="p-4">
            <form onSubmit={(e) => void handleSave(e)} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold uppercase text-[11px] text-slate-600 mb-1">
                  Subject Name *
                </label>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Mathematics, English"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold uppercase text-[11px] text-slate-600">
                    Subject Type
                  </label>
                  <button
                    type="button"
                    title="Manage Types"
                    aria-label="Manage Types"
                    onClick={() => setShowManageTypes(true)}
                    className="uiverse-pill-btn uiverse-pill-sm border border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                  >
                    <span className="uiverse-pill-icon"><Plus className="h-3.5 w-3.5" /></span>
                    <span className="uiverse-pill-label">Manage Types</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-3 rounded-lg border border-slate-200 p-2.5 bg-slate-50/70">
                  {subjectTypes.map((t) => (
                    <label key={t} className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={types.includes(t)}
                        onChange={() => toggleType(t)}
                        className="rounded border-slate-300 text-blue-600"
                      />
                      <span className="font-medium">{t}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-bold uppercase text-[11px] text-slate-600 mb-1">
                  Subject Code
                </label>
                <Input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="e.g. MATH101, ENG01"
                />
              </div>

              <div>
                <label className="block font-bold uppercase text-[11px] text-slate-600 mb-1">
                  Merge With Theory Subject (Optional)
                </label>
                <select
                  value={mergeWithId}
                  onChange={(e) => setMergeWithId(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs"
                >
                  <option value="">-- Standalone (No Merge) --</option>
                  {subjects
                    .filter((s) => s.id !== editingId)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                </select>
                <p className="text-[10px] text-slate-400 mt-1">
                  Link Oral/Practical subject with main Theory subject for marks entry & marksheet.
                </p>
              </div>

              <Button
                type="submit"
                isLoading={saving}
                className="w-full bg-[#081B4B] hover:bg-[#0F2A6B] text-white font-bold"
              >
                {editingId ? "Update Subject" : "Add Subject"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-8 border-blue-200/80 dark:border-slate-800 overflow-hidden">
          <div className="px-4 py-3 border-b border-blue-100 dark:border-slate-800">
            <span className="text-xs font-bold text-blue-700">Configured Subject List</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-blue-50/60 dark:bg-slate-900/60 border-b text-[11px] font-bold uppercase text-blue-800">
                  <th className="py-3 px-4">Subject Name</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Subject Code</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-500">
                      <OrbitLoader size="sm" label="loading" />
                    </td>
                  </tr>
                ) : subjects.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-slate-500">
                      No subjects found.
                    </td>
                  </tr>
                ) : (
                  subjects.map((sub) => (
                    <tr key={sub.id}>
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                        {sub.name}
                        {sub.mergeWithName && (
                          <span className="ml-2 text-[10px] text-slate-400">
                            (Merged → {sub.mergeWithName})
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1">
                          {sub.types.map((t) => (
                            <span
                              key={t}
                              className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-[10px] font-bold"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">
                        {sub.code || "—"}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            title="Edit Subject"
                            aria-label="Edit Subject"
                            onClick={() => {
                              setEditingId(sub.id);
                              setName(sub.name);
                              setCode(sub.code);
                              setTypes(sub.types);
                              setMergeWithId(sub.mergeWithId);
                            }}
                            className="uiverse-pill-btn uiverse-pill-sm bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300"
                          >
                            <span className="uiverse-pill-icon"><Pencil className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Edit</span>
                          </button>
                          <button
                            type="button"
                            title="Delete Subject"
                            aria-label="Delete Subject"
                            onClick={() => void handleDelete(sub.id)}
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

      <Modal
        isOpen={showManageTypes}
        onClose={() => setShowManageTypes(false)}
        title="Manage Subject Types"
        size="sm"
      >
        <form onSubmit={(e) => void handleAddType(e)} className="space-y-3 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {subjectTypes.map((t) => (
              <span key={t} className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 font-bold">
                {t}
              </span>
            ))}
          </div>
          <Input
            required
            value={newTypeName}
            onChange={(e) => setNewTypeName(e.target.value)}
            placeholder="e.g. Oral, Internal Assessment"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowManageTypes(false)}>
              Close
            </Button>
            <Button type="submit" size="sm">
              Add Type
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
