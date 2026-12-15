"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  User,
  Users,
  GraduationCap,
  UploadCloud,
  FileCheck2,
  Sparkles,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { FileUpload } from "@/components/ui/FileUpload";
import { useToast } from "@/components/ui/Toast";
import { ApplicationDocument, DocumentType } from "@/types/admissions";
import {
  apiCreateApplication,
  apiFetchEnquiryById,
  apiUploadAdmissionFile,
} from "@/services/admissionsApiService";

export const NewApplicationWizardView: React.FC = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();

  const prefillEnquiryId = searchParams.get("enquiryId") || "";

  const [currentStep, setCurrentStep] = useState(1);
  const [loadingPrefill, setLoadingPrefill] = useState(Boolean(prefillEnquiryId));
  const [submitting, setSubmitting] = useState(false);
  const [classOptions, setClassOptions] = useState<string[]>([
    "Nursery",
    "LKG",
    "UKG",
    "Class 1",
    "Class 2",
    "Class 3",
    "Class 4",
    "Class 5",
    "Class 6",
    "Class 7",
    "Class 8",
    "Class 9",
    "Class 10",
    "Class 11",
    "Class 12",
  ]);

  // Uploaded R2 Media State (Zero re-upload downstream!)
  const [studentPhotoUrl, setStudentPhotoUrl] = useState<string>("");
  const [studentPhotoPreview, setStudentPhotoPreview] = useState<string>("");
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [uploadedDocs, setUploadedDocs] = useState<Record<string, ApplicationDocument>>({});

  const [formData, setFormData] = useState({
    studentName: "",
    dateOfBirth: "",
    gender: "Male" as "Male" | "Female" | "Other",
    bloodGroup: "",
    category: "General" as "General" | "OBC" | "SC" | "ST" | "EWS",
    appliedClass: "Class 1",
    academicYear: "2026-2027",

    fatherName: "",
    fatherOccupation: "",
    motherName: "",
    motherOccupation: "",
    guardianMobile: "",
    email: "",
    residentialAddress: "",
    city: "",
    pincode: "",

    previousSchool: "",
    previousClass: "",
    lastPercentage: "",
  });

  useEffect(() => {
    let active = true;
    fetch("/api/academics/classes", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (active && json?.success && Array.isArray(json.classes) && json.classes.length > 0) {
          const names = Array.from(
            new Set(json.classes.map((c: { name: string }) => c.name).filter(Boolean))
          ) as string[];
          if (names.length > 0) {
            setClassOptions(names);
            setFormData((prev) => ({
              ...prev,
              appliedClass: names.includes(prev.appliedClass) ? prev.appliedClass : names[0],
            }));
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const [stepErrors, setStepErrors] = useState<Record<string, string>>({});

  // Auto-prefill zero re-entry from Enquiry record when converting lead -> application
  useEffect(() => {
    if (!prefillEnquiryId) return;
    let active = true;
    void apiFetchEnquiryById(prefillEnquiryId).then((res) => {
      if (!active) return;
      setLoadingPrefill(false);
      if (res.success && res.data?.enquiry) {
        const enq = res.data.enquiry;
        setFormData((prev) => ({
          ...prev,
          studentName: enq.studentName || prev.studentName,
          dateOfBirth: enq.dateOfBirth || prev.dateOfBirth,
          gender: enq.gender || prev.gender,
          appliedClass: enq.interestedClass || prev.appliedClass,
          fatherName:
            enq.relationship === "Mother" ? prev.fatherName : enq.parentName || prev.fatherName,
          motherName:
            enq.relationship === "Mother" ? enq.parentName : prev.motherName,
          guardianMobile: enq.mobileNumber || prev.guardianMobile,
          email: enq.email || prev.email,
          residentialAddress: enq.address || prev.residentialAddress,
          city: enq.city || prev.city,
          previousSchool: enq.previousSchool || prev.previousSchool,
        }));
      }
    });
    return () => {
      active = false;
    };
  }, [prefillEnquiryId]);

  const handleUploadSlot = async (
    slotType: DocumentType,
    label: string,
    files: File[]
  ) => {
    const file = files[0];
    if (!file) return;

    setUploadingSlot(slotType);
    const folder = slotType === "student_photo" ? "admissions/photos" : "admissions/documents";
    const res = await apiUploadAdmissionFile(file, folder);
    setUploadingSlot(null);

    if (!res.success || !res.url) {
      toast.error("Upload Failed", res.error || "Failed to upload file to Cloudflare R2.");
      return;
    }

    if (slotType === "student_photo") {
      setStudentPhotoUrl(res.url);
      setStudentPhotoPreview(res.previewUrl || res.url);
    }

    setUploadedDocs((prev) => ({
      ...prev,
      [slotType]: {
        id: `${slotType}-${Date.now()}`,
        type: slotType,
        label,
        fileName: res.fileName || file.name,
        uploadDate: new Date().toISOString().split("T")[0],
        status: "pending",
        previewUrl: res.url,
      },
    }));

    toast.success("Uploaded to Cloudflare R2", `${label} stored cleanly for this student.`);
  };

  const validateStep = (step: number) => {
    const errors: Record<string, string> = {};
    if (step === 1) {
      if (!formData.studentName.trim()) errors.studentName = "Student name is required";
      if (!formData.dateOfBirth) errors.dateOfBirth = "Date of birth is required";
    } else if (step === 2) {
      if (!formData.fatherName.trim() && !formData.motherName.trim()) {
        errors.fatherName = "At least one parent name is required";
      }
      if (!formData.guardianMobile.trim()) {
        errors.guardianMobile = "Primary contact number is required";
      }
      if (!formData.residentialAddress.trim()) {
        errors.residentialAddress = "Residential address is required";
      }
    }
    setStepErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleNext = () => {
    if (!validateStep(currentStep)) {
      toast.error("Required Fields Missing", "Please complete all mandatory fields.");
      return;
    }
    setCurrentStep((prev) => Math.min(prev + 1, 5));
  };

  const handlePrevious = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 1));
  };

  const handleSubmitApplication = async () => {
    if (!validateStep(1) || !validateStep(2)) {
      toast.error("Incomplete Details", "Please verify student & parent details.");
      return;
    }

    setSubmitting(true);
    const docsPayload = Object.values(uploadedDocs).map((d) => ({
      id: d.id,
      type: d.type,
      label: d.label,
      fileName: d.fileName,
      fileUrl: d.previewUrl,
      uploadDate: d.uploadDate,
      status: "pending",
    }));

    const res = await apiCreateApplication({
      enquiryId: prefillEnquiryId || undefined,
      studentName: formData.studentName.trim(),
      dateOfBirth: formData.dateOfBirth,
      gender: formData.gender,
      bloodGroup: formData.bloodGroup.trim() || undefined,
      category: formData.category,
      applyingForClass: formData.appliedClass,
      studentPhotoUrl: studentPhotoUrl || undefined,
      fatherName: formData.fatherName.trim() || formData.motherName.trim(),
      fatherOccupation: formData.fatherOccupation.trim() || undefined,
      motherName: formData.motherName.trim() || undefined,
      motherOccupation: formData.motherOccupation.trim() || undefined,
      fatherMobile: formData.guardianMobile.trim(),
      fatherEmail: formData.email.trim() || undefined,
      residentialAddress: formData.residentialAddress.trim(),
      city: formData.city.trim() || "New Delhi",
      postalCode: formData.pincode.trim() || "000000",
      previousSchool: formData.previousSchool.trim() || undefined,
      previousClass: formData.previousClass.trim() || undefined,
      lastPercentage: formData.lastPercentage.trim() || undefined,
      documents: docsPayload,
    });
    setSubmitting(false);

    if (!res.success || !res.data) {
      toast.error("Submission Error", res.error || "Failed to submit admission application.");
      return;
    }

    window.dispatchEvent(new CustomEvent("schooliq_applications_updated"));
    toast.success(
      "Application Saved to PostgreSQL",
      `${res.data.applicationNumber} for ${res.data.studentName} submitted with ${docsPayload.length} uploaded file(s).`
    );
    router.push(`/admissions/applications/${res.data.id}`);
  };

  const steps = [
    { number: 1, label: "Student Details", icon: User },
    { number: 2, label: "Parent & Contact", icon: Users },
    { number: 3, label: "Academic History", icon: GraduationCap },
    { number: 4, label: "Photo & Docs (R2)", icon: UploadCloud },
    { number: 5, label: "Review & Submit", icon: FileCheck2 },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <PageHeader
        title="New Student Admission Application"
        subtitle={
          prefillEnquiryId
            ? "Auto-prefilled from linked Enquiry Lead (Zero duplicate entry)"
            : "Single-Source-of-Truth admission registration form (reused across SIS, Attendance, Fees & ID Card)"
        }
        breadcrumbs={[
          { label: "Admissions CRM", href: "/admissions/overview" },
          { label: "Applications", href: "/admissions/applications" },
          { label: "New Application" },
        ]}
        actions={
          <Link href="/admissions/applications">
            <Button variant="outline" size="sm" icon={<ArrowLeft className="h-4 w-4" />}>
              Back to Applications
            </Button>
          </Link>
        }
      />

      {/* Stepper */}
      <div className="rounded-2xl bg-white border border-slate-100 p-4 flex items-center justify-between gap-2 overflow-x-auto">
        {steps.map((s) => {
          const Icon = s.icon;
          const isCurrent = currentStep === s.number;
          const isDone = currentStep > s.number;
          return (
            <button
              key={s.number}
              type="button"
              onClick={() => setCurrentStep(s.number)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-colors ${
                isCurrent
                  ? "bg-[#081B4B] text-white"
                  : isDone
                    ? "bg-teal-50 text-[#00BFA6]"
                    : "text-slate-400 hover:bg-slate-50"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>
                {s.number}. {s.label}
              </span>
            </button>
          );
        })}
      </div>

      {loadingPrefill ? (
        <Card className="p-12 text-center text-xs text-slate-400 animate-pulse">
          Loading prefill details from Enquiry...
        </Card>
      ) : (
        <>
          {currentStep === 1 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-bold text-slate-900">
                  Step 1: Student Details
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Student Full Name *"
                  placeholder="First & Last Name"
                  value={formData.studentName}
                  onChange={(e) => setFormData({ ...formData, studentName: e.target.value })}
                  error={stepErrors.studentName}
                />
                <Input
                  label="Date of Birth *"
                  type="date"
                  value={formData.dateOfBirth}
                  onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                  error={stepErrors.dateOfBirth}
                />
                <Select
                  label="Gender"
                  value={formData.gender}
                  onChange={(e) =>
                    setFormData({ ...formData, gender: e.target.value as "Male" | "Female" | "Other" })
                  }
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </Select>
                <Select
                  label="Applying For Class *"
                  value={formData.appliedClass}
                  onChange={(e) => setFormData({ ...formData, appliedClass: e.target.value })}
                >
                  {classOptions.map(
                    (c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    )
                  )}
                </Select>
                <Input
                  label="Blood Group"
                  placeholder="e.g. O+, B+"
                  value={formData.bloodGroup}
                  onChange={(e) => setFormData({ ...formData, bloodGroup: e.target.value })}
                />
                <Select
                  label="Social Category"
                  value={formData.category}
                  onChange={(e) =>
                    setFormData({ ...formData, category: e.target.value as typeof formData.category })
                  }
                >
                  <option value="General">General</option>
                  <option value="OBC">OBC</option>
                  <option value="SC">SC</option>
                  <option value="ST">ST</option>
                  <option value="EWS">EWS</option>
                </Select>
              </CardContent>
            </Card>
          )}

          {currentStep === 2 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-bold text-slate-900">
                  Step 2: Parent &amp; Residential Details
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Father Name *"
                  value={formData.fatherName}
                  onChange={(e) => setFormData({ ...formData, fatherName: e.target.value })}
                  error={stepErrors.fatherName}
                />
                <Input
                  label="Father Occupation"
                  value={formData.fatherOccupation}
                  onChange={(e) => setFormData({ ...formData, fatherOccupation: e.target.value })}
                />
                <Input
                  label="Mother Name"
                  value={formData.motherName}
                  onChange={(e) => setFormData({ ...formData, motherName: e.target.value })}
                />
                <Input
                  label="Mother Occupation"
                  value={formData.motherOccupation}
                  onChange={(e) => setFormData({ ...formData, motherOccupation: e.target.value })}
                />
                <Input
                  label="Primary Guardian Mobile *"
                  placeholder="+91 98XXXXXXXX"
                  value={formData.guardianMobile}
                  onChange={(e) => setFormData({ ...formData, guardianMobile: e.target.value })}
                  error={stepErrors.guardianMobile}
                />
                <Input
                  label="Parent Email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
                <div className="sm:col-span-2">
                  <Input
                    label="Residential Address *"
                    value={formData.residentialAddress}
                    onChange={(e) => setFormData({ ...formData, residentialAddress: e.target.value })}
                    error={stepErrors.residentialAddress}
                  />
                </div>
                <Input
                  label="City"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                />
                <Input
                  label="Postal / PIN Code"
                  value={formData.pincode}
                  onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                />
              </CardContent>
            </Card>
          )}

          {currentStep === 3 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-bold text-slate-900">
                  Step 3: Academic Background
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <Input
                    label="Previous School Name"
                    value={formData.previousSchool}
                    onChange={(e) => setFormData({ ...formData, previousSchool: e.target.value })}
                  />
                </div>
                <Input
                  label="Previous Class Passed"
                  placeholder="e.g. UKG / Class 4"
                  value={formData.previousClass}
                  onChange={(e) => setFormData({ ...formData, previousClass: e.target.value })}
                />
                <Input
                  label="Marks / Grade Obtained (%)"
                  placeholder="e.g. 91.4"
                  value={formData.lastPercentage}
                  onChange={(e) => setFormData({ ...formData, lastPercentage: e.target.value })}
                />
              </CardContent>
            </Card>
          )}

          {currentStep === 4 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-bold text-slate-900">
                  Step 4: Student Photograph &amp; Documents (Cloudflare R2 Vault)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                {studentPhotoPreview && (
                  <div className="flex items-center gap-4 p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={studentPhotoPreview}
                      alt="Uploaded Student"
                      className="h-16 w-16 rounded-xl object-cover border border-white shadow-xs"
                    />
                    <div className="text-xs">
                      <p className="font-bold text-emerald-900 flex items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        Student Photo Stored on R2!
                      </p>
                      <p className="text-emerald-700 mt-0.5">
                        This exact photo will automatically propagate to Student Master (SIS), ID Cards, Attendance &amp; Reports.
                      </p>
                    </div>
                  </div>
                )}

                <FileUpload
                  label="1. Student Passport Photograph * (PNG/JPEG/WEBP)"
                  accept=".jpg,.jpeg,.png,.webp"
                  helperText={
                    uploadingSlot === "student_photo"
                      ? "Uploading photo to Cloudflare R2..."
                      : uploadedDocs.student_photo
                        ? `Uploaded: ${uploadedDocs.student_photo.fileName}`
                        : "Recent color passport photograph"
                  }
                  onFilesSelected={(files) =>
                    void handleUploadSlot("student_photo", "Student Passport Photograph", files)
                  }
                />

                <FileUpload
                  label="2. Municipal Birth Certificate (PDF/Image)"
                  accept=".pdf,.jpg,.jpeg,.png"
                  helperText={
                    uploadingSlot === "birth_certificate"
                      ? "Uploading to R2..."
                      : uploadedDocs.birth_certificate
                        ? `Uploaded: ${uploadedDocs.birth_certificate.fileName}`
                        : "Official birth certificate"
                  }
                  onFilesSelected={(files) =>
                    void handleUploadSlot("birth_certificate", "Municipal Birth Certificate", files)
                  }
                />

                <FileUpload
                  label="3. Transfer Certificate / Previous Marksheet (PDF/Image)"
                  accept=".pdf,.jpg,.jpeg,.png"
                  helperText={
                    uploadingSlot === "transfer_certificate"
                      ? "Uploading to R2..."
                      : uploadedDocs.transfer_certificate
                        ? `Uploaded: ${uploadedDocs.transfer_certificate.fileName}`
                        : "Required for Class 1 and above"
                  }
                  onFilesSelected={(files) =>
                    void handleUploadSlot("transfer_certificate", "Transfer Certificate / TC", files)
                  }
                />

                <FileUpload
                  label="4. Parent Identity / Address Proof (PDF/Image)"
                  accept=".pdf,.jpg,.jpeg,.png"
                  helperText={
                    uploadingSlot === "parent_id_proof"
                      ? "Uploading to R2..."
                      : uploadedDocs.parent_id_proof
                        ? `Uploaded: ${uploadedDocs.parent_id_proof.fileName}`
                        : "Aadhaar Card / Passport / Driving License"
                  }
                  onFilesSelected={(files) =>
                    void handleUploadSlot("parent_id_proof", "Parent ID & Address Proof", files)
                  }
                />
              </CardContent>
            </Card>
          )}

          {currentStep === 5 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-bold text-slate-900">
                  Step 5: Review Application Before Submission
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-4">
                  {studentPhotoPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={studentPhotoPreview}
                      alt="Student"
                      className="h-16 w-16 rounded-2xl object-cover border border-slate-200"
                    />
                  ) : (
                    <div className="h-16 w-16 rounded-2xl bg-slate-100 flex items-center justify-center text-xs text-slate-400">
                      No Photo
                    </div>
                  )}
                  <div>
                    <p className="text-base font-bold text-slate-900">{formData.studentName}</p>
                    <p className="text-xs text-slate-500">
                      {formData.appliedClass} • DOB: {formData.dateOfBirth} • {formData.gender}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 divide-y divide-slate-100 text-xs">
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-400">Father / Mother</span>
                    <span className="font-semibold text-slate-800">
                      {formData.fatherName} {formData.motherName ? `& ${formData.motherName}` : ""}
                    </span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-400">Guardian Mobile</span>
                    <span className="font-mono font-semibold text-blue-600">
                      {formData.guardianMobile}
                    </span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-400">Address</span>
                    <span className="font-semibold text-slate-800">
                      {formData.residentialAddress} {formData.city ? `, ${formData.city}` : ""}
                    </span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-400">Uploaded Files (R2)</span>
                    <span className="font-bold text-emerald-700">
                      {Object.keys(uploadedDocs).length} file(s) attached
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-teal-50/60 border border-teal-200 text-xs text-teal-900 flex items-start gap-2">
                  <Sparkles className="h-4 w-4 text-[#00BFA6] shrink-0 mt-0.5" />
                  <span>
                    Submitting saves this application directly into Neon PostgreSQL. All uploaded photos &amp; details carry forward automatically to Document Verification and Student SIS Enrollment.
                  </span>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="flex items-center justify-between pt-2">
            <Button
              variant="outline"
              onClick={handlePrevious}
              disabled={currentStep === 1}
              icon={<ArrowLeft className="h-4 w-4" />}
            >
              Previous
            </Button>

            {currentStep < 5 ? (
              <Button
                variant="teal"
                onClick={handleNext}
                disabled={Boolean(uploadingSlot)}
                rightIcon={<ArrowRight className="h-4 w-4" />}
              >
                Continue to {steps[currentStep]?.label}
              </Button>
            ) : (
              <Button
                variant="teal"
                size="md"
                onClick={handleSubmitApplication}
                disabled={submitting}
                icon={submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              >
                {submitting ? "Submitting to DB..." : "Confirm & Submit Application"}
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
};
