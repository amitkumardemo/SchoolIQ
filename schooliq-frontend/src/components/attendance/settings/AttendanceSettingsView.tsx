"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Save,
  CheckCircle2,
  Clock,
  Cpu,
  GraduationCap,
  Users,
  Bell,
  Calendar,
  Play,
  Loader2,
  ArrowLeftRight,
  LogIn,
  ScanLine,
  Copy,
  Check,
  Fingerprint,
  Camera,
  Link2,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { useToast } from "@/components/ui/Toast";
import { getActiveAuthSession } from "@/services/masterAdminStore";

interface PolicyState {
  minimumPercentageThreshold: number;
  schoolStartTime: string;
  lateGracePeriodMinutes: number;
  halfDayDepartureTime: string;
  dailySubmissionDeadline: string;
  lateCutoffTime: string;
  absenceAlertTime: string;
  workingDays: string[];
  requirePrincipalApprovalForCorrections: boolean;
  autoSmsAlertOnAbsence: boolean;
  consecutiveDaysAlertTrigger: number;
  autoFinalizeTime: string;
  enablePeriodAttendance: boolean;
  studentRecordingMode: "IN_ONLY" | "IN_AND_OUT";
  studentClosingTime: string;
  halfDayMinMinutes: number;
  minPunchGapMinutes: number;
  autoAbsentEnabled: boolean;
  autoAbsentTime: string;
  overwriteAutoAbsentOnLateScan: boolean;
  annualWorkingDays: number;
  parentAlertMode: "OFF" | "ABSENT_ONLY" | "PRESENT_AND_ABSENT" | "ALL_PUNCHES";
  staffRecordingMode: "IN_ONLY" | "IN_AND_OUT";
  staffStartTime: string;
  staffLateCutoffTime: string;
  staffClosingTime: string;
  staffAutoAbsentEnabled: boolean;
  staffAutoAbsentTime: string;
  duplicateScanCooldownSec: number;
  scannerRequiresEnter: boolean;
}

const DEFAULT_STATE: PolicyState = {
  minimumPercentageThreshold: 75,
  schoolStartTime: "08:30",
  lateGracePeriodMinutes: 15,
  halfDayDepartureTime: "12:00",
  dailySubmissionDeadline: "09:30",
  lateCutoffTime: "08:15",
  absenceAlertTime: "09:00",
  workingDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  requirePrincipalApprovalForCorrections: true,
  autoSmsAlertOnAbsence: true,
  consecutiveDaysAlertTrigger: 3,
  autoFinalizeTime: "18:00",
  enablePeriodAttendance: false,
  studentRecordingMode: "IN_AND_OUT",
  studentClosingTime: "15:00",
  halfDayMinMinutes: 240,
  minPunchGapMinutes: 60,
  autoAbsentEnabled: false,
  autoAbsentTime: "11:00",
  overwriteAutoAbsentOnLateScan: true,
  annualWorkingDays: 250,
  parentAlertMode: "ABSENT_ONLY",
  staffRecordingMode: "IN_AND_OUT",
  staffStartTime: "08:00",
  staffLateCutoffTime: "08:15",
  staffClosingTime: "15:30",
  staffAutoAbsentEnabled: false,
  staffAutoAbsentTime: "10:30",
  duplicateScanCooldownSec: 60,
  scannerRequiresEnter: true,
};

const ALL_DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

