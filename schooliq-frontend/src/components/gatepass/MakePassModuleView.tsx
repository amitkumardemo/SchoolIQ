/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  Search,
  Send,
  CheckCircle2,
  Printer,
  RotateCcw,
  UserCheck,
  Smartphone,
  ShieldCheck,
  GraduationCap,
  Users,
  ChevronsRight,
  Monitor,
  User,
  AlertTriangle,
  Download,
} from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { resolveMediaSrc } from "@/lib/studentMappers";
import { ThermalGatePassReceipt } from "./ThermalGatePassReceipt";

interface LookupStudent {
  id: string;
  studentId: string;
  admissionNo: string;
  name: string;
  className: string;
  sectionName: string;
  classOrDepartment: string;
  fatherName: string;
  motherName: string;
  photoUrl: string;
  hasMobile: boolean;
  maskedMobile: string;
}

interface LookupStaff {
  id: string;
  staffMembershipId: string;
  staffCode: string;
  name: string;
  department: string;
  designation: string;
  photoUrl: string;
  hasMobile: boolean;
  maskedMobile: string;
}

interface DriverOption {
  busId: string;
  vehicleNo: string;
  driverName: string;
  driverPhone: string;
  label: string;
}

export const MakePassModuleView: React.FC = () => {
  const { toast } = useToast();

  const [school, setSchool] = useState<any>({
    name: "Shree Ram Public School",
    tagline: "Smart ERP & Gate Pass System",
    affiliationBoard: "CBSE, New Delhi",
  });
  const [category, setCategory] = useState<"STUDENT" | "STAFF">("STUDENT");
  const [search, setSearch] = useState("");
  const [searching, setSearching] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [studentResults, setStudentResults] = useState<LookupStudent[]>([]);
  const [staffResults, setStaffResults] = useState<LookupStaff[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<LookupStudent | null>(null);
  const [selectedStaff, setSelectedStaff] = useState<LookupStaff | null>(null);

  const [purposes, setPurposes] = useState<Array<{ id: string; label: string }>>([]);
  const [drivers, setDrivers] = useState<DriverOption[]>([]);

  // Form Fields
  const [purpose, setPurpose] = useState("Medical Visit");
  const [requestDate, setRequestDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [requestTime, setRequestTime] = useState(() => new Date().toTimeString().slice(0, 5));
  const [busId, setBusId] = useState("");
  const [reason, setReason] = useState("");
  const [withoutOtp, setWithoutOtp] = useState(false);

  // OTP State
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpSessionId, setOtpSessionId] = useState("");
  const [maskedMobile, setMaskedMobile] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpError, setOtpError] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [providerWarning, setProviderWarning] = useState("");

  // Generated Pass & Preview
  const [submitting, setSubmitting] = useState(false);
  const [generatedPass, setGeneratedPass] = useState<any | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [showThermalPrint, setShowThermalPrint] = useState(false);

  const activeStep = generatedPass
    ? 4
    : otpVerified || withoutOtp
      ? 3
      : selectedStudent || selectedStaff
        ? 2
        : 1;

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const loadMeta = useCallback(async () => {
    try {
      const [dashRes, lookRes] = await Promise.all([
        fetch("/api/school/gatepass/dashboard", { cache: "no-store" }),
        fetch(`/api/school/gatepass/lookup?type=${category}&q=`, { cache: "no-store" }),
      ]);
      const dashJson = await dashRes.json().catch(() => ({}));
      const lookJson = await lookRes.json().catch(() => ({}));
      if (dashJson?.school) setSchool(dashJson.school);
      const loadedPurposes = Array.isArray(lookJson?.purposes)
        ? lookJson.purposes
        : Array.isArray(dashJson?.purposes)
          ? dashJson.purposes
          : [];
      if (loadedPurposes.length > 0) {
        setPurposes(loadedPurposes);
        if (!purpose) setPurpose(loadedPurposes[0].label);
      }
      if (Array.isArray(lookJson?.drivers)) setDrivers(lookJson.drivers);
    } catch {
      // handled gracefully
    }
  }, [category, purpose]);

  useEffect(() => {
    void loadMeta();
  }, [loadMeta]);

  const loadLookup = useCallback(async (cat: "STUDENT" | "STAFF", q: string) => {
    const trimmed = q.trim();
    if (!trimmed) {
      setStudentResults([]);
      setStaffResults([]);
      setLookupError("");
      return;
    }
    setSearching(true);
    setLookupError("");
    try {
      const lookRes = await fetch(
        `/api/school/gatepass/lookup?type=${cat}&q=${encodeURIComponent(trimmed)}`,
        { cache: "no-store" }
      );
      const lookJson = await lookRes.json().catch(() => ({}));
      if (!lookRes.ok) {
        setLookupError(lookJson?.message || lookJson?.error || `Lookup failed (HTTP ${lookRes.status})`);
      }
      if (cat === "STUDENT") {
        setStudentResults(Array.isArray(lookJson?.items) ? lookJson.items : []);
      } else {
        setStaffResults(Array.isArray(lookJson?.items) ? lookJson.items : []);
      }
    } finally {
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void loadLookup(category, search), 250);
    return () => clearTimeout(t);
  }, [category, search, loadLookup]);

  const previewPassNo = generatedPass?.passNo || "GP-PREVIEW";
  const qrPayload = generatedPass?.qrToken || previewPassNo;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrPayload, {
      width: 220,
      margin: 1,
      color: { dark: "#06345C", light: "#FFFFFF" },
      errorCorrectionLevel: "M",
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [qrPayload]);

  const resetForm = () => {
    setSelectedStudent(null);
    setSelectedStaff(null);
    setSearch("");
    setReason("");
    setBusId("");
    setOtpSessionId("");
    setMaskedMobile("");
    setOtpInput("");
    setOtpVerified(false);
    setOtpError("");
    setWithoutOtp(false);
    setGeneratedPass(null);
    setShowThermalPrint(false);
    setProviderWarning("");
  };

  const handleSelectStudent = (s: LookupStudent) => {
    setSelectedStudent(s);
    setSelectedStaff(null);
    setMaskedMobile(s.maskedMobile);
    setOtpSessionId("");
    setOtpVerified(false);
    setOtpInput("");
    setOtpError("");
    setGeneratedPass(null);
    setSearch("");
    setStudentResults([]);
  };

  const handleSelectStaff = (st: LookupStaff) => {
    setSelectedStaff(st);
    setSelectedStudent(null);
    setMaskedMobile(st.maskedMobile);
    setOtpSessionId("");
    setOtpVerified(false);
    setOtpInput("");
    setOtpError("");
    setGeneratedPass(null);
    setSearch("");
    setStaffResults([]);
  };

  const handleSendOtp = async () => {
    if (category === "STUDENT" && !selectedStudent) {
      toast({ title: "Select Student", description: "Please select a student first.", variant: "danger" });
      return;
    }
    if (category === "STAFF" && !selectedStaff) {
      toast({ title: "Select Staff", description: "Please select a staff member first.", variant: "danger" });
      return;
    }
    setSendingOtp(true);
    setProviderWarning("");
    try {
      const res = await fetch("/api/school/gatepass/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          studentId: selectedStudent?.studentId,
          staffMembershipId: selectedStaff?.staffMembershipId,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (json?.otpSessionId) setOtpSessionId(json.otpSessionId);
      if (json?.maskedMobile) setMaskedMobile(json.maskedMobile);
      if (json?.cooldownSeconds) setCooldown(json.cooldownSeconds);

      if (!res.ok || !json?.smsDispatched) {
        setProviderWarning(json?.message || "SMS OTP could not be dispatched.");
        toast({
          title: "OTP Delivery Issue",
          description: json?.message || "Check SMS configuration or use Emergency override.",
          variant: "danger",
        });
        return;
      }

      toast({ title: "OTP Sent", description: `6-digit OTP sent to ${json.maskedMobile}`, variant: "success" });
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async (codeOverride?: string) => {
    const code = (codeOverride ?? otpInput).trim();
    if (!otpSessionId || code.length !== 6) {
      const msg = !otpSessionId ? "Please click Send OTP first." : "Enter the 6-digit OTP.";
      setOtpError(msg);
      toast({ title: "Invalid OTP", description: msg, variant: "danger" });
      return;
    }
    setVerifyingOtp(true);
    setOtpError("");
    try {
      const res = await fetch("/api/school/gatepass/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ otpSessionId, otp: code }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Incorrect OTP.");
      }
      setOtpVerified(true);
      setOtpError("");
      toast({ title: "OTP Verified", description: "Mobile verification successful.", variant: "success" });
    } catch (err: any) {
      setOtpError(err.message || "Incorrect OTP.");
      toast({ title: "Verification Failed", description: err.message, variant: "danger" });
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleGeneratePass = async () => {
    if (submitting) return;
    if (category === "STUDENT" && !selectedStudent) {
      toast({ title: "Missing Student", description: "Select a student first.", variant: "danger" });
      return;
    }
    if (category === "STAFF" && !selectedStaff) {
      toast({ title: "Missing Staff", description: "Select a staff member first.", variant: "danger" });
      return;
    }
    if (!reason.trim()) {
      toast({ title: "Reason Required", description: "Please enter Reason for Departure.", variant: "danger" });
      return;
    }
    if (!otpVerified && !withoutOtp) {
      toast({ title: "OTP Required", description: "Verify OTP or select Emergency override.", variant: "danger" });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/school/gatepass", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          studentId: selectedStudent?.studentId,
          staffMembershipId: selectedStaff?.staffMembershipId,
          staffCode: selectedStaff?.staffCode,
          purpose,
          reason: reason.trim(),
          requestDate,
          requestTime,
          busId: busId || undefined,
          approvalPolicy: "DIRECT",
          withoutOtp,
          otpSessionId: otpSessionId || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Failed to generate Gate Pass.");
      }
      setGeneratedPass({ ...json.pass, qrToken: json.qrToken });
      setShowThermalPrint(true);
      toast({
        title: "Gate Pass Generated Successfully!",
        description: `Pass ID: ${json.pass.passNo}`,
        variant: "success",
      });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "danger" });
    } finally {
      setSubmitting(false);
    }
  };

  const selectedDriver = drivers.find((d) => d.busId === busId);
  const logoSrc = resolveMediaSrc(school.logoUrl);
  const personPhoto = resolveMediaSrc(
    generatedPass?.photoUrl || selectedStudent?.photoUrl || selectedStaff?.photoUrl
  );
  const personName =
    generatedPass?.personName ||
    (category === "STUDENT" ? selectedStudent?.name : selectedStaff?.name) ||
    "Select Student / Staff";
  const personCode =
    generatedPass?.personCode ||
    (category === "STUDENT" ? selectedStudent?.admissionNo : selectedStaff?.staffCode) ||
    "—";
  const personClass =
    generatedPass?.classOrDepartment ||
    (category === "STUDENT" ? selectedStudent?.classOrDepartment : selectedStaff?.designation) ||
    "—";

  return (
    <div className="space-y-4 text-xs pb-8">
      {/* Top Bar: Squircle Stepper matching Reference */}
      <div className="rounded-2xl bg-gradient-to-r from-[#F4FAFF] via-[#FFFFFF] to-[#ECFDF5] border border-[#D5E2F5] px-5 py-3.5 shadow-sm print:hidden">
        <div className="flex items-center justify-between gap-2 overflow-x-auto">
          {[
            {
              step: 1,
              label: "Gate Counter",
              icon: User,
              completed: Boolean(selectedStudent || selectedStaff),
            },
            {
              step: 2,
              label: "Enter ID",
              icon: Monitor,
              completed: Boolean(selectedStudent || selectedStaff),
            },
            {
              step: 3,
              label: "Verify OTP",
              icon: Smartphone,
              completed: Boolean(otpVerified || withoutOtp),
            },
            {
              step: 4,
              label: "Print & Exit",
              icon: Printer,
              completed: Boolean(generatedPass),
            },
          ].map((s, idx) => {
            const Icon = s.icon;
            const isCurrent = !s.completed && activeStep === s.step;
            return (
              <React.Fragment key={s.step}>
                <div className="flex flex-col items-center gap-1 shrink-0">
                  <div
                    className={`relative h-12 w-12 rounded-2xl flex items-center justify-center transition-all duration-300 shadow-xs ${
                      s.completed
                        ? "bg-[#13A34A] text-white scale-105 shadow-md"
                        : isCurrent
                          ? "bg-[#F59E0B] text-white animate-pulse shadow-md"
                          : "bg-white border-2 border-[#99E2EC] text-[#087E91]"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    <span
                      className={`absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full text-[10px] font-extrabold flex items-center justify-center border-2 border-white shadow-xs ${
                        s.completed
                          ? "bg-[#13A34A] text-white"
                          : isCurrent
                            ? "bg-[#06345C] text-white"
                            : "bg-[#087E91] text-white"
                      }`}
                    >
                      {s.completed ? <CheckCircle2 className="h-3 w-3" /> : s.step}
                    </span>
                  </div>
                  <span
                    className={`text-[10.5px] font-bold ${
                      s.completed
                        ? "text-[#13A34A]"
                        : isCurrent
                          ? "text-[#D97706]"
                          : "text-[#52627A]"
                    }`}
                  >
                    {s.label}
                  </span>
                </div>

                {idx < 4 && (
                  <div className="flex items-center flex-1 min-w-[28px] px-1">
                    <div
                      className={`h-[2px] flex-1 transition-colors duration-300 ${
                        s.completed ? "bg-[#13A34A]/60" : "bg-[#D5E2F5]"
                      }`}
                    />
                    <ChevronsRight
                      className={`h-4 w-4 mx-1 shrink-0 transition-colors duration-300 ${
                        s.completed ? "text-[#13A34A]" : "text-[#0878D1]"
                      }`}
                    />
                    <div
                      className={`h-[2px] flex-1 transition-colors duration-300 ${
                        s.completed ? "bg-[#13A34A]/60" : "bg-[#D5E2F5]"
                      }`}
                    />
                  </div>
                )}
              </React.Fragment>
            );
          })}

          <div className="flex flex-col items-center gap-1 shrink-0">
            <div
              className={`h-12 w-12 rounded-full border-2 flex items-center justify-center transition-all duration-500 ${
                generatedPass
                  ? "bg-[#13A34A] border-[#13A34A] text-white scale-110 shadow-md animate-bounce"
                  : "bg-[#E8F9EE] border-[#13A34A]/45 text-[#13A34A]"
              }`}
            >
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <span className="text-[10.5px] font-extrabold text-[#13A34A]">Safe Exit</span>
          </div>
        </div>
      </div>

      {/* Main 2-Column Split matching uploaded image */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT: Create Gate Pass (7 cols) */}
        <div className="xl:col-span-7 space-y-3 print:hidden">
          <div className="rounded-2xl bg-white border border-[#D5E2F5] shadow-sm overflow-hidden">
            <div className="bg-[#06345C] text-white px-4 py-2.5 font-extrabold text-sm flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-sky-200" />
              <span>Create Gate Pass</span>
            </div>

            <div className="p-4 space-y-3.5">
              {/* Student / Staff Toggle */}
              <div className="grid grid-cols-2 max-w-xs rounded-xl border border-[#D5E2F5] bg-[#F8FBFF] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setCategory("STUDENT");
                    resetForm();
                  }}
                  className={`cursor-pointer inline-flex items-center justify-center gap-1.5 py-2 rounded-lg font-bold ${
                    category === "STUDENT" ? "bg-[#0878D1] text-white shadow-xs" : "text-[#52627A]"
                  }`}
                >
                  <GraduationCap className="h-4 w-4" />
                  <span>Student</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCategory("STAFF");
                    resetForm();
                  }}
                  className={`cursor-pointer inline-flex items-center justify-center gap-1.5 py-2 rounded-lg font-bold ${
                    category === "STAFF" ? "bg-[#0878D1] text-white shadow-xs" : "text-[#52627A]"
                  }`}
                >
                  <Users className="h-4 w-4" />
                  <span>Staff</span>
                </button>
              </div>

              {/* 2-Column Inner Grid: Search+Details (Left) | Form Fields (Right) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                {/* Inner Left */}
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <label className="block font-bold text-[#101B36]">
                      {category === "STUDENT"
                        ? "Admission No. / Search Student"
                        : "Staff ID / Search Staff"}
                    </label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder={
                            category === "STUDENT"
                              ? "Enter Admission No. or Name..."
                              : "Enter EMP-0001 or Staff Name..."
                          }
                          className="w-full h-9 pl-8 pr-3 rounded-lg border border-[#D5E2F5] bg-white outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => void loadLookup(category, search)}
                        className="cursor-pointer px-4 h-9 rounded-lg bg-[#0878D1] hover:bg-[#06345C] text-white font-bold"
                      >
                        Find
                      </button>
                    </div>

                    {search.trim().length > 0 && (
                      <div className="max-h-36 overflow-y-auto rounded-xl border border-[#D5E2F5] divide-y divide-slate-100 bg-white">
                        {searching ? (
                          <div className="p-2.5 text-center text-slate-400">Searching...</div>
                        ) : lookupError ? (
                          <div className="p-2.5 text-center text-[#DC2626] font-bold">{lookupError}</div>
                        ) : category === "STUDENT" ? (
                          studentResults.length === 0 ? (
                            <div className="p-2.5 text-center text-slate-400">No matching students</div>
                          ) : (
                            studentResults.map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => handleSelectStudent(s)}
                                className="cursor-pointer w-full text-left px-3 py-2 flex justify-between hover:bg-[#EAF2FF]"
                              >
                                <span className="font-bold text-[#101B36]">
                                  {s.name}{" "}
                                  <span className="font-normal text-[#52627A]">
                                    ({s.admissionNo} · {s.classOrDepartment})
                                  </span>
                                </span>
                                <span className="text-[10px] font-bold text-[#087E91]">
                                  {s.maskedMobile || "No mobile"}
                                </span>
                              </button>
                            ))
                          )
                        ) : staffResults.length === 0 ? (
                          <div className="p-2.5 text-center text-slate-400">No matching staff</div>
                        ) : (
                          staffResults.map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => handleSelectStaff(st)}
                              className="cursor-pointer w-full text-left px-3 py-2 flex justify-between hover:bg-[#EAF2FF]"
                            >
                              <span className="font-bold text-[#101B36]">
                                {st.name}{" "}
                                <span className="font-normal text-[#52627A]">
                                  ({st.staffCode} · {st.designation})
                                </span>
                              </span>
                              <span className="text-[10px] font-bold text-[#087E91]">
                                {st.maskedMobile || "No mobile"}
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>

                  {/* Read-Only Details Card */}
                  <div className="rounded-xl border border-[#D5E2F5] bg-[#F8FBFF] p-3 space-y-2.5">
                    <div className="flex items-center gap-1.5 font-extrabold text-[#06345C]">
                      <UserCheck className="h-3.5 w-3.5 text-[#0878D1]" />
                      <span>
                        {category === "STUDENT"
                          ? "Student Details (Read Only)"
                          : "Staff Details (Read Only)"}
                      </span>
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="h-18 w-14 rounded-lg border border-[#D5E2F5] bg-white overflow-hidden shrink-0 flex items-center justify-center">
                        {personPhoto ? (
                          <img src={personPhoto} alt={personName} className="h-full w-full object-cover" />
                        ) : (
                          <User className="h-6 w-6 text-slate-300" />
                        )}
                      </div>
                      <div className="text-[11px] space-y-1 text-[#101B36]">
                        <div>
                          <strong>Name :</strong> {personName}
                        </div>
                        {category === "STUDENT" && (
                          <div>
                            <strong>Father Name :</strong> {selectedStudent?.fatherName || "—"}
                          </div>
                        )}
                        <div>
                          <strong>Mobile :</strong> {maskedMobile || "—"}
                        </div>
                        <div>
                          <strong>{category === "STUDENT" ? "Class | Adm. No. :" : "Dept | Staff ID :"}</strong>{" "}
                          {personClass} | {personCode}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Inner Right */}
                <div className="space-y-2.5">
                  <div>
                    <label className="block font-bold text-[#101B36] mb-1">Purpose *</label>
                    <select
                      value={purpose}
                      onChange={(e) => setPurpose(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-[#D5E2F5] bg-white"
                    >
                      {purposes.map((p) => (
                        <option key={p.id} value={p.label}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-[#101B36] mb-1">
                      Request Date &amp; Time *
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="date"
                        value={requestDate}
                        onChange={(e) => setRequestDate(e.target.value)}
                        className="w-full h-9 px-2 rounded-lg border border-[#D5E2F5] bg-white"
                      />
                      <input
                        type="time"
                        value={requestTime}
                        onChange={(e) => setRequestTime(e.target.value)}
                        className="w-full h-9 px-2 rounded-lg border border-[#D5E2F5] bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-[#101B36] mb-1">
                      MyBus Driver (for Driver Notification)
                    </label>
                    <select
                      value={busId}
                      onChange={(e) => setBusId(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-[#D5E2F5] bg-white"
                    >
                      <option value="">No Bus / Parent Pickup</option>
                      {drivers.map((d) => (
                        <option key={d.busId} value={d.busId}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-[#101B36] mb-1">
                      Reason for Departure *
                    </label>
                    <textarea
                      rows={2}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Visit to City Hospital for medical checkup..."
                      className="w-full p-2 rounded-lg border border-[#D5E2F5] bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Bottom Light-Blue OTP Verification Box */}
              <div className="rounded-xl bg-[#EAF2FF] border border-[#D5E2F5] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-lg bg-white border border-[#D5E2F5] text-[#06345C] flex items-center justify-center">
                      <Smartphone className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-[11px] font-bold text-[#52627A]">
                        {category === "STUDENT"
                          ? "Send OTP to Parent Mobile Number"
                          : "Send OTP to Staff Mobile Number"}
                      </div>
                      <div className="text-sm font-extrabold text-[#101B36]">
                        {maskedMobile || "Select student/staff first"}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={sendingOtp || cooldown > 0 || withoutOtp}
                    onClick={() => void handleSendOtp()}
                    className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0878D1] hover:bg-[#06345C] disabled:opacity-50 text-white font-bold shadow-xs"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>
                      {sendingOtp ? "Sending..." : cooldown > 0 ? `Resend (${cooldown}s)` : "Send OTP"}
                    </span>
                  </button>
                </div>

                {providerWarning && (
                  <div className="flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 p-2 text-amber-900 text-[11px]">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                    <span>{providerWarning}</span>
                  </div>
                )}

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#101B36]">Enter OTP</span>
                    <label className="flex items-center gap-1.5 text-[10.5px] font-semibold text-[#52627A] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={withoutOtp}
                        onChange={(e) => setWithoutOtp(e.target.checked)}
                      />
                      <span>Emergency / Without OTP</span>
                    </label>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      disabled={otpVerified || withoutOtp}
                      value={otpInput}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
                        setOtpInput(digits);
                        setOtpError("");
                        if (digits.length === 6 && otpSessionId && !verifyingOtp && !otpVerified) {
                          void handleVerifyOtp(digits);
                        }
                      }}
                      placeholder="4 8 2 9 3 1"
                      className="flex-1 h-10 px-3 rounded-lg border border-[#D5E2F5] bg-white font-extrabold tracking-[0.35em] text-sm"
                    />
                    <button
                      type="button"
                      disabled={verifyingOtp || otpVerified || withoutOtp || otpInput.length !== 6}
                      onClick={() => void handleVerifyOtp()}
                      className="cursor-pointer inline-flex items-center gap-1.5 px-5 h-10 rounded-lg bg-[#087E91] hover:bg-[#06345C] disabled:opacity-50 text-white font-bold shadow-xs"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{otpVerified ? "OTP Verified" : verifyingOtp ? "Checking..." : "Verify OTP"}</span>
                    </button>
                  </div>
                  {otpError && <div className="text-[11px] font-bold text-[#DC2626]">{otpError}</div>}
                </div>
              </div>
              {generatedPass ? (
                <div className="rounded-xl bg-[#E8F9EE] border border-[#13A34A]/35 px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-[#13A34A]">
                    <CheckCircle2 className="h-5 w-5 shrink-0" />
                    <div>
                      <div className="font-extrabold text-xs text-[#101B36]">
                        Gate Pass Generated Successfully!
                      </div>
                      <div className="text-[11px] font-bold text-[#52627A]">
                        Pass ID: {generatedPass.passNo}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleGeneratePass()}
                  className="cursor-pointer w-full py-3 rounded-xl bg-[#13A34A] hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold text-sm shadow-sm flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>
                    {submitting
                      ? "Generating Gate Pass..."
                      : "Generate & Save Gate Pass (with QR Token)"}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT: 80mm Thermal Gate Pass Preview -> Original Gate Pass on Generate (5 cols) */}
        <div className="xl:col-span-5 space-y-3">
          <div className="rounded-2xl bg-white border border-[#D5E2F5] shadow-sm overflow-hidden">
            <div className="bg-[#06345C] text-white px-4 py-2.5 font-extrabold text-sm flex items-center justify-between print:hidden">
              <span className="flex items-center gap-2">
                <Printer className="h-4 w-4 text-sky-200" />
                <span>
                  {generatedPass
                    ? `Original Gate Pass — ${generatedPass.passNo}`
                    : "Gate Pass Preview"}
                </span>
              </span>
              {generatedPass && (
                <span className="px-2 py-0.5 rounded-full bg-[#13A34A] text-white text-[10px] font-bold">
                  Valid for Exit
                </span>
              )}
            </div>

            <div className="p-3">
              <ThermalGatePassReceipt
                pass={{
                  passNo: previewPassNo,
                  personName,
                  className: personClass,
                  admissionNo: personCode,
                  passType: purpose,
                  passValidity: `${requestDate} ${requestTime}`,
                  requestedExitAt: requestTime,
                  reason: reason || "Early departure request.",
                  qrToken: generatedPass?.qrToken,
                }}
                school={school}
                showPrintButton={Boolean(generatedPass)}
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5 print:hidden">
            {!generatedPass && (
              <button
                type="button"
                disabled
                className="flex-1 py-2.5 rounded-xl bg-[#13A34A] opacity-45 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm"
              >
                <Printer className="h-4 w-4" />
                <span>Print Gate Pass</span>
              </button>
            )}
            <button
              type="button"
              onClick={resetForm}
              className={`cursor-pointer px-5 py-2.5 rounded-xl bg-white border border-[#D5E2F5] text-[#101B36] font-extrabold text-sm flex items-center justify-center gap-1.5 shadow-xs hover:bg-slate-50 ${
                generatedPass ? "w-full" : ""
              }`}
            >
              <RotateCcw className="h-4 w-4" />
              <span>{generatedPass ? "Make Another Gate Pass / Reset" : "Reset"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
