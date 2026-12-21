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
  IdCard,
  Eye,
  CheckCircle2,
  Users,
  GraduationCap,
  Phone,
  UserX,
  AlertTriangle,
  Pencil,
  Trash2,
  FileText,
  RotateCcw,
  Printer,
  Upload,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { resolveMediaSrc } from "@/lib/studentMappers";
import { useToast } from "@/components/ui/Toast";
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
  const { toast } = useToast();
  const [studentToDisable, setStudentToDisable] = useState<Student | null>(null);
  const [isDisabling, setIsDisabling] = useState(false);
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [admissionFormStudent, setAdmissionFormStudent] = useState<Student | null>(null);
  const [schoolInfo, setSchoolInfo] = useState<{
    name: string;
    code: string;
    logoUrl: string;
    address: string;
    phone: string;
    email: string;
  }>({
    name: "SchoolIQ Academy",
    code: "",
    logoUrl: "",
    address: "",
    phone: "",
    email: "",
  });
  const [classSections, setClassSections] = useState<
    Array<{ id: string; label: string; className: string; sectionName: string }>
  >([]);
  const [editForm, setEditForm] = useState({
    name: "",
    admissionNo: "",
    rollNo: "",
    sectionId: "",
    dateOfBirth: "",
    gender: "MALE",
    bloodGroup: "O+",
    photoUrl: "",
    guardianName: "",
    guardianMobile: "",
    guardianEmail: "",
    address: "",
  });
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

    const loadMetaAndSchool = async () => {
      try {
        const [meRes, metaRes] = await Promise.all([
          fetch("/api/auth/me", { cache: "no-store" }),
          fetch("/api/school/students/meta", { cache: "no-store" }),
        ]);
        if (meRes.ok) {
          const meJson = await meRes.json().catch(() => ({}));
          const t = meJson?.tenant;
          if (t) {
            setSchoolInfo({
              name: t.name || "SchoolIQ Academy",
              code: t.schoolCode || "",
              logoUrl: resolveMediaSrc(t.logoUrl) || "",
              address: [t.address, t.city, t.state].filter(Boolean).join(", "),
              phone: t.phone || "",
              email: t.email || "",
            });
          }
        }
        if (metaRes.ok) {
          const metaJson = await metaRes.json().catch(() => ({}));
          const classesList = Array.isArray(metaJson?.classes) ? metaJson.classes : [];
          const flat: Array<{ id: string; label: string; className: string; sectionName: string }> = [];
          for (const c of classesList) {
            const secs = Array.isArray(c.sections) ? c.sections : [];
            for (const sec of secs) {
              flat.push({
                id: sec.id,
                label: `${c.name} - ${sec.name}`,
                className: c.name,
                sectionName: sec.name,
              });
            }
          }
          setClassSections(flat);
        }
      } catch {
        // ignore
      }
    };
    void loadMetaAndSchool();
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
        statusFilter === "all"
          ? student.status !== "Inactive"
          : student.status === statusFilter;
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

  const handleConfirmDisableStudent = async () => {
    if (!studentToDisable) return;
    setIsDisabling(true);
    try {
      const res = await fetch(
        `/api/school/students/${encodeURIComponent(studentToDisable.id)}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "INACTIVE" }),
        }
      );
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d?.message || "Failed to disable student");
      }
      setStudents((prev) =>
        prev.map((s) =>
          s.id === studentToDisable.id ? { ...s, status: "Inactive" } : s
        )
      );
      toast({
        title: `${studentToDisable.fullName} moved to Settings → Trash`,
        variant: "success",
      });
      setStudentToDisable(null);
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not disable student",
        variant: "danger",
      });
    } finally {
      setIsDisabling(false);
    }
  };

  const handleEnableStudent = async (student: Student) => {
    try {
      const res = await fetch(
        `/api/school/students/${encodeURIComponent(student.id)}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "ACTIVE" }),
        }
      );
      if (!res.ok) throw new Error("Failed to enable student");
      setStudents((prev) =>
        prev.map((s) => (s.id === student.id ? { ...s, status: "Active" } : s))
      );
      toast({ title: `${student.fullName} is now Active`, variant: "success" });
    } catch {
      toast({ title: "Could not enable student", variant: "danger" });
    }
  };

  const handleConfirmDeleteStudent = async () => {
    if (!studentToDelete) return;
    setIsDeleting(true);
    try {
      const res = await fetch("/api/school/students/bulk-cleanup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [studentToDelete.id], permanent: true }),
      });
      if (!res.ok) throw new Error("Failed to delete student");
      setStudents((prev) => prev.filter((s) => s.id !== studentToDelete.id));
      toast({
        title: `${studentToDelete.fullName} permanently deleted`,
        variant: "info",
      });
      setStudentToDelete(null);
    } catch {
      toast({ title: "Could not delete student", variant: "danger" });
    } finally {
      setIsDeleting(false);
    }
  };

  const openEditModal = (student: Student) => {
    const primaryG =
      student.guardians.find((g) => g.isPrimaryContact) || student.guardians[0];
    const matchedSection = classSections.find(
      (cs) =>
        cs.className === student.currentClass &&
        cs.sectionName === student.currentSection
    );
    setEditForm({
      name: student.fullName,
      admissionNo: student.admissionNumber,
      rollNo: student.currentRollNumber === "—" ? "" : student.currentRollNumber,
      sectionId: matchedSection?.id || "",
      dateOfBirth: student.dateOfBirth
        ? String(student.dateOfBirth).slice(0, 10)
        : "",
      gender: student.gender.toUpperCase(),
      bloodGroup: student.bloodGroup || "O+",
      photoUrl: student.avatarUrl || "",
      guardianName: primaryG?.name || student.emergencyContactName || "",
      guardianMobile: primaryG?.mobile || student.emergencyContactNumber || "",
      guardianEmail: primaryG?.email || "",
      address: student.address?.residentialAddress || "",
    });
    setEditingStudent(student);
  };

  const handleEditPhotoUpload = async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("folder", "students");
    try {
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.url) {
        setEditForm((prev) => ({
          ...prev,
          photoUrl: resolveMediaSrc(data.url) || data.url,
        }));
        toast({ title: "Photo uploaded", variant: "success" });
      }
    } catch {
      toast({ title: "Photo upload failed", variant: "danger" });
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    setIsSavingEdit(true);
    try {
      const res = await fetch(
        `/api/school/students/${encodeURIComponent(editingStudent.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(editForm),
        }
      );
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d?.message || "Failed to update student");
      }
      toast({ title: "Student details updated!", variant: "success" });
      setEditingStudent(null);
      window.dispatchEvent(new Event("schooliq_students_updated"));
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not update student",
        variant: "danger",
      });
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handlePrintAdmissionForm = () => {
    if (!admissionFormStudent) return;
    const primaryG =
      admissionFormStudent.guardians.find((g) => g.isPrimaryContact) ||
      admissionFormStudent.guardians[0];
    const win = window.open("", "_blank", "width=850,height=980");
    if (!win) return;
    const logoHtml = schoolInfo.logoUrl
      ? `<img src="${schoolInfo.logoUrl}" style="height:64px;width:64px;object-fit:contain;border-radius:10px;border:1px solid #e2e8f0;padding:4px;background:#fff;" />`
      : "";
    const photoHtml = admissionFormStudent.avatarUrl
      ? `<img src="${admissionFormStudent.avatarUrl}" style="height:105px;width:90px;object-fit:cover;border-radius:8px;border:1px solid #cbd5e1;" />`
      : `<div style="height:105px;width:90px;border:1px dashed #94a3b8;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:11px;color:#64748b;">Photo</div>`;
    win.document.write(`<!doctype html><html><head><title>Admission Form - ${admissionFormStudent.fullName}</title>
      <style>
        body{font-family:Arial,sans-serif;padding:28px;color:#0f172a;max-width:800px;margin:auto;}
        .hdr{display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #081b4b;padding-bottom:14px;margin-bottom:18px;}
        .hdr-left{display:flex;align-items:center;gap:14px;}
        .title{font-size:20px;font-weight:800;color:#081b4b;margin:0;}
        .sub{font-size:11px;color:#475569;margin:3px 0 0;}
        .badge{background:#081b4b;color:#fff;padding:6px 12px;border-radius:6px;font-size:11px;font-weight:700;letter-spacing:.5px;}
        .top-row{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:16px;}
        table{width:100%;border-collapse:collapse;margin-bottom:18px;font-size:12px;}
        th,td{border:1px solid #cbd5e1;padding:8px 10px;text-align:left;}
        th{background:#f8fafc;color:#334155;width:28%;font-weight:700;}
        .sigs{display:flex;justify-content:space-between;margin-top:44px;font-size:12px;}
        .sig-box{border-top:1px solid #475569;padding-top:6px;width:190px;text-align:center;font-weight:600;}
      </style></head><body>
      <div class="hdr">
        <div class="hdr-left">${logoHtml}<div><h1 class="title">${schoolInfo.name}</h1><p class="sub">${schoolInfo.address || ""} ${schoolInfo.phone ? " • " + schoolInfo.phone : ""}</p></div></div>
        <div class="badge">ADMISSION FORM</div>
      </div>
      <div class="top-row">
        <div><strong>Admission No:</strong> ${admissionFormStudent.admissionNumber}<br/><strong>Date:</strong> ${admissionFormStudent.admissionDate || "—"}<br/><strong>Session:</strong> ${admissionFormStudent.currentSession}</div>
        ${photoHtml}
      </div>
      <table>
        <tr><th>Student Full Name</th><td>${admissionFormStudent.fullName}</td></tr>
        <tr><th>Class & Section</th><td>${admissionFormStudent.currentClass} — ${admissionFormStudent.currentSection} (Roll: ${admissionFormStudent.currentRollNumber})</td></tr>
        <tr><th>Date of Birth</th><td>${admissionFormStudent.dateOfBirth ? String(admissionFormStudent.dateOfBirth).slice(0, 10) : "—"}</td></tr>
        <tr><th>Gender / Blood Group</th><td>${admissionFormStudent.gender} / ${admissionFormStudent.bloodGroup}</td></tr>
        <tr><th>Parent / Guardian Name</th><td>${primaryG?.name || admissionFormStudent.emergencyContactName || "—"}</td></tr>
        <tr><th>Mobile / Email</th><td>${primaryG?.mobile || admissionFormStudent.emergencyContactNumber || "—"} ${primaryG?.email ? " • " + primaryG.email : ""}</td></tr>
        <tr><th>Residential Address</th><td>${admissionFormStudent.address?.residentialAddress || "—"}</td></tr>
      </table>
      <p style="font-size:11px;color:#475569;line-height:1.5;"><strong>Declaration:</strong> I hereby declare that the information provided above is true and correct to the best of my knowledge, and I agree to abide by the rules and regulations of ${schoolInfo.name}.</p>
      <div class="sigs"><div class="sig-box">Parent / Guardian Signature</div><div class="sig-box">Principal / Authorized Signatory</div></div>
      <script>window.onload=function(){window.print();}</script></body></html>`);
    win.document.close();
  };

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
        <div className="flex items-center justify-end gap-1">
          <Link
            href={`/academics/students/${student.id}`}
            title="View Full Profile"
            className="p-1.5 rounded-lg text-slate-600 hover:text-blue-600 hover:bg-blue-50 transition-colors"
          >
            <Eye className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={() => openEditModal(student)}
            title="Edit Student"
            className="p-1.5 rounded-lg text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setAdmissionFormStudent(student)}
            title="Admission Form (with School Logo)"
            className="p-1.5 rounded-lg text-slate-600 hover:text-emerald-600 hover:bg-emerald-50 transition-colors"
          >
            <FileText className="h-4 w-4" />
          </button>
          <Link
            href={`/academics/students/${student.id}/id-card`}
            title="Generate Student ID Card"
            className="p-1.5 rounded-lg text-slate-600 hover:text-teal-600 hover:bg-teal-50 transition-colors"
          >
            <IdCard className="h-4 w-4" />
          </Link>
          {student.status === "Inactive" ? (
            <button
              type="button"
              onClick={() => void handleEnableStudent(student)}
              title="Enable Student"
              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 transition-colors"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStudentToDisable(student)}
              title="Disable Student (Move to Settings → Trash)"
              className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition-colors"
            >
              <UserX className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setStudentToDelete(student)}
            title="Delete Student Permanently"
            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
          >
            <Trash2 className="h-4 w-4" />
          </button>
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

      <Modal
        isOpen={Boolean(studentToDisable)}
        onClose={() => !isDisabling && setStudentToDisable(null)}
        title="Disable Student"
        size="sm"
      >
        {studentToDisable && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-rose-200/80 dark:border-rose-900/50 bg-rose-50/70 dark:bg-rose-950/30 p-3.5">
              <div className="h-9 w-9 rounded-lg bg-rose-100 dark:bg-rose-900/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="text-xs space-y-1">
                <p className="font-bold text-slate-900 dark:text-white">
                  {studentToDisable.fullName}
                </p>
                <p className="text-slate-600 dark:text-slate-300 font-mono text-[11px]">
                  Adm No: {studentToDisable.admissionNumber} • {studentToDisable.currentClass} - {studentToDisable.currentSection}
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              This student will be removed from the active directory and moved to{" "}
              <span className="font-semibold text-slate-900 dark:text-white">
                Settings → Trash
              </span>
              . You can re-enable them anytime.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isDisabling}
                onClick={() => setStudentToDisable(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                isLoading={isDisabling}
                onClick={() => void handleConfirmDisableStudent()}
                leftIcon={<UserX className="h-3.5 w-3.5" />}
              >
                Move to Trash
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Permanent Delete Modal */}
      <Modal
        isOpen={Boolean(studentToDelete)}
        onClose={() => !isDeleting && setStudentToDelete(null)}
        title="Delete Student Permanently"
        size="sm"
      >
        {studentToDelete && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-3.5">
              <div className="h-9 w-9 rounded-lg bg-rose-100 dark:bg-rose-900/60 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="h-5 w-5" />
              </div>
              <div className="text-xs space-y-1">
                <p className="font-bold text-slate-900 dark:text-white">
                  {studentToDelete.fullName}
                </p>
                <p className="text-slate-600 dark:text-slate-300 font-mono text-[11px]">
                  Adm No: {studentToDelete.admissionNumber}
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              This will permanently delete the student record from the database. If you only want to deactivate them, use <strong>Disable</strong> instead.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isDeleting}
                onClick={() => setStudentToDelete(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                isLoading={isDeleting}
                onClick={() => void handleConfirmDeleteStudent()}
                leftIcon={<Trash2 className="h-3.5 w-3.5" />}
              >
                Delete Permanently
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* End-to-End Edit Student Modal */}
      <Modal
        isOpen={Boolean(editingStudent)}
        onClose={() => !isSavingEdit && setEditingStudent(null)}
        title={`Edit Student — ${editingStudent?.fullName || ""}`}
        size="lg"
      >
        <form onSubmit={(e) => void handleSaveEdit(e)} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                Admission No *
              </label>
              <Input
                required
                value={editForm.admissionNo}
                onChange={(e) => setEditForm((p) => ({ ...p, admissionNo: e.target.value }))}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Class & Section
              </label>
              <Select
                value={editForm.sectionId}
                onChange={(e) => setEditForm((p) => ({ ...p, sectionId: e.target.value }))}
              >
                <option value="">Keep Current Class</option>
                {classSections.map((cs) => (
                  <option key={cs.id} value={cs.id}>
                    {cs.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Roll No
              </label>
              <Input
                value={editForm.rollNo}
                onChange={(e) => setEditForm((p) => ({ ...p, rollNo: e.target.value }))}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Date of Birth
              </label>
              <Input
                type="date"
                value={editForm.dateOfBirth}
                onChange={(e) => setEditForm((p) => ({ ...p, dateOfBirth: e.target.value }))}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Gender / Blood Group
              </label>
              <div className="grid grid-cols-2 gap-2">
                <Select
                  value={editForm.gender}
                  onChange={(e) => setEditForm((p) => ({ ...p, gender: e.target.value }))}
                >
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </Select>
                <Input
                  value={editForm.bloodGroup}
                  onChange={(e) => setEditForm((p) => ({ ...p, bloodGroup: e.target.value }))}
                  placeholder="O+"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Guardian Name
              </label>
              <Input
                value={editForm.guardianName}
                onChange={(e) => setEditForm((p) => ({ ...p, guardianName: e.target.value }))}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Guardian Mobile
              </label>
              <Input
                value={editForm.guardianMobile}
                onChange={(e) => setEditForm((p) => ({ ...p, guardianMobile: e.target.value }))}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Guardian Email
              </label>
              <Input
                type="email"
                value={editForm.guardianEmail}
                onChange={(e) => setEditForm((p) => ({ ...p, guardianEmail: e.target.value }))}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Student Photo
              </label>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                <Upload className="h-3.5 w-3.5" />
                <span>Upload New Photo</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleEditPhotoUpload(f);
                  }}
                />
              </label>
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Residential Address
            </label>
            <Input
              value={editForm.address}
              onChange={(e) => setEditForm((p) => ({ ...p, address: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSavingEdit}
              onClick={() => setEditingStudent(null)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={isSavingEdit}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* Admission Form Modal with School Logo */}
      <Modal
        isOpen={Boolean(admissionFormStudent)}
        onClose={() => setAdmissionFormStudent(null)}
        title="Official Admission Form"
        size="lg"
      >
        {admissionFormStudent && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center justify-between border-b-2 border-[#081B4B] pb-3">
                <div className="flex items-center gap-3">
                  {schoolInfo.logoUrl ? (
                    <img
                      src={schoolInfo.logoUrl}
                      alt={schoolInfo.name}
                      className="h-14 w-14 rounded-xl object-contain border border-slate-200 bg-white p-1"
                    />
                  ) : (
                    <div className="h-14 w-14 rounded-xl bg-[#081B4B] text-white flex items-center justify-center font-bold text-lg">
                      {schoolInfo.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <h3 className="text-base font-extrabold text-[#081B4B] dark:text-white">
                      {schoolInfo.name}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {schoolInfo.address || "School Campus"}{schoolInfo.phone ? ` • ${schoolInfo.phone}` : ""}
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-md bg-[#081B4B] text-white text-[10px] font-bold uppercase tracking-wider">
                  Admission Form
                </span>
              </div>

              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1 text-slate-700 dark:text-slate-300">
                  <div>
                    <strong>Admission No:</strong> {admissionFormStudent.admissionNumber}
                  </div>
                  <div>
                    <strong>Admission Date:</strong> {admissionFormStudent.admissionDate || "—"}
                  </div>
                  <div>
                    <strong>Session:</strong> {admissionFormStudent.currentSession}
                  </div>
                </div>
                {admissionFormStudent.avatarUrl ? (
                  <img
                    src={admissionFormStudent.avatarUrl}
                    alt={admissionFormStudent.fullName}
                    className="h-24 w-20 rounded-lg object-cover border border-slate-300"
                  />
                ) : (
                  <div className="h-24 w-20 rounded-lg border border-dashed border-slate-300 flex items-center justify-center text-[10px] text-slate-400">
                    Photo
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 border rounded-lg p-3 bg-slate-50/70 dark:bg-slate-800/40">
                <div><strong>Student Name:</strong> {admissionFormStudent.fullName}</div>
                <div><strong>Class / Section:</strong> {admissionFormStudent.currentClass} — {admissionFormStudent.currentSection}</div>
                <div><strong>Date of Birth:</strong> {admissionFormStudent.dateOfBirth ? String(admissionFormStudent.dateOfBirth).slice(0, 10) : "—"}</div>
                <div><strong>Gender / Blood:</strong> {admissionFormStudent.gender} / {admissionFormStudent.bloodGroup}</div>
                <div><strong>Guardian:</strong> {admissionFormStudent.guardians[0]?.name || admissionFormStudent.emergencyContactName || "—"}</div>
                <div><strong>Mobile:</strong> {admissionFormStudent.guardians[0]?.mobile || admissionFormStudent.emergencyContactNumber || "—"}</div>
                <div className="col-span-2"><strong>Address:</strong> {admissionFormStudent.address?.residentialAddress || "—"}</div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAdmissionFormStudent(null)}
              >
                Close
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handlePrintAdmissionForm}
                leftIcon={<Printer className="h-3.5 w-3.5" />}
              >
                Print / Save PDF
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
