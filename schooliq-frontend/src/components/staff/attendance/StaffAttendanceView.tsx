"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Search,
  Save,
  QrCode,
  FileSpreadsheet,
  ScanLine,
  UserCheck,
  Users,
  Clock,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { AttendanceStatus } from "@/types/staff";
import { cn } from "@/lib/utils";

interface LiveStaffRow {
  id: string;
  employeeId: string;
  employeeName: string;
  department: string;
  designation: string;
  role: string;
  status: string;
  checkInTime: string;
  checkOutTime: string;
  remarks: string;
  deviceSource: string;
}

type AttendanceEntry = {
  status: AttendanceStatus;
  checkIn: string;
  checkOut: string;
  remarks: string;
  isSavedInDb: boolean;
  source: string;
};

export const StaffAttendanceView: React.FC = () => {
  const { toast } = useToast();
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedRole, setSelectedRole] = useState("ALL");
  const [selectedDepartment, setSelectedDepartment] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [liveStaff, setLiveStaff] = useState<LiveStaffRow[]>([]);
  const [attendanceState, setAttendanceState] = useState<Record<string, AttendanceEntry>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Bulk apply controls
  const [bulkStatus, setBulkStatus] = useState<AttendanceStatus>("Present");
  const [bulkIn, setBulkIn] = useState("09:00");
  const [bulkOut, setBulkOut] = useState("17:00");

  const loadLiveStaff = useCallback(async (dateVal: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/attendance/staff?date=${encodeURIComponent(dateVal)}`, {
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(json?.staff)) {
        const list = json.staff as LiveStaffRow[];
        setLiveStaff(list);
        const mapped: Record<string, AttendanceEntry> = {};
        list.forEach((s) => {
          const isSavedInDb = s.status !== "Not Marked";
          const normalizedStatus: AttendanceStatus =
            s.status === "Present" ||
            s.status === "Absent" ||
            s.status === "Late" ||
            s.status === "On Leave"
              ? s.status
              : s.status === "Half Day"
              ? "Half-day"
              : "Absent";
          mapped[s.id] = {
            status: normalizedStatus,
            checkIn: s.checkInTime || "",
            checkOut: s.checkOutTime || "",
            remarks: s.remarks || "",
            isSavedInDb,
            source: s.deviceSource || "",
          };
        });
        setAttendanceState(mapped);
      }
    } catch {
      // Backend unavailable
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLiveStaff(selectedDate);
  }, [selectedDate, loadLiveStaff]);

  const departments = useMemo(() => {
    return Array.from(new Set(liveStaff.map((s) => s.department).filter(Boolean))).sort();
  }, [liveStaff]);

  const roles = useMemo(() => {
    return Array.from(new Set(liveStaff.map((s) => s.role).filter(Boolean))).sort();
  }, [liveStaff]);

  const filteredStaff = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return liveStaff.filter((s) => {
      const matchesRole = selectedRole === "ALL" || s.role === selectedRole;
      const matchesDept = selectedDepartment === "ALL" || s.department === selectedDepartment;
      const matchesSearch =
        !q ||
        s.employeeName.toLowerCase().includes(q) ||
        s.employeeId.toLowerCase().includes(q) ||
        s.designation.toLowerCase().includes(q);
      return matchesRole && matchesDept && matchesSearch;
    });
  }, [liveStaff, selectedRole, selectedDepartment, searchQuery]);

  // Source-wise counts for animated circular rings
  const sourceStats = useMemo(() => {
    const total = liveStaff.length;
    const entries = Object.values(attendanceState);
    const savedEntries = entries.filter((e) => e.isSavedInDb);

    const qrCount = savedEntries.filter(
      (e) =>
        e.remarks.toLowerCase().includes("qr") ||
        e.source.toLowerCase().includes("face") ||
        e.source.toLowerCase().includes("biometric")
    ).length;
    const usbCount = savedEntries.filter((e) =>
      e.remarks.toLowerCase().includes("usb")
    ).length;
    const manualCount = savedEntries.filter(
      (e) => e.source === "Admin Manual" && !e.remarks.toLowerCase().includes("qr")
    ).length;
    const presentTotal = savedEntries.filter(
      (e) => e.status === "Present" || e.status === "Late" || e.status === "Half-day"
    ).length;

    return {
      total,
      qrCount,
      usbCount,
      manualCount,
      presentTotal,
      qrPct: total > 0 ? Math.round((qrCount / total) * 100) : 0,
      usbPct: total > 0 ? Math.round((usbCount / total) * 100) : 0,
      manualPct: total > 0 ? Math.round((manualCount / total) * 100) : 0,
      presentPct: total > 0 ? Math.round((presentTotal / total) * 100) : 0,
    };
  }, [liveStaff.length, attendanceState]);

  const handleStatusChange = (id: string, status: AttendanceStatus) => {
    setAttendanceState((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] || { checkIn: "", checkOut: "", remarks: "", isSavedInDb: false, source: "" }),
        status,
      },
    }));
  };

  const handleFieldChange = (
    id: string,
    field: "checkIn" | "checkOut" | "remarks",
    value: string
  ) => {
    setAttendanceState((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] || { status: "Present", checkIn: "", checkOut: "", remarks: "", isSavedInDb: false, source: "" }),
        [field]: value,
      },
    }));
  };

  const handleApplyAll = () => {
    setAttendanceState((prev) => {
      const next = { ...prev };
      filteredStaff.forEach((s) => {
        next[s.id] = {
          ...(next[s.id] || { isSavedInDb: false, source: "Admin Manual" }),
          status: bulkStatus,
          checkIn: bulkStatus === "Present" || bulkStatus === "Late" ? bulkIn : "",
          checkOut: bulkStatus === "Present" || bulkStatus === "Late" ? bulkOut : "",
          remarks: next[s.id]?.remarks || "",
        };
      });
      return next;
    });
    toast({ title: `Applied "${bulkStatus}" to ${filteredStaff.length} staff`, variant: "info" });
  };

  const handleSaveAttendance = async () => {
    const records = filteredStaff.map((s) => {
      const entry = attendanceState[s.id];
      return {
        membershipId: s.id,
        status: entry?.status || "Absent",
        checkInTime: entry?.checkIn || undefined,
        checkOutTime: entry?.checkOut || undefined,
        remarks: entry?.remarks || undefined,
      };
    });
    if (records.length === 0) return;

    setIsSaving(true);
    try {
      const res = await fetch("/api/attendance/staff/mark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: selectedDate, records }),
      });
      if (!res.ok) throw new Error("Failed to save");
      toast({
        title: `Saved attendance & sent email alerts for ${records.length} staff!`,
        variant: "success",
      });
      void loadLiveStaff(selectedDate);
    } catch {
      toast({ title: "Failed to save staff attendance", variant: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Top Indigo Gradient Banner */}
      <div className="rounded-2xl bg-linear-to-r from-[#1E1B4B] via-[#312E81] to-[#3730A3] px-5 py-4 text-white shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
            <UserCheck className="h-5 w-5 text-white" />
          </div>
          <div>
            <span className="inline-block px-2 py-0.5 rounded bg-white/15 text-[10px] font-bold uppercase tracking-wider text-indigo-100">
              Attendance Management
            </span>
            <h1 className="text-lg sm:text-xl font-bold mt-0.5">Staff Daily Attendance</h1>
            <p className="text-xs text-indigo-100/90">
              Mark, track, and manage daily staff attendance across QR, USB Scanner, and Manual entry.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            href="/staff/attendance/qr"
            size="sm"
            className="bg-white hover:bg-slate-100 text-[#1E1B4B] font-bold border-0"
            leftIcon={<QrCode className="h-3.5 w-3.5" />}
          >
            QR Scan
          </Button>
          <Button
            href="/staff/attendance/report"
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
          subtitle="Marked by Admin / HR"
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

      {/* Attendance Search Criteria */}
      <Card className="border-slate-200/80 dark:border-slate-800">
        <CardContent className="p-4 sm:p-5 space-y-4">
          <div>
            <div className="text-xs font-bold text-[#081B4B] dark:text-white">
              Attendance Search Criteria
            </div>
            <div className="text-[11px] text-slate-500">
              Filter staff members by role, department, name, and date
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Select
              label="Role"
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
              options={[
                { value: "ALL", label: "Select Role (All)" },
                ...roles.map((r) => ({ value: r, label: r })),
              ]}
            />
            <Select
              label="Department"
              value={selectedDepartment}
              onChange={(e) => setSelectedDepartment(e.target.value)}
              options={[
                { value: "ALL", label: "Select Department (All)" },
                ...departments.map((d) => ({ value: d, label: d })),
              ]}
            />
            <Input
              label="Search (Name / ID)"
              leftIcon={<Search className="h-3.5 w-3.5" />}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search staff name or ID..."
            />
            <Input
              label="Date *"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Staff Attendance Entry Table */}
      <Card className="border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-[#081B4B] dark:text-white">
              Staff Attendance Entry
            </div>
            <div className="text-xs text-slate-500">
              Mark individual or bulk attendance statuses ({filteredStaff.length} staff shown)
            </div>
          </div>

          <Button
            variant="teal"
            size="sm"
            isLoading={isSaving}
            onClick={() => void handleSaveAttendance()}
            leftIcon={<Save className="h-4 w-4" />}
          >
            Save Attendance
          </Button>
        </div>

        {/* Bulk Mark Toolbar */}
        <div className="px-4 sm:px-5 py-3 bg-slate-50/70 dark:bg-slate-900/40 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Mark all as:
            </span>
            {(["Present", "Late", "Absent", "Half-day", "On Leave"] as AttendanceStatus[]).map(
              (st) => (
                <label key={st} className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="bulk-status"
                    checked={bulkStatus === st}
                    onChange={() => setBulkStatus(st)}
                    className="accent-[#0D9488]"
                  />
                  <span
                    className={cn(
                      "font-semibold",
                      st === "Present"
                        ? "text-emerald-600"
                        : st === "Late"
                        ? "text-amber-600"
                        : st === "Absent"
                        ? "text-rose-600"
                        : st === "Half-day"
                        ? "text-blue-600"
                        : "text-purple-600"
                    )}
                  >
                    {st}
                  </span>
                </label>
              )
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="text-[11px] font-semibold text-emerald-600">In:</label>
            <input
              type="time"
              value={bulkIn}
              onChange={(e) => setBulkIn(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
            />
            <label className="text-[11px] font-semibold text-rose-600 ml-1">Out:</label>
            <input
              type="time"
              value={bulkOut}
              onChange={(e) => setBulkOut(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
            />
            <Button variant="outline" size="xs" onClick={handleApplyAll}>
              Apply All
            </Button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200/80 dark:border-slate-800 text-[10px] font-bold text-slate-500 uppercase">
                <th className="py-3 px-4 w-10">#</th>
                <th className="py-3 px-4">Staff ID</th>
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Role / Dept</th>
                <th className="py-3 px-4 text-center">Attendance Status</th>
                <th className="py-3 px-4">In Time</th>
                <th className="py-3 px-4">Out Time</th>
                <th className="py-3 px-4">Remark</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <div className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" />
                      Loading staff attendance...
                    </div>
                  </td>
                </tr>
              ) : filteredStaff.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No staff records matched your filters.
                  </td>
                </tr>
              ) : (
                filteredStaff.map((s, idx) => {
                  const att = attendanceState[s.id] || {
                    status: "Absent" as AttendanceStatus,
                    checkIn: "",
                    checkOut: "",
                    remarks: "",
                    isSavedInDb: false,
                    source: "",
                  };

                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 text-slate-400 font-mono">{idx + 1}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          {s.employeeId}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#081B4B] dark:text-white">
                            {s.employeeName}
                          </span>
                          {att.isSavedInDb && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                              ✓ Saved
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-[11px] font-bold text-teal-700 dark:text-teal-400 uppercase">
                          {s.designation}
                        </div>
                        <div className="text-[10px] text-slate-400">{s.department}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-2">
                          {(
                            [
                              { key: "Present", label: "P", active: "text-emerald-600" },
                              { key: "Late", label: "L", active: "text-amber-600" },
                              { key: "Absent", label: "A", active: "text-rose-600" },
                              { key: "Half-day", label: "H", active: "text-blue-600" },
                              { key: "On Leave", label: "OL", active: "text-purple-600" },
                            ] as const
                          ).map((opt) => (
                            <label
                              key={opt.key}
                              className="inline-flex items-center gap-1 cursor-pointer"
                            >
                              <input
                                type="radio"
                                name={`status-${s.id}`}
                                checked={att.status === opt.key}
                                onChange={() => handleStatusChange(s.id, opt.key)}
                                className="accent-[#0D9488]"
                              />
                              <span
                                className={cn(
                                  "text-[11px] font-bold",
                                  att.status === opt.key ? opt.active : "text-slate-400"
                                )}
                              >
                                {opt.label}
                              </span>
                            </label>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          value={att.checkIn}
                          onChange={(e) => handleFieldChange(s.id, "checkIn", e.target.value)}
                          placeholder="In"
                          className="w-20 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px]"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          value={att.checkOut}
                          onChange={(e) => handleFieldChange(s.id, "checkOut", e.target.value)}
                          placeholder="Out"
                          className="w-20 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px]"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          value={att.remarks}
                          onChange={(e) => handleFieldChange(s.id, "remarks", e.target.value)}
                          placeholder="Remark"
                          className="w-32 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                        />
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

/* Animated SVG Circular Progress Ring Card */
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

        {/* Animated Circular Ring */}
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
          <span
            className="absolute text-xs font-extrabold"
            style={{ color }}
          >
            {clampedPct}%
          </span>
        </div>
      </CardContent>
    </Card>
  );
};
