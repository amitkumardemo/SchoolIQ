/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import {
  CalendarDays,
  Printer,
  Download,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { StaffNav } from "@/components/staff/StaffNav";
import { MOCK_EMPLOYEES, MOCK_TIMETABLE_SLOTS, MOCK_DEPARTMENTS } from "@/data/staff/mockData";

export const TeacherTimetableView: React.FC = () => {
  const searchParams = useSearchParams();
  const initialTeacherParam = searchParams?.get("teacher") || "EMP-0101";

  const [selectedTeacherId, setSelectedTeacherId] = useState(initialTeacherParam);
  const [selectedDept, setSelectedDept] = useState("all");

  const teachers = useMemo(
    () => MOCK_EMPLOYEES.filter((e) => e.category === "Teaching"),
    []
  );

  const selectedTeacher =
    teachers.find((t) => t.id === selectedTeacherId) || teachers[0];

  if (!selectedTeacher) {
    return (
      <div className="space-y-6">
        <StaffNav />
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
          No teaching staff or timetable records found in the backend database yet.
        </div>
      </div>
    );
  }

  const slots = MOCK_TIMETABLE_SLOTS[selectedTeacher.id] || [];

  const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
  const PERIODS = [1, 2, 3, 4, 5, 6, 7, 8];

  const PERIOD_TIMINGS: Record<number, string> = {
    1: "08:30 - 09:15 AM",
    2: "09:15 - 10:00 AM",
    3: "10:15 - 11:00 AM",
    4: "11:00 - 11:45 AM",
    5: "12:15 - 01:00 PM",
    6: "01:00 - 01:45 PM",
    7: "01:45 - 02:30 PM",
    8: "02:30 - 03:15 PM",
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title="Teacher Timetable & Master Schedule"
        subtitle="Individual educator schedules, class room allocations, and free-period supervision planning."
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold">
            <CalendarDays className="h-3.5 w-3.5" /> Session 2026-27 Active Term
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Print Timetable"
              onClick={handlePrint}
              leftIcon={<Printer className="h-4 w-4" />}
            />
            <Button
              variant="primary"
              size="sm"
              iconOnly
              tooltip="Export PDF"
              onClick={() => alert(`Timetable export generated for ${selectedTeacher.fullName}`)}
              leftIcon={<Download className="h-4 w-4" />}
            />
          </div>
        }
      />

      <StaffNav />

      {/* Teacher Selector Card */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4 w-full md:w-auto">
          {/* Teacher Dropdown */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">Faculty:</span>
            <select
              value={selectedTeacher.id}
              onChange={(e) => setSelectedTeacherId(e.target.value)}
              className="py-1.5 px-3 text-xs rounded-lg border border-slate-200 bg-white font-bold text-deep-navy focus:ring-2 focus:ring-blue-100 min-w-64"
            >
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fullName} ({t.id} — {t.department})
                </option>
              ))}
            </select>
          </div>

          {/* Department Filter */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Dept:</span>
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="py-1.5 px-3 text-xs rounded-lg border border-slate-200 bg-white text-slate-700"
            >
              <option value="all">All Departments</option>
              {MOCK_DEPARTMENTS.filter((d) => d.category === "Teaching").map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Teacher Quick Pill */}
        <div className="flex items-center gap-3">
          <img
            src={selectedTeacher.avatarUrl}
            alt={selectedTeacher.fullName}
            className="w-9 h-9 rounded-full object-cover border border-slate-200"
          />
          <div className="text-right md:text-left">
            <div className="text-xs font-bold text-deep-navy">{selectedTeacher.fullName}</div>
            <div className="text-[11px] text-slate-500">
              {selectedTeacher.designation} • {selectedTeacher.weeklyTeachingHours || 24} Periods/Week
            </div>
          </div>
        </div>
      </div>

      {/* Timetable Grid */}
      <Card className="shadow-2xs border-slate-200 overflow-hidden">
        <CardHeader className="bg-slate-50/60 border-b pb-3">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm font-bold text-deep-navy">
                Weekly Class Schedule: {selectedTeacher.fullName} ({selectedTeacher.id})
              </CardTitle>
              <p className="text-xs text-slate-500">
                8 periods per day, 45 minutes duration with lunch break between Period 4 and 5.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-semibold border border-blue-200 text-[11px]">
                <span className="w-2 h-2 rounded-full bg-blue-600" /> Teaching Class
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold border border-slate-200 text-[11px]">
                <span className="w-2 h-2 rounded-full bg-slate-400" /> Free Period
              </span>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-center border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-500 font-semibold uppercase text-[11px] border-b">
                  <th className="py-3 px-3 text-left w-24 sticky left-0 bg-slate-50">Day</th>
                  {PERIODS.map((p) => (
                    <React.Fragment key={p}>
                      <th className="py-3 px-2 min-w-[130px]">
                        <div>P{p}</div>
                        <div className="text-[9px] font-mono text-slate-400 font-normal">
                          {PERIOD_TIMINGS[p]}
                        </div>
                      </th>
                      {p === 4 && (
                        <th className="py-3 px-2 bg-amber-50/60 text-amber-800 text-[10px] font-bold w-16">
                          LUNCH
                        </th>
                      )}
                    </React.Fragment>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {DAYS.map((day) => {
                  const daySlots = slots.filter((s) => s.day === day);

                  return (
                    <tr key={day} className="hover:bg-slate-50/40 transition-colors">
                      {/* Day Label */}
                      <td className="py-3 px-3 font-bold text-deep-navy text-left sticky left-0 bg-white border-r">
                        {day}
                      </td>

                      {/* Periods 1 to 8 */}
                      {PERIODS.map((periodNum) => {
                        const slot = daySlots.find((s) => s.periodNumber === periodNum);

                        return (
                          <React.Fragment key={periodNum}>
                            <td className="p-1.5 align-top">
                              {slot ? (
                                slot.isFreePeriod ? (
                                  <div className="h-20 p-2 rounded-lg border border-dashed border-slate-200 bg-slate-50/50 flex flex-col items-center justify-center text-slate-400 text-center">
                                    <span className="text-[11px] font-semibold">Free Period</span>
                                    <span className="text-[9px] mt-0.5 line-clamp-1 italic text-slate-400">
                                      {slot.notes || "Lesson Prep"}
                                    </span>
                                  </div>
                                ) : (
                                  <div className="h-20 p-2 rounded-lg border border-blue-200 bg-blue-50/50 hover:bg-blue-50 hover:shadow-2xs transition-all flex flex-col justify-between text-left">
                                    <div>
                                      <div className="font-bold text-blue-900 text-[11px] flex items-center justify-between">
                                        <span>{slot.class}-{slot.section}</span>
                                        <span className="text-[9px] font-mono px-1 rounded bg-blue-100 text-blue-800">
                                          {slot.room}
                                        </span>
                                      </div>
                                      <div className="text-xs font-semibold text-deep-navy mt-1 truncate">
                                        {slot.subject}
                                      </div>
                                    </div>
                                    <div className="text-[9px] text-blue-600 font-medium">
                                      {selectedTeacher.department.split(" ")[2] || "Academic"}
                                    </div>
                                  </div>
                                )
                              ) : (
                                <div className="h-20 p-2 rounded-lg border border-slate-100 bg-slate-50/20 flex items-center justify-center text-slate-300">
                                  —
                                </div>
                              )}
                            </td>

                            {/* Lunch Break Column */}
                            {periodNum === 4 && (
                              <td className="bg-amber-50/40 border-x border-amber-100 text-amber-700 text-[10px] font-bold p-1 align-middle">
                                <div className="writing-vertical text-center rotate-180 transform">
                                  Break
                                </div>
                              </td>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Substitute Teacher Suggestion Widget */}
      <Card className="shadow-2xs border-slate-200 bg-linear-to-r from-blue-50/40 to-white">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-electric-blue" />
            <CardTitle className="text-sm font-bold text-deep-navy">
              AI Substitute Faculty Suggestions
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="text-xs text-slate-600 space-y-2">
          <p>
            If <strong>{selectedTeacher.fullName}</strong> is on approved leave, SchoolIQ automatically identifies qualified subject peers with free periods during the same time slots.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
            <div className="p-2.5 rounded-lg bg-white border border-slate-200 shadow-2xs">
              <div className="font-bold text-deep-navy">Mrs. Shalini Saxena (TGT Science)</div>
              <div className="text-[11px] text-slate-500">Free Periods on Mon P3, P6, P8</div>
              <span className="mt-1 inline-block text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                Eligible for Class 11-A Physics Lab
              </span>
            </div>
            <div className="p-2.5 rounded-lg bg-white border border-slate-200 shadow-2xs">
              <div className="font-bold text-deep-navy">Er. Ananya Sen (PGT AI & CS)</div>
              <div className="text-[11px] text-slate-500">Free Periods on Tue P4, P6, P8</div>
              <span className="mt-1 inline-block text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                Eligible for Class 12-B Practical
              </span>
            </div>
            <div className="p-2.5 rounded-lg bg-white border border-slate-200 shadow-2xs">
              <div className="font-bold text-deep-navy">Mr. Mohit Verma (Senior Lab In-charge)</div>
              <div className="text-[11px] text-slate-500">Available all mornings for Lab setups</div>
              <span className="mt-1 inline-block text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                Lab Apparatus Supervision
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
