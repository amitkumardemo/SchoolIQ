"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Search,
  CheckCircle2,
  UserX,
  Save,
  Send,
  AlertCircle,
  Sparkles,
  Check,
  ScanLine,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { AttendanceNav } from "@/components/attendance/AttendanceNav";
import { MOCK_STUDENT_ATTENDANCE_LIST } from "@/data/attendance/mockData";
import { MOCK_CLASSES } from "@/data/academics/mockData";
import { StudentAttendanceEntry, AttendanceStatus } from "@/types/attendance";
import { getActiveAttendanceEntries } from "@/services/hardwareAttendanceStore";

export const StudentAttendanceView: React.FC = () => {
  // Filters
  const [selectedSession, setSelectedSession] = useState("2026-2027");
  const [selectedDate, setSelectedDate] = useState("2026-11-05");
  const [selectedClassId, setSelectedClassId] = useState("cls-10");
  const [selectedSection, setSelectedSection] = useState("A");
  const [selectedPeriod, setSelectedPeriod] = useState("Homeroom (Daily Roll Call)");
  const [searchQuery, setSearchQuery] = useState("");

  // Roster state with initial hardware sync
  const [roster, setRoster] = useState<StudentAttendanceEntry[]>(() => {
    if (typeof window !== "undefined") {
      const entries = getActiveAttendanceEntries();
      if (entries && entries.length > 0) {
        return MOCK_STUDENT_ATTENDANCE_LIST.map((item) => {
          const found = entries.find(
            (e) =>
              e.studentId === item.studentId ||
              e.admissionNo === item.admissionNo ||
              (e.rollNumber === item.rollNumber && e.className === item.className)
          );
          if (found) {
            return {
              ...item,
              status: found.status,
              checkInTime: found.checkInTime || item.checkInTime,
              isMarkedBiometric: found.isMarkedBiometric,
              punchSource: found.punchSource,
              remarks: found.remarks || item.remarks,
            };
          }
          return item;
        });
      }
    }
    return MOCK_STUDENT_ATTENDANCE_LIST;
  });
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  // Sync with Hardware Gate Kiosk (Posiflow T-6900 & Realtime Face punches)
  const syncHardwareAttendance = useCallback(() => {
    if (typeof window === "undefined") return;
    const entries = getActiveAttendanceEntries();
    if (!entries || entries.length === 0) return;

    setRoster((prev) => {
      return prev.map((item) => {
        const found = entries.find(
          (e) =>
            e.studentId === item.studentId ||
            e.admissionNo === item.admissionNo ||
            (e.rollNumber === item.rollNumber && e.className === item.className)
        );
        if (found) {
          return {
            ...item,
            status: found.status,
            checkInTime: found.checkInTime || item.checkInTime,
            isMarkedBiometric: found.isMarkedBiometric,
            punchSource: found.punchSource,
            remarks: found.remarks || item.remarks,
          };
        }
        return item;
      });
    });
  }, []);

  useEffect(() => {
    window.addEventListener("schooliq_attendance_punched", syncHardwareAttendance);
    return () => {
      window.removeEventListener("schooliq_attendance_punched", syncHardwareAttendance);
    };
  }, [syncHardwareAttendance]);

  // Active class details
  const activeClass = MOCK_CLASSES.find((c) => c.id === selectedClassId) || MOCK_CLASSES[0];

  // Filtered roster
  const filteredRoster = useMemo(() => {
    return roster.filter(
      (student) =>
        student.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        student.rollNumber.includes(searchQuery) ||
        student.admissionNo.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [roster, searchQuery]);

  // Attendance metrics summary for current section
  const summaryCounts = useMemo(() => {
    const present = roster.filter((r) => r.status === "Present").length;
    const absent = roster.filter((r) => r.status === "Absent").length;
    const late = roster.filter((r) => r.status === "Late").length;
    const halfDay = roster.filter((r) => r.status === "Half Day").length;
    const onLeave = roster.filter((r) => r.status === "On Leave").length;
    const total = roster.length;
    const presentRate = total > 0 ? Math.round(((present + late + halfDay) / total) * 100) : 0;
    return { present, absent, late, halfDay, onLeave, total, presentRate };
  }, [roster]);

  // Handle individual status change
  const handleStatusChange = (id: string, newStatus: AttendanceStatus) => {
    setRoster((prev) =>
      prev.map((student) =>
        student.id === id ? { ...student, status: newStatus } : student
      )
    );
    setHasUnsavedChanges(true);
    setIsSubmitted(false);
  };

  // Handle remarks change
  const handleRemarksChange = (id: string, remarks: string) => {
    setRoster((prev) =>
      prev.map((student) =>
        student.id === id ? { ...student, remarks } : student
      )
    );
    setHasUnsavedChanges(true);
  };

  // Bulk mark all present
  const handleBulkMarkPresent = () => {
    setRoster((prev) =>
      prev.map((student) => ({ ...student, status: "Present" as AttendanceStatus }))
    );
    setHasUnsavedChanges(true);
    setIsSubmitted(false);
  };

  // Bulk mark all absent
  const handleBulkMarkAbsent = () => {
    setRoster((prev) =>
      prev.map((student) => ({ ...student, status: "Absent" as AttendanceStatus }))
    );
    setHasUnsavedChanges(true);
    setIsSubmitted(false);
  };

  // Save Draft
  const handleSaveDraft = () => {
    setHasUnsavedChanges(false);
    alert("Draft attendance saved successfully. You can complete submission before 09:30 AM.");
  };

  // Submit Final Attendance
  const handleFinalSubmit = () => {
    setIsSubmitted(true);
    setHasUnsavedChanges(false);
    setShowConfirmModal(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Attendance"
        subtitle="Mark, verify, and lock daily class attendance with instant SMS alert integration and CBSE registers."
        badge={
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border shadow-2xs ${
              isSubmitted
                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                : "bg-blue-50 border-blue-200 text-blue-700"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {isSubmitted ? "Locked & Submitted for Today" : "Register Open"}
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/attendance/kiosk"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-50 text-teal-700 hover:bg-teal-100 border border-teal-200 text-xs font-bold transition-colors shadow-2xs"
            >
              <ScanLine className="h-4 w-4 text-[#00BFA6]" />
              <span>Gate Kiosk (Posiflow / Face)</span>
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={handleSaveDraft}
              disabled={!hasUnsavedChanges}
              className="text-xs font-bold"
            >
              <Save className="h-4 w-4 mr-1.5" /> Save Draft
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setShowConfirmModal(true)}
              className="text-xs font-bold bg-emerald-600 hover:bg-emerald-700"
            >
              <Send className="h-4 w-4 mr-1.5" /> Submit &amp; Lock Attendance
            </Button>
          </div>
        }
      />

      {/* Sub Navigation */}
      <AttendanceNav />

      {/* Unsaved changes banner */}
      {hasUnsavedChanges && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between text-xs text-amber-900 shadow-2xs">
          <div className="flex items-center gap-2 font-bold">
            <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
            <span>Unsaved Changes Detected: You have modified student statuses. Don&apos;t forget to submit!</span>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setShowConfirmModal(true)}
            className="h-7 text-xs bg-amber-600 hover:bg-amber-700"
          >
            Submit Now
          </Button>
        </div>
      )}

      {/* Control Bar: Session, Date, Class, Section, Period */}
      <Card className="border-slate-200 shadow-2xs">
        <CardContent className="p-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 w-full md:w-auto flex-1">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                Session
              </label>
              <select
                value={selectedSession}
                onChange={(e) => setSelectedSession(e.target.value)}
                className="w-full h-9 px-2 text-xs font-bold rounded-lg border border-slate-200 bg-white"
              >
                <option value="2026-2027">2026-2027</option>
                <option value="2025-2026">2025-2026</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                Date
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full h-9 px-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                Class
              </label>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="w-full h-9 px-2 text-xs font-bold rounded-lg border border-slate-200 bg-white text-blue-700"
              >
                {MOCK_CLASSES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                Section
              </label>
              <select
                value={selectedSection}
                onChange={(e) => setSelectedSection(e.target.value)}
                className="w-full h-9 px-2 text-xs font-bold rounded-lg border border-slate-200 bg-white text-blue-700"
              >
                {(activeClass?.sections || []).map((sec) => (
                  <option key={sec.id} value={sec.name}>
                    Section {sec.name} ({sec.roomNumber})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                Period / Slot
              </label>
              <select
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value)}
                className="w-full h-9 px-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-800"
              >
                <option value="Homeroom (Daily Roll Call)">Homeroom (Daily Roll)</option>
                <option value="Period 1: Mathematics">Period 1: Mathematics</option>
                <option value="Period 2: Physics">Period 2: Physics</option>
                <option value="Period 3: English">Period 3: English</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto justify-end border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleBulkMarkPresent}
              className="text-xs font-bold text-emerald-700 border-emerald-200 bg-emerald-50 hover:bg-emerald-100"
            >
              <Check className="h-3.5 w-3.5 mr-1" /> Mark All Present
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleBulkMarkAbsent}
              className="text-xs font-bold text-rose-700 border-rose-200 bg-rose-50 hover:bg-rose-100"
            >
              <UserX className="h-3.5 w-3.5 mr-1" /> Mark All Absent
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Live Counter Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
        <div className="text-center p-2 bg-white rounded-lg border border-slate-100 shadow-2xs">
          <p className="text-[10px] font-bold text-slate-400 uppercase">Enrolled Roster</p>
          <p className="text-lg font-black text-slate-900">{summaryCounts.total}</p>
        </div>
        <div className="text-center p-2 bg-white rounded-lg border border-slate-100 shadow-2xs">
          <p className="text-[10px] font-bold text-emerald-600 uppercase">Present</p>
          <p className="text-lg font-black text-emerald-600">{summaryCounts.present}</p>
        </div>
        <div className="text-center p-2 bg-white rounded-lg border border-slate-100 shadow-2xs">
          <p className="text-[10px] font-bold text-rose-600 uppercase">Absent</p>
          <p className="text-lg font-black text-rose-600">{summaryCounts.absent}</p>
        </div>
        <div className="text-center p-2 bg-white rounded-lg border border-slate-100 shadow-2xs">
          <p className="text-[10px] font-bold text-amber-600 uppercase">Late Entry</p>
          <p className="text-lg font-black text-amber-600">{summaryCounts.late}</p>
        </div>
        <div className="text-center p-2 bg-white rounded-lg border border-slate-100 shadow-2xs">
          <p className="text-[10px] font-bold text-blue-600 uppercase">On Leave</p>
          <p className="text-lg font-black text-blue-600">{summaryCounts.onLeave}</p>
        </div>
        <div className="text-center p-2 bg-white rounded-lg border border-slate-100 shadow-2xs">
          <p className="text-[10px] font-bold text-purple-600 uppercase">Daily Rate</p>
          <p className="text-lg font-black text-purple-600">{summaryCounts.presentRate}%</p>
        </div>
      </div>

      {/* Student Attendance Matrix Table */}
      <Card className="border-slate-200 overflow-hidden shadow-xs">
        <CardHeader className="p-4 border-b border-slate-200 bg-white flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CardTitle className="text-sm font-bold text-slate-900">
              {activeClass?.name || "Class"} — Section {selectedSection} Attendance Register
            </CardTitle>
            <span className="text-xs text-slate-400">({filteredRoster.length} students)</span>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search roll, name, or Adm No..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-8 pl-8 pr-3 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-3 w-16 text-center">Roll #</th>
                  <th className="py-3 px-4">Student Profile</th>
                  <th className="py-3 px-3">Admission No</th>
                  <th className="py-3 px-4 text-center">Attendance Status</th>
                  <th className="py-3 px-3">Check-In</th>
                  <th className="py-3 px-4">Teacher Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRoster.map((student) => {
                  return (
                    <tr
                      key={student.id}
                      className={`hover:bg-slate-50/70 transition-colors ${
                        student.status === "Absent"
                          ? "bg-rose-50/20"
                          : student.status === "Late"
                          ? "bg-amber-50/20"
                          : ""
                      }`}
                    >
                      {/* Roll Number */}
                      <td className="py-3 px-3 text-center font-bold text-slate-900 bg-slate-50/30">
                        {student.rollNumber}
                      </td>

                      {/* Student Name */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs shrink-0">
                            {student.studentName.charAt(0)}
                          </div>
                          <div>
                            <p className="font-bold text-slate-900">{student.studentName}</p>
                            <p className="text-[10px] text-slate-400">
                              {student.className}-{student.sectionName}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Admission Number */}
                      <td className="py-3 px-3 font-semibold text-slate-600">
                        {student.admissionNo}
                      </td>

                      {/* Status Marking Buttons */}
                      <td className="py-3 px-4">
                        <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 gap-0.5 justify-center">
                          {(["Present", "Absent", "Late", "Half Day", "On Leave"] as AttendanceStatus[]).map(
                            (st) => {
                              const isSelected = student.status === st;
                              return (
                                <button
                                  type="button"
                                  key={st}
                                  onClick={() => handleStatusChange(student.id, st)}
                                  className={`px-2 py-1 text-[11px] font-bold rounded-md transition-all cursor-pointer ${
                                    isSelected
                                      ? st === "Present"
                                        ? "bg-emerald-600 text-white shadow-xs"
                                        : st === "Absent"
                                        ? "bg-rose-600 text-white shadow-xs"
                                        : st === "Late"
                                        ? "bg-amber-500 text-white shadow-xs"
                                        : st === "Half Day"
                                        ? "bg-purple-600 text-white shadow-xs"
                                        : "bg-blue-600 text-white shadow-xs"
                                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                                  }`}
                                >
                                  {st === "Present"
                                    ? "P"
                                    : st === "Absent"
                                    ? "A"
                                    : st === "Late"
                                    ? "L"
                                    : st === "Half Day"
                                    ? "HD"
                                    : "OL"}
                                </button>
                              );
                            }
                          )}
                        </div>
                      </td>

                      {/* Check-In Time & Hardware Source */}
                      <td className="py-3 px-3 text-slate-700">
                        <div className="font-mono text-xs font-semibold">
                          {student.checkInTime || "—"}
                        </div>
                        {student.isMarkedBiometric && (
                          <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded text-[9.5px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
                            {student.punchSource === "POSIFLOW_T6900_QR"
                              ? "Posiflow QR"
                              : student.punchSource === "REALTIME_304MINI_FACE"
                              ? "Realtime Face"
                              : "Gate RFID"}
                          </span>
                        )}
                      </td>

                      {/* Remarks Input */}
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          placeholder="Optional notes or gate pass..."
                          value={student.remarks || ""}
                          onChange={(e) => handleRemarksChange(student.id, e.target.value)}
                          className="w-full h-7 px-2 text-xs rounded border border-slate-200 bg-white focus:outline-hidden focus:border-blue-400 text-slate-800"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* CONFIRMATION MODAL */}
      <Modal
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        title="Confirm & Submit Attendance Register"
      >
        <div className="space-y-4 py-2">
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-xs font-bold text-slate-900">
                Confirm Daily Submission for {activeClass?.name || "Class"} - Section {selectedSection}
              </h4>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Submitting will synchronize attendance with parent mobile applications and trigger
                automated absence notifications.
              </p>
            </div>
          </div>

          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Total Enrolled:</span>
              <span className="font-bold text-slate-900">{summaryCounts.total}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-emerald-700 font-semibold">Total Present:</span>
              <span className="font-bold text-emerald-700">{summaryCounts.present}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-rose-700 font-semibold">Total Absent:</span>
              <span className="font-bold text-rose-700">{summaryCounts.absent}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-amber-700 font-semibold">Late Arrivals:</span>
              <span className="font-bold text-amber-700">{summaryCounts.late}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-blue-700 font-semibold">Approved Leaves:</span>
              <span className="font-bold text-blue-700">{summaryCounts.onLeave}</span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowConfirmModal(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleFinalSubmit}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              <Check className="h-4 w-4 mr-1.5" /> Lock &amp; Confirm Submission
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

