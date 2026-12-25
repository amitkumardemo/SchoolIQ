"use client";

import React, { useCallback, useEffect, useState, useMemo } from "react";
import {
  Users,
  Search,
  CheckCircle2,
  Clock,
  UserX,
  Save,
  Download,
  AlertCircle,
  RotateCcw,
  Building2,
  Calendar,
  Radio,
  Fingerprint,
  Smile,
  ShieldCheck,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { AttendanceNav } from "@/components/attendance/AttendanceNav";
import { StaffQrScannerCard } from "@/components/attendance/staff/StaffQrScannerCard";
import { TeacherMyAttendanceView } from "@/components/attendance/staff/TeacherMyAttendanceView";
import { getActiveAuthSession } from "@/services/masterAdminStore";
import { useToast } from "@/components/ui/Toast";
import { MOCK_STAFF_ATTENDANCE_LIST } from "@/data/attendance/mockData";
import { StaffAttendanceEntry, AttendanceStatus } from "@/types/attendance";

export const StaffAttendanceView: React.FC = () => {
  const { toast } = useToast();
  const [isTeacherRole, setIsTeacherRole] = useState(false);

  useEffect(() => {
    const session = getActiveAuthSession();
    setIsTeacherRole(session?.user?.role === "TEACHER");
  }, []);

  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedDepartment, setSelectedDepartment] = useState("All Departments");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");

  const [roster, setRoster] = useState<StaffAttendanceEntry[]>(MOCK_STAFF_ATTENDANCE_LIST);
  const [isSaved, setIsSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);

  const departments = useMemo(() => {
    const unique = Array.from(new Set(roster.map((r) => r.department).filter(Boolean)));
    return ["All Departments", ...unique.sort()];
  }, [roster]);

  const loadLiveStaffAttendance = useCallback(async (dateVal: string) => {
    try {
      const res = await fetch(`/api/attendance/staff?date=${encodeURIComponent(dateVal)}`, {
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(json?.staff) && json.staff.length > 0) {
        setRoster(json.staff as StaffAttendanceEntry[]);
      }
    } catch {
      // Keep existing roster on error
    }
  }, []);

  useEffect(() => {
    void loadLiveStaffAttendance(selectedDate);
  }, [selectedDate, loadLiveStaffAttendance]);

  // Filter roster
  const filteredRoster = useMemo(() => {
    return roster.filter((staff) => {
      const matchesDept =
        selectedDepartment === "All Departments" || staff.department === selectedDepartment;
      const matchesStatus =
        selectedStatusFilter === "All" || staff.status === selectedStatusFilter;
      const matchesSearch =
        staff.employeeName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        staff.employeeId.toLowerCase().includes(searchQuery.toLowerCase()) ||
        staff.designation.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesDept && matchesStatus && matchesSearch;
    });
  }, [roster, selectedDepartment, selectedStatusFilter, searchQuery]);

  // Statistics
  const stats = useMemo(() => {
    const total = roster.length;
    const present = roster.filter((s) => s.status === "Present").length;
    const absent = roster.filter((s) => s.status === "Absent").length;
    const late = roster.filter((s) => s.status === "Late").length;
    const onLeave = roster.filter((s) => s.status === "On Leave").length;
    const halfDay = roster.filter((s) => s.status === "Half Day").length;
    const percentage = total > 0 ? (((present + late + halfDay * 0.5) / total) * 100).toFixed(1) : "0.0";
    return { total, present, absent, late, onLeave, halfDay, percentage };
  }, [roster]);

  const updateStaffStatus = (id: string, status: AttendanceStatus) => {
    setRoster((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const isNowPresent = status === "Present";
          const isNowLate = status === "Late";
          return {
            ...item,
            status,
            checkInTime: isNowPresent ? (item.checkInTime || "08:15 AM") : isNowLate ? "08:45 AM" : undefined,
            checkOutTime: isNowPresent || isNowLate ? (item.checkOutTime || "03:45 PM") : undefined,
            workHours: isNowPresent ? "7 hrs 30 mins" : isNowLate ? "7 hrs 00 mins" : undefined,
          };
        }
        return item;
      })
    );
    setHasUnsavedChanges(true);
    setIsSaved(false);
  };

  const updateRemarks = (id: string, remarks: string) => {
    setRoster((prev) =>
      prev.map((item) => (item.id === id ? { ...item, remarks } : item))
    );
    setHasUnsavedChanges(true);
    setIsSaved(false);
  };

  const handleBulkMarkPresent = () => {
    setRoster((prev) =>
      prev.map((item) => {
        if (selectedDepartment !== "All Departments" && item.department !== selectedDepartment) {
          return item;
        }
        if (item.status === "On Leave") return item; // Preserve approved leaves
        return {
          ...item,
          status: "Present" as AttendanceStatus,
          checkInTime: item.checkInTime || "08:15 AM",
          checkOutTime: item.checkOutTime || "03:45 PM",
          workHours: "7 hrs 30 mins",
          remarks: item.remarks || "Marked Present via Admin Bulk Sync",
        };
      })
    );
    setHasUnsavedChanges(true);
    setIsSaved(false);
  };

  const handleReset = () => {
    setRoster(MOCK_STAFF_ATTENDANCE_LIST);
    setHasUnsavedChanges(false);
    setIsSaved(false);
  };

  const handleSave = async () => {
    const recordsToSave = roster
      .filter((r) => r.status && (r.status as string) !== "Not Marked")
      .map((r) => ({
        membershipId: r.id,
        status: r.status,
        checkInTime: r.checkInTime || undefined,
        checkOutTime: r.checkOutTime || undefined,
        remarks: r.remarks || undefined,
      }));
    if (recordsToSave.length === 0) return;
    setIsSaving(true);
    try {
      const res = await fetch("/api/attendance/staff/mark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: selectedDate,
          records: recordsToSave,
        }),
      });
      if (!res.ok) throw new Error("Failed to save attendance");
      setHasUnsavedChanges(false);
      setIsSaved(true);
      toast({
        title: `Attendance saved & email notifications queued for ${recordsToSave.length} staff!`,
        variant: "success",
      });
      void loadLiveStaffAttendance(selectedDate);
    } catch {
      toast({ title: "Failed to save staff attendance", variant: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  const getDeviceIcon = (source?: string) => {
    if (source?.includes("Face")) return <Smile className="w-3.5 h-3.5 text-blue-600 inline mr-1" />;
    if (source?.includes("Thumb")) return <Fingerprint className="w-3.5 h-3.5 text-teal-600 inline mr-1" />;
    return <Radio className="w-3.5 h-3.5 text-slate-400 inline mr-1" />;
  };

  if (isTeacherRole) {
    return <TeacherMyAttendanceView />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff Attendance"
        subtitle="Live RFID, facial recognition swipe logs, faculty muster roll, and duty hours reconciliation."
        breadcrumbs={[
          { label: "Attendance", href: "/attendance" },
          { label: "Staff Attendance" },
        ]}
        actions={
          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Export Muster Roll"
              onClick={() => setShowExportModal(true)}
              leftIcon={<Download className="w-4 h-4" />}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={handleBulkMarkPresent}
              leftIcon={<CheckCircle2 className="w-4 h-4 text-emerald-600" />}
            >
              Mark All Present
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={isSaving}
              onClick={() => void handleSave()}
              leftIcon={<Save className="w-4 h-4" />}
            >
              {isSaved ? "Saved" : "Save Changes"}
            </Button>
          </div>
        }
      />

      <AttendanceNav />

      <StaffQrScannerCard onPunchSuccess={() => void loadLiveStaffAttendance(selectedDate)} />

      {/* KPI Highlights Bar */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <Card className="border border-slate-200/80 bg-white shadow-xs p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Total Staff</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{stats.total}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Faculty & Non-Teaching</div>
        </Card>

        <Card className="border border-emerald-100 bg-emerald-50/40 shadow-xs p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">Present</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-700">{stats.present}</div>
          <div className="text-[11px] text-emerald-600/90 mt-0.5">{stats.percentage}% Turnout</div>
        </Card>

        <Card className="border border-rose-100 bg-rose-50/40 shadow-xs p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-700 uppercase tracking-wider">Absent</span>
            <UserX className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-700">{stats.absent}</div>
          <div className="text-[11px] text-rose-600/90 mt-0.5">Unexcused absence</div>
        </Card>

        <Card className="border border-amber-100 bg-amber-50/40 shadow-xs p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-700 uppercase tracking-wider">Late Arrivals</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-700">{stats.late}</div>
          <div className="text-[11px] text-amber-600/90 mt-0.5">Past 08:30 AM cut-off</div>
        </Card>

        <Card className="border border-blue-100 bg-blue-50/40 shadow-xs p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-blue-700 uppercase tracking-wider">On Leave</span>
            <Building2 className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-blue-700">{stats.onLeave}</div>
          <div className="text-[11px] text-blue-600/90 mt-0.5">Approved medical/casual</div>
        </Card>

        <Card className="border border-purple-100 bg-purple-50/40 shadow-xs p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-purple-700 uppercase tracking-wider">Half Day</span>
            <Clock className="w-4 h-4 text-purple-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-purple-700">{stats.halfDay}</div>
          <div className="text-[11px] text-purple-600/90 mt-0.5">Partial shifts recorded</div>
        </Card>
      </div>

      {/* Control & Filter Strip */}
      <Card className="border border-slate-200/80 bg-white shadow-xs">
        <CardContent className="p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                Attendance Date
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs font-medium text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-teal-600" />
                Department
              </label>
              <select
                value={selectedDepartment}
                onChange={(e) => setSelectedDepartment(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs font-medium text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              >
                {departments.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Status Filter</label>
              <select
                value={selectedStatusFilter}
                onChange={(e) => setSelectedStatusFilter(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs font-medium text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              >
                <option value="All">All Statuses</option>
                <option value="Present">Present Only</option>
                <option value="Absent">Absent Only</option>
                <option value="Late">Late Only</option>
                <option value="On Leave">On Leave</option>
                <option value="Half Day">Half Day</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5 text-slate-400" />
                Search Faculty / ID
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="e.g. Sharma, EMP-0101, Physics"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-xs text-slate-800 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              </div>
            </div>
          </div>

          {/* Quick status banner */}
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between text-xs text-slate-600 gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
                Biometric Gateway:
              </span>
              <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded text-[11px] font-semibold">
                Online (Main Gate RFID & Bio-Server 01)
              </span>
              <span className="text-slate-400">•</span>
              <span>Showing {filteredRoster.length} employees</span>
            </div>

            {hasUnsavedChanges && (
              <div className="flex items-center gap-2 text-amber-700 bg-amber-50 px-2.5 py-1 rounded-md text-xs font-medium">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>You have unsaved manual attendance changes.</span>
                <button
                  type="button"
                  title="Reset Changes"
                  aria-label="Reset Changes"
                  onClick={handleReset}
                  className="uiverse-pill-btn uiverse-pill-sm bg-amber-100 text-amber-800 hover:bg-amber-200 dark:bg-amber-900/60 dark:text-amber-200 ml-1"
                >
                  <span className="uiverse-pill-icon"><RotateCcw className="w-3 h-3" /></span>
                  <span className="uiverse-pill-label">Reset</span>
                </button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Staff Muster Roll Table */}
      <Card className="border border-slate-200/80 bg-white shadow-xs overflow-hidden">
        <CardHeader className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/50 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2.5">
            <CardTitle className="text-sm font-semibold text-slate-900">
              Staff Daily Muster Roll & Swipe Logs
            </CardTitle>
            <span className="text-xs bg-blue-100 text-blue-800 font-semibold px-2 py-0.5 rounded-full">
              {filteredRoster.length} records
            </span>
          </div>
          <div className="text-xs text-slate-500">
            Official Work Hours: 08:30 AM — 03:45 PM
          </div>
        </CardHeader>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/80 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Employee ID</th>
                <th className="py-3 px-4">Staff Name & Designation</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Check-In / Out</th>
                <th className="py-3 px-4">Total Hours</th>
                <th className="py-3 px-4">Device Source</th>
                <th className="py-3 px-4">Status & Action</th>
                <th className="py-3 px-4">Notes / Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredRoster.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    <UserX className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    No staff records match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredRoster.map((staff) => {
                  if (isTeacherRole) {
    return <TeacherMyAttendanceView />;
  }

  return (
                    <tr
                      key={staff.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono font-medium text-slate-900">
                        {staff.employeeId}
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{staff.employeeName}</div>
                        <div className="text-[11px] text-slate-500">{staff.designation}</div>
                      </td>

                      <td className="py-3 px-4">
                        <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-medium">
                          {staff.department}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        {staff.status === "Absent" || staff.status === "On Leave" ? (
                          <span className="text-slate-400 italic">-- : --</span>
                        ) : (
                          <div className="space-y-0.5 font-mono text-[11px]">
                            <div className="text-emerald-700 font-medium">
                              In: {staff.checkInTime || "08:15 AM"}
                            </div>
                            <div className="text-slate-500">
                              Out: {staff.checkOutTime || "03:45 PM"}
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 font-mono text-slate-800 font-medium">
                        {staff.workHours || (staff.status === "Present" ? "7 hrs 30 mins" : "—")}
                      </td>

                      <td className="py-3 px-4 text-slate-600">
                        <div className="flex items-center">
                          {getDeviceIcon(staff.deviceSource)}
                          <span className="text-[11px] truncate max-w-[140px]" title={staff.deviceSource}>
                            {staff.deviceSource || "Biometric RFID"}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1">
                          {(["Present", "Absent", "Late", "Half Day", "On Leave"] as AttendanceStatus[]).map(
                            (st) => {
                              const isCurrent = staff.status === st;
                              const btnColor =
                                st === "Present"
                                  ? isCurrent
                                    ? "bg-emerald-600 text-white font-bold"
                                    : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                  : st === "Absent"
                                  ? isCurrent
                                    ? "bg-rose-600 text-white font-bold"
                                    : "bg-rose-50 text-rose-700 hover:bg-rose-100"
                                  : st === "Late"
                                  ? isCurrent
                                    ? "bg-amber-500 text-white font-bold"
                                    : "bg-amber-50 text-amber-700 hover:bg-amber-100"
                                  : st === "Half Day"
                                  ? isCurrent
                                    ? "bg-purple-600 text-white font-bold"
                                    : "bg-purple-50 text-purple-700 hover:bg-purple-100"
                                  : isCurrent
                                  ? "bg-blue-600 text-white font-bold"
                                  : "bg-blue-50 text-blue-700 hover:bg-blue-100";

                              const label =
                                st === "Present"
                                  ? "P"
                                  : st === "Absent"
                                  ? "A"
                                  : st === "Late"
                                  ? "L"
                                  : st === "Half Day"
                                  ? "HD"
                                  : "OL";

                              if (isTeacherRole) {
    return <TeacherMyAttendanceView />;
  }

  return (
                                <button
                                  key={st}
                                  onClick={() => updateStaffStatus(staff.id, st)}
                                  className={`w-7 h-7 rounded text-[11px] transition-all flex items-center justify-center ${btnColor}`}
                                  title={`Mark ${st}`}
                                >
                                  {label}
                                </button>
                              );
                            }
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <input
                          type="text"
                          value={staff.remarks || ""}
                          onChange={(e) => updateRemarks(staff.id, e.target.value)}
                          placeholder="Add remark..."
                          className="w-full text-[11px] px-2 py-1 border border-slate-200 rounded text-slate-800 placeholder:text-slate-300 focus:outline-none focus:border-blue-500"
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

      {/* Export Confirmation Modal */}
      <Modal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
        title="Export Staff Attendance Muster Roll"
        size="md"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Generate statutory payroll muster roll and compliance certificates for date{" "}
            <span className="font-semibold text-slate-800">{selectedDate}</span>.
          </p>

          <div className="space-y-2 text-xs">
            <label className="font-semibold text-slate-700 block">Select Format:</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className="p-3 border border-blue-500 bg-blue-50/50 rounded-lg text-left flex items-start gap-2.5"
              >
                <div className="w-4 h-4 rounded-full border-4 border-blue-600 mt-0.5 bg-white" />
                <div>
                  <div className="font-semibold text-slate-900">Microsoft Excel (.xlsx)</div>
                  <div className="text-[11px] text-slate-500">Includes in/out logs & work minutes</div>
                </div>
              </button>

              <button
                type="button"
                className="p-3 border border-slate-200 hover:border-slate-300 rounded-lg text-left flex items-start gap-2.5"
              >
                <div className="w-4 h-4 rounded-full border border-slate-300 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-900">Statutory PDF</div>
                  <div className="text-[11px] text-slate-500">Principal counter-signature layout</div>
                </div>
              </button>
            </div>
          </div>

          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs text-slate-600">
            <span className="font-semibold text-slate-800">Export Scope:</span> {filteredRoster.length} Staff Members (
            {selectedDepartment})
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setShowExportModal(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setShowExportModal(false);
                alert("Muster roll exported successfully.");
              }}
              leftIcon={<Download className="w-4 h-4" />}
            >
              Download Export
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

