/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  User,
  Briefcase,
  FileText,
  Upload,
  RotateCcw,
  CheckCircle2,
  Eye,
  EyeOff,
  RefreshCw,
  Mail,
  Users,
  Check,
  Loader2,
  MapPin,
  Printer,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import {
  DEFAULT_DEPARTMENTS,
  DEFAULT_DESIGNATIONS,
  getCustomDepartments,
  getCustomDesignations,
  getDesignationSalaries,
} from "@/lib/staffCatalogStore";
import { cn } from "@/lib/utils";

const SUBJECT_OPTIONS = [
  "Physics",
  "Chemistry",
  "Biology",
  "Mathematics",
  "Computer Science",
  "Artificial Intelligence",
  "Robotics & STEM",
  "English Core",
  "Hindi",
  "Social Studies",
  "Physical Education",
];

const CLASS_OPTIONS = [
  "Nursery",
  "LKG",
  "UKG",
  "Class 1 - A",
  "Class 2 - A",
  "Class 3 - A",
  "Class 4 - A",
  "Class 5 - A",
  "Class 6 - A",
  "Class 7 - A",
  "Class 8 - A",
  "Class 9 - A",
  "Class 10 - A",
  "Class 10 - B",
  "Class 11 - Science",
  "Class 12 - Science",
];

const PORTAL_MODULES = [
  { key: "attendance", label: "Attendance" },
  { key: "academics", label: "Class & Students" },
  { key: "omr_upload", label: "OMR Upload" },
  { key: "timetable", label: "Timetable & Schedule" },
  { key: "exams", label: "Exams & Gradebook" },
  { key: "homework", label: "Homework & LMS" },
  { key: "leaves", label: "Leave & Self-Service" },
] as const;

const DOCUMENT_ITEMS = [
  { key: "docResume", title: "Curriculum Vitae (Resume)", req: true },
  { key: "docIdProof", title: "Aadhaar / PAN / Passport KYC", req: true },
  { key: "docDegree", title: "Highest Degree / B.Ed Certificate", req: true },
  { key: "docExperience", title: "Relieving / Experience Letter", req: false },
];

