"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Eye,
  FileText,
  Home,
  Info,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Zap,
} from "lucide-react";
import { useToast } from "@/components/ui/Toast";

type SubjectPick = {
  id: string;
  name: string;
  selected: boolean;
  maxMarks: number;
  passMarks: number;
  type: "Theory" | "Practical" | "Grade";
  date: string;
  time: string;
  room: string;
  invigilator: string;
};

const DEFAULT_ROWS: SubjectPick[] = [
  { id: "1", name: "English", selected: true, maxMarks: 100, passMarks: 33, type: "Theory", date: "2027-09-10", time: "09:00 – 10:00 AM", room: "R101", invigilator: "Mrs. Sharma" },
  { id: "2", name: "Mathematics", selected: true, maxMarks: 100, passMarks: 33, type: "Theory", date: "2027-09-11", time: "09:00 – 10:00 AM", room: "R102", invigilator: "Mr. Verma" },
  { id: "3", name: "Hindi", selected: true, maxMarks: 100, passMarks: 33, type: "Theory", date: "2027-09-12", time: "09:00 – 10:00 AM", room: "R103", invigilator: "Ms. Gupta" },
  { id: "4", name: "Science", selected: true, maxMarks: 100, passMarks: 33, type: "Theory", date: "2027-09-13", time: "09:00 – 10:00 AM", room: "R104", invigilator: "Mr. Singh" },
  { id: "5", name: "Social Science", selected: true, maxMarks: 100, passMarks: 33, type: "Theory", date: "2027-09-14", time: "09:00 – 10:00 AM", room: "R105", invigilator: "Ms. Sharma" },
  { id: "6", name: "Computer", selected: true, maxMarks: 100, passMarks: 33, type: "Theory", date: "2027-09-15", time: "09:00 – 10:00 AM", room: "R106", invigilator: "Mr. Rajput" },
  { id: "7", name: "General Knowledge", selected: true, maxMarks: 50, passMarks: 25, type: "Grade", date: "2027-09-16", time: "09:00 – 10:00 AM", room: "R107", invigilator: "Ms. Verma" },
];

