"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ChevronRight,
  Copy,
  CreditCard,
  Home,
  Lock,
  LockOpen,
  Save,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { getActiveAuthSession } from "@/services/masterAdminStore";
import { useToast } from "@/components/ui/Toast";

interface VaultSummary {
  razorpayKeyId: string;
  hasRazorpayKeySecret: boolean;
  hasRazorpayWebhookSecret: boolean;
  whatsappProvider: string;
  whatsappPhoneNumberId: string;
  hasWhatsappToken: boolean;
  whatsappWebhookUrl: string;
  whatsappAdmitTemplateName: string;
  whatsappDemandTemplateName: string;
  whatsappReportTemplateName: string;
  smsProvider: string;
  hasSmsApiKey: boolean;
  smsSenderId: string;
  smsDemandTemplateId: string;
  autoSendAdmitOnFeePaid: boolean;
  lockedFields: string[];
}

export const ExamSettingsVaultView: React.FC = () => {
  const { success, error } = useToast();
  const [vault, setVault] = useState<VaultSummary>({
    razorpayKeyId: "",
    hasRazorpayKeySecret: false,
    hasRazorpayWebhookSecret: false,
    whatsappProvider: "NONE",
    whatsappPhoneNumberId: "",
    hasWhatsappToken: false,
    whatsappWebhookUrl: "",
    whatsappAdmitTemplateName: "",
    whatsappDemandTemplateName: "",
    whatsappReportTemplateName: "",
    smsProvider: "NONE",
    hasSmsApiKey: false,
    smsSenderId: "",
    smsDemandTemplateId: "",
    autoSendAdmitOnFeePaid: true,
    lockedFields: [],
  });
  const [razorpayKeySecret, setRazorpayKeySecret] = useState("");
  const [razorpayWebhookSecret, setRazorpayWebhookSecret] = useState("");
  const [whatsappToken, setWhatsappToken] = useState("");
  const [smsApiKey, setSmsApiKey] = useState("");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const s = getActiveAuthSession();
      const tid = s?.tenant?.id || "<school-tenant-id>";
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      setWebhookUrl(`${origin}/api/report-card/webhooks/razorpay/${tid}`);
    });
    fetch("/api/report-card/vault", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setVault(d);
      })
      .catch(() => null);
    return () => cancelAnimationFrame(raf);
  }, []);

  const isLocked = (field: string) => vault.lockedFields.includes(field);
  const toggleLock = (field: string) => {
    setVault((prev) => ({
      ...prev,
      lockedFields: prev.lockedFields.includes(field)
        ? prev.lockedFields.filter((f) => f !== field)
        : [...prev.lockedFields, field],
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        razorpayMode: "SCHOOL_OWN",
        razorpayKeyId: vault.razorpayKeyId,
        whatsappProvider: vault.whatsappProvider,
        whatsappPhoneNumberId: vault.whatsappPhoneNumberId,
        whatsappWebhookUrl: vault.whatsappWebhookUrl,
        whatsappAdmitTemplateName: vault.whatsappAdmitTemplateName,
        whatsappDemandTemplateName: vault.whatsappDemandTemplateName,
        whatsappReportTemplateName: vault.whatsappReportTemplateName,
        smsProvider: vault.smsProvider,
        smsSenderId: vault.smsSenderId,
        smsDemandTemplateId: vault.smsDemandTemplateId,
        autoSendAdmitOnFeePaid: vault.autoSendAdmitOnFeePaid,
        lockedFields: vault.lockedFields,
      };
      if (razorpayKeySecret.trim()) payload.razorpayKeySecret = razorpayKeySecret.trim();
      if (razorpayWebhookSecret.trim()) payload.razorpayWebhookSecret = razorpayWebhookSecret.trim();
      if (whatsappToken.trim()) payload.whatsappToken = whatsappToken.trim();
      if (smsApiKey.trim()) payload.smsApiKey = smsApiKey.trim();

      const res = await fetch("/api/report-card/vault", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to save vault settings.");
      const updated = await res.json();
      setVault(updated);
      setRazorpayKeySecret("");
      setRazorpayWebhookSecret("");
      setWhatsappToken("");
      setSmsApiKey("");
      success("Examination credentials saved securely (AES-256-GCM encrypted).");
    } catch (e) {
      error(e instanceof Error ? e.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  const renderLockBtn = (field: string) => (
    <button
      type="button"
      onClick={() => toggleLock(field)}
      title={isLocked(field) ? "Unlock field" : "Lock field"}
      className={`no-btn-anim rounded-lg p-1.5 ${isLocked(field) ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-500"}`}
    >
      {isLocked(field) ? <Lock className="h-3.5 w-3.5" /> : <LockOpen className="h-3.5 w-3.5" />}
    </button>
  );

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0B1E47] to-[#1D4ED8] text-white shadow-lg">
            <Settings className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">
              Examination Settings &amp; Credentials Vault
            </h1>
            <p className="text-xs font-medium text-slate-500">
              Per-school encrypted WhatsApp &amp; DLT SMS configuration with field-level lock/unlock
            </p>
          </div>
        </div>
        <nav className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          <Link href="/" className="hover:text-blue-600"><Home className="h-3.5 w-3.5" /></Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          <span>Examination</span>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          <span className="text-blue-700">Settings Vault</span>
        </nav>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* WhatsApp Settings */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#243456] dark:bg-[#111B30] space-y-3.5">
          <h3 className="flex items-center gap-2 border-b pb-2 text-sm font-extrabold">
            <ShieldCheck className="h-4 w-4 text-emerald-600" /> WhatsApp Delivery Settings
          </h3>

          <div className="flex items-center gap-2">
            <div className="flex-1">
              <label className="mb-1 block text-[11px] font-bold text-slate-600">WhatsApp Provider</label>
              <select
                disabled={isLocked("whatsappProvider")}
                value={vault.whatsappProvider}
                onChange={(e) => setVault((p) => ({ ...p, whatsappProvider: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold disabled:opacity-60 dark:border-[#2A3B5F] dark:bg-[#0D1628]"
              >
                <option value="NONE">Disabled / None</option>
                <option value="META_CLOUD">Meta WhatsApp Business Cloud API</option>
                <option value="WEBHOOK">Custom WhatsApp Webhook</option>
              </select>
            </div>
            <div className="pt-5">{renderLockBtn("whatsappProvider")}</div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1">
              <label className="mb-1 block text-[11px] font-bold text-slate-600">Phone Number ID</label>
              <input
                disabled={isLocked("whatsappPhoneNumberId")}
                value={vault.whatsappPhoneNumberId}
                onChange={(e) => setVault((p) => ({ ...p, whatsappPhoneNumberId: e.target.value }))}
                placeholder="Meta Phone Number ID"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold disabled:opacity-60 dark:border-[#2A3B5F] dark:bg-[#0D1628]"
              />
            </div>
            <div className="pt-5">{renderLockBtn("whatsappPhoneNumberId")}</div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1">
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                Access Token {vault.hasWhatsappToken && <span className="text-emerald-600">(Saved Encrypted)</span>}
              </label>
              <input
                type="password"
                disabled={isLocked("whatsappToken")}
                value={whatsappToken}
                onChange={(e) => setWhatsappToken(e.target.value)}
                placeholder="Enter new token to replace"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold disabled:opacity-60 dark:border-[#2A3B5F] dark:bg-[#0D1628]"
              />
            </div>
            <div className="pt-5">{renderLockBtn("whatsappToken")}</div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1">
              <label className="mb-1 block text-[11px] font-bold text-slate-600">Admit Card Template Name</label>
              <input
                disabled={isLocked("whatsappAdmitTemplateName")}
                value={vault.whatsappAdmitTemplateName}
                onChange={(e) => setVault((p) => ({ ...p, whatsappAdmitTemplateName: e.target.value }))}
                placeholder="e.g. exam_admit_card_v1"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold disabled:opacity-60 dark:border-[#2A3B5F] dark:bg-[#0D1628]"
              />
            </div>
            <div className="pt-5">{renderLockBtn("whatsappAdmitTemplateName")}</div>
          </div>
        </div>

        {/* SMS / DLT Settings */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#243456] dark:bg-[#111B30] space-y-3.5">
          <h3 className="flex items-center gap-2 border-b pb-2 text-sm font-extrabold">
            <ShieldCheck className="h-4 w-4 text-blue-600" /> SMS / DLT Gateway Settings
          </h3>

          <div className="flex items-center gap-2">
            <div className="flex-1">
              <label className="mb-1 block text-[11px] font-bold text-slate-600">SMS Provider</label>
              <select
                disabled={isLocked("smsProvider")}
                value={vault.smsProvider}
                onChange={(e) => setVault((p) => ({ ...p, smsProvider: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold disabled:opacity-60 dark:border-[#2A3B5F] dark:bg-[#0D1628]"
              >
                <option value="NONE">Disabled / None</option>
                <option value="APITXT">APITXT (DLT Approved)</option>
              </select>
            </div>
            <div className="pt-5">{renderLockBtn("smsProvider")}</div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1">
              <label className="mb-1 block text-[11px] font-bold text-slate-600">Sender ID</label>
              <input
                disabled={isLocked("smsSenderId")}
                value={vault.smsSenderId}
                onChange={(e) => setVault((p) => ({ ...p, smsSenderId: e.target.value }))}
                placeholder="SCHLIQ"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold disabled:opacity-60 dark:border-[#2A3B5F] dark:bg-[#0D1628]"
              />
            </div>
            <div className="pt-5">{renderLockBtn("smsSenderId")}</div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1">
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                SMS API Key {vault.hasSmsApiKey && <span className="text-emerald-600">(Saved Encrypted)</span>}
              </label>
              <input
                type="password"
                disabled={isLocked("smsApiKey")}
                value={smsApiKey}
                onChange={(e) => setSmsApiKey(e.target.value)}
                placeholder="Enter new API key"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold disabled:opacity-60 dark:border-[#2A3B5F] dark:bg-[#0D1628]"
              />
            </div>
            <div className="pt-5">{renderLockBtn("smsApiKey")}</div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1">
              <label className="mb-1 block text-[11px] font-bold text-slate-600">DLT Demand Template ID</label>
              <input
                disabled={isLocked("smsDemandTemplateId")}
                value={vault.smsDemandTemplateId}
                onChange={(e) => setVault((p) => ({ ...p, smsDemandTemplateId: e.target.value }))}
                placeholder="Approved DLT Template ID"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold disabled:opacity-60 dark:border-[#2A3B5F] dark:bg-[#0D1628]"
              />
            </div>
            <div className="pt-5">{renderLockBtn("smsDemandTemplateId")}</div>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-emerald-800">
            All API keys &amp; webhook secrets are encrypted using AES-256-GCM before storing.
          </div>
        </div>
      </div>

      {/* Per-School Self-Service Razorpay Card */}
      <div className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm dark:border-blue-500/30 dark:bg-[#111B30] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-[#243456]">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
            <CreditCard className="h-4 w-4 text-blue-600" /> Razorpay Payment Gateway (Per-School Self-Service)
          </h3>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-emerald-700">
            <input
              type="checkbox"
              checked={vault.autoSendAdmitOnFeePaid}
              onChange={(e) => setVault((p) => ({ ...p, autoSendAdmitOnFeePaid: e.target.checked }))}
              className="h-4 w-4 accent-emerald-600"
            />
            Auto-send Admit Card on WhatsApp after payment
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <label className="mb-1 block text-[11px] font-bold text-slate-600">Razorpay Key ID</label>
              <input
                disabled={isLocked("razorpayKeyId")}
                value={vault.razorpayKeyId}
                onChange={(e) => setVault((p) => ({ ...p, razorpayKeyId: e.target.value }))}
                placeholder="rzp_live_..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold disabled:opacity-60 dark:border-[#2A3B5F] dark:bg-[#0D1628]"
              />
            </div>
            <div className="pt-5">{renderLockBtn("razorpayKeyId")}</div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1">
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                Key Secret {vault.hasRazorpayKeySecret && <span className="text-emerald-600">(Saved Encrypted)</span>}
              </label>
              <input
                type="password"
                disabled={isLocked("razorpayKeySecret")}
                value={razorpayKeySecret}
                onChange={(e) => setRazorpayKeySecret(e.target.value)}
                placeholder="Enter Key Secret"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold disabled:opacity-60 dark:border-[#2A3B5F] dark:bg-[#0D1628]"
              />
            </div>
            <div className="pt-5">{renderLockBtn("razorpayKeySecret")}</div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1">
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                Webhook Secret {vault.hasRazorpayWebhookSecret && <span className="text-emerald-600">(Saved Encrypted)</span>}
              </label>
              <input
                type="password"
                disabled={isLocked("razorpayWebhookSecret")}
                value={razorpayWebhookSecret}
                onChange={(e) => setRazorpayWebhookSecret(e.target.value)}
                placeholder="Enter Webhook Secret"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold disabled:opacity-60 dark:border-[#2A3B5F] dark:bg-[#0D1628]"
              />
            </div>
            <div className="pt-5">{renderLockBtn("razorpayWebhookSecret")}</div>
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 p-3 dark:bg-[#0D1628]">
          <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            School Webhook URL (Paste in Razorpay Dashboard &rarr; Webhooks &rarr; Event: payment_link.paid)
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 truncate rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-blue-700 dark:border-[#2A3B5F] dark:bg-[#111B30] dark:text-sky-300">
              {webhookUrl || "/api/report-card/webhooks/razorpay/<tenantId>"}
            </code>
            <button
              type="button"
              onClick={() => {
                if (webhookUrl) navigator.clipboard.writeText(webhookUrl);
                success("Webhook URL copied!");
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700"
            >
              <Copy className="h-3.5 w-3.5" /> Copy
            </button>
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-xs font-bold text-white shadow hover:bg-blue-700 disabled:opacity-60"
        >
          <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save Encrypted Vault Settings"}
        </button>
      </div>
    </div>
  );
};
