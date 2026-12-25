"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Pencil,
  Trash2,
  Search,
  Plus,
  Users,
  Loader2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { AcademicsErpNav, ExportToolbar, useAcademicsBootstrap } from "./AcademicsErpShared";
import { OrbitLoader } from "@/components/ui/OrbitLoader";

export const ClassesConsoleView: React.FC = () => {
  const { toast } = useToast();
  const { data, setData, loading, reload } = useAcademicsBootstrap();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [className, setClassName] = useState("");
  const [selectedSections, setSelectedSections] = useState<string[]>([]);
  const [classTeacherId, setClassTeacherId] = useState("");
  const [coTeacherIds, setCoTeacherIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState<string[]>([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const sections = data?.sections || [];
  const teachers = data?.teachers || [];
  const classes = data?.classes || [];
  const deletedClassesCount = data?.deletedClasses?.length || 0;

  // Flatten to Class + Section rows like the enterprise reference
  const classRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list: Array<{
      rowKey: string;
      classId: string;
      sectionId: string;
      className: string;
      sectionName: string;
      classTeacherName: string;
      coTeacherNames: string[];
      classTeacherId: string;
      coTeacherIds: string[];
      allSectionNames: string[];
    }> = [];
    for (const c of classes) {
      for (const s of c.sections) {
        if (
          !q ||
          c.name.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q) ||
          c.classTeacherName.toLowerCase().includes(q)
        ) {
          list.push({
            rowKey: `${c.id}::${s.id}`,
            classId: c.id,
            sectionId: s.id,
            className: c.name,
            sectionName: s.name,
            classTeacherName: c.classTeacherName,
            coTeacherNames: c.coTeacherNames || [],
            classTeacherId: c.classTeacherId || "",
            coTeacherIds: c.coTeacherIds || [],
            allSectionNames: c.sections.map((x) => x.name),
          });
        }
      }
    }
    return list;
  }, [classes, search]);

  const toggleSection = (name: string) => {
    setSelectedSections((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]
    );
  };

  const toggleCoTeacher = (id: string) => {
    setCoTeacherIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!className.trim() || selectedSections.length === 0) {
      toast({ title: "Enter Class Name and select at least one Section.", variant: "warning" });
      return;
    }
    setSaving(true);
    try {
      const ct = teachers.find((t) => t.id === classTeacherId);
      const coNames = teachers
        .filter((t) => coTeacherIds.includes(t.id))
        .map((t) => t.name);

      const res = await fetch("/api/academics/erp/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingId || undefined,
          name: className.trim(),
          sectionNames: selectedSections,
          classTeacherId,
          classTeacherName: ct?.name || "",
          coTeacherIds,
          coTeacherNames: coNames,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed to save class");
      toast({ title: editingId ? "Class updated!" : "Class created!", variant: "success" });
      setEditingId(null);
      setClassName("");
      setSelectedSections([]);
      setClassTeacherId("");
      setCoTeacherIds([]);
      await reload();
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not save class",
        variant: "danger",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (classId: string, sectionId?: string, rowKey?: string) => {
    const prevClasses = data?.classes || [];
    // Optimistic UI update so delete feels instant
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        classes: prev.classes
          .map((c) => {
            if (c.id !== classId) return c;
            if (sectionId && c.sections.length > 1) {
              return { ...c, sections: c.sections.filter((s) => s.id !== sectionId) };
            }
            return null;
          })
          .filter(Boolean) as typeof prev.classes,
      };
    });
    if (rowKey) {
      setSelectedRowKeys((prev) => prev.filter((k) => k !== rowKey));
    }
    toast({ title: "Class removed", variant: "info" });

    try {
      const qs = sectionId ? `?sectionId=${encodeURIComponent(sectionId)}` : "";
      const res = await fetch(
        `/api/academics/erp/classes/${encodeURIComponent(classId)}${qs}`,
        { method: "DELETE" }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Could not remove class");
    } catch (err) {
      setData((prev) => (prev ? { ...prev, classes: prevClasses } : prev));
      toast({
        title: err instanceof Error ? err.message : "Cannot remove class",
        variant: "danger",
      });
    }
  };

  const handleBulkDelete = async () => {
    if (selectedRowKeys.length === 0) return;
    const selectedRows = classRows.filter((r) => selectedRowKeys.includes(r.rowKey));
    const items = selectedRows.map((r) => ({
      classId: r.classId,
      sectionId: r.sectionId,
    }));

    const prevClasses = data?.classes || [];
    setBulkDeleting(true);

    // Optimistic instant removal
    setData((prev) => {
      if (!prev) return prev;
      const keySet = new Set(selectedRowKeys);
      return {
        ...prev,
        classes: prev.classes
          .map((c) => {
            const remaining = c.sections.filter(
              (s) => !keySet.has(`${c.id}::${s.id}`)
            );
            if (remaining.length === 0) return null;
            return { ...c, sections: remaining };
          })
          .filter(Boolean) as typeof prev.classes,
      };
    });
    setSelectedRowKeys([]);

    try {
      const res = await fetch("/api/academics/erp/classes/bulk-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Bulk delete failed");
      toast({
        title: `Deleted ${json?.deletedCount || items.length} selected item(s)`,
        variant: "success",
      });
    } catch (err) {
      setData((prev) => (prev ? { ...prev, classes: prevClasses } : prev));
      toast({
        title: err instanceof Error ? err.message : "Could not delete selected",
        variant: "danger",
      });
    } finally {
      setBulkDeleting(false);
    }
  };

  return (
    <div className="space-y-5 pb-12">
      {/* SchoolIQ Navy-Blue Brand Header */}
      <div className="rounded-2xl bg-linear-to-r from-[#081B4B] via-[#0F2A6B] to-[#2563EB] px-5 py-4 text-white shadow-md flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center">
            <Building2 className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold">Class Management Console</h1>
            <p className="text-xs text-blue-100">
              Define grade levels, map sections, and assign class & co-teachers
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1.5 rounded-full bg-white text-[#081B4B] text-xs font-bold shadow-xs">
            {classRows.length} Classes Configured
          </span>
          <Link
            href="/academics/recycle-bin"
            className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold shadow-xs transition-colors"
          >
            Recycle Bin {deletedClassesCount > 0 ? `(${deletedClassesCount})` : ""}
          </Link>
        </div>
      </div>

      <AcademicsErpNav />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Create New Class */}
        <Card className="lg:col-span-4 border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-bold text-[#081B4B] dark:text-sky-400 flex items-center gap-1.5">
              <Plus className="h-4 w-4" />
              {editingId ? "Edit Class" : "Create New Class"}
            </span>
            {editingId && (
              <button
                type="button"
                title="Cancel Edit"
                aria-label="Cancel Edit"
                onClick={() => {
                  setEditingId(null);
                  setClassName("");
                  setSelectedSections([]);
                }}
                className="uiverse-pill-btn uiverse-pill-sm bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
              >
                <span className="uiverse-pill-icon"><X className="h-3.5 w-3.5" /></span>
                <span className="uiverse-pill-label">Cancel Edit</span>
              </button>
            )}
          </div>
          <CardContent className="p-4">
            <form onSubmit={(e) => void handleSave(e)} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold uppercase text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                  Class Name *
                </label>
                <Input
                  required
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="e.g. 1st, 2nd, 10th, 12th"
                />
              </div>

              <div className="rounded-xl border border-indigo-100 dark:border-slate-800 bg-indigo-50/40 dark:bg-slate-900/50 p-3">
                <div className="text-[11px] font-bold uppercase text-indigo-700 dark:text-indigo-400 mb-2">
                  Map Sections *
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {sections.map((sec) => (
                    <label
                      key={sec.id}
                      className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selectedSections.includes(sec.name)}
                        onChange={() => toggleSection(sec.name)}
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      <span>Section {sec.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-bold uppercase text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                  Assign Class Teacher
                </label>
                <select
                  value={classTeacherId}
                  onChange={(e) => setClassTeacherId(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  <option value="">-- Select Class Teacher (Optional) --</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.designation})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold uppercase text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                  Approved Co-Teachers
                </label>
                <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 p-2 space-y-1.5 bg-slate-50/50 dark:bg-slate-900/40">
                  {teachers.length === 0 ? (
                    <div className="text-[11px] text-slate-400">No active staff found.</div>
                  ) : (
                    teachers.map((t) => (
                      <label
                        key={t.id}
                        className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={coTeacherIds.includes(t.id)}
                          onChange={() => toggleCoTeacher(t.id)}
                          className="rounded border-slate-300 text-indigo-600"
                        />
                        <span className="truncate">
                          {t.name} <span className="text-slate-400">({t.designation})</span>
                        </span>
                      </label>
                    ))
                  )}
                </div>
              </div>

              <Button
                type="submit"
                isLoading={saving}
                className="w-full bg-[#081B4B] hover:bg-[#0F2A6B] text-white font-bold"
              >
                {editingId ? "Update Class" : "Add Class"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Right: Configured Class List */}
        <Card className="lg:col-span-8 border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#081B4B] dark:text-sky-400">
                Configured Class List
              </span>
              {selectedRowKeys.length > 0 && (
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  isLoading={bulkDeleting}
                  onClick={() => void handleBulkDelete()}
                  leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                >
                  Delete Selected ({selectedRowKeys.length})
                </Button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search class, section..."
                  className="h-8 pl-8 pr-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>
              <ExportToolbar
                filename="academics-classes"
                headers={["Class", "Section", "Class Teacher", "Co-Teachers"]}
                rows={classRows.map((r) => [
                  r.className,
                  r.sectionName,
                  r.classTeacherName || "Unassigned",
                  r.coTeacherNames.join(", "),
                ])}
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-slate-900/60 border-b text-[11px] font-bold uppercase text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-3 w-9">
                    <input
                      type="checkbox"
                      checked={
                        classRows.length > 0 &&
                        selectedRowKeys.length === classRows.length
                      }
                      onChange={(e) =>
                        setSelectedRowKeys(
                          e.target.checked ? classRows.map((r) => r.rowKey) : []
                        )
                      }
                      className="rounded border-slate-300"
                    />
                  </th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4">Section</th>
                  <th className="py-3 px-4">Class Teacher</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500">
                      <OrbitLoader size="sm" label="loading" />
                    </td>
                  </tr>
                ) : classRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      No classes configured yet. Use &ldquo;Create New Class&rdquo; to add one.
                    </td>
                  </tr>
                ) : (
                  classRows.map((r) => (
                    <tr key={r.rowKey} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                      <td className="py-3 px-3">
                        <input
                          type="checkbox"
                          checked={selectedRowKeys.includes(r.rowKey)}
                          onChange={(e) =>
                            setSelectedRowKeys((prev) =>
                              e.target.checked
                                ? [...prev, r.rowKey]
                                : prev.filter((k) => k !== r.rowKey)
                            )
                          }
                          className="rounded border-slate-300"
                        />
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                        {r.className}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[11px] font-bold">
                          {r.sectionName}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-slate-300 dark:border-slate-700 text-[11px] font-semibold">
                            <Users className="h-3 w-3 text-indigo-600" />
                            {r.classTeacherName || "Not Assigned"}
                          </span>
                          {r.coTeacherNames.length > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                              +{r.coTeacherNames.length} Co-Teachers
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(r.classId);
                              setClassName(r.className);
                              setSelectedSections(r.allSectionNames);
                              setClassTeacherId(r.classTeacherId);
                              setCoTeacherIds(r.coTeacherIds);
                            }}
                            className="uiverse-pill-btn uiverse-pill-sm bg-indigo-50 text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                            title="Edit Class"
                            aria-label="Edit Class"
                          >
                            <span className="uiverse-pill-icon"><Pencil className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(r.classId, r.sectionId, r.rowKey)}
                            className="uiverse-pill-btn uiverse-pill-sm bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300"
                            title="Delete / Move to Recycle Bin"
                            aria-label="Delete Class"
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
