"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import {
  Bus,
  Building2,
  Camera,
  CheckCircle2,
  FileText,
  GraduationCap,
  Loader2,
  MapPin,
  Phone,
  Printer,
  Send,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  User,
  Users,
  X,
} from "lucide-react";
import { playActionTone, speakFemale } from "@/lib/voiceFeedback";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { launchFireworks } from "@/lib/celebrationFireworks";

interface SchoolInfo {
  id: string;
  name: string;
  code: string;
  logoUrl?: string;
  phone?: string;
  email?: string;
  address?: string;
}

interface SessionOpt {
  id: string;
  name: string;
  isCurrent: boolean;
}

interface RouteOpt {
  id: string;
  routeName: string;
}

interface PickupPointOpt {
  id: string;
  name: string;
}

interface RoutePickupMapping {
  routeId: string;
  pickupPointId: string;
}

const FALLBACK_CLASSES = [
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
];

function PublicAdmissionContent() {
  const params = useParams<{ tenantId: string }>();
  const tenantId = params?.tenantId || "";

  const studentPhotoRef = useRef<HTMLInputElement | null>(null);
  const fatherPhotoRef = useRef<HTMLInputElement | null>(null);
  const motherPhotoRef = useRef<HTMLInputElement | null>(null);
  const docsInputRef = useRef<HTMLInputElement | null>(null);

  const [school, setSchool] = useState<SchoolInfo | null>(null);
  const [classes, setClasses] = useState<string[]>(FALLBACK_CLASSES);
  const [sessions, setSessions] = useState<SessionOpt[]>([]);
  const [routes, setRoutes] = useState<RouteOpt[]>([]);
  const [pickupPoints, setPickupPoints] = useState<PickupPointOpt[]>([]);
  const [routeMappings, setRouteMappings] = useState<RoutePickupMapping[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedAppNo, setSubmittedAppNo] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(true);

  const [studentPhotoPreview, setStudentPhotoPreview] = useState("");
  const [studentPhotoFile, setStudentPhotoFile] = useState<File | null>(null);
  const [fatherPhotoPreview, setFatherPhotoPreview] = useState("");
  const [motherPhotoPreview, setMotherPhotoPreview] = useState("");
  const [docFiles, setDocFiles] = useState<File[]>([]);

  const [form, setForm] = useState({
    academicSessionId: "",
    applyingForClass: "",
    studentFirstName: "",
    middleName: "",
    studentLastName: "",
    gender: "",
    dateOfBirth: "",
    caste: "",
    category: "General",
    religion: "",
    bloodGroup: "",
    fatherMobile: "",
    email: "",
    residentialAddress: "",
    routeId: "",
    pickupPointId: "",
    preferredHostel: "",
    roomPreference: "",
    fatherName: "",
    fatherPhone: "",
    fatherEmail: "",
    motherName: "",
    motherMobile: "",
    motherEmail: "",
  });

  useEffect(() => {
    let active = true;
    if (!tenantId) return;
    setIsLoading(true);
    fetch(`/api/public/admissions/applications/form-meta?tenantId=${encodeURIComponent(tenantId)}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("Not found");
        return res.json();
      })
      .then((json) => {
        if (!active) return;
        setSchool(json.school || null);
        const cls: string[] =
          Array.isArray(json.classes) && json.classes.length > 0 ? json.classes : FALLBACK_CLASSES;
        setClasses(cls);
        const sess: SessionOpt[] = Array.isArray(json.sessions) ? json.sessions : [];
        setSessions(sess);
        setRoutes(Array.isArray(json.routes) ? json.routes : []);
        setPickupPoints(Array.isArray(json.pickupPoints) ? json.pickupPoints : []);
        setRouteMappings(Array.isArray(json.routePickupPoints) ? json.routePickupPoints : []);
        const currentSess = sess.find((s) => s.isCurrent) || sess[0];
        setForm((prev) => ({
          ...prev,
          academicSessionId: currentSess?.id || "",
        }));
      })
      .catch(() => {
        if (active) setNotFoundError(true);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tenantId]);

  const availablePickupPoints = useMemo(() => {
    if (!form.routeId) return [];
    const mappedIds = routeMappings
      .filter((m) => m.routeId === form.routeId)
      .map((m) => m.pickupPointId);
    if (mappedIds.length > 0) {
      return pickupPoints.filter((p) => mappedIds.includes(p.id));
    }
    return pickupPoints;
  }, [form.routeId, routeMappings, pickupPoints]);

  const handlePhotoPreview = (
    file: File | undefined,
    setter: React.Dispatch<React.SetStateAction<string>>
  ) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setter(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const mobile = form.fatherMobile.trim() || form.fatherPhone.trim() || form.motherMobile.trim();
    const father = form.fatherName.trim() || form.motherName.trim();
    if (
      !form.applyingForClass ||
      !form.studentFirstName.trim() ||
      !form.gender ||
      !form.dateOfBirth ||
      !father ||
      !mobile ||
      !form.residentialAddress.trim()
    ) {
      setSubmitError(
        "Please fill all required fields: Class, First Name, Gender, Date of Birth, Guardian Address, Parent Name, and Mobile Number."
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (!agreed) {
      setSubmitError("Please confirm the declaration before submitting.");
      return;
    }

    setIsSubmitting(true);
    try {
      const uploadPublicFile = async (file: File, folder: string): Promise<string | null> => {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("folder", folder);
        fd.append("schoolCode", school?.code || tenantId);
        const upRes = await fetch("/api/public/upload", { method: "POST", body: fd });
        const upJson = await upRes.json().catch(() => ({}));
        return upRes.ok && upJson?.url ? upJson.url : null;
      };

      let uploadedStudentPhotoUrl: string | undefined;
      if (studentPhotoFile) {
        const url = await uploadPublicFile(studentPhotoFile, "admissions/photos");
        if (url) uploadedStudentPhotoUrl = url;
      }

      const uploadedDocuments = await Promise.all(
        docFiles.map(async (f) => {
          const fileUrl = await uploadPublicFile(f, "admissions/documents");
          return {
            type: "other",
            label: f.name,
            fileName: f.name,
            fileUrl: fileUrl || undefined,
            status: "pending",
          };
        })
      );

      const fullFirst = [form.studentFirstName.trim(), form.middleName.trim()]
        .filter(Boolean)
        .join(" ");
      const res = await fetch("/api/public/admissions/applications/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          academicSessionId: form.academicSessionId || undefined,
          applyingForClass: form.applyingForClass,
          studentFirstName: fullFirst,
          studentLastName: form.studentLastName.trim() || "-",
          studentPhotoUrl: uploadedStudentPhotoUrl,
          gender: form.gender,
          dateOfBirth: form.dateOfBirth,
          category: form.category || "General",
          bloodGroup: form.bloodGroup || undefined,
          fatherName: father,
          fatherMobile: mobile,
          fatherEmail: form.fatherEmail.trim() || form.email.trim() || undefined,
          motherName: form.motherName.trim() || undefined,
          motherMobile: form.motherMobile.trim() || undefined,
          motherEmail: form.motherEmail.trim() || undefined,
          residentialAddress: form.residentialAddress.trim(),
          documents: uploadedDocuments,
          notes: [
            form.religion ? `Religion: ${form.religion}` : "",
            form.caste ? `Caste: ${form.caste}` : "",
            form.routeId ? `Transport Route ID: ${form.routeId}` : "",
            form.pickupPointId ? `Pickup Point ID: ${form.pickupPointId}` : "",
            form.preferredHostel ? `Hostel: ${form.preferredHostel}` : "",
            form.roomPreference ? `Room Pref: ${form.roomPreference}` : "",
          ]
            .filter(Boolean)
            .join(" | "),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || "Could not submit admission application.");
      }
      setSubmittedAppNo(json?.application?.applicationNumber || "APP-SUBMITTED");
      launchFireworks();
      playActionTone("success");
      speakFemale("Thank you! Your admission form has been submitted successfully.");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      playActionTone("danger");
      setSubmitError(err instanceof Error ? err.message : "Could not submit admission form.");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <OrbitLoader size="md" label="loading" />
      </div>
    );
  }

  if (notFoundError || !school) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full rounded-2xl bg-white border border-slate-200 p-8 text-center shadow-sm">
          <h1 className="text-lg font-bold text-slate-800">Invalid Admission Link</h1>
          <p className="text-xs text-slate-500 mt-2">
            We could not find the school associated with this QR code or link. Please contact the
            school admissions office.
          </p>
        </div>
      </div>
    );
  }

  const inputClass =
    "w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 transition-all";
  const labelClass = "block text-xs font-semibold text-slate-700 mb-1.5";

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-100 via-slate-50 to-indigo-50/30 pb-14">
      {/* Top School Hero Banner */}
      <div className="bg-gradient-to-br from-[#0B1437] via-[#172554] to-[#1D4ED8] text-white shadow-lg">
        <div className="w-full px-4 sm:px-6 lg:px-10 py-6 sm:py-8">
          <div className="flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-4">
            <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl bg-white p-2 flex items-center justify-center shadow-md shrink-0">
              {school.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={school.logoUrl}
                  alt={school.name}
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <GraduationCap className="h-9 w-9 text-indigo-600" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-300/30 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-300 mb-1.5">
                <Sparkles className="h-3 w-3" />
                <span>Online Admission Portal</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">{school.name}</h1>
              <p className="text-xs sm:text-sm text-blue-100/90 mt-1">
                Complete the admission application below. Fields marked with{" "}
                <span className="text-amber-300 font-bold">*</span> are mandatory.
              </p>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1 text-[11px] text-blue-200 mt-2.5">
                {school.phone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3 w-3" /> {school.phone}
                  </span>
                )}
                {school.address && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" /> {school.address}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 4-step strip */}
          {!submittedAppNo && (
            <div className="mt-6 grid grid-cols-4 gap-2 text-[10px] sm:text-xs font-bold">
              {[
                { num: "1", label: "Student Info" },
                { num: "2", label: "Transport & Hostel" },
                { num: "3", label: "Parents Info" },
                { num: "4", label: "Documents" },
              ].map((step) => (
                <div
                  key={step.num}
                  className="rounded-xl bg-white/10 backdrop-blur-xs border border-white/15 px-2.5 py-2 flex items-center justify-center sm:justify-start gap-2 text-blue-50"
                >
                  <span className="h-5 w-5 rounded-full bg-white text-indigo-900 font-extrabold flex items-center justify-center shrink-0 text-[11px]">
                    {step.num}
                  </span>
                  <span className="hidden sm:inline truncate">{step.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="w-full px-4 sm:px-6 lg:px-10 -mt-3">
        {submittedAppNo ? (
          <div className="rounded-2xl bg-white border border-emerald-200 p-6 sm:p-10 text-center shadow-md space-y-5 mt-6">
            <div className="mx-auto h-16 w-16 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-800">
                Application Submitted Successfully!
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
                Thank you for applying to <strong>{school.name}</strong>. Our admissions office
                will review your form and contact you shortly.
              </p>
            </div>
            <div className="inline-block rounded-2xl bg-indigo-50/70 border border-indigo-200 px-6 py-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-500">
                Application Reference Number
              </p>
              <p className="text-xl font-mono font-extrabold text-indigo-700 mt-1">
                {submittedAppNo}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="cursor-pointer inline-flex items-center gap-2 h-10 px-5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
              >
                <Printer className="h-4 w-4" /> Print Acknowledgment
              </button>
              <button
                type="button"
                onClick={() => setSubmittedAppNo(null)}
                className="cursor-pointer inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-xs font-bold text-white"
              >
                Submit Another Application
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5 mt-4">
            {submitError && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-semibold shadow-xs">
                {submitError}
              </div>
            )}

            {/* Section 1: Student Basic Information */}
            <div className="rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <span className="h-8 w-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <User className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-sm sm:text-base font-extrabold text-slate-800">
                      Student Basic Information
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      Enter student&apos;s personal &amp; academic details
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-600">
                  Step 1
                </span>
              </div>

              {/* Photo Upload Banner */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-xl bg-slate-50/80 border border-slate-200/70 p-3.5">
                <div className="h-16 w-16 rounded-2xl border-2 border-dashed border-slate-300 bg-white overflow-hidden flex items-center justify-center shrink-0">
                  {studentPhotoPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={studentPhotoPreview}
                      alt="Student"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Camera className="h-6 w-6 text-slate-400" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-slate-700">Student Passport Photo</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Upload a clear front-facing photo (JPG/PNG)
                  </p>
                </div>
                <input
                  ref={studentPhotoRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    setStudentPhotoFile(file || null);
                    handlePhotoPreview(file, setStudentPhotoPreview);
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => studentPhotoRef.current?.click()}
                  className="cursor-pointer h-9 px-4 rounded-xl border border-indigo-200 bg-white hover:bg-indigo-50 text-xs font-bold text-indigo-600 shrink-0"
                >
                  {studentPhotoPreview ? "Change Photo" : "Upload Photo"}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className={labelClass}>
                    Academic Session <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={form.academicSessionId}
                    onChange={(e) => setForm({ ...form, academicSessionId: e.target.value })}
                    className={inputClass}
                  >
                    {sessions.length === 0 ? (
                      <option value="">2026-2027 (Current)</option>
                    ) : (
                      sessions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} {s.isCurrent ? "(Current)" : ""}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>
                    Applying for Class <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={form.applyingForClass}
                    onChange={(e) => setForm({ ...form, applyingForClass: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">Select Class</option>
                    {classes.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>
                    First Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.studentFirstName}
                    onChange={(e) => setForm({ ...form, studentFirstName: e.target.value })}
                    placeholder="First Name"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Middle Name</label>
                  <input
                    type="text"
                    value={form.middleName}
                    onChange={(e) => setForm({ ...form, middleName: e.target.value })}
                    placeholder="Middle Name"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Last Name</label>
                  <input
                    type="text"
                    value={form.studentLastName}
                    onChange={(e) => setForm({ ...form, studentLastName: e.target.value })}
                    placeholder="Last Name"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    Gender <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">Select Gender</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className={labelClass}>
                    Date of Birth <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={form.dateOfBirth}
                    onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className={inputClass}
                  >
                    <option value="General">General</option>
                    <option value="OBC">OBC</option>
                    <option value="SC">SC</option>
                    <option value="ST">ST</option>
                    <option value="EWS">EWS</option>
                  </select>
                </div>

                <div>
                  <label className={labelClass}>Caste</label>
                  <select
                    value={form.caste}
                    onChange={(e) => setForm({ ...form, caste: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">Select Caste</option>
                    <option value="General">General</option>
                    <option value="OBC">OBC</option>
                    <option value="SC">SC</option>
                    <option value="ST">ST</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className={labelClass}>Religion</label>
                  <select
                    value={form.religion}
                    onChange={(e) => setForm({ ...form, religion: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">Select Religion</option>
                    {["Hindu", "Muslim", "Sikh", "Christian", "Jain", "Buddhist", "Parsi", "Other"].map(
                      (r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>Blood Group</label>
                  <select
                    value={form.bloodGroup}
                    onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">Select Blood Group</option>
                    {["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>
                    Primary Mobile Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    required
                    value={form.fatherMobile}
                    onChange={(e) => setForm({ ...form, fatherMobile: e.target.value })}
                    placeholder="10 Digit Mobile"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Email Address</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="email@example.com"
                    className={inputClass}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className={labelClass}>
                    Residential / Guardian Address <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={form.residentialAddress}
                    onChange={(e) => setForm({ ...form, residentialAddress: e.target.value })}
                    placeholder="House No, Street, Village/Colony, City, Pin Code"
                    className="w-full p-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 transition-all"
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Transport & Hostel Facilities */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-xs space-y-4">
                <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100">
                  <span className="h-8 w-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                    <Bus className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-extrabold text-slate-800">Transport Route</h2>
                    <p className="text-[11px] text-slate-400">Optional bus facility selection</p>
                  </div>
                </div>
                <div className="space-y-3">
                  <div>
                    <label className={labelClass}>Route</label>
                    <select
                      value={form.routeId}
                      onChange={(e) =>
                        setForm({ ...form, routeId: e.target.value, pickupPointId: "" })
                      }
                      className={inputClass}
                    >
                      <option value="">Not Required / Select Route</option>
                      {routes.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.routeName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Pickup Point</label>
                    <select
                      value={form.pickupPointId}
                      onChange={(e) => setForm({ ...form, pickupPointId: e.target.value })}
                      disabled={!form.routeId}
                      className={`${inputClass} disabled:bg-slate-50 disabled:text-slate-400`}
                    >
                      <option value="">
                        {form.routeId ? "Select Pickup Point" : "Select Route First"}
                      </option>
                      {availablePickupPoints.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-xs space-y-4">
                <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100">
                  <span className="h-8 w-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                    <Building2 className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-extrabold text-slate-800">Hostel Details</h2>
                    <p className="text-[11px] text-slate-400">Optional boarding preference</p>
                  </div>
                </div>
                <div className="space-y-3">
                  <div>
                    <label className={labelClass}>Preferred Hostel</label>
                    <input
                      type="text"
                      value={form.preferredHostel}
                      onChange={(e) => setForm({ ...form, preferredHostel: e.target.value })}
                      placeholder="Hostel Name (if required)"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Room Preference</label>
                    <input
                      type="text"
                      value={form.roomPreference}
                      onChange={(e) => setForm({ ...form, roomPreference: e.target.value })}
                      placeholder="AC / Non-AC / Shared"
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Section 3: Parent / Guardian Information */}
            <div className="rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <span className="h-8 w-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Users className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-sm sm:text-base font-extrabold text-slate-800">
                      Parent / Guardian Information
                    </h2>
                    <p className="text-[11px] text-slate-400">Father and Mother details</p>
                  </div>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-600">
                  Step 3
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Father's Info */}
                <div className="rounded-xl bg-slate-50/70 border border-slate-200/70 p-4 space-y-3.5">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                    Father&apos;s Information
                  </p>
                  <div>
                    <label className={labelClass}>
                      Father Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={form.fatherName}
                      onChange={(e) => setForm({ ...form, fatherName: e.target.value })}
                      placeholder="Father Full Name"
                      className={inputClass}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelClass}>Father Phone</label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        value={form.fatherPhone}
                        onChange={(e) => setForm({ ...form, fatherPhone: e.target.value })}
                        placeholder="Mobile"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Father Email</label>
                      <input
                        type="email"
                        value={form.fatherEmail}
                        onChange={(e) => setForm({ ...form, fatherEmail: e.target.value })}
                        placeholder="email@example.com"
                        className={inputClass}
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-3 pt-1">
                    <div className="h-12 w-12 rounded-xl border border-slate-200 bg-white overflow-hidden flex items-center justify-center shrink-0">
                      {fatherPhotoPreview ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={fatherPhotoPreview}
                          alt="Father"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Camera className="h-5 w-5 text-slate-300" />
                      )}
                    </div>
                    <input
                      ref={fatherPhotoRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handlePhotoPreview(e.target.files?.[0], setFatherPhotoPreview)
                      }
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fatherPhotoRef.current?.click()}
                      className="cursor-pointer h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700"
                    >
                      {fatherPhotoPreview ? "Change Father Photo" : "Upload Father Photo"}
                    </button>
                  </div>
                </div>

                {/* Mother's Info */}
                <div className="rounded-xl bg-slate-50/70 border border-slate-200/70 p-4 space-y-3.5">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                    Mother&apos;s Information
                  </p>
                  <div>
                    <label className={labelClass}>Mother Name</label>
                    <input
                      type="text"
                      value={form.motherName}
                      onChange={(e) => setForm({ ...form, motherName: e.target.value })}
                      placeholder="Mother Full Name"
                      className={inputClass}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelClass}>Mother Phone</label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        value={form.motherMobile}
                        onChange={(e) => setForm({ ...form, motherMobile: e.target.value })}
                        placeholder="Mobile"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Mother Email</label>
                      <input
                        type="email"
                        value={form.motherEmail}
                        onChange={(e) => setForm({ ...form, motherEmail: e.target.value })}
                        placeholder="email@example.com"
                        className={inputClass}
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-3 pt-1">
                    <div className="h-12 w-12 rounded-xl border border-slate-200 bg-white overflow-hidden flex items-center justify-center shrink-0">
                      {motherPhotoPreview ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={motherPhotoPreview}
                          alt="Mother"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Camera className="h-5 w-5 text-slate-300" />
                      )}
                    </div>
                    <input
                      ref={motherPhotoRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handlePhotoPreview(e.target.files?.[0], setMotherPhotoPreview)
                      }
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => motherPhotoRef.current?.click()}
                      className="cursor-pointer h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700"
                    >
                      {motherPhotoPreview ? "Change Mother Photo" : "Upload Mother Photo"}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 4: Upload Documents */}
            <div className="rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <span className="h-8 w-8 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
                    <FileText className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-sm sm:text-base font-extrabold text-slate-800">
                      Upload Documents
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      Aadhaar Card, Birth Certificate, Previous Marksheet, Transfer Certificate
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-violet-50 text-violet-600">
                  Step 4
                </span>
              </div>

              <input
                ref={docsInputRef}
                type="file"
                multiple
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  if (files.length > 0) setDocFiles((prev) => [...prev, ...files]);
                }}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => docsInputRef.current?.click()}
                className="cursor-pointer w-full rounded-2xl border-2 border-dashed border-slate-200 hover:border-indigo-400 bg-slate-50/70 hover:bg-indigo-50/30 p-6 text-center transition-colors"
              >
                <UploadCloud className="h-8 w-8 text-indigo-500 mx-auto mb-2" />
                <p className="text-xs sm:text-sm font-bold text-slate-700">
                  Tap to choose documents (PDF, PNG, JPG)
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  You can select multiple files (Max 5MB each)
                </p>
              </button>

              {docFiles.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {docFiles.map((file, idx) => (
                    <span
                      key={`${file.name}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-1.5 text-xs font-semibold text-indigo-700"
                    >
                      <span className="truncate max-w-[180px]">{file.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setDocFiles((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="cursor-pointer text-indigo-400 hover:text-rose-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {/* Declaration */}
              <label className="cursor-pointer flex items-start gap-2.5 rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5 cursor-pointer rounded border-slate-300 text-indigo-600"
                />
                <span>
                  <ShieldCheck className="h-3.5 w-3.5 inline text-emerald-600 mr-1 -mt-0.5" />
                  I hereby declare that all information provided above is true and accurate to the
                  best of my knowledge.
                </span>
              </label>
            </div>

            <div className="flex justify-center pt-1">
              <button
                type="submit"
                disabled={isSubmitting}
                className="cursor-pointer w-full sm:w-auto h-12 px-10 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/20 disabled:opacity-60 transition-all"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Submitting Admission Form...
                  </>
                ) : (
                  <>
                    <span>Submit Admission Application</span>
                    <Send className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default function PublicAdmissionPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
        </div>
      }
    >
      <PublicAdmissionContent />
    </Suspense>
  );
}
