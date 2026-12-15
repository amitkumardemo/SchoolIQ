"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  DoorOpen,
  Eye,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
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
    <div className="space-y-6">
      <PageHeader
        title="Classes & Sections"
        subtitle="Create grades, configure sections and capacities, and assign Class Teachers from active school staff."
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold">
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

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="relative">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by class, section, or teacher..."
              className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 w-64"
            />
          </div>

          <select
            value={selectedLevel}
            onChange={(e) => setSelectedLevel(e.target.value)}
            className="py-1.5 px-3 text-xs rounded-lg border border-slate-200 bg-white"
          >
            <option value="all">All Academic Levels</option>
            <option value="Pre-Primary">Pre-Primary (Nursery, KG)</option>
            <option value="Primary">Primary (1 - 5)</option>
            <option value="Middle">Middle (6 - 8)</option>
            <option value="Secondary">Secondary (9 - 10)</option>
            <option value="Senior Secondary">Senior Secondary (11 - 12)</option>
          </select>
        </div>

        <div className="text-xs text-slate-500 font-medium">
          Showing <strong>{filteredClasses.length}</strong> classes
        </div>
      </div>

      {loading ? (
        <Card className="p-8 text-center text-xs text-slate-500">
          Loading classes and sections...
        </Card>
      ) : filteredClasses.length === 0 ? (
        <Card className="p-8 text-center space-y-3">
          <Building2 className="h-10 w-10 text-slate-300 mx-auto" />
          <div className="text-sm font-bold text-slate-700">No classes configured yet</div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Create your school&apos;s Classes &amp; Sections first (e.g., Nursery, Class 1 to Class 12) so they appear immediately in Admissions, Registration, and Attendance.
          </p>
          <Button variant="primary" size="sm" onClick={() => setIsClassModalOpen(true)} leftIcon={<Plus className="w-4 h-4" />}>
            Create First Class
          </Button>
        </Card>
      ) : (
        <div className="space-y-6">
          {filteredClasses.map((cls) => {
            const pct =
              cls.totalCapacity > 0
                ? Math.min(100, Math.round((cls.totalStudents / cls.totalCapacity) * 100))
                : 0;
            return (
              <Card key={cls.id} className="shadow-2xs border-slate-200 overflow-hidden">
                <CardHeader className="bg-slate-50/70 border-b pb-3">
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 font-bold flex items-center justify-center text-xs font-mono">
                        {cls.name.slice(0, 3).toUpperCase()}
                      </div>
                      <div>
                        <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                          {cls.name}
                          {cls.stream && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                              {cls.stream}
                            </span>
                          )}
                        </CardTitle>
                        <span className="text-xs text-slate-400">
                          {levelForGrade(cls.numericGrade)} · {cls.academicSessionName} · {cls.sections.length} Section(s)
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 text-xs">
                      <div>
                        <span className="text-slate-400">Enrolled: </span>
                        <strong className="text-slate-900">{cls.totalStudents}</strong> / {cls.totalCapacity}
                      </div>
                      <div className="w-24 bg-slate-200 rounded-full h-2 overflow-hidden">
                        <div className="bg-emerald-500 h-2 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-emerald-600 font-bold">{pct}%</span>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="p-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {cls.sections.map((sec) => (
                      <div
                        key={sec.id}
                        className="p-3.5 rounded-xl border border-slate-200 bg-white hover:border-blue-200 transition-all flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-900 text-xs">{sec.fullName}</span>
                            <div className="flex items-center gap-1">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                                Sec {sec.name}
                              </span>
                              {sec.enrolledStudentsCount === 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSection(sec)}
                                  title="Delete empty section"
                                  className="text-rose-400 hover:text-rose-600 p-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="mt-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs shrink-0">
                                {sec.classTeacherName.charAt(0)}
                              </div>
                              <div className="min-w-0">
                                <div className="text-[10px] text-slate-400 font-medium">Class Teacher</div>
                                <div className="font-bold text-slate-900 text-xs truncate">
                                  {sec.classTeacherName}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setAssignSectionTarget(sec);
                                setAssignTeacherId(sec.classTeacherMembershipId || "");
                                setAssignRoom(sec.roomNumber || "");
                                setAssignCapacity(sec.capacity);
                              }}
                              className="text-[10px] font-bold text-blue-600 hover:underline shrink-0 cursor-pointer"
                            >
                              Assign
                            </button>
                          </div>

                          <div className="mt-2.5 flex items-center justify-between text-xs text-slate-600">
                            <span className="flex items-center gap-1 text-[11px] text-slate-500">
                              <DoorOpen className="h-3.5 w-3.5 text-slate-400" />
                              {sec.roomNumber || "Room not set"}
                            </span>
                            <span className="font-semibold text-[11px] text-slate-700">
                              Enrolled: {sec.enrolledStudentsCount} / {sec.capacity}
                            </span>
                          </div>
                        </div>

                        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-[11px]"
                            onClick={() => handleOpenRoster(sec)}
                            leftIcon={<Eye className="h-3 w-3" />}
                          >
                            Students ({sec.enrolledStudentsCount})
                          </Button>

                          <Button
                            href="/attendance/periods"
                            variant="secondary"
                            size="sm"
                            className="h-7 text-[11px]"
                          >
                            Timetable
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Student Roster Modal */}
      {activeSectionRoster && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-base">
                  {activeSectionRoster.fullName} — Enrolled Students
                </h3>
                <span className="text-xs text-slate-400">
                  Class Teacher: <strong>{activeSectionRoster.classTeacherName}</strong>
                </span>
              </div>
              <button onClick={() => setActiveSectionRoster(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                ✕
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto">
              {loadingRoster ? (
                <div className="p-6 text-center text-xs text-slate-500">Loading students...</div>
              ) : sectionStudents.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  No active students enrolled in this section yet.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b text-slate-500 font-semibold uppercase text-[10px]">
                      <th className="py-2.5 px-3">Roll</th>
                      <th className="py-2.5 px-3">Student Name</th>
                      <th className="py-2.5 px-3">Admission No</th>
                      <th className="py-2.5 px-3">Gender</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Profile</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sectionStudents.map((stu, idx) => (
                      <tr key={stu.id} className="hover:bg-slate-50/60">
                        <td className="py-2 px-3 font-mono font-bold text-slate-600">
                          {stu.rollNo || String(idx + 1).padStart(2, "0")}
                        </td>
                        <td className="py-2 px-3 font-bold text-slate-900">{stu.fullName}</td>
                        <td className="py-2 px-3 font-mono text-slate-500">{stu.admissionNo}</td>
                        <td className="py-2 px-3 text-slate-600">{stu.gender}</td>
                        <td className="py-2 px-3">
                          <StatusBadge status="success" label="Active" />
                        </td>
                        <td className="py-2 px-3 text-right">
                          <Link
                            href={`/academics/students/${stu.id}`}
                            className="text-blue-600 hover:underline font-semibold"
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

            <div className="pt-2 flex justify-end border-t">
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
          <form onSubmit={handleCreateClass} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-slate-900 text-base">Create New Class</h3>
              <button type="button" onClick={() => setIsClassModalOpen(false)} className="text-slate-400 cursor-pointer">
                ✕
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Class Name *</label>
                <input
                  type="text"
                  required
                  value={classForm.name}
                  onChange={(e) => setClassForm({ ...classForm, name: e.target.value })}
                  placeholder="e.g. Nursery, Class 5, Class 10"
                  className="w-full p-2.5 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Initial Sections (comma separated)</label>
                <input
                  type="text"
                  value={classForm.sectionsText}
                  onChange={(e) => setClassForm({ ...classForm, sectionsText: e.target.value })}
                  placeholder="e.g. A, B, Mars"
                  className="w-full p-2.5 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Stream (Optional, for XI-XII)</label>
                <input
                  type="text"
                  value={classForm.stream}
                  onChange={(e) => setClassForm({ ...classForm, stream: e.target.value })}
                  placeholder="e.g. Science, Commerce"
                  className="w-full p-2.5 rounded-lg border border-slate-200"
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
          <form onSubmit={handleCreateSection} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-slate-900 text-base">Add Section to Class</h3>
              <button type="button" onClick={() => setIsSectionModalOpen(false)} className="text-slate-400 cursor-pointer">
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Select Class *</label>
                <select
                  value={sectionForm.classId}
                  onChange={(e) => setSectionForm({ ...sectionForm, classId: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-slate-200 bg-white"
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
                  <label className="block font-semibold text-slate-700 mb-1">Section Name *</label>
                  <input
                    type="text"
                    required
                    value={sectionForm.name}
                    onChange={(e) => setSectionForm({ ...sectionForm, name: e.target.value })}
                    placeholder="e.g. A, Mars, Lotus"
                    className="w-full p-2 rounded-lg border border-slate-200 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Max Capacity</label>
                  <input
                    type="number"
                    min={1}
                    value={sectionForm.capacity}
                    onChange={(e) => setSectionForm({ ...sectionForm, capacity: Number(e.target.value) })}
                    className="w-full p-2 rounded-lg border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Class Teacher (Optional)</label>
                <select
                  value={sectionForm.classTeacherMembershipId}
                  onChange={(e) => setSectionForm({ ...sectionForm, classTeacherMembershipId: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="">Unassigned</option>
                  {teachers.map((t) => (
                    <option key={t.membershipId} value={t.membershipId}>
                      {t.name} ({t.role})
                    </option>
                  ))}
                </select>
                {teachers.length === 0 && (
                  <p className="text-[11px] text-amber-700 mt-1">
                    No teachers found yet. Add teachers in{" "}
                    <Link href="/settings/user-management" className="underline font-bold">
                      User Management
                    </Link>
                    .
                  </p>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Room Number</label>
                <input
                  type="text"
                  value={sectionForm.roomNumber}
                  onChange={(e) => setSectionForm({ ...sectionForm, roomNumber: e.target.value })}
                  placeholder="e.g. Block A Room 102"
                  className="w-full p-2 rounded-lg border border-slate-200"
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
          <form onSubmit={handleSaveSectionUpdate} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-blue-600" />
                Update {assignSectionTarget.fullName}
              </h3>
              <button type="button" onClick={() => setAssignSectionTarget(null)} className="text-slate-400 cursor-pointer">
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Assign Class Teacher</label>
                <select
                  value={assignTeacherId}
                  onChange={(e) => setAssignTeacherId(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-200 bg-white"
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
                  <label className="block font-semibold text-slate-700 mb-1">Room Number</label>
                  <input
                    type="text"
                    value={assignRoom}
                    onChange={(e) => setAssignRoom(e.target.value)}
                    className="w-full p-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Capacity</label>
                  <input
                    type="number"
                    min={1}
                    value={assignCapacity}
                    onChange={(e) => setAssignCapacity(Number(e.target.value))}
                    className="w-full p-2 rounded-lg border border-slate-200"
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
