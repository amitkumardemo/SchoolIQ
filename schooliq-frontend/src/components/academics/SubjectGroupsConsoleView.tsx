"use client";

import React, { useMemo, useState } from "react";
import { Boxes, Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { AcademicsErpNav, useAcademicsBootstrap } from "./AcademicsErpShared";
import { OrbitLoader } from "@/components/ui/OrbitLoader";

export const SubjectGroupsConsoleView: React.FC = () => {
  const { toast } = useToast();
  const { data, loading, reload } = useAcademicsBootstrap();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [className, setClassName] = useState("");
  const [sectionName, setSectionName] = useState("");
  const [subjectIds, setSubjectIds] = useState<string[]>([]);
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const classes = data?.classes || [];
  const subjects = data?.subjects || [];
  const groups = data?.subjectGroups || [];

  const availableSections = useMemo(() => {
    const cls = classes.find((c) => c.name === className);
    return cls ? cls.sections.map((s) => s.name) : (data?.sections || []).map((s) => s.name);
  }, [classes, className, data?.sections]);

  const toggleSubject = (id: string) => {
    setSubjectIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !className || !sectionName || subjectIds.length === 0) {
      toast({ title: "Fill Group Name, Class, Section, and select Subjects.", variant: "warning" });
      return;
    }
    setSaving(true);
    try {
      const subjectNames = subjects
        .filter((s) => subjectIds.includes(s.id))
        .map((s) => s.name);
      const res = await fetch("/api/academics/erp/subject-groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingId || undefined,
          name: name.trim(),
          className,
          sectionName,
          subjectIds,
          subjectNames,
          description,
        }),
      });
      if (!res.ok) throw new Error("Failed to save group");
      toast({ title: editingId ? "Subject group updated" : "Subject group saved", variant: "success" });
      setEditingId(null);
      setName("");
      setSubjectIds([]);
      setDescription("");
      await reload();
    } catch {
      toast({ title: "Could not save subject group", variant: "danger" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/academics/erp/subject-groups/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      toast({ title: "Subject group deleted", variant: "info" });
      await reload();
    }
  };

  return (
    <div className="space-y-5 pb-12">
      <div className="rounded-2xl bg-linear-to-r from-[#081B4B] via-[#0F2A6B] to-[#2563EB] px-5 py-4 text-white shadow-md flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center">
            <Boxes className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold">Subject Groups Console</h1>
            <p className="text-xs text-blue-100">
              Map curriculum subject combinations to Class & Section
            </p>
          </div>
        </div>
        <span className="px-3.5 py-1.5 rounded-full bg-white text-[#081B4B] text-xs font-bold shadow-xs">
          {groups.length} Groups Active
        </span>
      </div>

      <AcademicsErpNav />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Card className="lg:col-span-4 border-slate-200/80 dark:border-slate-800">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
            <span className="text-xs font-bold text-[#081B4B] flex items-center gap-1.5">
              <Plus className="h-4 w-4" />
              {editingId ? "Edit Subject Group" : "Add Subject Group"}
            </span>
          </div>
          <CardContent className="p-4">
            <form onSubmit={(e) => void handleSave(e)} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold uppercase text-[11px] text-slate-600 mb-1">
                  Group Name *
                </label>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Class 10 Science Group"
                />
              </div>

              <div>
                <label className="block font-bold uppercase text-[11px] text-slate-600 mb-1">
                  Class *
                </label>
                <select
                  required
                  value={className}
                  onChange={(e) => {
                    setClassName(e.target.value);
                    setSectionName("");
                  }}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs"
                >
                  <option value="">Select Class</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold uppercase text-[11px] text-slate-600 mb-1">
                  Section *
                </label>
                <select
                  required
                  value={sectionName}
                  onChange={(e) => setSectionName(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs"
                >
                  <option value="">Select Section</option>
                  {availableSections.map((sec) => (
                    <option key={sec} value={sec}>
                      {sec}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold uppercase text-[11px] text-slate-600 mb-1">
                  Select Subjects *
                </label>
                <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 space-y-1.5">
                  {subjects.length === 0 ? (
                    <div className="text-[11px] text-slate-400">Add subjects first.</div>
                  ) : (
                    subjects.map((sub) => (
                      <label key={sub.id} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={subjectIds.includes(sub.id)}
                          onChange={() => toggleSubject(sub.id)}
                          className="rounded border-slate-300 text-orange-600"
                        />
                        <span>{sub.name}</span>
                      </label>
                    ))
                  )}
                </div>
              </div>

              <div>
                <label className="block font-bold uppercase text-[11px] text-slate-600 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional notes..."
                  className="w-full p-2 rounded-lg border border-slate-300 text-xs"
                />
              </div>

              <Button
                type="submit"
                isLoading={saving}
                className="w-full bg-[#081B4B] hover:bg-[#0F2A6B] text-white font-bold"
              >
                {editingId ? "Update Group" : "Submit Group"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-8 border-slate-200/80 dark:border-slate-800 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/60">
            <span className="text-xs font-bold text-[#081B4B]">Subject Groups List</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b text-[11px] font-bold uppercase text-slate-600">
                  <th className="py-3 px-4">Subject Group</th>
                  <th className="py-3 px-4">Class & Section</th>
                  <th className="py-3 px-4">Included Subjects</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-500">
                      <OrbitLoader size="sm" label="loading" />
                    </td>
                  </tr>
                ) : groups.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-slate-500">
                      No subject groups found.
                    </td>
                  </tr>
                ) : (
                  groups.map((g) => (
                    <tr key={g.id}>
                      <td className="py-3 px-4 font-bold text-slate-900">{g.name}</td>
                      <td className="py-3 px-4">
                        <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#081B4B] border border-blue-200 text-[11px] font-bold">
                          {g.className} - {g.sectionName}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1">
                          {g.subjectNames.map((sn) => (
                            <span
                              key={sn}
                              className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold"
                            >
                              {sn}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            title="Edit Group"
                            aria-label="Edit Group"
                            onClick={() => {
                              setEditingId(g.id);
                              setName(g.name);
                              setClassName(g.className);
                              setSectionName(g.sectionName);
                              setSubjectIds(g.subjectIds);
                              setDescription(g.description || "");
                            }}
                            className="uiverse-pill-btn uiverse-pill-sm bg-orange-50 text-orange-600 hover:bg-orange-100 dark:bg-orange-950/60 dark:text-orange-300"
                          >
                            <span className="uiverse-pill-icon"><Pencil className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Edit</span>
                          </button>
                          <button
                            type="button"
                            title="Delete Group"
                            aria-label="Delete Group"
                            onClick={() => void handleDelete(g.id)}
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
