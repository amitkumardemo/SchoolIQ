"use client";

import {
  BulkImportTriggerButton,
  BulkStudentImportModal,
} from "./BulkStudentImportModal";

import React, { useState, useMemo, useRef } from "react";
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
  Copy,
  FileSpreadsheet,
  Filter,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  Sparkles,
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
import { Pagination } from "@/components/ui/Pagination";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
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
  const [metaClasses, setMetaClasses] = useState<
    Array<{
      id: string;
      name: string;
      numericGrade: number;
      regularStudentCount?: number;
      examCandidateCount?: number;
      sections: Array<{ id: string; name: string; regularStudentCount?: number }>;
    }>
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
        admissionDate:
          s.admissionDate ||
          (s.createdAt ? String(s.createdAt).split("T")[0] : ""),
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
        socialCategory: (s.category as Student["socialCategory"]) || "General",
        nationality: "Indian",
        aadhaarNumber: s.aadhaarNo || undefined,
        penNumber: s.penNo || undefined,
        rteType: s.rteType || undefined,
        fatherName: s.fatherName || s.guardianName || "",
        motherName: s.motherName || "",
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
          setMetaClasses(classesList);
          const flat: Array<{ id: string; label: string; className: string; sectionName: string }> = [];
          const seenLabels = new Set<string>();
          for (const c of classesList) {
            const secs = Array.isArray(c.sections) ? c.sections : [];
            for (const sec of secs) {
              const label = `${c.name} - ${sec.name}`;
              const labelKey = label.toLowerCase();
              if (seenLabels.has(labelKey)) continue;
              seenLabels.add(labelKey);
              flat.push({
                id: sec.id,
                label,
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
    const handler = () => {
      void loadStudents();
      void loadMetaAndSchool();
    };
    window.addEventListener("schooliq_students_updated", handler);
    window.addEventListener("schooliq_academics_updated", handler);
    window.addEventListener("schooliq_session_updated", handler);
    return () => {
      active = false;
      window.removeEventListener("schooliq_students_updated", handler);
      window.removeEventListener("schooliq_academics_updated", handler);
      window.removeEventListener("schooliq_session_updated", handler);
    };
  }, []);

  // Search & Filters state (starts empty until Class selected or Search keyword typed)
  const tableScrollRef = useRef<HTMLDivElement | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [sectionFilter, setSectionFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [genderFilter, setGenderFilter] = useState("all");
  const [sortField, setSortField] = useState<
    "admissionNumber" | "currentRollNumber" | "fullName" | "currentClass" | "gender" | "dateOfBirth"
  >("admissionNumber");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  // Selection & Pagination
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState<number | "all">(25);

  const hasFilterCriteria =
    classFilter !== "" ||
    searchQuery.trim().length > 0 ||
    statusFilter !== "all" ||
    genderFilter !== "all";

  // Dynamic Class & Section filter options strictly from backend uploaded students & school's Academics classes
  const classOptions = useMemo(() => {
    const map = new Map<string, { name: string; sortRank: number; count: number }>();

    const inferRank = (name: string, explicitGrade?: number): number => {
      const lower = name.trim().toLowerCase();
      if (lower.includes("balvatika-1")) return -30;
      if (lower.includes("balvatika-2")) return -29;
      if (lower.includes("balvatika-3")) return -28;
      if (lower.includes("nursery") || lower.includes("play")) return -25;
      if (lower.includes("lkg")) return -22;
      if (lower.includes("ukg")) return -21;
      if (typeof explicitGrade === "number" && Number.isFinite(explicitGrade)) {
        return explicitGrade;
      }
      const m = lower.match(/\d+/);
      return m ? Number(m[0]) : 999;
    };

    for (const s of students) {
      const cls = (s.currentClass || "").trim();
      if (!cls) continue;
      const key = cls.toLowerCase();
      const prev = map.get(key);
      if (prev) {
        prev.count += 1;
      } else {
        map.set(key, { name: cls, sortRank: inferRank(cls), count: 1 });
      }
    }

    for (const mc of metaClasses) {
      const hasRegular = (mc.regularStudentCount ?? 0) > 0;
      const hasExamOnly = (mc.examCandidateCount ?? 0) > 0 && !hasRegular;
      if (hasExamOnly) continue;
      const cls = (mc.name || "").trim();
      if (!cls) continue;
      const key = cls.toLowerCase();
      const prev = map.get(key);
      if (prev) {
        prev.sortRank = inferRank(cls, mc.numericGrade);
      } else {
        map.set(key, {
          name: cls,
          sortRank: inferRank(cls, mc.numericGrade),
          count: mc.regularStudentCount ?? 0,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) =>
      a.sortRank !== b.sortRank ? a.sortRank - b.sortRank : a.name.localeCompare(b.name)
    );
  }, [students, metaClasses]);

  const sectionOptions = useMemo(() => {
    const map = new Map<string, string>();
    const targetClassLower =
      !classFilter || classFilter === "all" ? null : classFilter.trim().toLowerCase();

    for (const s of students) {
      if (targetClassLower && (s.currentClass || "").trim().toLowerCase() !== targetClassLower) {
        continue;
      }
      const sec = (s.currentSection || "").trim();
      if (sec) {
        const key = sec.toLowerCase();
        if (!map.has(key)) map.set(key, sec);
      }
    }

    for (const mc of metaClasses) {
      if (targetClassLower && (mc.name || "").trim().toLowerCase() !== targetClassLower) {
        continue;
      }
      const hasRegular = (mc.regularStudentCount ?? 0) > 0;
      const hasExamOnly = (mc.examCandidateCount ?? 0) > 0 && !hasRegular;
      if (hasExamOnly) continue;
      for (const sec of mc.sections || []) {
        const secName = (sec.name || "").trim();
        if (secName) {
          const key = secName.toLowerCase();
          if (!map.has(key)) map.set(key, secName);
        }
      }
    }

    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [students, metaClasses, classFilter]);

  // Filtered + sorted dataset (only shows rows when a class or search/filter is active)
  const filteredStudents = useMemo(() => {
    if (!hasFilterCriteria) return [];
    const targetClassLower = classFilter.trim().toLowerCase();
    const targetSectionLower = sectionFilter.trim().toLowerCase();
    const list = students.filter((student) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        student.fullName.toLowerCase().includes(q) ||
        student.admissionNumber.toLowerCase().includes(q) ||
        student.currentRollNumber.toLowerCase().includes(q) ||
        (student.fatherName || "").toLowerCase().includes(q) ||
        (student.emergencyContactNumber || "").toLowerCase().includes(q) ||
        student.guardians.some(
          (g) => g.name.toLowerCase().includes(q) || g.mobile.toLowerCase().includes(q)
        );

      const matchesClass =
        !classFilter ||
        classFilter === "all" ||
        (student.currentClass || "").trim().toLowerCase() === targetClassLower;
      const matchesSection =
        sectionFilter === "all" ||
        (student.currentSection || "").trim().toLowerCase() === targetSectionLower;
      const matchesStatus =
        statusFilter === "all"
          ? student.status !== "Inactive"
          : statusFilter === "every"
            ? true
            : statusFilter === "RTE"
              ? Boolean(student.rteType)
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

    return [...list].sort((a, b) => {
      const valA = String(a[sortField] ?? "").trim();
      const valB = String(b[sortField] ?? "").trim();
      const cmp = valA.localeCompare(valB, undefined, { numeric: true, sensitivity: "base" });
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [
    students,
    hasFilterCriteria,
    searchQuery,
    classFilter,
    sectionFilter,
    statusFilter,
    genderFilter,
    sortField,
    sortDir,
  ]);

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
  const effectivePageSize =
    entriesPerPage === "all" ? Math.max(1, filteredStudents.length) : entriesPerPage;
  const paginatedStudents = useMemo(() => {
    if (entriesPerPage === "all") return filteredStudents;
    const start = (currentPage - 1) * effectivePageSize;
    return filteredStudents.slice(start, start + effectivePageSize);
  }, [filteredStudents, currentPage, effectivePageSize, entriesPerPage]);

  // Bulk Import & Multi-format Exports (Copy, Excel, CSV, PDF, Print)
  const [showBulkImport, setShowBulkImport] = useState(false);

  const exportRowsData = useMemo(() => {
    const target =
      selectedIds.length > 0
        ? students.filter((s) => selectedIds.includes(s.id))
        : filteredStudents;
    const headers = [
      "Adm No",
      "Roll No",
      "Student Name",
      "Class",
      "Section",
      "Mobile",
      "Aadhaar No",
      "PEN No",
      "Gender",
      "DOB",
      "Admission Date",
      "Address",
      "Father Name",
      "Mother Name",
      "Status",
    ];
    const rows = target.map((s) => {
      const primaryG =
        s.guardians.find((g) => g.isPrimaryContact) || s.guardians[0];
      return [
        s.admissionNumber || "—",
        s.currentRollNumber || "—",
        s.fullName || "—",
        s.currentClass || "—",
        s.currentSection || "—",
        primaryG?.mobile || s.emergencyContactNumber || "—",
        s.aadhaarNumber || "—",
        s.penNumber || "—",
        s.gender === "Female" ? "F" : s.gender === "Male" ? "M" : "O",
        s.dateOfBirth ? String(s.dateOfBirth).slice(0, 10) : "—",
        s.admissionDate ? String(s.admissionDate).slice(0, 10) : "—",
        s.address?.residentialAddress || "—",
        s.fatherName || primaryG?.name || "—",
        s.motherName || "—",
        s.status,
      ];
    });
    return { headers, rows };
  }, [selectedIds, students, filteredStudents]);

  const handleCopyTable = async () => {
    if (exportRowsData.rows.length === 0) return;
    const tsv = [
      exportRowsData.headers.join("\t"),
      ...exportRowsData.rows.map((r) => r.join("\t")),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(tsv);
      toast({
        title: `Copied ${exportRowsData.rows.length} student row(s) to clipboard`,
        variant: "success",
      });
    } catch {
      toast({ title: "Clipboard copy blocked by browser", variant: "warning" });
    }
  };

  const handleExportCSV = () => {
    if (exportRowsData.rows.length === 0) return;
    const csv = [
      exportRowsData.headers.join(","),
      ...exportRowsData.rows.map((r) =>
        r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      ),
    ].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `SchoolIQ_Students_${classFilter || "List"}_${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportExcel = () => {
    if (exportRowsData.rows.length === 0) return;
    const thead = `<tr>${exportRowsData.headers
      .map(
        (h) =>
          `<th style="background:#081B4B;color:#ffffff;padding:6px 10px;border:1px solid #cbd5e1;">${h}</th>`
      )
      .join("")}</tr>`;
    const tbody = exportRowsData.rows
      .map(
        (r) =>
          `<tr>${r
            .map((c) => `<td style="padding:5px 8px;border:1px solid #cbd5e1;">${c}</td>`)
            .join("")}</tr>`
      )
      .join("");
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8" /></head><body><table><thead>${thead}</thead><tbody>${tbody}</tbody></table></body></html>`;
    const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `SchoolIQ_Students_${classFilter || "List"}_${new Date()
      .toISOString()
      .slice(0, 10)}.xls`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintOrPdf = (isPdf = false) => {
    if (exportRowsData.rows.length === 0) return;
    const win = window.open("", "_blank", "width=1150,height=800");
    if (!win) return;
    const thead = `<tr>${exportRowsData.headers.map((h) => `<th>${h}</th>`).join("")}</tr>`;
    const tbody = exportRowsData.rows
      .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`)
      .join("");
    win.document.write(`<!doctype html><html><head><title>${schoolInfo.name} — Student Register (${
      classFilter || "Students"
    })</title><style>
      @page{size:landscape;margin:10mm;}
      body{font-family:Arial,sans-serif;color:#0f172a;font-size:10px;}
      h2{margin:0 0 4px;color:#081B4B;}
      p{margin:0 0 10px;color:#475569;}
      table{width:100%;border-collapse:collapse;}
      th{background:#081B4B;color:#fff;padding:6px 6px;text-align:left;font-size:9px;text-transform:uppercase;}
      td{border:1px solid #cbd5e1;padding:5px 6px;font-size:9.5px;}
      tr:nth-child(even) td{background:#f8fafc;}
    </style></head><body>
      <h2>${schoolInfo.name} — Student Directory (${
      classFilter === "all" ? "All Classes" : classFilter || "Filtered"
    }${sectionFilter !== "all" ? ` - ${sectionFilter}` : ""})</h2>
      <p>Total Records: ${exportRowsData.rows.length} • Printed on ${new Date().toLocaleDateString()} ${
      isPdf ? " • Choose 'Save as PDF' in print dialog" : ""
    }</p>
      <table><thead>${thead}</thead><tbody>${tbody}</tbody></table>
      <script>window.onload=function(){window.print();}</script>
    </body></html>`);
    win.document.close();
  };

  const toggleSort = (
    field:
      | "admissionNumber"
      | "currentRollNumber"
      | "fullName"
      | "currentClass"
      | "gender"
      | "dateOfBirth"
  ) => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  };

  const slideTable = (delta: number) => {
    tableScrollRef.current?.scrollBy({ left: delta, behavior: "smooth" });
  };

  const handleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (paginatedStudents.length > 0 && paginatedStudents.every((s) => selectedIds.includes(s.id))) {
      setSelectedIds([]);
    } else {
      setSelectedIds(paginatedStudents.map((s) => s.id));
    }
  };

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

      {/* Select Filter Criteria Card (Filter-first gate: table stays hidden until Class or Search is chosen) */}
      <Card className="p-4 bg-white dark:bg-[#111B30] border border-slate-200/80 dark:border-[#253456] shadow-xs space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-[#253456]">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-blue-50 dark:bg-sky-500/15 text-blue-600 dark:text-sky-400 flex items-center justify-center">
              <Filter className="h-3.5 w-3.5" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                Select Filter Criteria
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Choose a Class (or search) to load &amp; slide student records
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-500/30">
              <Sparkles className="h-3 w-3" /> Instant auto-filtering
            </span>
            {hasFilterCriteria && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => {
                  setSearchQuery("");
                  setClassFilter("");
                  setSectionFilter("all");
                  setStatusFilter("all");
                  setGenderFilter("all");
                  setCurrentPage(1);
                }}
                leftIcon={<RotateCcw className="h-3 w-3" />}
              >
                Reset
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Class Filter */}
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Class *
            </label>
            <Select
              value={classFilter}
              onChange={(e) => {
                const nextClass = e.target.value;
                setClassFilter(nextClass);
                setSectionFilter("all");
                setCurrentPage(1);
              }}
            >
              <option value="">-- Select Class --</option>
              <option value="all">All Classes ({students.length})</option>
              {classOptions.map((cls) => (
                <option key={cls.name} value={cls.name}>
                  {cls.name} ({cls.count})
                </option>
              ))}
            </Select>
          </div>

          {/* Section Filter */}
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Section
            </label>
            <Select
              value={sectionFilter}
              onChange={(e) => {
                setSectionFilter(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="all">Select section (All)</option>
              {sectionOptions.map((sec) => (
                <option key={sec} value={sec}>
                  {sec}
                </option>
              ))}
            </Select>
          </div>

          {/* Status / Type Filter */}
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Student Type / Status
            </label>
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="all">All Active Students</option>
              <option value="Active">Active Only</option>
              <option value="Inactive">Disabled / Trash</option>
              <option value="RTE">RTE Students</option>
              <option value="every">All (Incl. Disabled)</option>
            </Select>
          </div>

          {/* Search Keyword */}
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Search Keyword
            </label>
            <div className="flex items-center gap-1.5">
              <div className="flex-1">
                <Input
                  placeholder="Name, adm #, roll, mobile..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  prefixIcon={<Search className="h-3.5 w-3.5 text-slate-400" />}
                />
              </div>
              <button
                type="button"
                title="Search Students"
                onClick={() => setCurrentPage(1)}
                className="h-9 w-9 shrink-0 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white flex items-center justify-center shadow-xs transition-colors cursor-pointer"
              >
                <Search className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </Card>

      {/* Bulk Action Bar (when rows selected) */}
      {selectedIds.length > 0 && hasFilterCriteria && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-blue-50/90 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-500/30 rounded-xl px-4 py-2.5 text-xs text-blue-900 dark:text-sky-200">
          <div className="flex items-center gap-2 font-semibold">
            <span>{selectedIds.length} student(s) selected</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCSV}
              className="text-xs"
            >
              Export Selected
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push("/academics/students/promotion")}
              className="text-xs"
            >
              Promote Selected
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedIds([])}
              className="text-xs"
            >
              Deselect
            </Button>
          </div>
        </div>
      )}

      {/* Gate: Show clean Class Picker until a Class or Search is selected */}
      {loading ? (
        <Card className="p-12 text-center bg-white dark:bg-[#111B30] border border-slate-200/80 dark:border-[#253456] rounded-2xl">
          <OrbitLoader size="sm" label="Loading school directory" />
        </Card>
      ) : !hasFilterCriteria ? (
        <Card className="p-8 sm:p-10 text-center bg-white dark:bg-[#111B30] border border-slate-200/90 dark:border-[#253456] shadow-xs rounded-2xl">
          <div className="max-w-xl mx-auto space-y-4">
            <div className="h-14 w-14 mx-auto rounded-2xl bg-gradient-to-br from-blue-500/15 to-indigo-500/15 border border-blue-200/60 dark:border-sky-500/30 text-blue-600 dark:text-sky-400 flex items-center justify-center">
              <Users className="h-7 w-7" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                {students.length === 0
                  ? "No Students Enrolled Yet"
                  : "Select a Class to View Student Register"}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {students.length === 0
                  ? "Upload your Excel/CSV sheet or add students via Direct Admission."
                  : "Students remain hidden until you choose a Class above (or click any class chip below)."}
              </p>
            </div>

            {classOptions.length > 0 ? (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {classOptions.map((cls) => (
                  <button
                    key={cls.name}
                    type="button"
                    onClick={() => {
                      setClassFilter(cls.name);
                      setSectionFilter("all");
                      setCurrentPage(1);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#253456] bg-slate-50 dark:bg-[#182542] hover:border-blue-400 dark:hover:border-sky-400 hover:bg-blue-50 dark:hover:bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-all cursor-pointer shadow-2xs"
                  >
                    <span>{cls.name}</span>
                    <span className="rounded-md bg-blue-100 dark:bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-blue-700 dark:text-sky-300">
                      {cls.count}
                    </span>
                  </button>
                ))}
              </div>
            ) : students.length === 0 ? (
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowBulkImport(true)}
                >
                  Import Excel / CSV
                </Button>
                <Link
                  href="/academics/students/new"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-bold shadow-xs"
                >
                  <Plus className="h-4 w-4" /> Full Registration
                </Link>
              </div>
            ) : null}
          </div>
        </Card>
      ) : filteredStudents.length === 0 ? (
        <Card className="p-12 text-center bg-white dark:bg-[#111B30] border border-slate-200/90 dark:border-[#253456] shadow-xs rounded-2xl">
          <div className="max-w-md mx-auto space-y-3">
            <div className="h-14 w-14 mx-auto rounded-2xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Users className="h-7 w-7" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              No Students Matching Current Filters
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Try changing section or clearing your search keyword.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearchQuery("");
                setSectionFilter("all");
                setStatusFilter("all");
                setGenderFilter("all");
                setCurrentPage(1);
              }}
            >
              Reset Section &amp; Search
            </Button>
          </div>
        </Card>
      ) : (
        <Card className="overflow-hidden bg-white dark:bg-[#111B30] border border-slate-200/90 dark:border-[#253456] shadow-xs rounded-2xl">
          {/* Top Register Toolbar: Entries Count + Horizontal Slide Controls + 5 Export Icons */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-100 dark:border-[#253456] bg-slate-50/70 dark:bg-[#0E172A]">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <span>Show</span>
              <select
                value={String(entriesPerPage)}
                onChange={(e) => {
                  const val = e.target.value;
                  setEntriesPerPage(val === "all" ? "all" : Number(val));
                  setCurrentPage(1);
                }}
                className="h-8 rounded-lg border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#111B30] px-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
              >
                <option value="10">10</option>
                <option value="25">25</option>
                <option value="50">50</option>
                <option value="100">100</option>
                <option value="all">All ({filteredStudents.length})</option>
              </select>
              <span>entries</span>
              <span className="hidden sm:inline-block mx-1 text-slate-300 dark:text-slate-600">|</span>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Slide details horizontally:
              </span>
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => slideTable(-320)}
                  title="Slide Left"
                  className="h-7 w-7 rounded-lg border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#111B30] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#182542] flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => slideTable(320)}
                  title="Slide Right"
                  className="h-7 w-7 rounded-lg border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#111B30] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#182542] flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* 5 Colorful Export Icons with Uiverse Circle -> Pill Expand Animation */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleCopyTable()}
                title="Copy Table Data"
                aria-label="Copy"
                className="uiverse-pill-btn uiverse-pill-sm bg-indigo-600 hover:bg-indigo-700 text-white text-xs cursor-pointer"
              >
                <span className="uiverse-pill-icon">
                  <Copy className="h-3.5 w-3.5" />
                </span>
                <span className="uiverse-pill-label">Copy</span>
              </button>
              <button
                type="button"
                onClick={handleExportExcel}
                title="Download Excel (.xls)"
                aria-label="Excel"
                className="uiverse-pill-btn uiverse-pill-sm bg-emerald-600 hover:bg-emerald-700 text-white text-xs cursor-pointer"
              >
                <span className="uiverse-pill-icon">
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                </span>
                <span className="uiverse-pill-label">Excel</span>
              </button>
              <button
                type="button"
                onClick={handleExportCSV}
                title="Download CSV"
                aria-label="CSV"
                className="uiverse-pill-btn uiverse-pill-sm bg-cyan-600 hover:bg-cyan-700 text-white text-xs cursor-pointer"
              >
                <span className="uiverse-pill-icon">
                  <Download className="h-3.5 w-3.5" />
                </span>
                <span className="uiverse-pill-label">CSV</span>
              </button>
              <button
                type="button"
                onClick={() => handlePrintOrPdf(true)}
                title="Export PDF"
                aria-label="PDF"
                className="uiverse-pill-btn uiverse-pill-sm bg-rose-600 hover:bg-rose-700 text-white text-xs cursor-pointer"
              >
                <span className="uiverse-pill-icon">
                  <FileText className="h-3.5 w-3.5" />
                </span>
                <span className="uiverse-pill-label">PDF</span>
              </button>
              <button
                type="button"
                onClick={() => handlePrintOrPdf(false)}
                title="Print Register"
                aria-label="Print"
                className="uiverse-pill-btn uiverse-pill-sm bg-amber-500 hover:bg-amber-600 text-white text-xs cursor-pointer"
              >
                <span className="uiverse-pill-icon">
                  <Printer className="h-3.5 w-3.5" />
                </span>
                <span className="uiverse-pill-label">Print</span>
              </button>
            </div>
          </div>

          {/* Horizontal Sliding Details Register with Sticky Identity & Actions */}
          <div ref={tableScrollRef} className="overflow-x-auto scroll-smooth">
            <table className="w-full min-w-[1520px] text-left text-[13px] border-collapse">
              <thead>
                <tr className="bg-slate-50/90 dark:bg-[#0B1222] border-b border-slate-200 dark:border-[#253456] text-[11.5px] font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  <th className="py-3 px-3 w-9 sticky left-0 z-20 bg-slate-50 dark:bg-[#0B1222]">
                    <input
                      type="checkbox"
                      checked={
                        paginatedStudents.length > 0 &&
                        paginatedStudents.every((s) => selectedIds.includes(s.id))
                      }
                      onChange={handleSelectAll}
                      className="rounded border-slate-300 dark:border-slate-600 cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-3 sticky left-9 z-20 bg-slate-50 dark:bg-[#0B1222] whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort("admissionNumber")}
                      className="inline-flex items-center gap-1 hover:text-blue-600 dark:hover:text-sky-400 cursor-pointer"
                    >
                      Adm No <ArrowUpDown className="h-3 w-3 opacity-60" />
                    </button>
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort("currentRollNumber")}
                      className="inline-flex items-center gap-1 hover:text-blue-600 dark:hover:text-sky-400 cursor-pointer"
                    >
                      Roll No <ArrowUpDown className="h-3 w-3 opacity-60" />
                    </button>
                  </th>
                  <th className="py-3 px-3 sticky left-[122px] z-20 bg-slate-50 dark:bg-[#0B1222] border-r border-slate-200/80 dark:border-[#253456] whitespace-nowrap shadow-[4px_0_8px_-4px_rgba(0,0,0,0.06)]">
                    <button
                      type="button"
                      onClick={() => toggleSort("fullName")}
                      className="inline-flex items-center gap-1 hover:text-blue-600 dark:hover:text-sky-400 cursor-pointer"
                    >
                      Student Name <ArrowUpDown className="h-3 w-3 opacity-60" />
                    </button>
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort("currentClass")}
                      className="inline-flex items-center gap-1 hover:text-blue-600 dark:hover:text-sky-400 cursor-pointer"
                    >
                      Class <ArrowUpDown className="h-3 w-3 opacity-60" />
                    </button>
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">Section</th>
                  <th className="py-3 px-3 whitespace-nowrap">Mobile</th>
                  <th className="py-3 px-3 whitespace-nowrap">Aadhaar No</th>
                  <th className="py-3 px-3 whitespace-nowrap">PEN No</th>
                  <th className="py-3 px-3 whitespace-nowrap text-center">
                    <button
                      type="button"
                      onClick={() => toggleSort("gender")}
                      className="inline-flex items-center gap-1 hover:text-blue-600 dark:hover:text-sky-400 cursor-pointer"
                    >
                      Gender <ArrowUpDown className="h-3 w-3 opacity-60" />
                    </button>
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort("dateOfBirth")}
                      className="inline-flex items-center gap-1 hover:text-blue-600 dark:hover:text-sky-400 cursor-pointer"
                    >
                      DOB <ArrowUpDown className="h-3 w-3 opacity-60" />
                    </button>
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">Adm Date</th>
                  <th className="py-3 px-3 whitespace-nowrap">Address</th>
                  <th className="py-3 px-3 whitespace-nowrap">Father Name</th>
                  <th className="py-3 px-3 whitespace-nowrap">Mother Name</th>
                  <th className="py-3 px-3 whitespace-nowrap">Status</th>
                  <th className="py-3 px-3 sticky right-0 z-20 bg-slate-50 dark:bg-[#0B1222] border-l border-slate-200/80 dark:border-[#253456] text-right whitespace-nowrap shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.06)]">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-[#253456]">
                {paginatedStudents.map((student) => {
                  const primary =
                    student.guardians.find((g) => g.isPrimaryContact) ||
                    student.guardians[0];
                  const isFemale = student.gender === "Female";
                  const isSelected = selectedIds.includes(student.id);
                  return (
                    <tr
                      key={student.id}
                      className={`group transition-colors ${
                        isSelected
                          ? "bg-blue-50/70 dark:bg-sky-500/10"
                          : "hover:bg-slate-50/90 dark:hover:bg-[#182542]/70"
                      }`}
                    >
                      <td className="py-2.5 px-3 sticky left-0 z-10 bg-white dark:bg-[#111B30] group-hover:bg-slate-50 dark:group-hover:bg-[#182542]">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleSelectRow(student.id)}
                          className="rounded border-slate-300 dark:border-slate-600 cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3 sticky left-9 z-10 bg-white dark:bg-[#111B30] group-hover:bg-slate-50 dark:group-hover:bg-[#182542] whitespace-nowrap">
                        <span className="inline-flex items-center rounded-md border border-slate-200 dark:border-[#253456] bg-slate-50 dark:bg-[#0B1222] px-2.5 py-0.5 font-mono text-xs font-bold text-slate-900 dark:text-white">
                          {student.admissionNumber}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {student.currentRollNumber === "—" ? "—" : `#${student.currentRollNumber}`}
                      </td>
                      <td className="py-2.5 px-3 sticky left-[122px] z-10 bg-white dark:bg-[#111B30] group-hover:bg-slate-50 dark:group-hover:bg-[#182542] border-r border-slate-100 dark:border-[#253456] whitespace-nowrap shadow-[4px_0_8px_-4px_rgba(0,0,0,0.05)]">
                        <div className="flex items-center gap-2.5">
                          <div className="h-7 w-7 rounded-full bg-gradient-to-tr from-blue-600 to-teal-400 p-[1.5px] shrink-0 overflow-hidden">
                            {student.avatarUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={student.avatarUrl}
                                alt={student.fullName}
                                className="h-full w-full rounded-full object-cover bg-white"
                              />
                            ) : (
                              <div className="h-full w-full rounded-full bg-white dark:bg-[#0B1222] flex items-center justify-center font-bold text-[10px] text-blue-700 dark:text-sky-300">
                                {student.firstName[0] || "S"}
                              </div>
                            )}
                          </div>
                          <Link
                            href={`/academics/students/${student.id}`}
                            className="font-bold text-slate-900 dark:text-white hover:text-[#2563EB] dark:hover:text-sky-400 transition-colors"
                          >
                            {student.fullName}
                          </Link>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center rounded-md bg-indigo-50 dark:bg-indigo-500/15 px-2 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-500/30">
                          {student.currentClass}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center rounded-md bg-cyan-50 dark:bg-cyan-500/15 px-2 py-0.5 text-[11px] font-bold text-cyan-700 dark:text-cyan-300 border border-cyan-200/70 dark:border-cyan-500/30">
                          {student.currentSection}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {primary?.mobile || student.emergencyContactNumber ? (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3 w-3 text-slate-400" />
                            {primary?.mobile || student.emergencyContactNumber}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {student.aadhaarNumber || "—"}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {student.penNumber || "—"}
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-extrabold ${
                            isFemale
                              ? "bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300"
                              : "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300"
                          }`}
                        >
                          {isFemale ? "F" : student.gender === "Male" ? "M" : "O"}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {student.dateOfBirth ? String(student.dateOfBirth).slice(0, 10) : "—"}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {student.admissionDate ? String(student.admissionDate).slice(0, 10) : "—"}
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-600 dark:text-slate-300 max-w-[200px] truncate" title={student.address?.residentialAddress || ""}>
                        {student.address?.residentialAddress || "—"}
                      </td>
                      <td className="py-2.5 px-3 text-[11px] font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {student.fatherName || primary?.name || "—"}
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {student.motherName || "—"}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <StatusBadge
                          variant={student.status === "Active" ? "success" : "danger"}
                        >
                          {student.status}
                        </StatusBadge>
                      </td>
                      <td className="py-2.5 px-3 sticky right-0 z-10 bg-white dark:bg-[#111B30] group-hover:bg-slate-50 dark:group-hover:bg-[#182542] border-l border-slate-100 dark:border-[#253456] text-right whitespace-nowrap shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.05)]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <Link
                            href={`/academics/students/${student.id}`}
                            title="View Full Profile"
                            aria-label="View Full Profile"
                            className="uiverse-pill-btn uiverse-pill-sm text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-sky-400 hover:bg-blue-50 dark:hover:bg-sky-500/15"
                          >
                            <span className="uiverse-pill-icon"><Eye className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Profile</span>
                          </Link>
                          <button
                            type="button"
                            onClick={() => openEditModal(student)}
                            title="Edit Student"
                            aria-label="Edit Student"
                            className="uiverse-pill-btn uiverse-pill-sm text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/15"
                          >
                            <span className="uiverse-pill-icon"><Pencil className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setAdmissionFormStudent(student)}
                            title="Admission Form"
                            aria-label="Admission Form"
                            className="uiverse-pill-btn uiverse-pill-sm text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/15"
                          >
                            <span className="uiverse-pill-icon"><FileText className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Form</span>
                          </button>
                          <Link
                            href={`/academics/students/${student.id}/id-card`}
                            title="Student ID Card"
                            aria-label="Student ID Card"
                            className="uiverse-pill-btn uiverse-pill-sm text-slate-600 dark:text-slate-300 hover:text-teal-600 dark:hover:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-500/15"
                          >
                            <span className="uiverse-pill-icon"><IdCard className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">ID Card</span>
                          </Link>
                          {student.status === "Inactive" ? (
                            <button
                              type="button"
                              onClick={() => void handleEnableStudent(student)}
                              title="Enable Student"
                              aria-label="Enable Student"
                              className="uiverse-pill-btn uiverse-pill-sm text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/15"
                            >
                              <span className="uiverse-pill-icon"><RotateCcw className="h-3.5 w-3.5" /></span>
                              <span className="uiverse-pill-label">Enable</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setStudentToDisable(student)}
                              title="Disable Student"
                              aria-label="Disable Student"
                              className="uiverse-pill-btn uiverse-pill-sm text-slate-500 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/15"
                            >
                              <span className="uiverse-pill-icon"><UserX className="h-3.5 w-3.5" /></span>
                              <span className="uiverse-pill-label">Disable</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setStudentToDelete(student)}
                            title="Delete Permanently"
                            aria-label="Delete Permanently"
                            className="uiverse-pill-btn uiverse-pill-sm text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15"
                          >
                            <span className="uiverse-pill-icon"><Trash2 className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="px-4 py-3 border-t border-slate-100 dark:border-[#253456] bg-white dark:bg-[#111B30] flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Showing{" "}
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {filteredStudents.length === 0
                  ? 0
                  : (currentPage - 1) * effectivePageSize + 1}
              </span>{" "}
              to{" "}
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {Math.min(currentPage * effectivePageSize, filteredStudents.length)}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {filteredStudents.length}
              </span>{" "}
              students
            </p>

            {entriesPerPage !== "all" ? (
              <Pagination
                currentPage={currentPage}
                totalPages={Math.max(
                  1,
                  Math.ceil(filteredStudents.length / effectivePageSize)
                )}
                onPageChange={setCurrentPage}
              />
            ) : null}
          </div>
        </Card>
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
