"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  MessageCircle,
  MessageSquareText,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import { BirthdayNav } from "@/components/birthday/BirthdayNav";
import { Card, CardContent } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { resolveMediaSrc } from "@/lib/studentMappers";

type EnvStatus = {
  apitxtKeyReady: boolean;
  apitxtSenderId: string;
  defaultSmsEndpoint: string;
  metaEnvReady: boolean;
  r2Ready: boolean;
  defaultPublicBaseUrl: string;
};

type TestAttempt = {
  channel: string;
  providerName: string;
  providerConfigured: boolean;
  status: string;
  providerMessageId?: string | null;
  httpStatus?: number | null;
  requestSummary?: string | null;
  providerResponse?: unknown;
  errorMessage?: string | null;
};

const WHATSAPP_KEYS = [
  "whatsappProvider",
  "whatsappPhoneNumberId",
  "whatsappToken",
  "whatsappTemplateName",
  "whatsappLanguage",
  "whatsappWebhookUrl",
] as const;

const SMS_KEYS = [
  "smsProvider",
  "smsSenderId",
  "smsApiKey",
  "smsTemplateId",
  "smsPeId",
  "smsApiUrl",
] as const;

const ALL_CREDENTIAL_KEYS = [
  "deliveryChannel",
  "publicMediaBaseUrl",
  ...WHATSAPP_KEYS,
  ...SMS_KEYS,
] as const;