export const CreateExaminationView: React.FC = () => {
  const { success, error } = useToast();
  const [sessions, setSessions] = useState<Array<{ id: string; name: string; isCurrent?: boolean }>>([]);
  const [academicSessionId, setAcademicSessionId] = useState("");
  const [examName, setExamName] = useState("Half Yearly Examination");
  const [examCode, setExamCode] = useState("HSE-26");
  const [examCategory, setExamCategory] = useState("HALF_YEARLY");
  const [applicableClasses, setApplicableClasses] = useState("Class 1 – 12");
  const [sections, setSections] = useState("A, B, C");
  const [startDate, setStartDate] = useState("2027-09-10");
  const [endDate, setEndDate] = useState("2027-09-16");
  const [duration, setDuration] = useState("3 Hours");
  const [instructions, setInstructions] = useState("All students must bring their admit card and stationery.");
  const [rows, setRows] = useState<SubjectPick[]>(DEFAULT_ROWS);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/examinations/context", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const list = Array.isArray(data?.sessions)
          ? data.sessions
          : Array.isArray(data?.academicSessions)
            ? data.academicSessions
            : [];
        if (list.length > 0) {
          setSessions(list);
          const cur = list.find((x: { isCurrent?: boolean }) => x.isCurrent) || list[0];
          setAcademicSessionId(cur.id);
        }
      })
      .catch(() => null);
  }, []);

  const selectedRows = useMemo(() => rows.filter((r) => r.selected), [rows]);
  const totalMarks = useMemo(
    () => selectedRows.reduce((s, r) => s + (Number(r.maxMarks) || 0), 0),
    [selectedRows]
  );

  const handleSave = async () => {
    if (!academicSessionId) {
      error("Select an active Academic Session first.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/report-card/exam-cycles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          academicSessionId,
          code: examCode || `EX-${Date.now()}`,
          name: examName,
          category: examCategory,
          termKey: examCategory === "ANNUAL" ? "ANNUAL" : "TERM_1",
          startDate,
          endDate,
          weightPercent: 100,
          instructions,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || "Could not create examination.");
      }
      success(`Examination "${examName}" saved successfully!`);
    } catch (e) {
      error(e instanceof Error ? e.message : "Failed to save examination.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-lg">
            <FileText className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">
              Create Examination – Exam Setup &amp; Scheduling
            </h1>
            <p className="text-xs font-medium text-slate-500">
              Set up a new examination with subjects, pattern and timetable
            </p>
          </div>
        </div>
        <nav className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          <Link href="/" className="hover:text-blue-600"><Home className="h-3.5 w-3.5" /></Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          <span>Examination</span>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          <span className="text-blue-700">Create Examination</span>
        </nav>
      </div>

      {/* 4-Step Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white px-6 py-4 shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
        <div className="flex items-center justify-between gap-2">
          {["Exam Details", "Subjects & Marks", "Timetable", "Review & Publish"].map((label, i) => (
            <React.Fragment key={label}>
              <div className="flex flex-col items-center gap-1">
                <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${i < 2 ? "bg-blue-600 text-white" : "border border-slate-300 text-slate-500"}`}>
                  {i === 0 ? <Check className="h-3.5 w-3.5" /> : i + 1}
                </span>
                <span className={`text-[11px] font-bold ${i < 2 ? "text-blue-700" : "text-slate-500"}`}>{label}</span>
              </div>
              {i < 3 && <div className={`h-[2px] flex-1 ${i === 0 ? "bg-blue-600" : "bg-slate-200"}`} />}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Top Row: Details + Calendar + Summary */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* 1. Exam Details */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243456] dark:bg-[#111B30] xl:col-span-6">
          <div className="flex items-center gap-2 bg-gradient-to-r from-[#0B5ED7] to-[#1E3A8A] px-5 py-3 text-white">
            <Calendar className="h-4 w-4" />
            <h2 className="text-sm font-bold">1. Exam Details</h2>
          </div>
          <div className="grid grid-cols-1 gap-3.5 p-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">Academic Session *</label>
              <select
                value={academicSessionId}
                onChange={(e) => setAcademicSessionId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none dark:border-[#2A3B5F] dark:bg-[#0D1628]"
              >
                {sessions.length === 0 ? <option value="">2026 - 27</option> : sessions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">Exam Name *</label>
              <input value={examName} onChange={(e) => setExamName(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none dark:border-[#2A3B5F] dark:bg-[#0D1628]" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">Exam Code</label>
              <input value={examCode} onChange={(e) => setExamCode(e.target.value.toUpperCase())} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none dark:border-[#2A3B5F] dark:bg-[#0D1628]" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">Exam Category *</label>
              <select value={examCategory} onChange={(e) => setExamCategory(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none dark:border-[#2A3B5F] dark:bg-[#0D1628]">
                <option value="FA">Formative Assessment</option>
                <option value="HALF_YEARLY">Summative / Half Yearly</option>
                <option value="ANNUAL">Annual Examination</option>
                <option value="UNIT_TEST">Unit Test</option>
                <option value="PRE_BOARD">Pre-Board</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">Applicable Classes *</label>
              <input value={applicableClasses} onChange={(e) => setApplicableClasses(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none dark:border-[#2A3B5F] dark:bg-[#0D1628]" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">Sections *</label>
              <input value={sections} onChange={(e) => setSections(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none dark:border-[#2A3B5F] dark:bg-[#0D1628]" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">Start Date *</label>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none dark:border-[#2A3B5F] dark:bg-[#0D1628]" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">End Date *</label>
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none dark:border-[#2A3B5F] dark:bg-[#0D1628]" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">Duration</label>
              <select value={duration} onChange={(e) => setDuration(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none dark:border-[#2A3B5F] dark:bg-[#0D1628]">
                <option>1 Hour</option>
                <option>2 Hours</option>
                <option>3 Hours</option>
              </select>
            </div>
            <div className="sm:col-span-3">
              <label className="mb-1 block text-[11px] font-bold text-slate-600">Instructions</label>
              <textarea rows={2} value={instructions} onChange={(e) => setInstructions(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium outline-none dark:border-[#2A3B5F] dark:bg-[#0D1628]" />
            </div>
          </div>
        </div>

        {/* Exam Calendar Preview */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243456] dark:bg-[#111B30] xl:col-span-3">
          <div className="flex items-center gap-2 bg-[#0B1E47] px-4 py-3 text-white">
            <Calendar className="h-4 w-4 text-sky-300" />
            <h2 className="text-sm font-bold">Exam Calendar</h2>
          </div>
          <div className="p-4">
            <p className="mb-3 text-center text-xs font-extrabold text-slate-800 dark:text-slate-100">
              {startDate.slice(0, 7)}
            </p>
            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400">
              {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <div key={i}>{d}</div>)}
              {Array.from({ length: 30 }).map((_, idx) => {
                const day = idx + 1;
                const isExamDay = day >= 10 && day <= 15;
                return (
                  <div
                    key={day}
                    className={`rounded-md py-1 text-[11px] font-bold ${
                      day === 10 || day === 15
                        ? "bg-blue-600 text-white"
                        : isExamDay
                          ? "bg-blue-50 text-blue-700"
                          : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    {day}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Exam Summary */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#243456] dark:bg-[#111B30] xl:col-span-3">
          <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2 dark:border-[#243456]">
            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
            <h3 className="text-sm font-extrabold">Exam Summary</h3>
          </div>
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between"><span className="text-slate-500">Exam Name</span><span className="font-bold text-right">{examName}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Classes</span><span className="font-bold">{applicableClasses}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Subjects</span><span className="font-bold">{selectedRows.length}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Total Marks</span><span className="font-extrabold text-blue-600">{totalMarks}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Start Date</span><span className="font-bold">{startDate}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">End Date</span><span className="font-bold">{endDate}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Duration</span><span className="font-bold">{duration}</span></div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Subjects + Timetable + Quick Actions */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243456] dark:bg-[#111B30] xl:col-span-4">
          <div className="flex items-center justify-between bg-gradient-to-r from-[#0B5ED7] to-[#1E3A8A] px-4 py-3 text-white">
            <span className="flex items-center gap-2 text-sm font-bold"><BookOpen className="h-4 w-4" /> 2. Select Subjects</span>
          </div>
          <div className="p-3">
            <table className="w-full text-xs">
              <thead className="border-b text-[10px] font-bold uppercase text-slate-400">
                <tr><th className="py-1.5 text-left">Sel</th><th className="py-1.5 text-left">Subject</th><th className="py-1.5 text-center">Max</th><th className="py-1.5 text-center">Pass</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#243456]">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-1.5">
                      <input type="checkbox" checked={r.selected} onChange={(e) => setRows((p) => p.map((x) => (x.id === r.id ? { ...x, selected: e.target.checked } : x)))} className="h-3.5 w-3.5 accent-blue-600" />
                    </td>
                    <td className="py-1.5 font-semibold">{r.name}</td>
                    <td className="py-1.5 text-center font-bold">{r.maxMarks}</td>
                    <td className="py-1.5 text-center font-bold">{r.passMarks}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-[11px] font-bold text-slate-500">{selectedRows.length} Subjects Selected</p>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243456] dark:bg-[#111B30] xl:col-span-5">
          <div className="flex items-center justify-between bg-gradient-to-r from-[#0B5ED7] to-[#1E3A8A] px-4 py-3 text-white">
            <span className="flex items-center gap-2 text-sm font-bold"><Clock className="h-4 w-4" /> 3. Exam Timetable</span>
            <Link href="/examination/timetable" className="rounded-lg bg-white/15 px-2.5 py-1 text-[10px] font-bold hover:bg-white/25">
              <Sparkles className="mr-1 inline h-3 w-3" /> Open Scheduler
            </Link>
          </div>
          <div className="overflow-x-auto p-3">
            <table className="w-full text-xs">
              <thead className="border-b text-[10px] font-bold uppercase text-slate-400">
                <tr><th className="py-1.5 text-left">Subject</th><th className="py-1.5">Date</th><th className="py-1.5">Time</th><th className="py-1.5">Room</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#243456]">
                {selectedRows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-1.5 font-semibold">{r.name}</td>
                    <td className="py-1.5 text-center">{r.date}</td>
                    <td className="py-1.5 text-center">{r.time}</td>
                    <td className="py-1.5 text-center font-bold text-blue-600">{r.room}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" /> Timetable Ready
            </div>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243456] dark:bg-[#111B30] xl:col-span-3">
          <div className="flex items-center gap-2 bg-[#0B1E47] px-4 py-3 text-white">
            <Zap className="h-4 w-4 text-amber-300" />
            <h3 className="text-sm font-bold">Quick Actions</h3>
          </div>
          <div className="grid grid-cols-2 gap-2.5 p-3 text-[11px] font-bold">
            <Link href="/examination/admit-cards" className="flex flex-col items-center gap-1 rounded-xl bg-violet-50 p-3 text-violet-700 hover:bg-violet-100"><Eye className="h-4 w-4" /> Preview Exam</Link>
            <button type="button" onClick={() => window.print()} className="flex flex-col items-center gap-1 rounded-xl bg-emerald-50 p-3 text-emerald-700 hover:bg-emerald-100"><Download className="h-4 w-4" /> Download PDF</button>
            <Link href="/communication/notices" className="flex flex-col items-center gap-1 rounded-xl bg-sky-50 p-3 text-sky-700 hover:bg-sky-100"><Send className="h-4 w-4" /> Notify Students</Link>
            <button type="button" onClick={() => success("Copied draft settings.")} className="flex flex-col items-center gap-1 rounded-xl bg-amber-50 p-3 text-amber-700 hover:bg-amber-100"><Copy className="h-4 w-4" /> Copy Exam</button>
            <button type="button" onClick={() => setRows(DEFAULT_ROWS)} className="flex flex-col items-center gap-1 rounded-xl bg-rose-50 p-3 text-rose-700 hover:bg-rose-100"><RotateCcw className="h-4 w-4" /> Reset</button>
            <button type="button" disabled={saving} onClick={handleSave} className="flex flex-col items-center gap-1 rounded-xl bg-indigo-50 p-3 text-indigo-700 hover:bg-indigo-100"><Save className="h-4 w-4" /> Save Draft</button>
          </div>
        </div>
      </div>

      {/* Bottom Sticky Note Bar */}
      <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3 shadow-sm dark:border-[#243456] dark:bg-[#111B30] sm:flex-row">
        <div className="flex items-center gap-2 text-xs font-semibold text-blue-700 dark:text-blue-300">
          <Info className="h-4 w-4" />
          Note: Once published, any changes will require admin approval.
        </div>
        <div className="flex items-center gap-2">
          <Link href="/examination/configuration" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </Link>
          <button type="button" disabled={saving} onClick={handleSave} className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow hover:bg-blue-700">
            {saving ? "Saving..." : "Save & Continue"} <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
