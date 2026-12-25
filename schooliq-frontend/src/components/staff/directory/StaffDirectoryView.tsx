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
  Pencil,
  Trash2,
  UserX,
  RotateCcw,
  AlertTriangle,
  Upload,
  CheckCircle2,
  Image as ImageIcon,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { resolveMediaSrc } from "@/lib/studentMappers";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { MOCK_DEPARTMENTS, MOCK_DESIGNATIONS } from "@/data/staff/mockData";

interface DirectoryEmployee {
  id: string;
  membershipId: string;
  role: string;
  isActive: boolean;
  rawScope: Record<string, any>;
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
    monthlySalary?: number;
    address?: string;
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
    membershipId: u.membershipId,
    role: u.role,
    isActive: u.isActive,
    rawScope: (u.assignedScope || {}) as Record<string, any>,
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
  const { toast } = useToast();
  const [backendEmployees, setBackendEmployees] = useState<DirectoryEmployee[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editingEmp, setEditingEmp] = useState<DirectoryEmployee | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [empToDisable, setEmpToDisable] = useState<DirectoryEmployee | null>(null);
  const [isDisabling, setIsDisabling] = useState(false);
  const [empToDelete, setEmpToDelete] = useState<DirectoryEmployee | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [photoUploadProgress, setPhotoUploadProgress] = useState<number | null>(null);
  const [photoUploadedJustNow, setPhotoUploadedJustNow] = useState(false);
  const [editForm, setEditForm] = useState({
    name: "",
    designation: "",
    department: "",
    employmentType: "Full-time",
    phone: "",
    joiningDate: "",
    monthlySalary: "",
    address: "",
    avatarUrl: "",
  });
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

  const openEditModal = (emp: DirectoryEmployee) => {
    setPhotoUploadProgress(null);
    setPhotoUploadedJustNow(false);
    setEditForm({
      name: emp.fullName,
      designation: emp.designation,
      department: emp.department,
      employmentType: emp.employmentType || "Full-time",
      phone: emp.phone === "—" ? "" : emp.phone,
      joiningDate: emp.joiningDate === "—" ? "" : emp.joiningDate,
      monthlySalary: emp.rawScope?.monthlySalary ? String(emp.rawScope.monthlySalary) : "",
      address: emp.rawScope?.address ? String(emp.rawScope.address) : "",
      avatarUrl: emp.avatarUrl || "",
    });
    setEditingEmp(emp);
  };

  const handlePhotoUpload = async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("folder", "staff");
    setPhotoUploadedJustNow(false);
    setPhotoUploadProgress(0);

