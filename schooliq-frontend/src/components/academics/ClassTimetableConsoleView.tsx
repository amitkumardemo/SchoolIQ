"use client";

import React, { useMemo, useState } from "react";
import { CalendarDays, Plus, Trash2, Search, Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { AcademicsErpNav, ExportToolbar, useAcademicsBootstrap } from "./AcademicsErpShared";
import { OrbitLoader } from "@/components/ui/OrbitLoader";

const DAYS = [
  { short: "Mo", full: "Monday" },
  { short: "Tu", full: "Tuesday" },
  { short: "We", full: "Wednesday" },
  { short: "Th", full: "Thursday" },
  { short: "Fr", full: "Friday" },
  { short: "Sa", full: "Saturday" },
  { short: "Su", full: "Sunday" },
];

export const ClassTimetableConsoleView: React.FC = () => {
  const { toast } = useToast();
  const { data, loading, reload } = useAcademicsBootstrap();

  const [className, setClassName] = useState("");
  const [sectionName, setSectionName] = useState("");
  const [subjectGroupId, setSubjectGroupId] = useState("");
  const [selectedDays, setSelectedDays] = useState<string[]>(["Monday"]);
  const [subjectId, setSubjectId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("09:45");
  const [roomNo, setRoomNo] = useState("");
  const [dayFilter, setDayFilter] = useState("All Days");
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);

  const classes = data?.classes || [];
  const subjects = data?.subjects || [];
  const groups = data?.subjectGroups || [];
  const teachers = data?.teachers || [];
  const slots = data?.timetableSlots || [];

  const availableSections = useMemo(() => {
    const cls = classes.find((c) => c.name === className);
    return cls ? cls.sections.map((s) => s.name) : (data?.sections || []).map((s) => s.name);
  }, [classes, className, data?.sections]);

  const toggleDay = (full: string) => {
    setSelectedDays((prev) =>
      prev.includes(full) ? prev.filter((d) => d !== full) : [...prev, full]
    );
  };

  const filteredSlots = useMemo(() => {
    const q = search.trim().toLowerCase();
    return slots.filter((s) => {
      const matchDay = dayFilter === "All Days" || s.days.includes(dayFilter);
      const matchSearch =
        !q ||
        s.className.toLowerCase().includes(q) ||
        s.subjectName.toLowerCase().includes(q) ||
        s.teacherName.toLowerCase().includes(q) ||
        (s.roomNo || "").toLowerCase().includes(q);
      return matchDay && matchSearch;
    });
  }, [slots, dayFilter, search]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!className || !sectionName || !subjectId || selectedDays.length === 0) {
      toast({ title: "Select Class, Section, Subject, and Day(s).", variant: "warning" });
      return;
    }
    setSaving(true);
    try {
      const sub = subjects.find((s) => s.id === subjectId);
      const tch = teachers.find((t) => t.id === teacherId);
      const grp = groups.find((g) => g.id === subjectGroupId);
      const res = await fetch("/api/academics/erp/timetable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          className,
          sectionName,
          subjectGroupId,
          subjectGroupName: grp?.name || "",
          subjectId,
          subjectName: sub?.name || "",
          teacherId,
          teacherName: tch?.name || "Assigned Teacher",
          days: selectedDays,
          startTime,
          endTime,
          roomNo,
        }),
      });
      if (!res.ok) throw new Error("Failed to save slot");
      toast({ title: "Timetable slot saved!", variant: "success" });
      setRoomNo("");
      await reload();
    } catch {
      toast({ title: "Could not save timetable slot", variant: "danger" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/academics/erp/timetable/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      toast({ title: "Slot removed", variant: "info" });
      await reload();
    }
  };

  return (
    <div className="space-y-5 pb-12">
      <div className="rounded-2xl bg-linear-to-r from-[#081B4B] via-[#0F2A6B] to-[#2563EB] px-5 py-4 text-white shadow-md flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center">
            <CalendarDays className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold">Class Timetable Management</h1>
            <p className="text-xs text-blue-100">
              Create, schedule and manage subject timetables across classes and sections
            </p>
          </div>
        </div>
        <span className="px-3.5 py-1.5 rounded-full bg-white text-indigo-700 text-xs font-bold shadow-xs">
          Total Entries: {slots.length}
        </span>
      </div>

      <AcademicsErpNav />

      {/* Top Card: Add New Timetable Slot */}
      <Card className="border-indigo-200/80 dark:border-slate-800 overflow-hidden">
        <div className="px-4 py-3 bg-[#081B4B] text-white flex items-center justify-between">
          <span className="text-xs font-bold flex items-center gap-1.5">
            <Plus className="h-4 w-4" /> Add New Timetable Slot
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-white text-[#081B4B] text-[10px] font-bold">
            New Entry Form
          </span>
        </div>
        <CardContent className="p-4">
          <form onSubmit={(e) => void handleSave(e)} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block font-bold uppercase text-[11px] text-slate-600 mb-1">
                  Class *
                </label>
                <select
                  required
                  value={className}
                  onChange={(e) => {
                    setClassName(e.target.value);
                    setSectionName("");
                  }}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs"
                >
                  <option value="">Select Class</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold uppercase text-[11px] text-slate-600 mb-1">
                  Section *
                </label>
                <select
                  required
                  value={sectionName}
                  onChange={(e) => setSectionName(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs"
                >
                  <option value="">Select Section</option>
                  {availableSections.map((sec) => (
                    <option key={sec} value={sec}>
                      {sec}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold uppercase text-[11px] text-slate-600 mb-1">
                  Subject Group
                </label>
                <select
                  value={subjectGroupId}
                  onChange={(e) => setSubjectGroupId(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs"
                >
                  <option value="">Select Subject Group</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold uppercase text-[11px] text-slate-600 mb-1">
                  Day(s) * ({selectedDays.length} selected)
                </label>
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {DAYS.map((d) => (
                    <button
                      key={d.short}
                      type="button"
                      onClick={() => toggleDay(d.full)}
                      className={`px-2 py-1.5 rounded-md text-[11px] font-bold border transition-colors ${
                        selectedDays.includes(d.full)
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-white text-slate-600 border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      {d.short}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-bold uppercase text-[11px] text-slate-600 mb-1">
                  Subject *
                </label>
                <select
                  required
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs"
                >
                  <option value="">Select Subject</option>
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold uppercase text-[11px] text-slate-600 mb-1">
                  Teacher *
                </label>
                <select
                  value={teacherId}
                  onChange={(e) => setTeacherId(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs"
                >
                  <option value="">Select Teacher</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold uppercase text-[11px] text-slate-600 mb-1">
                    Start Time *
                  </label>
                  <Input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase text-[11px] text-slate-600 mb-1">
                    End Time *
                  </label>
                  <Input
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label className="block font-bold uppercase text-[11px] text-slate-600 mb-1">
                    Room No
                  </label>
                  <Input
                    value={roomNo}
                    onChange={(e) => setRoomNo(e.target.value)}
                    placeholder="e.g. Room 101"
                  />
                </div>
                <Button
                  type="submit"
                  isLoading={saving}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold shrink-0"
                >
                  Save Slot
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Bottom Card: Schedule Master */}
      <Card className="border-blue-200/80 dark:border-slate-800 overflow-hidden">
        <div className="px-4 py-3 bg-[#081B4B] text-white flex items-center justify-between">
          <span className="text-xs font-bold">Class Timetable Schedule Master</span>
          <span className="px-2.5 py-0.5 rounded-full bg-white text-[#081B4B] text-[10px] font-bold">
            {filteredSlots.length} Total Schedule Entries
          </span>
        </div>

        <div className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {["All Days", ...DAYS.map((d) => d.full)].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDayFilter(d)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                    dayFilter === d
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                title="Reset Filters"
                aria-label="Reset Filters"
                onClick={() => {
                  setDayFilter("All Days");
                  setSearch("");
                }}
                className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                <span className="uiverse-pill-icon"><RotateCcw className="h-3.5 w-3.5" /></span>
                <span className="uiverse-pill-label">Reset</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search..."
                  className="h-8 pl-8 pr-2.5 rounded-lg border border-slate-300 text-xs"
                />
              </div>
              <ExportToolbar
                filename="class-timetable"
                headers={["Class & Section", "Subject", "Teacher", "Day", "Timing", "Room"]}
                rows={filteredSlots.map((s) => [
                  `${s.className} - ${s.sectionName}`,
                  s.subjectName,
                  s.teacherName,
                  s.days.join(", "),
                  `${s.startTime} - ${s.endTime}`,
                  s.roomNo || "—",
                ])}
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-3 px-4">Class & Section</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Teacher</th>
                  <th className="py-3 px-4">Day</th>
                  <th className="py-3 px-4">Timing</th>
                  <th className="py-3 px-4">Room No</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-500">
                      <OrbitLoader size="sm" label="loading" />
                    </td>
                  </tr>
                ) : filteredSlots.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500">
                      No data available in table
                    </td>
                  </tr>
                ) : (
                  filteredSlots.map((s) => (
                    <tr key={s.id}>
                      <td className="py-3 px-4 font-bold">
                        {s.className} — {s.sectionName}
                      </td>
                      <td className="py-3 px-4 font-semibold text-indigo-700">
                        {s.subjectName}
                      </td>
                      <td className="py-3 px-4">{s.teacherName}</td>
                      <td className="py-3 px-4">{s.days.join(", ")}</td>
                      <td className="py-3 px-4 font-mono">
                        {s.startTime} - {s.endTime}
                      </td>
                      <td className="py-3 px-4">{s.roomNo || "—"}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          title="Delete Slot"
                          aria-label="Delete Slot"
                          onClick={() => void handleDelete(s.id)}
                          className="uiverse-pill-btn uiverse-pill-sm bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300"
                        >
                          <span className="uiverse-pill-icon"><Trash2 className="h-3.5 w-3.5" /></span>
                          <span className="uiverse-pill-label">Delete</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </Card>
    </div>
  );
};
