"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ScanLine,
  Camera,
  CheckCircle2,
  Clock,
  RefreshCw,
  Volume2,
  VolumeX,
  ExternalLink,
  AlertCircle,
  Lock,
  Unlock,
  Settings,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { AttendanceNav } from "@/components/attendance/AttendanceNav";
import { CameraQrScanner } from "@/components/attendance/CameraQrScanner";
import { resolveMediaSrc } from "@/lib/studentMappers";
import { speakStaffAttendanceGreeting } from "@/lib/attendanceVoice";

interface KioskStudent {
  id: string;
  admissionNo: string;
  rollNumber: string;
  fullName: string;
  photoUrl: string | null;
  className: string;
  sectionName: string;
}

interface KioskPunchLog {
  id: string;
  studentId: string;
  studentName: string;
  admissionNo: string;
  rollNumber: string;
  className: string;
  sectionName: string;
  photoUrl?: string | null;
  direction?: string;
  punchTimestamp: string;
  punchTimeDisplay: string;
  source: string;
  deviceName: string;
  gateName?: string;
  status?: string;
  confidenceScore?: number;
}

interface PunchFeedback {
  success: boolean;
  message: string;
  isDuplicate?: boolean;
  direction?: string;
  status?: string;
  student?: {
    id: string;
    admissionNumber: string;
    rollNo: string;
    fullName: string;
    firstName: string;
    lastName: string;
    currentClass: string;
    currentSection: string;
    photoUrl: string | null;
  };
  punchLog?: KioskPunchLog;
}

function playFeedbackTone(kind: "success" | "warn" | "error", muted: boolean) {
  if (muted || typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    if (kind === "success") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(1320, now + 0.08);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (kind === "warn") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(620, now);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.2);
    } else {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(220, now);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.start(now);
      osc.stop(now + 0.3);
    }
  } catch {
    // Ignore audio context restriction errors
  }
}

