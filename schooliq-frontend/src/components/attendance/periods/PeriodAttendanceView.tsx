"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Layers,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Unlock,
  UserPlus,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { AttendanceNav } from "@/components/attendance/AttendanceNav";

type TabKey = "mark" | "timetable" | "register" | "subject-report";
type AttStatus = "PRESENT" | "ABSENT" | "LATE" | "HALF_DAY" | "ON_LEAVE";

interface SectionItem {
  id: string;
  name: string;
}

interface ClassItem {
  id: string;
  name: string;
  sections: SectionItem[];
}

interface SubjectItem {
  id: string;
  name: string;
  code: string;
}

interface TeacherItem {
  membershipId: string;
  name: string;
  email: string;
  role: string;
}

interface TimetableItem {
  id: string;
  name: string;
  validFrom: string;
  validUntil: string;
  isActive: boolean;
  _count?: { periods: number; teacherAllocs: number };
}

interface PeriodDef {
  id: string;
  dayOfWeek: number;
  periodNumber: number;
  startTime: string;
  endTime: string;
  roomNumber?: string | null;
  isLab: boolean;
  subject: SubjectItem;
}

interface PeriodRosterStudent {
  studentId: string;
  admissionNo: string;
  rollNo: string;
  fullName: string;
  status: AttStatus | null;
  remarks: string;
}

interface PeriodSession {
  id: string;
  status: string;
  submittedBy?: string | null;
  finalizedBy?: string | null;
  reopenReason?: string | null;
}

interface AllocationItem {
  id: string;
  timetableId: string;
  teacherName: string;
  teacherEmail: string;
  className: string;
  sectionName: string;
  subjectName: string;
  subjectCode: string;
  isPrimary: boolean;
}

interface RegisterRow {
  studentId: string;
  admissionNo: string;
  rollNo: string;
  fullName: string;
  periods: Array<{ periodNumber: number; subjectId: string; status: string | null }>;
}

interface SubjectSummaryItem {
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  className: string;
  sectionName: string;
  sessionsConducted: number;
  totalMarks: number;
  present: number;
  absent: number;
  late: number;
  attendanceRate: number;
}

const DAY_NAMES: Record<number, string> = {
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
  7: "Sunday",
};

