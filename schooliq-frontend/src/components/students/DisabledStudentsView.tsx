"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RotateCcw, Trash2, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { StudentsNav } from "@/components/students/StudentsNav";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { useToast } from "@/components/ui/Toast";

interface StudentRow {
  id: string;
  admissionNo: string;
  name: string;
  className: string;
  sectionName: string;
  status: string;
}

export const DisabledStudentsView: React.FC<{ inSettings?: boolean }> = ({
  inSettings = false,
}) => {
  const { toast } = useToast();
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/school/students?status=INACTIVE", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      setStudents(Array.isArray(json?.students) ? json.students : []);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRestore = async (id: string) => {
    const res = await fetch(`/api/school/students/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "ACTIVE" }),
    });
    if (res.ok) {
      toast({ title: "Student restored to Active Directory", variant: "success" });
      await load();
    }
  };

  const handlePermanentDelete = async (id: string) => {
    const res = await fetch("/api/school/students/bulk-cleanup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: [id], permanent: true }),
    });
    if (res.ok) {
      toast({ title: "Student permanently removed", variant: "info" });
      await load();
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title={inSettings ? "Trash — Disabled Students" : "Disabled / Archived Students"}
        subtitle={
          inSettings
            ? "Disabled students are stored safely here. You can re-enable or permanently delete them anytime."
            : undefined
        }
        breadcrumbs={
          inSettings
            ? [
                { label: "Dashboard", href: "/" },
                { label: "Settings", href: "/settings" },
                { label: "Trash" },
              ]
            : [
                { label: "Dashboard", href: "/" },
                { label: "Students", href: "/students" },
                { label: "Disabled Students" },
              ]
        }
      />
      {!inSettings && <StudentsNav />}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Class</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-500">
                    <OrbitLoader size="sm" label="loading" />
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-slate-500">
                    No disabled or archived students found.
                  </td>
                </tr>
              ) : (
                students.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 px-4 font-bold">
                      {s.name} ({s.admissionNo})
                    </td>
                    <td className="py-3 px-4">
                      {s.className} - {s.sectionName}
                    </td>
                    <td className="py-3 px-4 text-rose-600 font-bold">{s.status}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          title="Enable / Restore Student"
                          aria-label="Enable / Restore Student"
                          onClick={() => void handleRestore(s.id)}
                          className="uiverse-pill-btn uiverse-pill-sm bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        >
                          <span className="uiverse-pill-icon"><RotateCcw className="h-3.5 w-3.5" /></span>
                          <span className="uiverse-pill-label">Restore</span>
                        </button>
                        <button
                          type="button"
                          title="Delete Permanently"
                          aria-label="Delete Permanently"
                          onClick={() => void handlePermanentDelete(s.id)}
                          className="uiverse-pill-btn uiverse-pill-sm bg-rose-50 text-rose-700 hover:bg-rose-100"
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
  );
};
