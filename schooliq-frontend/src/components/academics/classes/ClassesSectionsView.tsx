"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  CalendarClock,
  Eye,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { AcademicsNav } from "@/components/academics/AcademicsNav";
import { useToast } from "@/components/ui/Toast";

interface SectionItem {
  id: string;
  classId: string;
  name: string;
  fullName: string;
  capacity: number;
  roomNumber: string;
  enrolledStudentsCount: number;
  classTeacherMembershipId: string | null;
  classTeacherName: string;
  classTeacherEmail: string | null;
}

interface ClassItem {
  id: string;
  name: string;
  numericGrade: number;
  stream?: string | null;
  branchName: string;
  academicSessionName: string;
  isCurrentSession: boolean;
  totalStudents: number;
  totalCapacity: number;
  sections: SectionItem[];
}

interface TeacherOption {
  membershipId: string;
  name: string;
  email: string;
  role: string;
  designation: string;
}

interface SectionStudent {
  id: string;
  admissionNo: string;
  rollNo: string;
  fullName: string;
  gender: string;
}

function levelForGrade(numericGrade: number): string {
  if (numericGrade <= 0) return "Pre-Primary";
  if (numericGrade <= 5) return "Primary";
  if (numericGrade <= 8) return "Middle";
  if (numericGrade <= 10) return "Secondary";
  return "Senior Secondary";
}