function statusBadgeClass(status?: string | null) {
  switch (status) {
    case "FINALIZED":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "SUBMITTED":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "REOPENED":
      return "bg-amber-50 text-amber-700 border-amber-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}

export const PeriodAttendanceView: React.FC = () => {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<TabKey>("mark");

  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [teachers, setTeachers] = useState<TeacherItem[]>([]);
  const [timetables, setTimetables] = useState<TimetableItem[]>([]);
  const [selectedTimetableId, setSelectedTimetableId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Mark tab state
  const [dayPeriods, setDayPeriods] = useState<PeriodDef[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState("");
  const [roster, setRoster] = useState<PeriodRosterStudent[]>([]);
  const [session, setSession] = useState<PeriodSession | null>(null);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [saving, setSaving] = useState(false);

  // Timetable & allocation state
  const [sectionPeriods, setSectionPeriods] = useState<PeriodDef[]>([]);
  const [allocations, setAllocations] = useState<AllocationItem[]>([]);
  const [newTtName, setNewTtName] = useState("Main Timetable 2026-2027");
  const [newTtFrom, setNewTtFrom] = useState("2026-04-01");
  const [newTtUntil, setNewTtUntil] = useState("2027-03-31");
  const [periodForm, setPeriodForm] = useState({
    dayOfWeek: 1,
    periodNumber: 1,
    subjectId: "",
    startTime: "08:30",
    endTime: "09:15",
    roomNumber: "",
    isLab: false,
  });
  const [allocForm, setAllocForm] = useState({
    membershipId: "",
    subjectId: "",
  });

  // Register & subject report state
  const [registerPeriods, setRegisterPeriods] = useState<
    Array<{ id: string; periodNumber: number; subject: SubjectItem; sessionStatus: string }>
  >([]);
  const [registerRows, setRegisterRows] = useState<RegisterRow[]>([]);
  const [subjectReport, setSubjectReport] = useState<SubjectSummaryItem[]>([]);

  const loadMeta = useCallback(async () => {
    try {
      const [metaRes, ttRes] = await Promise.all([
        fetch("/api/attendance/timetable/meta", { cache: "no-store" }),
        fetch("/api/attendance/timetable", { cache: "no-store" }),
      ]);
      const metaJson = await metaRes.json();
      const ttJson = await ttRes.json();

      if (metaJson?.success) {
        const clsList: ClassItem[] = metaJson.classes || [];
        setClasses(clsList);
        setSubjects(metaJson.subjects || []);
        setTeachers(metaJson.teachers || []);

        const firstSec = clsList.find((c) => c.sections.length > 0)?.sections[0];
        if (firstSec && !selectedSectionId) setSelectedSectionId(firstSec.id);
        if (metaJson.subjects?.[0]) {
          setPeriodForm((p) => ({ ...p, subjectId: p.subjectId || metaJson.subjects[0].id }));
          setAllocForm((a) => ({ ...a, subjectId: a.subjectId || metaJson.subjects[0].id }));
        }
        if (metaJson.teachers?.[0]) {
          setAllocForm((a) => ({
            ...a,
            membershipId: a.membershipId || metaJson.teachers[0].membershipId,
          }));
        }
      }

      if (ttJson?.success) {
        const list: TimetableItem[] = ttJson.timetables || [];
        setTimetables(list);
        if (list[0] && !selectedTimetableId) {
          setSelectedTimetableId(list[0].id);
        }
      }
    } catch {
      toast({ title: "Failed to load timetable metadata", variant: "danger" });
    }
  }, [selectedSectionId, selectedTimetableId, toast]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadMeta();
    }, 0);
    return () => clearTimeout(t);
  }, [loadMeta]);

  const loadPeriodRoster = useCallback(async () => {
    if (!selectedSectionId) return;
    setLoadingRoster(true);
    try {
      const qs = new URLSearchParams({
        sectionId: selectedSectionId,
        date,
        ...(selectedPeriodId ? { timetablePeriodId: selectedPeriodId } : {}),
      });
      const res = await fetch(`/api/attendance/periods/roster?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (json?.success) {
        setDayPeriods(json.dayPeriods || []);
        if (json.selectedPeriod?.id) {
          setSelectedPeriodId(json.selectedPeriod.id);
        } else if ((json.dayPeriods || []).length === 0) {
          setSelectedPeriodId("");
        }
        setSession(json.session || null);
        setRoster(
          (json.roster || []).map((r: PeriodRosterStudent) => ({
            ...r,
            status: r.status || "PRESENT",
          }))
        );
      }
    } catch {
      toast({ title: "Failed to load period roster", variant: "danger" });
    } finally {
      setLoadingRoster(false);
    }
  }, [selectedSectionId, date, selectedPeriodId, toast]);

  const loadTimetableDetails = useCallback(async () => {
    if (!selectedSectionId) return;
    try {
      const qs = new URLSearchParams({
        sectionId: selectedSectionId,
        ...(selectedTimetableId ? { timetableId: selectedTimetableId } : {}),
      });
      const [secRes, allocRes] = await Promise.all([
        fetch(`/api/attendance/timetable/section?${qs.toString()}`, { cache: "no-store" }),
        fetch(
          `/api/attendance/timetable/allocations?sectionId=${encodeURIComponent(selectedSectionId)}`,
          { cache: "no-store" }
        ),
      ]);
      const secJson = await secRes.json();
      const allocJson = await allocRes.json();
      if (secJson?.success) setSectionPeriods(secJson.periods || []);
      if (allocJson?.success) setAllocations(allocJson.allocations || []);
    } catch {
      toast({ title: "Failed to load section timetable", variant: "danger" });
    }
  }, [selectedSectionId, selectedTimetableId, toast]);

  const loadPeriodRegister = useCallback(async () => {
    if (!selectedSectionId) return;
    try {
      const res = await fetch(
        `/api/attendance/periods/register?sectionId=${encodeURIComponent(selectedSectionId)}&date=${encodeURIComponent(date)}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (json?.success) {
        setRegisterPeriods(json.periods || []);
        setRegisterRows(json.rows || []);
      }
    } catch {
      toast({ title: "Failed to load period register", variant: "danger" });
    }
  }, [selectedSectionId, date, toast]);

  const loadSubjectReport = useCallback(async () => {
    try {
      const qs = selectedSectionId
        ? `?sectionId=${encodeURIComponent(selectedSectionId)}`
        : "";
      const res = await fetch(`/api/attendance/periods/subject-report${qs}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (json?.success) setSubjectReport(json.summary || []);
    } catch {
      toast({ title: "Failed to load subject report", variant: "danger" });
    }
  }, [selectedSectionId, toast]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (activeTab === "mark") void loadPeriodRoster();
      else if (activeTab === "timetable") void loadTimetableDetails();
      else if (activeTab === "register") void loadPeriodRegister();
      else if (activeTab === "subject-report") void loadSubjectReport();
    }, 0);
    return () => clearTimeout(t);
  }, [activeTab, loadPeriodRoster, loadTimetableDetails, loadPeriodRegister, loadSubjectReport]);

  const handleSavePeriodAttendance = async (submitSession: boolean) => {
    if (!selectedPeriodId) {
      toast({ title: "Select or create a timetable period first", variant: "danger" });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/attendance/periods/mark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sectionId: selectedSectionId,
          timetablePeriodId: selectedPeriodId,
          date,
          submitSession,
          aggregateToDaily: true,
          records: roster.map((r) => ({
            studentId: r.studentId,
            status: r.status || "PRESENT",
            remarks: r.remarks || undefined,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Failed to save period attendance");
      }
      toast({
        title: submitSession
          ? "Period attendance submitted & aggregated to daily"
          : `Saved period marks for ${json.savedCount} students`,
        variant: "success",
      });
      await loadPeriodRoster();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : "Save failed",
        variant: "danger",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTransitionPeriodSession = async (action: "FINALIZE" | "REOPEN") => {
    if (!session?.id) return;
    let reason: string | undefined;
    if (action === "REOPEN") {
      const entered = window.prompt("Enter reason for reopening this finalized period session:");
      if (!entered?.trim()) return;
      reason = entered.trim();
    }
    try {
      const res = await fetch(
        `/api/attendance/finalization/period/${encodeURIComponent(session.id)}/${action.toLowerCase()}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason }),
        }
      );
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || `Failed to ${action.toLowerCase()} session`);
      }
      toast({ title: `Period session ${action.toLowerCase()}d`, variant: "success" });
      await loadPeriodRoster();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : "State transition failed",
        variant: "danger",
      });
    }
  };

  const handleCreateTimetable = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/attendance/timetable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newTtName,
          validFrom: newTtFrom,
          validUntil: newTtUntil,
          isActive: true,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.message || "Create failed");
      toast({ title: "Timetable created", variant: "success" });
      setSelectedTimetableId(json.timetable.id);
      await loadMeta();
    } catch (err: unknown) {
      toast({ title: err instanceof Error ? err.message : "Error", variant: "danger" });
    }
  };

  const handleAddPeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTimetableId || !selectedSectionId || !periodForm.subjectId) {
      toast({ title: "Select timetable, section, and subject", variant: "danger" });
      return;
    }
    try {
      const res = await fetch("/api/attendance/timetable/periods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timetableId: selectedTimetableId,
          sectionId: selectedSectionId,
          ...periodForm,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.message || "Failed to add period");
      toast({ title: "Period saved to timetable", variant: "success" });
      await loadTimetableDetails();
    } catch (err: unknown) {
      toast({ title: err instanceof Error ? err.message : "Error", variant: "danger" });
    }
  };

  const handleAssignTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTimetableId || !selectedSectionId || !allocForm.membershipId || !allocForm.subjectId) {
      toast({ title: "Select timetable, teacher, section, and subject", variant: "danger" });
      return;
    }
    try {
      const res = await fetch("/api/attendance/timetable/allocations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timetableId: selectedTimetableId,
          sectionId: selectedSectionId,
          membershipId: allocForm.membershipId,
          subjectId: allocForm.subjectId,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.message || "Failed to assign teacher");
      toast({ title: "Teacher assigned", variant: "success" });
      await loadTimetableDetails();
    } catch (err: unknown) {
      toast({ title: err instanceof Error ? err.message : "Error", variant: "danger" });
    }
  };

  const handleDeletePeriod = async (id: string) => {
    await fetch(`/api/attendance/timetable/periods/${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadTimetableDetails();
  };

  const handleDeleteAllocation = async (id: string) => {
    await fetch(`/api/attendance/timetable/allocations/${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadTimetableDetails();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Period Attendance"
        subtitle="Manage class timetables, teacher allocations, subject-wise roll call, and daily period aggregation."
        breadcrumbs={[
          { label: "Attendance", href: "/attendance" },
          { label: "Period & Timetable" },
        ]}
      />

      <AttendanceNav />

      {/* Shared Section + Date Bar & Tab Switcher */}
      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <Calendar className="w-4 h-4 text-slate-500" />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-transparent text-xs font-semibold text-slate-800 focus:outline-none"
            />
          </div>

          <select
            value={selectedSectionId}
            onChange={(e) => {
              setSelectedSectionId(e.target.value);
              setSelectedPeriodId("");
            }}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800"
          >
            {classes.map((c) =>
              c.sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {c.name} — {s.name}
                </option>
              ))
            )}
          </select>

          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
            {(
              [
                { id: "mark", label: "Period Roll Call" },
                { id: "timetable", label: "Timetable" },
                { id: "register", label: "Period Matrix" },
                { id: "subject-report", label: "Subject Report" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`flex-1 py-1.5 px-2 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                  activeTab === t.id
                    ? "bg-white text-blue-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* TAB 1: PERIOD ROLL CALL */}
      {activeTab === "mark" && (
        <div className="space-y-4">
          <Card className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {dayPeriods.length === 0 ? (
                  <span className="text-xs text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg">
                    No timetable periods configured for this day. Switch to the Timetable tab to add periods.
                  </span>
                ) : (
                  dayPeriods.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPeriodId(p.id)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                        selectedPeriodId === p.id
                          ? "bg-blue-600 text-white border-blue-600"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      P{p.periodNumber}: {p.subject.name} ({p.startTime}-{p.endTime})
                    </button>
                  ))
                )}
              </div>

              {session && (
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${statusBadgeClass(session.status)}`}
                  >
                    Session: {session.status}
                  </span>
                  {session.status !== "FINALIZED" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleTransitionPeriodSession("FINALIZE")}
                      leftIcon={<Lock className="w-3.5 h-3.5" />}
                    >
                      Finalize
                    </Button>
                  )}
                  {session.status === "FINALIZED" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleTransitionPeriodSession("REOPEN")}
                      leftIcon={<Unlock className="w-3.5 h-3.5" />}
                    >
                      Reopen
                    </Button>
                  )}
                </div>
              )}
            </div>

            {dayPeriods.length > 0 && (
              <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-slate-500">
                  {roster.length} active students in section
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={saving || session?.status === "FINALIZED"}
                    onClick={() => handleSavePeriodAttendance(false)}
                    leftIcon={saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  >
                    Save Draft
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={saving || session?.status === "FINALIZED"}
                    onClick={() => handleSavePeriodAttendance(true)}
                    leftIcon={<Send className="w-3.5 h-3.5" />}
                  >
                    Submit &amp; Sync Daily
                  </Button>
                </div>
              </div>
            )}
          </Card>

          {loadingRoster ? (
            <Card className="p-8 text-center text-xs text-slate-500">
              Loading period roster...
            </Card>
          ) : (
            <div className="space-y-2">
              {roster.map((s) => (
                <Card key={s.studentId} className="p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900">{s.fullName}</div>
                    <div className="text-[11px] text-slate-500">
                      Roll: {s.rollNo || "-"} · {s.admissionNo}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        { key: "PRESENT", label: "P", cls: "bg-emerald-600 text-white border-emerald-600" },
                        { key: "ABSENT", label: "A", cls: "bg-rose-600 text-white border-rose-600" },
                        { key: "LATE", label: "L", cls: "bg-amber-500 text-white border-amber-500" },
                        { key: "HALF_DAY", label: "HD", cls: "bg-indigo-600 text-white border-indigo-600" },
                      ] as const
                    ).map((btn) => (
                      <button
                        key={btn.key}
                        type="button"
                        disabled={session?.status === "FINALIZED"}
                        onClick={() =>
                          setRoster((prev) =>
                            prev.map((row) =>
                              row.studentId === s.studentId ? { ...row, status: btn.key } : row
                            )
                          )
                        }
                        className={`h-8 px-2.5 rounded-full border text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${
                          s.status === btn.key
                            ? btn.cls
                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: TIMETABLE & TEACHER ALLOCATION */}
      {activeTab === "timetable" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center gap-2">
              <Clock className="w-4 h-4 text-blue-600" />
              <CardTitle className="text-sm font-bold">Timetable &amp; Period Setup</CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              <form onSubmit={handleCreateTimetable} className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                <div className="text-xs font-bold text-slate-700">Create New Timetable</div>
                <input
                  type="text"
                  value={newTtName}
                  onChange={(e) => setNewTtName(e.target.value)}
                  placeholder="Timetable Name"
                  className="w-full h-8 px-2.5 rounded border border-slate-300 text-xs bg-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={newTtFrom}
                    onChange={(e) => setNewTtFrom(e.target.value)}
                    className="h-8 px-2 rounded border border-slate-300 text-xs bg-white"
                  />
                  <input
                    type="date"
                    value={newTtUntil}
                    onChange={(e) => setNewTtUntil(e.target.value)}
                    className="h-8 px-2 rounded border border-slate-300 text-xs bg-white"
                  />
                </div>
                <Button type="submit" size="sm" variant="outline" leftIcon={<Plus className="w-3.5 h-3.5" />}>
                  Create Timetable
                </Button>
              </form>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Active Timetable</label>
                <select
                  value={selectedTimetableId}
                  onChange={(e) => setSelectedTimetableId(e.target.value)}
                  className="w-full h-8 px-2.5 rounded border border-slate-300 text-xs bg-white"
                >
                  {timetables.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t._count?.periods ?? 0} periods)
                    </option>
                  ))}
                </select>
              </div>

              <form onSubmit={handleAddPeriod} className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="text-xs font-bold text-slate-700">Add / Update Section Period</div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <select
                    value={periodForm.dayOfWeek}
                    onChange={(e) => setPeriodForm({ ...periodForm, dayOfWeek: Number(e.target.value) })}
                    className="h-8 px-2 rounded border border-slate-300 bg-white"
                  >
                    {[1, 2, 3, 4, 5, 6].map((d) => (
                      <option key={d} value={d}>
                        {DAY_NAMES[d]}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={periodForm.periodNumber}
                    onChange={(e) => setPeriodForm({ ...periodForm, periodNumber: Number(e.target.value) })}
                    placeholder="Period #"
                    className="h-8 px-2 rounded border border-slate-300 bg-white"
                  />
                </div>
                <select
                  value={periodForm.subjectId}
                  onChange={(e) => setPeriodForm({ ...periodForm, subjectId: e.target.value })}
                  className="w-full h-8 px-2 rounded border border-slate-300 text-xs bg-white"
                >
                  <option value="">Select Subject...</option>
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name} ({sub.code})
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <input
                    type="time"
                    value={periodForm.startTime}
                    onChange={(e) => setPeriodForm({ ...periodForm, startTime: e.target.value })}
                    className="h-8 px-2 rounded border border-slate-300 bg-white"
                  />
                  <input
                    type="time"
                    value={periodForm.endTime}
                    onChange={(e) => setPeriodForm({ ...periodForm, endTime: e.target.value })}
                    className="h-8 px-2 rounded border border-slate-300 bg-white"
                  />
                  <input
                    type="text"
                    placeholder="Room"
                    value={periodForm.roomNumber}
                    onChange={(e) => setPeriodForm({ ...periodForm, roomNumber: e.target.value })}
                    className="h-8 px-2 rounded border border-slate-300 bg-white"
                  />
                </div>
                <Button type="submit" size="sm" variant="primary" leftIcon={<Plus className="w-3.5 h-3.5" />}>
                  Save Period
                </Button>
              </form>

              <div className="space-y-1.5 pt-2">
                {sectionPeriods.map((p) => (
                  <div key={p.id} className="flex items-center justify-between p-2 rounded border border-slate-200 text-xs">
                    <div>
                      <span className="font-bold text-slate-800">
                        {DAY_NAMES[p.dayOfWeek]} · P{p.periodNumber}
                      </span>{" "}
                      — {p.subject.name} ({p.startTime}-{p.endTime})
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeletePeriod(p.id)}
                      className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center gap-2">
              <UserPlus className="w-4 h-4 text-teal-600" />
              <CardTitle className="text-sm font-bold">Teacher Subject Allocation</CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              <form onSubmit={handleAssignTeacher} className="space-y-2.5 text-xs">
                <select
                  value={allocForm.membershipId}
                  onChange={(e) => setAllocForm({ ...allocForm, membershipId: e.target.value })}
                  className="w-full h-8 px-2 rounded border border-slate-300 bg-white"
                >
                  <option value="">Select Teacher...</option>
                  {teachers.map((t) => (
                    <option key={t.membershipId} value={t.membershipId}>
                      {t.name} ({t.role})
                    </option>
                  ))}
                </select>
                <select
                  value={allocForm.subjectId}
                  onChange={(e) => setAllocForm({ ...allocForm, subjectId: e.target.value })}
                  className="w-full h-8 px-2 rounded border border-slate-300 bg-white"
                >
                  <option value="">Select Subject...</option>
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name} ({sub.code})
                    </option>
                  ))}
                </select>
                <Button type="submit" size="sm" variant="primary" leftIcon={<UserPlus className="w-3.5 h-3.5" />}>
                  Assign Teacher to Section
                </Button>
              </form>

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                {allocations.length === 0 ? (
                  <p className="text-xs text-slate-400">No teacher allocations configured for this section yet.</p>
                ) : (
                  allocations.map((a) => (
                    <div key={a.id} className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 text-xs">
                      <div>
                        <div className="font-bold text-slate-800">{a.teacherName}</div>
                        <div className="text-[11px] text-slate-500">
                          {a.subjectName} ({a.subjectCode}) · {a.className}-{a.sectionName}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteAllocation(a.id)}
                        className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 3: PERIOD MATRIX REGISTER */}
      {activeTab === "register" && (
        <Card>
          <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-blue-600" />
              <CardTitle className="text-sm font-bold">Period Attendance Matrix ({date})</CardTitle>
            </div>
            <Button size="sm" variant="outline" onClick={loadPeriodRegister} leftIcon={<RefreshCw className="w-3.5 h-3.5" />}>
              Refresh
            </Button>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="p-3 font-bold">Student</th>
                  {registerPeriods.map((p) => (
                    <th key={p.id} className="p-3 font-bold text-center">
                      <div>P{p.periodNumber}</div>
                      <div className="text-[10px] font-normal text-slate-400">{p.subject.code}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {registerRows.map((row) => (
                  <tr key={row.studentId}>
                    <td className="p-3">
                      <div className="font-bold text-slate-800">{row.fullName}</div>
                      <div className="text-[10px] text-slate-400">Roll {row.rollNo || "-"} · {row.admissionNo}</div>
                    </td>
                    {row.periods.map((cell, idx) => (
                      <td key={idx} className="p-3 text-center font-bold">
                        {cell.status ? (
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] ${
                              cell.status === "PRESENT"
                                ? "bg-emerald-50 text-emerald-700"
                                : cell.status === "ABSENT"
                                  ? "bg-rose-50 text-rose-700"
                                  : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {cell.status.slice(0, 1)}
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* TAB 4: SUBJECT-WISE REPORT */}
      {activeTab === "subject-report" && (
        <Card>
          <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center gap-2">
            <BookOpen className="w-4 h-4 text-teal-600" />
            <CardTitle className="text-sm font-bold">Subject-Wise Attendance Summary (Last 30 Days)</CardTitle>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="p-3 font-bold">Subject</th>
                  <th className="p-3 font-bold">Class / Section</th>
                  <th className="p-3 font-bold text-right">Sessions</th>
                  <th className="p-3 font-bold text-right">Present</th>
                  <th className="p-3 font-bold text-right">Absent</th>
                  <th className="p-3 font-bold text-right">Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subjectReport.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-slate-400">
                      No period attendance marks recorded yet.
                    </td>
                  </tr>
                ) : (
                  subjectReport.map((item, idx) => (
                    <tr key={idx}>
                      <td className="p-3 font-bold text-slate-800">
                        {item.subjectName} <span className="text-slate-400 font-normal">({item.subjectCode})</span>
                      </td>
                      <td className="p-3">{item.className} — {item.sectionName}</td>
                      <td className="p-3 text-right">{item.sessionsConducted}</td>
                      <td className="p-3 text-right text-emerald-700 font-semibold">{item.present}</td>
                      <td className="p-3 text-right text-rose-700 font-semibold">{item.absent}</td>
                      <td className="p-3 text-right font-bold text-blue-700">{item.attendanceRate}%</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
