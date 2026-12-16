"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Building2,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit2,
  FlaskConical,
  Loader2,
  MapPin,
  Plus,
  Printer,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { AcademicsNav } from "@/components/academics/AcademicsNav";

const DAYS: Array<{ dayOfWeek: number; label: string; short: string }> = [
  { dayOfWeek: 1, label: "Monday", short: "MON" },
  { dayOfWeek: 2, label: "Tuesday", short: "TUE" },
  { dayOfWeek: 3, label: "Wednesday", short: "WED" },
  { dayOfWeek: 4, label: "Thursday", short: "THU" },
  { dayOfWeek: 5, label: "Friday", short: "FRI" },
  { dayOfWeek: 6, label: "Saturday", short: "SAT" },
];

const DEFAULT_BELLS: Record<number, { start: string; end: string }> = {
  1: { start: "08:30", end: "09:15" },
  2: { start: "09:15", end: "10:00" },
  3: { start: "10:00", end: "10:45" },
  4: { start: "10:45", end: "11:30" },
  5: { start: "12:00", end: "12:45" },
  6: { start: "12:45", end: "13:30" },
  7: { start: "13:30", end: "14:15" },
  8: { start: "14:15", end: "15:00" },
};

const INSTRUCTIONAL_PERIODS = [1, 2, 3, 4, 5, 6, 7, 8];

const SUBJECT_PALETTES = [
  "bg-blue-50/90 dark:bg-blue-500/15 border-blue-200 dark:border-blue-500/35 text-blue-950 dark:text-sky-100",
  "bg-emerald-50/90 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/35 text-emerald-950 dark:text-emerald-100",
  "bg-indigo-50/90 dark:bg-indigo-500/15 border-indigo-200 dark:border-indigo-500/35 text-indigo-950 dark:text-indigo-100",
  "bg-violet-50/90 dark:bg-violet-500/15 border-violet-200 dark:border-violet-500/35 text-violet-950 dark:text-violet-100",
  "bg-teal-50/90 dark:bg-teal-500/15 border-teal-200 dark:border-teal-500/35 text-teal-950 dark:text-teal-100",
  "bg-amber-50/90 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/35 text-amber-950 dark:text-amber-100",
  "bg-sky-50/90 dark:bg-sky-500/15 border-sky-200 dark:border-sky-500/35 text-sky-950 dark:text-sky-100",
  "bg-rose-50/90 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/35 text-rose-950 dark:text-rose-100",
];

function subjectColorClass(key: string): string {
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return SUBJECT_PALETTES[hash % SUBJECT_PALETTES.length];
}

