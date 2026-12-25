"use client";

import React from "react";
import Link from "next/link";
import {
  ClipboardCheck,
  Users,
  UserCheck,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
} from "lucide-react";
import type {
  DashboardAttendancePulse,
  DashboardPendingApprovals,
  DashboardExamPulse,
} from "./SmartShortcutsCard";

interface AttendancePulseCardProps {
  attendancePulse?: DashboardAttendancePulse;
  pendingApprovals?: DashboardPendingApprovals;
  examPulse?: DashboardExamPulse;
}

export const AttendancePulseCard: React.FC<AttendancePulseCardProps> = ({
  attendancePulse,
  pendingApprovals,
  examPulse,
}) => {
  const students = attendancePulse?.students || {
    total: 0,
    marked: 0,
    present: 0,
    absent: 0,
    leave: 0,
    percent: null,
  };
  const staff = attendancePulse?.staff || {
    total: 0,
    marked: 0,
    present: 0,
    absent: 0,
    leave: 0,
    percent: null,
  };
  const sections = attendancePulse?.sections || {
    total: 0,
    marked: 0,
    unmarkedCount: 0,
    unmarkedList: [],
  };
  const pending = pendingApprovals || {
    totalPending: 0,
    studentLeaves: 0,
    attendanceCorrections: 0,
    gatePasses: 0,
    followUpsDue: 0,
  };

  return (
    <div className="relative flex flex-col justify-between rounded-2xl bg-white dark:bg-[#111B30] p-5 border border-slate-100 dark:border-[#253456] shadow-[0_4px_16px_rgba(15,23,42,0.03)] h-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <ClipboardCheck className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight truncate">
              Attendance &amp; Daily Pulse
            </h3>
            <p className="text-[11px] font-medium text-slate-400 truncate">
              Live student, staff &amp; pending alerts
            </p>
          </div>
        </div>
        <Link
          href="/students/attendance"
          title="Open Student Attendance"
          aria-label="Open Student Attendance"
          className="uiverse-pill-btn uiverse-pill-sm shrink-0 bg-emerald-600 hover:bg-emerald-700 text-white"
        >
          <span className="uiverse-pill-icon">
            <UserCheck className="h-3.5 w-3.5" />
          </span>
          <span className="uiverse-pill-label text-xs font-bold">Mark Today</span>
        </Link>
      </div>

      {/* Student & Staff Live Meters */}
      <div className="space-y-3 py-3 my-auto">
        <Link
          href="/students/attendance"
          className="block rounded-xl border border-slate-100 dark:border-[#223152] bg-slate-50/80 dark:bg-[#0D1526] p-3 hover:border-emerald-300 dark:hover:border-emerald-500/40 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="flex items-center gap-1.5 text-slate-800 dark:text-slate-100">
              <Users className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              Students Today
            </span>
            <span className="text-emerald-600 dark:text-emerald-400">
              {students.marked > 0 ? `${students.percent ?? 0}% Present` : "Not Marked"}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-linear-to-r from-emerald-500 to-teal-500 transition-all"
              style={{
                width: `${students.marked > 0 ? students.percent ?? 0 : 0}%`,
              }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
            <span>
              Present: <strong className="text-emerald-600 dark:text-emerald-400">{students.present}</strong>
            </span>
            <span>
              Absent: <strong className="text-rose-600 dark:text-rose-400">{students.absent}</strong>
            </span>
            <span>
              Leave: <strong className="text-amber-600 dark:text-amber-400">{students.leave}</strong>
            </span>
            <span>Total: {students.total}</span>
          </div>
        </Link>

        <Link
          href="/staff/attendance"
          className="flex items-center justify-between rounded-xl border border-slate-100 dark:border-[#223152] bg-slate-50/80 dark:bg-[#0D1526] px-3 py-2.5 hover:border-blue-300 dark:hover:border-blue-500/40 transition-colors"
        >
          <div>
            <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
              Staff &amp; Teachers Today
            </div>
            <div className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              {staff.marked > 0
                ? `${staff.present} Present · ${staff.absent} Absent · ${staff.leave} Leave`
                : `0/${staff.total} marked yet today`}
            </div>
          </div>
          <span className="rounded-lg bg-blue-50 dark:bg-blue-500/15 px-2.5 py-1 text-xs font-extrabold text-blue-700 dark:text-blue-300">
            {staff.percent !== null ? `${staff.percent}%` : `${staff.marked}/${staff.total}`}
          </span>
        </Link>

        {/* Unmarked Classes Alert OR Exam Progress */}
        {sections.unmarkedCount > 0 ? (
          <div className="rounded-xl border border-amber-200/80 dark:border-amber-500/25 bg-amber-50/60 dark:bg-amber-500/10 p-3">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="flex items-center gap-1.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                {sections.unmarkedCount} Active {sections.unmarkedCount === 1 ? "Section" : "Sections"} Unmarked
              </span>
              <Link
                href="/students/attendance"
                className="text-[10.5px] font-bold text-amber-700 dark:text-amber-300 hover:underline"
              >
                Mark Now →
              </Link>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {sections.unmarkedList.slice(0, 4).map((sec) => (
                <Link
                  key={sec.id}
                  href="/students/attendance"
                  className="rounded-md bg-white/90 dark:bg-[#111B30] border border-amber-200/80 dark:border-amber-500/30 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:border-amber-400 transition-colors"
                >
                  {sec.className}-{sec.sectionName}
                </Link>
              ))}
              {sections.unmarkedCount > 4 && (
                <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 px-1 py-0.5">
                  +{sections.unmarkedCount - 4} more
                </span>
              )}
            </div>
          </div>
        ) : sections.total > 0 ? (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200/70 dark:border-emerald-500/25 bg-emerald-50/70 dark:bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            All {sections.total} active sections marked today
          </div>
        ) : null}

        {/* OMR / Pending Quick Pill Bar */}
        {examPulse && examPulse.latestExamTitle ? (
          <Link
            href="/examination/omr-upload"
            className="flex items-center justify-between gap-2 rounded-xl border border-indigo-200/70 dark:border-indigo-500/25 bg-indigo-50/60 dark:bg-indigo-500/10 px-3 py-2 hover:border-indigo-300 transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              <FileCheck2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-indigo-950 dark:text-indigo-200 truncate">
                  {examPulse.latestExamTitle}
                </div>
                <div className="text-[10px] font-semibold text-indigo-600/90 dark:text-indigo-300/80">
                  OMR: {examPulse.scannedPages}/{examPulse.totalSheets} scanned
                  {examPulse.flaggedPages > 0 ? ` · ${examPulse.flaggedPages} review` : ""}
                </div>
              </div>
            </div>
            <ArrowRight className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
          </Link>
        ) : null}
      </div>

      {/* Footer Pending Counts */}
      <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-bold">
        <div className="flex items-center gap-2.5 text-slate-500 dark:text-slate-400">
          <Link href="/students/leaves" className="hover:text-blue-600 dark:hover:text-blue-400">
            Leaves: <span className="text-slate-900 dark:text-slate-100">{pending.studentLeaves}</span>
          </Link>
          <span>•</span>
          <Link href="/attendance/corrections" className="hover:text-blue-600 dark:hover:text-blue-400">
            Corrections: <span className="text-slate-900 dark:text-slate-100">{pending.attendanceCorrections}</span>
          </Link>
          <span>•</span>
          <Link href="/admissions/follow-ups" className="hover:text-blue-600 dark:hover:text-blue-400">
            Follow-ups: <span className="text-slate-900 dark:text-slate-100">{pending.followUpsDue}</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
