"use client";

import React, { useMemo, useState } from "react";
import { Trash2, RotateCcw, Users, Building2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { AcademicsErpNav, useAcademicsBootstrap } from "./AcademicsErpShared";
import { OrbitLoader } from "@/components/ui/OrbitLoader";

export const AcademicsRecycleBinView: React.FC = () => {
  const { toast } = useToast();
  const { data, loading, reload } = useAcademicsBootstrap();
  const [tab, setTab] = useState<"students" | "classes">("students");
  const [classFilter, setClassFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const deletedStudents = data?.deletedStudents || [];
  const deletedClasses = data?.deletedClasses || [];

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return deletedStudents.filter((s) => {
      const matchClass = classFilter === "ALL" || s.className === classFilter;
      const matchSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.admissionNo.toLowerCase().includes(q);
      return matchClass && matchSearch;
    });
  }, [deletedStudents, classFilter, search]);

  const classOptions = useMemo(
    () => Array.from(new Set(deletedStudents.map((s) => s.className))).sort(),
    [deletedStudents]
  );

  const restoreStudent = async (ids: string[]) => {
    await Promise.all(
      ids.map((id) =>
        fetch(`/api/school/students/${encodeURIComponent(id)}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "ACTIVE" }),
        })
      )
    );
    toast({ title: `Restored ${ids.length} student(s)`, variant: "success" });
    setSelectedIds([]);
    await reload();
  };

  const permanentDeleteStudent = async (ids: string[]) => {
    await fetch("/api/school/students/bulk-cleanup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, permanent: true }),
    });
    toast({ title: `Permanently deleted ${ids.length} student(s)`, variant: "info" });
    setSelectedIds([]);
    await reload();
  };

  const restoreClass = async (id: string) => {
    const res = await fetch(`/api/academics/erp/classes/${encodeURIComponent(id)}/restore`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    if (res.ok) {
      toast({ title: "Class restored!", variant: "success" });
      await reload();
    }
  };

  const permanentDeleteClass = async (id: string) => {
    const res = await fetch(
      `/api/academics/erp/classes/${encodeURIComponent(id)}/permanent`,
      { method: "DELETE" }
    );
    if (res.ok) {
      toast({ title: "Class permanently deleted", variant: "info" });
      await reload();
    }
  };

  return (
    <div className="space-y-5 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#081B4B] dark:text-white flex items-center gap-2">
            <Trash2 className="h-5 w-5 text-slate-700" />
            Recycle Bin (Trash & Restore)
          </h1>
          <p className="text-xs text-slate-500">
            View, restore, or permanently delete disabled students and removed classes.
          </p>
        </div>
      </div>

      <AcademicsErpNav />

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setTab("students")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
            tab === "students"
              ? "bg-indigo-600 text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          Deleted Students
          <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px]">
            {deletedStudents.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTab("classes")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
            tab === "classes"
              ? "bg-indigo-600 text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Building2 className="h-3.5 w-3.5" />
          Deleted Classes
          <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px]">
            {deletedClasses.length}
          </span>
        </button>
      </div>

      {tab === "students" ? (
        <Card className="p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="h-9 px-2.5 rounded-lg border border-slate-300 bg-white"
            >
              <option value="ALL">All Classes</option>
              {classOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, adm no..."
              className="sm:col-span-2"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700">
              Soft-Deleted Student Records
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                disabled={selectedIds.length === 0}
                onClick={() => void restoreStudent(selectedIds)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              >
                Restore Selected ({selectedIds.length})
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={selectedIds.length === 0}
                onClick={() => void permanentDeleteStudent(selectedIds)}
                leftIcon={<Trash2 className="h-3.5 w-3.5" />}
              >
                Delete Permanently
              </Button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-3 px-3">
                    <input
                      type="checkbox"
                      checked={
                        filteredStudents.length > 0 &&
                        selectedIds.length === filteredStudents.length
                      }
                      onChange={(e) =>
                        setSelectedIds(
                          e.target.checked ? filteredStudents.map((s) => s.id) : []
                        )
                      }
                    />
                  </th>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Admission No</th>
                  <th className="py-3 px-4">Class / Sec</th>
                  <th className="py-3 px-4">Father Name</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">
                      <OrbitLoader size="sm" label="loading" />
                    </td>
                  </tr>
                ) : filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      No disabled or deleted students found.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((s) => (
                    <tr key={s.id}>
                      <td className="py-3 px-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(s.id)}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked
                                ? [...prev, s.id]
                                : prev.filter((x) => x !== s.id)
                            )
                          }
                        />
                      </td>
                      <td className="py-3 px-4 font-bold">{s.name}</td>
                      <td className="py-3 px-4 font-mono text-indigo-600">{s.admissionNo}</td>
                      <td className="py-3 px-4">
                        {s.className} - {s.sectionName}
                      </td>
                      <td className="py-3 px-4">{s.fatherName}</td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            title="Restore Student"
                            aria-label="Restore Student"
                            onClick={() => void restoreStudent([s.id])}
                            className="uiverse-pill-btn uiverse-pill-sm border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:border-emerald-800 dark:text-emerald-300"
                          >
                            <span className="uiverse-pill-icon"><RotateCcw className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Restore</span>
                          </button>
                          <button
                            type="button"
                            title="Delete Permanently"
                            aria-label="Delete Permanently"
                            onClick={() => void permanentDeleteStudent([s.id])}
                            className="uiverse-pill-btn uiverse-pill-sm border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/60 dark:border-rose-800 dark:text-rose-300"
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
      ) : (
        <Card className="p-4">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Class Name</th>
                <th className="py-3 px-4">Sections</th>
                <th className="py-3 px-4">Deleted At</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {deletedClasses.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-slate-500">
                    No deleted classes in Recycle Bin.
                  </td>
                </tr>
              ) : (
                deletedClasses.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 px-4 font-bold">{c.name}</td>
                    <td className="py-3 px-4">{c.sections.join(", ") || "—"}</td>
                    <td className="py-3 px-4 font-mono">
                      {String(c.deletedAt).slice(0, 10)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          title="Restore Class"
                          aria-label="Restore Class"
                          onClick={() => void restoreClass(c.id)}
                          className="uiverse-pill-btn uiverse-pill-sm border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:border-emerald-800 dark:text-emerald-300"
                        >
                          <span className="uiverse-pill-icon"><RotateCcw className="h-3.5 w-3.5" /></span>
                          <span className="uiverse-pill-label">Restore</span>
                        </button>
                        <button
                          type="button"
                          title="Delete Permanently"
                          aria-label="Delete Permanently"
                          onClick={() => void permanentDeleteClass(c.id)}
                          className="uiverse-pill-btn uiverse-pill-sm border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/60 dark:border-rose-800 dark:text-rose-300"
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
      )}
    </div>
  );
};
