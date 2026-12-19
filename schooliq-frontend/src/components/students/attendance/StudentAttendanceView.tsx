"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  QrCode,
  Volume2,
  VolumeX,
  Sparkles,
  Search,
  Save,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { StudentsNav } from "@/components/students/StudentsNav";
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
  studentName?: string;
  source?: string;
  status?: string;
  time?: string;
}

export const StudentAttendanceView: React.FC = () => {
  const { toast } = useToast();
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [statusMap, setStatusMap] = useState<Record<string, string>>({});
  const [logs, setLogs] = useState<KioskLog[]>([]);
  const [qrInput, setQrInput] = useState("");
  const [voiceOn, setVoiceOn] = useState(true);
  const [classFilter, setClassFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isPunching, setIsPunching] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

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
      setStudents(list);
      setLogs(Array.isArray(logJson?.logs) ? logJson.logs : []);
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
    () => Array.from(new Set(students.map((s) => s.className).filter(Boolean))),
    [students]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const matchClass = classFilter === "all" || s.className === classFilter;
      const matchSearch =
        !q || s.name.toLowerCase().includes(q) || s.admissionNo.toLowerCase().includes(q);
      return matchClass && matchSearch;
    });
  }, [students, classFilter, search]);

  const counts = useMemo(() => {
    const vals = students.map((s) => statusMap[s.id] || "UNMARKED");
    const present = vals.filter((v) => v === "PRESENT").length;
    const late = vals.filter((v) => v === "LATE").length;
    const absent = vals.filter((v) => v === "ABSENT").length;
    const qrCount = logs.filter((l) => String(l.source || "").includes("QR")).length;
    const manualCount = present + late + absent;
    return { total: students.length, present, late, absent, qrCount, manualCount };
  }, [students, statusMap, logs]);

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
        toast({ title: "Mark at least one student status before saving.", variant: "warning" });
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
      toast({ title: "Student attendance register saved!", variant: "success" });
    } catch {
      toast({ title: "Could not save daily attendance", variant: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Student Attendance & QR Scanner"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Students", href: "/students" },
          { label: "Attendance" },
        ]}
        actions={
          <Button
            size="sm"
            isLoading={isSaving}
            onClick={() => void handleSaveRegister()}
            leftIcon={<Save className="h-4 w-4" />}
          >
            Save Register
          </Button>
        }
      />

      <StudentsNav />

      {/* QR Scanner Banner */}
      <div className="rounded-2xl bg-[#0B2447] text-white p-5 space-y-4 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-white/10 flex items-center justify-center">
              <QrCode className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold">
                Student QR Attendance Scanner{" "}
                <span className="ml-2 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] text-emerald-300">
                  USB QR Ready
                </span>
              </h2>
              <p className="text-xs text-slate-300">
                Scan Student ID Card QR code or enter Admission No. for instant check-in
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                speakFemale("Thank you Student, your today attendance is marked.")
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-semibold"
            >
              <Sparkles className="h-3.5 w-3.5" /> Test Voice
            </button>
            <button
              type="button"
              onClick={() => setVoiceOn(!voiceOn)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold",
                voiceOn ? "bg-emerald-600 text-white" : "bg-slate-700 text-slate-300"
              )}
            >
              {voiceOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              {voiceOn ? "Female Voice ON" : "Voice OFF"}
            </button>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handlePunch();
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={qrInput}
            onChange={(e) => setQrInput(e.target.value)}
            placeholder="Scan Student QR (sqiqstudent.xxx) or enter Admission No..."
            className="flex-1 rounded-xl bg-white text-slate-900 px-4 py-2.5 text-xs font-medium"
          />
          <Button type="submit" isLoading={isPunching}>
            Punch Attendance
          </Button>
        </form>
      </div>

      {/* Animated Mode Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          { label: "Total Active", val: counts.total, color: "text-slate-900 dark:text-white" },
          { label: "QR Scan Mode", val: counts.qrCount, color: "text-blue-600" },
          { label: "Present Today", val: counts.present, color: "text-emerald-600" },
          { label: "Late Entry", val: counts.late, color: "text-amber-600" },
          { label: "Absent", val: counts.absent, color: "text-rose-600" },
        ].map((c) => (
          <Card key={c.label}>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-500">{c.label}</p>
                <p className={cn("text-2xl font-extrabold mt-1", c.color)}>{c.val}</p>
              </div>
              <div className="h-10 w-10 rounded-full border-4 border-blue-500/20 border-t-blue-600 flex items-center justify-center text-[10px] font-bold text-blue-600">
                {counts.total > 0 ? Math.round((c.val / counts.total) * 100) : 0}%
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters + Mark All */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
          />
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
          >
            <option value="all">All Classes</option>
            {classes.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student..."
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-8 pr-3 py-2 text-xs"
            />
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            const next: Record<string, string> = { ...statusMap };
            for (const s of filtered) next[s.id] = "PRESENT";
            setStatusMap(next);
          }}
          leftIcon={<CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
        >
          Mark All Present
        </Button>
      </div>

      {/* Register Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Class &amp; Section</th>
                <th className="py-3 px-4 text-center">Attendance Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={3} className="py-10 text-center text-slate-500">
                    <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
                    Loading student register...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-10 text-center text-slate-500">
                    No active students found.
                  </td>
                </tr>
              ) : (
                filtered.map((stu) => {
                  const cur = statusMap[stu.id] || "";
                  return (
                    <tr key={stu.id}>
                      <td className="py-3 px-4">
                        <p className="font-bold text-slate-900 dark:text-white">{stu.name}</p>
                        <p className="text-[10px] font-mono text-slate-500">{stu.admissionNo}</p>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {stu.className} - {stu.sectionName}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          {[
                            { code: "P", val: "PRESENT", active: "bg-emerald-600 text-white" },
                            { code: "L", val: "LATE", active: "bg-amber-500 text-white" },
                            { code: "A", val: "ABSENT", active: "bg-rose-600 text-white" },
                            { code: "OL", val: "ON_LEAVE", active: "bg-blue-600 text-white" },
                          ].map((btn) => (
                            <button
                              key={btn.code}
                              type="button"
                              onClick={() =>
                                setStatusMap((prev) => ({ ...prev, [stu.id]: btn.val }))
                              }
                              className={cn(
                                "h-7 w-8 rounded-lg font-bold text-[11px] border transition-colors",
                                cur === btn.val
                                  ? `${btn.active} border-transparent`
                                  : "bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-600"
                              )}
                            >
                              {btn.code}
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