interface SessionOption {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

interface ClassSectionOption {
  id: string;
  name: string;
  roomNumber?: string | null;
  capacity?: number;
}

interface ClassOption {
  id: string;
  name: string;
  numericGrade: number;
  sections: ClassSectionOption[];
}

interface SubjectOption {
  id: string;
  name: string;
  code: string;
}

interface TeacherOption {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  role: string;
  designation?: string | null;
}

interface TimetableSummary {
  id: string;
  name: string;
  academicSessionId: string;
  validFrom: string;
  validUntil: string;
  isActive: boolean;
}

interface MatrixPeriod {
  id: string;
  timetableId: string;
  sectionId: string;
  subjectId: string;
  dayOfWeek: number;
  periodNumber: number;
  startTime: string;
  endTime: string;
  roomNumber?: string | null;
  isLab: boolean;
  subject: { id: string; name: string; code: string };
  section: {
    id: string;
    name: string;
    roomNumber?: string | null;
    class: { id: string; name: string };
  };
}

interface MatrixAllocation {
  id: string;
  timetableId: string;
  membershipId: string;
  teacherName: string;
  teacherEmail: string;
  sectionId: string;
  sectionName: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  isPrimary: boolean;
}

interface EnrichedSlot extends MatrixPeriod {
  teacherMembershipId: string | null;
  teacherName: string;
}

export const TimetableBuilderView: React.FC = () => {
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [cloningMonday, setCloningMonday] = useState(false);
  const [togglingActive, setTogglingActive] = useState(false);

  const [viewMode, setViewMode] = useState<"class" | "teacher" | "room">("class");

  // Master data & schedule from database
  const [timetables, setTimetables] = useState<TimetableSummary[]>([]);
  const [activeTimetable, setActiveTimetable] = useState<TimetableSummary | null>(null);
  const [sessions, setSessions] = useState<SessionOption[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [rooms, setRooms] = useState<string[]>([]);
  const [periods, setPeriods] = useState<MatrixPeriod[]>([]);
  const [allocations, setAllocations] = useState<MatrixAllocation[]>([]);

  // Selection state
  const [selectedTimetableId, setSelectedTimetableId] = useState("");
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [selectedRoom, setSelectedRoom] = useState("");

  // Conflict banner
  const [conflictReport, setConflictReport] = useState<{
    count: number;
    messages: string[];
  } | null>(null);

  // Assign / Edit Slot Modal
  const [isSlotModalOpen, setIsSlotModalOpen] = useState(false);
  const [editingPeriod, setEditingPeriod] = useState<EnrichedSlot | null>(null);
  const [slotDayOfWeek, setSlotDayOfWeek] = useState(1);
  const [slotPeriodNum, setSlotPeriodNum] = useState(1);
  const [slotSectionId, setSlotSectionId] = useState("");
  const [slotSubjectId, setSlotSubjectId] = useState("");
  const [slotTeacherMembershipId, setSlotTeacherMembershipId] = useState("");
  const [slotStartTime, setSlotStartTime] = useState("08:30");
  const [slotEndTime, setSlotEndTime] = useState("09:15");
  const [slotRoom, setSlotRoom] = useState("");
  const [slotIsLab, setSlotIsLab] = useState(false);
  const [slotConflictWarning, setSlotConflictWarning] = useState<string | null>(null);

  // Create New Timetable Modal
  const [isTimetableModalOpen, setIsTimetableModalOpen] = useState(false);
  const [newTtName, setNewTtName] = useState("");
  const [newTtSessionId, setNewTtSessionId] = useState("");
  const [newTtFrom, setNewTtFrom] = useState(() => `${new Date().getFullYear()}-04-01`);
  const [newTtUntil, setNewTtUntil] = useState(() => `${new Date().getFullYear() + 1}-03-31`);

  const loadMatrix = useCallback(
    async (timetableOverride?: string) => {
      setLoading(true);
      try {
        const targetTtId = timetableOverride ?? selectedTimetableId;
        const qs = targetTtId ? `?timetableId=${encodeURIComponent(targetTtId)}` : "";
        const res = await fetch(`/api/attendance/timetable/matrix${qs}`, {
          cache: "no-store",
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || json?.error || "Failed to load timetable");
        }

        const nextTimetables: TimetableSummary[] = json.timetables || [];
        const nextActive: TimetableSummary | null = json.timetable || null;
        const nextSessions: SessionOption[] = json.sessions || [];
        const nextClasses: ClassOption[] = json.classes || [];
        const nextSubjects: SubjectOption[] = json.subjects || [];
        const nextTeachers: TeacherOption[] = json.teachers || [];
        const nextRooms: string[] = json.rooms || [];

        setTimetables(nextTimetables);
        setActiveTimetable(nextActive);
        setSessions(nextSessions);
        setClasses(nextClasses);
        setSubjects(nextSubjects);
        setTeachers(nextTeachers);
        setRooms(nextRooms);
        setPeriods(json.periods || []);
        setAllocations(json.allocations || []);

        if (nextActive?.id) {
          setSelectedTimetableId(nextActive.id);
        }
        if (nextSessions[0]?.id) {
          setNewTtSessionId((prev) => prev || nextSessions[0].id);
        }

        setSelectedClassId((prevCls) => {
          const validCls = nextClasses.find((c) => c.id === prevCls) || nextClasses[0];
          if (!validCls) {
            setSelectedSectionId("");
            return "";
          }
          setSelectedSectionId((prevSec) =>
            validCls.sections.some((s) => s.id === prevSec)
              ? prevSec
              : validCls.sections[0]?.id || ""
          );
          return validCls.id;
        });

        setSelectedTeacherId((prev) =>
          nextTeachers.some((t) => t.membershipId === prev)
            ? prev
            : nextTeachers[0]?.membershipId || ""
        );
        setSelectedRoom((prev) => (prev && nextRooms.includes(prev) ? prev : nextRooms[0] || ""));
      } catch (err: unknown) {
        toast({
          title: err instanceof Error ? err.message : "Unable to load timetable",
          variant: "danger",
        });
      } finally {
        setLoading(false);
      }
    },
    [selectedTimetableId, toast]
  );

  useEffect(() => {
    const t = setTimeout(() => {
      void loadMatrix();
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Map (sectionId::subjectId) -> primary TeacherAllocation
  const allocationBySectionSubject = useMemo(() => {
    const map = new Map<string, MatrixAllocation>();
    for (const a of allocations) {
      const key = `${a.sectionId}::${a.subjectId}`;
      if (!map.has(key) || a.isPrimary) {
        map.set(key, a);
      }
    }
    return map;
  }, [allocations]);

  const enrichedPeriods: EnrichedSlot[] = useMemo(() => {
    return periods.map((p) => {
      const alloc = allocationBySectionSubject.get(`${p.sectionId}::${p.subjectId}`);
      return {
        ...p,
        teacherMembershipId: alloc?.membershipId || null,
        teacherName: alloc?.teacherName || "Unassigned",
      };
    });
  }, [periods, allocationBySectionSubject]);

  const activeClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) || null,
    [classes, selectedClassId]
  );

  const visiblePeriods = useMemo(() => {
    return enrichedPeriods.filter((p) => {
      if (viewMode === "class") {
        return p.sectionId === selectedSectionId;
      }
      if (viewMode === "teacher") {
        return p.teacherMembershipId === selectedTeacherId;
      }
      return (p.roomNumber || "").trim() === selectedRoom;
    });
  }, [enrichedPeriods, viewMode, selectedSectionId, selectedTeacherId, selectedRoom]);

  const periodHeaders = useMemo(() => {
    return INSTRUCTIONAL_PERIODS.map((num) => {
      const sample =
        visiblePeriods.find((p) => p.periodNumber === num) ||
        enrichedPeriods.find((p) => p.periodNumber === num);
      const def = DEFAULT_BELLS[num] || { start: "08:30", end: "09:15" };
      return {
        periodNumber: num,
        startTime: sample?.startTime || def.start,
        endTime: sample?.endTime || def.end,
      };
    });
  }, [visiblePeriods, enrichedPeriods]);

  const getCellSlot = (dayOfWeek: number, periodNumber: number): EnrichedSlot | undefined => {
    return visiblePeriods.find(
      (p) => p.dayOfWeek === dayOfWeek && p.periodNumber === periodNumber
    );
  };

  const checkLiveSlotCollision = useCallback(
    (
      dayOfWeek: number,
      periodNumber: number,
      sectionId: string,
      teacherMembershipId: string,
      roomNumber: string,
      ignorePeriodId?: string
    ): string | null => {
      if (teacherMembershipId) {
        const teacherClash = enrichedPeriods.find(
          (p) =>
            p.id !== ignorePeriodId &&
            p.dayOfWeek === dayOfWeek &&
            p.periodNumber === periodNumber &&
            p.sectionId !== sectionId &&
            p.teacherMembershipId === teacherMembershipId
        );
        if (teacherClash) {
          return `Teacher Collision: ${teacherClash.teacherName} is already scheduled in ${teacherClash.section.class.name} - Sec ${teacherClash.section.name} (${teacherClash.subject.name}) on this slot.`;
        }
      }

      const normRoom = roomNumber.trim().toLowerCase();
      if (normRoom) {
        const roomClash = enrichedPeriods.find(
          (p) =>
            p.id !== ignorePeriodId &&
            p.dayOfWeek === dayOfWeek &&
            p.periodNumber === periodNumber &&
            p.sectionId !== sectionId &&
            (p.roomNumber || "").trim().toLowerCase() === normRoom
        );
        if (roomClash) {
          return `Room Collision: ${roomNumber.trim()} is already booked by ${roomClash.section.class.name} - Sec ${roomClash.section.name} (${roomClash.subject.name}).`;
        }
      }

      return null;
    },
    [enrichedPeriods]
  );

  const openSlotModal = (
    dayOfWeek: number,
    periodNumber: number,
    existing?: EnrichedSlot
  ) => {
    const targetSecId =
      existing?.sectionId ||
      selectedSectionId ||
      activeClass?.sections[0]?.id ||
      classes[0]?.sections[0]?.id ||
      "";
    const sectionMeta = classes
      .flatMap((c) => c.sections)
      .find((s) => s.id === targetSecId);
    const defBell = DEFAULT_BELLS[periodNumber] || { start: "08:30", end: "09:15" };

    setEditingPeriod(existing || null);
    setSlotDayOfWeek(dayOfWeek);
    setSlotPeriodNum(periodNumber);
    setSlotSectionId(targetSecId);
    setSlotSubjectId(existing?.subjectId || subjects[0]?.id || "");
    setSlotTeacherMembershipId(
      existing?.teacherMembershipId ||
        (viewMode === "teacher" ? selectedTeacherId : teachers[0]?.membershipId || "")
    );
    setSlotStartTime(existing?.startTime || defBell.start);
    setSlotEndTime(existing?.endTime || defBell.end);
    setSlotRoom(existing?.roomNumber || sectionMeta?.roomNumber || "");
    setSlotIsLab(Boolean(existing?.isLab));
    setSlotConflictWarning(null);
    setIsSlotModalOpen(true);
  };

  const handleSaveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slotSectionId) {
      toast({ title: "Create a Class & Section first", variant: "warning" });
      return;
    }
    if (!slotSubjectId) {
      toast({ title: "Create or select a Subject first", variant: "warning" });
      return;
    }

    const clash = checkLiveSlotCollision(
      slotDayOfWeek,
      slotPeriodNum,
      slotSectionId,
      slotTeacherMembershipId,
      slotRoom,
      editingPeriod?.id
    );
    if (clash) {
      setSlotConflictWarning(clash);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/attendance/timetable/periods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timetableId: activeTimetable?.id || undefined,
          sectionId: slotSectionId,
          subjectId: slotSubjectId,
          membershipId: slotTeacherMembershipId || undefined,
          dayOfWeek: slotDayOfWeek,
          periodNumber: slotPeriodNum,
          startTime: slotStartTime,
          endTime: slotEndTime,
          roomNumber: slotRoom.trim() || undefined,
          isLab: slotIsLab,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || json?.error || "Failed to save slot");
      }

      toast({ title: "Timetable slot saved", variant: "success" });
      setIsSlotModalOpen(false);
      await loadMatrix(activeTimetable?.id);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save slot";
      setSlotConflictWarning(msg);
      toast({ title: msg, variant: "danger" });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSlot = async (periodId: string) => {
    try {
      const res = await fetch(
        `/api/attendance/timetable/periods/${encodeURIComponent(periodId)}`,
        { method: "DELETE" }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Failed to delete slot");
      }
      toast({ title: "Period slot cleared", variant: "success" });
      setIsSlotModalOpen(false);
      await loadMatrix(activeTimetable?.id);
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : "Delete failed",
        variant: "danger",
      });
    }
  };

