/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Eye,
  Plus,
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
  ArrowRight,
  Monitor,
  Footprints,
  Bus,
  AlertTriangle,
  Ticket,
  Clock,
} from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { resolveMediaSrc } from "@/lib/studentMappers";
import {
  OfficialGatePassPrint,
  OfficialPassPrintData,
  OfficialSchoolPrintMeta,
} from "./OfficialGatePassPrint";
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

const getSchoolDateStr = (d = new Date()): string =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);

const getSchoolTimeStr = (d = new Date()): string =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);

export const NewGatePassWizardView: React.FC = () => {
  const { toast } = useToast();

  const [school, setSchool] = useState<OfficialSchoolPrintMeta>({
    name: "Shree Ram Public School",
    affiliationBoard: "CBSE, New Delhi",
  });
  const [summary, setSummary] = useState({
    totalGenerated: 0,
    studentToday: 0,
    staffToday: 0,
    pendingCount: 0,
  });
  const [recentStudents, setRecentStudents] = useState<any[]>([]);
  const [recentStaff, setRecentStaff] = useState<any[]>([]);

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
  const [requestDate, setRequestDate] = useState(() => getSchoolDateStr());
  const [requestTime, setRequestTime] = useState(() => getSchoolTimeStr());
  const [busId, setBusId] = useState("");
  const [approvalPolicy, setApprovalPolicy] = useState<"DIRECT" | "ADMIN" | "PRINCIPAL" | "EMERGENCY">("DIRECT");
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

  // Generated Pass
  const [submitting, setSubmitting] = useState(false);
  const [generatedPass, setGeneratedPass] = useState<OfficialPassPrintData | null>(null);
  const [previewFormat, setPreviewFormat] = useState<"THERMAL" | "A4">("A4");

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
        fetch(`/api/school/gatepass/lookup?type=${category}&q=`, {
          cache: "no-store",
        }),
      ]);
      const dashJson = await dashRes.json().catch(() => ({}));
      const lookJson = await lookRes.json().catch(() => ({}));
      if (dashJson?.school) setSchool(dashJson.school);
      if (dashJson?.summary) setSummary(dashJson.summary);
      if (Array.isArray(dashJson?.recentStudents)) setRecentStudents(dashJson.recentStudents.slice(0, 5));
      if (Array.isArray(dashJson?.recentStaff)) setRecentStaff(dashJson.recentStaff.slice(0, 5));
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
      // handled on search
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

  const resetForm = () => {
    setSelectedStudent(null);
    setSelectedStaff(null);
    setReason("");
    setBusId("");
    setOtpSessionId("");
    setMaskedMobile("");
    setOtpInput("");
    setOtpVerified(false);
    setOtpError("");
    setWithoutOtp(false);
    setGeneratedPass(null);
    setPreviewFormat("A4");
    setProviderWarning("");
    setRequestDate(getSchoolDateStr());
    setRequestTime(getSchoolTimeStr());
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
          title: json?.providerConfigured === false ? "SMS Provider Not Configured" : "OTP Delivery Issue",
          description: json?.message || "Check SMS configuration or use Emergency policy.",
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
      const msg = !otpSessionId ? "Please click Send OTP first." : "Enter the 6-digit OTP received on mobile.";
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
        throw new Error(json?.message || "Incorrect OTP. Please try again.");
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
      toast({ title: "OTP Required", description: "Verify OTP or select Emergency policy.", variant: "danger" });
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
          approvalPolicy,
          withoutOtp,
          otpSessionId: otpSessionId || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Failed to generate Gate Pass.");
      }
      setGeneratedPass({
        ...json.pass,
        qrToken: json.qrToken,
      });
      setPreviewFormat("THERMAL");
      void loadMeta();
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

  const previewPass: OfficialPassPrintData = generatedPass || {
    id: "preview",
    passNo: "GP-PREVIEW",
    category,
    personName:
      category === "STUDENT"
        ? selectedStudent?.name || "Select Student"
        : selectedStaff?.name || "Select Staff",
    personCode:
      category === "STUDENT"
        ? selectedStudent?.admissionNo || "—"
        : selectedStaff?.staffCode || "—",
    classOrDepartment:
      category === "STUDENT"
        ? selectedStudent?.classOrDepartment || "—"
        : selectedStaff?.designation || "—",
    fatherName: selectedStudent?.fatherName || "",
    photoUrl: category === "STUDENT" ? selectedStudent?.photoUrl : selectedStaff?.photoUrl,
    maskedMobile,
    purpose,
    reason: reason || "Reason for departure will appear here.",
    requestDate,
    requestTime,
    driverName: selectedDriver?.driverName,
    busLabel: selectedDriver?.label,
    status: otpVerified || withoutOtp ? "APPROVED" : "PENDING_APPROVAL",
  };

  return (
    <div className="space-y-4 text-xs pb-8">
      {/* Top Navy-Teal Banner matching Reference Image 1 */}
      <div className="rounded-2xl bg-gradient-to-r from-[#06345C] via-[#075985] to-[#087E91] text-white p-4 shadow-md flex flex-col xl:flex-row xl:items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3.5">
          {logoSrc ? (
            <img
              src={logoSrc}
              alt={school.name}
              className="h-14 w-14 rounded-xl bg-white p-1 object-contain shrink-0 shadow-sm"
            />
          ) : (
            <div className="h-14 w-14 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <ShieldCheck className="h-7 w-7 text-teal-200" />
            </div>
          )}
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight leading-tight">
              Gate Pass Generator
            </h1>
            <p className="text-xs text-sky-100 mt-0.5">
              Generate Gate Pass for Students &amp; Staff
            </p>
          </div>
        </div>

        {/* White 4 Summary Cards Pill */}
        <div className="bg-white text-[#101B36] rounded-xl px-4 py-2.5 shadow-sm grid grid-cols-2 sm:grid-cols-4 gap-4 shrink-0">
          {[
            { label: "Total Gate Pass Generated", val: summary.totalGenerated.toLocaleString(), icon: Ticket },
            { label: "Student Today", val: summary.studentToday, icon: GraduationCap },
            { label: "Staff Today", val: summary.staffToday, icon: Users },
            { label: "Pending", val: summary.pendingCount, icon: Clock },
          ].map((s, idx) => {
            const Icon = s.icon;
            return (
              <div key={s.label} className={`flex items-center gap-2.5 ${idx > 0 ? "sm:border-l sm:border-slate-200 sm:pl-4" : ""}`}>
                <div className="h-9 w-9 rounded-lg bg-[#EAF2FF] text-[#0878D1] flex items-center justify-center shrink-0">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-[10.5px] font-semibold text-[#52627A] leading-tight">{s.label}</div>
                  <div className="text-lg font-extrabold text-[#06345C] leading-tight">{s.val}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Split Screen: Left (Tabs + Recent Tables) & Right (4-Step Flow + Create + Preview) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT COLUMN (4 cols) */}
        <div className="xl:col-span-4 space-y-3 print:hidden">
          <div className="flex items-center gap-2">
            <Link
              href="/gatepass"
              title="View Gate Pass"
              aria-label="View Gate Pass"
              className="uiverse-pill-btn bg-white border border-[#D5E2F5] text-[#06345C] shadow-xs hover:bg-[#EAF2FF]"
            >
              <span className="uiverse-pill-icon"><Eye className="h-4 w-4 text-[#0878D1]" /></span>
              <span className="uiverse-pill-label">View Gate Pass</span>
            </Link>
            <span
              title="Make Pass"
              aria-label="Make Pass"
              className="uiverse-pill-btn bg-gradient-to-r from-[#087E91] to-[#06345C] text-white shadow-xs"
            >
              <span className="uiverse-pill-icon"><Plus className="h-4 w-4" /></span>
              <span className="uiverse-pill-label">Make Pass</span>
            </span>
          </div>

          {/* Recent Gate Pass (Students) */}
          <div className="rounded-2xl bg-white border border-[#D5E2F5] shadow-sm overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-[#D5E2F5] flex items-center justify-between bg-[#F8FBFF]">
              <span className="font-extrabold text-[#06345C] flex items-center gap-1.5">
                <GraduationCap className="h-4 w-4 text-[#0878D1]" />
                <span>Recent Gate Pass (Students)</span>
              </span>
              <Link href="/gatepass" className="text-[11px] font-bold text-[#0878D1] hover:underline">
                View All →
              </Link>
            </div>
            <table className="w-full text-left text-[11px]">
              <thead>
                <tr className="border-b border-[#D5E2F5] text-[#52627A] bg-[#F8FBFF]">
                  <th className="py-2 px-2.5">Date &amp; Time</th>
                  <th className="py-2 px-1.5">Name</th>
                  <th className="py-2 px-1.5">Adm No.</th>
                  <th className="py-2 px-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentStudents.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-4 text-center text-slate-400">No passes yet</td>
                  </tr>
                ) : (
                  recentStudents.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2 px-2.5 text-[10px] text-[#52627A] whitespace-nowrap">
                        <div>{r.requestDate}</div>
                        <div>{r.requestTime}</div>
                      </td>
                      <td className="py-2 px-1.5 font-bold text-[#101B36]">{r.personName}</td>
                      <td className="py-2 px-1.5 text-[#52627A]">{r.personCode || "—"}</td>
                      <td className="py-2 px-2 text-right">
                        <span className="px-2 py-0.5 rounded-full bg-[#E8F9EE] text-[#13A34A] font-bold text-[10px]">
                          ✓ {r.status === "APPROVED" ? "Valid" : r.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Recent Gate Pass (Staff) */}
          <div className="rounded-2xl bg-white border border-[#D5E2F5] shadow-sm overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-[#D5E2F5] flex items-center justify-between bg-[#F8FBFF]">
              <span className="font-extrabold text-[#06345C] flex items-center gap-1.5">
                <Users className="h-4 w-4 text-[#087E91]" />
                <span>Recent Gate Pass (Staff)</span>
              </span>
              <Link href="/gatepass" className="text-[11px] font-bold text-[#0878D1] hover:underline">
                View All →
              </Link>
            </div>
            <table className="w-full text-left text-[11px]">
              <thead>
                <tr className="border-b border-[#D5E2F5] text-[#52627A] bg-[#F8FBFF]">
                  <th className="py-2 px-2.5">Date &amp; Time</th>
                  <th className="py-2 px-1.5">Name</th>
                  <th className="py-2 px-1.5">Staff ID</th>
                  <th className="py-2 px-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentStaff.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-4 text-center text-slate-400">No passes yet</td>
                  </tr>
                ) : (
                  recentStaff.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2 px-2.5 text-[10px] text-[#52627A] whitespace-nowrap">
                        <div>{r.requestDate}</div>
                        <div>{r.requestTime}</div>
                      </td>
                      <td className="py-2 px-1.5 font-bold text-[#101B36]">{r.personName}</td>
                      <td className="py-2 px-1.5 text-[#52627A]">{r.personCode || "—"}</td>
                      <td className="py-2 px-2 text-right">
                        <span className="px-2 py-0.5 rounded-full bg-[#E8F9EE] text-[#13A34A] font-bold text-[10px]">
                          ✓ {r.status === "APPROVED" ? "Valid" : r.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* RIGHT COLUMN (8 cols) */}
        <div className="xl:col-span-8 space-y-3">
          {/* Top Animated 4-Step Workflow */}
          <div className="rounded-2xl bg-white border border-[#D5E2F5] p-3.5 shadow-sm print:hidden">
            <div className="text-xs font-extrabold text-[#06345C] mb-2.5">
              Gate Pass Flow - Simple 4 Steps
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 items-center">
              {[
                { step: 1, title: "Student/Staff goes to Gate Counter", icon: Footprints },
                { step: 2, title: "Enter Admission / Staff ID", icon: Monitor },
                { step: 3, title: "Verify OTP (Parent / Staff)", icon: Smartphone },
                { step: 4, title: "Print Gate Pass & Exit the Gate", icon: Printer },
              ].map((s) => {
                const Icon = s.icon;
                const isDone = activeStep >= s.step;
                return (
                  <div
                    key={s.step}
                    className={`rounded-xl border p-2 flex items-center gap-2 transition-all ${
                      isDone ? "bg-[#EAF2FF] border-[#0878D1]/40" : "bg-slate-50 border-slate-200"
                    }`}
                  >
                    <div
                      className={`h-7 w-7 rounded-full flex items-center justify-center shrink-0 text-white font-extrabold ${
                        activeStep === s.step ? "bg-[#0878D1] animate-pulse" : isDone ? "bg-[#06345C]" : "bg-slate-400"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="text-[10.5px] font-semibold text-[#101B36] leading-tight">
                      {s.title}
                    </div>
                    <ArrowRight className="h-3 w-3 text-[#0878D1] ml-auto hidden lg:block shrink-0" />
                  </div>
                );
              })}

              <div className="rounded-xl bg-[#E8F9EE] border border-[#13A34A]/40 text-[#13A34A] p-2.5 flex items-center justify-center gap-1.5 font-extrabold text-[11px]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Secure &amp; Safe Exit</span>
              </div>
            </div>
          </div>

          {/* Create Gate Pass + Gate Pass Preview Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Create Gate Pass Card */}
            <div className="lg:col-span-7 rounded-2xl bg-white border border-[#D5E2F5] shadow-sm overflow-hidden print:hidden">
              <div className="bg-[#06345C] text-white px-4 py-2.5 font-extrabold text-sm">
                Create Gate Pass
              </div>

              <div className="p-4 space-y-3.5">
                {/* Student / Staff Toggle */}
                <div className="inline-flex rounded-xl border border-[#D5E2F5] bg-[#F8FBFF] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setCategory("STUDENT");
                      resetForm();
                    }}
                    className={`cursor-pointer inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg font-bold ${
                      category === "STUDENT" ? "bg-[#0878D1] text-white" : "text-[#52627A]"
                    }`}
                  >
                    <GraduationCap className="h-3.5 w-3.5" />
                    <span>Student</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCategory("STAFF");
                      resetForm();
                    }}
                    className={`cursor-pointer inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg font-bold ${
                      category === "STAFF" ? "bg-[#0878D1] text-white" : "text-[#52627A]"
                    }`}
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>Staff</span>
                  </button>
                </div>

                {/* Search + Find Button */}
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
                            ? "Enter Admission No., Name or Class..."
                            : "Enter EMP-0001, Staff Name or Dept..."
                        }
                        className="w-full h-9 pl-8 pr-3 rounded-lg border border-[#D5E2F5] bg-white outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void loadLookup(category, search)}
                      title="Find"
                      aria-label="Find"
                      className="uiverse-pill-btn uiverse-pill-sm cursor-pointer bg-[#087E91] hover:bg-[#06345C] text-white text-xs"
                    >
                      <span className="uiverse-pill-icon">
                        <Search className="h-4 w-4" />
                      </span>
                      <span className="uiverse-pill-label">Find</span>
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
                                  (Adm: {s.admissionNo} · {s.classOrDepartment})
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
                {(selectedStudent || selectedStaff) && (
                  <div className="rounded-xl border border-[#D5E2F5] bg-[#F8FBFF] p-3 flex items-center gap-3">
                    <div className="h-16 w-14 rounded-lg border border-[#D5E2F5] bg-white overflow-hidden shrink-0 flex items-center justify-center">
                      {resolveMediaSrc(selectedStudent?.photoUrl || selectedStaff?.photoUrl) ? (
                        <img
                          src={resolveMediaSrc(selectedStudent?.photoUrl || selectedStaff?.photoUrl)!}
                          alt="Profile"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <UserCheck className="h-6 w-6 text-slate-400" />
                      )}
                    </div>
                    <div className="text-[11px] space-y-0.5 text-[#101B36]">
                      <div>
                        <strong>Name:</strong> {selectedStudent?.name || selectedStaff?.name}
                      </div>
                      {selectedStudent && (
                        <div>
                          <strong>Father Name:</strong> {selectedStudent.fatherName || "—"}
                        </div>
                      )}
                      <div>
                        <strong>Mobile:</strong> {maskedMobile || "Missing"}
                      </div>
                      <div>
                        <strong>{selectedStudent ? "Class | Adm. No:" : "Dept | Staff ID:"}</strong>{" "}
                        {selectedStudent
                          ? `${selectedStudent.classOrDepartment} | ${selectedStudent.admissionNo}`
                          : `${selectedStaff?.department} | ${selectedStaff?.staffCode}`}
                      </div>
                    </div>
                  </div>
                )}

                {/* Form Fields */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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

                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="block font-bold text-[#101B36] mb-1">Request Date *</label>
                      <input
                        type="date"
                        value={requestDate}
                        onChange={(e) => setRequestDate(e.target.value)}
                        className="w-full h-9 px-2 rounded-lg border border-[#D5E2F5] bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#101B36] mb-1">Time *</label>
                      <input
                        type="time"
                        value={requestTime}
                        onChange={(e) => setRequestTime(e.target.value)}
                        className="w-full h-9 px-2 rounded-lg border border-[#D5E2F5] bg-white"
                      />
                    </div>
                  </div>

                  {category === "STUDENT" && (
                    <div>
                      <label className="block font-bold text-[#101B36] mb-1">
                        <Bus className="h-3.5 w-3.5 inline mr-1 text-[#087E91]" />
                        MyBus Driver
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
                  )}

                  <div>
                    <label className="block font-bold text-[#101B36] mb-1">Approval Policy</label>
                    <select
                      value={approvalPolicy}
                      onChange={(e) => setApprovalPolicy(e.target.value as any)}
                      className="w-full h-9 px-2.5 rounded-lg border border-[#D5E2F5] bg-white"
                    >
                      <option value="DIRECT">Direct Approval</option>
                      <option value="ADMIN">Admin Approval</option>
                      <option value="PRINCIPAL">Principal Approval</option>
                      <option value="EMERGENCY">Emergency Pass</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block font-bold text-[#101B36] mb-1">
                      Reason for Departure *
                    </label>
                    <textarea
                      rows={2}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Enter reason for leaving school..."
                      className="w-full p-2.5 rounded-lg border border-[#D5E2F5] bg-white"
                    />
                  </div>
                </div>

                {/* OTP Verification Card (#EAF2FF) */}
                <div className="rounded-xl bg-[#EAF2FF] border border-[#D5E2F5] p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="h-9 w-9 rounded-lg bg-[#06345C] text-white flex items-center justify-center">
                        <Smartphone className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-[11px] font-bold text-[#101B36]">
                          {category === "STUDENT"
                            ? "Send OTP to Parent Mobile Number"
                            : "Send OTP to Staff Mobile Number"}
                        </div>
                        <div className="text-xs font-extrabold text-[#06345C]">
                          {maskedMobile || "Select student/staff first"}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={sendingOtp || cooldown > 0 || withoutOtp}
                      onClick={() => void handleSendOtp()}
                      title={sendingOtp ? "Sending..." : cooldown > 0 ? `Resend (${cooldown}s)` : "Send OTP"}
                      aria-label="Send OTP"
                      className="uiverse-pill-btn cursor-pointer bg-gradient-to-r from-[#2563EB] to-[#0878D1] hover:from-[#1D4ED8] hover:to-[#06345C] disabled:opacity-50 text-white text-xs"
                    >
                      <span className="uiverse-pill-icon">
                        <Send className="h-4 w-4" />
                      </span>
                      <span className="uiverse-pill-label">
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

                  <div className="flex flex-wrap items-center gap-2">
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
                      placeholder="Enter OTP"
                      className="h-9 w-36 px-3 rounded-lg border border-[#D5E2F5] bg-white font-extrabold tracking-widest text-center"
                    />
                    <button
                      type="button"
                      disabled={verifyingOtp || otpVerified || withoutOtp || otpInput.length !== 6}
                      onClick={() => void handleVerifyOtp()}
                      title={otpVerified ? "OTP Verified" : verifyingOtp ? "Checking..." : "Verify OTP"}
                      aria-label="Verify OTP"
                      className="uiverse-pill-btn uiverse-pill-sm cursor-pointer bg-gradient-to-r from-[#087E91] to-[#0D9488] hover:from-[#065F6E] hover:to-[#0F766E] disabled:opacity-45 text-white text-xs"
                    >
                      <span className="uiverse-pill-icon">
                        <CheckCircle2 className="h-4 w-4" />
                      </span>
                      <span className="uiverse-pill-label">
                        {otpVerified ? "OTP Verified" : verifyingOtp ? "Checking..." : "Verify OTP"}
                      </span>
                    </button>

                    {!generatedPass && (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleGeneratePass()}
                        title="Generate Gate Pass"
                        aria-label="Generate Gate Pass"
                        className="uiverse-pill-btn uiverse-pill-sm cursor-pointer bg-gradient-to-r from-[#16A34A] to-[#059669] hover:from-[#15803D] hover:to-[#047857] disabled:opacity-50 text-white text-xs"
                      >
                        <span className="uiverse-pill-icon">
                          <ShieldCheck className="h-4 w-4" />
                        </span>
                        <span className="uiverse-pill-label">
                          {submitting ? "Generating..." : "Generate Pass"}
                        </span>
                      </button>
                    )}

                    <label className="flex items-center gap-1.5 ml-auto text-[10.5px] font-semibold text-[#52627A] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={withoutOtp}
                        onChange={(e) => setWithoutOtp(e.target.checked)}
                      />
                      <span>Emergency / Without OTP</span>
                    </label>
                  </div>

                  {otpError && <div className="text-[11px] font-bold text-[#DC2626]">{otpError}</div>}
                </div>

                {/* Green Success Banner */}
                {generatedPass && (
                  <div className="rounded-xl bg-[#E8F9EE] border border-[#13A34A]/40 p-3 flex items-center gap-2.5 text-[#13A34A]">
                    <CheckCircle2 className="h-5 w-5 shrink-0" />
                    <div>
                      <div className="font-extrabold text-xs">Gate Pass Generated Successfully!</div>
                      <div className="text-[11px]">Pass ID: {generatedPass.passNo}</div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Gate Pass Preview Card */}
            <div className="lg:col-span-5 space-y-3">
              <div className="rounded-2xl bg-white border border-[#D5E2F5] shadow-sm overflow-hidden">
                <div className="bg-[#06345C] text-white px-4 py-2.5 flex items-center justify-between print:hidden">
                  <span className="font-extrabold text-sm">Gate Pass Preview</span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setPreviewFormat("THERMAL")}
                      className={`cursor-pointer px-2 py-0.5 rounded text-[10px] font-bold ${
                        previewFormat === "THERMAL" ? "bg-[#087E91] text-white" : "bg-white/15 text-white"
                      }`}
                    >
                      80mm
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewFormat("A4")}
                      className={`cursor-pointer px-2 py-0.5 rounded text-[10px] font-bold ${
                        previewFormat === "A4" ? "bg-[#0878D1] text-white" : "bg-white/15 text-white"
                      }`}
                    >
                      A4
                    </button>
                  </div>
                </div>

                <div className="p-3">
                  {previewFormat === "THERMAL" ? (
                    <ThermalGatePassReceipt
                      pass={{
                        passNo: previewPass.passNo,
                        personName: previewPass.personName,
                        className: previewPass.classOrDepartment,
                        admissionNo: previewPass.personCode,
                        passType: previewPass.purpose,
                        passValidity: `${previewPass.requestDate} ${previewPass.requestTime}`,
                        requestedExitAt: previewPass.requestTime,
                        reason: previewPass.reason,
                        qrToken: previewPass.qrToken,
                      }}
                      school={school}
                      showPrintButton={Boolean(generatedPass)}
                    />
                  ) : (
                    <OfficialGatePassPrint pass={previewPass} school={school} compact={!generatedPass} />
                  )}
                </div>
              </div>

              <div className="rounded-xl bg-white border border-[#D5E2F5] px-4 py-2.5 flex items-center justify-between gap-2 print:hidden">
                <span className="text-xs font-bold text-[#52627A]">Pass Actions</span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    disabled={!generatedPass}
                    onClick={() => window.print()}
                    title="Print Gate Pass"
                    aria-label="Print Gate Pass"
                    className="uiverse-pill-btn cursor-pointer bg-[#13A34A] hover:bg-emerald-700 disabled:opacity-40 text-white text-xs"
                  >
                    <span className="uiverse-pill-icon">
                      <Printer className="h-4 w-4" />
                    </span>
                    <span className="uiverse-pill-label">Print Gate Pass</span>
                  </button>
                  <button
                    type="button"
                    onClick={resetForm}
                    title="Reset Form"
                    aria-label="Reset Form"
                    className="uiverse-pill-btn cursor-pointer bg-rose-500 hover:bg-rose-600 text-white text-xs"
                  >
                    <span className="uiverse-pill-icon">
                      <RotateCcw className="h-4 w-4" />
                    </span>
                    <span className="uiverse-pill-label">Reset</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
