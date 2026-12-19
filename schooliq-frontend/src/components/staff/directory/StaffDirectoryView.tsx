/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  Users,
  Search,
  Download,
  Plus,
  Mail,
  Phone,
  Calendar,
  CheckSquare,
  Square,
  Eye,
  GraduationCap,
  Loader2,
  IdCard,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { MOCK_DEPARTMENTS, MOCK_DESIGNATIONS } from "@/data/staff/mockData";

interface DirectoryEmployee {
  id: string;
  code: string;
  fullName: string;
  email: string;
  phone: string;
  category: string;
  department: string;
  designation: string;
  employmentType: string;
  status: string;
  joiningDate: string;
  teachingSubjects?: string[];
  assignedClasses?: string[];
  avatarUrl?: string;
  isClassTeacher?: boolean;
  assignedClassTeacherOf?: { class: string; section: string };
  weeklyTeachingHours?: number;
  allocatedPeriods?: number;
}

interface BackendSchoolUser {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  role: string;
  designation?: string | null;
  assignedScope?: {
    employeeId?: string;
    department?: string;
    phone?: string;
    employmentType?: string;
    joiningDate?: string;
    avatarUrl?: string;
    modules?: string[];
    classes?: string[];
    subjects?: string[];
  } | null;
  isActive: boolean;
  createdAt?: string;
}

function mapBackendUserToEmployee(u: BackendSchoolUser, idx: number): DirectoryEmployee {
  const scope = u.assignedScope || {};
  const empId = scope.employeeId || `EMP-${String(idx + 1).padStart(4, "0")}`;
  const isTeacher = u.role === "TEACHER";
  return {
    id: empId,
    code: empId.replace(/\D/g, "") || String(idx + 1),
    fullName: u.name || "Staff Member",
    email: u.email,
    phone: scope.phone || "—",
    category: isTeacher ? "Teaching" : "Administrative",
    department: scope.department || (isTeacher ? "Academics" : "Administration"),
    designation: u.designation || u.role,
    employmentType: scope.employmentType || "Full-time",
    status: u.isActive ? "Active" : "Inactive",
    joiningDate: scope.joiningDate || (u.createdAt ? u.createdAt.slice(0, 10) : "—"),
    teachingSubjects: Array.isArray(scope.subjects) ? scope.subjects : [],
    assignedClasses: Array.isArray(scope.classes) ? scope.classes : [],
    avatarUrl: scope.avatarUrl || "",
  };
}

