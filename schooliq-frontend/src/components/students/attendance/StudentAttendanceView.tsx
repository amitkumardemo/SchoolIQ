"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  QrCode,
  Volume2,
  VolumeX,
  Sparkles,
  Search,
  Save,
  Loader2,
  CheckCircle2,
  FileSpreadsheet,
  ScanLine,
  Users,
  Clock,
  GraduationCap,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { StudentsNav } from "@/components/students/StudentsNav";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";

interface StudentRow {
  id: string;
  admissionNo: string;
  name: string;
  className: string;
  sectionName: string;
  sectionId?: string;
  status?: string;
}

interface KioskLog {
  id: string;
  code?: string;
  studentId?: string;
  studentName?: string;
  source?: string;
  status?: string;
  time?: string;
}

type StudentAttStatus = "PRESENT" | "ABSENT" | "LATE" | "HALF_DAY";

export const StudentAttendanceView: React.FC = () => {
  const { toast } = useToast();
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [statusMap, setStatusMap] = useState<Record<string, StudentAttStatus>>({});
  const [sourceMap, setSourceMap] = useState<Record<string, string>>({});
  const [logs, setLogs] = useState<KioskLog[]>([]);
  const [qrInput, setQrInput] = useState("");
  const [showQrPanel, setShowQrPanel] = useState(true);
  const [voiceOn, setVoiceOn] = useState(true);
  const [classFilter, setClassFilter] = useState("ALL");
  const [sectionFilter, setSectionFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [bulkStatus, setBulkStatus] = useState<StudentAttStatus>("PRESENT");
  const [isLoading, setIsLoading] = useState(true);
  const [isPunching, setIsPunching] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const qrInputRef = useRef<HTMLInputElement>(null);

  const speakFemale = useCallback(
    (text: string) => {
      if (!voiceOn || typeof window === "undefined" || !("speechSynthesis" in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        const voices = window.speechSynthesis.getVoices();
        const female =
          voices.find((v) =>
            /female|zira|samantha|victoria|karen|heera|priya|google.*english/i.test(v.name)
          ) || voices[0];
        if (female) utter.voice = female;
        utter.pitch = 1.15;
        utter.rate = 0.98;
        window.speechSynthesis.speak(utter);
      } catch {
        // ignore
      }
    },
    [voiceOn]
  );

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [stuRes, logRes] = await Promise.all([
        fetch("/api/school/students", { cache: "no-store" }),
        fetch(`/api/attendance/kiosk/logs?date=${encodeURIComponent(date)}`, {
          cache: "no-store",
        }),
      ]);
      const stuJson = stuRes.ok ? await stuRes.json().catch(() => ({})) : {};
      const logJson = logRes.ok ? await logRes.json().catch(() => ({})) : {};
      const list: StudentRow[] = Array.isArray(stuJson?.students)
        ? stuJson.students.filter((s: StudentRow) => s.status === "ACTIVE")
        : [];
      const logList: KioskLog[] = Array.isArray(logJson?.logs) ? logJson.logs : [];

      setStudents(list);
      setLogs(logList);

      // Seed status & source from kiosk logs if present
      const nextStatus: Record<string, StudentAttStatus> = {};
      const nextSource: Record<string, string> = {};
      for (const l of logList) {
        const matched = list.find(
          (s) => s.id === l.studentId || s.admissionNo === l.code
        );
        if (matched) {
          nextStatus[matched.id] = "PRESENT";
          nextSource[matched.id] = l.source || "QR Kiosk";
        }
      }
      setStatusMap((prev) => ({ ...nextStatus, ...prev }));
      setSourceMap((prev) => ({ ...nextSource, ...prev }));
    } finally {
      setIsLoading(false);
    }
  }, [date]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handlePunch = async () => {
    const code = qrInput.trim();
    if (!code) return;
    setIsPunching(true);
    try {
      const res = await fetch("/api/attendance/kiosk/punch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, date }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Punch failed");
      const name = json?.studentName || json?.name || "Student";
      if (json?.studentId) {
        setStatusMap((prev) => ({ ...prev, [json.studentId]: "PRESENT" }));
        setSourceMap((prev) => ({ ...prev, [json.studentId]: "QR Scan" }));
      }
      speakFemale(`Thank you ${name}, your today attendance is marked.`);
      toast({ title: `Attendance marked for ${name}`, variant: "success" });
      setQrInput("");
      await loadData();
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not punch attendance",
        variant: "danger",
      });
    } finally {
      setIsPunching(false);
    }
  };

  const classes = useMemo(
    () => Array.from(new Set(students.map((s) => s.className).filter(Boolean))).sort(),
    [students]
  );

  const sections = useMemo(
    () => Array.from(new Set(students.map((s) => s.sectionName).filter(Boolean))).sort(),
    [students]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const matchClass = classFilter === "ALL" || s.className === classFilter;
      const matchSection = sectionFilter === "ALL" || s.sectionName === sectionFilter;
      const matchSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.admissionNo.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q);
      return matchClass && matchSection && matchSearch;
    });
  }, [students, classFilter, sectionFilter, search]);

  const sourceStats = useMemo(() => {
    const total = students.length;
    const qrCount = students.filter((s) =>
      String(sourceMap[s.id] || "").toLowerCase().includes("qr")
    ).length;
    const manualCount = students.filter(
      (s) => Boolean(statusMap[s.id]) && !String(sourceMap[s.id] || "").toLowerCase().includes("qr")
    ).length;
    const presentTotal = students.filter((s) => {
      const st = statusMap[s.id];
      return st === "PRESENT" || st === "LATE" || st === "HALF_DAY";
    }).length;

    return {
      total,
      qrCount,
      manualCount,
      presentTotal,
      qrPct: total > 0 ? Math.round((qrCount / total) * 100) : 0,
      manualPct: total > 0 ? Math.round((manualCount / total) * 100) : 0,
      presentPct: total > 0 ? Math.round((presentTotal / total) * 100) : 0,
    };
  }, [students, statusMap, sourceMap]);

  const handleApplyAll = () => {
    setStatusMap((prev) => {
      const next = { ...prev };
      filtered.forEach((s) => {
        next[s.id] = bulkStatus;
      });
      return next;
    });
    setSourceMap((prev) => {
      const next = { ...prev };
      filtered.forEach((s) => {
        if (!next[s.id]) next[s.id] = "Manual";
      });
      return next;
    });
    toast({
      title: `Applied "${bulkStatus}" to ${filtered.length} students`,
      variant: "info",
    });
  };

  const handleSaveRegister = async () => {
    setIsSaving(true);
    try {
      const bySection = new Map<string, Array<{ studentId: string; status: string }>>();
      for (const s of filtered) {
        const st = statusMap[s.id];
        if (!st || !s.sectionId) continue;
        const arr = bySection.get(s.sectionId) || [];
        arr.push({ studentId: s.id, status: st });
        bySection.set(s.sectionId, arr);
      }

      if (bySection.size === 0) {
        toast({
          title: "Mark at least one student status before saving.",
          variant: "warning",
        });
        setIsSaving(false);
        return;
      }

      await Promise.all(
        Array.from(bySection.entries()).map(([sectionId, records]) =>
          fetch("/api/attendance/daily", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ date, sectionId, records }),
          })
        )
      );
      toast({
        title: `Saved student attendance for ${filtered.length} students!`,
        variant: "success",
      });
    } catch {
      toast({ title: "Could not save daily attendance", variant: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Top Indigo Gradient Banner — Matches Staff Centralized Attendance */}
      <div className="rounded-2xl bg-linear-to-r from-[#1E1B4B] via-[#312E81] to-[#3730A3] px-5 py-4 text-white shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
            <GraduationCap className="h-5 w-5 text-white" />
          </div>
          <div>
            <span className="inline-block px-2 py-0.5 rounded bg-white/15 text-[10px] font-bold uppercase tracking-wider text-indigo-100">
              Attendance Management
            </span>
            <h1 className="text-lg sm:text-xl font-bold mt-0.5">
              Student Daily Attendance
            </h1>
            <p className="text-xs text-indigo-100/90">
              Mark, track, and manage daily student attendance across QR Voice Scan, Gate Kiosk, and Manual entry.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setShowQrPanel(true);
              setTimeout(() => qrInputRef.current?.focus(), 60);
            }}
            className="no-dark-surface !bg-white hover:!bg-slate-100 !text-[#1E1B4B] font-bold border-0"
            leftIcon={<QrCode className="h-3.5 w-3.5" />}
          >
            QR Scan
          </Button>
          <Button
            href="/students/attendance/report"
            size="sm"
            className="bg-emerald-500 hover:bg-emerald-400 text-white font-bold border-0"
            leftIcon={<FileSpreadsheet className="h-3.5 w-3.5" />}
          >
            Monthly Report
          </Button>
          <Button
            href="/attendance/kiosk"
            size="sm"
            className="bg-white/15 hover:bg-white/25 text-white border border-white/25"
            leftIcon={<ScanLine className="h-3.5 w-3.5" />}
          >
            Gate Kiosk
          </Button>
        </div>
      </div>

      <StudentsNav />

      {/* Animated Circular Source Breakdown Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <CircularMetricCard
          title="QR ID Card Attendance"
          subtitle="Scanned via QR pass"
          count={sourceStats.qrCount}
          total={sourceStats.total}
          percentage={sourceStats.qrPct}
          color="#10B981"
          trackColor="#D1FAE5"
          icon={<QrCode className="h-4 w-4 text-emerald-600" />}
        />
        <CircularMetricCard
          title="Manual Register"
          subtitle="Marked by Teacher / Admin"
          count={sourceStats.manualCount}
          total={sourceStats.total}
          percentage={sourceStats.manualPct}
          color="#4F46E5"
          trackColor="#E0E7FF"
          icon={<Users className="h-4 w-4 text-indigo-600" />}
        />
        <CircularMetricCard
          title="Overall Turnout"
          subtitle="Present + Late today"
          count={sourceStats.presentTotal}
          total={sourceStats.total}
          percentage={sourceStats.presentPct}
          color="#0D9488"
          trackColor="#CCFBF1"
          icon={<Clock className="h-4 w-4 text-teal-600" />}
        />
      </div>

      {/* Live QR Voice Scanner Panel */}
      {showQrPanel && (
        <Card className="border-indigo-200/80 dark:border-indigo-800/60 bg-indigo-50/40 dark:bg-indigo-950/20">
          <CardContent className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
                  <QrCode className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#081B4B] dark:text-white flex items-center gap-2">
                    USB / Camera QR Voice Scanner
                    <span className="rounded-full bg-emerald-100 text-emerald-700 px-2 py-0.5 text-[10px] font-bold">
                      Live
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Scan Student ID Card QR or enter Admission No. for instant check-in
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    speakFemale("Thank you Student, your today attendance is marked.")
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
                >
                  <Sparkles className="h-3.5 w-3.5 text-indigo-600" /> Test Voice
                </button>
                <button
                  type="button"
                  onClick={() => setVoiceOn(!voiceOn)}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold",
                    voiceOn
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                  )}
                >
                  {voiceOn ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                  {voiceOn ? "Voice ON" : "Voice OFF"}
                </button>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handlePunch();
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <Input
                ref={qrInputRef}
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="Scan QR payload or enter Admission No (e.g. ADM-2026-001)..."
                className="bg-white dark:bg-slate-900"
              />
              <Button
                type="submit"
                size="sm"
                isLoading={isPunching}
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
              >
                Mark QR Attendance
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Search Criteria & Bulk Apply Strip */}
      <Card className="border-slate-200/80 dark:border-slate-800">
        <CardContent className="p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Attendance Date
              </label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Class
              </label>
              <Select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                options={[
                  { value: "ALL", label: "All Classes" },
                  ...classes.map((c) => ({ value: c, label: c })),
                ]}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Section
              </label>
              <Select
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                options={[
                  { value: "ALL", label: "All Sections" },
                  ...sections.map((sec) => ({ value: sec, label: `Section ${sec}` })),
                ]}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Search Student
              </label>
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Name or Admission No..."
                  className="pl-8"
                />
              </div>
            </div>
          </div>

          {/* Bulk Apply & Save Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Bulk Mark:
              </span>
              <Select
                value={bulkStatus}
                onChange={(e) => setBulkStatus(e.target.value as StudentAttStatus)}
                options={[
                  { value: "PRESENT", label: "Present" },
                  { value: "ABSENT", label: "Absent" },
                  { value: "LATE", label: "Late" },
                  { value: "HALF_DAY", label: "Half-day" },
                ]}
                className="w-36"
              />
              <Button type="button" variant="outline" size="sm" onClick={handleApplyAll}>
                Apply to Filtered ({filtered.length})
              </Button>
            </div>

            <Button
              type="button"
              size="sm"
              isLoading={isSaving}
              onClick={() => void handleSaveRegister()}
              leftIcon={<Save className="h-4 w-4" />}
            >
              Save Attendance
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Centralized Student Attendance Register Table */}
      <Card className="border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Class & Section</th>
                <th className="py-3 px-4">Source</th>
                <th className="py-3 px-4">Mark Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-500">
                    <OrbitLoader size="sm" label="loading" />
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-slate-500">
                    No active students match the selected filter.
                  </td>
                </tr>
              ) : (
                filtered.map((stu) => {
                  const current = statusMap[stu.id];
                  const source = sourceMap[stu.id] || (current ? "Manual" : "Not Marked");
                  return (
                    <tr
                      key={stu.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {stu.name}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {stu.admissionNo}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300 font-medium">
                        {stu.className} — {stu.sectionName}
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={cn(
                            "inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold",
                            source.toLowerCase().includes("qr")
                              ? "bg-emerald-100 text-emerald-700"
                              : source === "Manual"
                              ? "bg-indigo-100 text-indigo-700"
                              : "bg-slate-100 text-slate-500"
                          )}
                        >
                          {source}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1.5">
                          {(
                            [
                              { key: "PRESENT", label: "Present", active: "bg-emerald-600 text-white border-emerald-600" },
                              { key: "ABSENT", label: "Absent", active: "bg-rose-600 text-white border-rose-600" },
                              { key: "LATE", label: "Late", active: "bg-amber-500 text-white border-amber-500" },
                              { key: "HALF_DAY", label: "Half-day", active: "bg-indigo-600 text-white border-indigo-600" },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => {
                                setStatusMap((prev) => ({ ...prev, [stu.id]: opt.key }));
                                setSourceMap((prev) => ({
                                  ...prev,
                                  [stu.id]: prev[stu.id] || "Manual",
                                }));
                              }}
                              className={cn(
                                "px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors",
                                current === opt.key
                                  ? opt.active
                                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50"
                              )}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

/* Animated SVG Circular Progress Ring Card — Shared Centralized Style */
const CircularMetricCard: React.FC<{
  title: string;
  subtitle: string;
  count: number;
  total: number;
  percentage: number;
  color: string;
  trackColor: string;
  icon: React.ReactNode;
}> = ({ title, subtitle, count, total, percentage, color, trackColor, icon }) => {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const clampedPct = Math.min(100, Math.max(0, percentage));
  const strokeDashoffset = circumference - (clampedPct / 100) * circumference;

  return (
    <Card className="border-slate-200/80 dark:border-slate-800 hover:shadow-sm transition-all">
      <CardContent className="p-4 flex items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-1.5">
            {icon}
            <span className="text-xs font-bold text-[#081B4B] dark:text-white truncate">
              {title}
            </span>
          </div>
          <div className="text-lg font-extrabold text-[#081B4B] dark:text-white">
            {count}{" "}
            <span className="text-xs font-semibold text-slate-400">/ {total}</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {subtitle}
          </div>
        </div>

        <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
          <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
            <circle
              cx="32"
              cy="32"
              r={radius}
              fill="none"
              stroke={trackColor}
              strokeWidth="6"
            />
            <circle
              cx="32"
              cy="32"
              r={radius}
              fill="none"
              stroke={color}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              style={{ transition: "stroke-dashoffset 700ms cubic-bezier(0.22, 1, 0.36, 1)" }}
            />
          </svg>
          <span className="absolute text-xs font-extrabold" style={{ color }}>
            {clampedPct}%
          </span>
        </div>
      </CardContent>
    </Card>
  );
};
