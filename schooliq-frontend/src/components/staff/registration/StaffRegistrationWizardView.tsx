"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  User,
  Briefcase,
  GraduationCap,
  FileText,
  CheckCircle2,
  Check,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  ShieldCheck,
  Camera,
  Upload,
  Trash2,
  Phone,
  Mail,
  MapPin,
  BadgeCheck,
  Building2,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  Layers,
  BookOpen,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { MOCK_DEPARTMENTS, MOCK_DESIGNATIONS } from "@/data/staff/mockData";
import { cn } from "@/lib/utils";

const STEPS = [
  { step: 1, label: "Personal Info", shortLabel: "Personal", icon: User },
  { step: 2, label: "Professional", shortLabel: "Role", icon: Briefcase },
  { step: 3, label: "Qualifications", shortLabel: "Academics", icon: GraduationCap },
  { step: 4, label: "Documents", shortLabel: "Dossier", icon: FileText },
  { step: 5, label: "Review & Issue", shortLabel: "Review", icon: ShieldCheck },
] as const;

const SUBJECT_OPTIONS = [
  "Physics",
  "Chemistry",
  "Biology",
  "Mathematics",
  "Computer Science",
  "Artificial Intelligence",
  "English Core",
  "Hindi",
  "Social Studies",
  "History & Civics",
  "Physical Education",
  "Vedic Mathematics",
  "Art & Craft",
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
  { key: "attendance", label: "Attendance", desc: "Mark daily class & student attendance" },
  { key: "academics", label: "Class & Students", desc: "View class roster & student profiles" },
  { key: "omr_upload", label: "OMR Upload", desc: "Scan & upload OMR answer sheets" },
  { key: "timetable", label: "Timetable & Schedule", desc: "View period schedule & substitutions" },
  { key: "exams", label: "Exams & Gradebook", desc: "Enter marks, grades & report cards" },
  { key: "homework", label: "Homework & LMS", desc: "Assign homework & study materials" },
  { key: "leaves", label: "Leave & Self-Service", desc: "Apply for leave & view logs" },
] as const;

const DOCUMENT_ITEMS = [
  { key: "docResume", title: "Comprehensive Curriculum Vitae (Resume)", req: true },
  { key: "docDegree", title: "Highest Degree Certificate & B.Ed. Marksheet", req: true },
  { key: "docIdentity", title: "Government Identity Proof (Aadhaar / PAN / Passport)", req: true },
  { key: "docAddress", title: "Permanent Address Proof (Voter ID / Utility Bill)", req: true },
  { key: "docExperience", title: "Previous Relieving Letter & Service Certificate", req: false },
  { key: "docContract", title: "Signed SchoolIQ Code of Conduct & Child Protection Deed", req: true },
] as const;

