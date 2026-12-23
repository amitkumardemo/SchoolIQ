/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Loader2,
  Search,
  ShieldCheck,
  Send,
  KeyRound,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { resolveMediaSrc } from "@/lib/studentMappers";
import { getActiveAuthSession } from "@/services/masterAdminStore";
import {
  ThermalGatePassReceipt,
  ThermalPassData,
  ThermalSchoolMeta,
} from "./ThermalGatePassReceipt";

interface StudentOption {
  id: string;
  admissionNumber: string;
  name: string;
  className: string;
  sectionName: string;
  fatherName: string;
  motherName: string;
  fatherPhone?: string;
  motherPhone?: string;
  phone: string;
  photoUrl?: string;
}

interface BusOption {
  id: string;
  vehicleNo: string;
  driverName: string;
}

const VALIDITY_OPTIONS = [
  "Single day / one exit",
  "Weekly reusable pass",
  "Monthly reusable pass",
];

const PASS_TYPES = [
  "Early Leave",
  "Short Leave",
  "Medical",
  "Emergency",
  "Parent Request",
  "School Work",
  "Other",
];

const ACCOMPANYING_OPTIONS = ["Father", "Mother", "Guardian", "Self", "Teacher", "Other"];

export const NewGatePassWizardView: React.FC = () => {
  const { toast } = useToast();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [buses, setBuses] = useState<BusOption[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<StudentOption | null>(null);

  // Step 2: Departure details
  const [passValidity, setPassValidity] = useState(VALIDITY_OPTIONS[0]);
  const [passType, setPassType] = useState("Parent Request");
  const [requestedExitAt, setRequestedExitAt] = useState(() => {
    const now = new Date();
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
  });
  const [busId, setBusId] = useState("");
  const [accompanyingPerson, setAccompanyingPerson] = useState("Father");
  const [authorizedPersonName, setAuthorizedPersonName] = useState("");
  const [authorizedMobile, setAuthorizedMobile] = useState("");
  const [expectedReturn, setExpectedReturn] = useState("None");
  const [willReturnToCampus, setWillReturnToCampus] = useState(false);
  const [reason, setReason] = useState("");
  const [withoutOtp, setWithoutOtp] = useState(false);

  // Step 3: OTP verification
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [testOtpHint, setTestOtpHint] = useState("");

  // Step 4: Created Pass
  const [submitting, setSubmitting] = useState(false);
  const [createdPass, setCreatedPass] = useState<ThermalPassData | null>(null);
  const [createdPassId, setCreatedPassId] = useState<string>("");
  const [createdPassStatus, setCreatedPassStatus] = useState<string>("PENDING_APPROVAL");
  const [schoolMeta, setSchoolMeta] = useState<ThermalSchoolMeta>(() => {
    const t = getActiveAuthSession()?.tenant as Record<string, any> | undefined;
    return {
      name: t?.name || "SchoolIQ Campus",
      tagline: t?.tagline || "",
      address: [t?.city, t?.state].filter(Boolean).join(", "),
      affiliationBoard: t?.board || "CBSE",
      logoUrl: t?.logoUrl || t?.crestUrl || t?.logo || "",
    };
  });

  const loadInitial = useCallback(async () => {
    setLoadingStudents(true);
    try {
      const [stuRes, trRes] = await Promise.all([
        fetch("/api/school/students", { cache: "no-store" }),
        fetch("/api/school/transport/bootstrap", { cache: "no-store" }).catch(() => null),
      ]);
      const stuJson = stuRes.ok ? await stuRes.json().catch(() => ({})) : {};
      const list = Array.isArray(stuJson?.students) ? stuJson.students : [];
      setStudents(
        list.map((s: any) => {
          const guardians = Array.isArray(s.guardians) ? s.guardians : [];
          const primaryGuardian =
            guardians.find((g: any) => g?.isPrimary) || guardians[0];
          const father = guardians.find((g: any) =>
            String(g?.relation || "").toUpperCase().includes("FATHER")
          );
          const mother = guardians.find((g: any) =>
            String(g?.relation || "").toUpperCase().includes("MOTHER")
          );
          const fatherName = s.fatherName || father?.fullName || s.guardianName || "";
          const motherName = s.motherName || mother?.fullName || "";
          const fatherPhone = s.fatherPhone || father?.phone || "";
          const motherPhone = s.motherPhone || mother?.phone || "";
          const defaultPhone =
            fatherPhone ||
            motherPhone ||
            s.guardianPhone ||
            s.guardianMobile ||
            primaryGuardian?.phone ||
            s.phone ||
            s.mobile ||
            "";
          return {
            id: s.id,
            admissionNumber: s.admissionNumber || s.admissionNo || "",
            name: s.name || s.fullName || "",
            className: s.className || "",
            sectionName: s.sectionName || "",
            fatherName,
            motherName,
            fatherPhone,
            motherPhone,
            phone: defaultPhone,
            photoUrl: s.photoUrl || s.avatarUrl || "",
          };
        })
      );

      if (trRes && trRes.ok) {
        const trJson = await trRes.json().catch(() => ({}));
        setBuses(Array.isArray(trJson?.vehicles) ? trJson.vehicles : []);
      }
    } finally {
      setLoadingStudents(false);
    }
  }, []);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students.slice(0, 20);
    return students
      .filter((s) =>
        `${s.name} ${s.admissionNumber} ${s.fatherName} ${s.phone} ${s.className}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 25);
  }, [students, search]);

  const handleSelectStudent = (stu: StudentOption) => {
    setSelectedStudent(stu);
    if (accompanyingPerson === "Mother") {
      setAuthorizedPersonName(stu.motherName || stu.fatherName || "");
      setAuthorizedMobile(stu.motherPhone || stu.phone || "");
    } else if (accompanyingPerson === "Self") {
      setAuthorizedPersonName(stu.name || "");
      setAuthorizedMobile(stu.phone || "");
    } else {
      setAuthorizedPersonName(stu.fatherName || stu.motherName || "");
      setAuthorizedMobile(stu.fatherPhone || stu.phone || "");
    }
  };

  const handleAccompanyingChange = (val: string) => {
    setAccompanyingPerson(val);
    if (!selectedStudent) return;
    if (val === "Father") {
      setAuthorizedPersonName(selectedStudent.fatherName || "");
      setAuthorizedMobile(selectedStudent.fatherPhone || selectedStudent.phone || "");
    } else if (val === "Mother") {
      setAuthorizedPersonName(selectedStudent.motherName || "");
      setAuthorizedMobile(selectedStudent.motherPhone || selectedStudent.phone || "");
    } else if (val === "Self") {
      setAuthorizedPersonName(selectedStudent.name || "");
      setAuthorizedMobile(selectedStudent.phone || "");
    } else {
      setAuthorizedMobile(selectedStudent.phone || "");
    }
  };

  const submitGatePass = async (bypassOtp: boolean, otpIsVerified: boolean) => {
    if (!selectedStudent) return;
    setSubmitting(true);
    try {
      const selectedBus = buses.find((b) => b.id === busId);
      const res = await fetch("/api/school/gatepass", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: "STUDENT",
          studentId: selectedStudent.id,
          admissionNo: selectedStudent.admissionNumber,
          personName: selectedStudent.name,
          className: `${selectedStudent.className}${selectedStudent.sectionName ? `-${selectedStudent.sectionName}` : ""}`,
          fatherName: selectedStudent.fatherName,
          motherName: selectedStudent.motherName,
          photoUrl: selectedStudent.photoUrl,
          phone: selectedStudent.phone || authorizedMobile,
          passValidity,
          passType,
          requestedExitAt,
          busId: busId || undefined,
          busLabel: selectedBus ? `${selectedBus.vehicleNo} · ${selectedBus.driverName}` : undefined,
          driverName: selectedBus?.driverName,
          accompanyingPerson,
          authorizedPersonName,
          authorizedMobile,
          expectedReturn,
          willReturnToCampus,
          reason,
          withoutOtp: bypassOtp,
          otpVerified: otpIsVerified,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Failed to create gate pass.");
      }
      setCreatedPass(json.pass);
      setCreatedPassId(json.pass?.id || "");
      setCreatedPassStatus(json.pass?.status || "PENDING_APPROVAL");
      if (json.schoolMeta) setSchoolMeta(json.schoolMeta);
      setStep(4);
      toast({
        title: `Gate Pass ${json.pass?.passNo || ""} sent for approval!`,
        variant: "success",
      });
    } catch (err: any) {
      toast({ title: err?.message || "Could not create gate pass.", variant: "danger" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendOtp = async () => {
    const targetMobile = authorizedMobile || selectedStudent?.phone || "";
    if (!targetMobile.trim()) {
      toast({ title: "No registered mobile number found.", variant: "danger" });
      return;
    }
    setSendingOtp(true);
    setTestOtpHint("");
    try {
      const res = await fetch("/api/school/gatepass/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mobile: targetMobile,
          studentName: selectedStudent?.name || "Student",
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Could not send OTP.");
      }
      setOtpSent(true);
      if (json.testOtp) setTestOtpHint(json.testOtp);
      toast({ title: json.message || "OTP sent!", variant: "success" });
    } catch (err: any) {
      toast({ title: err?.message || "OTP sending failed.", variant: "danger" });
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtpAndCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetMobile = authorizedMobile || selectedStudent?.phone || "";
    if (!otpCode.trim()) {
      toast({ title: "Enter the 6-digit OTP.", variant: "danger" });
      return;
    }
    setVerifyingOtp(true);
    try {
      const res = await fetch("/api/school/gatepass/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile: targetMobile, otp: otpCode.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.verified) {
        throw new Error(json?.message || "Invalid OTP.");
      }
      await submitGatePass(false, true);
    } catch (err: any) {
      toast({ title: err?.message || "OTP verification failed.", variant: "danger" });
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleApproveNow = async () => {
    if (!createdPassId) return;
    const res = await fetch(
      `/api/school/gatepass/${encodeURIComponent(createdPassId)}/approve`,
      { method: "PATCH" }
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast({ title: json?.message || "Only Admin/Gate Operator can approve.", variant: "danger" });
      return;
    }
    setCreatedPassStatus("APPROVED");
    toast({ title: "Gate Pass Approved! Ready to print & scan.", variant: "success" });
  };

  const handleMarkExitNow = async () => {
    if (!createdPassId) return;
    const res = await fetch(
      `/api/school/gatepass/${encodeURIComponent(createdPassId)}/exit`,
      { method: "PATCH" }
    );
    if (res.ok) {
      toast({ title: "Student marked EXITED at gate!", variant: "success" });
    }
  };

  return (
    <div className="space-y-5 pb-12 text-xs">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 print:hidden">
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-wider text-blue-600">
            Campus Operations
          </p>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
            Create a gate pass
          </h1>
          <p className="text-xs text-slate-500">
            A verified departure begins with the right details.
          </p>
        </div>
        <Link
          href="/gatepass"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 self-start"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>All passes</span>
        </Link>
      </div>

      {/* 4-Step Progress Bar */}
      <div className="flex flex-wrap items-center gap-3 sm:gap-5 print:hidden">
        {[
          { num: 1, label: "Select student" },
          { num: 2, label: "Departure details" },
          { num: 3, label: "Parent verification" },
          { num: 4, label: "Approve & Print" },
        ].map((s) => {
          const isDone = step > s.num;
          const isActive = step === s.num;
          return (
            <div key={s.num} className="flex items-center gap-2">
              <span
                className={`h-6 w-6 rounded-full flex items-center justify-center text-[11px] font-extrabold ${
                  isDone
                    ? "bg-emerald-600 text-white"
                    : isActive
                      ? "bg-blue-600 text-white"
                      : "bg-slate-200 dark:bg-slate-800 text-slate-500"
                }`}
              >
                {isDone ? <Check className="h-3.5 w-3.5" /> : s.num}
              </span>
              <span
                className={`text-xs font-semibold ${
                  isActive
                    ? "text-slate-900 dark:text-white"
                    : "text-slate-400"
                }`}
              >
                {s.label}
              </span>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Main Step Card */}
        <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-2xs space-y-4">
          {step === 1 && (
            <>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Find your student
                </h2>
                <p className="text-[11px] text-slate-500">
                  Search by admission number, student name, father name or mobile.
                </p>
              </div>

              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Type admission no, student name, father name or phone..."
                  className="w-full h-10 pl-9 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {loadingStudents ? (
                <div className="py-10 flex justify-center">
                  <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                </div>
              ) : filteredStudents.length === 0 ? (
                <p className="py-8 text-center text-slate-400">
                  No matching active students found.
                </p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {filteredStudents.map((stu) => {
                    const isSelected = selectedStudent?.id === stu.id;
                    const photo = resolveMediaSrc(stu.photoUrl);
                    return (
                      <button
                        key={stu.id}
                        type="button"
                        onClick={() => handleSelectStudent(stu)}
                        className={`cursor-pointer w-full text-left p-2.5 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                          isSelected
                            ? "border-blue-600 bg-blue-50/70 dark:bg-blue-950/40"
                            : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {photo ? (
                            <img
                              src={photo}
                              alt={stu.name}
                              className="h-9 w-9 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="h-9 w-9 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center font-bold text-slate-700 dark:text-slate-200 shrink-0">
                              {stu.name.charAt(0)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 dark:text-white truncate">
                              {stu.name}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              Adm: {stu.admissionNumber} · {stu.className}
                              {stu.sectionName ? `-${stu.sectionName}` : ""} · S/D/o{" "}
                              {stu.fatherName || "-"} · {stu.phone || "No mobile"}
                            </p>
                          </div>
                        </div>
                        <span className="text-[11px] font-bold text-blue-600 shrink-0">
                          {isSelected ? "Selected" : "Select"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {selectedStudent && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {resolveMediaSrc(selectedStudent.photoUrl) && (
                      <img
                        src={resolveMediaSrc(selectedStudent.photoUrl)!}
                        alt={selectedStudent.name}
                        className="h-14 w-14 rounded-xl object-cover border border-slate-200"
                      />
                    )}
                    <div>
                      <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {selectedStudent.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {selectedStudent.admissionNumber} · {selectedStudent.className}
                        {selectedStudent.sectionName ? `-${selectedStudent.sectionName}` : ""}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Father: {selectedStudent.fatherName || "-"} · Mother:{" "}
                        {selectedStudent.motherName || "-"}
                      </p>
                      <p className="text-[11px] font-mono text-slate-600 dark:text-slate-300">
                        {selectedStudent.phone || "No registered mobile"}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    onClick={() => setStep(2)}
                    className="cursor-pointer bg-blue-600 hover:bg-blue-700 text-white font-bold px-5"
                  >
                    Continue to departure details &rarr;
                  </Button>
                </div>
              )}
            </>
          )}

          {step === 2 && selectedStudent && (
            <>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Departure details
                </h2>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="cursor-pointer text-[11px] font-bold text-blue-600 hover:underline"
                >
                  Change student
                </button>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                <div className="h-9 w-9 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold">
                  {selectedStudent.name.charAt(0)}
                </div>
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">{selectedStudent.name}</p>
                  <p className="text-[11px] text-slate-500">
                    {selectedStudent.className}
                    {selectedStudent.sectionName ? `-${selectedStudent.sectionName}` : ""} · Adm:{" "}
                    {selectedStudent.admissionNumber}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Pass validity
                  </label>
                  <select
                    value={passValidity}
                    onChange={(e) => setPassValidity(e.target.value)}
                    className="cursor-pointer w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
                  >
                    {VALIDITY_OPTIONS.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Gate pass type
                  </label>
                  <select
                    value={passType}
                    onChange={(e) => setPassType(e.target.value)}
                    className="cursor-pointer w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
                  >
                    {PASS_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Requested exit
                  </label>
                  <input
                    type="datetime-local"
                    value={requestedExitAt}
                    onChange={(e) => setRequestedExitAt(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Bus number (driver notification)
                  </label>
                  <select
                    value={busId}
                    onChange={(e) => setBusId(e.target.value)}
                    className="cursor-pointer w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
                  >
                    <option value="">No bus / do not notify a driver</option>
                    {buses.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.vehicleNo} · {b.driverName || "Driver"} · SMS/WhatsApp
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Accompanying person
                  </label>
                  <select
                    value={accompanyingPerson}
                    onChange={(e) => handleAccompanyingChange(e.target.value)}
                    className="cursor-pointer w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
                  >
                    {ACCOMPANYING_OPTIONS.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Authorized person&apos;s name
                  </label>
                  <input
                    type="text"
                    value={authorizedPersonName}
                    onChange={(e) => setAuthorizedPersonName(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Accompanying person&apos;s mobile
                  </label>
                  <input
                    type="text"
                    value={authorizedMobile}
                    onChange={(e) => setAuthorizedMobile(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Expected return
                  </label>
                  <input
                    type="text"
                    value={expectedReturn}
                    onChange={(e) => setExpectedReturn(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={willReturnToCampus}
                  onChange={(e) => setWillReturnToCampus(e.target.checked)}
                />
                <span>Student will return to campus</span>
              </label>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Reason for departure
                </label>
                <textarea
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Enter reason for leaving campus..."
                  className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={withoutOtp}
                  onChange={(e) => setWithoutOtp(e.target.checked)}
                />
                <span>Without OTP verification (Direct Admin Approval)</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setStep(1)} className="cursor-pointer">
                  Back
                </Button>
                <Button
                  type="button"
                  isLoading={submitting}
                  onClick={() => {
                    if (withoutOtp) {
                      void submitGatePass(true, true);
                    } else {
                      setStep(3);
                    }
                  }}
                  className="cursor-pointer bg-blue-600 hover:bg-blue-700 text-white font-bold"
                >
                  {withoutOtp ? "Approve & Print Gate Pass →" : "Proceed to OTP verification →"}
                </Button>
              </div>
            </>
          )}

          {step === 3 && selectedStudent && (
            <>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Parent verification (SMS OTP via apitxt)
              </h2>
              <p className="text-xs text-slate-500">
                Registered Parent Mobile:{" "}
                <strong className="font-mono text-slate-800 dark:text-slate-200">
                  {authorizedMobile || selectedStudent.phone || "Not available"}
                </strong>
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  isLoading={sendingOtp}
                  onClick={() => void handleSendOtp()}
                  className="cursor-pointer bg-[#081B4B] hover:bg-[#0f2766] text-white font-bold"
                  leftIcon={<Send className="h-3.5 w-3.5" />}
                >
                  {otpSent ? "Resend OTP" : "Send 6-Digit OTP"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  isLoading={submitting}
                  onClick={() => void submitGatePass(true, true)}
                  className="cursor-pointer border-amber-300 text-amber-700"
                >
                  Issue Without OTP (Admin Override)
                </Button>
              </div>

              {testOtpHint && (
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 font-mono text-xs">
                  Test OTP (APITXT_API_KEY not set in .env): <strong>{testOtpHint}</strong>
                </div>
              )}

              <form onSubmit={handleVerifyOtpAndCreate} className="space-y-3 pt-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Enter 6-Digit OTP
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="Enter 6-digit code..."
                    className="w-full sm:w-64 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm tracking-widest outline-none"
                  />
                </div>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setStep(2)} className="cursor-pointer">
                    Back
                  </Button>
                  <Button
                    type="submit"
                    isLoading={verifyingOtp || submitting}
                    className="cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                    leftIcon={<KeyRound className="h-3.5 w-3.5" />}
                  >
                    Verify OTP &amp; Approve Pass
                  </Button>
                </div>
              </form>
            </>
          )}

          {step === 4 && createdPass && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
                <div
                  className={`flex items-center gap-2 font-bold text-sm ${
                    createdPassStatus === "APPROVED" || createdPassStatus === "OUT"
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-amber-700 dark:text-amber-400"
                  }`}
                >
                  <CheckCircle2 className="h-5 w-5" />
                  <span>
                    {createdPassStatus === "APPROVED" || createdPassStatus === "OUT"
                      ? `Gate Pass Approved (${createdPass.passNo})`
                      : `Sent to Pending Approval (${createdPass.passNo})`}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {createdPassStatus === "PENDING_APPROVAL" && (
                    <Button
                      type="button"
                      onClick={() => void handleApproveNow()}
                      className="cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                    >
                      Approve Now (Admin)
                    </Button>
                  )}
                  {(createdPassStatus === "APPROVED" || createdPassStatus === "OUT") && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void handleMarkExitNow()}
                      className="cursor-pointer"
                    >
                      Mark Student Exited
                    </Button>
                  )}
                  <Link
                    href="/gatepass/pending"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
                  >
                    Pending Requests
                  </Link>
                  <Button
                    type="button"
                    onClick={() => {
                      setStep(1);
                      setSelectedStudent(null);
                      setCreatedPass(null);
                      setOtpCode("");
                      setOtpSent(false);
                    }}
                    className="cursor-pointer bg-[#081B4B] text-white font-bold"
                  >
                    + New Pass
                  </Button>
                </div>
              </div>

              {createdPassStatus === "APPROVED" || createdPassStatus === "OUT" ? (
                <ThermalGatePassReceipt pass={createdPass} school={schoolMeta} />
              ) : (
                <div className="p-5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 space-y-2">
                  <p className="font-bold text-sm">
                    Waiting for Administrator Approval
                  </p>
                  <p className="text-xs leading-relaxed">
                    Gate Pass <strong className="font-mono">{createdPass.passNo}</strong> is now in{" "}
                    <strong>Pending requests</strong>. Once approved by Principal / Admin / Gate
                    Operator, it can be printed on the 80mm thermal printer and scanned at the gate.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Safety Sidebar Card */}
        <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 print:hidden">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white">
            <ShieldCheck className="h-4.5 w-4.5 text-amber-500" />
            <span>Safety at every step</span>
          </div>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            Parent verification OTP is sent via <strong>apitxt.com</strong> to the mobile number
            registered in the student profile (or Admin can issue without OTP when parent is
            present).
          </p>
          <ul className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
            <li>• Select an active student.</li>
            <li>• Record departure, bus &amp; guardian details.</li>
            <li>• Complete parent OTP verification (or Admin bypass).</li>
            <li>• Print 80mm thermal pass (KP307-UEWB) with official QR.</li>
          </ul>
          <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-[11px] font-semibold text-blue-800 dark:text-blue-200">
            Only an approved, valid pass can be printed and used at the school gate.
          </div>
        </div>
      </div>
    </div>
  );
};
