"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Copy,
  Download,
  Eye,
  Home,
  Pencil,
  Send,
  Sparkles,
  Trash2,
  Zap,
} from "lucide-react";
import { useToast } from "@/components/ui/Toast";

type Slot = {
  id: string;
  subject: string;
  date: string;
  day: string;
  start: string;
  end: string;
  room: string;
  invigilator: string;
  roomColor: string;
};

const INITIAL_SLOTS: Slot[] = [
  { id: "1", subject: "English", date: "10-09-2027", day: "Friday", start: "09:00 AM", end: "10:00 AM", room: "R101", invigilator: "Mrs. Sharma", roomColor: "bg-blue-100 text-blue-700" },
  { id: "2", subject: "Mathematics", date: "11-09-2027", day: "Saturday", start: "09:00 AM", end: "10:00 AM", room: "R102", invigilator: "Mr. Verma", roomColor: "bg-emerald-100 text-emerald-700" },
  { id: "3", subject: "Hindi", date: "12-09-2027", day: "Sunday", start: "09:00 AM", end: "10:00 AM", room: "R103", invigilator: "Ms. Gupta", roomColor: "bg-purple-100 text-purple-700" },
  { id: "4", subject: "Science", date: "13-09-2027", day: "Monday", start: "09:00 AM", end: "10:00 AM", room: "R104", invigilator: "Mr. Singh", roomColor: "bg-amber-100 text-amber-700" },
  { id: "5", subject: "Social Science", date: "14-09-2027", day: "Tuesday", start: "09:00 AM", end: "10:00 AM", room: "R105", invigilator: "Ms. Sharma", roomColor: "bg-rose-100 text-rose-700" },
  { id: "6", subject: "Computer", date: "15-09-2027", day: "Wednesday", start: "09:00 AM", end: "10:00 AM", room: "R106", invigilator: "Mr. Rajput", roomColor: "bg-indigo-100 text-indigo-700" },
  { id: "7", subject: "General Knowledge", date: "16-09-2027", day: "Thursday", start: "09:00 AM", end: "10:00 AM", room: "R107", invigilator: "Ms. Verma", roomColor: "bg-cyan-100 text-cyan-700" },
];

