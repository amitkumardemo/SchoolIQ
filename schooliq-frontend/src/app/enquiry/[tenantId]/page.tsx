"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  GraduationCap,
  Loader2,
  MapPin,
  Phone,
  Send,
  Sparkles,
} from "lucide-react";
import { playActionTone, speakFemale } from "@/lib/voiceFeedback";
import { OrbitLoader } from "@/components/ui/OrbitLoader";

interface SchoolInfo {
  id: string;
  name: string;
  code: string;
  logoUrl?: string;
  phone?: string;
  email?: string;
  address?: string;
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

function PublicEnquiryContent() {
  const params = useParams<{ tenantId: string }>();
  const searchParams = useSearchParams();
  const tenantId = params?.tenantId || "";
  const sourceParam = searchParams.get("source") || "CAMPAIGN";

  const [school, setSchool] = useState<SchoolInfo | null>(null);
  const [classes, setClasses] = useState<string[]>(FALLBACK_CLASSES);
  const [isLoading, setIsLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedEnquiryNo, setSubmittedEnquiryNo] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [form, setForm] = useState({
    studentName: "",
    parentName: "",
    relationship: "Father",
    mobileNumber: "",
    email: "",
    interestedClass: "",
    dateOfBirth: "",
    gender: "Male",
    previousSchool: "",
    city: "",
    address: "",
    notes: "",
  });

  useEffect(() => {
    let active = true;
    if (!tenantId) return;
    setIsLoading(true);
    fetch(`/api/public/admissions/enquiries/school-info?tenantId=${encodeURIComponent(tenantId)}`, {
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
        setForm((prev) => ({ ...prev, interestedClass: prev.interestedClass || cls[0] || "" }));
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (
      !form.studentName.trim() ||
      !form.parentName.trim() ||
      !form.mobileNumber.trim() ||
      !form.interestedClass.trim()
    ) {
      setSubmitError("Please fill Student Name, Parent Name, Mobile Number, and Interested Class.");
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/public/admissions/enquiries/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          ...form,
          source: sourceParam,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || "Failed to submit enquiry.");
      }
      setSubmittedEnquiryNo(json?.enquiry?.enquiryNumber || "ENQ-SUBMITTED");
      playActionTone("success");
      speakFemale("Thank you! Your admission enquiry has been submitted successfully.");
    } catch (err) {
      playActionTone("danger");
      setSubmitError(err instanceof Error ? err.message : "Could not submit enquiry.");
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
          <h1 className="text-lg font-bold text-slate-800">Invalid Enquiry Link</h1>
          <p className="text-xs text-slate-500 mt-2">
            We could not find the school associated with this QR code or link. Please contact the
            school admissions office.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/30 to-teal-50/30 py-8 px-4">
      <div className="max-w-2xl mx-auto space-y-5">
        {/* School Branding Header */}
        <div className="rounded-2xl bg-gradient-to-r from-[#0F172A] via-[#1E293B] to-[#1E3A8A] p-6 text-white shadow-lg">
          <div className="flex items-center gap-4">
            {school.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={school.logoUrl}
                alt={school.name}
                className="h-14 w-14 rounded-xl bg-white object-contain p-1.5 shrink-0"
              />
            ) : (
              <div className="h-14 w-14 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <GraduationCap className="h-7 w-7 text-amber-300" />
              </div>
            )}
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-300/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300 mb-1">
                <Sparkles className="h-3 w-3" />
                <span>Admissions Open</span>
              </div>
              <h1 className="text-lg sm:text-xl font-extrabold truncate">{school.name}</h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-300 mt-1">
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
        </div>

        {/* Form or Confirmation */}
        {submittedEnquiryNo ? (
          <div className="rounded-2xl bg-white border border-emerald-200 p-8 text-center shadow-sm space-y-4">
            <div className="mx-auto h-14 w-14 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-800">
                Admission Enquiry Submitted!
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Thank you for your interest in <strong>{school.name}</strong>. Our admissions
                counsellor will contact you shortly.
              </p>
            </div>
            <div className="inline-block rounded-xl bg-slate-50 border border-slate-200 px-5 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Enquiry Reference No.
              </p>
              <p className="text-base font-mono font-extrabold text-indigo-600 mt-0.5">
                {submittedEnquiryNo}
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => {
                  setSubmittedEnquiryNo(null);
                  setForm({
                    studentName: "",
                    parentName: "",
                    relationship: "Father",
                    mobileNumber: "",
                    email: "",
                    interestedClass: classes[0] || "",
                    dateOfBirth: "",
                    gender: "Male",
                    previousSchool: "",
                    city: "",
                    address: "",
                    notes: "",
                  });
                }}
                className="cursor-pointer text-xs font-bold text-indigo-600 hover:underline"
              >
                Submit Another Enquiry
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="rounded-2xl bg-white border border-slate-200/80 p-6 shadow-sm space-y-4 text-xs"
          >
            <div>
              <h2 className="text-base font-extrabold text-slate-800">
                Online Admission Enquiry Form
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Fill in the details below and our admissions team will get in touch with you.
              </p>
            </div>

            {submitError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                {submitError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Student Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.studentName}
                  onChange={(e) => setForm({ ...form, studentName: e.target.value })}
                  placeholder="Enter student full name"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Interested Class <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={form.interestedClass}
                  onChange={(e) => setForm({ ...form, interestedClass: e.target.value })}
                  className="cursor-pointer w-full h-10 px-3 rounded-xl border border-slate-200 bg-white outline-none focus:border-indigo-500"
                >
                  {classes.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Parent / Guardian Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.parentName}
                  onChange={(e) => setForm({ ...form, parentName: e.target.value })}
                  placeholder="Enter parent name"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Mobile Number <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={form.mobileNumber}
                  onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })}
                  placeholder="10-digit mobile number"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Date of Birth
                </label>
                <input
                  type="date"
                  value={form.dateOfBirth}
                  onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Gender
                </label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="cursor-pointer w-full h-10 px-3 rounded-xl border border-slate-200 bg-white outline-none focus:border-indigo-500"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="parent@example.com"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  City / Locality
                </label>
                <input
                  type="text"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="City or village name"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Previous School (if any)
              </label>
              <input
                type="text"
                value={form.previousSchool}
                onChange={(e) => setForm({ ...form, previousSchool: e.target.value })}
                placeholder="Name of previous school"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Message / Notes
              </label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Transport requirement, hostel, or any question..."
                className="w-full p-3 rounded-xl border border-slate-200 outline-none focus:border-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="cursor-pointer w-full h-11 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Submitting Enquiry...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Submit Admission Enquiry
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function PublicEnquiryPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
        </div>
      }
    >
      <PublicEnquiryContent />
    </Suspense>
  );
}
