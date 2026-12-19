"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, Loader2, Users } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StudentsNav } from "../StudentsNav";
import { useToast } from "@/components/ui/Toast";

interface BackendStudent {
  id: string;
  admissionNo: string;
  name: string;
  className: string;
  sectionName: string;
  rollNo?: string | null;
  status: string;
}

const STANDARD_CLASSES = [
  "Nursery",
  "LKG",
  "UKG",
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "11",
  "12",
];

export const StudentPromotionView: React.FC = () => {
  const { toast } = useToast();
  const [students, setStudents] = useState<BackendStudent[]>([]);
  const [availableClasses, setAvailableClasses] = useState<string[]>([]);
  const [sourceClass, setSourceClass] = useState("ALL");
  const [targetClass, setTargetClass] = useState("");
  const [targetSection, setTargetSection] = useState("A");
  const [targetSession, setTargetSession] = useState("2027-2028");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [isPromoting, setIsPromoting] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [stuRes, metaRes] = await Promise.all([
        fetch("/api/school/students", { cache: "no-store" }),
        fetch("/api/school/students/meta", { cache: "no-store" }),
      ]);
      const stuJson = stuRes.ok ? await stuRes.json().catch(() => ({})) : {};
      const metaJson = metaRes.ok ? await metaRes.json().catch(() => ({})) : {};

      const list: BackendStudent[] = Array.isArray(stuJson?.students)
        ? stuJson.students.filter((s: BackendStudent) => s.status === "ACTIVE")
        : [];
      setStudents(list);

      const metaClasses: string[] = Array.isArray(metaJson?.classes)
        ? metaJson.classes.map((c: { name: string }) => c.name).filter(Boolean)
        : [];
      const stuClasses = list.map((s) => s.className).filter(Boolean);
      const combined = Array.from(new Set([...metaClasses, ...stuClasses]));
      setAvailableClasses(combined);
      const firstClass = combined[0] || "";
      const numericMatch = firstClass.match(/\d+/);
      const suggestedNext = numericMatch
        ? firstClass.replace(numericMatch[0], String(Number(numericMatch[0]) + 1))
        : combined[combined.length - 1] || "6";
      setTargetClass((prev) => prev || suggestedNext);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    if (sourceClass === "ALL") return students;
    return students.filter((s) => s.className === sourceClass);
  }, [students, sourceClass]);

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedIds.size === filtered.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((s) => s.id)));
    }
  };

  const handlePromote = async () => {
    if (selectedIds.size === 0 || !targetClass.trim()) {
      toast({ title: "Select at least one student and target class.", variant: "danger" });
      return;
    }
    setIsPromoting(true);
    try {
      const res = await fetch("/api/school/students/promote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentIds: Array.from(selectedIds),
          targetClassName: targetClass.trim(),
          targetSectionName: targetSection.trim() || "A",
          targetSessionName: targetSession.trim() || "2027-2028",
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Promotion failed");
      toast({
        title: `Promoted ${json?.promotedCount || selectedIds.size} student(s) to ${targetClass} - ${targetSection}!`,
        variant: "success",
      });
      setSelectedIds(new Set());
      await loadData();
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not promote students",
        variant: "danger",
      });
    } finally {
      setIsPromoting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12 text-xs">
      <PageHeader
        title="Student Promotion Workflow"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Students", href: "/students" },
          { label: "Promote Students" },
        ]}
        actions={
          <Button
            size="sm"
            isLoading={isPromoting}
            disabled={selectedIds.size === 0}
            onClick={() => void handlePromote()}
            leftIcon={<ArrowUpRight className="h-4 w-4" />}
          >
            Promote Selected ({selectedIds.size})
          </Button>
        }
      />

      <StudentsNav />

      {/* Promotion Controls */}
      <Card>
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
              From Current Class
            </label>
            <select
              value={sourceClass}
              onChange={(e) => {
                setSourceClass(e.target.value);
                setSelectedIds(new Set());
              }}
              className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="ALL">All Classes ({students.length} Students)</option>
              {availableClasses.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Promote To Target Class
            </label>
            <input
              type="text"
              value={targetClass}
              onChange={(e) => setTargetClass(e.target.value)}
              list="promote-target-classes"
              placeholder="e.g. Class 6"
              className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <datalist id="promote-target-classes">
              {Array.from(new Set([...availableClasses, ...STANDARD_CLASSES])).map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Target Section
            </label>
            <input
              type="text"
              value={targetSection}
              onChange={(e) => setTargetSection(e.target.value)}
              placeholder="A"
              className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Target Session
            </label>
            <input
              type="text"
              value={targetSession}
              onChange={(e) => setTargetSession(e.target.value)}
              placeholder="2027-2028"
              className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
        </CardContent>
      </Card>

      {/* Students Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={filtered.length > 0 && selectedIds.size === filtered.length}
                    onChange={toggleAll}
                  />
                </th>
                <th className="py-3 px-4">Student Identity</th>
                <th className="py-3 px-4">Current Class &amp; Section</th>
                <th className="py-3 px-4">Target Promotion</th>
                <th className="py-3 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
                    Loading students from backend...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    <Users className="h-6 w-6 mx-auto mb-2 text-slate-300" />
                    No active students found in {sourceClass === "ALL" ? "this school" : sourceClass}.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/30">
                    <td className="py-3 px-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(s.id)}
                        onChange={() => toggleOne(s.id)}
                      />
                    </td>
                    <td className="py-3 px-4">
                      <Link
                        href={`/students/${s.id}`}
                        className="font-bold text-slate-900 dark:text-white hover:text-blue-600"
                      >
                        {s.name}
                      </Link>
                      <div className="text-[10px] font-mono text-slate-500">
                        {s.admissionNo} {s.rollNo ? `• Roll #${s.rollNo}` : ""}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-semibold">
                      {s.className} - {s.sectionName}
                    </td>
                    <td className="py-3 px-4 text-blue-600 font-semibold">
                      {targetClass} - {targetSection} ({targetSession})
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 text-[10px] font-bold">
                        <CheckCircle2 className="h-3 w-3" /> Eligible
                      </span>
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
