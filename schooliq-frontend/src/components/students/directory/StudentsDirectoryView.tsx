"use client";

import {
  BulkImportTriggerButton,
  BulkStudentImportModal,
} from "./BulkStudentImportModal";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Download,
  Plus,
  ArrowUpRight,
  IdCard,
  Eye,
  CheckCircle2,
  Users,
  GraduationCap,
  Sparkles,
  Phone,
} from "lucide-react";
import { BloodGroup, Student } from "@/types/students";
import { apiFetchSchoolStudents, SchoolStudentDto } from "@/services/admissionsApiService";
import { resolveStudentPhotoSrc } from "@/lib/studentMappers";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DataTable, Column } from "@/components/ui/DataTable";
import { Pagination } from "@/components/ui/Pagination";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { StudentsNav } from "../StudentsNav";

export const StudentsDirectoryView: React.FC = () => {
  const router = useRouter();

  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    const loadStudents = async () => {
      setLoading(true);
      const res = await apiFetchSchoolStudents();
      if (!active) return;
      if (!res.success) {
        setApiError(res.error || "Unable to load students from backend.");
        setLoading(false);
        return;
      }
      setApiError(null);
      const mapped: Student[] = res.data.map((s: SchoolStudentDto) => ({
        id: s.id,
        admissionNumber: s.admissionNo || "",
        admissionDate: s.createdAt ? String(s.createdAt).split("T")[0] : "",
        applicationRef: s.applicationNumber || undefined,
        firstName: s.firstName || "",
        lastName: s.lastName === "-" ? "" : s.lastName || "",
        fullName: s.name || `${s.firstName || ""} ${s.lastName || ""}`.trim(),
        avatarUrl: resolveStudentPhotoSrc(s.photoUrl) || undefined,
        dateOfBirth: s.dateOfBirth || "",
        gender:
          s.gender === "FEMALE" || s.gender === "Female"
            ? "Female"
            : s.gender === "OTHER" || s.gender === "Other"
              ? "Other"
              : "Male",
        bloodGroup: (s.bloodGroup as BloodGroup) || "O+",
        socialCategory: "General",
        nationality: "Indian",
        motherTongue: "",
        emergencyContactName: s.guardianName || "",
        emergencyContactNumber: s.guardianPhone || "",
        emergencyContactRelation: "Father",
        currentClass: s.className || "",
        currentSection: s.sectionName || "A",
        currentRollNumber: s.rollNo || "—",
        currentSession: "2026-2027",
        classTeacher: "",
        house: "",
        status: s.status === "ACTIVE" ? "Active" : "Inactive",
        address: {
          residentialAddress: s.residentialAddress || "",
          permanentAddress: s.residentialAddress || "",
          city: s.city || "",
          state: "",
          pincode: "",
          country: "India",
        },
        guardians: (s.guardians || []).map((g) => ({
          id: g.id,
          name: g.fullName || "",
          relationship: g.relation === "MOTHER" ? "Mother" : "Father",
          mobile: g.phone || "",
          email: g.email || "",
          occupation: "",
          isPrimaryContact: Boolean(g.isPrimary),
          isEmergencyContact: Boolean(g.isPrimary),
        })),
        academicHistory: [],
        subjectAllocations: [],
        attendance: {
          overallPercentage: 0,
          totalWorkingDays: 0,
          attendedDays: 0,
          monthlyBreakdown: [],
          recentDailyRecords: [],
        },
        fees: {
          totalAnnualFee: 0,
          totalPaid: 0,
          totalPending: 0,
          feeRecords: [],
        },
        documents: [],
        activityTimeline: [],
      }));
      setStudents(mapped);
      setLoading(false);
    };
    void loadStudents();
    const handler = () => void loadStudents();
    window.addEventListener("schooliq_students_updated", handler);
    window.addEventListener("schooliq_session_updated", handler);
    return () => {
      active = false;
      window.removeEventListener("schooliq_students_updated", handler);
      window.removeEventListener("schooliq_session_updated", handler);
    };
  }, []);

  // Search & Filters state
  const [searchQuery, setSearchQuery] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [sectionFilter, setSectionFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [genderFilter, setGenderFilter] = useState("all");

  // Selection & Pagination
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Filtered dataset
  const filteredStudents = useMemo(() => {
    return students.filter((student) => {
      const matchesSearch =
        !searchQuery.trim() ||
        student.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        student.admissionNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        student.currentRollNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        student.guardians.some((g) =>
          g.name.toLowerCase().includes(searchQuery.toLowerCase())
        );

      const matchesClass =
        classFilter === "all" || student.currentClass === classFilter;
      const matchesSection =
        sectionFilter === "all" || student.currentSection === sectionFilter;
      const matchesStatus =
        statusFilter === "all" || student.status === statusFilter;
      const matchesGender =
        genderFilter === "all" || student.gender === genderFilter;

      return (
        matchesSearch &&
        matchesClass &&
        matchesSection &&
        matchesStatus &&
        matchesGender
      );
    });
  }, [students, searchQuery, classFilter, sectionFilter, statusFilter, genderFilter]);

  // Paginated items
  const paginatedStudents = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredStudents.slice(start, start + pageSize);
  }, [filteredStudents, currentPage, pageSize]);

  // Bulk CSV Import & Export
  const [showBulkImport, setShowBulkImport] = useState(false);
  const handleExportCSV = () => {
    const studentsToExport =
      selectedIds.length > 0
        ? students.filter((s) => selectedIds.includes(s.id))
        : filteredStudents;

    const headers = [
      "Admission No",
      "Full Name",
      "Class",
      "Section",
      "Roll No",
      "Gender",
      "DOB",
      "Guardian Name",
      "Guardian Mobile",
      "Attendance %",
      "Status",
    ];

    const rows = studentsToExport.map((s) => {
      const primaryG =
        s.guardians.find((g) => g.isPrimaryContact) || s.guardians[0];
      return [
        s.admissionNumber,
        `"${s.fullName}"`,
        `"${s.currentClass}"`,
        s.currentSection,
        s.currentRollNumber,
        s.gender,
        s.dateOfBirth,
        `"${primaryG?.name || ""}"`,
        primaryG?.mobile || "",
        s.attendance.overallPercentage,
        s.status,
      ].join(",");
    });

    const csvContent =
      "data:text/csv;charset=utf-8," + [headers.join(","), ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `SchoolIQ_Students_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedIds.length === paginatedStudents.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(paginatedStudents.map((s) => s.id));
    }
  };

  // Table Columns
  const columns: Column<Student>[] = [
    {
      key: "fullName",
      header: "Student Identity",
      render: (student) => (
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-gradient-to-tr from-blue-600 via-indigo-500 to-teal-400 p-[2px] shrink-0 overflow-hidden">
            {student.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={student.avatarUrl}
                alt={student.fullName}
                className="h-full w-full rounded-full object-cover bg-white"
              />
            ) : (
              <div className="h-full w-full rounded-full bg-white flex items-center justify-center font-bold text-xs text-blue-800">
                {student.firstName[0] || "S"}
                {student.lastName[0] || ""}
              </div>
            )}
          </div>
          <div>
            <Link
              href={`/academics/students/${student.id}`}
              className="font-semibold text-slate-900 hover:text-[#2563EB] text-xs transition-colors flex items-center gap-1.5"
            >
              <span>{student.fullName}</span>
              {student.applicationRef && (
                <span className="text-[10px] text-teal-700 bg-teal-50 border border-teal-200/80 px-1 rounded-sm font-normal">
                  CRM
                </span>
              )}
            </Link>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="font-mono text-[11px] font-medium text-slate-500">
                {student.admissionNumber}
              </span>
              <span className="text-slate-300">•</span>
              <span className="text-[11px] text-slate-500">
                {student.gender}
              </span>
            </div>
          </div>
        </div>
      ),
    },
    {
      key: "currentClass",
      header: "Class & Section",
      render: (student) => (
        <div>
          <span className="font-medium text-slate-800 text-xs">
            {student.currentClass} - {student.currentSection}
          </span>
          <p className="text-[11px] text-slate-500">Roll: #{student.currentRollNumber}</p>
        </div>
      ),
    },
    {
      key: "guardians",
      header: "Primary Contact",
      render: (student) => {
        const primary =
          student.guardians.find((g) => g.isPrimaryContact) ||
          student.guardians[0];
        return (
          <div className="space-y-0.5">
            <span className="font-medium text-slate-800 text-xs">
              {primary?.name}
            </span>
            <div className="flex items-center gap-1 text-[11px] text-slate-500">
              <Phone className="h-3 w-3 text-slate-400" />
              <span>{primary?.mobile}</span>
              <span className="text-slate-300">({primary?.relationship})</span>
            </div>
          </div>
        );
      },
    },
    {
      key: "attendance",
      header: "Attendance",
      render: (student) => {
        const pct = student.attendance.overallPercentage;
        const color =
          pct >= 90
            ? "text-emerald-700 bg-emerald-50 border-emerald-200"
            : pct >= 75
              ? "text-amber-700 bg-amber-50 border-amber-200"
              : "text-rose-700 bg-rose-50 border-rose-200";

        return (
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${color}`}
            >
              {pct}%
            </span>
            <span className="text-[11px] text-slate-400">
              ({student.attendance.attendedDays}/
              {student.attendance.totalWorkingDays}d)
            </span>
          </div>
        );
      },
    },
    {
      key: "fees",
      header: "Fee Status",
      render: (student) => {
        const pending = student.fees.totalPending;
        return (
          <div>
            {pending === 0 ? (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-600 font-semibold">
                <CheckCircle2 className="h-3.5 w-3.5" /> Cleared
              </span>
            ) : (
              <div>
                <span className="text-xs font-semibold text-rose-600">
                  ₹{pending.toLocaleString("en-IN")}
                </span>
                <p className="text-[10px] text-slate-400">Pending</p>
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      render: (student) => {
        const variant =
          student.status === "Active"
            ? "success"
            : student.status === "Transferred"
              ? "neutral"
              : student.status === "On Leave"
                ? "warning"
                : "danger";
        return (
          <StatusBadge variant={variant}>
            {student.status}
          </StatusBadge>
        );
      },
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (student) => (
        <div className="flex items-center justify-end gap-1.5">
          <Link
            href={`/academics/students/${student.id}`}
            title="View Full Profile"
            className="p-1.5 rounded-lg text-slate-600 hover:text-blue-600 hover:bg-blue-50 transition-colors"
          >
            <Eye className="h-4 w-4" />
          </Link>
          <Link
            href={`/academics/students/${student.id}/id-card`}
            title="Generate Student ID Card"
            className="p-1.5 rounded-lg text-slate-600 hover:text-teal-600 hover:bg-teal-50 transition-colors"
          >
            <IdCard className="h-4 w-4" />
          </Link>
        </div>
      ),
    },
  ];

  // Dynamic KPI calculations strictly scoped to this tenant
  const totalEnrolledCount = students.length;
  const activeStudentsCount = students.filter((s) => s.status === "Active").length;
  const avgAttendancePct =
    totalEnrolledCount > 0
      ? Math.round(
          students.reduce(
            (acc, s) => acc + (s.attendance?.overallPercentage || 0),
            0
          ) / totalEnrolledCount
        )
      : 0;
  const totalPendingDuesInr = students.reduce(
    (acc, s) => acc + (s.fees?.totalPending || 0),
    0
  );
  const pendingDuesFormatted =
    totalPendingDuesInr === 0
      ? "₹0"
      : totalPendingDuesInr >= 100000
      ? `₹${(totalPendingDuesInr / 100000).toFixed(2)} L`
      : `₹${totalPendingDuesInr.toLocaleString("en-IN")}`;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Students"
        subtitle="Unified directory of permanent student identities, academic records, guardian contacts, and demographics."
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Academics", href: "/academics" },
          { label: "Students" },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <BulkImportTriggerButton onClick={() => setShowBulkImport(true)} />
            <Button
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Export CSV"
              onClick={handleExportCSV}
              leftIcon={<Download className="h-4 w-4" />}
            />
            <Button
              variant="primary"
              size="sm"
              iconOnly
              tooltip="Register Student"
              onClick={() => router.push("/academics/students/new")}
              leftIcon={<Plus className="h-4 w-4" />}
            />
          </div>
        }
      />

      {/* Subnav */}
      <StudentsNav />

      {apiError && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-center justify-between text-xs text-rose-800">
          <span>
            <strong>Unable to fetch students:</strong> {apiError}
          </span>
          <Button variant="outline" size="xs" onClick={() => window.dispatchEvent(new CustomEvent("schooliq_students_updated"))}>
            Retry
          </Button>
        </div>
      )}

      {/* Admissions CRM Handoff Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#081B4B] via-[#0E357E] to-[#00BFA6] p-3.5 sm:p-4 text-white shadow-md">
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="h-10 w-10 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center shrink-0 border border-white/20">
              <Sparkles className="h-5 w-5 text-teal-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm text-white">
                  Admissions CRM Single-Source Handoff
                </h3>
                <span className="rounded-full bg-teal-400/20 px-2 py-0.5 text-[10.5px] font-semibold text-teal-200 border border-teal-400/30">
                  {loading ? "Syncing..." : `${students.length} Live Enrolled`}
                </span>
              </div>
              <p className="text-xs text-slate-200 mt-0.5">
                Students confirmed through Admissions CRM automatically inherit their admission number, R2 photo, guardians, and QR token without re-entry.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              href="/admissions/admissions"
              variant="outline"
              size="sm"
              className="bg-white/10 text-white border-white/20 hover:bg-white/20 hover:text-white text-xs"
            >
              Review Admissions CRM
            </Button>
            <Button
              href="/academics/students/promotion"
              variant="secondary"
              size="sm"
              className="bg-teal-400 text-slate-950 font-bold hover:bg-teal-300 text-xs"
              rightIcon={<ArrowUpRight className="h-3.5 w-3.5" />}
            >
              Promotion Hub
            </Button>
          </div>
        </div>
      </div>

      {/* Metric KPI Overview Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4 bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Enrolled</p>
              <h4 className="text-2xl font-bold text-slate-900 mt-1">{totalEnrolledCount.toLocaleString("en-IN")}</h4>
              <p className="text-[11px] text-emerald-600 font-medium mt-0.5">
                {totalEnrolledCount === 0 ? "Fresh session" : `${totalEnrolledCount} registered`}
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center">
              <Users className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4 bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Active Students</p>
              <h4 className="text-2xl font-bold text-slate-900 mt-1">{activeStudentsCount.toLocaleString("en-IN")}</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {totalEnrolledCount - activeStudentsCount} on leave/transferred
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
              <GraduationCap className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4 bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Avg Attendance</p>
              <h4 className="text-2xl font-bold text-slate-900 mt-1">{avgAttendancePct}%</h4>
              <p className="text-[11px] text-emerald-600 font-medium mt-0.5">
                {avgAttendancePct >= 75 ? "Satisfactory" : "Needs attention"}
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4 bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Pending Dues</p>
              <h4 className="text-2xl font-bold text-rose-600 mt-1">{pendingDuesFormatted}</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {students.filter((s) => (s.fees?.totalPending || 0) > 0).length} students with balance
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <span className="font-bold text-lg">₹</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Filter and Search Panel */}
      <Card className="p-4 bg-white border border-slate-200/80 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Search Box */}
          <div className="lg:col-span-2">
            <Input
              placeholder="Search by student, admission #, roll, guardian..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              prefixIcon={<Search className="h-4 w-4 text-slate-400" />}
            />
          </div>

          {/* Class Filter */}
          <Select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
          >
            <option value="all">All Classes</option>
            <option value="Class 1">Class 1</option>
            <option value="Class 2">Class 2</option>
            <option value="Class 3">Class 3</option>
            <option value="Class 4">Class 4</option>
            <option value="Class 5">Class 5</option>
            <option value="Class 6">Class 6</option>
            <option value="Class 7">Class 7</option>
            <option value="Class 8">Class 8</option>
            <option value="Class 9">Class 9</option>
            <option value="Class 10">Class 10</option>
            <option value="Class 11">Class 11</option>
            <option value="Class 12">Class 12</option>
          </Select>

          {/* Section Filter */}
          <Select
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
          >
            <option value="all">All Sections</option>
            <option value="A">Section A</option>
            <option value="B">Section B</option>
            <option value="C">Section C</option>
          </Select>

          {/* Status Filter */}
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
            <option value="On Leave">On Leave</option>
            <option value="Transferred">Transferred</option>
            <option value="Alumni">Alumni</option>
          </Select>
        </div>

        {/* Active Filter Chips & Clear */}
        {(searchQuery ||
          classFilter !== "all" ||
          sectionFilter !== "all" ||
          statusFilter !== "all" ||
          genderFilter !== "all") && (
            <div className="flex items-center gap-2 pt-1 text-xs text-slate-600">
              <span className="font-medium">Active Filters:</span>
              {searchQuery && (
                <span className="bg-slate-100 px-2 py-0.5 rounded-md">
                  Search: &quot;{searchQuery}&quot;
                </span>
              )}
              {classFilter !== "all" && (
                <span className="bg-slate-100 px-2 py-0.5 rounded-md">
                  {classFilter}
                </span>
              )}
              {sectionFilter !== "all" && (
                <span className="bg-slate-100 px-2 py-0.5 rounded-md">
                  Sec {sectionFilter}
                </span>
              )}
              {statusFilter !== "all" && (
                <span className="bg-slate-100 px-2 py-0.5 rounded-md">
                  {statusFilter}
                </span>
              )}
              <button
                onClick={() => {
                  setSearchQuery("");
                  setClassFilter("all");
                  setSectionFilter("all");
                  setStatusFilter("all");
                  setGenderFilter("all");
                }}
                className="text-[#2563EB] hover:underline font-medium ml-2 cursor-pointer"
              >
                Reset all
              </button>
            </div>
          )}
      </Card>

      {/* Bulk Action Bar (when rows selected) */}
      {selectedIds.length > 0 && (
        <div className="flex items-center justify-between bg-blue-50/90 border border-blue-200 rounded-xl px-4 py-2.5 text-xs text-blue-900 animate-in fade-in duration-150">
          <div className="flex items-center gap-2 font-medium">
            <span>{selectedIds.length} students selected</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCSV}
              className="bg-white text-xs"
            >
              Export Selected
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push("/academics/students/promotion")}
              className="bg-white text-xs"
            >
              Promote Selected
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedIds([])}
              className="text-slate-600 hover:text-slate-900 text-xs"
            >
              Deselect
            </Button>
          </div>
        </div>
      )}

      {/* Student Data Table or Empty State */}
      {filteredStudents.length === 0 ? (
        <Card className="p-12 text-center bg-white border border-slate-200/90 shadow-xs rounded-2xl">
          <div className="max-w-md mx-auto space-y-4">
            <div className="h-16 w-16 mx-auto rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Users className="h-8 w-8" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {students.length === 0
                  ? "No Students Registered Yet"
                  : "No Students Matching Current Filters"}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {students.length === 0
                  ? "This newly onboarded school tenant has zero student records. Use Direct Admission or the Full Registration form to enroll your first student."
                  : "Try clearing search keywords or resetting class/section filters to view all enrolled students."}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {students.length === 0 ? (
                <>
                  <Link
                    href="/academics/students/direct-admission"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-xs transition-colors"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Direct Admission</span>
                  </Link>
                  <Link
                    href="/academics/students/new"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors"
                  >
                    <Users className="h-4 w-4" />
                    <span>Full Registration</span>
                  </Link>
                </>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearchQuery("");
                    setClassFilter("all");
                    setSectionFilter("all");
                    setStatusFilter("all");
                    setGenderFilter("all");
                  }}
                >
                  Reset Filters
                </Button>
              )}
            </div>
          </div>
        </Card>
      ) : (
        <>
          <DataTable
            columns={columns}
            data={paginatedStudents}
            rowKey={(item) => item.id}
            selectedIds={selectedIds}
            onSelectRow={handleSelectRow}
            onSelectAll={handleSelectAll}
          />

          {/* Pagination Bar */}
          <div className="px-4 py-3 bg-white border border-slate-200/80 rounded-2xl flex items-center justify-between shadow-xs">
            <p className="text-xs text-slate-500">
              Showing{" "}
              <span className="font-medium text-slate-800">
                {filteredStudents.length === 0
                  ? 0
                  : (currentPage - 1) * pageSize + 1}
              </span>{" "}
              to{" "}
              <span className="font-medium text-slate-800">
                {Math.min(currentPage * pageSize, filteredStudents.length)}
              </span>{" "}
              of{" "}
              <span className="font-medium text-slate-800">
                {filteredStudents.length}
              </span>{" "}
              students
            </p>

            <Pagination
              currentPage={currentPage}
              totalPages={Math.max(1, Math.ceil(filteredStudents.length / pageSize))}
              onPageChange={setCurrentPage}
            />
          </div>
        </>
      )}

      <BulkStudentImportModal
        isOpen={showBulkImport}
        onClose={() => setShowBulkImport(false)}
      />
    </div>
  );
};
