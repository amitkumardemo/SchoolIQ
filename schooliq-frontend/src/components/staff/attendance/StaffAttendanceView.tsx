/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Search,
  Save,
  Download,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { StaffNav } from "@/components/staff/StaffNav";
import { MOCK_EMPLOYEES, MOCK_DEPARTMENTS, MOCK_ATTENDANCE_TODAY } from "@/data/staff/mockData";
import { AttendanceStatus } from "@/types/staff";

export const StaffAttendanceView: React.FC = () => {
  const [selectedDate, setSelectedDate] = useState("2026-11-04");
  const [selectedDepartment, setSelectedDepartment] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"daily" | "monthly">("daily");

  type AttendanceEntry = {
    status: AttendanceStatus;
    checkIn: string;
    checkOut: string;
    remarks: string;
  };

  // Local Attendance State per employee
  const [attendanceState, setAttendanceState] = useState<Record<string, AttendanceEntry>>(() => {
    const init: Record<string, AttendanceEntry> = {};
    MOCK_EMPLOYEES.forEach((emp) => {
      const existing = MOCK_ATTENDANCE_TODAY.find((a) => a.employeeId === emp.id);
      init[emp.id] = {
        status: existing ? existing.status : emp.status === "On Leave" ? "On Leave" : "Present",
        checkIn: existing?.checkIn || "08:15 AM",
        checkOut: existing?.checkOut || "03:45 PM",
        remarks: existing?.remarks || "",
      };
    });
    return init;
  });

  const [hasSaved, setHasSaved] = useState(false);

  // Status Counts
  const counts = {
    total: MOCK_EMPLOYEES.length,
    present: Object.values(attendanceState).filter((a) => a.status === "Present").length,
    absent: Object.values(attendanceState).filter((a) => a.status === "Absent").length,
    halfDay: Object.values(attendanceState).filter((a) => a.status === "Half-day").length,
    late: Object.values(attendanceState).filter((a) => a.status === "Late").length,
    onLeave: Object.values(attendanceState).filter((a) => a.status === "On Leave").length,
  };

  // Mark all present
  const handleMarkAllPresent = () => {
    setAttendanceState((prev) => {
      const updated = { ...prev };
      Object.keys(updated).forEach((id) => {
        if (updated[id].status !== "On Leave") {
          updated[id] = {
            ...updated[id],
            status: "Present",
            checkIn: "08:15 AM",
            checkOut: "03:45 PM",
          };
        }
      });
      return updated;
    });
    setHasSaved(false);
  };

  const handleStatusChange = (id: string, status: AttendanceStatus) => {
    setAttendanceState((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        status,
      },
    }));
    setHasSaved(false);
  };

  const handleSaveAttendance = () => {
    setHasSaved(true);
    setTimeout(() => setHasSaved(false), 3000);
  };

  const filteredEmployees = MOCK_EMPLOYEES.filter((emp) => {
    const matchesSearch =
      emp.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      emp.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      emp.code.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDept = selectedDepartment === "all" || emp.department === selectedDepartment;
    return matchesSearch && matchesDept;
  });

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Staff Attendance"
        actions={
          <div className="flex items-center gap-2">
            <div className="flex rounded-lg border border-slate-200 bg-white p-0.5">
              <button
                onClick={() => setViewMode("daily")}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                  viewMode === "daily" ? "bg-electric-blue text-white shadow-2xs font-bold" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Daily Register
              </button>
              <button
                onClick={() => setViewMode("monthly")}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                  viewMode === "monthly" ? "bg-electric-blue text-white shadow-2xs font-bold" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Monthly Matrix
              </button>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={handleSaveAttendance}
              leftIcon={<Save className="h-4 w-4" />}
            >
              {hasSaved ? "Saved Successfully!" : "Save Register"}
            </Button>
          </div>
        }
      />

      <StaffNav />

      {/* Date & Quick Status Bar */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-semibold text-slate-400 uppercase">Total Roster</span>
          <div className="text-xl font-bold text-deep-navy mt-0.5">{counts.total}</div>
        </div>
        <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-semibold text-emerald-600 uppercase">Present</span>
          <div className="text-xl font-bold text-emerald-600 mt-0.5">{counts.present}</div>
        </div>
        <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-semibold text-rose-600 uppercase">Absent</span>
          <div className="text-xl font-bold text-rose-600 mt-0.5">{counts.absent}</div>
        </div>
        <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-semibold text-amber-600 uppercase">Late Entry</span>
          <div className="text-xl font-bold text-amber-600 mt-0.5">{counts.late}</div>
        </div>
        <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-semibold text-blue-600 uppercase">Half-Day</span>
          <div className="text-xl font-bold text-blue-600 mt-0.5">{counts.halfDay}</div>
        </div>
        <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-semibold text-purple-600 uppercase">On Leave</span>
          <div className="text-xl font-bold text-purple-600 mt-0.5">{counts.onLeave}</div>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {/* Date Picker */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Date:</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="py-1.5 px-3 text-xs rounded-lg border border-slate-200 bg-white font-mono font-medium"
            />
          </div>

          {/* Department */}
          <select
            value={selectedDepartment}
            onChange={(e) => setSelectedDepartment(e.target.value)}
            className="py-1.5 px-3 text-xs rounded-lg border border-slate-200 bg-white"
          >
            <option value="all">All Departments</option>
            {MOCK_DEPARTMENTS.map((dept) => (
              <option key={dept.id} value={dept.name}>
                {dept.name}
              </option>
            ))}
          </select>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search faculty..."
              className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 w-44"
            />
          </div>
        </div>

        {/* Quick Mark All Present */}
        <div className="flex items-center gap-2 self-end md:self-auto">
          <button
            onClick={handleMarkAllPresent}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-all flex items-center gap-1.5"
          >
            <CheckCircle2 className="h-3.5 w-3.5" /> Mark All as Present
          </button>
        </div>
      </div>

      {/* DAILY VIEW TABLE */}
      {viewMode === "daily" && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[11px]">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4 text-center">Attendance Status</th>
                  <th className="py-3 px-4">Swipe In</th>
                  <th className="py-3 px-4">Swipe Out</th>
                  <th className="py-3 px-4">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEmployees.map((emp) => {
                  const att = attendanceState[emp.id] || {
                    status: "Present",
                    checkIn: "08:15 AM",
                    checkOut: "03:45 PM",
                    remarks: "",
                  };

                  return (
                    <tr key={emp.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={emp.avatarUrl}
                            alt={emp.fullName}
                            className="w-8 h-8 rounded-full object-cover border border-slate-200"
                          />
                          <div>
                            <div className="font-bold text-deep-navy">{emp.fullName}</div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              {emp.id} ({emp.designation})
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-slate-600">{emp.department}</td>

                      {/* Attendance Radio Pills */}
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-1">
                          {[
                            { key: "Present", label: "P", color: "bg-emerald-600 text-white" },
                            { key: "Absent", label: "A", color: "bg-rose-600 text-white" },
                            { key: "Half-day", label: "HD", color: "bg-blue-600 text-white" },
                            { key: "Late", label: "L", color: "bg-amber-600 text-white" },
                            { key: "On Leave", label: "OL", color: "bg-purple-600 text-white" },
                          ].map((item) => {
                            const isSelected = att.status === item.key;
                            return (
                              <button
                                key={item.key}
                                onClick={() => handleStatusChange(emp.id, item.key as AttendanceStatus)}
                                className={`w-7 h-7 rounded-md font-bold text-xs transition-all ${
                                  isSelected
                                    ? item.color + " shadow-2xs ring-2 ring-slate-300"
                                    : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                                }`}
                                title={item.key}
                              >
                                {item.label}
                              </button>
                            );
                          })}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <input
                          type="text"
                          value={att.checkIn}
                          onChange={(e) =>
                            setAttendanceState((prev) => ({
                              ...prev,
                              [emp.id]: { ...prev[emp.id], checkIn: e.target.value },
                            }))
                          }
                          className="w-20 p-1 text-[11px] rounded border border-slate-200 font-mono"
                        />
                      </td>

                      <td className="py-3 px-4">
                        <input
                          type="text"
                          value={att.checkOut}
                          onChange={(e) =>
                            setAttendanceState((prev) => ({
                              ...prev,
                              [emp.id]: { ...prev[emp.id], checkOut: e.target.value },
                            }))
                          }
                          className="w-20 p-1 text-[11px] rounded border border-slate-200 font-mono"
                        />
                      </td>

                      <td className="py-3 px-4">
                        <input
                          type="text"
                          value={att.remarks}
                          onChange={(e) =>
                            setAttendanceState((prev) => ({
                              ...prev,
                              [emp.id]: { ...prev[emp.id], remarks: e.target.value },
                            }))
                          }
                          placeholder="Optional note..."
                          className="w-full p-1 text-[11px] rounded border border-slate-200"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MONTHLY MATRIX PREVIEW */}
      {viewMode === "monthly" && (
        <Card className="shadow-2xs border-slate-200">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base font-bold text-deep-navy">Monthly Attendance Register — November 2026</CardTitle>
              <p className="text-xs text-slate-500">Day 1 through Day 30 compliance matrix</p>
            </div>
            <Button variant="outline" size="sm" iconOnly tooltip="Export Month CSV" leftIcon={<Download className="h-4 w-4" />} />
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto text-xs">
              <table className="w-full text-center border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b text-[10px] text-slate-500 font-bold">
                    <th className="text-left py-2 px-3 sticky left-0 bg-slate-50">Faculty Name</th>
                    {Array.from({ length: 15 }, (_, i) => (
                      <th key={i} className="py-2 px-1 w-7 font-mono">
                        {i + 1}
                      </th>
                    ))}
                    <th className="py-2 px-2 bg-slate-100">Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEmployees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-slate-50/50">
                      <td className="text-left py-2 px-3 font-semibold text-deep-navy sticky left-0 bg-white truncate max-w-[140px]">
                        {emp.fullName}
                      </td>
                      {Array.from({ length: 15 }, (_, i) => {
                        const day = i + 1;
                        const isSunday = day % 7 === 1;
                        const isLeave = emp.status === "On Leave" && day >= 3;
                        return (
                          <td key={i} className="py-2 px-1">
                            <span
                              className={`inline-block w-5 h-5 rounded text-[10px] font-bold leading-5 ${
                                isSunday
                                  ? "bg-slate-100 text-slate-400"
                                  : isLeave
                                  ? "bg-purple-100 text-purple-700"
                                  : "bg-emerald-100 text-emerald-700"
                              }`}
                            >
                              {isSunday ? "S" : isLeave ? "L" : "P"}
                            </span>
                          </td>
                        );
                      })}
                      <td className="py-2 px-2 font-bold text-emerald-700 bg-emerald-50/40">96.8%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