export const StaffRegistrationWizardView: React.FC = () => {
  const router = useRouter();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<"main" | "modules" | "docs">("main");
  const [totalStaffCount, setTotalStaffCount] = useState(0);
  const [sameAsPresent, setSameAsPresent] = useState(true);
  const [photoPreview, setPhotoPreview] = useState<string>("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const [emailDeliveryInfo, setEmailDeliveryInfo] = useState<{
    sent?: boolean;
    reason?: string;
  } | null>(null);

  const departments = Array.from(
    new Set([
      ...DEFAULT_DEPARTMENTS,
      ...getCustomDepartments().map((d) => d.name).filter(Boolean),
    ])
  );
  const designations = Array.from(
    new Set([
      ...DEFAULT_DESIGNATIONS,
      ...getCustomDesignations().map((d) => d.title).filter(Boolean),
    ])
  );
  const designationSalaries = getDesignationSalaries();

  const [formData, setFormData] = useState({
    campusName: "Shree Ram Public School",
    academicSession: "2026-2027",
    employeeId: "EMP-0001",
    joiningDate: new Date().toISOString().slice(0, 10),
    employmentType: "Full-Time Permanent",
    department: departments[0] || "Academics",
    designation: designations[0] || "Post Graduate Teacher (PGT)",
    portalRole: "TEACHER",
    baseSalary: String(designationSalaries[designations[0] || ""] || 35000),
    reportingManager: "Principal",
    workLocation: "Main Campus",
    biometricId: "",

    fullName: "",
    fatherOrSpouseName: "",
    gender: "Male",
    dateOfBirth: "",
    bloodGroup: "",
    category: "General",
    religion: "",
    phone: "",
    alternatePhone: "",
    email: "",
    aadhaarNumber: "",
    panNumber: "",

    residentialAddress: "",
    residentialCity: "",
    residentialState: "",
    residentialPincode: "",

    permanentAddress: "",
    permanentCity: "",
    permanentState: "",
    permanentPincode: "",
    permanentPhone: "",

    highestQualification: "M.Sc, B.Ed",
    totalExperienceYears: "2",
    assignedClasses: [] as string[],
    selectedSubjects: [] as string[],

    loginEmail: "",
    loginPassword: "",
    assignedModules: ["attendance", "academics", "timetable", "leaves"] as string[],
    sendWelcomeEmail: true,

    docResume: "",
    docIdProof: "",
    docDegree: "",
    docExperience: "",
  });

  useEffect(() => {
    fetch("/api/school/users", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!Array.isArray(json?.users)) return;
        const count = json.users.length;
        setTotalStaffCount(count);
        setFormData((prev) => ({
          ...prev,
          employeeId: `EMP-${String(count + 1).padStart(4, "0")}`,
        }));
      })
      .catch(() => {});
  }, []);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      toast({ title: "Photo must be under 1.5 MB.", variant: "danger" });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setPhotoPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const generatePassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#$";
    let pass = "Sch@";
    for (let i = 0; i < 6; i++) {
      pass += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setFormData((prev) => ({ ...prev, loginPassword: pass }));
  };

  const toggleItem = (
    field: "assignedClasses" | "selectedSubjects" | "assignedModules",
    val: string
  ) => {
    setFormData((prev) => {
      const list = prev[field];
      return {
        ...prev,
        [field]: list.includes(val) ? list.filter((x) => x !== val) : [...list, val],
      };
    });
  };

  const handleDesignationChange = (val: string) => {
    const mappedSalary = designationSalaries[val];
    setFormData((prev) => ({
      ...prev,
      designation: val,
      baseSalary: mappedSalary ? String(mappedSalary) : prev.baseSalary,
    }));
  };

  const handleReset = () => {
    setFormData((prev) => ({
      ...prev,
      fullName: "",
      fatherOrSpouseName: "",
      dateOfBirth: "",
      bloodGroup: "",
      phone: "",
      alternatePhone: "",
      email: "",
      aadhaarNumber: "",
      panNumber: "",
      residentialAddress: "",
      residentialCity: "",
      residentialState: "",
      residentialPincode: "",
      permanentAddress: "",
      permanentCity: "",
      permanentState: "",
      permanentPincode: "",
      permanentPhone: "",
      assignedClasses: [],
      selectedSubjects: [],
      loginEmail: "",
      loginPassword: "",
      docResume: "",
      docIdProof: "",
      docDegree: "",
      docExperience: "",
    }));
    setPhotoPreview("");
    setSubmitError("");
    setActiveTab("main");
  };

  const handleSubmit = async () => {
    setSubmitError("");
    const effectiveEmail = (formData.loginEmail || formData.email).trim();

    if (!formData.fullName.trim()) {
      toast({ title: "Please enter Staff Full Name.", variant: "danger" });
      setActiveTab("main");
      return;
    }
    if (!formData.phone.trim()) {
      toast({ title: "Please enter Primary Mobile Number.", variant: "danger" });
      setActiveTab("main");
      return;
    }
    if (!effectiveEmail || !effectiveEmail.includes("@")) {
      toast({ title: "Please enter a valid Email / Portal User ID.", variant: "danger" });
      setActiveTab("main");
      return;
    }
    if (!formData.loginPassword.trim() || formData.loginPassword.trim().length < 6) {
      toast({
        title: "Login password must be at least 6 characters.",
        variant: "danger",
      });
      setActiveTab("main");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/school/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.fullName.trim(),
          email: effectiveEmail,
          password: formData.loginPassword.trim(),
          role: formData.portalRole,
          designation: formData.designation,
          employeeId: formData.employeeId,
          department: formData.department,
          phone: formData.phone,
          employmentType: formData.employmentType,
          joiningDate: formData.joiningDate,
          avatarUrl: photoPreview || undefined,
          biometricId: formData.biometricId,
          reportingManager: formData.reportingManager,
          workLocation: formData.workLocation,
          highestQualification: formData.highestQualification,
          experienceYears: Number(formData.totalExperienceYears) || 0,
          bloodGroup: formData.bloodGroup,
          dateOfBirth: formData.dateOfBirth,
          address: [
            formData.residentialAddress,
            formData.residentialCity,
            formData.residentialState,
            formData.residentialPincode,
          ]
            .filter(Boolean)
            .join(", "),
          baseSalary: Number(formData.baseSalary) || 0,
          modules: formData.assignedModules,
          classes: formData.assignedClasses,
          subjects: formData.selectedSubjects,
          sendWelcomeEmail: formData.sendWelcomeEmail,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || "Failed to create staff profile & portal account.");
      }

      setEmailDeliveryInfo(json?.emailDelivery || null);
      toast({
        title: json?.emailDelivery?.sent
          ? "Staff registered & credentials email sent!"
          : "Staff profile & login created!",
        variant: "success",
      });
      setIsSuccessModalOpen(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create staff profile.";
      setSubmitError(msg);
      toast({ title: msg, variant: "danger" });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto space-y-3 pb-10 text-xs">
      {/* Top ERP Header Card — Exact Student Admission Style */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Users className="h-4 w-4 text-slate-700 dark:text-slate-200" />
            <h1 className="text-sm font-extrabold tracking-wide uppercase text-slate-900 dark:text-white">
              STAFF &amp; FACULTY DIRECT ONBOARDING
            </h1>
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
              Live Staff Master Sync
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700">
              Total Enrolled: {totalStaffCount}
            </span>
            <span className="rounded-md border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-sky-700 font-mono">
              Next ID: {formData.employeeId}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start pt-1">
          <div className="lg:col-span-10 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                School / Campus
              </label>
              <input
                type="text"
                value={formData.campusName}
                onChange={(e) => setFormData({ ...formData, campusName: e.target.value })}
                className="w-full h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Academic Session
              </label>
              <input
                type="text"
                value={formData.academicSession}
                onChange={(e) => setFormData({ ...formData, academicSession: e.target.value })}
                className="w-full h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Employee ID (Auto-Generate)
              </label>
              <input
                type="text"
                value={formData.employeeId}
                onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                className="w-full h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Joining Date
              </label>
              <input
                type="date"
                value={formData.joiningDate}
                onChange={(e) => setFormData({ ...formData, joiningDate: e.target.value })}
                className="w-full h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Employment Mode
              </label>
              <select
                value={formData.employmentType}
                onChange={(e) => setFormData({ ...formData, employmentType: e.target.value })}
                className="w-full h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 text-xs"
              >
                <option value="Full-Time Permanent">Full-Time Permanent</option>
                <option value="Probation">Probation</option>
                <option value="Contractual / Visiting">Contractual / Visiting</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Department / Faculty Wing
              </label>
              <select
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                className="w-full h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 text-xs"
              >
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Work Campus
              </label>
              <input
                type="text"
                value={formData.workLocation}
                onChange={(e) => setFormData({ ...formData, workLocation: e.target.value })}
                className="w-full h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs"
              />
            </div>
          </div>

          {/* Right Staff Photo Box */}
          <div className="lg:col-span-2 flex flex-col items-center lg:items-end">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              STAFF PHOTO
            </p>
            <div className="flex items-center gap-2">
              <div className="h-16 w-14 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 overflow-hidden flex items-center justify-center">
                {photoPreview ? (
                  <img
                    src={photoPreview}
                    alt="Staff"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <User className="h-6 w-6 text-slate-300" />
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-md bg-[#0284c7] hover:bg-[#0369a1] text-white px-2.5 py-1.5 text-[11px] font-semibold"
              >
                <Upload className="h-3 w-3" /> Upload
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Compact Tab Strip */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setActiveTab("main")}
          className={cn(
            "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors",
            activeTab === "main"
              ? "bg-[#0284c7] text-white border-[#0284c7]"
              : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800"
          )}
        >
          <User className="h-3.5 w-3.5" /> Main Info
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("modules")}
          className={cn(
            "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors",
            activeTab === "modules"
              ? "bg-[#0284c7] text-white border-[#0284c7]"
              : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800"
          )}
        >
          <ShieldCheck className="h-3.5 w-3.5" /> Portal Modules &amp; Subjects
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("docs")}
          className={cn(
            "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors",
            activeTab === "docs"
              ? "bg-[#0284c7] text-white border-[#0284c7]"
              : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800"
          )}
        >
          <FileText className="h-3.5 w-3.5" /> Other Info &amp; Documents
        </button>
      </div>

      {submitError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
          {submitError}
        </div>
      )}

      {/* TAB 1: Main Info (All 4 Core Sections Stacked — Exact Student Admission Layout) */}
      {activeTab === "main" && (
        <div className="space-y-3">
          {/* Card 1: Personal Details & Government Mandates */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <User className="h-3.5 w-3.5 text-sky-600" /> Personal Details &amp; Government Mandates
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-2.5">
              <div className="grid grid-cols-3 items-center gap-2">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  placeholder="Staff full name"
                  className="col-span-2 h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5"
                />
              </div>

              <div className="grid grid-cols-3 items-center gap-2">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Gender
                </label>
                <div className="col-span-2 flex items-center gap-3 text-[11px]">
                  {["Male", "Female", "Other"].map((g) => (
                    <label key={g} className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="radio"
                        name="gender"
                        checked={formData.gender === g}
                        onChange={() => setFormData({ ...formData, gender: g })}
                      />
                      <span>{g}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 items-center gap-2">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Mobile No. <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="Primary mobile number"
                  className="col-span-2 h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5"
                />
              </div>

              <div className="grid grid-cols-3 items-center gap-2">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  F/Spouse Name
                </label>
                <input
                  type="text"
                  value={formData.fatherOrSpouseName}
                  onChange={(e) =>
                    setFormData({ ...formData, fatherOrSpouseName: e.target.value })
                  }
                  placeholder="Father's / Spouse name"
                  className="col-span-2 h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5"
                />
              </div>

              <div className="grid grid-cols-3 items-center gap-2">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  DOB
                </label>
                <input
                  type="date"
                  value={formData.dateOfBirth}
                  onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                  className="col-span-2 h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5"
                />
              </div>

              <div className="grid grid-cols-3 items-center gap-2">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Aadhaar No.
                </label>
                <input
                  type="text"
                  value={formData.aadhaarNumber}
                  onChange={(e) => setFormData({ ...formData, aadhaarNumber: e.target.value })}
                  placeholder="Optional Aadhaar"
                  className="col-span-2 h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5"
                />
              </div>

              <div className="grid grid-cols-3 items-center gap-2">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Category
                </label>
                <input
                  type="text"
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="col-span-2 h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5"
                />
              </div>

              <div className="grid grid-cols-3 items-center gap-2">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Blood Group
                </label>
                <input
                  type="text"
                  value={formData.bloodGroup}
                  onChange={(e) => setFormData({ ...formData, bloodGroup: e.target.value })}
                  placeholder="e.g. O+"
                  className="col-span-2 h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5"
                />
              </div>

              <div className="grid grid-cols-3 items-center gap-2">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  PAN Number
                </label>
                <input
                  type="text"
                  value={formData.panNumber}
                  onChange={(e) => setFormData({ ...formData, panNumber: e.target.value })}
                  placeholder="Optional PAN"
                  className="col-span-2 h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5"
                />
              </div>

              <div className="grid grid-cols-3 items-center gap-2">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Qualification
                </label>
                <input
                  type="text"
                  value={formData.highestQualification}
                  onChange={(e) =>
                    setFormData({ ...formData, highestQualification: e.target.value })
                  }
                  placeholder="e.g. M.Sc, B.Ed"
                  className="col-span-2 h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5"
                />
              </div>

              <div className="grid grid-cols-3 items-center gap-2">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Experience (Yrs)
                </label>
                <input
                  type="number"
                  value={formData.totalExperienceYears}
                  onChange={(e) =>
                    setFormData({ ...formData, totalExperienceYears: e.target.value })
                  }
                  className="col-span-2 h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5"
                />
              </div>

              <div className="grid grid-cols-3 items-center gap-2">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Personal Email <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      email: e.target.value,
                      loginEmail: prevOrSync(formData.loginEmail, formData.email, e.target.value),
                    })
                  }
                  placeholder="teacher@school.edu"
                  className="col-span-2 h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5"
                />
              </div>
            </div>
          </div>

          {/* Card 2: Role, Salary, Portal Credentials & Quick Modules */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Briefcase className="h-3.5 w-3.5 text-sky-600" /> Role, Salary &amp; Portal Login Credentials
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Portal Role <span className="text-rose-500">*</span>
                </label>
                <select
                  value={formData.portalRole}
                  onChange={(e) => setFormData({ ...formData, portalRole: e.target.value })}
                  className="w-full h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2"
                >
                  <option value="TEACHER">Teacher / Educator</option>
                  <option value="VICE_PRINCIPAL">Vice Principal</option>
                  <option value="PRINCIPAL">Principal</option>
                  <option value="SCHOOL_ADMIN">School Admin</option>
                  <option value="FEE_ACCOUNTANT">Fee Accountant</option>
                  <option value="EXAM_COORDINATOR">Exam Coordinator</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Exact Position / Designation <span className="text-rose-500">*</span>
                </label>
                <select
                  value={formData.designation}
                  onChange={(e) => handleDesignationChange(e.target.value)}
                  className="w-full h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2"
                >
                  {designations.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Monthly Base Salary (₹)
                </label>
                <input
                  type="number"
                  value={formData.baseSalary}
                  onChange={(e) => setFormData({ ...formData, baseSalary: e.target.value })}
                  className="w-full h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 font-bold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Portal Login ID (Email) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  value={formData.loginEmail || formData.email}
                  onChange={(e) => setFormData({ ...formData, loginEmail: e.target.value })}
                  placeholder="teacher@school.edu"
                  className="w-full h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Login Password <span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center gap-1">
                  <div className="relative flex-1">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={formData.loginPassword}
                      onChange={(e) =>
                        setFormData({ ...formData, loginPassword: e.target.value })
                      }
                      placeholder="Min 6 chars"
                      className="w-full h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 pr-7"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2 top-2 text-slate-400"
                    >
                      {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={generatePassword}
                    title="Auto-generate password"
                    className="h-8 px-2 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.sendWelcomeEmail}
                  onChange={(e) =>
                    setFormData({ ...formData, sendWelcomeEmail: e.target.checked })
                  }
                />
                <Mail className="h-3.5 w-3.5" />
                Send Welcome Email with Login ID, Password, Modules &amp; Teacher Guide Manual
              </label>

              <button
                type="button"
                onClick={() => setActiveTab("modules")}
                className="text-[11px] font-semibold text-sky-600 hover:underline"
              >
                Modules ({formData.assignedModules.length}) • Classes ({formData.assignedClasses.length}) • Subjects ({formData.selectedSubjects.length}) → Configure
              </button>
            </div>
          </div>

          {/* Card 3: Present Address & Permanent Address (Exact 2-Column Side-by-Side) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
              <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-sky-600" /> Present Address (Printed on ID Card)
              </p>
              <input
                type="text"
                value={formData.residentialAddress}
                onChange={(e) =>
                  setFormData({ ...formData, residentialAddress: e.target.value })
                }
                placeholder="House No, Street, Locality"
                className="w-full h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={formData.residentialCity}
                  onChange={(e) =>
                    setFormData({ ...formData, residentialCity: e.target.value })
                  }
                  placeholder="City"
                  className="w-full h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5"
                />
                <input
                  type="text"
                  value={formData.residentialState}
                  onChange={(e) =>
                    setFormData({ ...formData, residentialState: e.target.value })
                  }
                  placeholder="State"
                  className="w-full h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5"
                />
                <input
                  type="text"
                  value={formData.residentialPincode}
                  onChange={(e) =>
                    setFormData({ ...formData, residentialPincode: e.target.value })
                  }
                  placeholder="Pin Code"
                  className="w-full h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5"
                />
                <input
                  type="text"
                  value={formData.alternatePhone}
                  onChange={(e) =>
                    setFormData({ ...formData, alternatePhone: e.target.value })
                  }
                  placeholder="Alternate Phone"
                  className="w-full h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5"
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-sky-600" /> Permanent Address
                </p>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sameAsPresent}
                    onChange={(e) => setSameAsPresent(e.target.checked)}
                  />
                  Same as Present
                </label>
              </div>
              <input
                type="text"
                disabled={sameAsPresent}
                value={sameAsPresent ? formData.residentialAddress : formData.permanentAddress}
                onChange={(e) =>
                  setFormData({ ...formData, permanentAddress: e.target.value })
                }
                placeholder="Permanent Address"
                className="w-full h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 disabled:bg-slate-50 disabled:text-slate-400"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  disabled={sameAsPresent}
                  value={sameAsPresent ? formData.residentialCity : formData.permanentCity}
                  onChange={(e) => setFormData({ ...formData, permanentCity: e.target.value })}
                  placeholder="City"
                  className="w-full h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 disabled:bg-slate-50"
                />
                <input
                  type="text"
                  disabled={sameAsPresent}
                  value={sameAsPresent ? formData.residentialState : formData.permanentState}
                  onChange={(e) => setFormData({ ...formData, permanentState: e.target.value })}
                  placeholder="State"
                  className="w-full h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 disabled:bg-slate-50"
                />
                <input
                  type="text"
                  disabled={sameAsPresent}
                  value={sameAsPresent ? formData.residentialPincode : formData.permanentPincode}
                  onChange={(e) =>
                    setFormData({ ...formData, permanentPincode: e.target.value })
                  }
                  placeholder="Pin Code"
                  className="w-full h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 disabled:bg-slate-50"
                />
                <input
                  type="text"
                  disabled={sameAsPresent}
                  value={sameAsPresent ? formData.alternatePhone : formData.permanentPhone}
                  onChange={(e) => setFormData({ ...formData, permanentPhone: e.target.value })}
                  placeholder="Alternate Phone"
                  className="w-full h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 disabled:bg-slate-50"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Portal Modules, Classes & Subjects */}
      {activeTab === "modules" && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-5">
          <div>
            <p className="font-bold text-slate-700 dark:text-slate-200 mb-2">
              Portal Modules Access ({formData.assignedModules.length} enabled)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PORTAL_MODULES.map((m) => {
                const checked = formData.assignedModules.includes(m.key);
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => toggleItem("assignedModules", m.key)}
                    className={cn(
                      "flex items-center gap-2 rounded-lg border px-3 py-2 text-left font-semibold",
                      checked
                        ? "border-sky-600 bg-sky-50 text-sky-900"
                        : "border-slate-200 dark:border-slate-700"
                    )}
                  >
                    <Check className={cn("h-3.5 w-3.5", checked ? "opacity-100" : "opacity-20")} />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div>
              <p className="font-bold text-slate-700 dark:text-slate-200 mb-2">
                Assigned Classes ({formData.assignedClasses.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {CLASS_OPTIONS.map((cls) => {
                  const active = formData.assignedClasses.includes(cls);
                  return (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => toggleItem("assignedClasses", cls)}
                      className={cn(
                        "px-2.5 py-1 rounded-md border text-[11px] font-semibold",
                        active
                          ? "bg-[#0284c7] text-white border-[#0284c7]"
                          : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700"
                      )}
                    >
                      {cls}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="font-bold text-slate-700 dark:text-slate-200 mb-2">
                Teaching Subjects ({formData.selectedSubjects.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {SUBJECT_OPTIONS.map((sub) => {
                  const active = formData.selectedSubjects.includes(sub);
                  return (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => toggleItem("selectedSubjects", sub)}
                      className={cn(
                        "px-2.5 py-1 rounded-md border text-[11px] font-semibold",
                        active
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700"
                      )}
                    >
                      {sub}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Other Info & Documents */}
      {activeTab === "docs" && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {DOCUMENT_ITEMS.map((doc) => {
              const fileName = formData[doc.key as keyof typeof formData] as string;
              return (
                <div
                  key={doc.key}
                  className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 p-3"
                >
                  <div>
                    <p className="font-bold">{doc.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {fileName || (doc.req ? "Required" : "Optional")}
                    </p>
                  </div>
                  <label className="cursor-pointer rounded-md border border-slate-200 px-3 py-1 font-semibold hover:bg-slate-50">
                    Attach
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) setFormData((prev) => ({ ...prev, [doc.key]: f.name }));
                      }}
                    />
                  </label>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Bottom ERP Action Bar — Exact Student Admission Style */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleReset}
            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
          >
            Reset Form
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => router.push("/staff")}
          >
            View Staff Master
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            leftIcon={<Printer className="h-3.5 w-3.5" />}
          >
            Save &amp; Print
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={isSubmitting}
            onClick={() => void handleSubmit()}
            className="bg-[#059669] hover:bg-[#047857] text-white"
            leftIcon={
              isSubmitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )
            }
          >
            {isSubmitting ? "Registering..." : "Register & Onboard Staff"}
          </Button>
        </div>
      </div>

      {/* Success Modal */}
      <Modal
        isOpen={isSuccessModalOpen}
        onClose={() => {
          setIsSuccessModalOpen(false);
          router.push("/staff");
        }}
        title="Staff Registered Successfully"
      >
        <div className="space-y-3 text-xs">
          <p className="font-semibold text-emerald-700">
            {formData.fullName} ({formData.employeeId}) has been onboarded and saved to the backend!
          </p>
          {emailDeliveryInfo && (
            <p className="text-slate-600">
              Welcome Email:{" "}
              <strong>
                {emailDeliveryInfo.sent
                  ? "Sent with Guide Manual"
                  : emailDeliveryInfo.reason || "Skipped"}
              </strong>
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setIsSuccessModalOpen(false);
                handleReset();
              }}
            >
              Add Another Staff
            </Button>
            <Button size="sm" onClick={() => router.push("/staff")}>
              Go to Staff Directory
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

function prevOrSync(currentLogin: string, prevEmail: string, nextEmail: string): string {
  if (!currentLogin || currentLogin === prevEmail) return nextEmail;
  return currentLogin;
}