function format12Hour(hhmm: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec((hhmm || "").trim());
  if (!m) return hhmm;
  const h = Number(m[1]);
  const min = m[2];
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, "0")}:${min} ${suffix}`;
}

export const AttendanceSettingsView: React.FC = () => {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"student" | "staff" | "devices">("student");
  const [selectedBrand, setSelectedBrand] = useState<"posiflow" | "realtime" | "hikvision" | "essl">("posiflow");
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [settings, setSettings] = useState<PolicyState>(DEFAULT_STATE);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [runningAutoAbsent, setRunningAutoAbsent] = useState(false);

  const schoolCode = getActiveAuthSession()?.tenant?.schoolCode || "SCHOOL";
  const webhookUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/attendance/devices/webhook?school=${encodeURIComponent(schoolCode)}`
      : `/api/attendance/devices/webhook?school=${encodeURIComponent(schoolCode)}`;

  const handleCopyWebhook = async () => {
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopiedWebhook(true);
      toast({ title: "Webhook URL copied", variant: "success" });
      setTimeout(() => setCopiedWebhook(false), 2000);
    } catch {
      toast({ title: "Could not copy URL", variant: "danger" });
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/attendance/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (active && json?.success && json.settings) {
          setSettings((prev) => ({ ...prev, ...json.settings }));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const updateField = <K extends keyof PolicyState>(key: K, value: PolicyState[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    setSavedBanner(false);
  };

  const handleDayToggle = (day: string) => {
    setSettings((prev) => {
      const exists = prev.workingDays.includes(day);
      return {
        ...prev,
        workingDays: exists
          ? prev.workingDays.filter((d) => d !== day)
          : [...prev.workingDays, day],
      };
    });
    setSavedBanner(false);
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/attendance/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Failed to save settings");
      }
      if (json.settings) setSettings((prev) => ({ ...prev, ...json.settings }));
      setSavedBanner(true);
      toast({ title: "Attendance settings saved", variant: "success" });
      setTimeout(() => setSavedBanner(false), 2500);
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : "Failed to save settings",
        variant: "danger",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRunAutoAbsentNow = async () => {
    setRunningAutoAbsent(true);
    try {
      const res = await fetch("/api/attendance/jobs/run/AUTO_ABSENT", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ force: true }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Auto-Absent run failed");
      }
      toast({
        title: `Auto-Absent completed: ${json.markedStudentCount ?? 0} students marked`,
        variant: "success",
      });
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : "Auto-Absent run failed",
        variant: "danger",
      });
    } finally {
      setRunningAutoAbsent(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Attendance Settings"
        breadcrumbs={[
          { label: "Settings", href: "/settings/school-profile" },
          { label: "Attendance Settings" },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/attendance/devices"
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs transition-colors"
            >
              <Cpu className="w-3.5 h-3.5 text-blue-600" />
              <span>Manage Machines</span>
            </Link>
            <Button
              variant="primary"
              size="sm"
              disabled={saving || loading}
              onClick={() => void handleSave()}
              className="h-9 rounded-xl px-4 text-xs"
              leftIcon={
                saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : savedBanner ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )
              }
            >
              {saving ? "Saving..." : savedBanner ? "Saved" : "Save Attendance Settings"}
            </Button>
          </div>
        }
      />

      {/* Section Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-1 shadow-2xs">
        <button
          type="button"
          onClick={() => setActiveTab("student")}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === "student"
              ? "bg-blue-600 text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Student Attendance</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("staff")}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === "staff"
              ? "bg-blue-600 text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          <GraduationCap className="w-3.5 h-3.5" />
          <span>Staff Attendance</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("devices")}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === "devices"
              ? "bg-blue-600 text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          <ScanLine className="w-3.5 h-3.5" />
          <span>Biometric &amp; Posiflow</span>
        </button>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        {activeTab === "student" && (
          <>
            {/* Student Scope Banner */}
            <div className="rounded-xl border border-blue-200/80 bg-blue-50/60 px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-blue-900">
              <span>
                These timing, recording mode, and auto-absent rules apply to{" "}
                <strong>Student registers</strong> and <strong>ID Card QR / Face gate scans</strong>.
              </span>
              <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-bold shrink-0">
                Student Scope
              </span>
            </div>

            {/* Recording Mode Cards */}
            <Card className="border-slate-200/90 shadow-2xs">
              <CardContent className="p-5 space-y-3.5">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Student Attendance Recording Mode
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Choose whether student attendance records entry (In-Time) only or both Entry &amp; Exit (In + Out).
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <button
                    type="button"
                    onClick={() => updateField("studentRecordingMode", "IN_ONLY")}
                    className={`text-left p-4 rounded-xl border-2 transition-all cursor-pointer ${
                      settings.studentRecordingMode === "IN_ONLY"
                        ? "border-amber-400 bg-amber-50/40 dark:bg-amber-950/30 shadow-xs"
                        : "border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] hover:border-slate-300 dark:hover:border-slate-600"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <LogIn className="w-4 h-4 text-amber-600" />
                        <span className="text-xs font-bold text-slate-900">In-Time Only</span>
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                          Recommended
                        </span>
                      </div>
                      <span
                        className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                          settings.studentRecordingMode === "IN_ONLY"
                            ? "border-amber-500 bg-amber-500"
                            : "border-slate-300"
                        }`}
                      >
                        {settings.studentRecordingMode === "IN_ONLY" && (
                          <span className="w-1.5 h-1.5 rounded-full bg-white" />
                        )}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-2 leading-relaxed">
                      Marks attendance on morning entry scan only. Duplicate afternoon scans are ignored and Out-Time stays hidden.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => updateField("studentRecordingMode", "IN_AND_OUT")}
                    className={`text-left p-4 rounded-xl border-2 transition-all cursor-pointer ${
                      settings.studentRecordingMode === "IN_AND_OUT"
                        ? "border-blue-500 bg-blue-50/40 dark:bg-blue-950/30 shadow-xs"
                        : "border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] hover:border-slate-300 dark:hover:border-slate-600"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ArrowLeftRight className="w-4 h-4 text-blue-600" />
                        <span className="text-xs font-bold text-slate-900">In-Time + Out-Time</span>
                      </div>
                      <span
                        className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                          settings.studentRecordingMode === "IN_AND_OUT"
                            ? "border-blue-600 bg-blue-600"
                            : "border-slate-300"
                        }`}
                      >
                        {settings.studentRecordingMode === "IN_AND_OUT" && (
                          <span className="w-1.5 h-1.5 rounded-full bg-white" />
                        )}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-2 leading-relaxed">
                      Tracks both morning Entry and afternoon Exit punches. Uses Minimum IN→OUT Gap to prevent accidental early exit marks.
                    </p>
                  </button>
                </div>
              </CardContent>
            </Card>

            {/* Student Timing Cutoffs + Auto-Absent */}
            <Card className="border-slate-200/90 shadow-2xs">
              <CardContent className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Clock className="w-4 h-4 text-blue-600" />
                      <span>Student Timing Cutoffs</span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Set entry cutoff, grace minutes, late boundary, and auto-absent schedule (IST).
                    </p>
                  </div>
                </div>

                {/* Live Timing Preview Bar */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-slate-700">
                    Timing Flow Preview
                  </span>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500 text-white">
                      Present ≤ {format12Hour(settings.lateCutoffTime)} (+{settings.lateGracePeriodMinutes}m)
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-amber-950">
                      Late &gt; {format12Hour(settings.lateCutoffTime)}
                    </span>
                    {settings.autoAbsentEnabled && (
                      <span className="px-2.5 py-1 rounded-lg bg-rose-500 text-white">
                        Auto-Absent @ {format12Hour(settings.autoAbsentTime)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/30 p-3.5">
                    <label className="block text-[11px] font-bold text-emerald-800 mb-1.5">
                      Present Time (In-Time Cutoff)
                    </label>
                    <input
                      type="time"
                      value={settings.lateCutoffTime}
                      onChange={(e) => updateField("lateCutoffTime", e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800"
                    />
                    <p className="text-[10px] text-slate-500 mt-1">
                      Scans up to this time mark Present.
                    </p>
                  </div>

                  <div className="rounded-xl border border-amber-200/80 bg-amber-50/30 p-3.5">
                    <label className="block text-[11px] font-bold text-amber-800 mb-1.5">
                      Grace Period (Minutes)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={120}
                      value={settings.lateGracePeriodMinutes}
                      onChange={(e) =>
                        updateField("lateGracePeriodMinutes", Number(e.target.value))
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800"
                    />
                    <p className="text-[10px] text-slate-500 mt-1">
                      After cutoff + grace, scan marks Late.
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                      Closing Time (Out)
                    </label>
                    <input
                      type="time"
                      value={settings.studentClosingTime}
                      onChange={(e) => updateField("studentClosingTime", e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800"
                    />
                    <p className="text-[10px] text-slate-500 mt-1">
                      Standard dismissal time.
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                      {settings.studentRecordingMode === "IN_AND_OUT"
                        ? "Min IN → OUT Gap (Min)"
                        : "Half-Day Threshold (Min)"}
                    </label>
                    {settings.studentRecordingMode === "IN_AND_OUT" ? (
                      <input
                        type="number"
                        min={5}
                        max={480}
                        value={settings.minPunchGapMinutes}
                        onChange={(e) => updateField("minPunchGapMinutes", Number(e.target.value))}
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800"
                      />
                    ) : (
                      <input
                        type="number"
                        min={30}
                        max={480}
                        value={settings.halfDayMinMinutes}
                        onChange={(e) => updateField("halfDayMinMinutes", Number(e.target.value))}
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800"
                      />
                    )}
                    <p className="text-[10px] text-slate-500 mt-1">
                      {settings.studentRecordingMode === "IN_AND_OUT"
                        ? "Prevents accidental double-scan OUT."
                        : "Minutes below which half-day applies."}
                    </p>
                  </div>
                </div>

                {/* Automatic Absent Marking Box */}
                <div className="rounded-xl border border-rose-200/90 bg-rose-50/50 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-rose-950">
                          Student Automatic Absent Marking (Auto-Absent)
                        </span>
                        {settings.autoAbsentEnabled && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-rose-800/80 mt-0.5">
                        Automatically marks all un-scanned students as Absent (or On Leave if leave approved) after cutoff time on working days.
                      </p>
                    </div>

                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.autoAbsentEnabled}
                        onChange={(e) => updateField("autoAbsentEnabled", e.target.checked)}
                        className="w-4 h-4 accent-rose-600 rounded cursor-pointer"
                      />
                      <span className="text-xs font-bold text-rose-950">
                        {settings.autoAbsentEnabled ? "Enabled" : "Disabled"}
                      </span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-rose-200/70">
                    <div>
                      <label className="block text-[11px] font-semibold text-rose-900 mb-1">
                        Auto-Absent Cutoff Time
                      </label>
                      <input
                        type="time"
                        value={settings.autoAbsentTime}
                        onChange={(e) => updateField("autoAbsentTime", e.target.value)}
                        className="w-full h-9 px-2.5 rounded-lg border border-rose-200 bg-white text-xs font-bold text-slate-800"
                      />
                    </div>

                    <div className="flex items-end">
                      <label className="flex items-center gap-2 h-9 px-3 rounded-lg border border-rose-200 bg-white w-full cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.overwriteAutoAbsentOnLateScan}
                          onChange={(e) =>
                            updateField("overwriteAutoAbsentOnLateScan", e.target.checked)
                          }
                          className="w-3.5 h-3.5 accent-blue-600"
                        />
                        <span className="text-[11px] font-semibold text-slate-700">
                          Convert Absent → Late if scanned later
                        </span>
                      </label>
                    </div>

                    <div className="flex items-end">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={runningAutoAbsent}
                        onClick={handleRunAutoAbsentNow}
                        className="h-9 w-full rounded-lg border-rose-300 text-rose-800 hover:bg-rose-100 text-xs font-bold"
                        leftIcon={
                          runningAutoAbsent ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Play className="w-3.5 h-3.5" />
                          )
                        }
                      >
                        {runningAutoAbsent ? "Running..." : "Run Auto-Absent Now"}
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Alerts, Working Days & Thresholds */}
            <Card className="border-slate-200/90 shadow-2xs">
              <CardContent className="p-5 space-y-4">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Bell className="w-4 h-4 text-blue-600" />
                  <span>Thresholds, Working Days &amp; Alerts</span>
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Default Annual Working Days
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={366}
                      value={settings.annualWorkingDays}
                      onChange={(e) => updateField("annualWorkingDays", Number(e.target.value))}
                      className="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Minimum Attendance Required (%)
                    </label>
                    <input
                      type="number"
                      min={50}
                      max={100}
                      value={settings.minimumPercentageThreshold}
                      onChange={(e) =>
                        updateField("minimumPercentageThreshold", Number(e.target.value))
                      }
                      className="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800"
                    />
                  </div>

                  <CustomSelect
                    label="Parent Alert Rule"
                    value={settings.parentAlertMode}
                    onChange={(val) =>
                      updateField("parentAlertMode", val as PolicyState["parentAlertMode"])
                    }
                    options={[
                      { value: "ABSENT_ONLY", label: "Absent Only" },
                      { value: "PRESENT_AND_ABSENT", label: "Present & Absent" },
                      { value: "ALL_PUNCHES", label: "All IN / OUT Punches" },
                      { value: "OFF", label: "Alerts Disabled" },
                    ]}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1.5 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-500" />
                      <span>Active Working Days</span>
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {ALL_DAYS.map((day) => {
                        const active = settings.workingDays.includes(day);
                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() => handleDayToggle(day)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                              active
                                ? "bg-blue-600 text-white border-blue-600 shadow-2xs"
                                : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            {day.slice(0, 3)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                      Auto-Finalize Register Time
                    </label>
                    <input
                      type="time"
                      value={settings.autoFinalizeTime}
                      onChange={(e) => updateField("autoFinalizeTime", e.target.value)}
                      className="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        )}

        {activeTab === "staff" && (
          <Card className="border-slate-200/90 shadow-2xs">
            <CardContent className="p-5 space-y-5">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Staff Attendance Timing &amp; Mode
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure separate check-in/out rules for faculty &amp; school staff.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <button
                  type="button"
                  onClick={() => updateField("staffRecordingMode", "IN_ONLY")}
                  className={`text-left p-4 rounded-xl border-2 cursor-pointer ${
                    settings.staffRecordingMode === "IN_ONLY"
                      ? "border-blue-500 bg-blue-50/40"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <span className="text-xs font-bold text-slate-900 block">In-Time Only</span>
                  <span className="text-[11px] text-slate-500">
                    Records staff arrival punch only.
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => updateField("staffRecordingMode", "IN_AND_OUT")}
                  className={`text-left p-4 rounded-xl border-2 cursor-pointer ${
                    settings.staffRecordingMode === "IN_AND_OUT"
                      ? "border-blue-500 bg-blue-50/40"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <span className="text-xs font-bold text-slate-900 block">
                    In-Time + Out-Time
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Tracks entry, exit, and total duty work hours.
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Staff Start Time
                  </label>
                  <input
                    type="time"
                    value={settings.staffStartTime}
                    onChange={(e) => updateField("staffStartTime", e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Staff Late Cutoff
                  </label>
                  <input
                    type="time"
                    value={settings.staffLateCutoffTime}
                    onChange={(e) => updateField("staffLateCutoffTime", e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Staff Closing Time
                  </label>
                  <input
                    type="time"
                    value={settings.staffClosingTime}
                    onChange={(e) => updateField("staffClosingTime", e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs font-bold"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.staffAutoAbsentEnabled}
                    onChange={(e) => updateField("staffAutoAbsentEnabled", e.target.checked)}
                    className="w-4 h-4 accent-blue-600"
                  />
                  <span className="text-xs font-bold text-slate-800">
                    Enable Staff Auto-Absent Marking
                  </span>
                </label>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-600">Cutoff Time:</span>
                  <input
                    type="time"
                    value={settings.staffAutoAbsentTime}
                    onChange={(e) => updateField("staffAutoAbsentTime", e.target.value)}
                    className="h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-bold"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {activeTab === "devices" && (
          <Card className="border-slate-200/90 shadow-2xs">
            <CardContent className="p-5 space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left: Supported Hardware Machine Selector */}
                <div className="lg:col-span-4 space-y-2.5">
                  {(
                    [
                      {
                        id: "posiflow",
                        name: "Posiflow",
                        models: "T-6900 2D / USB QR Scanner",
                        badge: "USB QR",
                        badgeClass: "bg-teal-50 text-teal-700 border-teal-200",
                        icon: ScanLine,
                      },
                      {
                        id: "realtime",
                        name: "Realtime",
                        models: "Pro 304 Mini, RS9, T52",
                        badge: "Fingerprint / Face",
                        badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
                        icon: Fingerprint,
                      },
                      {
                        id: "hikvision",
                        name: "Hikvision",
                        models: "MinMoe Face Terminals",
                        badge: "Face",
                        badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
                        icon: Camera,
                      },
                      {
                        id: "essl",
                        name: "eSSL & ZKTeco",
                        models: "SilkBio, MB160, uFace ADMS",
                        badge: "ADMS",
                        badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
                        icon: Cpu,
                      },
                    ] as const
                  ).map((brand) => {
                    const Icon = brand.icon;
                    const active = selectedBrand === brand.id;
                    return (
                      <button
                        key={brand.id}
                        type="button"
                        onClick={() => setSelectedBrand(brand.id)}
                        className={`w-full text-left p-3.5 rounded-xl border-2 transition-all flex items-center justify-between gap-2 cursor-pointer ${
                          active
                            ? "border-blue-500 bg-blue-50/40 shadow-xs"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                              active ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900">{brand.name}</div>
                            <div className="text-[11px] text-slate-500 truncate">{brand.models}</div>
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${brand.badgeClass}`}
                        >
                          {brand.badge}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Right: Selected Device Configuration & Webhook URL */}
                <div className="lg:col-span-8 space-y-4">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {selectedBrand === "posiflow"
                            ? "Posiflow USB 2D / QR Scanner Configuration"
                            : selectedBrand === "realtime"
                              ? "Realtime Biometric Device Configuration"
                              : selectedBrand === "hikvision"
                                ? "Hikvision MinMoe Terminal Configuration"
                                : "eSSL & ZKTeco ADMS Push Configuration"}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {selectedBrand === "posiflow"
                            ? "Plug-and-play USB Keyboard-Wedge scanner using Student Admission No QR on ID cards."
                            : "Configure device cloud push URL to sync face/fingerprint attendance automatically."}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button href="/attendance/kiosk" variant="outline" size="sm">
                          Open Gate Kiosk
                        </Button>
                        <Button href="/attendance/devices" variant="primary" size="sm">
                          Manage Machines
                        </Button>
                      </div>
                    </div>

                    {selectedBrand !== "posiflow" && (
                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-bold text-slate-700">
                          Server Webhook URL (Paste in Machine Settings)
                        </label>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 flex items-center gap-2 h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs font-mono text-slate-700 truncate">
                            <Link2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{webhookUrl}</span>
                          </div>
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            onClick={handleCopyWebhook}
                            className="h-9 rounded-xl px-3.5 shrink-0"
                            leftIcon={
                              copiedWebhook ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )
                            }
                          >
                            {copiedWebhook ? "Copied" : "Copy URL"}
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* 3-Step Setup Guide */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                      <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-1">
                        <span className="inline-block px-2 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">
                          1. Connection Mode
                        </span>
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          {selectedBrand === "posiflow"
                            ? "Connect Posiflow via USB. Set scanner to USB HID Keyboard mode with Enter/CR suffix."
                            : "Open Machine Menu → Comm → Ethernet/WiFi, enable DHCP, and enable Cloud / Push mode."}
                        </p>
                      </div>
                      <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-1">
                        <span className="inline-block px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          2. {selectedBrand === "posiflow" ? "Open Gate Kiosk" : "Server Push"}
                        </span>
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          {selectedBrand === "posiflow"
                            ? "Open Gate Kiosk in Chrome and keep Scanner Focus Locked active."
                            : "Paste the Webhook URL above into Server URL with Request Interval set to 1 sec."}
                        </p>
                      </div>
                      <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-1">
                        <span className="inline-block px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                          3. Student ID Match
                        </span>
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          {selectedBrand === "posiflow"
                            ? "Print Student ID Card — its QR encodes Student Admission No for instant Present/Late marking."
                            : "Enroll user in machine with User ID matching exact Student Admission No or Staff ID."}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Posiflow & Duplicate Guard Controls */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Duplicate Scan Cooldown (Seconds)
                      </label>
                      <input
                        type="number"
                        min={5}
                        max={3600}
                        value={settings.duplicateScanCooldownSec}
                        onChange={(e) =>
                          updateField("duplicateScanCooldownSec", Number(e.target.value))
                        }
                        className="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs font-bold"
                      />
                      <p className="text-[10px] text-slate-500 mt-1">
                        Ignores repeat scans of the same ID card within this window.
                      </p>
                    </div>

                    <div className="flex items-center">
                      <label className="flex items-center gap-2.5 p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 w-full cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.scannerRequiresEnter}
                          onChange={(e) => updateField("scannerRequiresEnter", e.target.checked)}
                          className="w-4 h-4 accent-blue-600"
                        />
                        <div>
                          <span className="text-xs font-bold text-slate-800 block">
                            Scanner Sends Enter / CR Suffix (USB-KBW)
                          </span>
                          <span className="text-[10px] text-slate-500">
                            Enabled by default for Posiflow 2D USB scanners.
                          </span>
                        </div>
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </form>
    </div>
  );
};
