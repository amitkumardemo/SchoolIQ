"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Users,
  CheckCircle2,
  ArrowRight,
  RotateCcw,
  Printer,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Modal } from "@/components/ui/Modal";
import { StudentsNav } from "../StudentsNav";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { useToast } from "@/components/ui/Toast";

interface StudentSectionCandidate {
  id: string;
  rollNo: string;
  admNo: string;
  name: string;
  fatherName: string;
  className: string;
  currentSection: string;
}

interface BackendClassMeta {
  id: string;
  name: string;
  numericGrade: number;
  regularStudentCount?: number;
  examCandidateCount?: number;
  sections: Array<{ id: string; name: string }>;
}

export const ChangeSectionFormView: React.FC = () => {
  const { toast } = useToast();
  const [schoolName, setSchoolName] = useState("SchoolIQ Academy");
  const [sessionName, setSessionName] = useState("2026-2027");
  const [allStudents, setAllStudents] = useState<StudentSectionCandidate[]>([]);
  const [metaClasses, setMetaClasses] = useState<BackendClassMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [sourceClass, setSourceClass] = useState("ALL");
  const [sourceSection, setSourceSection] = useState("ALL");
  const [targetClass, setTargetClass] = useState("");
  const [targetSection, setTargetSection] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [transferredSummary, setTransferredSummary] = useState({
    count: 0,
    targetClass: "",
    targetSection: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, stuRes, metaRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/school/students", { cache: "no-store" }),
        fetch("/api/school/students/meta", { cache: "no-store" }),
      ]);
      const meJson = meRes.ok ? await meRes.json().catch(() => ({})) : {};
      const stuJson = stuRes.ok ? await stuRes.json().catch(() => ({})) : {};
      const metaJson = metaRes.ok ? await metaRes.json().catch(() => ({})) : {};

      if (meJson?.tenant?.name) setSchoolName(meJson.tenant.name);
      if (metaJson?.activeSessionName) setSessionName(metaJson.activeSessionName);

      const classesList: BackendClassMeta[] = Array.isArray(metaJson?.classes)
        ? metaJson.classes
        : [];
      setMetaClasses(classesList);

      const rawStudents = Array.isArray(stuJson?.students) ? stuJson.students : [];
      const mapped: StudentSectionCandidate[] = rawStudents
        .filter((s: { status?: string }) => s.status === "ACTIVE")
        .map(
          (s: {
            id: string;
            rollNo?: string;
            admissionNo?: string;
            name?: string;
            guardianName?: string;
            className?: string;
            sectionName?: string;
          }) => ({
            id: s.id,
            rollNo: s.rollNo || "—",
            admNo: s.admissionNo || "",
            name: s.name || "Student",
            fatherName: s.guardianName || "—",
            className: s.className || "",
            currentSection: s.sectionName || "A",
          })
        );
      setAllStudents(mapped);

      const firstClass =
        mapped[0]?.className ||
        classesList.find((c) => (c.regularStudentCount ?? 0) > 0)?.name ||
        classesList[0]?.name ||
        "";
      const firstSection =
        classesList.find((c) => c.name.toLowerCase() === firstClass.toLowerCase())
          ?.sections?.[0]?.name ||
        mapped[0]?.currentSection ||
        "A";

      setTargetClass((prev) => prev || firstClass);
      setTargetSection((prev) => prev || firstSection);
    } catch {
      toast({ title: "Unable to load students and classes from backend", variant: "danger" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadData();
    }, 0);
    const handler = () => void loadData();
    window.addEventListener("schooliq_students_updated", handler);
    return () => {
      clearTimeout(t);
      window.removeEventListener("schooliq_students_updated", handler);
    };
  }, [loadData]);

  const classOptions = useMemo(() => {
    const names = new Set<string>();
    for (const s of allStudents) {
      if (s.className) names.add(s.className);
    }
    for (const c of metaClasses) {
      const hasRegular = (c.regularStudentCount ?? 0) > 0;
      const examOnly = (c.examCandidateCount ?? 0) > 0 && !hasRegular;
      if (!examOnly && c.name) names.add(c.name);
    }
    return Array.from(names);
  }, [allStudents, metaClasses]);

  const sourceSectionOptions = useMemo(() => {
    const names = new Set<string>();
    for (const s of allStudents) {
      if (
        sourceClass === "ALL" ||
        s.className.toLowerCase() === sourceClass.toLowerCase()
      ) {
        if (s.currentSection) names.add(s.currentSection);
      }
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [allStudents, sourceClass]);

  const targetSectionSuggestions = useMemo(() => {
    const names = new Set<string>();
    for (const c of metaClasses) {
      if (c.name.toLowerCase() === targetClass.toLowerCase()) {
        for (const sec of c.sections) names.add(sec.name);
      }
    }
    for (const s of allStudents) {
      if (s.currentSection) names.add(s.currentSection);
    }
    if (names.size === 0) ["A", "B", "C"].forEach((s) => names.add(s));
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [metaClasses, allStudents, targetClass]);

  const filteredStudents = useMemo(() => {
    return allStudents.filter((stu) => {
      const okClass =
        sourceClass === "ALL" ||
        stu.className.toLowerCase() === sourceClass.toLowerCase();
      const okSec =
        sourceSection === "ALL" ||
        stu.currentSection.toLowerCase() === sourceSection.toLowerCase();
      return okClass && okSec;
    });
  }, [allStudents, sourceClass, sourceSection]);

  const selectedCount = selectedIds.size;
  const allSelected =
    filteredStudents.length > 0 &&
    filteredStudents.every((s) => selectedIds.has(s.id));

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredStudents.map((s) => s.id)));
    }
  };

  const toggleStudent = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleProcessTransfer = async () => {
    if (selectedCount === 0) {
      toast({ title: "Select at least one student to move.", variant: "warning" });
      return;
    }
    if (!targetClass.trim() || !targetSection.trim()) {
      toast({ title: "Enter Target Class and Target Section.", variant: "warning" });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/school/students/promote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentIds: Array.from(selectedIds),
          targetClassName: targetClass.trim(),
          targetSectionName: targetSection.trim(),
          targetSessionName: sessionName,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || json?.error || "Failed to transfer students");
      }
      setTransferredSummary({
        count: json.promotedCount ?? selectedCount,
        targetClass: json.targetClass || targetClass.trim(),
        targetSection: json.targetSection || targetSection.trim(),
      });
      setSelectedIds(new Set());
      setShowSuccessModal(true);
      window.dispatchEvent(new Event("schooliq_students_updated"));
      await loadData();
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Section change failed",
        variant: "danger",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3 pb-12 font-sans" suppressHydrationWarning>
      <StudentsNav />

      {/* Top Filter & Target Controls */}
      <div className="bg-white dark:bg-[#111B30] rounded-xl border border-slate-200/90 dark:border-[#253456] p-3.5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between text-xs text-slate-600 dark:text-slate-300 pb-2 border-b border-slate-100 dark:border-[#253456] font-medium">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-slate-900 dark:text-white">Change Section</span>
            <span>|</span>
            <span>{schoolName}</span>
            <span>|</span>
            <span>Session: {sessionName}</span>
          </div>
          <StatusBadge variant="teal" size="sm">
            Backend Connected
          </StatusBadge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs items-end">
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Source Class
            </label>
            <select
              value={sourceClass}
              onChange={(e) => {
                const next = e.target.value;
                setSourceClass(next);
                setSourceSection("ALL");
                setSelectedIds(new Set());
                if (next !== "ALL") setTargetClass(next);
              }}
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-[#253456] bg-white dark:bg-[#0B1222] text-slate-900 dark:text-slate-100 font-semibold"
            >
              <option value="ALL">All Classes ({classOptions.length})</option>
              {classOptions.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Source Section
            </label>
            <select
              value={sourceSection}
              onChange={(e) => {
                setSourceSection(e.target.value);
                setSelectedIds(new Set());
              }}
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-[#253456] bg-white dark:bg-[#0B1222] text-slate-900 dark:text-slate-100 font-semibold"
            >
              <option value="ALL">All Sections</option>
              {sourceSectionOptions.map((sec) => (
                <option key={sec} value={sec}>
                  {sec}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Target Class
            </label>
            <input
              list="change-section-class-list"
              value={targetClass}
              onChange={(e) => setTargetClass(e.target.value)}
              placeholder="e.g. 2nd"
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-[#253456] bg-white dark:bg-[#0B1222] text-slate-900 dark:text-slate-100 font-semibold"
            />
            <datalist id="change-section-class-list">
              {classOptions.map((cls) => (
                <option key={cls} value={cls} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Target Section
            </label>
            <input
              list="change-section-sec-list"
              value={targetSection}
              onChange={(e) => setTargetSection(e.target.value)}
              placeholder="e.g. MARS, VENUS"
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-[#253456] bg-white dark:bg-[#0B1222] text-slate-900 dark:text-slate-100 font-bold"
            />
            <datalist id="change-section-sec-list">
              {targetSectionSuggestions.map((sec) => (
                <option key={sec} value={sec} />
              ))}
            </datalist>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/academics/students"
              className="w-full h-9 px-4 rounded-lg border border-slate-200 dark:border-[#253456] bg-slate-50 dark:bg-[#182542] text-slate-700 dark:text-slate-200 font-semibold text-xs flex items-center justify-center hover:bg-slate-100 dark:hover:bg-[#1E2E4E]"
            >
              Back to Students
            </Link>
          </div>
        </div>
      </div>

      {/* Student Batch Section Transfer Table */}
      <div className="bg-white dark:bg-[#111B30] rounded-xl border border-slate-200/90 dark:border-[#253456] p-3.5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-[#253456]">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#00897B]" />
            <span className="text-xs font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider">
              Enrolled Students ({sourceClass === "ALL" ? "All Classes" : sourceClass})
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              — {selectedCount} of {filteredStudents.length} selected
            </span>
          </div>
        </div>

        {loading ? (
          <div className="py-12 flex justify-center">
            <OrbitLoader size="sm" label="Loading students" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#253456] bg-slate-50 dark:bg-[#0B1222] text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-3">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      className="rounded-xs text-teal-600 focus:ring-0 cursor-pointer"
                    />
                  </th>
                  <th className="py-2.5 px-3">Roll No</th>
                  <th className="py-2.5 px-3">Adm No</th>
                  <th className="py-2.5 px-3">Student Name</th>
                  <th className="py-2.5 px-3">Father / Guardian</th>
                  <th className="py-2.5 px-3 text-center">Current Class &amp; Section</th>
                  <th className="py-2.5 px-3 text-center">Target</th>
                  <th className="py-2.5 px-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#253456]">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="py-10 text-center text-slate-500 dark:text-slate-400"
                    >
                      No enrolled students match the selected class/section filter.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((stu) => {
                    const isSelected = selectedIds.has(stu.id);
                    return (
                      <tr
                        key={stu.id}
                        className={`hover:bg-teal-50/40 dark:hover:bg-[#182542] transition-colors ${
                          isSelected ? "bg-teal-50/30 dark:bg-teal-500/10" : ""
                        }`}
                      >
                        <td className="py-2 px-3">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleStudent(stu.id)}
                            className="rounded-xs text-teal-600 focus:ring-0 cursor-pointer"
                          />
                        </td>
                        <td className="py-2 px-3 font-mono font-medium text-slate-500 dark:text-slate-400">
                          {stu.rollNo}
                        </td>
                        <td className="py-2 px-3 font-mono font-bold text-teal-700 dark:text-teal-300">
                          {stu.admNo}
                        </td>
                        <td className="py-2 px-3 font-bold text-slate-900 dark:text-white">
                          {stu.name}
                        </td>
                        <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
                          {stu.fatherName}
                        </td>
                        <td className="py-2 px-3 text-center">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[#182542] font-bold text-slate-700 dark:text-slate-200 text-xs">
                            {stu.className} - {stu.currentSection}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-center">
                          <div className="inline-flex items-center gap-1 font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-500/15 px-2.5 py-0.5 rounded-md border border-teal-200 dark:border-teal-500/30">
                            <ArrowRight className="h-3 w-3" />
                            <span>
                              {targetClass || stu.className} - {targetSection || "A"}
                            </span>
                          </div>
                        </td>
                        <td className="py-2 px-3 text-right">
                          <StatusBadge variant={isSelected ? "teal" : "neutral"} size="sm">
                            {isSelected ? "Ready to Move" : "Unchanged"}
                          </StatusBadge>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-[#253456]">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Selected students keep their Admission No; missing target class or section is auto-created in Academics.
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedIds(new Set())}
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            >
              Clear Selection
            </Button>
            <Button
              variant="primary"
              size="md"
              disabled={saving || selectedCount === 0}
              onClick={() => void handleProcessTransfer()}
              leftIcon={
                saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )
              }
              className="bg-[#00897B] hover:bg-[#00796B] border-none text-white font-bold"
            >
              {saving ? "Updating..." : `Update Section for ${selectedCount} Students`}
            </Button>
          </div>
        </div>
      </div>

      <Modal
        isOpen={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        title="Section Transfer Completed"
        size="md"
      >
        <div className="space-y-4 py-2 text-xs">
          <div className="p-3 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 rounded-xl border border-emerald-200 dark:border-emerald-500/30 flex items-center gap-3">
            <CheckCircle2 className="h-7 w-7 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <h4 className="font-bold text-sm">Batch Section Update Successful</h4>
              <p className="text-xs">
                {transferredSummary.count} student(s) moved to {transferredSummary.targetClass} -{" "}
                {transferredSummary.targetSection}.
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setShowSuccessModal(false);
                window.print();
              }}
              leftIcon={<Printer className="h-4 w-4" />}
            >
              Print List
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setShowSuccessModal(false)}
            >
              Done
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