export const ClassesSectionsView: React.FC = () => {
  const { toast } = useToast();
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLevel, setSelectedLevel] = useState("all");

  // Section student roster modal
  const [activeSectionRoster, setActiveSectionRoster] = useState<SectionItem | null>(null);
  const [sectionStudents, setSectionStudents] = useState<SectionStudent[]>([]);
  const [loadingRoster, setLoadingRoster] = useState(false);

  // Create Class modal
  const [isClassModalOpen, setIsClassModalOpen] = useState(false);
  const [classForm, setClassForm] = useState({
    name: "",
    stream: "",
    sectionsText: "A, B",
  });

  // Create Section modal
  const [isSectionModalOpen, setIsSectionModalOpen] = useState(false);
  const [sectionForm, setSectionForm] = useState({
    classId: "",
    name: "A",
    classTeacherMembershipId: "",
    roomNumber: "",
    capacity: 40,
  });

  // Assign Class Teacher modal
  const [assignSectionTarget, setAssignSectionTarget] = useState<SectionItem | null>(null);
  const [assignTeacherId, setAssignTeacherId] = useState("");
  const [assignRoom, setAssignRoom] = useState("");
  const [assignCapacity, setAssignCapacity] = useState(40);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [clsRes, teachRes] = await Promise.all([
        fetch("/api/academics/classes", { cache: "no-store" }),
        fetch("/api/academics/teachers", { cache: "no-store" }),
      ]);
      const clsJson = await clsRes.json();
      const teachJson = await teachRes.json();

      if (clsJson?.success) {
        const list: ClassItem[] = clsJson.classes || [];
        setClasses(list);
        if (list[0]) {
          setSectionForm((prev) => ({ ...prev, classId: prev.classId || list[0].id }));
        }
      }
      if (teachJson?.success) {
        setTeachers(teachJson.teachers || []);
      }
    } catch {
      toast({ title: "Unable to load classes from database", variant: "danger" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(t);
  }, [loadData]);

  const handleOpenRoster = async (sec: SectionItem) => {
    setActiveSectionRoster(sec);
    setLoadingRoster(true);
    try {
      const res = await fetch(
        `/api/academics/sections/${encodeURIComponent(sec.id)}/students`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (json?.success) setSectionStudents(json.students || []);
    } catch {
      toast({ title: "Failed to load section students", variant: "danger" });
    } finally {
      setLoadingRoster(false);
    }
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classForm.name.trim()) return;
    const sections = classForm.sectionsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      const res = await fetch("/api/academics/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: classForm.name.trim(),
          stream: classForm.stream.trim() || undefined,
          sections: sections.length > 0 ? sections : ["A"],
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.message || "Failed to create class");
      toast({ title: `Class "${classForm.name.trim()}" created`, variant: "success" });
      setIsClassModalOpen(false);
      setClassForm({ name: "", stream: "", sectionsText: "A, B" });
      await loadData();
    } catch (err: unknown) {
      toast({ title: err instanceof Error ? err.message : "Error", variant: "danger" });
    }
  };

  const handleCreateSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sectionForm.classId || !sectionForm.name.trim()) return;
    try {
      const res = await fetch(
        `/api/academics/classes/${encodeURIComponent(sectionForm.classId)}/sections`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: sectionForm.name.trim(),
            capacity: Number(sectionForm.capacity) || 40,
            roomNumber: sectionForm.roomNumber.trim() || undefined,
            classTeacherMembershipId: sectionForm.classTeacherMembershipId || null,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.message || "Failed to create section");
      toast({ title: `Section "${sectionForm.name.trim()}" added`, variant: "success" });
      setIsSectionModalOpen(false);
      setSectionForm((prev) => ({ ...prev, name: "", roomNumber: "" }));
      await loadData();
    } catch (err: unknown) {
      toast({ title: err instanceof Error ? err.message : "Error", variant: "danger" });
    }
  };

  const handleSaveSectionUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignSectionTarget) return;
    try {
      const res = await fetch(
        `/api/academics/sections/${encodeURIComponent(assignSectionTarget.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            classTeacherMembershipId: assignTeacherId || null,
            roomNumber: assignRoom.trim() || null,
            capacity: Number(assignCapacity) || 40,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.message || "Update failed");
      toast({ title: "Section & Class Teacher updated", variant: "success" });
      setAssignSectionTarget(null);
      await loadData();
    } catch (err: unknown) {
      toast({ title: err instanceof Error ? err.message : "Error", variant: "danger" });
    }
  };

  const handleDeleteSection = async (sec: SectionItem) => {
    try {
      const res = await fetch(`/api/academics/sections/${encodeURIComponent(sec.id)}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.message || "Cannot delete section");
      toast({ title: `Deleted section ${sec.fullName}`, variant: "success" });
      await loadData();
    } catch (err: unknown) {
      toast({ title: err instanceof Error ? err.message : "Delete failed", variant: "danger" });
    }
  };

  const totalSectionsCount = classes.reduce((acc, c) => acc + c.sections.length, 0);

  const filteredClasses = classes.filter((cls) => {
    const q = searchQuery.trim().toLowerCase();
    const level = levelForGrade(cls.numericGrade);
    const matchesSearch =
      !q ||
      cls.name.toLowerCase().includes(q) ||
      cls.sections.some(
        (s) =>
          s.fullName.toLowerCase().includes(q) ||
          s.classTeacherName.toLowerCase().includes(q)
      );
    const matchesLevel = selectedLevel === "all" || level === selectedLevel;
    return matchesSearch && matchesLevel;
  });

  return (
    <div className="space-y-4">
      <PageHeader
        title="Classes & Sections"
        badge={
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-500/30 text-blue-700 dark:text-sky-300 text-xs font-bold">
            <Building2 className="h-3.5 w-3.5" /> {classes.length} Classes · {totalSectionsCount} Sections
          </span>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Refresh"
              onClick={loadData}
              leftIcon={<RefreshCw className="h-4 w-4" />}
            />
            <Button
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Create Class"
              onClick={() => setIsClassModalOpen(true)}
              leftIcon={<Building2 className="h-4 w-4" />}
            />
            <Button
              variant="primary"
              size="sm"
              iconOnly
              tooltip="Add Section"
              disabled={classes.length === 0}
              onClick={() => setIsSectionModalOpen(true)}
              leftIcon={<Plus className="h-4 w-4" />}
            />
          </div>
        }
      />

      <AcademicsNav />

      <div className="bg-white dark:bg-[#111B30] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#253456] shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <div className="relative flex-1 md:flex-initial">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search class, section, teacher..."
              className="h-9 pl-8 pr-3 text-xs rounded-xl border border-slate-200/90 dark:border-[#253456] bg-white dark:bg-[#0B1222] text-slate-900 dark:text-slate-100 w-full md:w-60 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <Select
            value={selectedLevel}
            onChange={(e) => setSelectedLevel(e.target.value)}
            className="w-48"
            options={[
              { value: "all", label: "All Academic Levels" },
              { value: "Pre-Primary", label: "Pre-Primary (Nursery, KG)" },
              { value: "Primary", label: "Primary (1 - 5)" },
              { value: "Middle", label: "Middle (6 - 8)" },
              { value: "Secondary", label: "Secondary (9 - 10)" },
              { value: "Senior Secondary", label: "Senior Secondary (11 - 12)" },
            ]}
          />
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
          Showing <strong className="text-slate-900 dark:text-slate-100">{filteredClasses.length}</strong> classes
        </div>
      </div>

      {loading ? (
        <Card className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          Loading classes and sections...
        </Card>
      ) : filteredClasses.length === 0 ? (
        <Card className="p-8 text-center space-y-3">
          <Building2 className="h-10 w-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <div className="text-sm font-bold text-slate-700 dark:text-slate-200">No classes configured yet</div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Create your school&apos;s Classes &amp; Sections first (e.g., Nursery, Class 1 to Class 12) so they appear immediately in Admissions, Registration, and Attendance.
          </p>
          <Button variant="primary" size="sm" onClick={() => setIsClassModalOpen(true)} leftIcon={<Plus className="w-4 h-4" />}>
            Create First Class
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
          {filteredClasses.map((cls) => {
            const pct =
              cls.totalCapacity > 0
                ? Math.min(100, Math.round((cls.totalStudents / cls.totalCapacity) * 100))
                : 0;
            const shortCode = cls.name.replace(/^Class\s+/i, "").slice(0, 3).toUpperCase();
            return (
              <Card
                key={cls.id}
                className="p-3 flex flex-col justify-between gap-2.5 border-slate-200 dark:border-[#253456] hover:border-blue-400/70 dark:hover:border-sky-500/60 transition-colors"
              >
                {/* Compact Header */}
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-500/15 border border-blue-200/70 dark:border-blue-500/30 text-blue-700 dark:text-sky-300 font-bold flex items-center justify-center text-[10px] font-mono shrink-0">
                        {shortCode}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate" title={cls.name}>
                            {cls.name}
                          </h3>
                          {cls.stream && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 shrink-0">
                              {cls.stream}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          {levelForGrade(cls.numericGrade)} · {cls.sections.length} Sec
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      title={`Add section to ${cls.name}`}
                      onClick={() => {
                        setSectionForm((prev) => ({ ...prev, classId: cls.id }));
                        setIsSectionModalOpen(true);
                      }}
                      className="h-6 w-6 rounded-md border border-slate-200 dark:border-[#253456] bg-slate-50 dark:bg-[#0B1222] text-slate-500 dark:text-slate-300 hover:text-blue-600 dark:hover:text-sky-400 hover:border-blue-400 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>

                  {/* Enrollment Strip */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-slate-500 dark:text-slate-400">
                        Enrolled:{" "}
                        <strong className="text-slate-800 dark:text-slate-100">
                          {cls.totalStudents}
                        </strong>
                        /{cls.totalCapacity}
                      </span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                        {pct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Compact Sections List */}
                  <div className="space-y-1.5 pt-0.5">
                    {cls.sections.map((sec) => {
                      const isAssigned = sec.classTeacherName !== "Unassigned";
                      return (
                        <div
                          key={sec.id}
                          className="rounded-lg border border-slate-100 dark:border-[#253456] bg-slate-50/70 dark:bg-[#0B1222]/80 p-2 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate">
                              Sec {sec.name}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                {sec.enrolledStudentsCount}/{sec.capacity}
                              </span>
                              {sec.enrolledStudentsCount === 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSection(sec)}
                                  title="Delete empty section"
                                  className="text-rose-400 hover:text-rose-600 p-0.5 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-1 text-[10px]">
                            <span
                              className={`truncate ${
                                isAssigned
                                  ? "font-semibold text-slate-700 dark:text-slate-200"
                                  : "text-amber-700 dark:text-amber-400"
                              }`}
                              title={sec.classTeacherName}
                            >
                              {sec.classTeacherName}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setAssignSectionTarget(sec);
                                setAssignTeacherId(sec.classTeacherMembershipId || "");
                                setAssignRoom(sec.roomNumber || "");
                                setAssignCapacity(sec.capacity);
                              }}
                              className="font-bold text-blue-600 dark:text-sky-400 hover:underline shrink-0 cursor-pointer"
                            >
                              {isAssigned ? "Edit" : "Assign"}
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-200/70 dark:border-[#253456]">
                            <button
                              type="button"
                              onClick={() => handleOpenRoster(sec)}
                              className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-sky-400 cursor-pointer"
                            >
                              <Eye className="h-3 w-3" />
                              Students ({sec.enrolledStudentsCount})
                            </button>
                            <Link
                              href="/attendance/periods"
                              title="Class Timetable"
                              className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                            >
                              <CalendarClock className="h-3 w-3" />
                              Timetable
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Student Roster Modal */}
      {activeSectionRoster && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-[#111B30] border border-slate-200 dark:border-[#253456] rounded-2xl max-w-2xl w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#253456] pb-3">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base">
                  {activeSectionRoster.fullName} — Enrolled Students
                </h3>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Class Teacher: <strong className="text-slate-800 dark:text-slate-200">{activeSectionRoster.classTeacherName}</strong>
                </span>
              </div>
              <button onClick={() => setActiveSectionRoster(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                ✕
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto rounded-xl border border-slate-200 dark:border-[#253456]">
              {loadingRoster ? (
                <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">Loading students...</div>
              ) : sectionStudents.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  No active students enrolled in this section yet.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-[#182542] border-b border-slate-200 dark:border-[#253456] text-slate-500 dark:text-slate-300 font-semibold uppercase text-[10px]">
                      <th className="py-2.5 px-3">Roll</th>
                      <th className="py-2.5 px-3">Student Name</th>
                      <th className="py-2.5 px-3">Admission No</th>
                      <th className="py-2.5 px-3">Gender</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Profile</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#253456]">
                    {sectionStudents.map((stu, idx) => (
                      <tr key={stu.id} className="hover:bg-slate-50/60 dark:hover:bg-[#182542]/50">
                        <td className="py-2 px-3 font-mono font-bold text-slate-600 dark:text-slate-300">
                          {stu.rollNo || String(idx + 1).padStart(2, "0")}
                        </td>
                        <td className="py-2 px-3 font-bold text-slate-900 dark:text-slate-100">{stu.fullName}</td>
                        <td className="py-2 px-3 font-mono text-slate-500 dark:text-slate-400">{stu.admissionNo}</td>
                        <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{stu.gender}</td>
                        <td className="py-2 px-3">
                          <StatusBadge status="success" label="Active" />
                        </td>
                        <td className="py-2 px-3 text-right">
                          <Link
                            href={`/academics/students/${stu.id}`}
                            className="text-blue-600 dark:text-sky-400 hover:underline font-semibold"
                          >
                            View SIS
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="pt-2 flex justify-end border-t border-slate-100 dark:border-[#253456]">
              <Button variant="primary" size="sm" onClick={() => setActiveSectionRoster(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Create Class Modal */}
      {isClassModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleCreateClass} className="bg-white dark:bg-[#111B30] border border-slate-200 dark:border-[#253456] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#253456] pb-3">
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base">Create New Class</h3>
              <button type="button" onClick={() => setIsClassModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                ✕
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Class Name *</label>
                <input
                  type="text"
                  required
                  value={classForm.name}
                  onChange={(e) => setClassForm({ ...classForm, name: e.target.value })}
                  placeholder="e.g. Nursery, Class 5, Class 10"
                  className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Initial Sections (comma separated)</label>
                <input
                  type="text"
                  value={classForm.sectionsText}
                  onChange={(e) => setClassForm({ ...classForm, sectionsText: e.target.value })}
                  placeholder="e.g. A, B, Mars"
                  className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Stream (Optional, for XI-XII)</label>
                <input
                  type="text"
                  value={classForm.stream}
                  onChange={(e) => setClassForm({ ...classForm, stream: e.target.value })}
                  placeholder="e.g. Science, Commerce"
                  className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsClassModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Create Class
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Create Section Modal */}
      {isSectionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleCreateSection} className="bg-white dark:bg-[#111B30] border border-slate-200 dark:border-[#253456] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#253456] pb-3">
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base">Add Section to Class</h3>
              <button type="button" onClick={() => setIsSectionModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Select Class *</label>
                <select
                  value={sectionForm.classId}
                  onChange={(e) => setSectionForm({ ...sectionForm, classId: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] text-slate-900 dark:text-slate-100"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.academicSessionName})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Section Name *</label>
                  <input
                    type="text"
                    required
                    value={sectionForm.name}
                    onChange={(e) => setSectionForm({ ...sectionForm, name: e.target.value })}
                    placeholder="e.g. A, Mars, Lotus"
                    className="w-full p-2 rounded-lg border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] text-slate-900 dark:text-slate-100 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Max Capacity</label>
                  <input
                    type="number"
                    min={1}
                    value={sectionForm.capacity}
                    onChange={(e) => setSectionForm({ ...sectionForm, capacity: Number(e.target.value) })}
                    className="w-full p-2 rounded-lg border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Class Teacher (Optional)</label>
                <select
                  value={sectionForm.classTeacherMembershipId}
                  onChange={(e) => setSectionForm({ ...sectionForm, classTeacherMembershipId: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] text-slate-900 dark:text-slate-100"
                >
                  <option value="">Unassigned</option>
                  {teachers.map((t) => (
                    <option key={t.membershipId} value={t.membershipId}>
                      {t.name} ({t.role})
                    </option>
                  ))}
                </select>
                {teachers.length === 0 && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-400 mt-1">
                    No teachers found yet. Add teachers in{" "}
                    <Link href="/settings/user-management" className="underline font-bold">
                      User Management
                    </Link>
                    .
                  </p>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Room Number</label>
                <input
                  type="text"
                  value={sectionForm.roomNumber}
                  onChange={(e) => setSectionForm({ ...sectionForm, roomNumber: e.target.value })}
                  placeholder="e.g. Block A Room 102"
                  className="w-full p-2 rounded-lg border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsSectionModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Create Section
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Assign Class Teacher Modal */}
      {assignSectionTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleSaveSectionUpdate} className="bg-white dark:bg-[#111B30] border border-slate-200 dark:border-[#253456] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#253456] pb-3">
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                Update {assignSectionTarget.fullName}
              </h3>
              <button type="button" onClick={() => setAssignSectionTarget(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Assign Class Teacher</label>
                <select
                  value={assignTeacherId}
                  onChange={(e) => setAssignTeacherId(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] text-slate-900 dark:text-slate-100"
                >
                  <option value="">Unassigned</option>
                  {teachers.map((t) => (
                    <option key={t.membershipId} value={t.membershipId}>
                      {t.name} ({t.email})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Room Number</label>
                  <input
                    type="text"
                    value={assignRoom}
                    onChange={(e) => setAssignRoom(e.target.value)}
                    className="w-full p-2 rounded-lg border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Capacity</label>
                  <input
                    type="number"
                    min={1}
                    value={assignCapacity}
                    onChange={(e) => setAssignCapacity(Number(e.target.value))}
                    className="w-full p-2 rounded-lg border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setAssignSectionTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Save Assignment
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
