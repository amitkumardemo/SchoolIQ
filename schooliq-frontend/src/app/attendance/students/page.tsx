"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  Camera,
  CheckCircle2,
  Download,
  Loader2,
  Lock,
  Search,
  Send,
  Unlock,
  Users,
} from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { AttendanceNav } from "@/components/attendance/AttendanceNav";
import { CameraQrScanner } from "@/components/attendance/CameraQrScanner";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { Button } from "@/components/ui/Button";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { useToast } from "@/components/ui/Toast";

type AttStatus = "PRESENT" | "ABSENT" | "LATE" | "HALF_DAY" | "ON_LEAVE";

interface SectionItem {
  id: string;
  name: string;
  _count?: { students: number };
}

interface ClassItem {
  id: string;
  name: string;
  sections: SectionItem[];
}

interface RosterStudent {
  studentId: string;
  admissionNo: string;
  rollNo: string;
  fullName: string;
  photoUrl: string | null;
  status: AttStatus | null;
  remarks: string;
}

interface DailySessionInfo {
  status: string;
  totalStudents?: number;
  markedCount?: number;
  submittedBy?: string | null;
  finalizedBy?: string | null;
  reopenReason?: string | null;
}

export default function AttendancePage() {
  const { toast } = useToast();
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [date, setDate] = useState(() => new Date().toLocaleDateString("en-CA"));
  const [roster, setRoster] = useState<RosterStudent[]>([]);
  const [sessionInfo, setSessionInfo] = useState<DailySessionInfo | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showCameraQr, setShowCameraQr] = useState(false);

  const handleCameraQrScan = async (decodedText: string) => {
    try {
      const res = await fetch("/api/attendance/kiosk/punch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: decodedText, source: "POSIFLOW_T6900_QR" }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        toast({
          title: json?.message || `No student matched "${decodedText}".`,
          variant: "danger",
        });
        return;
      }
      const matchedId = json.student?.id;
      const matchedAdm = json.student?.admissionNumber || json.student?.admissionNo;
      if (matchedId || matchedAdm) {
        setRoster((prev) =>
          prev.map((row) =>
            row.studentId === matchedId || row.admissionNo === matchedAdm
              ? { ...row, status: "PRESENT" }
              : row
          )
        );
      }
      toast({
        title: `${json.student?.fullName || "Student"} marked Present via Camera QR!`,
        variant: "success",
      });
    } catch {
      toast({ title: "Unable to mark QR attendance.", variant: "danger" });
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/attendance/classes", { cache: "no-store" });
        const json = await res.json();
        if (res.ok && json?.success && Array.isArray(json.classes)) {
          setClasses(json.classes);
          const firstSec = json.classes.find((c: ClassItem) => c.sections.length > 0)?.sections[0];
          if (firstSec) setSelectedSectionId(firstSec.id);
        }
      } catch {
        toast({ title: "Unable to load classes", variant: "danger" });
      } finally {
        setLoading(false);
      }
    })();
  }, [toast]);

  useEffect(() => {
    if (!selectedSectionId) return;
    const t = setTimeout(() => {
      setLoading(true);
      fetch(
        `/api/attendance/roster?sectionId=${encodeURIComponent(selectedSectionId)}&date=${encodeURIComponent(date)}`,
        { cache: "no-store" }
      )
        .then((r) => r.json())
        .then((json) => {
          if (json?.success && Array.isArray(json.roster)) {
            setSessionInfo(json.session || null);
            setRoster(
              json.roster.map((s: RosterStudent) => ({
                ...s,
                status: s.status || "PRESENT",
              }))
            );
          }
        })
        .catch(() => toast({ title: "Failed to load roster", variant: "danger" }))
        .finally(() => setLoading(false));
    }, 0);
    return () => clearTimeout(t);
  }, [selectedSectionId, date, toast]);

  const filteredRoster = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return roster;
    return roster.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        s.admissionNo.toLowerCase().includes(q) ||
        s.rollNo.toLowerCase().includes(q)
    );
  }, [roster, search]);

  const counts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    for (const s of roster) {
      if (s.status === "PRESENT") present++;
      else if (s.status === "ABSENT") absent++;
      else if (s.status === "LATE") late++;
    }
    return { present, absent, late, total: roster.length };
  }, [roster]);

  const setStudentStatus = (studentId: string, status: AttStatus) => {
    setRoster((prev) =>
      prev.map((s) => (s.studentId === studentId ? { ...s, status } : s))
    );
  };

  const markAllPresent = () => {
    setRoster((prev) => prev.map((s) => ({ ...s, status: "PRESENT" })));
  };

  const handleSave = async () => {
    if (!selectedSectionId || roster.length === 0) return;
    setSaving(true);
    try {
      const res = await fetch("/api/attendance/mark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sectionId: selectedSectionId,
          date,
          records: roster.map((s) => ({
            studentId: s.studentId,
            status: s.status || "PRESENT",
            remarks: s.remarks || undefined,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Save failed");
      }
      toast({ title: `Saved attendance for ${json.savedCount} students`, variant: "success" });
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : "Failed to save attendance",
        variant: "danger",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleFinalizationAction = async (action: "submit" | "finalize" | "reopen") => {
    if (!selectedSectionId) return;
    let reason: string | undefined;
    if (action === "reopen") {
      const entered = window.prompt("Enter reason for reopening this finalized attendance session:");
      if (!entered?.trim()) return;
      reason = entered.trim();
    }
    try {
      const res = await fetch(`/api/attendance/finalization/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sectionId: selectedSectionId, date, reason }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || `Failed to ${action} session`);
      }
      setSessionInfo(json.session || null);
      toast({ title: `Session ${action} successful`, variant: "success" });
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : "Action failed",
        variant: "danger",
      });
    }
  };

  const handleExportCsv = () => {
    const rows = [
      ["Roll No", "Admission No", "Student Name", "Date", "Status"],
      ...roster.map((s) => [
        s.rollNo || "-",
        s.admissionNo,
        s.fullName,
        date,
        s.status || "PRESENT",
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-${date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <PageHeader
          title="Student Attendance"
          subtitle="Mark daily class attendance with 1-tap mobile controls and finalization workflow."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant={showCameraQr ? "primary" : "outline"}
                size="sm"
                onClick={() => setShowCameraQr((v) => !v)}
                leftIcon={<Camera className="h-4 w-4" />}
              >
                {showCameraQr ? "Hide Camera QR" : "Camera QR Scan"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                iconOnly
                tooltip="Export CSV"
                onClick={handleExportCsv}
                leftIcon={<Download className="h-4 w-4" />}
              />
              <Button
                variant="primary"
                size="sm"
                onClick={handleSave}
                disabled={saving || roster.length === 0 || sessionInfo?.status === "FINALIZED"}
                leftIcon={
                  saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )
                }
              >
                {saving ? "Saving..." : "Save Attendance"}
              </Button>
            </div>
          }
        />

        <AttendanceNav />

        {showCameraQr && (
          <Card className="p-3 sm:p-4">
            <CameraQrScanner
              label="Scan Student ID Card QR (Camera)"
              onScan={(decodedText) => {
                void handleCameraQrScan(decodedText);
              }}
            />
          </Card>
        )}

        {/* Controls Bar */}
        <Card className="p-3 sm:p-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 px-3 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none [color-scheme:light] dark:[color-scheme:dark]"
            />

            <CustomSelect
              value={selectedSectionId}
              onChange={setSelectedSectionId}
              placeholder="Select class & section..."
              searchPlaceholder="Search class or section..."
              options={classes.flatMap((cls) =>
                cls.sections.map((sec) => ({
                  value: sec.id,
                  label: `${cls.name} — ${sec.name}`,
                  badge: `${sec._count?.students ?? 0} stu`,
                }))
              )}
            />

            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
              <Search className="h-4 w-4 text-slate-400 shrink-0" />
              <input
                type="text"
                placeholder="Search name or roll..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
              <span className="text-emerald-600">Present: {counts.present}</span>
              <span className="text-rose-600">Absent: {counts.absent}</span>
              <span className="text-amber-600">Late: {counts.late}</span>
              <span
                className={`px-2 py-0.5 rounded-full border text-[11px] ${
                  sessionInfo?.status === "FINALIZED"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : sessionInfo?.status === "SUBMITTED"
                      ? "bg-blue-50 text-blue-700 border-blue-200"
                      : sessionInfo?.status === "REOPENED"
                        ? "bg-amber-50 text-amber-700 border-amber-200"
                        : "bg-slate-100 text-slate-700 border-slate-200"
                }`}
              >
                Status: {sessionInfo?.status || "DRAFT"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {sessionInfo?.status !== "FINALIZED" && (
                <>
                  <button
                    type="button"
                    title="Mark All Present"
                    aria-label="Mark All Present"
                    onClick={markAllPresent}
                    className="uiverse-pill-btn uiverse-pill-sm bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:border-emerald-800 dark:text-emerald-300"
                  >
                    <span className="uiverse-pill-icon"><CheckCircle2 className="w-3.5 h-3.5" /></span>
                    <span className="uiverse-pill-label">Mark All Present</span>
                  </button>
                  <button
                    type="button"
                    title="Submit Register"
                    aria-label="Submit Register"
                    onClick={() => handleFinalizationAction("submit")}
                    className="uiverse-pill-btn uiverse-pill-sm bg-blue-50 border border-blue-200 text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:border-blue-800 dark:text-blue-300"
                  >
                    <span className="uiverse-pill-icon"><Send className="w-3.5 h-3.5" /></span>
                    <span className="uiverse-pill-label">Submit</span>
                  </button>
                  <button
                    type="button"
                    title="Finalize Register"
                    aria-label="Finalize Register"
                    onClick={() => handleFinalizationAction("finalize")}
                    className="uiverse-pill-btn uiverse-pill-sm bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-700"
                  >
                    <span className="uiverse-pill-icon"><Lock className="w-3.5 h-3.5" /></span>
                    <span className="uiverse-pill-label">Finalize</span>
                  </button>
                </>
              )}
              {sessionInfo?.status === "FINALIZED" && (
                <button
                  type="button"
                  title="Reopen Session"
                  aria-label="Reopen Session"
                  onClick={() => handleFinalizationAction("reopen")}
                  className="uiverse-pill-btn uiverse-pill-sm bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/60 dark:border-amber-800 dark:text-amber-300"
                >
                  <span className="uiverse-pill-icon"><Unlock className="w-3.5 h-3.5" /></span>
                  <span className="uiverse-pill-label">Reopen Session</span>
                </button>
              )}
            </div>
          </div>
        </Card>

        {/* Student Roster */}
        {loading ? (
          <Card className="p-6 text-center">
            <OrbitLoader size="sm" label="loading" />
          </Card>
        ) : filteredRoster.length === 0 ? (
          <Card className="p-8 text-center space-y-2">
            <Users className="h-8 w-8 text-slate-300 mx-auto" />
            <p className="text-xs font-semibold text-slate-600">
              No active students found in this section.
            </p>
          </Card>
        ) : (
          <div className="space-y-2">
            {filteredRoster.map((s) => (
              <Card
                key={s.studentId}
                className="p-3 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                    {s.fullName}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Roll: {s.rollNo || "-"} · {s.admissionNo}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {(
                    [
                      { key: "PRESENT", label: "P", active: "bg-emerald-600 text-white border-emerald-600" },
                      { key: "ABSENT", label: "A", active: "bg-rose-600 text-white border-rose-600" },
                      { key: "LATE", label: "L", active: "bg-amber-500 text-white border-amber-500" },
                    ] as const
                  ).map((btn) => {
                    const isSelected = s.status === btn.key;
                    return (
                      <button
                        key={btn.key}
                        type="button"
                        onClick={() => setStudentStatus(s.studentId, btn.key)}
                        className={`h-8 w-8 rounded-full border text-xs font-bold transition-all active:scale-95 cursor-pointer ${
                          isSelected
                            ? btn.active
                            : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {btn.label}
                      </button>
                    );
                  })}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