    try {
      const data: any = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/upload");
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable && ev.total > 0) {
            const pct = Math.min(99, Math.round((ev.loaded / ev.total) * 100));
            setPhotoUploadProgress(pct);
          } else {
            setPhotoUploadProgress(50);
          }
        };
        xhr.onload = () => {
          try {
            const json = JSON.parse(xhr.responseText || "{}");
            if (xhr.status >= 200 && xhr.status < 300 && json?.url) {
              setPhotoUploadProgress(100);
              resolve(json);
            } else {
              reject(new Error(json?.message || json?.error || "Upload failed"));
            }
          } catch {
            reject(new Error("Invalid upload response"));
          }
        };
        xhr.onerror = () => reject(new Error("Network error during upload"));
        xhr.send(fd);
      });

      setEditForm((prev) => ({
        ...prev,
        avatarUrl: resolveMediaSrc(data.url) || data.url,
      }));
      setPhotoUploadedJustNow(true);
      toast({ title: "Photo uploaded", variant: "success" });
    } catch (err: any) {
      toast({
        title: "Photo upload failed",
        description: err?.message || "Could not upload photo",
        variant: "danger",
      });
    } finally {
      setTimeout(() => setPhotoUploadProgress(null), 500);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmp) return;
    setIsSavingEdit(true);
    try {
      const nextScope = {
        ...editingEmp.rawScope,
        department: editForm.department.trim(),
        employmentType: editForm.employmentType,
        phone: editForm.phone.trim(),
        joiningDate: editForm.joiningDate,
        address: editForm.address.trim(),
        avatarUrl: editForm.avatarUrl,
        ...(editForm.monthlySalary
          ? { monthlySalary: Number(editForm.monthlySalary) }
          : {}),
      };
      const res = await fetch(
        `/api/school/users/${encodeURIComponent(editingEmp.membershipId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: editForm.name.trim(),
            designation: editForm.designation.trim(),
            assignedScope: nextScope,
          }),
        }
      );
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d?.message || "Failed to update profile");
      }
      setBackendEmployees((prev) =>
        prev.map((item) =>
          item.membershipId === editingEmp.membershipId
            ? {
                ...item,
                fullName: editForm.name.trim(),
                designation: editForm.designation.trim(),
                department: editForm.department.trim(),
                employmentType: editForm.employmentType,
                phone: editForm.phone.trim() || "—",
                joiningDate: editForm.joiningDate || "—",
                avatarUrl: editForm.avatarUrl,
                rawScope: nextScope,
              }
            : item
        )
      );
      toast({ title: "Teacher / Staff profile updated!", variant: "success" });
      setEditingEmp(null);
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not update profile",
        variant: "danger",
      });
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleToggleActive = async (emp: DirectoryEmployee, nextActive: boolean) => {
    if (!nextActive) setIsDisabling(true);
    try {
      const res = await fetch(
        `/api/school/users/${encodeURIComponent(emp.membershipId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isActive: nextActive }),
        }
      );
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d?.message || "Failed to update status");
      }
      setBackendEmployees((prev) =>
        prev.map((item) =>
          item.membershipId === emp.membershipId
            ? { ...item, isActive: nextActive, status: nextActive ? "Active" : "Inactive" }
            : item
        )
      );
      toast({
        title: nextActive ? `${emp.fullName} enabled!` : `${emp.fullName} disabled`,
        variant: nextActive ? "success" : "info",
      });
      setEmpToDisable(null);
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not update status",
        variant: "danger",
      });
    } finally {
      setIsDisabling(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!empToDelete) return;
    setIsDeleting(true);
    try {
      const res = await fetch(
        `/api/school/users/${encodeURIComponent(empToDelete.membershipId)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d?.message || "Failed to delete staff");
      }
      setBackendEmployees((prev) =>
        prev.filter((item) => item.membershipId !== empToDelete.membershipId)
      );
      toast({ title: `${empToDelete.fullName} deleted`, variant: "info" });
      setEmpToDelete(null);
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not delete staff",
        variant: "danger",
      });
    } finally {
      setIsDeleting(false);
    }
  };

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
                title="Print Selected ID Cards"
                aria-label="Print Selected ID Cards"
                className="uiverse-pill-btn uiverse-pill-sm bg-white border border-blue-200 text-blue-700 hover:bg-blue-100/50"
              >
                <span className="uiverse-pill-icon"><IdCard className="h-3.5 w-3.5" /></span>
                <span className="uiverse-pill-label">ID Cards</span>
              </Link>
              <button
                type="button"
                title="Export Selected"
                aria-label="Export Selected"
                onClick={handleExportCsv}
                className="uiverse-pill-btn uiverse-pill-sm bg-white border border-blue-200 text-blue-700 hover:bg-blue-100/50"
              >
                <span className="uiverse-pill-icon"><Download className="h-3.5 w-3.5" /></span>
                <span className="uiverse-pill-label">Export</span>
              </button>
              <button
                type="button"
                title="Send Staff Notice"
                aria-label="Send Staff Notice"
                onClick={() => alert(`Broadcast SMS initiated to ${selectedEmployees.length} selected employees.`)}
                className="uiverse-pill-btn uiverse-pill-sm bg-blue-600 text-white hover:bg-blue-700"
              >
                <span className="uiverse-pill-icon"><Mail className="h-3.5 w-3.5" /></span>
                <span className="uiverse-pill-label">Send Notice</span>
              </button>
              <button
                type="button"
                title="Deselect All"
                aria-label="Deselect All"
                onClick={() => setSelectedEmployees([])}
                className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              >
                <span className="uiverse-pill-icon"><RotateCcw className="h-3.5 w-3.5" /></span>
                <span className="uiverse-pill-label">Deselect</span>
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
                  <td colSpan={9} className="py-8 px-4 text-center">
                    <OrbitLoader size="sm" label="loading" />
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
                            <div className="flex items-center gap-2 mt-0.5 whitespace-nowrap">
                              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 font-mono">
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
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center whitespace-nowrap px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-sky-300 border border-blue-200/70 dark:border-sky-500/30">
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

                      {/* Actions (Colorful Icons-based) */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            href={`/staff/${emp.id}`}
                            title="View Full Profile"
                            aria-label="View Full Profile"
                            className="uiverse-pill-btn uiverse-pill-sm bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-500/25"
                          >
                            <span className="uiverse-pill-icon"><Eye className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Profile</span>
                          </Link>
                          <button
                            type="button"
                            onClick={() => openEditModal(emp)}
                            title="Edit Profile"
                            aria-label="Edit Profile"
                            className="uiverse-pill-btn uiverse-pill-sm bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-500/25"
                          >
                            <span className="uiverse-pill-icon"><Pencil className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Edit</span>
                          </button>
                          <Link
                            href={`/staff/${emp.id}/id-card`}
                            title="Staff ID Card"
                            aria-label="Staff ID Card"
                            className="uiverse-pill-btn uiverse-pill-sm bg-teal-50 dark:bg-teal-500/15 text-teal-600 dark:text-teal-400 hover:bg-teal-100 dark:hover:bg-teal-500/25"
                          >
                            <span className="uiverse-pill-icon"><IdCard className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">ID Card</span>
                          </Link>
                          <Link
                            href={`/staff/timetable?teacher=${emp.id}`}
                            title="View Timetable"
                            aria-label="View Timetable"
                            className="uiverse-pill-btn uiverse-pill-sm bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400 hover:bg-sky-100 dark:hover:bg-sky-500/25"
                          >
                            <span className="uiverse-pill-icon"><Calendar className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Timetable</span>
                          </Link>
                          {emp.isActive ? (
                            <button
                              type="button"
                              onClick={() => setEmpToDisable(emp)}
                              title="Disable Account"
                              aria-label="Disable Account"
                              className="uiverse-pill-btn uiverse-pill-sm bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-500/25"
                            >
                              <span className="uiverse-pill-icon"><UserX className="h-3.5 w-3.5" /></span>
                              <span className="uiverse-pill-label">Disable</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void handleToggleActive(emp, true)}
                              title="Enable Account"
                              aria-label="Enable Account"
                              className="uiverse-pill-btn uiverse-pill-sm bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-500/25"
                            >
                              <span className="uiverse-pill-icon"><RotateCcw className="h-3.5 w-3.5" /></span>
                              <span className="uiverse-pill-label">Enable</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setEmpToDelete(emp)}
                            title="Delete Permanently"
                            aria-label="Delete Permanently"
                            className="uiverse-pill-btn uiverse-pill-sm bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/25"
                          >
                            <span className="uiverse-pill-icon"><Trash2 className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Delete</span>
                          </button>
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

      {/* Edit Teacher / Staff Profile Modal */}
      <Modal
        isOpen={Boolean(editingEmp)}
        onClose={() => !isSavingEdit && setEditingEmp(null)}
        title={`Edit Profile — ${editingEmp?.fullName || ""}`}
        size="lg"
      >
        <form onSubmit={(e) => void handleSaveEdit(e)} className="space-y-4 text-xs">
          {/* Profile Photo Banner Card with Percentage Loader & Thumbnail */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="relative h-14 w-14 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden flex items-center justify-center shrink-0 shadow-xs">
                {editForm.avatarUrl ? (
                  <img
                    src={resolveMediaSrc(editForm.avatarUrl) || editForm.avatarUrl}
                    alt={editForm.name || "Staff"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <ImageIcon className="h-6 w-6 text-slate-400" />
                )}
                {photoUploadProgress !== null && (
                  <div className="absolute inset-0 bg-slate-950/75 flex flex-col items-center justify-center text-white">
                    <Loader2 className="h-4 w-4 animate-spin mb-0.5" />
                    <span className="text-[10px] font-extrabold">{photoUploadProgress}%</span>
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <div className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <span>Profile Photo</span>
                  {editForm.avatarUrl && photoUploadProgress === null && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold">
                      <CheckCircle2 className="h-3 w-3" />
                      <span>{photoUploadedJustNow ? "Uploaded" : "Ready"}</span>
                    </span>
                  )}
                </div>
                {photoUploadProgress !== null ? (
                  <div className="w-48 space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-bold text-blue-600 dark:text-blue-400">
                      <span>Uploading photo...</span>
                      <span>{photoUploadProgress}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className="h-full bg-blue-600 transition-all duration-150 rounded-full"
                        style={{ width: `${photoUploadProgress}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    JPG, PNG or WebP · Shows on Staff ID &amp; Gate Pass
                  </p>
                )}
              </div>
            </div>

            <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 font-bold cursor-pointer hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors shrink-0 shadow-xs">
              {photoUploadProgress !== null ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>{photoUploadProgress}%</span>
                </>
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5" />
                  <span>{editForm.avatarUrl ? "Change Photo" : "Upload New Photo"}</span>
                </>
              )}
              <input
                type="file"
                accept="image/*"
                disabled={photoUploadProgress !== null}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handlePhotoUpload(f);
                  e.currentTarget.value = "";
                }}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Full Name *
              </label>
              <Input
                required
                value={editForm.name}
                onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Designation *
              </label>
              <Input
                required
                value={editForm.designation}
                onChange={(e) => setEditForm((p) => ({ ...p, designation: e.target.value }))}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Department
              </label>
              <Input
                value={editForm.department}
                onChange={(e) => setEditForm((p) => ({ ...p, department: e.target.value }))}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Employment Type
              </label>
              <select
                value={editForm.employmentType}
                onChange={(e) => setEditForm((p) => ({ ...p, employmentType: e.target.value }))}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value="Full-time">Full-time</option>
                <option value="Part-time">Part-time</option>
                <option value="Contract">Contract</option>
                <option value="Visiting">Visiting</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Phone Number
              </label>
              <Input
                value={editForm.phone}
                onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Joining Date
              </label>
              <Input
                type="date"
                value={editForm.joiningDate}
                onChange={(e) => setEditForm((p) => ({ ...p, joiningDate: e.target.value }))}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Monthly Salary (₹)
              </label>
              <Input
                type="number"
                value={editForm.monthlySalary}
                onChange={(e) => setEditForm((p) => ({ ...p, monthlySalary: e.target.value }))}
                placeholder="e.g. 35000"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Address
              </label>
              <Input
                value={editForm.address}
                onChange={(e) => setEditForm((p) => ({ ...p, address: e.target.value }))}
                placeholder="Residential address"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSavingEdit}
              onClick={() => setEditingEmp(null)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={isSavingEdit}>
              Save Profile
            </Button>
          </div>
        </form>
      </Modal>

      {/* Disable Confirmation Modal */}
      <Modal
        isOpen={Boolean(empToDisable)}
        onClose={() => !isDisabling && setEmpToDisable(null)}
        title="Disable Staff Account"
        size="sm"
      >
        {empToDisable && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/30 p-3.5">
              <div className="h-9 w-9 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="text-xs space-y-1">
                <p className="font-bold text-slate-900 dark:text-white">{empToDisable.fullName}</p>
                <p className="text-slate-600 dark:text-slate-300">
                  {empToDisable.designation} • {empToDisable.email}
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Disabling will pause portal login for this staff member. You can re-enable them anytime from the directory.
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isDisabling}
                onClick={() => setEmpToDisable(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                isLoading={isDisabling}
                onClick={() => void handleToggleActive(empToDisable, false)}
                leftIcon={<UserX className="h-3.5 w-3.5" />}
              >
                Disable Account
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(empToDelete)}
        onClose={() => !isDeleting && setEmpToDelete(null)}
        title="Delete Staff Permanently"
        size="sm"
      >
        {empToDelete && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-3.5">
              <div className="h-9 w-9 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="h-5 w-5" />
              </div>
              <div className="text-xs space-y-1">
                <p className="font-bold text-slate-900 dark:text-white">{empToDelete.fullName}</p>
                <p className="text-slate-600 dark:text-slate-300">
                  {empToDelete.designation} • {empToDelete.email}
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              This will permanently remove this teacher/staff membership from your school. Use <strong>Disable</strong> if you only want to pause access.
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isDeleting}
                onClick={() => setEmpToDelete(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                isLoading={isDeleting}
                onClick={() => void handleConfirmDelete()}
                leftIcon={<Trash2 className="h-3.5 w-3.5" />}
              >
                Delete Permanently
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
