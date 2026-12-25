/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  Save,
  Settings,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import { BirthdayNav } from "@/components/birthday/BirthdayNav";
import type { BirthdayTemplateDto } from "@/components/birthday/types";
import { Card, CardContent } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { resolveMediaSrc } from "@/lib/studentMappers";

const SETTINGS_KEYS = [
  "sendTime",
  "timezone",
  "defaultStudentTemplateId",
  "defaultStaffTemplateId",
  "feb29Policy",
  "defaultMessage",
  "maxRetries",
  "rateLimitPerMinute",
] as const;

export const BirthdaySettingsView: React.FC = () => {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncingLock, setSyncingLock] = useState<string | null>(null);

  const [schoolInfo, setSchoolInfo] = useState<{
    name: string;
    schoolCode: string;
    logoUrl: string | null;
  }>({ name: "Shree Ram Public School", schoolCode: "SRPS-01", logoUrl: null });

  const [templates, setTemplates] = useState<BirthdayTemplateDto[]>([]);
  const [lockedFields, setLockedFields] = useState<string[]>([]);

  // Automation & Defaults
  const [isEnabled, setIsEnabled] = useState(true);
  const [sendTime, setSendTime] = useState("06:00");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [enableStudents, setEnableStudents] = useState(true);
  const [enableStaff, setEnableStaff] = useState(true);
  const [defaultStudentTemplateId, setDefaultStudentTemplateId] = useState("");
  const [defaultStaffTemplateId, setDefaultStaffTemplateId] = useState("");
  const [defaultMessage, setDefaultMessage] = useState("");
  const [feb29Policy, setFeb29Policy] = useState("FEB_28");
  const [maxRetries, setMaxRetries] = useState(3);
  const [rateLimitPerMinute, setRateLimitPerMinute] = useState(30);

  // Provider Readiness Summary (managed in /birthday/credentials)
  const [deliveryChannel, setDeliveryChannel] = useState("WHATSAPP");
  const [whatsappProvider, setWhatsappProvider] = useState("NONE");
  const [hasWhatsappToken, setHasWhatsappToken] = useState(false);
  const [whatsappTemplateName, setWhatsappTemplateName] = useState("");
  const [whatsappWebhookUrl, setWhatsappWebhookUrl] = useState("");
  const [smsProvider, setSmsProvider] = useState("APITXT");
  const [hasSmsApiKey, setHasSmsApiKey] = useState(false);
  const [smsTemplateId, setSmsTemplateId] = useState("");
  const [smsSenderId, setSmsSenderId] = useState("SCHLIQ");
  const [apitxtKeyReady, setApitxtKeyReady] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, tRes] = await Promise.all([
        fetch("/api/school/birthday/settings", { cache: "no-store" }),
        fetch("/api/school/birthday/templates", { cache: "no-store" }),
      ]);
      const [sJson, tJson] = await Promise.all([
        sRes.json().catch(() => null),
        tRes.json().catch(() => null),
      ]);
      if (sJson?.success && sJson.settings) {
        const s = sJson.settings;
        setSchoolInfo((prev) => sJson.school || prev);
        setLockedFields(Array.isArray(s.lockedFields) ? s.lockedFields : []);
        setIsEnabled(Boolean(s.isEnabled));
        setSendTime(s.sendTime || "06:00");
        setTimezone(s.timezone || "Asia/Kolkata");
        setEnableStudents(Boolean(s.enableStudents));
        setEnableStaff(Boolean(s.enableStaff));
        setDefaultStudentTemplateId(s.defaultStudentTemplateId || "");
        setDefaultStaffTemplateId(s.defaultStaffTemplateId || "");
        setDefaultMessage(s.defaultMessage || "");
        setFeb29Policy(s.feb29Policy || "FEB_28");
        setMaxRetries(Number(s.maxRetries ?? 3));
        setRateLimitPerMinute(Number(s.rateLimitPerMinute ?? 30));

        setDeliveryChannel(s.deliveryChannel || "WHATSAPP");
        setWhatsappProvider(s.whatsappProvider || "NONE");
        setHasWhatsappToken(Boolean(s.hasWhatsappToken));
        setWhatsappTemplateName(s.whatsappTemplateName || "");
        setWhatsappWebhookUrl(s.whatsappWebhookUrl || "");
        setSmsProvider(s.smsProvider || "APITXT");
        setHasSmsApiKey(Boolean(s.hasSmsApiKey));
        setSmsTemplateId(s.smsTemplateId || "");
        setSmsSenderId(s.smsSenderId || sJson.envStatus?.apitxtSenderId || "SCHLIQ");
        setApitxtKeyReady(Boolean(sJson.envStatus?.apitxtKeyReady));
      }
      if (tJson?.success) setTemplates(tJson.templates || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void loadSettings();
    });
    return () => cancelAnimationFrame(raf);
  }, [loadSettings]);

  const isLocked = (key: string) => lockedFields.includes(key);

  const toggleLock = async (key: string) => {
    const nextLocked = lockedFields.includes(key)
      ? lockedFields.filter((k) => k !== key)
      : [...lockedFields, key];
    setSyncingLock(key);
    setLockedFields(nextLocked);
    try {
      const res = await fetch("/api/school/birthday/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lockedFields: nextLocked }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        toast.error(json?.message || "Could not update lock state.");
        void loadSettings();
      }
    } finally {
      setSyncingLock(null);
    }
  };

  const toggleAllSettingsLocks = async () => {
    const allLocked = SETTINGS_KEYS.every((k) => lockedFields.includes(k));
    const nextLocked = allLocked
      ? lockedFields.filter((k) => !(SETTINGS_KEYS as readonly string[]).includes(k))
      : Array.from(new Set([...lockedFields, ...SETTINGS_KEYS]));
    setSyncingLock("ALL");
    setLockedFields(nextLocked);
    try {
      await fetch("/api/school/birthday/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lockedFields: nextLocked }),
      });
    } finally {
      setSyncingLock(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        isEnabled,
        enableStudents,
        enableStaff,
        lockedFields,
      };
      if (!isLocked("sendTime")) payload.sendTime = sendTime;
      if (!isLocked("timezone")) payload.timezone = timezone;
      if (!isLocked("defaultStudentTemplateId"))
        payload.defaultStudentTemplateId = defaultStudentTemplateId;
      if (!isLocked("defaultStaffTemplateId"))
        payload.defaultStaffTemplateId = defaultStaffTemplateId;
      if (!isLocked("feb29Policy")) payload.feb29Policy = feb29Policy;
      if (!isLocked("defaultMessage")) payload.defaultMessage = defaultMessage;
      if (!isLocked("maxRetries")) payload.maxRetries = maxRetries;
      if (!isLocked("rateLimitPerMinute")) payload.rateLimitPerMinute = rateLimitPerMinute;

      const res = await fetch("/api/school/birthday/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        toast.success("Birthday automation settings saved!");
        await loadSettings();
      } else {
        toast.error(json?.message || "Save failed.");
      }
    } finally {
      setSaving(false);
    }
  };

  const renderLockBtn = (key: string, label: string) => {
    const locked = isLocked(key);
    return (
      <button
        type="button"
        disabled={syncingLock === key}
        onClick={() => void toggleLock(key)}
        title={locked ? `Unlock ${label}` : `Lock ${label}`}
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold border transition cursor-pointer ${
          locked
            ? "bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-500/40"
            : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-blue-50 hover:text-blue-700 dark:bg-[#13203C] dark:text-slate-300 dark:border-[#253456]"
        }`}
      >
        {locked ? <Lock className="h-2.5 w-2.5" /> : <Unlock className="h-2.5 w-2.5" />}
        {locked ? "Locked" : "Unlocked"}
      </button>
    );
  };

  const fieldCls = (key: string) =>
    `w-full rounded-xl border px-3 py-2 text-xs transition outline-none ${
      isLocked(key)
        ? "border-amber-200/80 bg-slate-100/90 text-slate-500 cursor-not-allowed dark:border-amber-500/20 dark:bg-[#0D162B]"
        : "border-slate-200 bg-white dark:border-[#253456] dark:bg-[#0B1222]"
    }`;

  const whatsappConfigured =
    whatsappProvider === "META_CLOUD"
      ? Boolean(hasWhatsappToken && whatsappTemplateName)
      : whatsappProvider === "CUSTOM_WEBHOOK"
        ? Boolean(whatsappWebhookUrl && hasWhatsappToken)
        : false;
  const smsConfigured =
    smsProvider !== "NONE" && Boolean(hasSmsApiKey && smsTemplateId && smsSenderId);

  const providerNeedsSetup =
    (deliveryChannel === "WHATSAPP" && !whatsappConfigured) ||
    (deliveryChannel === "SMS" && !smsConfigured) ||
    (deliveryChannel === "WHATSAPP_AND_SMS" && (!whatsappConfigured || !smsConfigured));

  const allSettingsLocked = SETTINGS_KEYS.every((k) => isLocked(k));

  return (
    <form onSubmit={handleSave} className="space-y-4 pb-10">
      <BirthdayNav />

      <div className="rounded-2xl bg-linear-to-r from-[#071B4B] via-[#103D8C] to-[#1D4ED8] px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 border border-white/25">
            <Settings className="h-5 w-5 text-amber-300" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold">Birthday Settings</h1>
            <p className="text-xs text-blue-100">
              School branding, 06:00 AM IST automation defaults, Feb 29 policy &amp; Credentials Vault link
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void toggleAllSettingsLocks()}
            className="uiverse-pill-btn uiverse-pill-sm bg-amber-400/20 border border-amber-300/40 text-amber-100 text-xs cursor-pointer"
          >
            <span className="uiverse-pill-icon">
              {allSettingsLocked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
            </span>
            <span className="uiverse-pill-label">
              {allSettingsLocked ? "Unlock Settings" : "Lock Settings"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void loadSettings()}
            className="uiverse-pill-btn uiverse-pill-sm bg-white/15 border border-white/25 text-white text-xs cursor-pointer"
          >
            <span className="uiverse-pill-icon">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </span>
            <span className="uiverse-pill-label">Reload</span>
          </button>

          <button
            type="submit"
            disabled={saving}
            className="uiverse-pill-btn uiverse-pill-sm bg-white text-[#103D8C] text-xs cursor-pointer"
          >
            <span className="uiverse-pill-icon">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            </span>
            <span className="uiverse-pill-label">Save Settings</span>
          </button>
        </div>
      </div>

      {providerNeedsSetup && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2 font-semibold">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
            Active channel ({deliveryChannel}) ke credentials incomplete hain. Delivery fake nahi hogi — Credentials Vault me jaakar values add karein.
          </div>
          <Link
            href="/birthday/credentials"
            title="Open Credentials Vault"
            className="uiverse-pill-btn uiverse-pill-sm bg-amber-600 text-white hover:bg-amber-700 text-xs"
          >
            <span className="uiverse-pill-icon">
              <KeyRound className="h-3.5 w-3.5" />
            </span>
            <span className="uiverse-pill-label">Open Credentials Vault</span>
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        {/* Branding & Template Defaults */}
        <Card className="border-slate-200 dark:border-[#243456]">
          <CardContent className="p-5 space-y-3.5">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              School Branding &amp; Template Defaults
            </h2>

            <div className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-[#243456] p-3">
              {schoolInfo.logoUrl ? (
                <img
                  src={resolveMediaSrc(schoolInfo.logoUrl) || ""}
                  alt={schoolInfo.name}
                  className="h-12 w-12 rounded-xl object-contain bg-white border border-slate-200"
                />
              ) : (
                <div className="h-12 w-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-extrabold">
                  SR
                </div>
              )}
              <div>
                <div className="font-extrabold text-slate-900 dark:text-white">
                  {schoolInfo.name}
                </div>
                <div className="text-[11px] text-slate-400">
                  School Code: {schoolInfo.schoolCode} (synced from ERP Profile)
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold">Default Student Template</label>
                  {renderLockBtn("defaultStudentTemplateId", "Default Student Template")}
                </div>
                <select
                  disabled={isLocked("defaultStudentTemplateId")}
                  value={defaultStudentTemplateId}
                  onChange={(e) => setDefaultStudentTemplateId(e.target.value)}
                  className={fieldCls("defaultStudentTemplateId")}
                >
                  <option value="">Auto Select by Class</option>
                  {templates
                    .filter((t) => t.recipientScope === "STUDENT")
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold">Default Staff Template</label>
                  {renderLockBtn("defaultStaffTemplateId", "Default Staff Template")}
                </div>
                <select
                  disabled={isLocked("defaultStaffTemplateId")}
                  value={defaultStaffTemplateId}
                  onChange={(e) => setDefaultStaffTemplateId(e.target.value)}
                  className={fieldCls("defaultStaffTemplateId")}
                >
                  <option value="">Auto Select Staff Theme</option>
                  {templates
                    .filter((t) => t.recipientScope === "STAFF")
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-bold">Feb 29 Leap-Year Policy</label>
                {renderLockBtn("feb29Policy", "Feb 29 Policy")}
              </div>
              <select
                disabled={isLocked("feb29Policy")}
                value={feb29Policy}
                onChange={(e) => setFeb29Policy(e.target.value)}
                className={fieldCls("feb29Policy")}
              >
                <option value="FEB_28">Celebrate on February 28</option>
                <option value="MAR_01">Celebrate on March 1</option>
                <option value="SKIP">Skip on non-leap years</option>
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-bold">Default Fallback Message</label>
                {renderLockBtn("defaultMessage", "Default Message")}
              </div>
              <textarea
                disabled={isLocked("defaultMessage")}
                rows={3}
                value={defaultMessage}
                onChange={(e) => setDefaultMessage(e.target.value)}
                className={fieldCls("defaultMessage")}
              />
            </div>
          </CardContent>
        </Card>

        {/* Daily Scheduler + Credentials Vault Summary */}
        <div className="space-y-4">
          <Card className="border-slate-200 dark:border-[#243456]">
            <CardContent className="p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Clock className="h-4 w-4 text-blue-600" />
                  Daily Dispatch Schedule &amp; Limits
                </h2>
                <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isEnabled}
                    onChange={(e) => setIsEnabled(e.target.checked)}
                    className="h-4 w-4 accent-blue-600"
                  />
                  Automation Active
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold">Send Time (24h)</label>
                    {renderLockBtn("sendTime", "Send Time")}
                  </div>
                  <input
                    disabled={isLocked("sendTime")}
                    value={sendTime}
                    onChange={(e) => setSendTime(e.target.value)}
                    placeholder="06:00"
                    className={fieldCls("sendTime")}
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold">Timezone</label>
                    {renderLockBtn("timezone", "Timezone")}
                  </div>
                  <input
                    disabled={isLocked("timezone")}
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    placeholder="Asia/Kolkata"
                    className={fieldCls("timezone")}
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold">Retry Attempts</label>
                    {renderLockBtn("maxRetries", "Retry Attempts")}
                  </div>
                  <input
                    disabled={isLocked("maxRetries")}
                    type="number"
                    min={0}
                    max={5}
                    value={maxRetries}
                    onChange={(e) => setMaxRetries(Number(e.target.value))}
                    className={fieldCls("maxRetries")}
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold">Rate Limit / Min</label>
                    {renderLockBtn("rateLimitPerMinute", "Rate Limit")}
                  </div>
                  <input
                    disabled={isLocked("rateLimitPerMinute")}
                    type="number"
                    min={5}
                    max={120}
                    value={rateLimitPerMinute}
                    onChange={(e) => setRateLimitPerMinute(Number(e.target.value))}
                    className={fieldCls("rateLimitPerMinute")}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableStudents}
                    onChange={(e) => setEnableStudents(e.target.checked)}
                    className="h-4 w-4 accent-blue-600"
                  />
                  Send Student Wishes
                </label>
                <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableStaff}
                    onChange={(e) => setEnableStaff(e.target.checked)}
                    className="h-4 w-4 accent-blue-600"
                  />
                  Send Staff Wishes
                </label>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200 dark:border-[#243456]">
            <CardContent className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Provider Credentials Status
                </h2>
                <Link
                  href="/birthday/credentials"
                  className="uiverse-pill-btn uiverse-pill-sm bg-[#103D8C] text-white text-xs"
                >
                  <span className="uiverse-pill-icon">
                    <KeyRound className="h-3.5 w-3.5" />
                  </span>
                  <span className="uiverse-pill-label">Open Credentials Vault</span>
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-slate-200 dark:border-[#253456] p-3 flex items-center justify-between">
                  <div>
                    <div className="font-bold">WhatsApp ({whatsappProvider})</div>
                    <div className="text-[11px] text-slate-400">
                      {whatsappConfigured ? "Ready in AES-256 Vault" : "Needs Token / Template"}
                    </div>
                  </div>
                  {whatsappConfigured ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-amber-500" />
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-[#253456] p-3 flex items-center justify-between">
                  <div>
                    <div className="font-bold">SMS ({smsProvider} · {smsSenderId})</div>
                    <div className="text-[11px] text-slate-400">
                      {apitxtKeyReady ? ".env Key Ready" : hasSmsApiKey ? "Key Ready" : "No Key"} ·{" "}
                      {smsTemplateId ? "DLT ID Set" : "DLT ID Pending"}
                    </div>
                  </div>
                  {smsConfigured ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-amber-500" />
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </form>
  );
};
