/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ScanLine,
  Volume2,
  VolumeX,
  CheckCircle2,
  AlertCircle,
  Loader2,
  GraduationCap,
  Sparkles,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import {
  playErrorTone,
  speakStaffAttendanceGreeting,
} from "@/lib/attendanceVoice";
import { cn } from "@/lib/utils";
import { CameraQrScanner } from "@/components/attendance/CameraQrScanner";

interface ScanResult {
  success: boolean;
  message: string;
  spokenText?: string;
  direction?: "IN" | "OUT";
  alreadyMarked?: boolean;
  staff?: {
    employeeId: string;
    fullName: string;
    designation: string;
    department: string;
    photoUrl?: string | null;
  };
}

interface StaffQrScannerCardProps {
  onPunchSuccess?: () => void;
}

export const StaffQrScannerCard: React.FC<StaffQrScannerCardProps> = ({
  onPunchSuccess,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [scanCode, setScanCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [lastResult, setLastResult] = useState<ScanResult | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handlePunch = async (rawInput?: string) => {
    const code = (rawInput ?? scanCode).trim();
    if (!code || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/attendance/kiosk/punch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, source: "POSIFLOW_T6900_QR" }),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok || !json?.success) {
        playErrorTone();
        setLastResult({
          success: false,
          message: json?.message || `No active staff or student matched "${code}".`,
        });
        return;
      }

      const personName =
        json.staff?.fullName || json.student?.fullName || "Staff Member";
      const direction: "IN" | "OUT" = json.direction === "OUT" ? "OUT" : "IN";
      const alreadyMarked = Boolean(json.alreadyMarked);

      const spokenText = speakStaffAttendanceGreeting({
        name: personName,
        direction,
        alreadyMarked,
        enabled: voiceEnabled,
      });

      setLastResult({
        success: true,
        direction,
        alreadyMarked,
        spokenText,
        message: alreadyMarked
          ? `${personName} already marked for today (${direction}).`
          : `${personName} — ${direction === "IN" ? "Check-In" : "Check-Out"} marked!`,
        staff: {
          employeeId: json.staff?.employeeId || json.student?.admissionNo || code,
          fullName: personName,
          designation: json.staff?.designation || json.student?.className || "Faculty",
          department: json.staff?.department || json.student?.sectionName || "Academics",
          photoUrl: json.student?.photoUrl || null,
        },
      });
      setScanCode("");
      onPunchSuccess?.();
    } catch {
      playErrorTone();
      setLastResult({
        success: false,
        message: "Unable to connect to attendance server.",
      });
    } finally {
      setIsSubmitting(false);
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  };

  return (
    <Card className="border-slate-200/80 dark:border-slate-800 overflow-hidden">
      <div className="bg-linear-to-r from-[#081B4B] via-[#0f2766] to-[#114B4F] px-5 py-3.5 text-white flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center">
            <ScanLine className="h-4 w-4 text-[#19D3AE]" />
          </div>
          <div>
            <div className="text-xs sm:text-sm font-bold flex items-center gap-2">
              Staff &amp; Faculty QR Attendance Scanner
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/20 text-emerald-200 border border-emerald-400/30">
                USB QR Ready
              </span>
            </div>
            <div className="text-[11px] text-slate-300">
              Scan Staff ID Card QR code or enter Employee ID (e.g. EMP-0001) for instant Check-In / Check-Out
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            title="Test Voice"
            aria-label="Test Voice"
            onClick={() =>
              speakStaffAttendanceGreeting({
                name: "Amit Kumar",
                direction: "IN",
                enabled: true,
              })
            }
            className="uiverse-pill-btn uiverse-pill-sm bg-white/10 hover:bg-white/20 text-white"
          >
            <span className="uiverse-pill-icon"><Sparkles className="h-3.5 w-3.5 text-[#F9B515]" /></span>
            <span className="uiverse-pill-label">Test Voice</span>
          </button>
          <button
            type="button"
            title={voiceEnabled ? "Mute Voice" : "Enable Voice"}
            aria-label={voiceEnabled ? "Mute Voice" : "Enable Voice"}
            onClick={() => setVoiceEnabled((v) => !v)}
            className={cn(
              "uiverse-pill-btn uiverse-pill-sm border",
              voiceEnabled
                ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-100"
                : "bg-white/10 border-white/20 text-slate-300"
            )}
          >
            <span className="uiverse-pill-icon">
              {voiceEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </span>
            <span className="uiverse-pill-label">
              {voiceEnabled ? "Female Voice ON" : "Voice Muted"}
            </span>
          </button>
        </div>
      </div>

      <CardContent className="p-4 sm:p-5 space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handlePunch();
          }}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
        >
          <div className="relative flex-1">
            <ScanLine className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#2563EB]" />
            <input
              ref={inputRef}
              type="text"
              value={scanCode}
              onChange={(e) => setScanCode(e.target.value)}
              placeholder="Scan Staff ID Card QR (sqiqstaff...) or type Employee ID (EMP-0001)..."
              className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-hidden focus:border-[#2563EB] focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={!scanCode.trim() || isSubmitting}
            isLoading={isSubmitting}
            className="sm:px-5"
          >
            {isSubmitting ? "Marking..." : "Punch Attendance"}
          </Button>
        </form>

        <CameraQrScanner
          label="Live Camera Staff QR Scanner"
          onScan={(decodedText) => {
            void handlePunch(decodedText);
          }}
        />

        {lastResult && (
          <div
            className={cn(
              "p-3.5 rounded-xl border flex items-center justify-between gap-3 animate-in fade-in duration-200",
              lastResult.success
                ? "bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20"
                : "bg-rose-50/70 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20"
            )}
          >
            <div className="flex items-center gap-3 min-w-0">
              {lastResult.success && lastResult.staff ? (
                lastResult.staff.photoUrl ? (
                  <img
                    src={lastResult.staff.photoUrl}
                    alt={lastResult.staff.fullName}
                    className="w-11 h-11 rounded-xl object-cover border border-emerald-300 shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <GraduationCap className="h-5 w-5" />
                  </div>
                )
              ) : (
                <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertCircle className="h-5 w-5" />
                </div>
              )}

              <div className="min-w-0">
                <div
                  className={cn(
                    "text-xs font-bold flex items-center gap-1.5",
                    lastResult.success
                      ? "text-emerald-900 dark:text-emerald-200"
                      : "text-rose-800 dark:text-rose-300"
                  )}
                >
                  {lastResult.success && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />}
                  <span className="truncate">{lastResult.message}</span>
                </div>
                {lastResult.spokenText && (
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-300/80 mt-0.5 italic truncate">
                    &ldquo;{lastResult.spokenText}&rdquo;
                  </div>
                )}
              </div>
            </div>

            {lastResult.success && lastResult.direction && (
              <span
                className={cn(
                  "px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0",
                  lastResult.direction === "IN"
                    ? "bg-emerald-600 text-white"
                    : "bg-[#081B4B] text-white"
                )}
              >
                {lastResult.direction}
              </span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
