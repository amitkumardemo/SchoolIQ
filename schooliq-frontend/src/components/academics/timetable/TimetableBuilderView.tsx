"use client";

import React, { useState, useRef } from "react";
import {
  Building2,
  UserCheck,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Edit2,
  Trash2,
  Printer,
  Sparkles,
  Check,
  X,
  MapPin,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { AcademicsNav } from "@/components/academics/AcademicsNav";
import {
  MOCK_CLASSES,
  MOCK_SUBJECTS,
  MOCK_BELL_PERIODS,
  MOCK_TIMETABLE_ENTRIES,
} from "@/data/academics/mockData";
import { MOCK_EMPLOYEES } from "@/data/staff/mockData";
import { TimetableEntry } from "@/types/academics";

const DAYS_OF_WEEK: Array<"Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday"> = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export const TimetableBuilderView: React.FC = () => {
  // View mode
  const [viewMode, setViewMode] = useState<"class" | "teacher" | "room">("class");
  const nextIdRef = useRef(100);

  // Selection filters
  const [selectedClassId, setSelectedClassId] = useState<string>("cls-10");
  const [selectedSectionName, setSelectedSectionName] = useState<string>("A");
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>("EMP-0101");
  const [selectedRoomNumber, setSelectedRoomNumber] = useState<string>("Room 101");

  // Timetable entries state
  const [entries, setEntries] = useState<TimetableEntry[]>(MOCK_TIMETABLE_ENTRIES);
  const [isPublished, setIsPublished] = useState<boolean>(true);
  const [conflictReport, setConflictReport] = useState<{ count: number; messages: string[] } | null>(
    null
  );

  // Edit / Add Slot Modal state
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingSlot, setEditingSlot] = useState<TimetableEntry | null>(null);
  const [slotDay, setSlotDay] = useState<"Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday">("Monday");
  const [slotPeriod, setSlotPeriod] = useState<number>(1);
  const [slotSubjectId, setSlotSubjectId] = useState<string>("sub-mth");
  const [slotTeacherId, setSlotTeacherId] = useState<string>("EMP-0102");
  const [slotRoom, setSlotRoom] = useState<string>("Room 101");
  const [slotConflictWarning, setSlotConflictWarning] = useState<string | null>(null);

  // Available teaching staff
  const teachingStaff = MOCK_EMPLOYEES.filter((emp) => emp.category === "Teaching");

  // Selected class
  const activeClass = MOCK_CLASSES.find((c) => c.id === selectedClassId) || MOCK_CLASSES[0];

  // Filter entries according to active view mode
  const filteredEntries = entries.filter((entry) => {
    if (viewMode === "class") {
      return entry.classId === selectedClassId && entry.sectionName === selectedSectionName;
    } else if (viewMode === "teacher") {
      return entry.teacherId === selectedTeacherId;
    } else if (viewMode === "room") {
      return entry.roomNumber === selectedRoomNumber;
    }
    return true;
  });

  // Periods list (excluding pure break period item for column headers, lunch will be inserted between 4 and 5)
  const instructionalPeriods = [1, 2, 3, 4, 5, 6, 7, 8];

  // Helper to find entry for a specific day and period
  const getSlotEntry = (day: string, periodNumber: number) => {
    return filteredEntries.find(
      (e) => e.day === day && e.periodNumber === periodNumber
    );
  };

  // Open modal for new or existing slot
  const handleOpenSlotModal = (
    day: "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday",
    periodNumber: number,
    existingEntry?: TimetableEntry
  ) => {
    setSlotDay(day);
    setSlotPeriod(periodNumber);
    setSlotConflictWarning(null);

    if (existingEntry) {
      setEditingSlot(existingEntry);
      setSlotSubjectId(existingEntry.subjectId);
      setSlotTeacherId(existingEntry.teacherId);
      setSlotRoom(existingEntry.roomNumber);
    } else {
      setEditingSlot(null);
      setSlotSubjectId("sub-mth");
      setSlotTeacherId(teachingStaff[0]?.id || "EMP-0101");
      setSlotRoom("Room 101");
    }
    setIsModalOpen(true);
  };

  // Real-time conflict checker when modal inputs change
  const checkSlotConflict = (teacherId: string, room: string, day: string, period: number) => {
    // Check teacher collision across all classes
    const teacherConflict = entries.find(
      (e) =>
        e.id !== editingSlot?.id &&
        e.day === day &&
        e.periodNumber === period &&
        e.teacherId === teacherId
    );
    if (teacherConflict) {
      const teacher = teachingStaff.find((t) => t.id === teacherId);
      return `Teacher Collision: ${teacher?.fullName || "Selected teacher"} is already assigned to ${teacherConflict.className} - Sec ${teacherConflict.sectionName} during ${day} Period ${period}!`;
    }

    // Check room collision across all classes
    const roomConflict = entries.find(
      (e) =>
        e.id !== editingSlot?.id &&
        e.day === day &&
        e.periodNumber === period &&
        e.roomNumber.toLowerCase() === room.toLowerCase()
    );
    if (roomConflict) {
      return `Room Collision: ${room} is occupied by ${roomConflict.className} - Sec ${roomConflict.sectionName} (${roomConflict.subjectName}) during ${day} Period ${period}!`;
    }

    return null;
  };

  // Save slot
  const handleSaveSlot = (e: React.FormEvent) => {
    e.preventDefault();
    const conflict = checkSlotConflict(slotTeacherId, slotRoom, slotDay, slotPeriod);
    if (conflict) {
      setSlotConflictWarning(conflict);
      return;
    }

    const subject = MOCK_SUBJECTS.find((s) => s.id === slotSubjectId) || MOCK_SUBJECTS[0];
    if (!subject || !activeClass) return;
    const teacher = teachingStaff.find((t) => t.id === slotTeacherId);

    const newOrUpdatedEntry: TimetableEntry = {
      id: editingSlot ? editingSlot.id : `tt-${++nextIdRef.current}`,
      day: slotDay,
      periodNumber: slotPeriod,
      classId: selectedClassId,
      className: activeClass.name,
      sectionName: selectedSectionName,
      subjectId: subject.id,
      subjectName: subject.name,
      subjectCode: subject.shortName,
      teacherId: slotTeacherId,
      teacherName: teacher?.fullName || "Faculty",
      roomNumber: slotRoom,
      isPublished: isPublished,
    };

    if (editingSlot) {
      setEntries((prev) =>
        prev.map((item) => (item.id === editingSlot.id ? newOrUpdatedEntry : item))
      );
    } else {
      setEntries((prev) => [...prev, newOrUpdatedEntry]);
    }

    setIsModalOpen(false);
  };

  // Delete slot
  const handleDeleteSlot = (id: string) => {
    setEntries((prev) => prev.filter((item) => item.id !== id));
  };

  // Full conflict diagnostic engine
  const runFullConflictScan = () => {
    const issues: string[] = [];
    const teacherSlots = new Map<string, TimetableEntry>();
    const roomSlots = new Map<string, TimetableEntry>();

    entries.forEach((entry) => {
      // Check teacher overlap
      const teacherKey = `${entry.day}-${entry.periodNumber}-${entry.teacherId}`;
      if (teacherSlots.has(teacherKey)) {
        const existing = teacherSlots.get(teacherKey)!;
        issues.push(
          `Double-booked Teacher: ${entry.teacherName} assigned to both ${existing.className}-${existing.sectionName} and ${entry.className}-${entry.sectionName} on ${entry.day} Period ${entry.periodNumber}.`
        );
      } else {
        teacherSlots.set(teacherKey, entry);
      }

      // Check room overlap
      const roomKey = `${entry.day}-${entry.periodNumber}-${entry.roomNumber.toLowerCase()}`;
      if (roomSlots.has(roomKey)) {
        const existing = roomSlots.get(roomKey)!;
        issues.push(
          `Double-booked Room: ${entry.roomNumber} scheduled for both ${existing.className}-${existing.sectionName} and ${entry.className}-${entry.sectionName} on ${entry.day} Period ${entry.periodNumber}.`
        );
      } else {
        roomSlots.set(roomKey, entry);
      }
    });

    setConflictReport({
      count: issues.length,
      messages: issues,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Timetable"
        subtitle="Automated class, teacher, and room schedule orchestration with live conflict detection and publishing engine."
        badge={
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold shadow-2xs border ${
              isPublished
                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                : "bg-amber-50 border-amber-200 text-amber-700"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {isPublished ? "Live Published Schedule" : "Draft In-Progress"}
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={runFullConflictScan}
              className="text-xs font-bold"
            >
              <AlertTriangle className="h-3.5 w-3.5 mr-1.5 text-amber-600" /> Run Conflict Engine
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              className="text-xs font-bold"
            >
              <Printer className="h-3.5 w-3.5 mr-1.5 text-slate-600" /> Print Matrix
            </Button>

            <Button
              variant={isPublished ? "outline" : "primary"}
              size="sm"
              onClick={() => {
                const nextState = !isPublished;
                setIsPublished(nextState);
                setEntries((prev) => prev.map((e) => ({ ...e, isPublished: nextState })));
              }}
              className="text-xs font-bold"
            >
              {isPublished ? (
                <>
                  <Edit2 className="h-3.5 w-3.5 mr-1.5" /> Switch to Draft
                </>
              ) : (
                <>
                  <Check className="h-3.5 w-3.5 mr-1.5" /> Publish Timetable
                </>
              )}
            </Button>
          </div>
        }
      />

      {/* Sub Navigation */}
      <AcademicsNav />

      {/* View Switcher & Selection Bar */}
      <Card className="border-slate-200 bg-white shadow-2xs">
        <CardContent className="p-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 w-full md:w-auto">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mr-1">
              View By:
            </span>
            <div className="inline-flex rounded-lg border border-slate-200 p-1 bg-slate-50">
              <button
                onClick={() => setViewMode("class")}
                className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${
                  viewMode === "class"
                    ? "bg-white text-blue-600 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Building2 className="h-3.5 w-3.5 inline mr-1" /> Class Matrix
              </button>
              <button
                onClick={() => setViewMode("teacher")}
                className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${
                  viewMode === "teacher"
                    ? "bg-white text-blue-600 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <UserCheck className="h-3.5 w-3.5 inline mr-1" /> Teacher Schedule
              </button>
              <button
                onClick={() => setViewMode("room")}
                className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${
                  viewMode === "room"
                    ? "bg-white text-blue-600 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <MapPin className="h-3.5 w-3.5 inline mr-1" /> Room Utilization
              </button>
            </div>
          </div>

          {/* Contextual Filter Selectors */}
          <div className="flex items-center gap-3 w-full md:w-auto justify-end">
            {viewMode === "class" && (
              <>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-slate-600">Class:</label>
                  <select
                    value={selectedClassId}
                    onChange={(e) => setSelectedClassId(e.target.value)}
                    className="h-9 px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  >
                    {MOCK_CLASSES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-slate-600">Section:</label>
                  <select
                    value={selectedSectionName}
                    onChange={(e) => setSelectedSectionName(e.target.value)}
                    className="h-9 px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  >
                    {(activeClass?.sections || []).map((sec) => (
                      <option key={sec.id} value={sec.name}>
                        Section {sec.name} ({sec.roomNumber})
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {viewMode === "teacher" && (
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-600">Faculty:</label>
                <select
                  value={selectedTeacherId}
                  onChange={(e) => setSelectedTeacherId(e.target.value)}
                  className="h-9 px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500 min-w-[220px]"
                >
                  {teachingStaff.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName} ({t.designation})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {viewMode === "room" && (
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-600">Room / Facility:</label>
                <select
                  value={selectedRoomNumber}
                  onChange={(e) => setSelectedRoomNumber(e.target.value)}
                  className="h-9 px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500 min-w-[200px]"
                >
                  <option value="Room 101">Room 101 (Secondary Wing)</option>
                  <option value="Physics Lab Annex (Room 204)">Physics Lab Annex (Room 204)</option>
                  <option value="Tech Lab 3">Tech Lab 3 (AI & Robotics)</option>
                  <option value="Bio Lab">Bio Lab (Senior Wing)</option>
                  <option value="Math Lab">Math Lab (1st Floor)</option>
                  <option value="Central Library">Central Library</option>
                  <option value="Sports Complex">Sports Complex</option>
                </select>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Conflict Engine Banner (if triggered) */}
      {conflictReport && (
        <Card
          className={`border-2 ${
            conflictReport.count === 0
              ? "border-emerald-500 bg-emerald-50/20"
              : "border-rose-500 bg-rose-50/20"
          }`}
        >
          <CardContent className="p-4 flex items-start justify-between">
            <div className="flex items-start gap-3">
              {conflictReport.count === 0 ? (
                <div className="p-2 rounded-full bg-emerald-100 text-emerald-700">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
              ) : (
                <div className="p-2 rounded-full bg-rose-100 text-rose-700">
                  <AlertTriangle className="h-5 w-5" />
                </div>
              )}
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  {conflictReport.count === 0
                    ? "Timetable Matrix Verification: 0 Conflicts Detected"
                    : `Warning: ${conflictReport.count} Schedule Overlaps Found!`}
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  {conflictReport.count === 0
                    ? "All teaching faculties and instructional labs are allocated without collision across 48 weekly periods."
                    : "Please adjust teacher or room assignments to avoid concurrent classroom bookings."}
                </p>
                {conflictReport.messages.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {conflictReport.messages.map((msg, i) => (
                      <li key={i} className="text-xs text-rose-700 font-semibold flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-600" /> {msg}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConflictReport(null)}
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
      )}

      {/* TIMETABLE GRID TABLE */}
      <Card className="border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[980px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-3 w-28 border-r border-slate-200 text-center">Day / Time</th>
                {instructionalPeriods.map((p) => {
                  const bp = MOCK_BELL_PERIODS.find((b) => b.periodNumber === p && !b.isBreak);
                  return (
                    <React.Fragment key={p}>
                      <th className="py-3 px-3 text-center border-r border-slate-200 min-w-[125px]">
                        <div>Period {p}</div>
                        <div className="text-[10px] font-normal text-slate-400">
                          {bp ? `${bp.startTime} - ${bp.endTime}` : `P${p}`}
                        </div>
                      </th>
                      {/* Insert Lunch Break header after Period 4 */}
                      {p === 4 && (
                        <th className="py-3 px-2 text-center border-r border-slate-200 bg-amber-50/70 text-amber-800 text-[10px] min-w-[60px]">
                          LUNCH
                          <div className="text-[9px] font-normal text-amber-600">30 min</div>
                        </th>
                      )}
                    </React.Fragment>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {DAYS_OF_WEEK.map((day) => (
                <tr key={day} className="hover:bg-slate-50/40 transition-colors">
                  {/* Day Label Cell */}
                  <td className="py-3 px-3 font-bold text-slate-900 bg-slate-50/60 border-r border-slate-200 text-center text-xs">
                    {day}
                  </td>

                  {/* Period Cells */}
                  {instructionalPeriods.map((periodNum) => {
                    const entry = getSlotEntry(day, periodNum);

                    return (
                      <React.Fragment key={periodNum}>
                        <td className="p-1.5 border-r border-slate-200 align-top">
                          {entry ? (
                            <div className="p-2 rounded-lg bg-blue-50/60 border border-blue-200/80 hover:border-blue-400 group transition-all relative">
                              <div className="flex items-center justify-between">
                                <span className="font-extrabold text-xs text-blue-900 truncate">
                                  {entry.subjectName}
                                </span>
                                <span className="text-[10px] font-bold px-1 rounded bg-blue-200/60 text-blue-800">
                                  {entry.subjectCode}
                                </span>
                              </div>

                              <div className="text-[11px] text-slate-600 font-medium truncate mt-1 flex items-center gap-1">
                                <UserCheck className="h-3 w-3 text-slate-400 shrink-0" />
                                <span className="truncate">{entry.teacherName}</span>
                              </div>

                              <div className="text-[10px] text-slate-500 font-medium truncate mt-0.5 flex items-center gap-1">
                                <MapPin className="h-2.5 w-2.5 text-slate-400 shrink-0" />
                                <span className="truncate">{entry.roomNumber}</span>
                              </div>

                              {/* Hover Edit / Delete Buttons */}
                              <div className="absolute top-1 right-1 hidden group-hover:flex items-center gap-1 bg-white/90 p-0.5 rounded shadow-2xs">
                                <button
                                  onClick={() => handleOpenSlotModal(day, periodNum, entry)}
                                  className="p-1 hover:text-blue-600 text-slate-400"
                                  title="Edit Slot"
                                >
                                  <Edit2 className="h-3 w-3" />
                                </button>
                                <button
                                  onClick={() => handleDeleteSlot(entry.id)}
                                  className="p-1 hover:text-rose-600 text-slate-400"
                                  title="Clear Slot"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              onClick={() => handleOpenSlotModal(day, periodNum)}
                              className="w-full h-18 rounded-lg border-2 border-dashed border-slate-200 hover:border-blue-400 hover:bg-blue-50/30 flex flex-col items-center justify-center text-slate-400 hover:text-blue-600 transition-all text-center p-2"
                            >
                              <Plus className="h-3.5 w-3.5 mb-1 opacity-70" />
                              <span className="text-[10px] font-semibold">Assign</span>
                            </button>
                          )}
                        </td>

                        {/* Lunch Recess Column on same row */}
                        {periodNum === 4 && (
                          <td className="bg-amber-50/40 border-r border-slate-200 text-center py-2 px-1">
                            <span className="text-[10px] font-bold text-amber-700/80 rotate-180 writing-vertical-lr select-none">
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
      </Card>

      {/* EDIT / CREATE TIMETABLE SLOT MODAL */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={
          editingSlot
            ? `Edit Slot: ${slotDay} — Period ${slotPeriod}`
            : `Assign Slot: ${slotDay} — Period ${slotPeriod}`
        }
      >
        <form onSubmit={handleSaveSlot} className="space-y-4">
          {slotConflictWarning && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
              <p className="text-xs font-semibold text-rose-800 leading-tight">
                {slotConflictWarning}
              </p>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Subject</label>
            <select
              value={slotSubjectId}
              onChange={(e) => {
                setSlotSubjectId(e.target.value);
                setSlotConflictWarning(null);
              }}
              className="w-full h-10 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              required
            >
              {MOCK_SUBJECTS.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name} ({sub.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Faculty / Teacher</label>
            <select
              value={slotTeacherId}
              onChange={(e) => {
                setSlotTeacherId(e.target.value);
                setSlotConflictWarning(null);
              }}
              className="w-full h-10 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              required
            >
              {teachingStaff.map((teacher) => (
                <option key={teacher.id} value={teacher.id}>
                  {teacher.fullName} ({teacher.designation} — {teacher.department})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Room / Laboratory</label>
            <select
              value={slotRoom}
              onChange={(e) => {
                setSlotRoom(e.target.value);
                setSlotConflictWarning(null);
              }}
              className="w-full h-10 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              required
            >
              <option value="Room 101">Room 101 (Secondary Wing)</option>
              <option value="Room 204">Room 204 (Class 11 A)</option>
              <option value="Physics Lab Annex (Room 204)">Physics Lab Annex (Room 204)</option>
              <option value="Tech Lab 3">Tech Lab 3 (AI & Robotics)</option>
              <option value="Bio Lab">Bio Lab (Senior Wing)</option>
              <option value="Math Lab">Math Lab (1st Floor)</option>
              <option value="Central Library">Central Library</option>
              <option value="Sports Complex">Sports Complex</option>
            </select>
          </div>

          <div className="flex justify-between items-center pt-3 border-t border-slate-100">
            {editingSlot ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-200"
                onClick={() => {
                  handleDeleteSlot(editingSlot.id);
                  setIsModalOpen(false);
                }}
              >
                <Trash2 className="h-4 w-4 mr-1" /> Delete Slot
              </Button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                <Check className="h-4 w-4 mr-1.5" /> Save Slot
              </Button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};

