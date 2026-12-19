/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CalendarDays,
  Printer,
  Plus,
  Trash2,
  Loader2,
  Clock,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import { Card, CardContent } from "@/components/ui/Card";
import { StaffNav } from "@/components/staff/StaffNav";
import { useToast } from "@/components/ui/Toast";

interface TimetableTeacher {
  membershipId: string;
  employeeId: string;
  name: string;
  designation: string;
  department: string;
  avatarUrl?: string;
}

interface TimetableSlot {
  id: string;
  membershipId: string;
  day: string;
  periodNumber: number;
  startTime: string;
  endTime: string;
  subjectName: string;
  className: string;
  roomNo: string;
  slotType: string;
}

interface BackendClassOption {
  id: string;
  name: string;
  sections: Array<{ id: string; name: string }>;
}

interface BackendSubjectOption {
  id: string;
  name: string;
  code?: string | null;
}

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
const PERIODS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

const PERIOD_TIMINGS: Record<number, { start: string; end: string; label: string }> = {
  1: { start: "08:30 AM", end: "09:15 AM", label: "08:30 - 09:15 AM" },
  2: { start: "09:15 AM", end: "10:00 AM", label: "09:15 - 10:00 AM" },
  3: { start: "10:15 AM", end: "11:00 AM", label: "10:15 - 11:00 AM" },
  4: { start: "11:00 AM", end: "11:45 AM", label: "11:00 - 11:45 AM" },
  5: { start: "12:15 PM", end: "01:00 PM", label: "12:15 - 01:00 PM" },
  6: { start: "01:00 PM", end: "01:45 PM", label: "01:00 - 01:45 PM" },
  7: { start: "01:45 PM", end: "02:30 PM", label: "01:45 - 02:30 PM" },
  8: { start: "02:30 PM", end: "03:15 PM", label: "02:30 - 03:15 PM" },
};

