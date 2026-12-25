"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, CheckCircle2, Clock, Copy, Eye, EyeOff, KeyRound, Loader2, Mail, Pencil, Power, Save, ScanLine, Send, ShieldCheck, UserPlus, X } from "lucide-react";

interface DutyRow {
  id: string;
  examId: string;
  classId: string;
  className: string;
  teacherId: string;
  teacherName: string;
  teacherEmail: string;
  teacherActive?: boolean;
  status: string;
  uploadedCount: number;
  totalStudents?: number;
  uploadedStudents?: number;
  boysCount?: number;
  girlsCount?: number;
  schoolCount?: number;
}

export default function OmrDutyManagerView() {
  const searchParams = useSearchParams();
  const initialExamId = searchParams?.get("examId") || "";
  const initialClassId = searchParams?.get("classId") || "";

  const [duties, setDuties] = useState<DutyRow[]>([]);
  const [exams, setExams] = useState<Array<{ id: string; title: string }>>([]);
  const [classes, setClasses] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);

  const [teacherName, setTeacherName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState("");
  const [examId, setExamId] = useState(initialExamId);
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>(
    initialClassId ? [initialClassId] : []
  );

  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingDutyId, setEditingDutyId] = useState<string | null>(null);
  const [editClassId, setEditClassId] = useState("");
  const [passwordModalTeacher, setPasswordModalTeacher] = useState<{ id: string; name: string } | null>(null);
  const [newTeacherPassword, setNewTeacherPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [createdCreds, setCreatedCreds] = useState<{
    teacherName: string;
    email: string;
    password: string;
    loginUrl: string;
    examTitle: string;
    classes: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  const loadData = React.useCallback(async () => {
    try {
      const [trackerResp, cfgResp] = await Promise.all([
        fetch("/api/examinations/omr-duties/tracker"),
        fetch("/api/examinations/omr/config"),
      ]);
      const trackerJson = await trackerResp.json();
      const cfgJson = await cfgResp.json();
      if (trackerResp.ok && trackerJson?.success) {
        setDuties(trackerJson.duties || []);
        if (Array.isArray(trackerJson.classes)) setClasses(trackerJson.classes);
      }
      if (cfgResp.ok && cfgJson?.success) {
        const ex = cfgJson.exams || [];
        setExams(ex);
        setExamId((prev) => prev || (ex.length > 0 ? ex[0].id : ""));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSendOtp = async () => {
    setErr(null);
    setMsg(null);
    setSendingOtp(true);
    try {
      const resp = await fetch("/api/examinations/omr-duties/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, teacherName }),
      });
      const json = await resp.json();
      if (!resp.ok || !json?.success) throw new Error(json?.message || json?.error || "Failed to send OTP");
      setOtpSent(true);
      setOtpVerified(false);
      setMsg(`🎉 Verification OTP sent to ${email}. Enter the 6-digit code below.`);
      playCelebration();
    } catch (e: unknown) {
      const m = e instanceof Error ? e.message : "Failed to send OTP";
      setErr(`${m} (Note: Email OTP is optional — you can assign the teacher directly below.)`);
    } finally {
      setSendingOtp(false);
    }
  };

  const playCelebration = () => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "triangle";
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(0.14, ctx.currentTime + i * 0.08);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.08 + 0.35);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(ctx.currentTime + i * 0.08);
          osc.stop(ctx.currentTime + i * 0.08 + 0.36);
        });
      }
    } catch {
      // Ignore audio errors
    }
  };

  const handleVerifyOtp = async () => {
    setErr(null);
    setMsg(null);
    setVerifyingOtp(true);
    try {
      const resp = await fetch("/api/examinations/omr-duties/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp }),
      });
      const json = await resp.json();
      if (!resp.ok || !json?.success) {
        throw new Error(json?.message || json?.error || "Invalid or expired OTP.");
      }
      setOtpVerified(true);
      setMsg("🎉 Email verified successfully!");
      playCelebration();
    } catch (e: unknown) {
      setOtpVerified(false);
      setErr(e instanceof Error ? e.message : "Invalid or expired OTP.");
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedClassIds.length === 0) {
      setErr("Please select at least one class.");
      return;
    }
    setErr(null);
    setMsg(null);
    setCreatedCreds(null);
    setSaving(true);
    try {
      const chosenClasses = classes.filter((c) => selectedClassIds.includes(c.id));
      const resp = await fetch("/api/examinations/omr-duties/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teacherName,
          email,
          password,
          otp: otpVerified ? otp : "",
          skipOtp: !otpVerified,
          examId,
          classes: chosenClasses.map((c) => ({ classId: c.id, className: c.name })),
        }),
      });
      const json = await resp.json();
      if (!resp.ok || !json?.success) throw new Error(json?.message || json?.error || "Assignment failed");
      setMsg(json.message || "Teacher assigned cleanly!");
      if (json.credentials) {
        setCreatedCreds(json.credentials);
      }
      setTeacherName("");
      setEmail("");
      setPassword("");
      setOtp("");
      setOtpSent(false);
      setOtpVerified(false);
      setSelectedClassIds([]);
      await loadData();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Assignment failed");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 pb-28 md:p-6 md:pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-[#253456] pb-3">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 md:text-2xl">
          OMR Duties
        </h1>
        <Link
          href="/examination/omr-scanner"
          title="Open OMR Hub"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#111B30] text-slate-700 dark:text-slate-200 hover:border-blue-400"
        >
          <ScanLine className="h-4 w-4" />
        </Link>
      </div>

      {err && <div className="rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/15 px-4 py-3 text-sm font-medium text-rose-700 dark:text-rose-300">{err}</div>}
      {msg && <div className="rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-300">{msg}</div>}

      {createdCreds ? (
        <div className="rounded-2xl border border-blue-200 dark:border-sky-500/30 bg-blue-50/70 dark:bg-sky-500/10 p-4 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-extrabold text-blue-900 dark:text-sky-200">
              Teacher Login Ready: {createdCreds.teacherName} ({createdCreds.classes})
            </span>
            <button
              type="button"
              title="Copy Login Details"
              aria-label="Copy Login Details"
              onClick={async () => {
                const txt = `*SchoolIQ OMR Duty Login*\nTeacher: ${createdCreds.teacherName}\nExam: ${createdCreds.examTitle}\nClass: ${createdCreds.classes}\nPortal: ${createdCreds.loginUrl}\nEmail: ${createdCreds.email}\nPassword: ${createdCreds.password}`;
                await navigator.clipboard.writeText(txt).catch(() => undefined);
                setCopiedCreds(true);
                setTimeout(() => setCopiedCreds(false), 1800);
              }}
              className="uiverse-pill-btn uiverse-pill-sm bg-blue-600 text-white hover:bg-blue-700"
            >
              <span className="uiverse-pill-icon">
                {copiedCreds ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              </span>
              <span className="uiverse-pill-label">
                {copiedCreds ? "Copied!" : "Copy Login Details"}
              </span>
            </button>
          </div>
          <div className="grid grid-cols-1 gap-1 text-slate-700 dark:text-slate-300 sm:grid-cols-3">
            <div><strong>Email:</strong> {createdCreds.email}</div>
            <div><strong>Password:</strong> {createdCreds.password}</div>
            <div className="truncate"><strong>URL:</strong> {createdCreds.loginUrl}</div>
          </div>
        </div>
      ) : null}

      <form onSubmit={handleAssign} className="space-y-6 rounded-2xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#111B30] p-6 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#253456] pb-3">
          <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
            <UserPlus className="h-5 w-5 text-blue-600 dark:text-sky-400" />
            <span>Add Teacher &amp; Assign Exam Class</span>
          </div>
          {otpVerified ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-500/20 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" /> Email Verified
            </span>
          ) : (
            <span className="rounded-full bg-slate-100 dark:bg-[#182542] px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              OTP Optional
            </span>
          )}
        </div>

        {/* Step 1: Teacher Credentials */}
        <div className="space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Step 1 · Teacher Details (Email OTP Optional)
          </div>
          <div className="grid gap-4 md:grid-cols-12">
            <input
              type="text"
              required
              placeholder="Teacher Name (e.g. Amit Kumar)"
              value={teacherName}
              onChange={(e) => setTeacherName(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none md:col-span-3"
            />
            <div className="flex gap-2 md:col-span-6">
              <input
                type="email"
                required
                placeholder="Teacher Email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setOtpSent(false);
                  setOtpVerified(false);
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              />
              <button
                type="button"
                title={otpSent ? "Resend OTP" : "Send OTP"}
                aria-label={otpSent ? "Resend OTP" : "Send OTP"}
                disabled={sendingOtp || !email}
                onClick={handleSendOtp}
                className="uiverse-pill-btn uiverse-pill-sm shrink-0 bg-slate-900 dark:bg-[#182542] text-white hover:bg-slate-800 dark:hover:bg-[#22345B]"
              >
                <span className="uiverse-pill-icon">
                  {sendingOtp ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}
                </span>
                <span className="uiverse-pill-label">{otpSent ? "Resend OTP" : "Send OTP"}</span>
              </button>
            </div>
            <div className="relative md:col-span-3">
              <input
                type={showPassword ? "text" : "password"}
                required
                placeholder="Create Login Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2.5 pr-10 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute inset-y-0 right-2.5 flex items-center text-slate-500 hover:text-slate-700"
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>

        {/* Step 2: OTP Box (Shown after Send OTP) */}
        {otpSent && (
          <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4">
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-blue-800">
              Step 2 · Enter 6-Digit OTP Sent to {email}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                required
                maxLength={6}
                placeholder="Enter 6-digit OTP"
                value={otp}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, "");
                  setOtp(val);
                  if (val.length < 6) setOtpVerified(false);
                }}
                className="w-48 rounded-lg border border-blue-300 bg-white px-3.5 py-2 text-center text-base font-bold tracking-widest text-slate-900 focus:border-blue-600 focus:outline-none"
              />
              <button
                type="button"
                title={otpVerified ? "OTP Verified" : "Verify OTP"}
                aria-label={otpVerified ? "OTP Verified" : "Verify OTP"}
                disabled={otp.length < 6 || otpVerified || verifyingOtp}
                onClick={handleVerifyOtp}
                className={`uiverse-pill-btn uiverse-pill-sm text-white ${otpVerified
                    ? "bg-emerald-600"
                    : "bg-blue-600 hover:bg-blue-700"
                  }`}
              >
                <span className="uiverse-pill-icon">
                  {verifyingOtp ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                </span>
                <span className="uiverse-pill-label">{otpVerified ? "Verified" : "Verify OTP"}</span>
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Exam & Classes */}
        <div className="space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Step 2 · Select Exam &amp; Assigned Class(es)
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">Target Examination</label>
              <select
                value={examId}
                onChange={(e) => setExamId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Assign Class(es) ({classes.length} available)
              </label>
              <select
                value={selectedClassIds[0] || ""}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedClassIds(val ? [val] : []);
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              >
                <option value="">-- Select Class --</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 dark:border-[#253456] pt-4">
          <button
            type="submit"
            title={otpVerified ? "Assign Class & Send Login Mail" : "Assign Class Directly"}
            aria-label={otpVerified ? "Assign Class & Send Login Mail" : "Assign Class Directly"}
            disabled={saving || !teacherName.trim() || !email.trim() || !password.trim() || selectedClassIds.length === 0}
            className="uiverse-pill-btn bg-blue-600 text-white shadow-sm hover:bg-blue-700"
          >
            <span className="uiverse-pill-icon">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </span>
            <span className="uiverse-pill-label">
              {otpVerified ? "Assign & Send Mail" : "Assign Class"}
            </span>
          </button>
        </div>
      </form>

      {/* Teacher Directory & Class-wise Tracker */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#111B30] shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-[#253456] px-5 py-3.5">
          <span className="font-bold text-slate-900 dark:text-slate-100">
            Teacher Directory &amp; Class-wise OMR Submission Tracker
          </span>
          <Link
            href="/examination/omr-scanner"
            className="text-xs font-bold text-blue-600 dark:text-sky-400 hover:underline"
          >
            Open Centralized Class Hub →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-[#182542] text-xs uppercase text-slate-500 dark:text-slate-300">
              <tr>
                <th className="px-4 py-3">Class</th>
                <th className="px-4 py-3">Assigned Teacher</th>
                <th className="px-4 py-3">Students &amp; Gender</th>
                <th className="px-4 py-3">Schools</th>
                <th className="px-4 py-3">OMR Status</th>
                <th className="px-4 py-3">Access</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#253456]">
              {duties.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-slate-500 dark:text-slate-400">
                    No teacher duties assigned yet.
                  </td>
                </tr>
              ) : (
                duties.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/70 dark:hover:bg-[#182542]/50">
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                      {editingDutyId === d.id ? (
                        <div className="flex items-center gap-1.5">
                          <select
                            value={editClassId}
                            onChange={(e) => setEditClassId(e.target.value)}
                            className="rounded border border-slate-300 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-2 py-1 text-xs"
                          >
                            {classes.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            title="Save Class"
                            aria-label="Save Class"
                            onClick={async () => {
                              const cls = classes.find((c) => c.id === editClassId);
                              if (!cls) return;
                              await fetch(`/api/examinations/omr-duties/${d.id}`, {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ classId: cls.id, className: cls.name }),
                              });
                              setEditingDutyId(null);
                              setMsg(`Updated class to ${cls.name}`);
                              await loadData();
                            }}
                            className="uiverse-pill-btn uiverse-pill-sm bg-blue-600 text-white hover:bg-blue-700"
                          >
                            <span className="uiverse-pill-icon"><Save className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Save</span>
                          </button>
                        </div>
                      ) : (
                        <Link
                          href={`/examination/omr-scanner?examId=${encodeURIComponent(d.examId)}&classId=${encodeURIComponent(d.classId)}`}
                          className="hover:text-blue-600 dark:hover:text-sky-400 hover:underline"
                        >
                          {d.className}
                        </Link>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {d.teacherName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {d.teacherEmail}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-bold text-slate-800 dark:text-slate-200">
                        {d.uploadedStudents ?? d.uploadedCount} / {d.totalStudents ?? 0} Uploaded
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Boys: {d.boysCount ?? 0} · Girls: {d.girlsCount ?? 0}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {d.schoolCount ?? 0} School(s)
                    </td>
                    <td className="px-4 py-3">
                      {d.status === "PENDING" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-500/20 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                          <Clock className="h-3 w-3" /> Pending
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-500/20 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" /> {d.status} ({d.uploadedStudents ?? d.uploadedCount})
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch(`/api/examinations/omr-duties/teacher/${d.teacherId}/toggle`, {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ isActive: !(d.teacherActive ?? true) }),
                          });
                          await loadData();
                        }}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${(d.teacherActive ?? true)
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-600"
                          }`}
                      >
                        <Power className="h-3 w-3" />
                        {(d.teacherActive ?? true) ? "ON" : "OFF"}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          title="Edit Assigned Class"
                          aria-label="Edit Assigned Class"
                          onClick={() => {
                            setEditingDutyId(d.id);
                            setEditClassId(d.classId);
                          }}
                          className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                        >
                          <span className="uiverse-pill-icon"><Pencil className="h-3.5 w-3.5" /></span>
                          <span className="uiverse-pill-label">Edit</span>
                        </button>
                        <button
                          type="button"
                          title="Reset Password"
                          aria-label="Reset Password"
                          onClick={() => {
                            setPasswordModalTeacher({ id: d.teacherId, name: d.teacherName });
                            setNewTeacherPassword("");
                            setShowNewPassword(false);
                          }}
                          className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                        >
                          <span className="uiverse-pill-icon"><KeyRound className="h-3.5 w-3.5" /></span>
                          <span className="uiverse-pill-label">Password</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      {/* Reset Password Modal */}
      {passwordModalTeacher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Reset Teacher Password</h3>
                <p className="text-xs text-slate-500">{passwordModalTeacher.name}</p>
              </div>
            </div>
            <div className="relative mb-5">
              <input
                type={showNewPassword ? "text" : "password"}
                placeholder="Enter new password (min 4 chars)"
                value={newTeacherPassword}
                onChange={(e) => setNewTeacherPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 text-sm focus:border-blue-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((v) => !v)}
                className="absolute inset-y-0 right-3 flex items-center text-slate-500 hover:text-slate-700"
              >
                {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                title="Cancel"
                aria-label="Cancel"
                onClick={() => setPasswordModalTeacher(null)}
                className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                <span className="uiverse-pill-icon"><X className="h-3.5 w-3.5" /></span>
                <span className="uiverse-pill-label">Cancel</span>
              </button>
              <button
                type="button"
                title="Update Password"
                aria-label="Update Password"
                disabled={updatingPassword || newTeacherPassword.length < 4}
                onClick={async () => {
                  setUpdatingPassword(true);
                  try {
                    const resp = await fetch(
                      `/api/examinations/omr-duties/teacher/${passwordModalTeacher.id}/password`,
                      {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ password: newTeacherPassword }),
                      }
                    );
                    if (resp.ok) {
                      setMsg(`Password updated for ${passwordModalTeacher.name}.`);
                      setPasswordModalTeacher(null);
                    } else {
                      setErr("Failed to update password.");
                    }
                  } finally {
                    setUpdatingPassword(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {updatingPassword && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Update Password
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
