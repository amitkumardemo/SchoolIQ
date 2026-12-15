"use client";

import React from "react";
import Link from "next/link";
import {
  Building2,
  BookOpen,
  CalendarDays,
  Sparkles,
  BookMarked,
  Users,
  Clock,
  TrendingUp,
  CheckCircle2,
  Calendar,
  Layers,
  ChevronRight,
  ShieldCheck,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { AcademicsNav } from "@/components/academics/AcademicsNav";
import {
  MOCK_ACADEMIC_METRICS,
  MOCK_CLASSES,
  MOCK_SYLLABUS_CHART_DATA,
  MOCK_BELL_PERIODS,
} from "@/data/academics/mockData";

export const AcademicDashboardView: React.FC = () => {
  const metrics = MOCK_ACADEMIC_METRICS;
  const recentClasses = MOCK_CLASSES.slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Top Page Header */}
      <PageHeader
        title="Academics"
        actions={
          <div className="flex items-center gap-2">
            <Button
              href="/academics/timetable"
              variant="primary"
              size="sm"
              leftIcon={<CalendarDays className="h-4 w-4" />}
            >
              Timetable Builder
            </Button>
            <Button
              href="/academics/classes"
              variant="outline"
              size="sm"
              leftIcon={<Building2 className="h-4 w-4" />}
            >
              Manage Classes
            </Button>
            <Button
              href="/academics/curriculum"
              variant="secondary"
              size="sm"
              leftIcon={<BookOpen className="h-4 w-4" />}
            >
              Curriculum Tracker
            </Button>
          </div>
        }
      />

      <AcademicsNav />

      {/* 8 Primary KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase">Grades</span>
            <Building2 className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-deep-navy">{metrics.totalClasses}</div>
          <div className="mt-1 text-[10px] text-slate-400 font-medium">Nursery to XII</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase">Sections</span>
            <Layers className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-indigo-900">{metrics.totalSections}</div>
          <div className="mt-1 text-[10px] text-indigo-600 font-semibold">Active Roster</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase">Students</span>
            <Users className="h-4 w-4 text-cyan-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-800">{metrics.totalStudentsEnrolled}</div>
          <div className="mt-1 text-[10px] text-cyan-700 font-medium">SIS Verified</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase">Subjects</span>
            <BookOpen className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-600">{metrics.totalSubjects}</div>
          <div className="mt-1 text-[10px] text-emerald-700 font-medium">Core & Electives</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase">Occupancy</span>
            <TrendingUp className="h-4 w-4 text-teal-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-teal-700">{metrics.averageClassOccupancyRate}%</div>
          <div className="mt-1 text-[10px] text-teal-600 font-medium">Optimal density</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase">Syllabus Done</span>
            <CheckCircle2 className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-blue-700">{metrics.syllabusCompletionRate}%</div>
          <div className="mt-1 text-[10px] text-emerald-600 font-semibold">+2.4% vs target</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase">Lesson Plans</span>
            <Sparkles className="h-4 w-4 text-purple-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-purple-700">{metrics.lessonPlansApprovedRate}%</div>
          <div className="mt-1 text-[10px] text-purple-600 font-medium">Approved by HOD</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase">Conflicts</span>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-600">{metrics.activeTimetableConflicts}</div>
          <div className="mt-1 text-[10px] text-emerald-700 font-semibold">Clean timetable</div>
        </div>
      </div>

      {/* Main Charts & Overview Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Syllabus Progress by Core Subject (2 cols) */}
        <Card className="lg:col-span-2 shadow-2xs border-slate-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-base font-bold text-deep-navy">
                Core Subject Syllabus Completion vs Benchmark (%)
              </CardTitle>
              <p className="text-xs text-slate-500">
                Current pacing for Term 1 Board & Mid-Term milestones
              </p>
            </div>
            <Link
              href="/academics/curriculum"
              className="text-xs text-electric-blue font-semibold hover:underline flex items-center gap-0.5"
            >
              Curriculum Hub <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full pt-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={MOCK_SYLLABUS_CHART_DATA} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="subject" tick={{ fontSize: 12, fill: "#64748B" }} axisLine={{ stroke: "#CBD5E1" }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: "#64748B" }} axisLine={{ stroke: "#CBD5E1" }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#081B4B",
                      borderColor: "#1E293B",
                      borderRadius: "0.5rem",
                      color: "#FFFFFF",
                      fontSize: "12px",
                    }}
                  />
                  <Legend />
                  <Bar dataKey="completed" name="Actual Completed (%)" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="target" name="Target Benchmark (%)" fill="#00CFE8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Daily Bell & Period Schedule Snapshot (1 col) */}
        <Card className="shadow-2xs border-slate-200">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold text-deep-navy">Today&apos;s Bell Schedule</CardTitle>
                <p className="text-xs text-slate-500">Main Campus Standard Timing</p>
              </div>
              <span className="p-1.5 rounded-lg bg-blue-50 text-electric-blue">
                <Clock className="h-4 w-4" />
              </span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1 text-xs">
              {MOCK_BELL_PERIODS.slice(0, 7).map((p, idx) => (
                <div
                  key={idx}
                  className={`p-2.5 rounded-lg border flex items-center justify-between ${
                    p.isBreak
                      ? "bg-amber-50/70 border-amber-200 text-amber-900 font-bold"
                      : "bg-slate-50 border-slate-200 text-slate-700"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-deep-navy">{p.label}</span>
                    {p.isBreak && (
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-200 text-amber-900 font-bold">
                        Break
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-slate-500 font-medium">
                    {p.startTime} - {p.endTime}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Secondary Row: Senior Wing Classes & Quick Shortcuts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Classes & Class Teachers (2 cols) */}
        <Card className="lg:col-span-2 shadow-2xs border-slate-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-base font-bold text-deep-navy">
                Senior Wing Sections & Assigned Mentors
              </CardTitle>
              <p className="text-xs text-slate-500">
                Single-identity faculty allocation from Staff & HR directory
              </p>
            </div>
            <Link
              href="/academics/classes"
              className="text-xs text-electric-blue font-semibold hover:underline flex items-center gap-0.5"
            >
              All Classes ({MOCK_CLASSES.length}) <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              {recentClasses.flatMap((c) =>
                c.sections.slice(0, 1).map((sec) => (
                  <div
                    key={sec.id}
                    className="p-3 rounded-xl border border-slate-200 bg-white hover:border-blue-200 transition-all flex items-center justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-deep-navy text-xs">{sec.fullName}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1.5">
                        <span>Teacher:</span>
                        <strong className="text-slate-700">{sec.classTeacherName}</strong>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{sec.roomNumber}</div>
                    </div>
                    <div className="text-right">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                        {sec.enrolledStudentsCount} / {sec.capacity}
                      </span>
                      <div className="text-[10px] text-emerald-600 font-semibold mt-1">
                        {Math.round((sec.enrolledStudentsCount / sec.capacity) * 100)}% filled
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        {/* Quick Academic Actions (1 col) */}
        <Card className="shadow-2xs border-slate-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold text-deep-navy">Quick Academic Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <Button
                href="/academics/timetable"
                variant="outline"
                size="sm"
                className="w-full justify-start text-[11px] font-semibold"
                leftIcon={<CalendarDays className="h-3.5 w-3.5 text-blue-600" />}
              >
                Schedule Builder
              </Button>
              <Button
                href="/academics/classes"
                variant="outline"
                size="sm"
                className="w-full justify-start text-[11px] font-semibold"
                leftIcon={<Building2 className="h-3.5 w-3.5 text-indigo-600" />}
              >
                Create Section
              </Button>
              <Button
                href="/academics/curriculum"
                variant="outline"
                size="sm"
                className="w-full justify-start text-[11px] font-semibold"
                leftIcon={<BookOpen className="h-3.5 w-3.5 text-emerald-600" />}
              >
                Add Subject
              </Button>
              <Button
                href="/academics/lesson-planning"
                variant="outline"
                size="sm"
                className="w-full justify-start text-[11px] font-semibold"
                leftIcon={<Sparkles className="h-3.5 w-3.5 text-purple-600" />}
              >
                Lesson Planner
              </Button>
              <Button
                href="/academics/homework"
                variant="outline"
                size="sm"
                className="w-full justify-start text-[11px] font-semibold"
                leftIcon={<BookMarked className="h-3.5 w-3.5 text-amber-600" />}
              >
                New Homework
              </Button>
              <Button
                href="/academics/configuration"
                variant="outline"
                size="sm"
                className="w-full justify-start text-[11px] font-semibold"
                leftIcon={<Calendar className="h-3.5 w-3.5 text-teal-600" />}
              >
                Session Terms
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