export const BirthdayCredentialsView: React.FC = () => {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [lockSyncingKey, setLockSyncingKey] = useState<string | null>(null);

  const [schoolInfo, setSchoolInfo] = useState<{
    name: string;
    schoolCode: string;
  }>({ name: "Shree Ram Public School", schoolCode: "SRPS-01" });

  const [envStatus, setEnvStatus] = useState<EnvStatus>({
    apitxtKeyReady: false,
    apitxtSenderId: "SCHLIQ",
    defaultSmsEndpoint: "https://apitxt.com/api/sendSMS",
    metaEnvReady: false,
    r2Ready: false,
    defaultPublicBaseUrl: "",
  });

  const [lockedFields, setLockedFields] = useState<string[]>([]);
  const [clearingKey, setClearingKey] = useState<"WA" | "SMS" | null>(null);

  // Delivery & Media Domain
  const [deliveryChannel, setDeliveryChannel] = useState("WHATSAPP");
  const [publicMediaBaseUrl, setPublicMediaBaseUrl] = useState("");

  // WhatsApp Credentials
  const [whatsappProvider, setWhatsappProvider] = useState("NONE");
  const [whatsappPhoneNumberId, setWhatsappPhoneNumberId] = useState("");
  const [whatsappToken, setWhatsappToken] = useState("");
  const [hasWhatsappToken, setHasWhatsappToken] = useState(false);
  const [whatsappTokenSource, setWhatsappTokenSource] = useState("NONE");
  const [showWaToken, setShowWaToken] = useState(false);
  const [whatsappTemplateName, setWhatsappTemplateName] = useState("");
  const [whatsappLanguage, setWhatsappLanguage] = useState("en");
  const [whatsappWebhookUrl, setWhatsappWebhookUrl] = useState("");

  // DLT SMS Credentials (APITXT / Custom)
  const [smsProvider, setSmsProvider] = useState("APITXT");
  const [smsSenderId, setSmsSenderId] = useState("SCHLIQ");
  const [smsApiKey, setSmsApiKey] = useState("");
  const [hasSmsApiKey, setHasSmsApiKey] = useState(false);
  const [smsKeySource, setSmsKeySource] = useState("NONE");
  const [showSmsKey, setShowSmsKey] = useState(false);
  const [smsTemplateId, setSmsTemplateId] = useState("");
  const [smsPeId, setSmsPeId] = useState("");
  const [smsApiUrl, setSmsApiUrl] = useState("https://apitxt.com/api/sendSMS");

  // Live Provider Test
  const [testChannel, setTestChannel] = useState("SMS");
  const [testMobile, setTestMobile] = useState("");
  const [includeSampleCard, setIncludeSampleCard] = useState(true);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    status: string;
    failureReason: string | null;
    sampleCardUrl?: string | null;
    attempts: TestAttempt[];
  } | null>(null);

  const loadCredentials = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/school/birthday/settings", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (json?.success && json.settings) {
        const s = json.settings;
        if (json.school) {
          setSchoolInfo({
            name: json.school.name || "Shree Ram Public School",
            schoolCode: json.school.schoolCode || "SRPS-01",
          });
        }
        if (json.envStatus) {
          setEnvStatus(json.envStatus);
        }
        setDeliveryChannel(s.deliveryChannel || "WHATSAPP");
        setPublicMediaBaseUrl(s.publicMediaBaseUrl || "");
        setWhatsappProvider(s.whatsappProvider || "NONE");
        setWhatsappPhoneNumberId(s.whatsappPhoneNumberId || "");
        setHasWhatsappToken(Boolean(s.hasWhatsappToken));
        setWhatsappTokenSource(s.whatsappTokenSource || "NONE");
        setWhatsappTemplateName(s.whatsappTemplateName || "");
        setWhatsappLanguage(s.whatsappLanguage || "en");
        setWhatsappWebhookUrl(s.whatsappWebhookUrl || "");
        setSmsProvider(s.smsProvider || "APITXT");
        setSmsSenderId(s.smsSenderId || json.envStatus?.apitxtSenderId || "SCHLIQ");
        setHasSmsApiKey(Boolean(s.hasSmsApiKey));
        setSmsKeySource(s.smsKeySource || "NONE");
        setSmsTemplateId(s.smsTemplateId || "");
        setSmsPeId(s.smsPeId || "");
        setSmsApiUrl(
          s.smsApiUrl || json.envStatus?.defaultSmsEndpoint || "https://apitxt.com/api/sendSMS"
        );
        setLockedFields(Array.isArray(s.lockedFields) ? s.lockedFields : []);
        setTestChannel(
          s.deliveryChannel === "WHATSAPP" || s.deliveryChannel === "SMS" || s.deliveryChannel === "WHATSAPP_AND_SMS"
            ? s.deliveryChannel
            : "SMS"
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void loadCredentials();
    });
    return () => cancelAnimationFrame(raf);
  }, [loadCredentials]);

  const isLocked = useCallback((key: string) => lockedFields.includes(key), [lockedFields]);

  const persistLockedFields = async (nextLocked: string[], label: string) => {
    setLockSyncingKey(label);
    setLockedFields(nextLocked);
    try {
      const res = await fetch("/api/school/birthday/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lockedFields: nextLocked }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        toast.error(json?.message || "Lock state update failed.");
        void loadCredentials();
      }
    } finally {
      setLockSyncingKey(null);
    }
  };

  const toggleFieldLock = (key: string) => {
    const nextLocked = lockedFields.includes(key)
      ? lockedFields.filter((k) => k !== key)
      : [...lockedFields, key];
    void persistLockedFields(nextLocked, key);
  };

  const toggleGroupLock = (keys: readonly string[], groupName: string) => {
    const allLocked = keys.every((k) => lockedFields.includes(k));
    const nextLocked = allLocked
      ? lockedFields.filter((k) => !keys.includes(k))
      : Array.from(new Set([...lockedFields, ...keys]));
    void persistLockedFields(nextLocked, groupName);
  };

  const allVaultLocked = ALL_CREDENTIAL_KEYS.every((k) => lockedFields.includes(k));

  const buildUnlockedPayload = () => {
    const payload: Record<string, unknown> = { lockedFields };
    if (!isLocked("deliveryChannel")) payload.deliveryChannel = deliveryChannel;
    if (!isLocked("publicMediaBaseUrl")) payload.publicMediaBaseUrl = publicMediaBaseUrl.trim();

    if (!isLocked("whatsappProvider")) payload.whatsappProvider = whatsappProvider;
    if (!isLocked("whatsappPhoneNumberId"))
      payload.whatsappPhoneNumberId = whatsappPhoneNumberId.trim();
    if (!isLocked("whatsappToken") && whatsappToken.trim())
      payload.whatsappToken = whatsappToken.trim();
    if (!isLocked("whatsappTemplateName"))
      payload.whatsappTemplateName = whatsappTemplateName.trim();
    if (!isLocked("whatsappLanguage")) payload.whatsappLanguage = whatsappLanguage.trim() || "en";
    if (!isLocked("whatsappWebhookUrl")) payload.whatsappWebhookUrl = whatsappWebhookUrl.trim();

    if (!isLocked("smsProvider")) payload.smsProvider = smsProvider;
    if (!isLocked("smsSenderId")) payload.smsSenderId = smsSenderId.trim();
    if (!isLocked("smsApiKey") && smsApiKey.trim()) payload.smsApiKey = smsApiKey.trim();
    if (!isLocked("smsTemplateId")) payload.smsTemplateId = smsTemplateId.trim();
    if (!isLocked("smsPeId")) payload.smsPeId = smsPeId.trim();
    if (!isLocked("smsApiUrl")) payload.smsApiUrl = smsApiUrl.trim();
    return payload;
  };

  const handleSave = async (e: React.FormEvent, lockAfterSave = false) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = buildUnlockedPayload();
      if (lockAfterSave) {
        payload.lockedFields = Array.from(new Set([...lockedFields, ...ALL_CREDENTIAL_KEYS]));
      }
      const res = await fetch("/api/school/birthday/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        toast.success(
          lockAfterSave
            ? "Credentials saved, encrypted & locked!"
            : "Unlocked credentials saved & AES-256 encrypted!"
        );
        setWhatsappToken("");
        setSmsApiKey("");
        await loadCredentials();
      } else {
        toast.error(json?.message || "Failed to save credentials.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleClearSecret = async (target: "WA" | "SMS") => {
    const fieldKey = target === "WA" ? "whatsappToken" : "smsApiKey";
    if (isLocked(fieldKey)) {
      toast.warning("Pehle is field ko Unlock karein.");
      return;
    }
    setClearingKey(target);
    try {
      const res = await fetch("/api/school/birthday/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          target === "WA" ? { clearWhatsappToken: true } : { clearSmsApiKey: true }
        ),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        toast.success(
          target === "WA"
            ? "Stored WhatsApp token cleared."
            : "Custom SMS key cleared — reverted to .env default if configured."
        );
        if (target === "WA") setWhatsappToken("");
        else setSmsApiKey("");
        await loadCredentials();
      } else {
        toast.error(json?.message || "Failed to clear key.");
      }
    } finally {
      setClearingKey(null);
    }
  };

  const deliveryWebhookEndpoint = `${(
    publicMediaBaseUrl ||
    envStatus.defaultPublicBaseUrl ||
    "https://schooliqcrm.srpskanhra.com"
  ).replace(/\/+$/, "")}/api/school/birthday/webhook/delivery`;

  const copyDeliveryWebhook = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(deliveryWebhookEndpoint);
      toast.success("Delivery webhook URL copied!");
    }
  };

  const handleTestPing = async () => {
    if (!testMobile.trim()) {
      toast.warning("Test karne ke liye 10-digit mobile number daalein.");
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/school/birthday/credentials/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: testChannel,
          testMobile: testMobile.trim(),
          includeSampleCard,
        }),
      });
      const json = await res.json().catch(() => null);
      if (json) {
        setTestResult(json);
        if (json.success) {
          toast.success("Test provider ping accepted!");
        } else {
          toast.error(json.failureReason || "Provider test returned an error.");
        }
      } else {
        toast.error("Test request failed.");
      }
    } finally {
      setTesting(false);
    }
  };

  const renderLockBtn = (fieldKey: string, label: string) => {
    const locked = isLocked(fieldKey);
    const syncing = lockSyncingKey === fieldKey;
    return (
      <button
        type="button"
        onClick={() => toggleFieldLock(fieldKey)}
        disabled={syncing}
        title={locked ? `Unlock ${label}` : `Lock ${label}`}
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold border transition cursor-pointer ${
          locked
            ? "bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-500/40"
            : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-300 dark:bg-[#13203C] dark:text-slate-300 dark:border-[#253456]"
        }`}
      >
        {locked ? <Lock className="h-2.5 w-2.5" /> : <Unlock className="h-2.5 w-2.5" />}
        {locked ? "Locked" : "Unlocked"}
      </button>
    );
  };

  const inputClass = (fieldKey: string) =>
    `w-full rounded-xl border px-3 py-2 text-xs transition outline-none ${
      isLocked(fieldKey)
        ? "border-amber-200/80 bg-slate-100/90 text-slate-600 cursor-not-allowed dark:border-amber-500/20 dark:bg-[#0D162B] dark:text-slate-400"
        : "border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 dark:border-[#253456] dark:bg-[#0B1222] dark:text-white"
    }`;

  const whatsappReady =
    whatsappProvider === "META_CLOUD"
      ? Boolean(whatsappPhoneNumberId && hasWhatsappToken && whatsappTemplateName)
      : whatsappProvider === "CUSTOM_WEBHOOK"
        ? Boolean(whatsappWebhookUrl && hasWhatsappToken)
        : false;

  const smsReady =
    smsProvider !== "NONE" && Boolean(hasSmsApiKey && smsSenderId && smsTemplateId);

  const waAllLocked = WHATSAPP_KEYS.every((k) => isLocked(k));
  const smsAllLocked = SMS_KEYS.every((k) => isLocked(k));

  return (
    <form onSubmit={(e) => void handleSave(e, false)} className="space-y-4 pb-10">
      <BirthdayNav />

      {/* Hero Header */}
      <div className="rounded-2xl bg-linear-to-r from-[#071B4B] via-[#103D8C] to-[#1D4ED8] px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 border border-white/25">
            <KeyRound className="h-5 w-5 text-amber-300" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-extrabold">Birthday Credentials Vault</h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 border border-white/25 px-2.5 py-0.5 text-[11px] font-bold text-blue-50">
                <Building2 className="h-3 w-3 text-amber-300" />
                {schoolInfo.name} ({schoolInfo.schoolCode})
              </span>
            </div>
            <p className="text-xs text-blue-100 mt-0.5">
              Per-school isolated WhatsApp Cloud API &amp; DLT SMS credentials with AES-256 encryption and Lock / Unlock protection
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => toggleGroupLock(ALL_CREDENTIAL_KEYS, "ALL")}
            className="uiverse-pill-btn uiverse-pill-sm bg-amber-400/20 border border-amber-300/40 text-amber-100 text-xs cursor-pointer"
          >
            <span className="uiverse-pill-icon">
              {allVaultLocked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
            </span>
            <span className="uiverse-pill-label">
              {allVaultLocked ? "Unlock All" : "Lock All"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void loadCredentials()}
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
            <span className="uiverse-pill-label">Save Credentials</span>
          </button>
        </div>
      </div>

      {/* Live Readiness Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div
          className={`rounded-2xl border p-3.5 flex items-center justify-between ${
            smsReady
              ? "border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/20 dark:text-emerald-200"
              : "border-amber-200 bg-amber-50/80 text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/20 dark:text-amber-200"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <MessageSquareText className="h-4.5 w-4.5 shrink-0" />
            <div>
              <div className="font-extrabold">DLT SMS ({smsProvider})</div>
              <div className="text-[11px] opacity-85">
                {envStatus.apitxtKeyReady ? ".env API Key Ready" : hasSmsApiKey ? "Vault Key Ready" : "API Key Missing"} ·{" "}
                {smsTemplateId ? `DLT ID: ${smsTemplateId}` : "DLT Template ID Pending"}
              </div>
            </div>
          </div>
          {smsReady ? <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600" /> : <AlertTriangle className="h-4.5 w-4.5 text-amber-600" />}
        </div>

        <div
          className={`rounded-2xl border p-3.5 flex items-center justify-between ${
            whatsappReady
              ? "border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/20 dark:text-emerald-200"
              : "border-amber-200 bg-amber-50/80 text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/20 dark:text-amber-200"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <MessageCircle className="h-4.5 w-4.5 shrink-0" />
            <div>
              <div className="font-extrabold">WhatsApp ({whatsappProvider})</div>
              <div className="text-[11px] opacity-85">
                {whatsappReady ? "Credentials & Template Ready" : "Token / Template / URL Pending"}
              </div>
            </div>
          </div>
          {whatsappReady ? <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600" /> : <AlertTriangle className="h-4.5 w-4.5 text-amber-600" />}
        </div>

        <div
          className={`rounded-2xl border p-3.5 flex items-center justify-between ${
            envStatus.r2Ready
              ? "border-blue-200 bg-blue-50/70 text-blue-900 dark:border-blue-500/30 dark:bg-blue-950/20 dark:text-blue-200"
              : "border-slate-200 bg-slate-50 text-slate-700 dark:border-[#243456] dark:bg-[#0D162B] dark:text-slate-300"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Globe className="h-4.5 w-4.5 shrink-0" />
            <div>
              <div className="font-extrabold">Public Card Media &amp; R2</div>
              <div className="text-[11px] opacity-85 truncate max-w-[220px]">
                {publicMediaBaseUrl || envStatus.defaultPublicBaseUrl || "Uses ERP Origin"}
              </div>
            </div>
          </div>
          <ShieldCheck className="h-4.5 w-4.5 text-blue-600 shrink-0" />
        </div>
      </div>

      {/* Routing & Public Card Domain */}
      <Card className="border-slate-200 dark:border-[#243456]">
        <CardContent className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-bold text-slate-800 dark:text-slate-200">
                Active Delivery Channel
              </label>
              {renderLockBtn("deliveryChannel", "Delivery Channel")}
            </div>
            <select
              disabled={isLocked("deliveryChannel")}
              value={deliveryChannel}
              onChange={(e) => setDeliveryChannel(e.target.value)}
              className={inputClass("deliveryChannel")}
            >
              <option value="WHATSAPP">WhatsApp Only</option>
              <option value="SMS">SMS Only (APITXT DLT)</option>
              <option value="WHATSAPP_AND_SMS">WhatsApp + SMS Both</option>
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-bold text-slate-800 dark:text-slate-200">
                Public Media Base URL (For WhatsApp Image Delivery)
              </label>
              {renderLockBtn("publicMediaBaseUrl", "Media Base URL")}
            </div>
            <input
              disabled={isLocked("publicMediaBaseUrl")}
              value={publicMediaBaseUrl}
              onChange={(e) => setPublicMediaBaseUrl(e.target.value)}
              placeholder={envStatus.defaultPublicBaseUrl || "https://schooliqcrm.srpskanhra.com"}
              className={inputClass("publicMediaBaseUrl")}
            />
          </div>
        </CardContent>
      </Card>

      {/* Main Split: WhatsApp Vault + DLT SMS Vault */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        {/* WhatsApp Gateway Vault */}
        <Card className="border-slate-200 dark:border-[#243456]">
          <CardContent className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-[#1E2B48]">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                  <MessageCircle className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    WhatsApp Gateway Credentials
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Meta Cloud API or Custom Relay Webhook
                  </p>
                </div>
              </div>

              <button
                type="button"
                title={waAllLocked ? "Unlock WhatsApp" : "Lock WhatsApp"}
                onClick={() => toggleGroupLock(WHATSAPP_KEYS, "WA_GROUP")}
                className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0D162B] hover:bg-slate-50 text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <span className="uiverse-pill-icon">
                  {waAllLocked ? <Unlock className="h-3.5 w-3.5 text-amber-600" /> : <Lock className="h-3.5 w-3.5 text-slate-500" />}
                </span>
                <span className="uiverse-pill-label">
                  {waAllLocked ? "Unlock WhatsApp" : "Lock WhatsApp"}
                </span>
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-bold">WhatsApp Provider</label>
                {renderLockBtn("whatsappProvider", "WhatsApp Provider")}
              </div>
              <select
                disabled={isLocked("whatsappProvider")}
                value={whatsappProvider}
                onChange={(e) => setWhatsappProvider(e.target.value)}
                className={inputClass("whatsappProvider")}
              >
                <option value="NONE">Disabled / Not Configured</option>
                <option value="META_CLOUD">Meta WhatsApp Business Cloud API</option>
                <option value="CUSTOM_WEBHOOK">Custom WhatsApp Webhook</option>
              </select>
            </div>

            {whatsappProvider === "META_CLOUD" && (
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold">Phone Number ID</label>
                    {renderLockBtn("whatsappPhoneNumberId", "Phone Number ID")}
                  </div>
                  <input
                    disabled={isLocked("whatsappPhoneNumberId")}
                    value={whatsappPhoneNumberId}
                    onChange={(e) => setWhatsappPhoneNumberId(e.target.value)}
                    placeholder="e.g. 582910475123456"
                    className={inputClass("whatsappPhoneNumberId")}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold flex items-center gap-1.5">
                      WhatsApp Cloud API Access Token
                      {hasWhatsappToken && (
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-full">
                          {whatsappTokenSource === "TENANT_VAULT" ? "Encrypted Vault" : "Env Ready"}
                        </span>
                      )}
                      {whatsappTokenSource === "TENANT_VAULT" && !isLocked("whatsappToken") && (
                        <button
                          type="button"
                          disabled={clearingKey === "WA"}
                          onClick={() => void handleClearSecret("WA")}
                          className="inline-flex items-center gap-1 text-[10px] text-rose-600 hover:text-rose-700 underline cursor-pointer"
                        >
                          <RotateCcw className="h-2.5 w-2.5" /> Clear
                        </button>
                      )}
                    </span>
                    {renderLockBtn("whatsappToken", "WhatsApp Token")}
                  </div>
                  <div className="relative">
                    <input
                      disabled={isLocked("whatsappToken")}
                      type={showWaToken ? "text" : "password"}
                      value={whatsappToken}
                      onChange={(e) => setWhatsappToken(e.target.value)}
                      placeholder={
                        hasWhatsappToken
                          ? "•••••••••••••••••••• (leave blank to keep stored token)"
                          : "Paste permanent Meta Graph API Token"
                      }
                      className={`${inputClass("whatsappToken")} pr-9`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowWaToken((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showWaToken ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-bold">Approved Template Name</label>
                      {renderLockBtn("whatsappTemplateName", "Template Name")}
                    </div>
                    <input
                      disabled={isLocked("whatsappTemplateName")}
                      value={whatsappTemplateName}
                      onChange={(e) => setWhatsappTemplateName(e.target.value)}
                      placeholder="e.g. school_birthday_wish"
                      className={inputClass("whatsappTemplateName")}
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-bold">Template Language</label>
                      {renderLockBtn("whatsappLanguage", "Language")}
                    </div>
                    <select
                      disabled={isLocked("whatsappLanguage")}
                      value={whatsappLanguage}
                      onChange={(e) => setWhatsappLanguage(e.target.value)}
                      className={inputClass("whatsappLanguage")}
                    >
                      <option value="en">English (en)</option>
                      <option value="en_US">English US (en_US)</option>
                      <option value="hi">Hindi (hi)</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {whatsappProvider === "CUSTOM_WEBHOOK" && (
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold">Webhook URL</label>
                    {renderLockBtn("whatsappWebhookUrl", "Webhook URL")}
                  </div>
                  <input
                    disabled={isLocked("whatsappWebhookUrl")}
                    value={whatsappWebhookUrl}
                    onChange={(e) => setWhatsappWebhookUrl(e.target.value)}
                    placeholder="https://your-whatsapp-provider/api/send"
                    className={inputClass("whatsappWebhookUrl")}
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold flex items-center gap-1.5">
                      Webhook API Token
                      {hasWhatsappToken && (
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-full">
                          Vaulted
                        </span>
                      )}
                    </span>
                    {renderLockBtn("whatsappToken", "API Token")}
                  </div>
                  <div className="relative">
                    <input
                      disabled={isLocked("whatsappToken")}
                      type={showWaToken ? "text" : "password"}
                      value={whatsappToken}
                      onChange={(e) => setWhatsappToken(e.target.value)}
                      placeholder={hasWhatsappToken ? "•••••••••••• (leave blank to keep)" : "Bearer / Webhook API Token"}
                      className={`${inputClass("whatsappToken")} pr-9`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowWaToken((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showWaToken ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {whatsappProvider === "NONE" && (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-[#253456] p-4 text-slate-500 text-center">
                Select <strong>Meta WhatsApp Business Cloud API</strong> or <strong>Custom WhatsApp Webhook</strong> above to configure WhatsApp credentials.
              </div>
            )}
          </CardContent>
        </Card>

        {/* DLT SMS Gateway (APITXT) Vault */}
        <Card className="border-slate-200 dark:border-[#243456]">
          <CardContent className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-[#1E2B48]">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 flex items-center justify-center">
                  <MessageSquareText className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    DLT SMS Credentials (APITXT)
                    {envStatus.apitxtKeyReady && (
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                        .env Key Active ({envStatus.apitxtSenderId})
                      </span>
                    )}
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    TRAI DLT compliant SMS parameters for automated 06:00 AM delivery
                  </p>
                </div>
              </div>

              <button
                type="button"
                title={smsAllLocked ? "Unlock SMS" : "Lock SMS"}
                onClick={() => toggleGroupLock(SMS_KEYS, "SMS_GROUP")}
                className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0D162B] hover:bg-slate-50 text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <span className="uiverse-pill-icon">
                  {smsAllLocked ? <Unlock className="h-3.5 w-3.5 text-amber-600" /> : <Lock className="h-3.5 w-3.5 text-slate-500" />}
                </span>
                <span className="uiverse-pill-label">
                  {smsAllLocked ? "Unlock SMS" : "Lock SMS"}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold">SMS Provider</label>
                  {renderLockBtn("smsProvider", "SMS Provider")}
                </div>
                <select
                  disabled={isLocked("smsProvider")}
                  value={smsProvider}
                  onChange={(e) => setSmsProvider(e.target.value)}
                  className={inputClass("smsProvider")}
                >
                  <option value="APITXT">APITXT (ERP Integrated)</option>
                  <option value="CUSTOM_HTTP">Custom HTTP SMS</option>
                  <option value="NONE">Disabled</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold">DLT Sender ID</label>
                  {renderLockBtn("smsSenderId", "Sender ID")}
                </div>
                <input
                  disabled={isLocked("smsSenderId")}
                  value={smsSenderId}
                  onChange={(e) => setSmsSenderId(e.target.value)}
                  placeholder="SCHLIQ"
                  className={inputClass("smsSenderId")}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold">DLT Template ID (Required)</label>
                  {renderLockBtn("smsTemplateId", "DLT Template ID")}
                </div>
                <input
                  disabled={isLocked("smsTemplateId")}
                  value={smsTemplateId}
                  onChange={(e) => setSmsTemplateId(e.target.value)}
                  placeholder="1707XXXXXXXXXXXXXXX"
                  className={inputClass("smsTemplateId")}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold">DLT PE ID (Entity ID)</label>
                  {renderLockBtn("smsPeId", "DLT PE ID")}
                </div>
                <input
                  disabled={isLocked("smsPeId")}
                  value={smsPeId}
                  onChange={(e) => setSmsPeId(e.target.value)}
                  placeholder="1101XXXXXXXXXXXXXXX (optional)"
                  className={inputClass("smsPeId")}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold flex items-center gap-1.5">
                  APITXT API Key Override
                  {hasSmsApiKey && (
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-full">
                      {smsKeySource === "SERVER_ENV" ? "Using .env APITXT_API_KEY" : "Vault Override"}
                    </span>
                  )}
                  {smsKeySource === "TENANT_VAULT" && !isLocked("smsApiKey") && (
                    <button
                      type="button"
                      disabled={clearingKey === "SMS"}
                      onClick={() => void handleClearSecret("SMS")}
                      className="inline-flex items-center gap-1 text-[10px] text-rose-600 hover:text-rose-700 underline cursor-pointer"
                    >
                      <RotateCcw className="h-2.5 w-2.5" /> Revert to .env
                    </button>
                  )}
                </span>
                {renderLockBtn("smsApiKey", "SMS API Key")}
              </div>
              <div className="relative">
                <input
                  disabled={isLocked("smsApiKey")}
                  type={showSmsKey ? "text" : "password"}
                  value={smsApiKey}
                  onChange={(e) => setSmsApiKey(e.target.value)}
                  placeholder={
                    hasSmsApiKey
                      ? "•••••••• (pre-configured in .env — leave blank to keep)"
                      : "Enter APITXT / SMS API Key"
                  }
                  className={`${inputClass("smsApiKey")} pr-9`}
                />
                <button
                  type="button"
                  onClick={() => setShowSmsKey((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showSmsKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-bold">SMS Endpoint URL</label>
                {renderLockBtn("smsApiUrl", "SMS Endpoint")}
              </div>
              <input
                disabled={isLocked("smsApiUrl")}
                value={smsApiUrl}
                onChange={(e) => setSmsApiUrl(e.target.value)}
                placeholder="https://apitxt.com/api/sendSMS"
                className={inputClass("smsApiUrl")}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Live Credentials Verification Bar */}
      <Card className="border-slate-200 dark:border-[#243456]">
        <CardContent className="p-5 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Send className="h-4 w-4 text-blue-600" />
                Live Gateway Ping &amp; Credential Test
              </h2>
              <p className="text-[11px] text-slate-400">
                Save changes first, then send an actual provider test message to verify credentials (never marks fake Delivered).
              </p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={(e) => void handleSave(e, true)}
              className="uiverse-pill-btn uiverse-pill-sm bg-emerald-600 text-white text-xs cursor-pointer"
            >
              <span className="uiverse-pill-icon">
                <Lock className="h-3.5 w-3.5" />
              </span>
              <span className="uiverse-pill-label">Save &amp; Lock All</span>
            </button>
          </div>

          <div className="rounded-xl border border-slate-200/80 dark:border-[#253456] bg-slate-50/70 dark:bg-[#0B1222] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="truncate">
              <span className="font-bold text-slate-600 dark:text-slate-300">
                Delivery Receipt Webhook:{" "}
              </span>
              <code className="text-blue-700 dark:text-blue-300">{deliveryWebhookEndpoint}</code>
            </div>
            <button
              type="button"
              title="Copy Delivery Webhook URL"
              onClick={copyDeliveryWebhook}
              className="uiverse-pill-btn uiverse-pill-sm bg-blue-50 text-blue-700 hover:bg-blue-600 hover:text-white text-[11px] cursor-pointer"
            >
              <span className="uiverse-pill-icon">
                <Copy className="h-3 w-3" />
              </span>
              <span className="uiverse-pill-label">Copy URL</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block font-bold mb-1">Test Channel</label>
              <select
                value={testChannel}
                onChange={(e) => setTestChannel(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2"
              >
                <option value="SMS">SMS (APITXT)</option>
                <option value="WHATSAPP">WhatsApp</option>
                <option value="WHATSAPP_AND_SMS">WhatsApp + SMS</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label className="font-bold">Admin / Test Mobile Number</label>
                {testChannel !== "SMS" && (
                  <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeSampleCard}
                      onChange={(e) => setIncludeSampleCard(e.target.checked)}
                      className="h-3.5 w-3.5 accent-blue-600"
                    />
                    Attach Sample PNG Card
                  </label>
                )}
              </div>
              <input
                value={testMobile}
                onChange={(e) => setTestMobile(e.target.value)}
                placeholder="Enter 10-digit test mobile (e.g. 9876543210)"
                className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2"
              />
            </div>

            <button
              type="button"
              disabled={testing}
              onClick={() => void handleTestPing()}
              className="uiverse-pill-btn uiverse-pill-sm bg-[#103D8C] text-white text-xs justify-center cursor-pointer"
            >
              <span className="uiverse-pill-icon">
                {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              </span>
              <span className="uiverse-pill-label">Send Test Ping</span>
            </button>
          </div>

          {testResult && (
            <div
              className={`rounded-xl border p-3.5 space-y-2 ${
                testResult.success
                  ? "border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/30 dark:bg-emerald-950/20"
                  : "border-rose-200 bg-rose-50/80 dark:border-rose-500/30 dark:bg-rose-950/20"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 font-extrabold">
                <span>
                  Gateway Result: {testResult.status}
                </span>
                <div className="flex items-center gap-3">
                  {testResult.sampleCardUrl && (
                    <a
                      href={resolveMediaSrc(testResult.sampleCardUrl) || testResult.sampleCardUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-700 underline font-bold text-[11px]"
                    >
                      View Attached Test Card ↗
                    </a>
                  )}
                  {testResult.failureReason && (
                    <span className="text-rose-700 dark:text-rose-300 font-semibold">
                      {testResult.failureReason}
                    </span>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {testResult.attempts.map((a, idx) => (
                  <div
                    key={`${a.channel}-${idx}`}
                    className="rounded-lg bg-white/90 dark:bg-[#0B1222] border border-slate-200/80 dark:border-[#253456] p-2.5 text-[11px] space-y-1"
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span>
                        {a.channel} · {a.providerName}
                      </span>
                      <span
                        className={
                          a.status === "SENT" ? "text-emerald-600" : "text-rose-600"
                        }
                      >
                        {a.status} {a.httpStatus ? `(HTTP ${a.httpStatus})` : ""}
                      </span>
                    </div>
                    {a.providerMessageId && (
                      <div className="text-slate-600 dark:text-slate-300">
                        Message ID: <code>{a.providerMessageId}</code>
                      </div>
                    )}
                    {a.errorMessage && (
                      <div className="text-rose-600 dark:text-rose-300">{a.errorMessage}</div>
                    )}
                    {a.requestSummary && (
                      <div className="text-slate-400 truncate">{a.requestSummary}</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </form>
  );
};
