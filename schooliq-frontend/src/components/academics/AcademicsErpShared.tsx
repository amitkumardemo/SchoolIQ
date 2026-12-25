"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Copy,
  FileSpreadsheet,
  FileText,
  Printer,
  Building2,
  Layers,
  BookOpen,
  Boxes,
  CalendarDays,
  Users,
  Tag,
  Calendar,
  Trash2,
} from "lucide-react";
import { ModuleIconNav, type ModuleIconNavItem } from "@/components/ui/ModuleIconNav";
import { useToast } from "@/components/ui/Toast";

export const ACADEMICS_NAV_ITEMS: ModuleIconNavItem[] = [
  { label: "Classes", href: "/academics/classes", icon: Building2 },
  { label: "Sections", href: "/academics/sections", icon: Layers },
  { label: "Subjects", href: "/academics/subjects", icon: BookOpen },
  { label: "Subject Group", href: "/academics/subject-groups", icon: Boxes },
  { label: "Class Timetable", href: "/academics/timetable", icon: CalendarDays },
  { label: "Castes", href: "/academics/castes", icon: Users },
  { label: "Category", href: "/academics/category", icon: Tag },
  { label: "Sessions", href: "/academics/sessions", icon: Calendar },
  { label: "Recycle Bin", href: "/academics/recycle-bin", icon: Trash2 },
];

export const AcademicsErpNav: React.FC = () => (
  <ModuleIconNav items={ACADEMICS_NAV_ITEMS} ariaLabel="Academics navigation" />
);

export interface AcademicsBootstrapData {
  sections: Array<{ id: string; name: string }>;
  classes: Array<{
    id: string;
    name: string;
    numericGrade: number;
    sections: Array<{ id: string; name: string; studentCount: number }>;
    classTeacherId: string;
    classTeacherName: string;
    coTeacherIds: string[];
    coTeacherNames: string[];
  }>;
  subjects: Array<{
    id: string;
    name: string;
    code: string;
    types: string[];
    mergeWithId: string;
    mergeWithName: string;
  }>;
  subjectTypes: string[];
  subjectGroups: Array<{
    id: string;
    name: string;
    className: string;
    sectionName: string;
    subjectIds: string[];
    subjectNames: string[];
    description?: string;
  }>;
  timetableSlots: Array<{
    id: string;
    className: string;
    sectionName: string;
    subjectGroupId?: string;
    subjectGroupName?: string;
    subjectId: string;
    subjectName: string;
    teacherId?: string;
    teacherName: string;
    days: string[];
    startTime: string;
    endTime: string;
    roomNo?: string;
  }>;
  castes: Array<{ id: string; name: string }>;
  categories: Array<{ id: string; name: string }>;
  sessions: Array<{
    id: string;
    name: string;
    isCurrent: boolean;
    startDate: string;
    endDate: string;
  }>;
  teachers: Array<{ id: string; userId: string; name: string; designation: string }>;
  deletedClasses: Array<{
    id: string;
    name: string;
    sections: string[];
    deletedAt: string;
  }>;
  deletedStudents: Array<{
    id: string;
    admissionNo: string;
    name: string;
    rollNo: string;
    className: string;
    sectionName: string;
    fatherName: string;
    deletedAt: string;
  }>;
}

export function useAcademicsBootstrap() {
  const [data, setData] = useState<AcademicsBootstrapData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/academics/erp/bootstrap", {
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Failed to load Academics data.");
      }
      setData(json as AcademicsBootstrapData);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load Academics data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void reload();
    }, 0);
    const handler = () => void reload();
    window.addEventListener("schooliq_academics_updated", handler);
    window.addEventListener("schooliq_students_updated", handler);
    return () => {
      clearTimeout(t);
      window.removeEventListener("schooliq_academics_updated", handler);
      window.removeEventListener("schooliq_students_updated", handler);
    };
  }, [reload]);

  return { data, setData, loading, error, reload };
}

export const ExportToolbar: React.FC<{
  filename: string;
  headers: string[];
  rows: string[][];
}> = ({ filename, headers, rows }) => {
  const { toast } = useToast();

  const buildCsv = () =>
    [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n");

  const handleCopy = async () => {
    const tsv = [headers, ...rows].map((r) => r.join("\t")).join("\n");
    await navigator.clipboard.writeText(tsv);
    toast({ title: "Copied table to clipboard", variant: "success" });
  };

  const handleDownloadCsv = (ext: "csv" | "xls") => {
    const blob = new Blob([buildCsv()], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => void handleCopy()}
        title="Copy Table"
        aria-label="Copy Table"
        className="uiverse-pill-btn uiverse-pill-sm bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs"
      >
        <span className="uiverse-pill-icon"><Copy className="h-3.5 w-3.5" /></span>
        <span className="uiverse-pill-label">Copy</span>
      </button>
      <button
        type="button"
        onClick={() => handleDownloadCsv("xls")}
        title="Export Excel"
        aria-label="Export Excel"
        className="uiverse-pill-btn uiverse-pill-sm bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
      >
        <span className="uiverse-pill-icon"><FileSpreadsheet className="h-3.5 w-3.5" /></span>
        <span className="uiverse-pill-label">Excel</span>
      </button>
      <button
        type="button"
        onClick={() => handleDownloadCsv("csv")}
        title="Export CSV"
        aria-label="Export CSV"
        className="uiverse-pill-btn uiverse-pill-sm bg-sky-500 hover:bg-sky-600 text-white shadow-xs"
      >
        <span className="uiverse-pill-icon"><FileText className="h-3.5 w-3.5" /></span>
        <span className="uiverse-pill-label">CSV</span>
      </button>
      <button
        type="button"
        onClick={() => window.print()}
        title="Print / PDF"
        aria-label="Print / PDF"
        className="uiverse-pill-btn uiverse-pill-sm bg-amber-500 hover:bg-amber-600 text-white shadow-xs"
      >
        <span className="uiverse-pill-icon"><Printer className="h-3.5 w-3.5" /></span>
        <span className="uiverse-pill-label">Print</span>
      </button>
    </div>
  );
};
