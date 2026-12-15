"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Building2,
  Calendar,
  FileSpreadsheet,
  GraduationCap,
  Layers,
  Printer,
  RefreshCw,
  School,
  Search,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { AttendanceNav } from "@/components/attendance/AttendanceNav";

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

interface DayMeta {
  day: number;
  date: string;
  type: "working" | "sunday" | "holiday";
  name?: string;
}

interface StudentRegisterRow {
  studentId: string;
  admissionNo: string;
  rollNumber: string;
  studentName: string;
  className: string;
  sectionName: string;
  days: Record<string, string>;
  totalPresent: number;
  totalAbsent: number;
  totalLeave: number;
  totalLate: number;
  attendancePercentage: number;
}

interface StaffRegisterRow {
  employeeId: string;
  membershipId: string;
  employeeName: string;
  department: string;
  designation: string;
  days: Record<string, string>;
  totalPresent: number;
  totalAbsent: number;
  totalLeave: number;
  totalLate: number;
  attendancePercentage: number;
}

export const AttendanceRegisterView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<"students" | "staff">("students");
  const [selectedMonth, setSelectedMonth] = useState(() =>
    new Date().toLocaleDateString("en-CA").slice(0, 7)
  );
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [selectedDepartment, setSelectedDepartment] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterBelow75Only, setFilterBelow75Only] = useState(false);

  const [days, setDays] = useState<DayMeta[]>([]);
  const [studentRows, setStudentRows] = useState<StudentRegisterRow[]>([]);
  const [staffRows, setStaffRows] = useState<StaffRegisterRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Load real classes & sections from DB
  useEffect(() => {
    let active = true;
    fetch("/api/attendance/classes", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (!active || !json?.success || !Array.isArray(json.classes)) return;
        const list: ClassItem[] = json.classes;
        setClasses(list);
        const firstCls = list.find((c) => c.sections.length > 0) || list[0];
        if (firstCls) {
          setSelectedClassId(firstCls.id);
          setSelectedSectionId(firstCls.sections[0]?.id || "");
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const currentClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) || null,
    [classes, selectedClassId]
  );

  const sectionOptions = useMemo(
    () => currentClass?.sections || [],
    [currentClass]
  );

  const handleClassChange = (nextClassId: string) => {
    setSelectedClassId(nextClassId);
    const cls = classes.find((c) => c.id === nextClassId);
    setSelectedSectionId(cls?.sections[0]?.id || "");
  };

  const loadRegister = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        month: selectedMonth,
        type: activeTab === "students" ? "student" : "staff",
        ...(activeTab === "students" && selectedSectionId
          ? { sectionId: selectedSectionId }
          : {}),
      });
      const res = await fetch(`/api/attendance/register?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (json?.success) {
        setDays(json.days || []);
        if (activeTab === "students") {
          setStudentRows(json.rows || []);
        } else {
          setStaffRows(json.rows || []);
        }
      }
    } catch {
      // keep existing state on error
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, activeTab, selectedSectionId]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadRegister();
    }, 0);
    return () => clearTimeout(t);
  }, [loadRegister]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return studentRows.filter((stu) => {
      const matchesSearch =
        !q ||
        stu.studentName.toLowerCase().includes(q) ||
        stu.rollNumber.toLowerCase().includes(q) ||
        stu.admissionNo.toLowerCase().includes(q);
      const matches75 = !filterBelow75Only || stu.attendancePercentage < 75;
      return matchesSearch && matches75;
    });
  }, [studentRows, searchQuery, filterBelow75Only]);

  const departments = useMemo(
    () => Array.from(new Set(staffRows.map((s) => s.department).filter(Boolean))),
    [staffRows]
  );

  const filteredStaff = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return staffRows.filter((staff) => {
      const matchesDept =
        selectedDepartment === "all" || staff.department === selectedDepartment;
      const matchesSearch =
        !q ||
        staff.employeeName.toLowerCase().includes(q) ||
        staff.employeeId.toLowerCase().includes(q) ||
        staff.designation.toLowerCase().includes(q);
      const matches75 = !filterBelow75Only || staff.attendancePercentage < 75;
      return matchesDept && matchesSearch && matches75;
    });
  }, [staffRows, selectedDepartment, searchQuery, filterBelow75Only]);

  const renderCellBadge = (status?: string) => {
    if (!status || status === "Not Marked") {
      return <span className="text-slate-300 dark:text-slate-600">-</span>;
    }
    if (status === "Sunday") {
      return (
        <span className="inline-block w-6 h-6 leading-6 text-[10px] font-semibold text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800 rounded">
          Sun
        </span>
      );
    }
    if (status === "Holiday") {
      return (
        <span className="inline-block w-6 h-6 leading-6 text-[10px] font-semibold text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-950/60 rounded">
          H
        </span>
      );
    }
    if (status === "Present") {
      return (
        <span className="inline-block w-6 h-6 leading-6 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100/90 dark:bg-emerald-950/60 rounded">
          P
        </span>
      );
    }
    if (status === "Absent") {
      return (
        <span className="inline-block w-6 h-6 leading-6 text-[11px] font-bold text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-950/60 rounded">
          A
        </span>
      );
    }
    if (status === "Late") {
      return (
        <span className="inline-block w-6 h-6 leading-6 text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/60 rounded">
          L
        </span>
      );
    }
    if (status === "Half Day") {
      return (
        <span className="inline-block w-6 h-6 leading-6 text-[10px] font-bold text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-950/60 rounded">
          HD
        </span>
      );
    }
    if (status === "On Leave") {
      return (
        <span className="inline-block w-6 h-6 leading-6 text-[10px] font-bold text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-950/60 rounded">
          OL
        </span>
      );
    }
    return <span className="text-slate-400">{status}</span>;
  };

  const handleExportCsv = () => {
    const qs = new URLSearchParams({
      type: activeTab === "students" ? "monthly" : "staff",
      month: selectedMonth,
      ...(activeTab === "students" && selectedSectionId
        ? { sectionId: selectedSectionId }
        : {}),
    });
    window.open(`/api/attendance/reports/export?${qs.toString()}`, "_blank");
  };

  const activeSectionName =
    sectionOptions.find((s) => s.id === selectedSectionId)?.name || "";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Register"
        subtitle="Monthly muster roll matrix synced live from daily student and staff attendance records."
        breadcrumbs={[
          { label: "Attendance", href: "/attendance" },
          { label: "Monthly Register" },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Refresh"
              onClick={loadRegister}
              leftIcon={<RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />}
            />
            <Button
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Export CSV"
              onClick={handleExportCsv}
              leftIcon={<FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
            />
            <Button
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Print Register"
              onClick={() => window.print()}
              leftIcon={<Printer className="w-4 h-4 text-slate-600 dark:text-slate-300" />}
            />
          </div>
        }
      />

      <AttendanceNav />

      <Card className="border border-slate-200/80 bg-white shadow-xs">
        <CardContent className="p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setActiveTab("students")}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === "students"
                    ? "bg-white text-blue-600 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Users className="w-4 h-4" />
                Student Register
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("staff")}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === "staff"
                    ? "bg-white text-blue-600 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <GraduationCap className="w-4 h-4" />
                Staff Register
              </button>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-slate-200/90 bg-slate-50/70 px-3 h-9 shadow-2xs hover:border-blue-300 transition-colors">
              <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span className="text-[11px] font-semibold text-slate-500">Month:</span>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-1">
            {activeTab === "students" ? (
              <>
                <CustomSelect
                  label="Class"
                  value={selectedClassId}
                  onChange={handleClassChange}
                  icon={<School className="w-3.5 h-3.5" />}
                  placeholder={classes.length === 0 ? "No classes found" : "Select class..."}
                  searchPlaceholder="Search class..."
                  options={classes.map((cls) => ({
                    value: cls.id,
                    label: cls.name,
                    badge: `${cls.sections.length} sec`,
                  }))}
                />

                <CustomSelect
                  label="Section"
                  value={selectedSectionId}
                  onChange={setSelectedSectionId}
                  icon={<Layers className="w-3.5 h-3.5" />}
                  placeholder="All Sections"
                  searchPlaceholder="Search section..."
                  options={[
                    {
                      value: "",
                      label: "All Sections",
                      badge: sectionOptions.reduce(
                        (sum, sec) => sum + (sec._count?.students ?? 0),
                        0
                      ),
                    },
                    ...sectionOptions.map((sec) => ({
                      value: sec.id,
                      label: `Section ${sec.name}`,
                      badge: `${sec._count?.students ?? 0} stu`,
                    })),
                  ]}
                />
              </>
            ) : (
              <div className="md:col-span-2">
                <CustomSelect
                  label="Department"
                  value={selectedDepartment}
                  onChange={setSelectedDepartment}
                  icon={<Building2 className="w-3.5 h-3.5" />}
                  placeholder="All Departments"
                  searchPlaceholder="Search department..."
                  options={[
                    { value: "all", label: "All Departments" },
                    ...departments.map((d) => ({ value: d, label: d })),
                  ]}
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Search</label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Name, Roll No, or ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-200/90 text-xs text-slate-800 bg-white placeholder:text-slate-400 shadow-2xs focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              </div>
            </div>

            <div className="flex items-end">
              <label className="flex items-center gap-2 text-xs font-semibold text-rose-700 bg-rose-50/80 border border-rose-200/80 rounded-xl px-3 h-9 w-full cursor-pointer hover:bg-rose-100/70 transition-colors shadow-2xs">
                <input
                  type="checkbox"
                  checked={filterBelow75Only}
                  onChange={(e) => setFilterBelow75Only(e.target.checked)}
                  className="rounded text-rose-600 focus:ring-rose-500 h-3.5 w-3.5"
                />
                <span className="flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Show Below 75% Only
                </span>
              </label>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-3 text-xs bg-slate-50 border border-slate-200/70 p-2.5 rounded-lg text-slate-600">
        <span className="font-semibold text-slate-800 text-[11px] uppercase tracking-wide">Key:</span>
        <span className="flex items-center gap-1">
          <span className="w-5 h-5 flex items-center justify-center font-bold text-[10px] text-emerald-700 bg-emerald-100 rounded">P</span>
          Present
        </span>
        <span className="flex items-center gap-1">
          <span className="w-5 h-5 flex items-center justify-center font-bold text-[10px] text-rose-700 bg-rose-100 rounded">A</span>
          Absent
        </span>
        <span className="flex items-center gap-1">
          <span className="w-5 h-5 flex items-center justify-center font-bold text-[10px] text-amber-700 bg-amber-100 rounded">L</span>
          Late
        </span>
        <span className="flex items-center gap-1">
          <span className="w-5 h-5 flex items-center justify-center font-bold text-[10px] text-blue-700 bg-blue-100 rounded">OL</span>
          On Leave
        </span>
        <span className="flex items-center gap-1">
          <span className="w-5 h-5 flex items-center justify-center font-bold text-[10px] text-purple-700 bg-purple-100 rounded">H</span>
          Holiday
        </span>
        <span className="flex items-center gap-1">
          <span className="w-5 h-5 flex items-center justify-center font-bold text-[10px] text-slate-400 bg-slate-100 rounded">Sun</span>
          Sunday
        </span>
        <span className="ml-auto text-[11px] text-slate-500 italic">
          * Red percentage indicates &lt;75% CBSE attendance requirement
        </span>
      </div>

      <Card className="border border-slate-200/80 bg-white shadow-xs overflow-hidden">
        <CardHeader className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/50 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <CardTitle className="text-sm font-semibold text-slate-900">
              {activeTab === "students"
                ? `Student Monthly Muster: ${currentClass?.name || "All Classes"}${activeSectionName ? ` - ${activeSectionName}` : ""} (${selectedMonth})`
                : `Faculty & Staff Muster Roll (${selectedMonth})`}
            </CardTitle>
            <span className="text-xs bg-slate-200 text-slate-700 font-medium px-2 py-0.5 rounded-full">
              Days 1 — {days.length || 31}
            </span>
          </div>
          <div className="text-xs text-slate-500">
            Total records: {activeTab === "students" ? filteredStudents.length : filteredStaff.length}
          </div>
        </CardHeader>

        <div className="overflow-x-auto">
          <table className="w-full text-center border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 text-slate-700 font-semibold text-[11px]">
                <th className="py-2.5 px-3 text-left w-14 sticky left-0 bg-slate-50 z-10 border-r border-slate-200">
                  {activeTab === "students" ? "Roll" : "ID"}
                </th>
                <th className="py-2.5 px-3 text-left min-w-[160px] sticky left-14 bg-slate-50 z-10 border-r border-slate-200">
                  {activeTab === "students" ? "Student Name" : "Staff Name & Dept"}
                </th>
                {days.map((d) => (
                  <th
                    key={d.day}
                    title={d.name || d.date}
                    className={`py-2 px-1 w-8 font-mono text-[11px] ${
                      d.type === "sunday"
                        ? "text-slate-400 bg-slate-100/70"
                        : d.type === "holiday"
                          ? "text-purple-700 bg-purple-50"
                          : "text-slate-600"
                    }`}
                  >
                    {d.day}
                  </th>
                ))}
                <th className="py-2.5 px-2 bg-emerald-50 text-emerald-800 font-bold border-l border-slate-200">
                  Pres
                </th>
                <th className="py-2.5 px-2 bg-rose-50 text-rose-800 font-bold">
                  Abs
                </th>
                <th className="py-2.5 px-2 bg-blue-50 text-blue-800 font-bold">
                  Leave
                </th>
                <th className="py-2.5 px-2.5 bg-slate-100 text-slate-900 font-bold border-l border-slate-200">
                  % Attn
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={days.length + 6} className="py-8 text-center text-slate-400">
                    Loading register...
                  </td>
                </tr>
              ) : activeTab === "students" ? (
                filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={days.length + 6} className="py-8 text-center text-slate-500">
                      No student records found for this class/section.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((stu) => {
                    const isBelow75 = stu.attendancePercentage < 75;
                    return (
                      <tr key={stu.studentId} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 px-3 text-left font-mono font-medium text-slate-900 dark:text-slate-100 sticky left-0 bg-white dark:bg-[#111A2E] z-10 border-r border-slate-100 dark:border-slate-800">
                          {stu.rollNumber || "-"}
                        </td>
                        <td className="py-2.5 px-3 text-left font-semibold text-slate-900 dark:text-slate-100 sticky left-14 bg-white dark:bg-[#111A2E] z-10 border-r border-slate-100 dark:border-slate-800">
                          <div>{stu.studentName}</div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {stu.admissionNo} · {stu.className}-{stu.sectionName}
                          </div>
                        </td>
                        {days.map((d) => (
                          <td key={d.day} className="py-1 px-1">
                            {renderCellBadge(stu.days[String(d.day)])}
                          </td>
                        ))}
                        <td className="py-2 px-2 font-mono font-bold text-emerald-700 bg-emerald-50/40 border-l border-slate-100">
                          {stu.totalPresent}
                        </td>
                        <td className="py-2 px-2 font-mono font-bold text-rose-700 bg-rose-50/40">
                          {stu.totalAbsent}
                        </td>
                        <td className="py-2 px-2 font-mono font-bold text-blue-700 bg-blue-50/40">
                          {stu.totalLeave}
                        </td>
                        <td
                          className={`py-2 px-2.5 font-mono font-bold border-l border-slate-100 ${
                            isBelow75 ? "text-rose-700 bg-rose-50" : "text-emerald-700 bg-slate-50/60"
                          }`}
                        >
                          {stu.attendancePercentage.toFixed(1)}%
                        </td>
                      </tr>
                    );
                  })
                )
              ) : filteredStaff.length === 0 ? (
                <tr>
                  <td colSpan={days.length + 6} className="py-8 text-center text-slate-500">
                    No staff records found.
                  </td>
                </tr>
              ) : (
                filteredStaff.map((staff) => {
                  const isBelow75 = staff.attendancePercentage < 75;
                  return (
                    <tr key={staff.membershipId} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-3 text-left font-mono font-medium text-slate-900 sticky left-0 bg-white z-10 border-r border-slate-100">
                        {staff.employeeId}
                      </td>
                      <td className="py-2.5 px-3 text-left font-semibold text-slate-900 sticky left-14 bg-white z-10 border-r border-slate-100">
                        <div>{staff.employeeName}</div>
                        <div className="text-[10px] text-slate-400">{staff.department}</div>
                      </td>
                      {days.map((d) => (
                        <td key={d.day} className="py-1 px-1">
                          {renderCellBadge(staff.days[String(d.day)])}
                        </td>
                      ))}
                      <td className="py-2 px-2 font-mono font-bold text-emerald-700 bg-emerald-50/40 border-l border-slate-100">
                        {staff.totalPresent}
                      </td>
                      <td className="py-2 px-2 font-mono font-bold text-rose-700 bg-rose-50/40">
                        {staff.totalAbsent}
                      </td>
                      <td className="py-2 px-2 font-mono font-bold text-blue-700 bg-blue-50/40">
                        {staff.totalLeave}
                      </td>
                      <td
                        className={`py-2 px-2.5 font-mono font-bold border-l border-slate-100 ${
                          isBelow75 ? "text-rose-700 bg-rose-50" : "text-emerald-700 bg-slate-50/60"
                        }`}
                      >
                        {staff.attendancePercentage.toFixed(1)}%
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