export const StaffDirectoryView: React.FC = () => {
  const [backendEmployees, setBackendEmployees] = useState<DirectoryEmployee[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDepartment, setSelectedDepartment] = useState("all");
  const [selectedDesignation, setSelectedDesignation] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [selectedEmployees, setSelectedEmployees] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  useEffect(() => {
    let active = true;
    const loadStaff = async () => {
      setIsLoading(true);
      try {
        const res = await fetch("/api/school/users", { cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (active && res.ok && Array.isArray(json?.users)) {
          const mapped = (json.users as BackendSchoolUser[]).map(mapBackendUserToEmployee);
          setBackendEmployees(mapped);
        }
      } catch {
        // Fallback to mock list if backend is unreachable
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void loadStaff();
    return () => {
      active = false;
    };
  }, []);

  const allEmployees = useMemo<DirectoryEmployee[]>(() => {
    return backendEmployees;
  }, [backendEmployees]);

  // Filter & Search Logic
  const filteredEmployees = useMemo(() => {
    return allEmployees.filter((emp) => {
      const matchesSearch =
        searchQuery === "" ||
        emp.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        emp.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        emp.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        emp.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (emp.teachingSubjects &&
          emp.teachingSubjects.some((s) => s.toLowerCase().includes(searchQuery.toLowerCase())));

      const matchesDept = selectedDepartment === "all" || emp.department === selectedDepartment;
      const matchesDesig = selectedDesignation === "all" || emp.designation === selectedDesignation;
      const matchesStatus = selectedStatus === "all" || emp.status === selectedStatus;

      return matchesSearch && matchesDept && matchesDesig && matchesStatus;
    }).sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [allEmployees, searchQuery, selectedDepartment, selectedDesignation, selectedStatus]);

  // Pagination slice
  const paginatedEmployees = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return filteredEmployees.slice(startIndex, startIndex + pageSize);
  }, [filteredEmployees, currentPage]);

  const totalPages = Math.ceil(filteredEmployees.length / pageSize);

  // Bulk Selection
  const toggleSelectAll = () => {
    if (selectedEmployees.length === paginatedEmployees.length) {
      setSelectedEmployees([]);
    } else {
      setSelectedEmployees(paginatedEmployees.map((e) => e.id));
    }
  };

  const toggleSelectEmployee = (id: string) => {
    setSelectedEmployees((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // CSV Export simulation
  const handleExportCsv = () => {
    const headers = ["Employee ID,Code,Name,Department,Designation,Type,Status,Joining Date,Phone,Email"];
    const rows = filteredEmployees.map(
      (e) =>
        `"${e.id}","${e.code}","${e.fullName}","${e.department}","${e.designation}","${e.employmentType}","${e.status}","${e.joiningDate}","${e.phone}","${e.email}"`
    );
    const csvContent = "data:text/csv;charset=utf-8," + [headers, ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `SchoolIQ_Staff_Directory_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <PageHeader
        title="Employee Directory"
        subtitle="Universal staff roster with single-identity records for teachers, administrative officers, and campus personnel."
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold shadow-2xs">
            <Users className="h-3.5 w-3.5" /> {filteredEmployees.length} Personnel Active
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <Button
              href="/staff/id-cards"
              variant="outline"
              size="sm"
              leftIcon={<IdCard className="h-3.5 w-3.5" />}
            >
              Bulk ID Cards
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              Export CSV
            </Button>
            <Button
              href="/staff/new"
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
            >
              Add New Staff
            </Button>
          </div>
        }
      />

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-[#111A2E] p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-center">
          {/* Omnibar Search */}
          <div className="md:col-span-2">
            <Input
              type="text"
              leftIcon={<Search className="h-3.5 w-3.5" />}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search by name, ID (EMP-0101), subject, or email..."
            />
          </div>

          {/* Department Filter */}
          <Select
            value={selectedDepartment}
            onChange={(e) => {
              setSelectedDepartment(e.target.value);
              setCurrentPage(1);
            }}
            options={[
              { value: "all", label: "All Departments" },
              ...MOCK_DEPARTMENTS.map((dept) => ({
                value: dept.name,
                label: dept.name,
              })),
            ]}
          />

          {/* Designation Filter */}
          <Select
            value={selectedDesignation}
            onChange={(e) => {
              setSelectedDesignation(e.target.value);
              setCurrentPage(1);
            }}
            options={[
              { value: "all", label: "All Designations" },
              ...MOCK_DESIGNATIONS.map((desig) => ({
                value: desig.title,
                label: desig.title,
              })),
            ]}
          />

          {/* Status Filter */}
          <Select
            value={selectedStatus}
            onChange={(e) => {
              setSelectedStatus(e.target.value);
              setCurrentPage(1);
            }}
            options={[
              { value: "all", label: "All Statuses" },
              { value: "Active", label: "Active" },
              { value: "On Leave", label: "On Leave" },
              { value: "Probation", label: "Probation" },
              { value: "Notice Period", label: "Notice Period" },
              { value: "Inactive", label: "Inactive" },
              { value: "Resigned", label: "Resigned" },
            ]}
          />
        </div>

        {/* Selected Items Batch Floating Toolbar */}
        {selectedEmployees.length > 0 && (
          <div className="flex items-center justify-between p-2.5 rounded-lg bg-blue-50 border border-blue-200 animate-in fade-in duration-200">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-900">
              <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[11px] font-bold">
                {selectedEmployees.length}
              </span>
              <span>Employees Selected for Bulk Action</span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={`/staff/id-cards?ids=${encodeURIComponent(selectedEmployees.join(","))}`}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-white border border-blue-200 text-blue-700 hover:bg-blue-100/50"
              >
                <IdCard className="h-3.5 w-3.5" /> Print Selected ID Cards
              </Link>
              <button
                onClick={handleExportCsv}
                className="px-2.5 py-1 text-xs font-medium rounded-md bg-white border border-blue-200 text-blue-700 hover:bg-blue-100/50"
              >
                Export Selected
              </button>
              <button
                onClick={() => alert(`Broadcast SMS initiated to ${selectedEmployees.length} selected employees.`)}
                className="px-2.5 py-1 text-xs font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700"
              >
                Send Staff Notice
              </button>
              <button
                onClick={() => setSelectedEmployees([])}
                className="px-2 py-1 text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                Deselect
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Directory Table */}
      <div className="bg-white dark:bg-[#111A2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/90 dark:bg-slate-900/60 border-b border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                <th className="py-3 px-4 w-10">
                  <button onClick={toggleSelectAll} className="text-slate-400 hover:text-[#081B4B] dark:hover:text-white cursor-pointer">
                    {selectedEmployees.length === paginatedEmployees.length && paginatedEmployees.length > 0 ? (
                      <CheckSquare className="h-4 w-4 text-[#2563EB]" />
                    ) : (
                      <Square className="h-4 w-4" />
                    )}
                  </button>
                </th>
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Designation & Dept</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Joining Date</th>
                <th className="py-3 px-4">Workload / Class</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-14 px-4 text-center">
                    <div className="flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
                      <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
                      <span className="text-xs font-medium">Loading staff directory...</span>
                    </div>
                  </td>
                </tr>
              ) : paginatedEmployees.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-14 px-4 text-center">
                    <div className="flex flex-col items-center justify-center gap-2.5 max-w-sm mx-auto">
                      <div className="w-11 h-11 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center">
                        <Users className="h-5 w-5" />
                      </div>
                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                        No staff members found
                      </div>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500">
                        No employees matched your current search query or filters.
                      </p>
                      {(searchQuery || selectedDepartment !== "all" || selectedDesignation !== "all" || selectedStatus !== "all") ? (
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => {
                            setSearchQuery("");
                            setSelectedDepartment("all");
                            setSelectedDesignation("all");
                            setSelectedStatus("all");
                            setCurrentPage(1);
                          }}
                        >
                          Clear Filters
                        </Button>
                      ) : (
                        <Button href="/staff/new" variant="primary" size="xs" leftIcon={<Plus className="h-3.5 w-3.5" />}>
                          Onboard First Staff
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedEmployees.map((emp) => {
                  const isSelected = selectedEmployees.includes(emp.id);

                  return (
                    <tr
                      key={emp.id}
                      className={`hover:bg-slate-50/70 transition-colors ${isSelected ? "bg-blue-50/40" : ""
                        }`}
                    >
                      {/* Checkbox */}
                      <td className="py-3 px-4">
                        <button
                          onClick={() => toggleSelectEmployee(emp.id)}
                          className="text-slate-400 hover:text-[#081B4B] dark:hover:text-white cursor-pointer"
                        >
                          {isSelected ? (
                            <CheckSquare className="h-4 w-4 text-[#2563EB]" />
                          ) : (
                            <Square className="h-4 w-4" />
                          )}
                        </button>
                      </td>

                      {/* Employee Identification */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="relative shrink-0">
                            {emp.avatarUrl ? (
                              <img
                                src={emp.avatarUrl}
                                alt={emp.fullName}
                                className="w-10 h-10 rounded-full object-cover border border-slate-200"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 border border-blue-200/70 dark:border-blue-500/20 flex items-center justify-center font-bold text-xs">
                                {emp.category === "Teaching" ? (
                                  <GraduationCap className="h-5 w-5" />
                                ) : (
                                  emp.fullName.charAt(0).toUpperCase()
                                )}
                              </div>
                            )}
                          </div>
                          <div>
                            <Link
                              href={`/staff/${emp.id}`}
                              className="font-bold text-[#081B4B] dark:text-white hover:text-[#2563EB] dark:hover:text-blue-400 text-xs flex items-center gap-1.5"
                            >
                              {emp.fullName}
                              {emp.category === "Teaching" && (
                                <span className="p-0.5 rounded bg-blue-50 text-blue-600" title="Teaching Faculty">
                                  <GraduationCap className="h-3 w-3" />
                                </span>
                              )}
                            </Link>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-[10px] font-bold text-slate-500 font-mono">
                                {emp.id}
                              </span>
                              <span className="text-[10px] text-slate-400 font-mono">
                                (Code: {emp.code})
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Designation & Department */}
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800">{emp.designation}</div>
                        <div className="text-[11px] text-slate-500">{emp.department}</div>
                      </td>

                      {/* Employment Type */}
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                          {emp.employmentType}
                        </span>
                      </td>

                      {/* Contact */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1 text-[11px] text-slate-700">
                          <Phone className="h-3 w-3 text-slate-400" />
                          <span>{emp.phone}</span>
                        </div>
                        <div className="flex items-center gap-1 text-[10px] text-slate-400 mt-0.5 truncate max-w-[150px]">
                          <Mail className="h-3 w-3 text-slate-400" />
                          <span>{emp.email}</span>
                        </div>
                      </td>

                      {/* Joining Date */}
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                        {emp.joiningDate}
                      </td>

                      {/* Workload / Class Teacher */}
                      <td className="py-3 px-4">
                        {emp.isClassTeacher && emp.assignedClassTeacherOf ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                            CT: {emp.assignedClassTeacherOf.class}-{emp.assignedClassTeacherOf.section}
                          </span>
                        ) : emp.assignedClasses && emp.assignedClasses.length > 0 ? (
                          <div className="flex flex-wrap gap-1 max-w-[180px]">
                            {emp.assignedClasses.slice(0, 2).map((cls) => (
                              <span
                                key={cls}
                                className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-semibold"
                              >
                                {cls}
                              </span>
                            ))}
                            {emp.assignedClasses.length > 2 && (
                              <span className="text-[10px] text-slate-400 font-medium">
                                +{emp.assignedClasses.length - 2} more
                              </span>
                            )}
                          </div>
                        ) : emp.weeklyTeachingHours ? (
                          <span className="text-[11px] text-slate-600 font-medium">
                            {emp.weeklyTeachingHours} hrs/wk ({emp.allocatedPeriods} periods)
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">
                            {emp.category === "Teaching" ? "Teaching Faculty" : "Non-teaching"}
                          </span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4">
                        <StatusBadge
                          status={
                            emp.status === "Active"
                              ? "success"
                              : emp.status === "On Leave"
                                ? "warning"
                                : emp.status === "Probation"
                                  ? "info"
                                  : "neutral"
                          }
                          label={emp.status}
                        />
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            href={`/staff/${emp.id}`}
                            variant="outline"
                            size="sm"
                            className="h-7 px-2.5 text-[11px]"
                            leftIcon={<Eye className="h-3 w-3" />}
                          >
                            View
                          </Button>
                          <Button
                            href={`/staff/${emp.id}/id-card`}
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 text-[11px]"
                            title="Staff ID Card"
                          >
                            <IdCard className="h-3 w-3" />
                          </Button>
                          <Button
                            href={`/staff/timetable?teacher=${emp.id}`}
                            variant="secondary"
                            size="sm"
                            className="h-7 px-2 text-[11px]"
                            title="View Timetable"
                          >
                            <Calendar className="h-3 w-3" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination footer */}
        <div className="p-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 bg-slate-50/50">
          <div>
            Showing <span className="font-semibold">{Math.min(filteredEmployees.length, (currentPage - 1) * pageSize + 1)}</span> to{" "}
            <span className="font-semibold">{Math.min(filteredEmployees.length, currentPage * pageSize)}</span> of{" "}
            <span className="font-semibold">{filteredEmployees.length}</span> staff members
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-2.5 py-1 rounded border border-slate-200 bg-white disabled:opacity-40 text-xs font-medium hover:bg-slate-50"
            >
              Previous
            </button>
            <span className="px-3 py-1 font-semibold text-[#081B4B] dark:text-slate-200">
              {currentPage} / {Math.max(1, totalPages)}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages}
              className="px-2.5 py-1 rounded border border-slate-200 bg-white disabled:opacity-40 text-xs font-medium hover:bg-slate-50"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
