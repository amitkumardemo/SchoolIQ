/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  Loader2,
  Play,
  Power,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
} from "lucide-react";
import { BirthdayNav } from "@/components/birthday/BirthdayNav";
import type { BirthdayPersonRow, BirthdayTemplateDto } from "@/components/birthday/types";
import { Card, CardContent } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";

export const AutoWishSchedulerView: React.FC = () => {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [runningDaily, setRunningDaily] = useState(false);
  const [runningPrep, setRunningPrep] = useState(false);

  const [isEnabled, setIsEnabled] = useState(true);
  const [sendTime, setSendTime] = useState("06:00");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [enableStudents, setEnableStudents] = useState(true);
  const [enableStaff, setEnableStaff] = useState(true);
  const [deliveryChannel, setDeliveryChannel] = useState("WHATSAPP");
  const [maxRetries, setMaxRetries] = useState(3);

  const [nextRun, setNextRun] = useState("06:00 AM IST");
  const [lastRun, setLastRun] = useState("Not executed yet");
  const [counts, setCounts] = useState({
    studentBirthdaysToday: 0,
    staffBirthdaysToday: 0,
    tomorrowCount: 0,
    pending: 0,
    sent: 0,
    failed: 0,
  });
  const [recentJobs, setRecentJobs] = useState<Array<{
    id: string;
    runDateIst: string;
    jobType: string;
    status: string;
    studentsEligible: number;
    staffEligible: number;
    sentCount: number;
    failedCount: number;
    skippedCount: number;
    notes?: string | null;
  }>>([]);

  // Manual Test Runner State
  const [testType, setTestType] = useState<"STUDENT" | "STAFF">("STUDENT");
  const [studentCandidates, setStudentCandidates] = useState<BirthdayPersonRow[]>([]);
  const [staffCandidates, setStaffCandidates] = useState<BirthdayPersonRow[]>([]);
  const [templates, setTemplates] = useState<BirthdayTemplateDto[]>([]);
  const [testRecipientId, setTestRecipientId] = useState("");
  const [testTemplateId, setTestTemplateId] = useState("");
  const [testMobile, setTestMobile] = useState("");
  const [testPreviewPng, setTestPreviewPng] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [schedRes, stuRes, stfRes, tplRes] = await Promise.all([
        fetch("/api/school/birthday/scheduler", { cache: "no-store" }),
        fetch("/api/school/birthday/students?range=ALL", { cache: "no-store" }),
        fetch("/api/school/birthday/staff?range=ALL", { cache: "no-store" }),
        fetch("/api/school/birthday/templates", { cache: "no-store" }),
      ]);
      const [sched, stu, stf, tpl] = await Promise.all([
        schedRes.json().catch(() => null),
        stuRes.json().catch(() => null),
        stfRes.json().catch(() => null),
        tplRes.json().catch(() => null),
      ]);

      if (sched?.success) {
        setIsEnabled(Boolean(sched.settings.isEnabled));
        setSendTime(sched.settings.sendTime || "06:00");
        setTimezone(sched.settings.timezone || "Asia/Kolkata");
        setEnableStudents(Boolean(sched.settings.enableStudents));
        setEnableStaff(Boolean(sched.settings.enableStaff));
        setDeliveryChannel(sched.settings.deliveryChannel || "WHATSAPP");
        setMaxRetries(Number(sched.settings.maxRetries ?? 3));
        setNextRun(sched.nextExecutionDisplay || "06:00 AM IST");
        setLastRun(sched.lastExecutionDisplay || "—");
        setCounts(sched.counts || counts);
        setRecentJobs(sched.recentJobs || []);
      }
      if (stu?.success) {
        const list = (stu.students || []).slice(0, 100);
        setStudentCandidates(list);
        if (!testRecipientId && list[0]) setTestRecipientId(list[0].id);
      }
      if (stf?.success) setStaffCandidates(stf.staff || []);
      if (tpl?.success) setTemplates(tpl.templates || []);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void loadAll();
    });
    return () => cancelAnimationFrame(raf);
  }, [loadAll]);

  const handleSaveSettings = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/school/birthday/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isEnabled,
          sendTime,
          timezone,
          enableStudents,
          enableStaff,
          deliveryChannel,
          maxRetries,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        toast.success("Scheduler settings saved!");
        void loadAll();
      } else {
        toast.error(json?.message || "Failed to update settings.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRunPreparation = async () => {
    setRunningPrep(true);
    try {
      const res = await fetch("/api/school/birthday/scheduler/prepare", {
        method: "POST",
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        toast.success(
          json.skippedAlreadyPrepared
            ? `Tomorrow (${json.runDateIst}) was already prepared.`
            : `Prepared ${json.queuedCount} scheduled & ${json.skippedCount} skipped for ${json.runDateIst}.`
        );
        void loadAll();
      } else {
        toast.error(json?.message || "Preparation failed.");
      }
    } finally {
      setRunningPrep(false);
    }
  };

  const handleRunDailyNow = async () => {
    setRunningDaily(true);
    try {
      const res = await fetch("/api/school/birthday/scheduler/run-now", {
        method: "POST",
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        toast.success(
          `Daily Batch (${json.runDateIst}): Sent ${json.sentCount}, Failed ${json.failedCount}, Skipped ${json.skippedCount}`
        );
        void loadAll();
      } else {
        toast.error(json?.message || "Daily run failed.");
      }
    } finally {
      setRunningDaily(false);
    }
  };

  const handlePreviewTestCard = async () => {
    if (!testRecipientId) {
      toast.warning("Select a student or staff member first.");
      return;
    }
    setLoadingPreview(true);
    try {
      const res = await fetch("/api/school/birthday/cards/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientType: testType,
          recipientId: testRecipientId,
          templateId: testTemplateId || undefined,
          format: "PNG",
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.pngBase64) setTestPreviewPng(json.pngBase64);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleSendTestMessage = async () => {
    if (!testRecipientId || !testMobile.trim()) {
      toast.warning("Recipient aur authorized test mobile number dono enter karein.");
      return;
    }
    setSendingTest(true);
    try {
      const res = await fetch("/api/school/birthday/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientType: testType,
          recipientId: testRecipientId,
          templateId: testTemplateId || undefined,
          channel: deliveryChannel,
          isTest: true,
          testMobile: testMobile.trim(),
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        toast.success(json.message || "Test birthday message sent!");
      } else {
        toast.error(json?.message || json?.error || "Test send failed.");
      }
      void loadAll();
    } finally {
      setSendingTest(false);
    }
  };

  const activeCandidates = testType === "STUDENT" ? studentCandidates : staffCandidates;
  const scopedTemplates = templates.filter((t) => t.recipientScope === testType);

  return (
    <div className="space-y-4 pb-10">
      <BirthdayNav />

      <div className="rounded-2xl bg-linear-to-r from-[#071B4B] via-[#103D8C] to-[#1D4ED8] px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 border border-white/25">
            <CalendarClock className="h-5 w-5 text-amber-300" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold">Auto Wish Scheduler</h1>
            <p className="text-xs text-blue-100">
              Daily automated 06:00 AM IST cron job (runs independently on backend server)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadAll()}
          className="uiverse-pill-btn uiverse-pill-sm bg-white/15 border border-white/25 text-white text-xs cursor-pointer"
        >
          <span className="uiverse-pill-icon">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </span>
          <span className="uiverse-pill-label">Refresh</span>
        </button>
      </div>

      {/* Live Stats Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: "Status", val: isEnabled ? "ON" : "OFF", cls: isEnabled ? "text-emerald-600" : "text-rose-600" },
          { label: "Today Students", val: counts.studentBirthdaysToday, cls: "text-blue-700" },
          { label: "Today Staff", val: counts.staffBirthdaysToday, cls: "text-violet-700" },
          { label: "Pending Queue", val: counts.pending, cls: "text-amber-600" },
          { label: "Sent Today", val: counts.sent, cls: "text-emerald-600" },
          { label: "Failed Today", val: counts.failed, cls: "text-rose-600" },
        ].map((s) => (
          <Card key={s.label} className="border-slate-200 dark:border-[#243456]">
            <CardContent className="p-3.5">
              <div className="text-[11px] font-bold text-slate-400">{s.label}</div>
              <div className={`text-xl font-extrabold mt-1 ${s.cls}`}>{s.val}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Automation Configuration Panel */}
        <Card className="lg:col-span-6 border-slate-200 dark:border-[#243456]">
          <CardContent className="p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-extrabold text-sm text-slate-900 dark:text-white">
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
                Scheduler Controls
              </div>
              <button
                type="button"
                onClick={() => setIsEnabled((v) => !v)}
                className={`uiverse-pill-btn uiverse-pill-sm text-xs cursor-pointer ${
                  isEnabled ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-700"
                }`}
              >
                <span className="uiverse-pill-icon">
                  <Power className="h-3.5 w-3.5" />
                </span>
                <span className="uiverse-pill-label">
                  {isEnabled ? "Automation ON" : "Automation OFF"}
                </span>
              </button>
            </div>

            <div className="rounded-xl bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/80 dark:border-blue-500/30 p-3 space-y-1">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Clock className="h-3.5 w-3.5 text-blue-600" /> Next Execution:
                </span>
                <span className="font-extrabold">{nextRun}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Last Execution:
                </span>
                <span className="font-extrabold">{lastRun}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">Daily Send Time (24h)</label>
                <input
                  type="time"
                  value={sendTime}
                  onChange={(e) => setSendTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Timezone</label>
                <input
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Delivery Channel</label>
                <select
                  value={deliveryChannel}
                  onChange={(e) => setDeliveryChannel(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2"
                >
                  <option value="WHATSAPP">WhatsApp Only</option>
                  <option value="SMS">SMS Only</option>
                  <option value="WHATSAPP_AND_SMS">WhatsApp + SMS</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Max Retry Attempts</label>
                <input
                  type="number"
                  min={0}
                  max={5}
                  value={maxRetries}
                  onChange={(e) => setMaxRetries(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-1 font-bold">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableStudents}
                  onChange={(e) => setEnableStudents(e.target.checked)}
                />
                Enable Student Wishes
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableStaff}
                  onChange={(e) => setEnableStaff(e.target.checked)}
                />
                Enable Staff Wishes
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#243456]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={runningPrep}
                  onClick={() => void handleRunPreparation()}
                  className="uiverse-pill-btn uiverse-pill-sm border border-blue-200 bg-blue-50 text-blue-700 text-xs cursor-pointer"
                >
                  <span className="uiverse-pill-icon">
                    <CalendarClock className="h-3.5 w-3.5" />
                  </span>
                  <span className="uiverse-pill-label">Prepare Tomorrow</span>
                </button>
                <button
                  type="button"
                  disabled={runningDaily}
                  onClick={() => void handleRunDailyNow()}
                  className="uiverse-pill-btn uiverse-pill-sm bg-emerald-600 text-white text-xs cursor-pointer"
                >
                  <span className="uiverse-pill-icon">
                    <Play className="h-3.5 w-3.5" />
                  </span>
                  <span className="uiverse-pill-label">Run Today Now</span>
                </button>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveSettings()}
                className="uiverse-pill-btn uiverse-pill-sm bg-blue-600 text-white text-xs cursor-pointer"
              >
                <span className="uiverse-pill-icon">
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                </span>
                <span className="uiverse-pill-label">Save Settings</span>
              </button>
            </div>
          </CardContent>
        </Card>

        {/* Safe Manual Test Sender */}
        <Card className="lg:col-span-6 border-slate-200 dark:border-[#243456]">
          <CardContent className="p-5 space-y-3.5 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Manual Test Birthday Runner
              </h2>
              <span className="rounded-full bg-amber-100 text-amber-800 px-2.5 py-0.5 text-[10px] font-bold">
                Safe Test Mode
              </span>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 text-[11px] text-amber-900 flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
              Test messages sirf aapke authorized test mobile number par jayenge — real student/staff number par nahi.
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">Recipient Type</label>
                <select
                  value={testType}
                  onChange={(e) => {
                    const nextType = e.target.value as "STUDENT" | "STAFF";
                    setTestType(nextType);
                    setTestTemplateId("");
                    const first =
                      nextType === "STUDENT" ? studentCandidates[0]?.id : staffCandidates[0]?.id;
                    setTestRecipientId(first || "");
                  }}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2"
                >
                  <option value="STUDENT">Student</option>
                  <option value="STAFF">Staff</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Select Recipient</label>
                <select
                  value={testRecipientId}
                  onChange={(e) => setTestRecipientId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2"
                >
                  {activeCandidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.admissionNo || c.employeeId})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Card Template</label>
                <select
                  value={testTemplateId}
                  onChange={(e) => setTestTemplateId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2"
                >
                  <option value="">Auto-Assigned Template</option>
                  {scopedTemplates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Authorized Test Mobile *</label>
                <input
                  type="text"
                  value={testMobile}
                  onChange={(e) => setTestMobile(e.target.value)}
                  placeholder="98XXXXXXXX"
                  className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={loadingPreview}
                onClick={() => void handlePreviewTestCard()}
                className="uiverse-pill-btn uiverse-pill-sm border border-blue-200 bg-blue-50 text-blue-700 text-xs cursor-pointer"
              >
                <span className="uiverse-pill-icon">
                  <Eye className="h-3.5 w-3.5" />
                </span>
                <span className="uiverse-pill-label">Preview Test Card</span>
              </button>
              <button
                type="button"
                disabled={sendingTest}
                onClick={() => void handleSendTestMessage()}
                className="uiverse-pill-btn uiverse-pill-sm bg-blue-600 text-white text-xs cursor-pointer"
              >
                <span className="uiverse-pill-icon">
                  {sendingTest ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                </span>
                <span className="uiverse-pill-label">Send Test Message</span>
              </button>
            </div>

            {testPreviewPng && (
              <img
                src={testPreviewPng}
                alt="Test Preview Card"
                className="max-h-56 w-auto mx-auto rounded-xl border border-slate-200 shadow-sm mt-2"
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Scheduled Job Executions */}
      <Card className="border-slate-200 dark:border-[#243456] overflow-hidden">
        <CardContent className="p-4 space-y-2">
          <h3 className="text-xs font-extrabold uppercase text-slate-500">
            Recent Scheduler Job Runs
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-[#243456] text-[11px] font-bold text-slate-500">
                <tr>
                  <th className="py-2 px-2">Run Date (IST)</th>
                  <th className="py-2 px-2">Job Type</th>
                  <th className="py-2 px-2">Status</th>
                  <th className="py-2 px-2">Eligible</th>
                  <th className="py-2 px-2">Sent</th>
                  <th className="py-2 px-2">Failed</th>
                  <th className="py-2 px-2">Skipped</th>
                  <th className="py-2 px-2">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#243456]">
                {recentJobs.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-slate-400">
                      No scheduler job runs recorded yet.
                    </td>
                  </tr>
                ) : (
                  recentJobs.map((j) => (
                    <tr key={j.id}>
                      <td className="py-2 px-2 font-mono">{j.runDateIst}</td>
                      <td className="py-2 px-2 font-bold">{j.jobType}</td>
                      <td className="py-2 px-2 font-bold">{j.status}</td>
                      <td className="py-2 px-2">
                        {j.studentsEligible} stu / {j.staffEligible} stf
                      </td>
                      <td className="py-2 px-2 text-emerald-600 font-bold">{j.sentCount}</td>
                      <td className="py-2 px-2 text-rose-600 font-bold">{j.failedCount}</td>
                      <td className="py-2 px-2 text-slate-500">{j.skippedCount}</td>
                      <td className="py-2 px-2 text-slate-500">{j.notes || "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
