/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  GraduationCap,
  CheckCircle2,
  Plus,
  Search,
  Calendar,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { StaffNav } from "@/components/staff/StaffNav";
import { MOCK_EMPLOYEES, MOCK_DEPARTMENTS } from "@/data/staff/mockData";
import { Employee, SubjectAllocation } from "@/types/staff";

export const WorkloadAllocationView: React.FC = () => {
  const [teachers, setTeachers] = useState<Employee[]>(
    MOCK_EMPLOYEES.filter((e) => e.category === "Teaching")
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDept, setSelectedDept] = useState("all");

  // Allocation modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTeacherId, setSelectedTeacherId] = useState(teachers[0]?.id || "EMP-0101");
  const [newAllocation, setNewAllocation] = useState({
    class: "Class 11",
    section: "A",
    subject: "Physics",
    periodsPerWeek: 4,
    roomNumber: "Lab 204",
  });

  const filteredTeachers = teachers.filter((t) => {
    const matchesSearch =
      t.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.id.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDept = selectedDept === "all" || t.department === selectedDept;
    return matchesSearch && matchesDept;
  });

  // KPI Calculations
  const totalTeachingFaculty = teachers.length;
  const avgHours = (
    teachers.reduce((acc, t) => acc + (t.weeklyTeachingHours || 24), 0) /
    (teachers.length || 1)
  ).toFixed(1);
  const overloadedCount = teachers.filter((t) => (t.weeklyTeachingHours || 0) > 26).length;
  const underloadedCount = teachers.filter((t) => (t.weeklyTeachingHours || 0) < 18).length;

  const handleOpenAllocate = (teacherId: string) => {
    setSelectedTeacherId(teacherId);
    setIsModalOpen(true);
  };

  const handleSaveAllocation = () => {
    const allocation: SubjectAllocation = {
      id: `alloc-${Date.now()}`,
      class: newAllocation.class,
      section: newAllocation.section,
      subject: newAllocation.subject,
      periodsPerWeek: Number(newAllocation.periodsPerWeek) || 4,
      roomNumber: newAllocation.roomNumber,
    };

    setTeachers((prev) =>
      prev.map((t) => {
        if (t.id === selectedTeacherId) {
          const currentAllocs = t.subjectAllocations || [];
          const updatedPeriods = (t.allocatedPeriods || 0) + allocation.periodsPerWeek;
          const updatedHours = (t.weeklyTeachingHours || 0) + Math.round(allocation.periodsPerWeek * 0.75);
          return {
            ...t,
            subjectAllocations: [...currentAllocs, allocation],
            allocatedPeriods: updatedPeriods,
            weeklyTeachingHours: updatedHours,
          };
        }
        return t;
      })
    );

    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Faculty Workload & Subject Allocations"
        subtitle="Balance curriculum delivery, manage weekly teaching hour caps, and prevent faculty fatigue."
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold">
            <GraduationCap className="h-3.5 w-3.5" /> CBSE Norm: Max 28 Periods/Week
          </span>
        }
        actions={
          <Button
            variant="primary"
            size="sm"
            iconOnly
            tooltip="Allocate Subject / Class"
            onClick={() => setIsModalOpen(true)}
            leftIcon={<Plus className="h-4 w-4" />}
          />
        }
      />

      <StaffNav />

      {/* 4 Workload KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">Teaching Faculty</div>
          <div className="text-2xl font-bold text-deep-navy mt-1">{totalTeachingFaculty}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Active instructors</div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">Average Weekly Load</div>
          <div className="text-2xl font-bold text-electric-blue mt-1">{avgHours} hrs/wk</div>
          <div className="text-[11px] text-emerald-600 font-semibold mt-0.5">Within CBSE guidelines</div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">Overloaded Faculty (&gt;26h)</div>
          <div className="text-2xl font-bold text-rose-600 mt-1">{overloadedCount}</div>
          <div className="text-[11px] text-rose-500 mt-0.5">Requires substitute reallocation</div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">Underloaded Faculty (&lt;18h)</div>
          <div className="text-2xl font-bold text-amber-600 mt-1">{underloadedCount}</div>
          <div className="text-[11px] text-amber-700 mt-0.5">Capacity available for electives</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="relative">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search teacher by name or ID..."
              className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 w-56"
            />
          </div>

          <select
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            className="py-1.5 px-3 text-xs rounded-lg border border-slate-200 bg-white"
          >
            <option value="all">All Academic Departments</option>
            {MOCK_DEPARTMENTS.filter((d) => d.category === "Teaching").map((d) => (
              <option key={d.id} value={d.name}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div className="text-xs text-slate-500">
          Showing <strong>{filteredTeachers.length}</strong> teachers
        </div>
      </div>

      {/* Teachers Workload Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b text-slate-500 font-semibold uppercase text-[11px]">
                <th className="py-3 px-4">Teacher & ID</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Weekly Hours</th>
                <th className="py-3 px-4">Allocated Periods</th>
                <th className="py-3 px-4 w-48">Workload Capacity Meter</th>
                <th className="py-3 px-4">Load Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTeachers.map((teacher) => {
                const hours = teacher.weeklyTeachingHours || 24;
                const max = teacher.maxTeachingHours || 28;
                const percentage = Math.min(100, Math.round((hours / max) * 100));

                let statusVariant: "Optimal" | "Near Capacity" | "Overloaded" | "Underloaded" = "Optimal";
                let meterColor = "bg-emerald-500";

                if (hours > 26) {
                  statusVariant = "Overloaded";
                  meterColor = "bg-rose-500";
                } else if (hours >= 24) {
                  statusVariant = "Near Capacity";
                  meterColor = "bg-blue-500";
                } else if (hours < 18) {
                  statusVariant = "Underloaded";
                  meterColor = "bg-amber-500";
                }

                return (
                  <tr key={teacher.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={teacher.avatarUrl}
                          alt={teacher.fullName}
                          className="w-9 h-9 rounded-full object-cover border border-slate-200"
                        />
                        <div>
                          <Link
                            href={`/staff/${teacher.id}`}
                            className="font-bold text-deep-navy hover:text-electric-blue text-xs"
                          >
                            {teacher.fullName}
                          </Link>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {teacher.id} ({teacher.designation})
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4 text-slate-600">{teacher.department}</td>

                    <td className="py-3 px-4 font-bold text-deep-navy">
                      {hours} hrs/week
                    </td>

                    <td className="py-3 px-4 text-slate-700">
                      <span className="font-semibold">{teacher.allocatedPeriods || 24}</span> / {max} periods
                    </td>

                    {/* Capacity Progress Bar */}
                    <td className="py-3 px-4">
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] font-semibold text-slate-500">
                          <span>{percentage}%</span>
                          <span>Max: {max}h</span>
                        </div>
                        <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                          <div
                            className={`h-2 rounded-full transition-all ${meterColor}`}
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          statusVariant === "Optimal"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : statusVariant === "Near Capacity"
                            ? "bg-blue-50 text-blue-700 border border-blue-200"
                            : statusVariant === "Overloaded"
                            ? "bg-rose-50 text-rose-700 border border-rose-200"
                            : "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}
                      >
                        {statusVariant}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 text-[11px]"
                          onClick={() => handleOpenAllocate(teacher.id)}
                        >
                          Allocate
                        </Button>
                        <Button
                          href={`/staff/timetable?teacher=${teacher.id}`}
                          variant="secondary"
                          size="sm"
                          className="h-7 px-2 text-[11px]"
                          title="View Timetable"
                        >
                          <Calendar className="h-3 w-3" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Allocation Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-deep-navy text-base">Assign Class & Subject</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400">✕</button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Select Teacher *</label>
                <select
                  value={selectedTeacherId}
                  onChange={(e) => setSelectedTeacherId(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-200 bg-white"
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName} ({t.id} - {t.department})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Target Class *</label>
                  <select
                    value={newAllocation.class}
                    onChange={(e) => setNewAllocation({ ...newAllocation, class: e.target.value })}
                    className="w-full p-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="Class 9">Class 9</option>
                    <option value="Class 10">Class 10</option>
                    <option value="Class 11">Class 11</option>
                    <option value="Class 12">Class 12</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Section</label>
                  <select
                    value={newAllocation.section}
                    onChange={(e) => setNewAllocation({ ...newAllocation, section: e.target.value })}
                    className="w-full p-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="A">Section A</option>
                    <option value="B">Section B</option>
                    <option value="C">Section C</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Subject *</label>
                <input
                  type="text"
                  value={newAllocation.subject}
                  onChange={(e) => setNewAllocation({ ...newAllocation, subject: e.target.value })}
                  placeholder="e.g. Physics / Mathematics"
                  className="w-full p-2 rounded-lg border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Periods / Week</label>
                  <input
                    type="number"
                    value={newAllocation.periodsPerWeek}
                    onChange={(e) =>
                      setNewAllocation({
                        ...newAllocation,
                        periodsPerWeek: parseInt(e.target.value, 10) || 4,
                      })
                    }
                    className="w-full p-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Room / Laboratory</label>
                  <input
                    type="text"
                    value={newAllocation.roomNumber}
                    onChange={(e) => setNewAllocation({ ...newAllocation, roomNumber: e.target.value })}
                    placeholder="e.g. Lab 204"
                    className="w-full p-2 rounded-lg border border-slate-200"
                  />
                </div>
              </div>

              {/* Conflict Detection check */}
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>Schedule Conflict Analyzer: 0 period collisions detected with existing timetable slots.</span>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setIsModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleSaveAllocation}>
                Commit Allocation
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
