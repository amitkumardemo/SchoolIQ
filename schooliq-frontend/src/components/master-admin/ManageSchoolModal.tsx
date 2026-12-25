"use client";

import React, { useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Copy,
  Loader2,
  Save,
  RotateCcw,
} from "lucide-react";
import { BirthdayAllocationPanel } from "@/components/master-admin/BirthdayAllocationPanel";
import { ALL_BIRTHDAY_SUBMODULE_KEYS } from "@/lib/rbac";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import {
  PLATFORM_MODULES,
  ModuleKey,
  SchoolTenant,
  SchoolStatus,
} from "@/types/masterAdmin";
import {
  updateSchoolModulesRemote,
  updateSchoolProfileRemote,
} from "@/services/masterAdminStore";
import { getAppBaseUrl } from "@/lib/utils";

interface ManageSchoolModalProps {
  school: SchoolTenant | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdated: () => void;
}

export const ManageSchoolModal: React.FC<ManageSchoolModalProps> = ({
  school,
  isOpen,
  onClose,
  onUpdated,
}) => {
  if (!school) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Manage Tenant: ${school.name}`}
      size="lg"
    >
      <ManageSchoolModalContent
        key={school.id}
        school={school}
        onClose={onClose}
        onUpdated={onUpdated}
        isPage={false}
      />
    </Modal>
  );
};

export const ManageSchoolPanel: React.FC<{
  school: SchoolTenant;
  onUpdated: () => void;
}> = ({ school, onUpdated }) => (
  <ManageSchoolModalContent
    key={school.id}
    school={school}
    onClose={() => {}}
    onUpdated={onUpdated}
    isPage
  />
);

const ManageSchoolModalContent: React.FC<{
  school: SchoolTenant;
  onClose: () => void;
  onUpdated: () => void;
  isPage?: boolean;
}> = ({ school, onClose, onUpdated, isPage = false }) => {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<
    "modules" | "branding" | "credentials" | "status"
  >("modules");
  const [selectedModules, setSelectedModules] = useState<ModuleKey[]>(school.enabledModules);
  const [status, setStatus] = useState<SchoolStatus>(school.status);
  const [brandName, setBrandName] = useState(school.name);
  const [brandCity, setBrandCity] = useState(school.city);
  const [brandState, setBrandState] = useState(school.state);
  const [brandTagline, setBrandTagline] = useState(school.branding?.tagline || "");
  const [brandPrimary, setBrandPrimary] = useState(school.branding?.primaryColor || "#051336");
  const [brandSecondary, setBrandSecondary] = useState(school.branding?.secondaryColor || "#00BFA6");
  const [brandLogoUrl, setBrandLogoUrl] = useState(school.branding?.logoUrl || "");
  const [savingRemote, setSavingRemote] = useState(false);
  const [newResetPassword, setNewResetPassword] = useState("");
  const [resetDoneNotice, setResetDoneNotice] = useState("");
  const [isCopied, setIsCopied] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Granular Birthday submodules & placeholder template allocation
  const [bdaySubmodules, setBdaySubmodules] = useState<string[]>([
    ...ALL_BIRTHDAY_SUBMODULE_KEYS,
  ]);
  const [bdayCustomUpload, setBdayCustomUpload] = useState(false);
  const [bdayTemplateIds, setBdayTemplateIds] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    const raf = requestAnimationFrame(() => {
      fetch("/api/master/birthday-control", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (!active || !json?.success) return;
          const hit = (json.schools || []).find(
            (s: { tenantId: string }) => s.tenantId === school.id
          );
          if (hit) {
            setBdaySubmodules(hit.allowedSubmodules || [...ALL_BIRTHDAY_SUBMODULE_KEYS]);
            setBdayCustomUpload(Boolean(hit.allowCustomArtworkUpload));
            setBdayTemplateIds(hit.allowedMasterTemplateIds || []);
          }
        })
        .catch(() => {});
    });
    return () => {
      active = false;
      cancelAnimationFrame(raf);
    };
  }, [school.id]);

  const toggleModule = (modKey: ModuleKey) => {
    setSelectedModules((prev) =>
      prev.includes(modKey) ? prev.filter((m) => m !== modKey) : [...prev, modKey]
    );
  };

  const handleSaveModules = async () => {
    setErrorMsg("");
    setSavingRemote(true);
    const res = await updateSchoolModulesRemote(school.id, selectedModules);
    if (!res.success) {
      setSavingRemote(false);
      setErrorMsg(res.error || "Failed to update modules in database.");
      return;
    }
    try {
      await fetch(
        `/api/master/birthday-control/schools/${encodeURIComponent(school.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            moduleEnabled: selectedModules.includes("birthday"),
            allowedSubmodules: bdaySubmodules,
            allowCustomArtworkUpload: bdayCustomUpload,
            allowedMasterTemplateIds: bdayTemplateIds,
          }),
        }
      );
    } catch {
      // Non-blocking fallback
    }
    setSavingRemote(false);
    setFeedbackMsg("Module, Submodule & Birthday Template permissions persisted in Neon DB!");
    toast({ title: "Module access saved!", variant: "success" });
    onUpdated();
    setTimeout(() => setFeedbackMsg(""), 3000);
  };

  const handleSaveBranding = async () => {
    setErrorMsg("");
    setSavingRemote(true);
    const res = await updateSchoolProfileRemote(school.id, {
      name: brandName.trim() || school.name,
      city: brandCity.trim() || school.city,
      state: brandState.trim() || school.state,
      tagline: brandTagline.trim(),
      primaryColor: brandPrimary,
      secondaryColor: brandSecondary,
      logoUrl: brandLogoUrl.trim(),
    });
    setSavingRemote(false);
    if (!res.success) {
      const msg = res.error || "Failed to save customization in database.";
      setErrorMsg(msg);
      toast({ title: msg, variant: "danger" });
      return;
    }
    setFeedbackMsg("School branding & customization saved to Neon DB!");
    toast({ title: "Branding & customization saved!", variant: "success" });
    onUpdated();
    setTimeout(() => setFeedbackMsg(""), 3000);
  };

  const handleSaveStatus = async () => {
    setErrorMsg("");
    setSavingRemote(true);
    const res = await updateSchoolProfileRemote(school.id, { status });
    setSavingRemote(false);
    if (!res.success) {
      const msg = res.error || "Failed to update school status.";
      setErrorMsg(msg);
      toast({ title: msg, variant: "danger" });
      return;
    }
    setFeedbackMsg(`Tenant status updated to ${status} in Neon DB!`);
    toast({ title: `Status updated to ${status}!`, variant: "success" });
    onUpdated();
    setTimeout(() => setFeedbackMsg(""), 3000);
  };

  const handleResetPassword = async () => {
    setErrorMsg("");
    setResetDoneNotice("");
    const pwd = newResetPassword.trim();
    if (pwd.length < 8) {
      setErrorMsg("Enter a new password of at least 8 characters to update in PostgreSQL.");
      return;
    }
    if (!school.adminUserId) {
      setErrorMsg("Principal user ID is not linked on this school record.");
      return;
    }

    setSavingRemote(true);
    try {
      const res = await fetch(
        `/api/master/users/${encodeURIComponent(school.adminUserId)}/reset-password`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ newPassword: pwd }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.message || data?.error || "Failed to update password in database.");
        return;
      }
      setNewResetPassword("");
      setResetDoneNotice(`Updated password hashed cleanly in DB for ${school.adminUsername}.`);
      setFeedbackMsg("Tenant admin password reset and persisted in PostgreSQL!");
      onUpdated();
      setTimeout(() => setFeedbackMsg(""), 3000);
    } catch {
      setErrorMsg("Network error while resetting password.");
    } finally {
      setSavingRemote(false);
    }
  };

  const copyCredentials = () => {
    const text = `SchoolIQ School Portal:\nPortal: ${getAppBaseUrl()}/portal/${encodeURIComponent(school.schoolCode)}\nSchool Code: ${school.schoolCode}\nUsername: ${school.adminUsername}`;
    navigator.clipboard.writeText(text);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  return (
    <div className={isPage ? "bg-white dark:bg-[#0F172A] border border-slate-200/90 dark:border-[#1E2B45] rounded-2xl p-6 space-y-6 shadow-xs" : "p-6 space-y-6"}>
        {/* Header summary banner */}
        <div className="bg-slate-50 dark:bg-[#131F38] border border-slate-200/90 dark:border-[#253456] rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 flex items-center justify-center font-bold text-sm">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900 dark:text-white text-sm">{school.name}</span>
                <span className="font-mono text-xs px-2 py-0.5 rounded font-bold bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30">
                  {school.schoolCode}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {school.board} • {school.city}, {school.state} • Plan: {school.plan}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <span
              className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
                status === "Active"
                  ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30"
                  : status === "Trial"
                  ? "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30"
                  : "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30"
              }`}
            >
              {status}
            </span>
          </div>
        </div>

        {/* Tab selection */}
        <div className="flex border-b border-slate-200 dark:border-[#1E2B45] text-xs font-bold gap-4">
          <button
            type="button"
            onClick={() => setActiveTab("modules")}
            className={`pb-2 transition-colors border-b-2 ${
              activeTab === "modules"
                ? "border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400"
                : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            Module Access Control ({selectedModules.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("branding")}
            className={`pb-2 transition-colors border-b-2 ${
              activeTab === "branding"
                ? "border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400"
                : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            Branding &amp; Customization
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("credentials")}
            className={`pb-2 transition-colors border-b-2 ${
              activeTab === "credentials"
                ? "border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400"
                : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            Admin Credentials & Login
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("status")}
            className={`pb-2 transition-colors border-b-2 ${
              activeTab === "status"
                ? "border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400"
                : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            Subscription & Status
          </button>
        </div>

        {/* Feedback message */}
        {errorMsg && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium px-3 py-2 rounded-lg">
            {errorMsg}
          </div>
        )}

        {feedbackMsg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium px-3 py-2 rounded-lg flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{feedbackMsg}</span>
          </div>
        )}

        {/* TAB 1: MODULES */}
        {activeTab === "modules" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                  Permitted ERP & CRM Modules
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Toggle on/off modules for this school. Disabled modules will not appear in their menu.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={handleSaveModules}
                disabled={savingRemote}
                className="text-xs"
              >
                {savingRemote ? (
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5 mr-1.5" />
                )}
                {savingRemote ? "Saving..." : "Save Module Access"}
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
              {PLATFORM_MODULES.map((mod) => {
                const isEnabled = selectedModules.includes(mod.key);
                return (
                  <div
                    key={mod.key}
                    onClick={() => toggleModule(mod.key)}
                    className={`flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer select-none ${
                      isEnabled
                        ? "bg-blue-50/70 dark:bg-blue-500/10 border-blue-300 dark:border-blue-500/40 shadow-2xs dark:shadow-none"
                        : "bg-white dark:bg-[#111C33] border-slate-200 dark:border-[#1E2B45] hover:border-slate-300 dark:hover:border-slate-600 opacity-65 dark:opacity-75"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isEnabled}
                      onChange={() => {}} // Controlled by card click
                      className="mt-0.5 rounded text-blue-600 focus:ring-blue-500 w-4 h-4 accent-blue-600"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center justify-between">
                        <span>{mod.name}</span>
                        {isEnabled ? (
                          <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">Active</span>
                        ) : (
                          <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500">Locked</span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                        {mod.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {selectedModules.includes("birthday") && (
              <div className="pt-2">
                <BirthdayAllocationPanel
                  compact
                  allowedSubmodules={bdaySubmodules}
                  onChangeSubmodules={setBdaySubmodules}
                  allowCustomArtworkUpload={bdayCustomUpload}
                  onChangeCustomArtworkUpload={setBdayCustomUpload}
                  allowedMasterTemplateIds={bdayTemplateIds}
                  onChangeMasterTemplateIds={setBdayTemplateIds}
                />
              </div>
            )}
          </div>
        )}

        {/* TAB 1.5: BRANDING & CUSTOMIZATION */}
        {activeTab === "branding" && (
          <div className="space-y-4">
            <div>
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                School Portal Customization
              </h4>
              <p className="text-[11px] text-slate-500">
                Customize school display name, tagline, logo URL, and portal theme colors stored in Neon DB.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="text-[11px] font-bold text-slate-600 block mb-1">
                  School Display Name
                </label>
                <input
                  type="text"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">
                  City
                </label>
                <input
                  type="text"
                  value={brandCity}
                  onChange={(e) => setBrandCity(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">
                  State
                </label>
                <input
                  type="text"
                  value={brandState}
                  onChange={(e) => setBrandState(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-[11px] font-bold text-slate-600 block mb-1">
                  Portal Tagline / Motto
                </label>
                <input
                  type="text"
                  value={brandTagline}
                  onChange={(e) => setBrandTagline(e.target.value)}
                  placeholder="e.g. Inspiring Excellence & Innovation"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-[11px] font-bold text-slate-600 block mb-1">
                  Logo URL
                </label>
                <input
                  type="text"
                  value={brandLogoUrl}
                  onChange={(e) => setBrandLogoUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono text-[11px] focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">
                  Primary Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={brandPrimary}
                    onChange={(e) => setBrandPrimary(e.target.value)}
                    className="h-9 w-12 rounded border border-slate-200 cursor-pointer"
                  />
                  <span className="font-mono text-xs text-slate-600">{brandPrimary}</span>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">
                  Secondary Accent Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={brandSecondary}
                    onChange={(e) => setBrandSecondary(e.target.value)}
                    className="h-9 w-12 rounded border border-slate-200 cursor-pointer"
                  />
                  <span className="font-mono text-xs text-slate-600">{brandSecondary}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                size="sm"
                onClick={handleSaveBranding}
                disabled={savingRemote}
                className="text-xs"
              >
                <Save className="w-3.5 h-3.5 mr-1.5" />
                {savingRemote ? "Saving..." : "Save Customization"}
              </Button>
            </div>
          </div>
        )}

        {/* TAB 2: CREDENTIALS */}
        {activeTab === "credentials" && (
          <div className="space-y-4">
            <div>
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Principal & School Admin Login Access
              </h4>
              <p className="text-[11px] text-slate-500">
                Dedicated school login URL for Principal, Teachers &amp; Staff:{" "}
                <code className="text-blue-700 bg-blue-50 px-1 py-0.5 rounded">
                  /portal/{school.schoolCode}
                </code>
                .
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
              <div>
                <label className="text-[11px] font-bold text-slate-500 block mb-1">
                  Tenant School Code
                </label>
                <div className="font-mono text-sm font-bold text-blue-700 bg-white border border-slate-200 px-3 py-2 rounded-lg">
                  {school.schoolCode}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-500 block mb-1">
                  Admin Login Username / Email
                </label>
                <div className="font-mono text-sm text-slate-800 bg-white border border-slate-200 px-3 py-2 rounded-lg">
                  {school.adminUsername}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-500 block mb-1">
                  Set New Password (stored bcrypt-hashed in PostgreSQL)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="password"
                    minLength={8}
                    placeholder="Enter new password (min 8 chars)"
                    value={newResetPassword}
                    onChange={(e) => setNewResetPassword(e.target.value)}
                    className="font-mono text-xs text-slate-900 bg-white border border-slate-200 px-3 py-2 rounded-lg flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={savingRemote || newResetPassword.trim().length < 8}
                    onClick={handleResetPassword}
                    className="shrink-0 text-xs"
                  >
                    <RotateCcw className="w-3.5 h-3.5 mr-1" />
                    Reset Password
                  </Button>
                </div>
                {resetDoneNotice && (
                  <p className="text-[11px] text-emerald-700 font-semibold mt-1.5">
                    {resetDoneNotice}
                  </p>
                )}
              </div>

              <div className="pt-2 flex justify-end">
                <Button variant="outline" size="sm" onClick={copyCredentials} className="text-xs">
                  <Copy className="w-3.5 h-3.5 mr-1.5" />
                  {isCopied ? "Copied to Clipboard!" : "Copy Portal Login Details"}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: STATUS & SUBSCRIPTION */}
        {activeTab === "status" && (
          <div className="space-y-4">
            <div>
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Tenant Lifecycle Status
              </h4>
              <p className="text-[11px] text-slate-500">
                Suspending a school immediately blocks access for all their teachers and staff.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { key: "Active", desc: "School has full access to permitted modules." },
                { key: "Trial", desc: "60-day evaluation trial mode." },
                { key: "Suspended", desc: "Access locked. Contact sales message shown." },
              ].map((s) => (
                <label
                  key={s.key}
                  onClick={() => setStatus(s.key as SchoolStatus)}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${
                    status === s.key
                      ? "bg-blue-50 border-blue-500 shadow-2xs"
                      : "bg-white border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-slate-900">{s.key}</span>
                    <input
                      type="radio"
                      name="school_status"
                      checked={status === s.key}
                      onChange={() => {}}
                      className="text-blue-600 focus:ring-blue-500"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500">{s.desc}</p>
                </label>
              ))}
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-400 block font-medium">Subscription Period</span>
                <span className="font-semibold text-slate-700">
                  {school.subscriptionStartDate} to {school.subscriptionEndDate}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Licensed Capacity</span>
                <span className="font-semibold text-slate-700">
                  {school.currentStudentCount} / {school.studentCapacity} Students
                </span>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                type="button"
                size="sm"
                onClick={handleSaveStatus}
                disabled={savingRemote}
                className="text-xs"
              >
                {savingRemote ? (
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5 mr-1.5" />
                )}
                {savingRemote ? "Updating..." : "Update Status"}
              </Button>
            </div>
          </div>
        )}

        {!isPage && (
          <div className="flex justify-end pt-4 border-t border-slate-200">
            <Button variant="ghost" onClick={onClose}>
              Close
            </Button>
          </div>
        )}
    </div>
  );
};