export const AttendanceKioskView: React.FC = () => {
  const searchParams = useSearchParams();
  const autoScanCode = searchParams.get("autoScan");

  const [students, setStudents] = useState<KioskStudent[]>([]);
  const [punchLogs, setPunchLogs] = useState<KioskPunchLog[]>([]);
  const [barcodeInput, setBarcodeInput] = useState("");
  const [selectedStudentCode, setSelectedStudentCode] = useState("");
  const [lastResult, setLastResult] = useState<PunchFeedback | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [muted, setMuted] = useState(false);
  const [lockFocus, setLockFocus] = useState(true);
  const [scannerRequiresEnter, setScannerRequiresEnter] = useState(true);
  const [recordingMode, setRecordingMode] = useState<"IN_ONLY" | "IN_AND_OUT">("IN_AND_OUT");
  const [currentTime, setCurrentTime] = useState("");
  const [currentDateStr, setCurrentDateStr] = useState("");

  const inputRef = useRef<HTMLInputElement>(null);
  const hasAutoScannedRef = useRef(false);
  const inFlightRef = useRef(false);

  const loadKioskData = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const [stuRes, logRes, setRes] = await Promise.all([
        fetch("/api/attendance/kiosk/students", { cache: "no-store" }),
        fetch("/api/attendance/kiosk/logs", { cache: "no-store" }),
        fetch("/api/attendance/settings", { cache: "no-store" }),
      ]);
      const [stuJson, logJson, setJson] = await Promise.all([
        stuRes.json().catch(() => null),
        logRes.json().catch(() => null),
        setRes.json().catch(() => null),
      ]);

      if (stuJson?.success && Array.isArray(stuJson.students)) {
        setStudents(stuJson.students);
        setSelectedStudentCode((prev) => prev || stuJson.students[0]?.admissionNo || "");
      }
      if (logJson?.success && Array.isArray(logJson.logs)) {
        setPunchLogs(logJson.logs);
      }
      if (setJson?.success && setJson.settings) {
        if (typeof setJson.settings.scannerRequiresEnter === "boolean") {
          setScannerRequiresEnter(setJson.settings.scannerRequiresEnter);
        }
        if (setJson.settings.studentRecordingMode === "IN_ONLY") {
          setRecordingMode("IN_ONLY");
        } else {
          setRecordingMode("IN_AND_OUT");
        }
      }
    } catch {
      // ignore transient load failure
    } finally {
      setLoadingLogs(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadKioskData();
    }, 0);
    return () => clearTimeout(t);
  }, [loadKioskData]);

  const submitPunch = useCallback(
    async (
      rawCode: string,
      source: "POSIFLOW_T6900_QR" | "REALTIME_304MINI_FACE" = "POSIFLOW_T6900_QR",
      extra?: { confidenceScore?: number; gateName?: string }
    ) => {
      const cleanCode = rawCode.replace(/[\r\n\t]+/g, "").trim();
      if (!cleanCode || inFlightRef.current) return;

      inFlightRef.current = true;
      setSubmitting(true);
      try {
        const res = await fetch("/api/attendance/kiosk/punch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code: cleanCode,
            source,
            gateName:
              extra?.gateName ||
              (source === "REALTIME_304MINI_FACE"
                ? "Academic Block - Face Terminal"
                : "Main Gate - Posiflow Scanner"),
            ...(extra?.confidenceScore !== undefined
              ? { confidenceScore: extra.confidenceScore }
              : {}),
          }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.success) {
          const msg = json?.message || `No active student matched "${cleanCode}".`;
          setLastResult({ success: false, message: msg });
          playFeedbackTone("error", muted);
        } else {
          const feedback: PunchFeedback = {
            success: true,
            isDuplicate: Boolean(json.isDuplicate),
            direction: json.direction,
            status: json.status,
            student: json.student,
            punchLog: json.punchLog,
            message: json.isDuplicate
              ? `${json.student?.fullName} already marked ${json.status} (${json.direction}).`
              : `${json.student?.fullName} marked ${json.status} (${json.direction}).`,
          };
          setLastResult(feedback);
          if (json.entityType === "STAFF") {
            speakStaffAttendanceGreeting({
              name: json.staff?.fullName || json.student?.fullName || "Teacher",
              direction: json.direction === "OUT" ? "OUT" : "IN",
              alreadyMarked: Boolean(json.alreadyMarked || json.isDuplicate),
              enabled: !muted,
            });
          } else {
            playFeedbackTone(
              json.isDuplicate || json.status === "Late" ? "warn" : "success",
              muted
            );
          }
          if (json.punchLog) {
            setPunchLogs((prev) => [
              json.punchLog,
              ...prev.filter((p) => p.id !== json.punchLog.id),
            ]);
          }
        }
      } catch {
        setLastResult({
          success: false,
          message: "Unable to reach attendance server. Please retry.",
        });
        playFeedbackTone("error", muted);
      } finally {
        setBarcodeInput("");
        setSubmitting(false);
        inFlightRef.current = false;
        if (lockFocus) {
          setTimeout(() => inputRef.current?.focus(), 30);
        }
      }
    },
    [lockFocus, muted]
  );

  // Live clock ticker (IST)
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: true,
          timeZone: "Asia/Kolkata",
        })
      );
      setCurrentDateStr(
        now.toLocaleDateString("en-IN", {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
          timeZone: "Asia/Kolkata",
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Posiflow USB HID Keyboard-Wedge global capture (only when cursor is NOT inside an <input>)
  useEffect(() => {
    let buffer = "";
    let lastKeyTime = Date.now();
    let idleTimer: ReturnType<typeof setTimeout> | null = null;

    const flushBuffer = () => {
      const scanned = buffer.trim();
      buffer = "";
      if (scanned.length >= 2) {
        void submitPunch(scanned, "POSIFLOW_T6900_QR");
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      // Avoid double firing when input/textarea/select has focus
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }

      const now = Date.now();
      if (now - lastKeyTime > 120) {
        buffer = "";
      }
      lastKeyTime = now;

      if (e.key === "Enter") {
        if (idleTimer) clearTimeout(idleTimer);
        if (buffer.trim().length >= 2) {
          e.preventDefault();
          flushBuffer();
        }
        return;
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        buffer += e.key;
        if (!scannerRequiresEnter) {
          if (idleTimer) clearTimeout(idleTimer);
          idleTimer = setTimeout(flushBuffer, 200);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      if (idleTimer) clearTimeout(idleTimer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [scannerRequiresEnter, submitPunch]);

  // If scanner doesn't send Enter and user is focused on the input box, auto-submit after brief pause
  useEffect(() => {
    if (scannerRequiresEnter) return;
    const clean = barcodeInput.trim();
    if (clean.length < 3) return;
    const t = setTimeout(() => {
      void submitPunch(clean, "POSIFLOW_T6900_QR");
    }, 220);
    return () => clearTimeout(t);
  }, [barcodeInput, scannerRequiresEnter, submitPunch]);

  // Keep input focused when Lock Focus is active
  useEffect(() => {
    if (lockFocus) {
      inputRef.current?.focus();
    }
  }, [lockFocus]);

  // Auto-scan via query string (?autoScan=1212)
  useEffect(() => {
    if (autoScanCode && !hasAutoScannedRef.current) {
      hasAutoScannedRef.current = true;
      void submitPunch(autoScanCode, "POSIFLOW_T6900_QR");
    }
  }, [autoScanCode, submitPunch]);

  const presentIds = new Set(punchLogs.map((p) => p.studentId));
  const presentCount = presentIds.size;

  return (
    <div className="space-y-5">
      <AttendanceNav />

      {/* Top Dark Kiosk Banner */}
      <div className="bg-[#081B4B] rounded-2xl p-4 sm:p-5 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-blue-900/50">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Gate Kiosk
            </h1>
            <span className="px-2 py-0.5 rounded-md bg-white/10 text-teal-300 text-[10px] font-bold">
              {recordingMode === "IN_ONLY" ? "In-Time Only" : "In + Out Mode"}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              title={lockFocus ? "Unlock Scanner Focus" : "Lock Scanner Focus"}
              aria-label={lockFocus ? "Unlock Scanner Focus" : "Lock Scanner Focus"}
              onClick={() => setLockFocus((v) => !v)}
              className={`uiverse-pill-btn uiverse-pill-sm border ${
                lockFocus
                  ? "bg-teal-500/20 border-teal-400/40 text-teal-200"
                  : "bg-white/10 border-white/15 text-slate-300"
              }`}
            >
              <span className="uiverse-pill-icon">
                {lockFocus ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              </span>
              <span className="uiverse-pill-label">
                {lockFocus ? "Scanner Focus Locked" : "Focus Unlocked"}
              </span>
            </button>
            <button
              type="button"
              title={muted ? "Turn Sound On" : "Mute Sound"}
              aria-label={muted ? "Turn Sound On" : "Mute Sound"}
              onClick={() => setMuted((v) => !v)}
              className="uiverse-pill-btn uiverse-pill-sm bg-white/10 border border-white/15 text-slate-200 hover:bg-white/15"
            >
              <span className="uiverse-pill-icon">
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-teal-300" />}
              </span>
              <span className="uiverse-pill-label">
                {muted ? "Sound Off" : "Beep Sound On"}
              </span>
            </button>
            <Link
              href="/attendance/settings"
              title="Timing Rules"
              aria-label="Timing Rules"
              className="uiverse-pill-btn uiverse-pill-sm bg-white/10 border border-white/15 text-slate-200 hover:bg-white/15"
            >
              <span className="uiverse-pill-icon"><Settings className="w-3.5 h-3.5" /></span>
              <span className="uiverse-pill-label">Timing Rules</span>
            </Link>
          </div>
        </div>

        {/* Digital Clock */}
        <div className="bg-white/10 backdrop-blur-md rounded-xl p-3 border border-white/15 text-right min-w-[200px]">
          <div className="text-[11px] font-semibold text-teal-300 uppercase tracking-wider">
            {currentDateStr || "Today"}
          </div>
          <div className="text-2xl font-mono font-black text-white tracking-widest mt-0.5">
            {currentTime || "--:--:--"}
          </div>
          <div className="text-[10px] text-slate-300 mt-0.5">
            Scanned Today: <strong>{presentCount}</strong> / {students.length} students
          </div>
        </div>
      </div>

      {/* Main Split: Scanner Controls + Live Feedback & Audit Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 space-y-4">
          {/* Station 1B: Live Camera QR Scanner (Students & Staff) */}
          <Card className="shadow-2xs border-slate-200">
            <CardContent className="p-4 space-y-2">
              <CameraQrScanner
                label="Live Camera QR Attendance (Students & Staff)"
                onScan={(decodedText) => {
                  void submitPunch(decodedText, "POSIFLOW_T6900_QR", {
                    gateName: "Main Gate - Camera QR Scanner",
                  });
                }}
              />
            </CardContent>
          </Card>

          {/* Station 1: Posiflow QR / Admission No Scanner */}
          <Card className="shadow-2xs border-slate-200">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <ScanLine className="w-4 h-4 text-teal-600" />
                  <span className="font-bold text-xs text-slate-900">
                    Posiflow QR / Barcode Scanner
                  </span>
                </div>
                <span className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded font-semibold">
                  USB HID Ready
                </span>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">
                Scan Student ID Card QR (Admission No) in front of the Posiflow scanner, or enter Admission No below:
              </p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void submitPunch(barcodeInput, "POSIFLOW_T6900_QR");
                }}
                className="flex items-center gap-2"
              >
                <input
                  ref={inputRef}
                  type="text"
                  autoFocus
                  placeholder="Scan or enter Admission No..."
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  className="flex-1 h-9 px-3 rounded-xl border border-slate-300 text-xs font-mono font-semibold focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 outline-none"
                />
                <Button
                  variant="primary"
                  size="sm"
                  type="submit"
                  disabled={submitting || !barcodeInput.trim()}
                  className="h-9 rounded-xl px-3.5 bg-teal-600 hover:bg-teal-700"
                >
                  {submitting ? "..." : "Punch"}
                </Button>
              </form>

              {students.length > 0 && (
                <div className="pt-2 border-t border-slate-100">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                    Quick Test Scan (Active Students):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {students.slice(0, 6).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => void submitPunch(s.admissionNo, "POSIFLOW_T6900_QR")}
                        className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-teal-100 text-[11px] font-mono text-slate-700 hover:text-teal-900 border border-slate-200 transition-colors cursor-pointer"
                      >
                        {s.fullName.split(" ")[0]} ({s.admissionNo})
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Station 2: Quick Manual / Face Terminal Punch */}
          <Card className="shadow-2xs border-slate-200">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-blue-600" />
                  <span className="font-bold text-xs text-slate-900">
                    Quick Student Select / Face Terminal
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex-1 min-w-0">
                  <CustomSelect
                    value={selectedStudentCode}
                    onChange={setSelectedStudentCode}
                    placeholder="Select student..."
                    searchPlaceholder="Search name or adm no..."
                    options={students.map((s) => ({
                      value: s.admissionNo,
                      label: s.fullName,
                      description: `${s.className}-${s.sectionName}`,
                      badge: s.admissionNo,
                    }))}
                  />
                </div>

                <Button
                  variant="primary"
                  size="sm"
                  type="button"
                  disabled={!selectedStudentCode || submitting}
                  onClick={() =>
                    void submitPunch(selectedStudentCode, "REALTIME_304MINI_FACE", {
                      confidenceScore: 99.4,
                    })
                  }
                  className="h-9 rounded-xl shrink-0"
                >
                  Mark Now
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="flex items-center justify-between px-1 text-xs">
            <Link
              href="/attendance/students"
              className="text-blue-600 font-bold hover:underline flex items-center gap-1"
            >
              <span>Open Student Roll Call</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
            <Link
              href="/attendance/register"
              className="text-teal-700 font-bold hover:underline"
            >
              Monthly Register
            </Link>
          </div>
        </div>

        {/* Right: Punch Feedback + Today's Scan Logs */}
        <div className="lg:col-span-7 space-y-4">
          {lastResult && (
            <div
              className={`rounded-2xl p-4 sm:p-5 border-2 shadow-sm transition-all animate-in fade-in duration-150 ${
                !lastResult.success
                  ? "bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-800 text-rose-950 dark:text-rose-100"
                  : lastResult.isDuplicate
                    ? "bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-100"
                    : "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-400 dark:border-emerald-700 text-emerald-950 dark:text-emerald-100"
              }`}
            >
              {lastResult.success && lastResult.student ? (
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    {lastResult.student.photoUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={
                          resolveMediaSrc(lastResult.student.photoUrl) ||
                          lastResult.student.photoUrl
                        }
                        alt={lastResult.student.fullName}
                        className="w-14 h-14 rounded-xl object-cover border-2 border-white shadow shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-[#081B4B] text-teal-300 font-bold text-lg flex items-center justify-center border-2 border-white shadow shrink-0">
                        {lastResult.student.firstName?.[0] || "S"}
                        {lastResult.student.lastName?.[0] || ""}
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                            lastResult.isDuplicate
                              ? "bg-amber-200 text-amber-900"
                              : "bg-emerald-600 text-white"
                          }`}
                        >
                          {lastResult.status} ({lastResult.direction || "IN"})
                        </span>
                        <span className="text-[11px] font-mono text-slate-600">
                          Adm: {lastResult.student.admissionNumber}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 mt-1 truncate">
                        {lastResult.student.fullName}
                      </h3>
                      <p className="text-xs text-slate-600">
                        {lastResult.student.currentClass} — {lastResult.student.currentSection} •{" "}
                        {lastResult.punchLog?.punchTimeDisplay}
                      </p>
                    </div>
                  </div>
                  <CheckCircle2
                    className={`w-7 h-7 shrink-0 ${
                      lastResult.isDuplicate ? "text-amber-600" : "text-emerald-600"
                    }`}
                  />
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <AlertCircle className="w-6 h-6 text-rose-600 shrink-0" />
                  <div>
                    <h4 className="text-sm font-bold text-rose-900">Scan Failed</h4>
                    <p className="text-xs text-rose-700">{lastResult.message}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Today's Real Database Scan Log */}
          <Card className="border-slate-200 shadow-2xs">
            <CardContent className="p-0">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-slate-500" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Today&apos;s Gate Scans ({punchLogs.length})
                  </h3>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void loadKioskData()}
                  leftIcon={
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingLogs ? "animate-spin" : ""}`} />
                  }
                >
                  Refresh
                </Button>
              </div>

              {punchLogs.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-400">
                  No scans recorded today yet. Scan a Student ID card on the Posiflow scanner to mark attendance.
                </div>
              ) : (
                <div className="overflow-x-auto max-h-[420px]">
                  <table className="w-full text-left border-collapse">
                    <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                      <tr>
                        <th className="py-2.5 px-4">Student</th>
                        <th className="py-2.5 px-3">Adm No</th>
                        <th className="py-2.5 px-3">Dir</th>
                        <th className="py-2.5 px-3">Time</th>
                        <th className="py-2.5 px-4">Device</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {punchLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4">
                            <div className="font-semibold text-slate-900">{log.studentName}</div>
                            <div className="text-[11px] text-slate-500">
                              {log.className}-{log.sectionName}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-mono font-semibold text-slate-700">
                            {log.admissionNo}
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                log.direction === "OUT"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-emerald-100 text-emerald-800"
                              }`}
                            >
                              {log.direction || "IN"}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-700">
                            {log.punchTimeDisplay}
                          </td>
                          <td className="py-2.5 px-4 text-slate-500">{log.deviceName}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