  const handleTogglePublished = async () => {
    if (!activeTimetable) return;
    setTogglingActive(true);
    try {
      const nextActive = !activeTimetable.isActive;
      const res = await fetch(
        `/api/attendance/timetable/${encodeURIComponent(activeTimetable.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isActive: nextActive }),
        }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Failed to update status");
      }
      toast({
        title: nextActive ? "Timetable Published" : "Switched to Draft",
        variant: "success",
      });
      await loadMatrix(activeTimetable.id);
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : "Update failed",
        variant: "danger",
      });
    } finally {
      setTogglingActive(false);
    }
  };

  const handleCreateTimetable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTtName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/attendance/timetable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newTtName.trim(),
          academicSessionId: newTtSessionId || undefined,
          validFrom: newTtFrom,
          validUntil: newTtUntil,
          isActive: true,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Failed to create timetable");
      }
      toast({ title: `Created "${newTtName.trim()}"`, variant: "success" });
      setIsTimetableModalOpen(false);
      setNewTtName("");
      await loadMatrix(json.timetable?.id);
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : "Create failed",
        variant: "danger",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCloneMondayToWeekdays = async () => {
    if (!selectedSectionId || viewMode !== "class") return;
    const mondaySlots = visiblePeriods.filter((p) => p.dayOfWeek === 1);
    if (mondaySlots.length === 0) {
      toast({ title: "Assign at least 1 period on Monday first", variant: "warning" });
      return;
    }

    setCloningMonday(true);
    let copiedCount = 0;
    try {
      for (const targetDay of [2, 3, 4, 5]) {
        for (const src of mondaySlots) {
          const exists = visiblePeriods.some(
            (p) => p.dayOfWeek === targetDay && p.periodNumber === src.periodNumber
          );
          if (exists) continue;
          const res = await fetch("/api/attendance/timetable/periods", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              timetableId: activeTimetable?.id || undefined,
              sectionId: src.sectionId,
              subjectId: src.subjectId,
              membershipId: src.teacherMembershipId || undefined,
              dayOfWeek: targetDay,
              periodNumber: src.periodNumber,
              startTime: src.startTime,
              endTime: src.endTime,
              roomNumber: src.roomNumber || undefined,
              isLab: src.isLab,
            }),
          });
          if (res.ok) copiedCount += 1;
        }
      }
      toast({
        title:
          copiedCount > 0
            ? `Cloned ${copiedCount} period slot(s) from Monday to Tue–Fri`
            : "Tue–Fri already have matching slots filled",
        variant: "success",
      });
      await loadMatrix(activeTimetable?.id);
    } finally {
      setCloningMonday(false);
    }
  };

  const runFullConflictScan = () => {
    const issues: string[] = [];
    const teacherSlots = new Map<string, EnrichedSlot>();
    const roomSlots = new Map<string, EnrichedSlot>();

    for (const slot of enrichedPeriods) {
      if (slot.teacherMembershipId) {
        const tKey = `${slot.dayOfWeek}-${slot.periodNumber}-${slot.teacherMembershipId}`;
        const existing = teacherSlots.get(tKey);
        if (existing && existing.sectionId !== slot.sectionId) {
          issues.push(
            `Teacher Clash: ${slot.teacherName} in both ${existing.section.class.name}-${existing.section.name} & ${slot.section.class.name}-${slot.section.name} (${DAYS[slot.dayOfWeek - 1]?.label || `Day ${slot.dayOfWeek}`} P${slot.periodNumber})`
          );
        } else {
          teacherSlots.set(tKey, slot);
        }
      }

      const roomKeyStr = (slot.roomNumber || "").trim().toLowerCase();
      if (roomKeyStr) {
        const rKey = `${slot.dayOfWeek}-${slot.periodNumber}-${roomKeyStr}`;
        const existingRoom = roomSlots.get(rKey);
        if (existingRoom && existingRoom.sectionId !== slot.sectionId) {
          issues.push(
            `Room Clash: ${slot.roomNumber} booked by ${existingRoom.section.class.name}-${existingRoom.section.name} & ${slot.section.class.name}-${slot.section.name} (${DAYS[slot.dayOfWeek - 1]?.label || `Day ${slot.dayOfWeek}`} P${slot.periodNumber})`
          );
        } else {
          roomSlots.set(rKey, slot);
        }
      }
    }

    setConflictReport({ count: issues.length, messages: issues });
  };

  // Styled Select Options
  const classOptions = useMemo(
    () =>
      classes.length > 0
        ? classes.map((c) => ({ value: c.id, label: c.name }))
        : [{ value: "", label: "No classes yet" }],
    [classes]
  );

  const sectionOptions = useMemo(
    () =>
      activeClass && activeClass.sections.length > 0
        ? activeClass.sections.map((s) => ({
            value: s.id,
            label: `Sec ${s.name}${s.roomNumber ? ` (${s.roomNumber})` : ""}`,
          }))
        : [{ value: "", label: "No sections" }],
    [activeClass]
  );

  const teacherOptions = useMemo(
    () =>
      teachers.length > 0
        ? teachers.map((t) => ({
            value: t.membershipId,
            label: `${t.name}${t.designation ? ` · ${t.designation}` : ""}`,
          }))
        : [{ value: "", label: "No teachers yet" }],
    [teachers]
  );

  const roomOptions = useMemo(
    () =>
      rooms.length > 0
        ? rooms.map((r) => ({ value: r, label: r }))
        : [{ value: "", label: "No rooms configured" }],
    [rooms]
  );

  const timetableOptions = useMemo(
    () =>
      timetables.map((t) => ({
        value: t.id,
        label: `${t.name}${t.isActive ? " (Live)" : " (Draft)"}`,
      })),
    [timetables]
  );

  const unassignedTeachersCount = useMemo(
    () => visiblePeriods.filter((p) => !p.teacherMembershipId).length,
    [visiblePeriods]
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="Timetable"
        badge={
          activeTimetable ? (
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                activeTimetable.isActive
                  ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                  : "bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {activeTimetable.isActive ? "Live Schedule" : "Draft"}
            </span>
          ) : null
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Refresh Timetable"
              onClick={() => void loadMatrix(activeTimetable?.id)}
              leftIcon={
                <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              }
            />
            {viewMode === "class" && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                iconOnly
                tooltip="Clone Monday Slots to Tue–Fri"
                disabled={cloningMonday || !selectedSectionId}
                onClick={() => void handleCloneMondayToWeekdays()}
                leftIcon={
                  cloningMonday ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Copy className="h-4 w-4 text-blue-600 dark:text-sky-400" />
                  )
                }
              />
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Create New Timetable"
              onClick={() => setIsTimetableModalOpen(true)}
              leftIcon={<CalendarPlus className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Run Conflict Engine"
              onClick={runFullConflictScan}
              leftIcon={<ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400" />}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Print Matrix"
              onClick={() => window.print()}
              leftIcon={<Printer className="h-4 w-4" />}
            />
            {activeTimetable && (
              <Button
                type="button"
                variant={activeTimetable.isActive ? "outline" : "primary"}
                size="sm"
                iconOnly
                disabled={togglingActive}
                tooltip={
                  activeTimetable.isActive ? "Switch to Draft" : "Publish Timetable"
                }
                onClick={() => void handleTogglePublished()}
                leftIcon={
                  activeTimetable.isActive ? (
                    <Edit2 className="h-4 w-4" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )
                }
              />
            )}
          </div>
        }
      />

      <AcademicsNav />

      {/* Master Control Strip: Icon-only View Switcher + Styled Selects + Telemetry */}
      <Card className="p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Icon-Only View Switcher with Hover Tooltips */}
          <div className="flex items-center gap-2.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              View
            </span>
            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-[#253456] bg-slate-50 dark:bg-[#0B1222] p-1">
              <Button
                type="button"
                size="sm"
                variant={viewMode === "class" ? "primary" : "ghost"}
                iconOnly
                tooltip="Class Matrix"
                onClick={() => setViewMode("class")}
                leftIcon={<Building2 className="h-4 w-4" />}
              />
              <Button
                type="button"
                size="sm"
                variant={viewMode === "teacher" ? "primary" : "ghost"}
                iconOnly
                tooltip="Teacher Schedule"
                onClick={() => setViewMode("teacher")}
                leftIcon={<UserCheck className="h-4 w-4" />}
              />
              <Button
                type="button"
                size="sm"
                variant={viewMode === "room" ? "primary" : "ghost"}
                iconOnly
                tooltip="Room Utilization"
                onClick={() => setViewMode("room")}
                leftIcon={<MapPin className="h-4 w-4" />}
              />
            </div>

            {timetables.length > 1 && (
              <Select
                value={selectedTimetableId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedTimetableId(nextId);
                  void loadMatrix(nextId);
                }}
                className="w-52"
                options={timetableOptions}
              />
            )}
          </div>

          {/* Contextual Selectors */}
          <div className="flex flex-wrap items-center gap-2.5">
            {viewMode === "class" && (
              <>
                <Select
                  value={selectedClassId}
                  onChange={(e) => {
                    const clsId = e.target.value;
                    setSelectedClassId(clsId);
                    const clsObj = classes.find((c) => c.id === clsId);
                    setSelectedSectionId(clsObj?.sections[0]?.id || "");
                  }}
                  className="w-44"
                  options={classOptions}
                />
                <Select
                  value={selectedSectionId}
                  onChange={(e) => setSelectedSectionId(e.target.value)}
                  className="w-44"
                  options={sectionOptions}
                />
              </>
            )}

            {viewMode === "teacher" && (
              <Select
                value={selectedTeacherId}
                onChange={(e) => setSelectedTeacherId(e.target.value)}
                className="w-60"
                options={teacherOptions}
              />
            )}

            {viewMode === "room" && (
              <Select
                value={selectedRoom}
                onChange={(e) => setSelectedRoom(e.target.value)}
                className="w-56"
                options={roomOptions}
              />
            )}
          </div>
        </div>

        {/* Live Telemetry Summary Line */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-[#253456] pt-2.5 text-[11px]">
          <div className="flex flex-wrap items-center gap-3 text-slate-600 dark:text-slate-300">
            <span>
              Periods Scheduled:{" "}
              <strong className="text-slate-900 dark:text-slate-100">
                {visiblePeriods.length}
              </strong>{" "}
              / 48
            </span>
            <span>·</span>
            <span>
              Total School Slots:{" "}
              <strong className="text-blue-600 dark:text-sky-400">{periods.length}</strong>
            </span>
            <span>·</span>
            <span>
              Subjects:{" "}
              <strong className="text-slate-900 dark:text-slate-100">{subjects.length}</strong>
            </span>
            <span>·</span>
            <span>
              Faculty:{" "}
              <strong className="text-slate-900 dark:text-slate-100">{teachers.length}</strong>
            </span>
            {unassignedTeachersCount > 0 && (
              <span className="rounded bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 px-2 py-0.5 text-amber-800 dark:text-amber-300 font-bold">
                {unassignedTeachersCount} slot(s) without teacher
              </span>
            )}
          </div>

          {(classes.length === 0 || subjects.length === 0 || teachers.length === 0) && (
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              {classes.length === 0 && (
                <Link href="/academics/classes" className="font-bold text-blue-600 dark:text-sky-400 hover:underline">
                  + Setup Classes
                </Link>
              )}
              {subjects.length === 0 && (
                <Link href="/academics/subjects" className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline">
                  + Add Subjects
                </Link>
              )}
              {teachers.length === 0 && (
                <Link href="/academics/teachers" className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline">
                  + Add Teachers
                </Link>
              )}
            </div>
          )}
        </div>
      </Card>

      {/* Conflict Engine Report */}
      {conflictReport && (
        <Card
          className={`p-4 border-2 ${
            conflictReport.count === 0
              ? "border-emerald-500/60 bg-emerald-50/40 dark:bg-emerald-500/10"
              : "border-rose-500/60 bg-rose-50/40 dark:bg-rose-500/10"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              {conflictReport.count === 0 ? (
                <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
              ) : (
                <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300">
                  <AlertTriangle className="h-5 w-5" />
                </div>
              )}
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {conflictReport.count === 0
                    ? "0 Schedule Conflicts Detected"
                    : `${conflictReport.count} Schedule Collision(s) Found`}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {conflictReport.count === 0
                    ? `All ${periods.length} active school slot(s) passed teacher and room collision checks.`
                    : "Resolve overlapping faculty or room assignments below."}
                </p>
                {conflictReport.messages.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {conflictReport.messages.map((msg, i) => (
                      <li
                        key={i}
                        className="text-xs text-rose-700 dark:text-rose-300 font-semibold flex items-center gap-1.5"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
                        {msg}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              iconOnly
              tooltip="Dismiss"
              onClick={() => setConflictReport(null)}
              leftIcon={<X className="h-4 w-4" />}
            />
          </div>
        </Card>
      )}

      {/* Enterprise Matrix Grid */}
      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-500 dark:text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-blue-600" />
            Loading master timetable matrix...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1040px]">
              <thead>
                <tr className="bg-slate-50 dark:bg-[#182542] border-b border-slate-200 dark:border-[#253456] text-slate-700 dark:text-slate-200 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-3 w-24 border-r border-slate-200 dark:border-[#253456] text-center">
                    Day
                  </th>
                  {periodHeaders.map((hdr) => (
                    <React.Fragment key={hdr.periodNumber}>
                      <th className="py-2.5 px-2 text-center border-r border-slate-200 dark:border-[#253456] min-w-[126px]">
                        <div className="text-[11px] font-extrabold text-slate-800 dark:text-slate-100">
                          P{hdr.periodNumber}
                        </div>
                        <div className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                          <Clock className="h-2.5 w-2.5" />
                          {hdr.startTime}–{hdr.endTime}
                        </div>
                      </th>
                      {hdr.periodNumber === 4 && (
                        <th className="py-2.5 px-1.5 text-center border-r border-slate-200 dark:border-[#253456] bg-amber-50/70 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 w-12">
                          <div>BREAK</div>
                          <div className="text-[9px] font-medium opacity-80">11:30</div>
                        </th>
                      )}
                    </React.Fragment>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#253456]">
                {DAYS.map((day) => (
                  <tr
                    key={day.dayOfWeek}
                    className="hover:bg-slate-50/40 dark:hover:bg-[#182542]/30 transition-colors"
                  >
                    <td className="py-3 px-2 font-extrabold text-slate-800 dark:text-slate-100 bg-slate-50/60 dark:bg-[#111B30] border-r border-slate-200 dark:border-[#253456] text-center">
                      <div className="text-xs">{day.short}</div>
                      <div className="text-[10px] font-medium text-slate-400">{day.label}</div>
                    </td>

                    {INSTRUCTIONAL_PERIODS.map((periodNum) => {
                      const entry = getCellSlot(day.dayOfWeek, periodNum);
                      const palette = entry
                        ? subjectColorClass(entry.subject.code || entry.subject.name)
                        : "";

                      return (
                        <React.Fragment key={periodNum}>
                          <td className="p-1.5 border-r border-slate-200 dark:border-[#253456] align-top">
                            {entry ? (
                              <div
                                className={`p-2 rounded-xl border group relative transition-all min-h-[76px] flex flex-col justify-between ${palette}`}
                              >
                                <div>
                                  <div className="flex items-start justify-between gap-1">
                                    <span
                                      className="font-bold text-[11px] leading-tight truncate"
                                      title={entry.subject.name}
                                    >
                                      {entry.subject.name}
                                    </span>
                                    <span className="text-[9px] font-extrabold px-1 py-0.2 rounded bg-white/70 dark:bg-[#0B1222]/60 shrink-0">
                                      {entry.subject.code}
                                    </span>
                                  </div>

                                  <div className="mt-1.5 flex items-center gap-1 text-[10px] opacity-90 truncate">
                                    <UserCheck className="h-3 w-3 shrink-0 opacity-75" />
                                    <span className="truncate" title={entry.teacherName}>
                                      {entry.teacherName}
                                    </span>
                                  </div>
                                </div>

                                <div className="mt-1 flex items-center justify-between gap-1 text-[9.5px] opacity-80">
                                  <span className="inline-flex items-center gap-0.5 truncate">
                                    {viewMode === "class" ? (
                                      <>
                                        <MapPin className="h-2.5 w-2.5 shrink-0" />
                                        {entry.roomNumber || "No Room"}
                                      </>
                                    ) : (
                                      <>
                                        <Building2 className="h-2.5 w-2.5 shrink-0" />
                                        {entry.section.class.name}-{entry.section.name}
                                      </>
                                    )}
                                  </span>
                                  {entry.isLab && (
                                    <span
                                      title="Lab Session"
                                      className="inline-flex items-center gap-0.5 font-bold"
                                    >
                                      <FlaskConical className="h-2.5 w-2.5" />
                                    </span>
                                  )}
                                </div>

                                {/* Hover Icon Controls */}
                                <div className="absolute top-1 right-1 hidden group-hover:flex items-center gap-1 rounded-lg bg-white/95 dark:bg-[#0B1222]/95 border border-slate-200 dark:border-[#253456] p-0.5 shadow-sm">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openSlotModal(day.dayOfWeek, periodNum, entry)
                                    }
                                    title="Edit Slot"
                                    className="p-1 text-slate-500 dark:text-slate-300 hover:text-blue-600 dark:hover:text-sky-400 cursor-pointer"
                                  >
                                    <Edit2 className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteSlot(entry.id)}
                                    title="Clear Slot"
                                    className="p-1 text-slate-500 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={viewMode === "class" && !selectedSectionId}
                                onClick={() => openSlotModal(day.dayOfWeek, periodNum)}
                                title={`Assign ${day.label} Period ${periodNum}`}
                                className="w-full h-[76px] rounded-xl border border-dashed border-slate-200 dark:border-[#253456] hover:border-blue-500/70 dark:hover:border-sky-400/70 hover:bg-blue-50/40 dark:hover:bg-blue-500/10 flex items-center justify-center text-slate-300 dark:text-slate-600 hover:text-blue-600 dark:hover:text-sky-400 transition-all cursor-pointer disabled:opacity-40"
                              >
                                <Plus className="h-4 w-4" />
                              </button>
                            )}
                          </td>

                          {periodNum === 4 && (
                            <td className="bg-amber-50/40 dark:bg-amber-500/5 border-r border-slate-200 dark:border-[#253456] text-center py-2 px-1">
                              <span className="text-[9px] font-bold tracking-widest text-amber-700/70 dark:text-amber-300/60 select-none">
                                RECESS
                              </span>
                            </td>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* ASSIGN / EDIT SLOT MODAL */}
      <Modal
        isOpen={isSlotModalOpen}
        onClose={() => setIsSlotModalOpen(false)}
        title={
          editingPeriod
            ? `Edit ${DAYS.find((d) => d.dayOfWeek === slotDayOfWeek)?.label} — Period ${slotPeriodNum}`
            : `Assign ${DAYS.find((d) => d.dayOfWeek === slotDayOfWeek)?.label} — Period ${slotPeriodNum}`
        }
        size="md"
      >
        <form onSubmit={handleSaveSlot} className="space-y-4 text-xs">
          {slotConflictWarning && (
            <div className="p-3 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 rounded-xl flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <p className="font-semibold text-rose-800 dark:text-rose-200 leading-tight">
                {slotConflictWarning}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Subject *"
              value={slotSubjectId}
              onChange={(e) => {
                setSlotSubjectId(e.target.value);
                setSlotConflictWarning(null);
              }}
              options={
                subjects.length > 0
                  ? subjects.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))
                  : [{ value: "", label: "No subjects — create one first" }]
              }
            />

            <Select
              label="Faculty / Teacher"
              value={slotTeacherMembershipId}
              onChange={(e) => {
                setSlotTeacherMembershipId(e.target.value);
                setSlotConflictWarning(null);
              }}
              options={[
                { value: "", label: "Unassigned" },
                ...teachers.map((t) => ({
                  value: t.membershipId,
                  label: `${t.name}${t.designation ? ` (${t.designation})` : ""}`,
                })),
              ]}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                Start Time *
              </label>
              <input
                type="time"
                required
                value={slotStartTime}
                onChange={(e) => setSlotStartTime(e.target.value)}
                className="h-9 w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-2.5 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                End Time *
              </label>
              <input
                type="time"
                required
                value={slotEndTime}
                onChange={(e) => setSlotEndTime(e.target.value)}
                className="h-9 w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-2.5 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                Room / Lab
              </label>
              <input
                type="text"
                value={slotRoom}
                onChange={(e) => {
                  setSlotRoom(e.target.value);
                  setSlotConflictWarning(null);
                }}
                placeholder="e.g. Room 101"
                className="h-9 w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-2.5 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={slotIsLab}
              onChange={(e) => setSlotIsLab(e.target.checked)}
            />
            Mark as Lab / Practical Session
          </label>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-[#253456]">
            {editingPeriod ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleDeleteSlot(editingPeriod.id)}
                className="text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-500/30"
                leftIcon={<Trash2 className="h-3.5 w-3.5" />}
              >
                Delete
              </Button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsSlotModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={saving || subjects.length === 0}
                leftIcon={
                  saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )
                }
              >
                {saving ? "Saving..." : "Save Slot"}
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* CREATE TIMETABLE MODAL */}
      <Modal
        isOpen={isTimetableModalOpen}
        onClose={() => setIsTimetableModalOpen(false)}
        title="Create Timetable Schedule"
        size="md"
      >
        <form onSubmit={handleCreateTimetable} className="space-y-3.5 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
              Schedule Name *
            </label>
            <input
              type="text"
              required
              value={newTtName}
              onChange={(e) => setNewTtName(e.target.value)}
              placeholder="e.g., Term 1 Master Timetable 2026-27"
              className="h-9 w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          <Select
            label="Academic Session"
            value={newTtSessionId}
            onChange={(e) => setNewTtSessionId(e.target.value)}
            options={sessions.map((s) => ({
              value: s.id,
              label: `${s.name}${s.isCurrent ? " (Current)" : ""}`,
            }))}
          />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                Valid From *
              </label>
              <input
                type="date"
                required
                value={newTtFrom}
                onChange={(e) => setNewTtFrom(e.target.value)}
                className="h-9 w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-2.5 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                Valid Until *
              </label>
              <input
                type="date"
                required
                value={newTtUntil}
                onChange={(e) => setNewTtUntil(e.target.value)}
                className="h-9 w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-2.5 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-[#253456]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsTimetableModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={saving}>
              {saving ? "Creating..." : "Create Schedule"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