export const TeacherTimetableView: React.FC = () => {
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const initialTeacherParam = searchParams?.get("teacher") || "";

  const [teachers, setTeachers] = useState<TimetableTeacher[]>([]);
  const [slots, setSlots] = useState<TimetableSlot[]>([]);
  const [classOptions, setClassOptions] = useState<string[]>([]);
  const [subjectOptions, setSubjectOptions] = useState<string[]>([]);
  const [selectedTeacherId, setSelectedTeacherId] = useState(initialTeacherParam);
  const [selectedDept, setSelectedDept] = useState("all");
  const [isLoading, setIsLoading] = useState(true);

  // Create / Edit Period Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formDay, setFormDay] = useState<string>("Monday");
  const [formPeriod, setFormPeriod] = useState<number>(1);
  const [formSubject, setFormSubject] = useState("");
  const [formClass, setFormClass] = useState("");
  const [formRoom, setFormRoom] = useState("Room 101");
  const [formType, setFormType] = useState("Lecture");

  const loadTimetable = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/attendance/staff/timetable", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      let loadedTeachers: TimetableTeacher[] = Array.isArray(json?.teachers)
        ? json.teachers
        : [];

      if (!res.ok || loadedTeachers.length === 0) {
        const usersRes = await fetch("/api/school/users", { cache: "no-store" });
        const usersJson = await usersRes.json().catch(() => ({}));
        if (usersRes.ok && Array.isArray(usersJson?.users)) {
          loadedTeachers = (
            usersJson.users as Array<{
              membershipId: string;
              name: string;
              email: string;
              role: string;
              designation?: string | null;
              isActive: boolean;
              assignedScope?: {
                employeeId?: string;
                department?: string;
                avatarUrl?: string;
              } | null;
            }>
          )
            .filter((u) => u.isActive)
            .map((u, idx) => ({
              membershipId: u.membershipId,
              employeeId:
                u.assignedScope?.employeeId || `EMP-${String(idx + 1).padStart(4, "0")}`,
              name: u.name || u.email,
              designation: u.designation || u.role,
              department: u.assignedScope?.department || "Academics",
              avatarUrl: u.assignedScope?.avatarUrl || "",
            }));
        }
        if (!res.ok) {
          toast({
            title: "Restart schooliq-backend to enable saving timetable periods.",
            variant: "warning",
          });
        }
      }

      setTeachers(loadedTeachers);
      setSlots(Array.isArray(json?.slots) ? json.slots : []);

      const clsList: string[] = [];
      if (Array.isArray(json?.classes)) {
        for (const c of json.classes as BackendClassOption[]) {
          if (c.sections && c.sections.length > 0) {
            for (const s of c.sections) {
              clsList.push(`${c.name} - ${s.name}`);
            }
          } else {
            clsList.push(c.name);
          }
        }
      }
      setClassOptions(clsList);

      if (Array.isArray(json?.subjects)) {
        setSubjectOptions(
          (json.subjects as BackendSubjectOption[]).map((s) => s.name)
        );
      }

      setSelectedTeacherId((prev) => {
        if (prev && loadedTeachers.some((t) => t.membershipId === prev || t.employeeId === prev)) {
          const match = loadedTeachers.find(
            (t) => t.membershipId === prev || t.employeeId === prev
          );
          return match?.membershipId || prev;
        }
        return loadedTeachers[0]?.membershipId || "";
      });
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Failed to load timetable",
        variant: "danger",
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadTimetable();
  }, [loadTimetable]);

  const departments = useMemo(
    () => Array.from(new Set(teachers.map((t) => t.department).filter(Boolean))),
    [teachers]
  );

  const visibleTeachers = useMemo(() => {
    if (selectedDept === "all") return teachers;
    return teachers.filter((t) => t.department === selectedDept);
  }, [teachers, selectedDept]);

  const selectedTeacher = useMemo(
    () =>
      visibleTeachers.find((t) => t.membershipId === selectedTeacherId) ||
      visibleTeachers[0] ||
      teachers[0] ||
      null,
    [visibleTeachers, teachers, selectedTeacherId]
  );

  const teacherSlots = useMemo(() => {
    if (!selectedTeacher) return [];
    return slots.filter((s) => s.membershipId === selectedTeacher.membershipId);
  }, [slots, selectedTeacher]);

  const openAssignModal = (day: string, period: number, existing?: TimetableSlot) => {
    setFormDay(day);
    setFormPeriod(period);
    setFormSubject(existing?.subjectName || subjectOptions[0] || "");
    setFormClass(existing?.className || classOptions[0] || "");
    setFormRoom(existing?.roomNo || "Room 101");
    setFormType(existing?.slotType || "Lecture");
    setIsModalOpen(true);
  };

  const handleSaveSlot = async () => {
    if (!selectedTeacher) return;
    if (!formSubject.trim()) {
      toast({ title: "Please enter a subject name.", variant: "danger" });
      return;
    }
    setIsSaving(true);
    try {
      const timing = PERIOD_TIMINGS[formPeriod] || PERIOD_TIMINGS[1];
      const res = await fetch("/api/attendance/staff/timetable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          membershipId: selectedTeacher.membershipId,
          day: formDay,
          periodNumber: formPeriod,
          startTime: timing.start,
          endTime: timing.end,
          subjectName: formSubject.trim(),
          className: formClass.trim() || "General",
          roomNo: formRoom.trim() || "Room 101",
          slotType: formType,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Could not save period");
      toast({
        title: `Saved ${formDay} Period ${formPeriod} (${formSubject.trim()})`,
        variant: "success",
      });
      setIsModalOpen(false);
      await loadTimetable();
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Failed to save period",
        variant: "danger",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteSlot = async (id: string) => {
    try {
      const res = await fetch(`/api/attendance/staff/timetable/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to remove period");
      toast({ title: "Period removed from timetable", variant: "info" });
      await loadTimetable();
    } catch {
      toast({ title: "Could not remove period", variant: "danger" });
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Teacher Timetable & Master Schedule"
        subtitle="Create and manage weekly faculty periods, class allocations, and room assignments."
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold">
            <CalendarDays className="h-3.5 w-3.5" /> {teacherSlots.length} Periods Assigned
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              disabled={!selectedTeacher}
              onClick={() => openAssignModal("Monday", 1)}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Assign Period
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              leftIcon={<Printer className="h-4 w-4" />}
            >
              Print
            </Button>
          </div>
        }
      />

      <StaffNav />

      {isLoading ? (
        <Card>
          <CardContent className="p-12 text-center text-xs text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
            Loading faculty & weekly timetable from backend...
          </CardContent>
        </Card>
      ) : !selectedTeacher ? (
        <Card>
          <CardContent className="p-10 text-center text-xs text-slate-500">
            No active staff members found in the backend yet. Add staff from{" "}
            <span className="font-semibold">/staff/new</span> first.
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Teacher & Department Selector */}
          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {selectedTeacher.avatarUrl ? (
                <img
                  src={selectedTeacher.avatarUrl}
                  alt={selectedTeacher.name}
                  className="w-11 h-11 rounded-full object-cover border border-slate-200"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-blue-600/10 text-blue-700 flex items-center justify-center font-bold text-sm border border-blue-200">
                  {selectedTeacher.name.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div>
                <p className="font-bold text-sm text-slate-900 dark:text-white">
                  {selectedTeacher.name}
                </p>
                <p className="text-xs text-slate-500">
                  {selectedTeacher.employeeId} • {selectedTeacher.designation} •{" "}
                  {selectedTeacher.department}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-medium"
              >
                <option value="all">All Departments ({teachers.length})</option>
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <select
                value={selectedTeacher.membershipId}
                onChange={(e) => setSelectedTeacherId(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
              >
                {visibleTeachers.map((t) => (
                  <option key={t.membershipId} value={t.membershipId}>
                    {t.name} ({t.employeeId})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Weekly Timetable Matrix */}
          <Card className="overflow-hidden border-slate-200 dark:border-slate-800">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-3 w-36 border-r border-slate-200 dark:border-slate-800">
                      Period / Time
                    </th>
                    {DAYS.map((day) => (
                      <th
                        key={day}
                        className="py-3 px-3 min-w-[140px] border-r last:border-r-0 border-slate-200 dark:border-slate-800 text-center"
                      >
                        {day}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {PERIODS.map((p) => (
                    <tr key={p}>
                      <td className="py-3 px-3 border-r border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30">
                        <div className="font-bold text-slate-900 dark:text-white">Period {p}</div>
                        <div className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <Clock className="h-3 w-3" /> {PERIOD_TIMINGS[p].label}
                        </div>
                      </td>
                      {DAYS.map((day) => {
                        const slot = teacherSlots.find(
                          (s) => s.day === day && Number(s.periodNumber) === p
                        );
                        return (
                          <td
                            key={`${day}-${p}`}
                            className="p-2 border-r last:border-r-0 border-slate-200 dark:border-slate-800 align-top"
                          >
                            {slot ? (
                              <div className="group relative rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50/60 dark:bg-blue-950/30 p-2.5 space-y-1">
                                <div className="flex items-start justify-between gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openAssignModal(day, p, slot)}
                                    className="text-left font-bold text-blue-900 dark:text-blue-200 hover:underline leading-tight"
                                  >
                                    {slot.subjectName}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteSlot(slot.id)}
                                    className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-600 transition-opacity"
                                    title="Remove period"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                                <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                                  {slot.className}
                                </div>
                                <div className="text-[10px] text-slate-500">
                                  {slot.roomNo} • {slot.slotType}
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openAssignModal(day, p)}
                                className="w-full h-16 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-[11px] text-slate-400 hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50/40 dark:hover:bg-blue-950/20 transition-colors flex items-center justify-center gap-1"
                              >
                                <Plus className="h-3 w-3" /> Assign
                              </button>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {/* Assign / Edit Period Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={`Assign Period — ${selectedTeacher?.name || ""}`}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Day"
              value={formDay}
              onChange={(e) => setFormDay(e.target.value)}
              options={DAYS.map((d) => ({ value: d, label: d }))}
            />
            <Select
              label="Period"
              value={String(formPeriod)}
              onChange={(e) => setFormPeriod(Number(e.target.value))}
              options={PERIODS.map((p) => ({
                value: String(p),
                label: `Period ${p} (${PERIOD_TIMINGS[p].label})`,
              }))}
            />
          </div>

          <div>
            <Input
              label="Subject *"
              value={formSubject}
              onChange={(e) => setFormSubject(e.target.value)}
              placeholder="e.g. Robotics & AI / Mathematics"
              list="timetable-subjects-list"
            />
            <datalist id="timetable-subjects-list">
              {subjectOptions.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Input
                label="Class / Section"
                value={formClass}
                onChange={(e) => setFormClass(e.target.value)}
                placeholder="e.g. Class 10 - A"
                list="timetable-classes-list"
              />
              <datalist id="timetable-classes-list">
                {classOptions.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <Input
              label="Room / Lab"
              value={formRoom}
              onChange={(e) => setFormRoom(e.target.value)}
              placeholder="e.g. Room 204 / STEM Lab"
            />
          </div>

          <Select
            label="Session Type"
            value={formType}
            onChange={(e) => setFormType(e.target.value)}
            options={[
              { value: "Lecture", label: "Lecture / Theory" },
              { value: "Lab / Practical", label: "Lab / Practical" },
              { value: "Supervision", label: "Free / Supervision Duty" },
            ]}
          />

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void handleSaveSlot()} isLoading={isSaving}>
              Save Period
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