export const ExamTimetableView: React.FC = () => {
  const { success, warning } = useToast();
  const [examName, setExamName] = useState("Half Yearly Examination");
  const [className, setClassName] = useState("Class 5");
  const [slots, setSlots] = useState<Slot[]>(INITIAL_SLOTS);
  const [detectConflicts, setDetectConflicts] = useState(true);
  const [autoRoom, setAutoRoom] = useState(true);
  const [notifyParents, setNotifyParents] = useState(true);

  const handleSaveTimetable = async () => {
    try {
      const res = await fetch("/api/report-card/timetable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ examName, className, slots }),
      });
      if (!res.ok) throw new Error("Failed to save timetable.");
      const data = await res.json();
      if (Array.isArray(data?.conflicts) && data.conflicts.length > 0) {
        warning(`Saved with ${data.conflicts.length} conflict(s): ${data.conflicts[0]}`);
      } else {
        success(`Timetable saved to database (${data.count} slots, 0 conflicts)!`);
      }
    } catch {
      warning("Could not persist timetable right now.");
    }
  };

  const assignedCount = slots.filter((s) => s.invigilator.trim()).length;
  const assignedPct = slots.length > 0 ? Math.round((assignedCount / slots.length) * 100) : 0;

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-lg">
            <Calendar className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">
              Exam Timetable – Advanced Timetable Management
            </h1>
            <p className="text-xs font-medium text-slate-500">
              Manage and publish exam schedule with conflict detection
            </p>
          </div>
        </div>
        <nav className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          <Link href="/" className="hover:text-blue-600"><Home className="h-3.5 w-3.5" /></Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          <span>Examination</span>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          <span className="text-blue-700">Exam Timetable</span>
        </nav>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-[#243456] dark:bg-[#111B30] md:grid-cols-6">
        <select className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-[#2A3B5F] dark:bg-[#0D1628]"><option>2026 - 27</option></select>
        <select value={examName} onChange={(e) => setExamName(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold md:col-span-2 dark:border-[#2A3B5F] dark:bg-[#0D1628]"><option>Half Yearly Examination</option><option>FA-1</option><option>Annual Examination</option></select>
        <select value={className} onChange={(e) => setClassName(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-[#2A3B5F] dark:bg-[#0D1628]"><option>Class 5</option><option>Class 6</option><option>Class 10</option></select>
        <select className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-[#2A3B5F] dark:bg-[#0D1628]"><option>Section A</option><option>Section B</option></select>
        <button
          type="button"
          onClick={handleSaveTimetable}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white shadow hover:bg-blue-700"
        >
          <Sparkles className="h-3.5 w-3.5" /> Save &amp; Check
        </button>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Calendar + Status */}
        <div className="space-y-4 xl:col-span-3">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
            <div className="bg-[#0B1E47] px-4 py-3 text-xs font-bold text-white">Exam Dates Calendar</div>
            <div className="p-4">
              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400">
                {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <div key={i}>{d}</div>)}
                {Array.from({ length: 30 }).map((_, idx) => {
                  const day = idx + 1;
                  return (
                    <div key={day} className={`rounded-md py-1 text-[11px] font-bold ${day === 15 ? "bg-blue-600 text-white" : day >= 10 && day <= 16 ? "bg-blue-50 text-blue-700" : "text-slate-600 dark:text-slate-300"}`}>
                      {day}
                    </div>
                  );
                })}
              </div>
              <div className="mt-3 space-y-1 text-[10px] font-semibold text-slate-500">
                <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-blue-600" /> Exam Day</div>
                <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Timetable Published</div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/10">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-6 w-6 text-emerald-600" />
              <div>
                <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Timetable Status</p>
                <p className="text-sm font-extrabold text-emerald-700 dark:text-emerald-300">Ready / Published</p>
              </div>
            </div>
          </div>
        </div>

        {/* Center: Timetable + Settings/Rooms/Invigilator */}
        <div className="space-y-4 xl:col-span-7">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-[#0B5ED7] to-[#1E3A8A] px-4 py-3 text-white">
              <h2 className="text-sm font-bold">Exam Timetable</h2>
              <div className="flex items-center gap-2 text-[11px] font-bold">
                <button type="button" onClick={() => window.print()} className="rounded-lg bg-white/15 px-3 py-1 hover:bg-white/25"><Download className="mr-1 inline h-3 w-3" /> Export PDF</button>
                <button type="button" onClick={() => success("Timetable notification queued for parents.")} className="rounded-lg bg-emerald-500 px-3 py-1 hover:bg-emerald-600"><Send className="mr-1 inline h-3 w-3" /> Send to Parents</button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-400 dark:bg-[#0D1628]">
                  <tr>
                    <th className="px-4 py-2.5">#</th>
                    <th className="px-3 py-2.5">Subject</th>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5">Start</th>
                    <th className="px-3 py-2.5">End</th>
                    <th className="px-3 py-2.5 text-center">Room</th>
                    <th className="px-3 py-2.5">Invigilator</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#243456]">
                  {slots.map((s, idx) => (
                    <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-white/5">
                      <td className="px-4 py-2.5 font-bold text-slate-500">{idx + 1}</td>
                      <td className="px-3 py-2.5 font-bold text-slate-800 dark:text-slate-100">{s.subject}</td>
                      <td className="px-3 py-2.5">{s.date}</td>
                      <td className="px-3 py-2.5">{s.start}</td>
                      <td className="px-3 py-2.5">{s.end}</td>
                      <td className="px-3 py-2.5 text-center">
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${s.roomColor}`}>{s.room}</span>
                      </td>
                      <td className="px-3 py-2.5 font-semibold">{s.invigilator}</td>
                      <td className="px-3 py-2.5 text-right">
                        <button type="button" onClick={() => success(`Edit dialog for ${s.subject}`)} className="no-btn-anim mr-1 rounded p-1 text-blue-600 hover:bg-blue-50"><Pencil className="h-3.5 w-3.5" /></button>
                        <button type="button" onClick={() => setSlots((p) => p.filter((x) => x.id !== s.id))} className="no-btn-anim rounded p-1 text-rose-500 hover:bg-rose-50"><Trash2 className="h-3.5 w-3.5" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
              <h4 className="mb-3 text-xs font-extrabold">Timetable Settings</h4>
              <div className="space-y-2.5 text-[11px] font-bold">
                <label className="flex items-center justify-between"><span>Detect Conflicts</span><input type="checkbox" checked={detectConflicts} onChange={(e) => setDetectConflicts(e.target.checked)} className="accent-blue-600" /></label>
                <label className="flex items-center justify-between"><span>Auto Room Alloc</span><input type="checkbox" checked={autoRoom} onChange={(e) => setAutoRoom(e.target.checked)} className="accent-blue-600" /></label>
                <label className="flex items-center justify-between"><span>Notify Parents</span><input type="checkbox" checked={notifyParents} onChange={(e) => setNotifyParents(e.target.checked)} className="accent-blue-600" /></label>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
              <h4 className="mb-3 text-xs font-extrabold">Room Allocation</h4>
              <div className="grid grid-cols-2 gap-2 text-center text-[10px] font-bold">
                <div className="rounded-xl bg-blue-50 p-2 text-blue-700">R101 &bull; 30 Seats</div>
                <div className="rounded-xl bg-emerald-50 p-2 text-emerald-700">R102 &bull; 30 Seats</div>
                <div className="rounded-xl bg-purple-50 p-2 text-purple-700">R103 &bull; 30 Seats</div>
                <div className="rounded-xl bg-amber-50 p-2 text-amber-700">R104 &bull; 30 Seats</div>
              </div>
            </div>

            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
              <h4 className="mb-2 text-xs font-extrabold">Invigilator Summary</h4>
              <div className="text-2xl font-black text-emerald-600">{assignedPct}%</div>
              <p className="text-[11px] font-bold text-slate-500">{assignedCount}/{slots.length} Assigned</p>
            </div>
          </div>
        </div>

        {/* Right: Quick Actions */}
        <div className="space-y-4 xl:col-span-2">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
            <div className="flex items-center gap-1.5 bg-[#0B1E47] px-3 py-3 text-xs font-bold text-white"><Zap className="h-3.5 w-3.5 text-amber-300" /> Quick Actions</div>
            <div className="space-y-2 p-3 text-[11px] font-bold">
              <Link href="/examination/admit-cards" className="flex items-center gap-2 rounded-xl bg-violet-50 px-3 py-2 text-violet-700"><Eye className="h-3.5 w-3.5" /> Preview</Link>
              <button type="button" onClick={() => window.print()} className="flex w-full items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-emerald-700"><Download className="h-3.5 w-3.5" /> Download PDF</button>
              <button type="button" onClick={() => success("Copied timetable.")} className="flex w-full items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-amber-700"><Copy className="h-3.5 w-3.5" /> Copy</button>
              <button type="button" onClick={() => setSlots([])} className="flex w-full items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-rose-700"><Trash2 className="h-3.5 w-3.5" /> Clear</button>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Nav */}
      <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-5 py-3 shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
        <Link href="/examination/create-exam" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700"><ArrowLeft className="h-3.5 w-3.5" /> Back</Link>
        <Link href="/examination/admit-cards" className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow hover:bg-blue-700">Continue to Admit Card <ArrowRight className="h-3.5 w-3.5" /></Link>
      </div>
    </div>
  );
};