export const StaffRegistrationWizardView: React.FC = () => {
  const router = useRouter();
  const { toast } = useToast();
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [currentStep, setCurrentStep] = useState(1);
  const totalSteps = STEPS.length;
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [customClassInput, setCustomClassInput] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [emailDeliveryInfo, setEmailDeliveryInfo] = useState<{ sent: boolean; error?: string } | null>(null);

  const [formData, setFormData] = useState({
    // Step 1: Personal
    fullName: "",
    gender: "Male",
    dateOfBirth: "1990-05-15",
    bloodGroup: "O+",
    phone: "",
    email: "",
    aadhaarNumber: "",
    panNumber: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
    emergencyContactRelationship: "Spouse",
    residentialAddress: "",
    residentialCity: "Charkhi Dadri",
    residentialState: "Haryana",
    residentialPincode: "127306",
    permanentAddressSame: true,
    permanentAddress: "",

    // Step 2: Professional & Portal Credentials
    employeeId: "EMP-2026-0143",
    code: "143",
    category: "Teaching",
    department: "Department of Science",
    designation: "Post Graduate Teacher (PGT)",
    employmentType: "Full-time",
    joiningDate: "2026-11-04",
    reportingManager: "Dr. Arvind Swaminathan (Principal)",
    workLocation: "Main Campus (Kanhea Wing)",
    biometricId: "BIO-143",
    portalRole: "TEACHER",
    loginUserId: "",
    loginPassword: "",
    sendWelcomeEmail: true,

    // Step 3: Qualifications, Classes, Subjects & Modules
    highestQualification: "M.Sc., B.Ed.",
    institution: "Delhi University",
    specialization: "Physics",
    passingYear: "2015",
    totalExperienceYears: "6",
    previousEmployer: "St. Xavier's Senior Secondary School",
    assignedClasses: ["Class 9 - A", "Class 10 - A"],
    selectedSubjects: ["Physics", "STEM Innovation"],
    assignedModules: ["attendance", "academics", "timetable", "exams"],
    certifications: "CTET Qualified, CBSE Pedagogy Certified",

    // Step 4: Documents mock flags
    docResume: true,
    docDegree: true,
    docIdentity: true,
    docAddress: true,
    docExperience: false,
    docContract: true,
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 180;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const minDim = Math.min(img.width, img.height);
          const sx = (img.width - minDim) / 2;
          const sy = (img.height - minDim) / 2;
          ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
          setPhotoPreview(canvas.toDataURL("image/jpeg", 0.8));
        } else if (typeof reader.result === "string") {
          setPhotoPreview(reader.result);
        }
      };
      if (typeof reader.result === "string") {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setPhotoPreview(null);
    if (photoInputRef.current) {
      photoInputRef.current.value = "";
    }
  };

  const handleToggleSubject = (sub: string) => {
    setFormData((prev) => {
      const exists = prev.selectedSubjects.includes(sub);
      return {
        ...prev,
        selectedSubjects: exists
          ? prev.selectedSubjects.filter((s) => s !== sub)
          : [...prev.selectedSubjects, sub],
      };
    });
  };

  const handleToggleClass = (cls: string) => {
    setFormData((prev) => {
      const exists = prev.assignedClasses.includes(cls);
      return {
        ...prev,
        assignedClasses: exists
          ? prev.assignedClasses.filter((c) => c !== cls)
          : [...prev.assignedClasses, cls],
      };
    });
  };

  const handleAddCustomClass = () => {
    const clean = customClassInput.trim();
    if (!clean) return;
    if (!formData.assignedClasses.includes(clean)) {
      setFormData((prev) => ({
        ...prev,
        assignedClasses: [...prev.assignedClasses, clean],
      }));
    }
    setCustomClassInput("");
  };

  const handleToggleModule = (modKey: string) => {
    setFormData((prev) => {
      const exists = prev.assignedModules.includes(modKey);
      return {
        ...prev,
        assignedModules: exists
          ? prev.assignedModules.filter((m) => m !== modKey)
          : [...prev.assignedModules, modKey],
      };
    });
  };

  const handleGeneratePassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#$!";
    let pwd = "";
    for (let i = 0; i < 10; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setFormData((prev) => ({ ...prev, loginPassword: pwd }));
    setShowPassword(true);
  };

  const handleNext = () => {
    if (currentStep < totalSteps) {
      setCurrentStep((prev) => prev + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleSubmit = async () => {
    setSubmitError(null);
    const effectiveEmail = (formData.loginUserId || formData.email).trim();
    if (!formData.fullName.trim()) {
      setSubmitError("Please enter Full Legal Name in Step 1.");
      setCurrentStep(1);
      return;
    }
    if (!effectiveEmail) {
      setSubmitError("Please provide Official / Login Email (User ID) in Step 1 or Step 2.");
      setCurrentStep(2);
      return;
    }
    if (formData.loginPassword.trim().length < 8) {
      setSubmitError("Login Password must be at least 8 characters long (Step 2).");
      setCurrentStep(2);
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
          ? "Staff created & welcome guide email sent!"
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

  const attachedDocsCount = DOCUMENT_ITEMS.filter(
    (d) => Boolean(formData[d.key as keyof typeof formData])
  ).length;

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-12">
      {/* Page Header */}
      <PageHeader
        title="Staff & Faculty Onboarding"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Staff & HR", href: "/staff" },
          { label: "Staff Directory", href: "/staff/directory" },
          { label: "Onboard New Staff" },
        ]}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push("/staff/directory")}
            leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
          >
            Back to Directory
          </Button>
        }
      />

      {/* Horizontal 5-Step Progress Stepper */}
      <Card className="border-slate-200/80 dark:border-slate-800">
        <CardContent className="px-4 py-4 sm:px-6 sm:py-5">
          <div className="grid grid-cols-5 gap-1 sm:gap-2">
            {STEPS.map((item, idx) => {
              const Icon = item.icon;
              const isCompleted = currentStep > item.step;
              const isCurrent = currentStep === item.step;
              const isLast = idx === STEPS.length - 1;

              return (
                <div key={item.step} className="relative flex flex-col items-center">
                  {/* Connector line to next step */}
                  {!isLast && (
                    <div
                      aria-hidden="true"
                      className="absolute top-5 left-1/2 w-full h-0.5 bg-slate-200 dark:bg-slate-700/80 z-0"
                    >
                      <div
                        className={cn(
                          "h-full transition-all duration-300",
                          isCompleted ? "w-full bg-emerald-500" : "w-0 bg-emerald-500"
                        )}
                      />
                    </div>
                  )}

                  {/* Step Circle */}
                  <button
                    type="button"
                    onClick={() => setCurrentStep(item.step)}
                    aria-current={isCurrent ? "step" : undefined}
                    className={cn(
                      "relative z-10 w-10 h-10 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-blue-500",
                      isCompleted
                        ? "bg-emerald-600 text-white shadow-xs hover:bg-emerald-700"
                        : isCurrent
                        ? "bg-[#2563EB] text-white ring-4 ring-blue-500/15 shadow-sm"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700 hover:border-slate-300 hover:text-slate-600"
                    )}
                  >
                    {isCompleted ? (
                      <Check className="h-4.5 w-4.5 stroke-[2.5]" />
                    ) : (
                      <Icon className="h-4 w-4" />
                    )}
                  </button>

                  {/* Step Label */}
                  <span
                    className={cn(
                      "mt-2 text-[11px] sm:text-xs font-semibold text-center leading-tight",
                      isCurrent
                        ? "text-[#081B4B] dark:text-white font-bold"
                        : isCompleted
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-slate-400 dark:text-slate-500"
                    )}
                  >
                    <span className="hidden sm:inline">{item.label}</span>
                    <span className="sm:hidden">{item.shortLabel}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Main Wizard Form Card */}
      <Card className="border-slate-200/80 dark:border-slate-800">
        <CardContent className="p-5 sm:p-7">
          {/* STEP 1: PERSONAL INFORMATION */}
          {currentStep === 1 && (
            <div className="space-y-7 animate-in fade-in duration-200">
              <StepSectionHeader
                step={1}
                total={totalSteps}
                title="Personal & Demographic Information"
                subtitle="Provide legal name, contact credentials, emergency contact, and verified identity numbers."
              />

              {/* Photo Upload Banner */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/70">
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="w-18 h-18 rounded-full bg-white dark:bg-slate-900 border-2 border-dashed border-slate-300 dark:border-slate-600 flex flex-col items-center justify-center text-slate-400 hover:border-[#2563EB] hover:text-[#2563EB] transition-colors overflow-hidden shrink-0 cursor-pointer"
                  >
                    {photoPreview ? (
                      <img
                        src={photoPreview}
                        alt="Employee preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <>
                        <Camera className="h-5 w-5" />
                        <span className="text-[10px] mt-0.5 font-semibold">Photo</span>
                      </>
                    )}
                  </button>
                  <div>
                    <div className="text-xs sm:text-sm font-bold text-[#081B4B] dark:text-slate-100">
                      Employee Passport Photograph
                    </div>
                    <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      JPEG, PNG or WebP up to 5MB. Clear face view for ID card &amp; biometric profile.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoChange}
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => photoInputRef.current?.click()}
                    leftIcon={<Upload className="h-3.5 w-3.5" />}
                  >
                    {photoPreview ? "Change Photo" : "Upload Photo"}
                  </Button>
                  {photoPreview && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleRemovePhoto}
                      className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                      leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                    >
                      Remove
                    </Button>
                  )}
                </div>
              </div>

              {/* Subsection: Basic Identity */}
              <div className="space-y-3.5">
                <SubSectionLabel title="Basic Identity" />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <Input
                    label="Full Legal Name *"
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    placeholder="e.g. Dr. Raghavendra Rao"
                    containerClassName="sm:col-span-2 lg:col-span-1"
                  />
                  <Select
                    label="Gender"
                    value={formData.gender}
                    onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                    options={[
                      { value: "Male", label: "Male" },
                      { value: "Female", label: "Female" },
                      { value: "Other", label: "Other" },
                    ]}
                  />
                  <Input
                    label="Date of Birth"
                    type="date"
                    value={formData.dateOfBirth}
                    onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                  />
                  <Select
                    label="Blood Group"
                    value={formData.bloodGroup}
                    onChange={(e) => setFormData({ ...formData, bloodGroup: e.target.value })}
                    options={[
                      { value: "A+", label: "A+" },
                      { value: "A-", label: "A-" },
                      { value: "B+", label: "B+" },
                      { value: "B-", label: "B-" },
                      { value: "O+", label: "O+" },
                      { value: "O-", label: "O-" },
                      { value: "AB+", label: "AB+" },
                      { value: "AB-", label: "AB-" },
                    ]}
                  />
                </div>
              </div>

              {/* Subsection: Contact & Emergency */}
              <div className="space-y-3.5">
                <SubSectionLabel title="Contact & Emergency" />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <Input
                    label="Mobile Phone Number *"
                    type="tel"
                    leftIcon={<Phone className="h-3.5 w-3.5" />}
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+91 98XXX XXXXX"
                  />
                  <Input
                    label="Official / Personal Email *"
                    type="email"
                    leftIcon={<Mail className="h-3.5 w-3.5" />}
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="raghavendra@schooliq.anvayrobo.edu"
                  />
                  <Input
                    label="Emergency Contact Person"
                    value={formData.emergencyContactName}
                    onChange={(e) =>
                      setFormData({ ...formData, emergencyContactName: e.target.value })
                    }
                    placeholder="Spouse or Parent Name"
                  />
                  <Input
                    label="Emergency Phone"
                    type="tel"
                    leftIcon={<Phone className="h-3.5 w-3.5" />}
                    value={formData.emergencyContactPhone}
                    onChange={(e) =>
                      setFormData({ ...formData, emergencyContactPhone: e.target.value })
                    }
                    placeholder="+91 98XXX XXXXX"
                  />
                  <Select
                    label="Relationship"
                    value={formData.emergencyContactRelationship}
                    onChange={(e) =>
                      setFormData({ ...formData, emergencyContactRelationship: e.target.value })
                    }
                    options={[
                      { value: "Spouse", label: "Spouse" },
                      { value: "Parent", label: "Parent" },
                      { value: "Sibling", label: "Sibling" },
                      { value: "Guardian", label: "Guardian" },
                    ]}
                  />
                </div>
              </div>

              {/* Subsection: KYC & Residential Address */}
              <div className="space-y-3.5">
                <SubSectionLabel title="Government KYC & Residential Address" />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <Input
                    label="Aadhaar UIDAI Number"
                    value={formData.aadhaarNumber}
                    onChange={(e) => setFormData({ ...formData, aadhaarNumber: e.target.value })}
                    placeholder="XXXX XXXX XXXX"
                  />
                  <Input
                    label="PAN Card Number"
                    value={formData.panNumber}
                    onChange={(e) =>
                      setFormData({ ...formData, panNumber: e.target.value.toUpperCase() })
                    }
                    placeholder="ABCDE1234F"
                    className="uppercase"
                  />
                  <Input
                    label="City"
                    value={formData.residentialCity}
                    onChange={(e) => setFormData({ ...formData, residentialCity: e.target.value })}
                    placeholder="City"
                  />
                  <Input
                    label="State"
                    value={formData.residentialState}
                    onChange={(e) =>
                      setFormData({ ...formData, residentialState: e.target.value })
                    }
                    placeholder="State"
                  />
                  <Input
                    label="Pincode"
                    value={formData.residentialPincode}
                    onChange={(e) =>
                      setFormData({ ...formData, residentialPincode: e.target.value })
                    }
                    placeholder="127306"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Residential Address
                  </label>
                  <textarea
                    rows={2}
                    value={formData.residentialAddress}
                    onChange={(e) =>
                      setFormData({ ...formData, residentialAddress: e.target.value })
                    }
                    placeholder="House / Flat No, Street, Landmark..."
                    className="w-full rounded-xl border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 hover:border-slate-300 dark:hover:border-slate-600 focus:outline-hidden focus:border-[#2563EB] focus:ring-2 focus:ring-blue-500/20 focus:ring-offset-1 transition-all"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: PROFESSIONAL INFORMATION */}
          {currentStep === 2 && (
            <div className="space-y-7 animate-in fade-in duration-200">
              <StepSectionHeader
                step={2}
                total={totalSteps}
                title="Professional & Cadre Allocation"
                subtitle="Designation, department association, biometric registration, and reporting lines."
              />

              <div className="space-y-3.5">
                <SubSectionLabel title="System & Role Assignment" />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <Input
                    label="System Employee ID"
                    readOnly
                    disabled
                    value={formData.employeeId}
                    className="font-mono font-bold"
                  />
                  <Select
                    label="Staff Category"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    options={[
                      { value: "Teaching", label: "Teaching Faculty" },
                      { value: "Non-Teaching", label: "Non-Teaching Staff" },
                      { value: "Administrative", label: "Administrative Officer" },
                      { value: "Support", label: "Support & Logistics" },
                    ]}
                  />
                  <Select
                    label="Department"
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    options={MOCK_DEPARTMENTS.map((dept) => ({
                      value: dept.name,
                      label: dept.name,
                    }))}
                  />
                  <Select
                    label="Designation"
                    value={formData.designation}
                    onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                    options={MOCK_DESIGNATIONS.map((desig) => ({
                      value: desig.title,
                      label: desig.title,
                    }))}
                  />
                  <Select
                    label="Employment Type"
                    value={formData.employmentType}
                    onChange={(e) => setFormData({ ...formData, employmentType: e.target.value })}
                    options={[
                      { value: "Full-time", label: "Full-time Regular" },
                      { value: "Probation", label: "On Probation (6 Months)" },
                      { value: "Contract", label: "Fixed Term Contract (1 Year)" },
                      { value: "Part-time", label: "Part-time" },
                      { value: "Guest Lecturer", label: "Guest Lecturer" },
                    ]}
                  />
                  <Input
                    label="Official Joining Date"
                    type="date"
                    value={formData.joiningDate}
                    onChange={(e) => setFormData({ ...formData, joiningDate: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-3.5">
                <SubSectionLabel title="Reporting & Campus Biometrics" />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <Input
                    label="Reporting Manager"
                    value={formData.reportingManager}
                    onChange={(e) =>
                      setFormData({ ...formData, reportingManager: e.target.value })
                    }
                  />
                  <Input
                    label="Campus Location"
                    leftIcon={<MapPin className="h-3.5 w-3.5" />}
                    value={formData.workLocation}
                    onChange={(e) => setFormData({ ...formData, workLocation: e.target.value })}
                  />
                  <Input
                    label="Biometric Terminal Device ID"
                    value={formData.biometricId}
                    onChange={(e) => setFormData({ ...formData, biometricId: e.target.value })}
                    className="font-mono"
                  />
                </div>
              </div>

              <div className="space-y-3.5">
                <SubSectionLabel title="Portal Login Credentials (User ID & Password)" />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <Select
                    label="Portal Access Role"
                    value={formData.portalRole}
                    onChange={(e) => setFormData({ ...formData, portalRole: e.target.value })}
                    options={[
                      { value: "TEACHER", label: "Teacher / Faculty" },
                      { value: "HR_MANAGER", label: "HR Manager" },
                      { value: "ACCOUNTANT", label: "Accountant" },
                      { value: "LIBRARIAN", label: "Librarian" },
                      { value: "ADMIN", label: "School Admin" },
                      { value: "STAFF", label: "General Staff" },
                    ]}
                  />
                  <Input
                    label="Login User ID (Email) *"
                    type="email"
                    leftIcon={<Mail className="h-3.5 w-3.5" />}
                    value={formData.loginUserId || formData.email}
                    onChange={(e) => setFormData({ ...formData, loginUserId: e.target.value })}
                    placeholder="teacher@schooliq.edu"
                  />
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Login Password *
                      </label>
                      <button
                        type="button"
                        onClick={handleGeneratePassword}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        <RefreshCw className="h-3 w-3" /> Auto-Generate
                      </button>
                    </div>
                    <div className="relative flex items-center">
                      <div className="pointer-events-none absolute left-3 flex items-center text-slate-400">
                        <KeyRound className="h-3.5 w-3.5" />
                      </div>
                      <input
                        type={showPassword ? "text" : "password"}
                        value={formData.loginPassword}
                        onChange={(e) => setFormData({ ...formData, loginPassword: e.target.value })}
                        placeholder="Min 8 characters"
                        className="w-full rounded-xl border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-9 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-hidden focus:border-[#2563EB] focus:ring-2 focus:ring-blue-500/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>

                <label className="flex items-center gap-2.5 p-3 rounded-xl border border-blue-200/70 dark:border-blue-500/20 bg-blue-50/50 dark:bg-blue-500/5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.sendWelcomeEmail}
                    onChange={(e) => setFormData({ ...formData, sendWelcomeEmail: e.target.checked })}
                    className="rounded border-slate-300 text-[#2563EB] focus:ring-blue-500"
                  />
                  <span className="text-xs text-slate-700 dark:text-slate-300">
                    <strong className="text-[#081B4B] dark:text-white">Send Welcome Email</strong> with User ID, Password, Assigned Modules, Classes/Subjects &amp; Portal Guide Manual
                  </span>
                </label>
              </div>
            </div>
          )}

          {/* STEP 3: QUALIFICATIONS & TEACHING SUBJECTS */}
          {currentStep === 3 && (
            <div className="space-y-7 animate-in fade-in duration-200">
              <StepSectionHeader
                step={3}
                total={totalSteps}
                title="Academic Qualifications & Specializations"
                subtitle="Degree details, past tenures, and subject tags for timetable allocation."
              />

              <div className="space-y-3.5">
                <SubSectionLabel title="Academic Credentials & Experience" />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <Input
                    label="Highest Degree / Qualification"
                    value={formData.highestQualification}
                    onChange={(e) =>
                      setFormData({ ...formData, highestQualification: e.target.value })
                    }
                    placeholder="e.g. M.Sc., Ph.D., B.Ed."
                  />
                  <Input
                    label="Awarding University / Institution"
                    leftIcon={<Building2 className="h-3.5 w-3.5" />}
                    value={formData.institution}
                    onChange={(e) => setFormData({ ...formData, institution: e.target.value })}
                    placeholder="e.g. University of Delhi"
                  />
                  <Input
                    label="Specialization / Major Subject"
                    value={formData.specialization}
                    onChange={(e) => setFormData({ ...formData, specialization: e.target.value })}
                    placeholder="e.g. Nuclear Physics"
                  />
                  <Input
                    label="Total Past Experience (Years)"
                    type="number"
                    value={formData.totalExperienceYears}
                    onChange={(e) =>
                      setFormData({ ...formData, totalExperienceYears: e.target.value })
                    }
                  />
                  <Input
                    label="Previous School / Organization"
                    value={formData.previousEmployer}
                    onChange={(e) =>
                      setFormData({ ...formData, previousEmployer: e.target.value })
                    }
                    containerClassName="sm:col-span-2"
                  />
                </div>
              </div>

              {/* Assigned Classes & Sections */}
              <div className="space-y-2.5">
                <SubSectionLabel title="Assigned Classes & Sections" />
                <div className="flex flex-wrap gap-2">
                  {Array.from(new Set([...CLASS_OPTIONS, ...formData.assignedClasses])).map((cls) => {
                    const isSelected = formData.assignedClasses.includes(cls);
                    return (
                      <button
                        key={cls}
                        type="button"
                        onClick={() => handleToggleClass(cls)}
                        className={cn(
                          "px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border",
                          isSelected
                            ? "bg-[#081B4B] text-white border-[#081B4B] shadow-xs dark:bg-blue-600 dark:border-blue-600"
                            : "bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                        )}
                      >
                        {isSelected ? `✓ ${cls}` : `+ ${cls}`}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2 max-w-sm pt-1">
                  <Input
                    value={customClassInput}
                    onChange={(e) => setCustomClassInput(e.target.value)}
                    placeholder="Add custom class (e.g. Class 10 - C)"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddCustomClass();
                      }
                    }}
                  />
                  <Button type="button" variant="outline" size="sm" onClick={handleAddCustomClass}>
                    Add
                  </Button>
                </div>
              </div>

              {/* Subject Badges Multi-Select */}
              <div className="space-y-2.5">
                <SubSectionLabel title="Allocatable Teaching Subjects (Click to toggle)" />
                <div className="flex flex-wrap gap-2">
                  {SUBJECT_OPTIONS.map((sub) => {
                    const isSelected = formData.selectedSubjects.includes(sub);
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => handleToggleSubject(sub)}
                        className={cn(
                          "px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border",
                          isSelected
                            ? "bg-[#2563EB] text-white border-[#2563EB] shadow-xs"
                            : "bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                        )}
                      >
                        {isSelected ? `✓ ${sub}` : `+ ${sub}`}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Portal Module Access */}
              <div className="space-y-2.5">
                <SubSectionLabel title="Portal Module Access (Select modules for this teacher/staff)" />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {PORTAL_MODULES.map((mod) => {
                    const isEnabled = formData.assignedModules.includes(mod.key);
                    return (
                      <button
                        key={mod.key}
                        type="button"
                        onClick={() => handleToggleModule(mod.key)}
                        className={cn(
                          "p-3 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-2.5",
                          isEnabled
                            ? "bg-blue-50/70 dark:bg-blue-500/10 border-[#2563EB]/50 dark:border-blue-500/40"
                            : "bg-white dark:bg-slate-900/50 border-slate-200 dark:border-slate-700/80 hover:border-slate-300"
                        )}
                      >
                        <div
                          className={cn(
                            "w-4 h-4 rounded flex items-center justify-center mt-0.5 shrink-0 border",
                            isEnabled
                              ? "bg-[#2563EB] border-[#2563EB] text-white"
                              : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
                          )}
                        >
                          {isEnabled && <Check className="h-3 w-3 stroke-[3]" />}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-[#081B4B] dark:text-slate-100">
                            {mod.label}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {mod.desc}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <Input
                label="Certifications & Accreditations"
                value={formData.certifications}
                onChange={(e) => setFormData({ ...formData, certifications: e.target.value })}
                placeholder="CTET Paper II, CBSE Pedagogical Leadership..."
              />
            </div>
          )}

          {/* STEP 4: DOCUMENTS DOSSIER */}
          {currentStep === 4 && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <StepSectionHeader
                step={4}
                total={totalSteps}
                title="Mandatory Document Dossier"
                subtitle="Attach KYC proofs, academic transcripts, and background clearance documents."
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {DOCUMENT_ITEMS.map((doc) => {
                  const isAttached = formData[doc.key as keyof typeof formData] as boolean;

                  return (
                    <div
                      key={doc.key}
                      className={cn(
                        "p-4 rounded-2xl border flex items-center justify-between gap-3 transition-all",
                        isAttached
                          ? "bg-emerald-50/40 dark:bg-emerald-500/5 border-emerald-200/80 dark:border-emerald-500/20"
                          : "bg-white dark:bg-slate-900/50 border-slate-200 dark:border-slate-700/80 hover:border-blue-300"
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={cn(
                            "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                            isAttached
                              ? "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-400"
                          )}
                        >
                          <FileText className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                            {doc.title} {doc.req && <span className="text-rose-500">*</span>}
                          </div>
                          <div
                            className={cn(
                              "text-[11px] mt-0.5 font-medium",
                              isAttached
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-slate-400 dark:text-slate-500"
                            )}
                          >
                            {isAttached ? "Uploaded & Verified (PDF)" : "Pending upload"}
                          </div>
                        </div>
                      </div>

                      <Button
                        type="button"
                        variant={isAttached ? "outline" : "primary"}
                        size="xs"
                        onClick={() =>
                          setFormData({
                            ...formData,
                            [doc.key]: !isAttached,
                          })
                        }
                        className={cn(
                          "shrink-0",
                          isAttached &&
                            "border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50"
                        )}
                      >
                        {isAttached ? "Attached ✓" : "Upload File"}
                      </Button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 5: REVIEW & ISSUE ID */}
          {currentStep === 5 && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <StepSectionHeader
                step={5}
                total={totalSteps}
                title="Review & Issue Permanent Employee Identity"
                subtitle="Verify all entries before committing to the single-identity database."
              />

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Executive ID Badge Preview */}
                <div className="rounded-2xl border border-blue-200/80 dark:border-blue-500/20 bg-linear-to-b from-blue-50/70 via-white to-white dark:from-blue-950/30 dark:via-slate-900 dark:to-slate-900 p-5 flex flex-col items-center text-center shadow-xs">
                  <div className="w-full flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-3">
                    <span>ANVAYROBO ID</span>
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                      <BadgeCheck className="h-3.5 w-3.5" /> Ready
                    </span>
                  </div>

                  <div className="w-20 h-20 rounded-full bg-slate-100 dark:bg-slate-800 border-2 border-[#2563EB] flex items-center justify-center font-bold text-[#081B4B] dark:text-white text-xl overflow-hidden shadow-xs">
                    {photoPreview ? (
                      <img
                        src={photoPreview}
                        alt="Staff avatar"
                        className="w-full h-full object-cover"
                      />
                    ) : formData.fullName ? (
                      formData.fullName.charAt(0).toUpperCase()
                    ) : (
                      "E"
                    )}
                  </div>

                  <h4 className="font-bold text-[#081B4B] dark:text-white text-sm mt-3">
                    {formData.fullName || "New Employee"}
                  </h4>
                  <div className="text-xs text-[#2563EB] dark:text-blue-400 font-semibold mt-0.5">
                    {formData.designation}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {formData.department}
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-200/80 dark:border-slate-800 w-full space-y-2 text-xs text-left">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Employee ID</span>
                      <span className="font-mono font-bold text-[#081B4B] dark:text-slate-100">
                        {formData.employeeId}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Biometric ID</span>
                      <span className="font-mono text-slate-600 dark:text-slate-300">
                        {formData.biometricId}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Documents</span>
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {attachedDocsCount} / {DOCUMENT_ITEMS.length} Attached
                      </span>
                    </div>
                  </div>
                </div>

                {/* Details Breakdown */}
                <div className="lg:col-span-2 space-y-4 text-xs">
                  <ReviewSectionCard title="Personal Information" onEdit={() => setCurrentStep(1)}>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-slate-600 dark:text-slate-300">
                      <div>
                        Name:{" "}
                        <strong className="text-slate-900 dark:text-white">
                          {formData.fullName || "—"}
                        </strong>
                      </div>
                      <div>
                        Phone:{" "}
                        <strong className="text-slate-900 dark:text-white">
                          {formData.phone || "—"}
                        </strong>
                      </div>
                      <div>
                        Email:{" "}
                        <strong className="text-slate-900 dark:text-white">
                          {formData.email || "—"}
                        </strong>
                      </div>
                      <div>
                        DOB:{" "}
                        <strong className="text-slate-900 dark:text-white">
                          {formData.dateOfBirth}
                        </strong>
                      </div>
                    </div>
                  </ReviewSectionCard>

                  <ReviewSectionCard title="Professional Allocation" onEdit={() => setCurrentStep(2)}>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-slate-600 dark:text-slate-300">
                      <div>
                        Department:{" "}
                        <strong className="text-slate-900 dark:text-white">
                          {formData.department}
                        </strong>
                      </div>
                      <div>
                        Type:{" "}
                        <strong className="text-slate-900 dark:text-white">
                          {formData.employmentType}
                        </strong>
                      </div>
                      <div>
                        Joining:{" "}
                        <strong className="text-slate-900 dark:text-white">
                          {formData.joiningDate}
                        </strong>
                      </div>
                      <div>
                        Manager:{" "}
                        <strong className="text-slate-900 dark:text-white">
                          {formData.reportingManager}
                        </strong>
                      </div>
                    </div>
                  </ReviewSectionCard>

                  <ReviewSectionCard
                    title="Portal Credentials & Module Access"
                    onEdit={() => setCurrentStep(2)}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-slate-600 dark:text-slate-300 mb-2">
                      <div>
                        User ID:{" "}
                        <strong className="font-mono text-slate-900 dark:text-white">
                          {formData.loginUserId || formData.email || "—"}
                        </strong>
                      </div>
                      <div>
                        Password:{" "}
                        <strong className="font-mono text-slate-900 dark:text-white">
                          {formData.loginPassword ? "••••••••" : "Not set"}
                        </strong>
                      </div>
                      <div>
                        Role:{" "}
                        <strong className="text-slate-900 dark:text-white">
                          {formData.portalRole}
                        </strong>
                      </div>
                      <div>
                        Welcome Email:{" "}
                        <strong className={formData.sendWelcomeEmail ? "text-emerald-600" : "text-slate-500"}>
                          {formData.sendWelcomeEmail ? "Enabled (with Guide Manual)" : "Disabled"}
                        </strong>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {formData.assignedModules.map((modKey) => {
                        const mod = PORTAL_MODULES.find((m) => m.key === modKey);
                        return (
                          <span
                            key={modKey}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold text-[11px]"
                          >
                            <Layers className="h-3 w-3" /> {mod?.label || modKey}
                          </span>
                        );
                      })}
                    </div>
                  </ReviewSectionCard>

                  <ReviewSectionCard
                    title="Allocated Classes, Subjects & Qualifications"
                    onEdit={() => setCurrentStep(3)}
                  >
                    <p className="text-slate-600 dark:text-slate-300 mb-2">
                      {formData.highestQualification} · {formData.institution} (
                      {formData.totalExperienceYears} yrs exp)
                    </p>
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {formData.assignedClasses.map((cls) => (
                        <span
                          key={cls}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-[11px]"
                        >
                          <BookOpen className="h-3 w-3" /> {cls}
                        </span>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {formData.selectedSubjects.map((s) => (
                        <span
                          key={s}
                          className="px-2.5 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 font-semibold text-[11px]"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </ReviewSectionCard>
                </div>
              </div>

              {submitError && (
                <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-700 dark:text-rose-300 text-xs font-medium">
                  {submitError}
                </div>
              )}

              {/* Confirmation terms */}
              <div className="p-3.5 rounded-xl bg-teal-50/80 dark:bg-teal-500/10 border border-teal-200/80 dark:border-teal-500/20 text-teal-800 dark:text-teal-300 text-xs flex items-center gap-2.5">
                <Sparkles className="h-4 w-4 text-[#00BFA6] shrink-0" />
                <span>
                  By confirming, this staff record is registered under ANVAYROBO single-identity and
                  is instantly available for Academics, Timetable, and Biometric Attendance.
                </span>
              </div>
            </div>
          )}

          {/* Wizard Action Footer */}
          <div className="mt-8 pt-5 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={handleBack}
              disabled={currentStep === 1}
              leftIcon={<ArrowLeft className="h-4 w-4" />}
            >
              Previous Step
            </Button>

            {currentStep < totalSteps ? (
              <Button
                variant="primary"
                size="sm"
                onClick={handleNext}
                rightIcon={<ArrowRight className="h-4 w-4" />}
              >
                Proceed to Step {currentStep + 1}
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                onClick={handleSubmit}
                isLoading={isSubmitting}
                leftIcon={<ShieldCheck className="h-4 w-4" />}
              >
                {isSubmitting ? "Issuing Employee Identity..." : "Confirm & Create Staff Profile"}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Success Modal */}
      {isSuccessModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 text-center space-y-4 shadow-xl animate-in zoom-in-95 duration-200">
            <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="h-10 w-10" />
            </div>
            <h3 className="text-lg font-bold text-[#081B4B] dark:text-white">
              Staff Onboarded Successfully!
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Employee record for{" "}
              <strong className="text-slate-800 dark:text-slate-200">
                {formData.fullName || "Faculty Member"}
              </strong>{" "}
              has been registered with ID{" "}
              <span className="font-mono font-bold text-[#2563EB] dark:text-blue-400">
                {formData.employeeId}
              </span>{" "}
              and User ID{" "}
              <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                {formData.loginUserId || formData.email}
              </span>
              .
            </p>
            {emailDeliveryInfo && (
              <div
                className={cn(
                  "p-3 rounded-xl text-xs font-medium border",
                  emailDeliveryInfo.sent
                    ? "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                    : "bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20 text-amber-700 dark:text-amber-300"
                )}
              >
                {emailDeliveryInfo.sent
                  ? "Welcome email with username, password, assigned modules, classes & guide manual has been sent!"
                  : `Account created, but welcome email could not be sent: ${emailDeliveryInfo.error || "Email service not configured."}`}
              </div>
            )}
            <div className="pt-2 flex items-center justify-center gap-3">
              <Button variant="outline" size="sm" onClick={() => router.push("/staff/directory")}>
                Return to Directory
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => router.push(`/staff/${formData.employeeId}`)}
              >
                View Staff Profile
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* Helper subcomponents local to this wizard */

const StepSectionHeader: React.FC<{
  step: number;
  total: number;
  title: string;
  subtitle: string;
}> = ({ step, total, title, subtitle }) => (
  <div className="border-b border-slate-200/80 dark:border-slate-800 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
    <div>
      <h2 className="text-base sm:text-lg font-bold text-[#081B4B] dark:text-white tracking-tight">
        {title}
      </h2>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
    </div>
    <span className="self-start sm:self-center shrink-0 inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300">
      Step {step} of {total}
    </span>
  </div>
);

const SubSectionLabel: React.FC<{ title: string }> = ({ title }) => (
  <div className="flex items-center gap-2">
    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
      {title}
    </span>
    <div className="flex-1 h-px bg-slate-100 dark:bg-slate-800" />
  </div>
);

const ReviewSectionCard: React.FC<{
  title: string;
  onEdit: () => void;
  children: React.ReactNode;
}> = ({ title, onEdit, children }) => (
  <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 space-y-2">
    <div className="flex items-center justify-between">
      <span className="font-bold text-[#081B4B] dark:text-white">{title}</span>
      <button
        type="button"
        onClick={onEdit}
        className="text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
      >
        Edit
      </button>
    </div>
    {children}
  </div>
);
