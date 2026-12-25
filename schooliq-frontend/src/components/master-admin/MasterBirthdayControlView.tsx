/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Building2,
  Cake,
  Check,
  CheckCircle2,
  Eye,
  ImagePlus,
  Layers,
  Loader2,
  Lock,
  Palette,
  Plus,
  Power,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Unlock,
  X,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { BirthdayReadinessView } from "@/components/master-admin/BirthdayReadinessView";

type SubmoduleDef = {
  key: string;
  label: string;
  path: string;
};

type MasterTemplateDto = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  recipientScope: "STUDENT" | "STAFF";
  themeKey: string;
  categoryLabel: string;
  orientation: "PORTRAIT" | "LANDSCAPE";
  artworkUrl: string | null;
  isSystem: boolean;
  isActive: boolean;
  sortOrder: number;
  assignedSchoolCount: number;
};

type SchoolControlRow = {
  tenantId: string;
  schoolCode: string;
  schoolName: string;
  status: string;
  plan: string;
  city: string;
  state: string;
  logoUrl: string | null;
  moduleEnabled: boolean;
  allowedSubmodules: string[];
  allowCustomArtworkUpload: boolean;
  allowedMasterTemplateIds: string[];
  activeSchoolTemplateCount: number;
  readiness: {
    overallReady: boolean;
    whatsappReady: boolean;
    smsReady: boolean;
    deliveryChannel: string;
    isEnabled: boolean;
  } | null;
};

type ControlOverviewResponse = {
  success: boolean;
  submodules: SubmoduleDef[];
  templates: MasterTemplateDto[];
  schools: SchoolControlRow[];
  readinessSummary: {
    totalSchools: number;
    automationEnabledCount: number;
    whatsappReadyCount: number;
    smsReadyCount: number;
    overallReadyCount: number;
  };
};

export const MasterBirthdayControlView: React.FC = () => {
  const toast = useToast();
  const artworkFileRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<"allocation" | "vault" | "readiness">("allocation");
  const [data, setData] = useState<ControlOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [schoolSearch, setSchoolSearch] = useState("");
  const [selectedTenantId, setSelectedTenantId] = useState<string>("");

  // Working draft state for selected school
  const [draftModuleEnabled, setDraftModuleEnabled] = useState(false);
  const [draftSubmodules, setDraftSubmodules] = useState<string[]>([]);
  const [draftAllowCustomUpload, setDraftAllowCustomUpload] = useState(false);
  const [draftTemplateIds, setDraftTemplateIds] = useState<string[]>([]);
  const [savingSchool, setSavingSchool] = useState(false);

  // Placeholder Vault modal / preview state
  const [previewTpl, setPreviewTpl] = useState<MasterTemplateDto | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [tplName, setTplName] = useState("");
  const [tplDesc, setTplDesc] = useState("");
  const [tplScope, setTplScope] = useState<"STUDENT" | "STAFF">("STUDENT");
  const [tplOrientation, setTplOrientation] = useState<"PORTRAIT" | "LANDSCAPE">("PORTRAIT");
  const [tplCategory, setTplCategory] = useState("Multi-Tenant Placeholder");
  const [tplArtworkDataUrl, setTplArtworkDataUrl] = useState("");
  const [savingTpl, setSavingTpl] = useState(false);
  const [cacheBust, setCacheBust] = useState(1);

  const applySchoolDraft = useCallback((s: SchoolControlRow | null) => {
    if (!s) return;
    setDraftModuleEnabled(s.moduleEnabled);
    setDraftSubmodules(s.allowedSubmodules);
    setDraftAllowCustomUpload(s.allowCustomArtworkUpload);
    setDraftTemplateIds(s.allowedMasterTemplateIds);
  }, []);

  const loadOverview = useCallback(async (preferredTenantId?: string) => {
    setLoading(true);
    try {
      const res = await fetch("/api/master/birthday-control", {
        cache: "no-store",
      });
      const json = (await res.json().catch(() => null)) as ControlOverviewResponse | null;
      if (res.ok && json?.success) {
        setData(json);
        if (json.schools.length > 0) {
          setSelectedTenantId((prev) => {
            const targetId = preferredTenantId || prev;
            const match =
              (targetId && json.schools.find((s) => s.tenantId === targetId)) ||
              json.schools[0];
            applySchoolDraft(match);
            return match.tenantId;
          });
        }
      }
    } finally {
      setLoading(false);
    }
  }, [applySchoolDraft]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void loadOverview();
    });
    return () => cancelAnimationFrame(raf);
  }, [loadOverview]);

  const selectedSchool = useMemo(
    () => (data?.schools || []).find((s) => s.tenantId === selectedTenantId) || null,
    [data, selectedTenantId]
  );

  const filteredSchools = useMemo(() => {
    const list = data?.schools || [];
    const q = schoolSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (s) =>
        s.schoolName.toLowerCase().includes(q) ||
        s.schoolCode.toLowerCase().includes(q) ||
        (s.city || "").toLowerCase().includes(q)
    );
  }, [data, schoolSearch]);

  const licensedCount = useMemo(
    () => (data?.schools || []).filter((s) => s.moduleEnabled).length,
    [data]
  );

  const handleSelectSchool = (s: SchoolControlRow) => {
    setSelectedTenantId(s.tenantId);
    applySchoolDraft(s);
  };

  const toggleSubmodule = (key: string) => {
    setDraftSubmodules((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const toggleTemplateAlloc = (tplId: string) => {
    setDraftTemplateIds((prev) =>
      prev.includes(tplId) ? prev.filter((id) => id !== tplId) : [...prev, tplId]
    );
  };

  const applyQuickTemplatePreset = (mode: "ALL" | "RECOMMENDED" | "NONE") => {
    const activeTpls = (data?.templates || []).filter((t) => t.isActive);
    if (mode === "NONE") {
      setDraftTemplateIds([]);
      return;
    }
    if (mode === "ALL") {
      setDraftTemplateIds(activeTpls.map((t) => t.id));
      return;
    }
    const recommendedCodes = new Set([
      "MASTER_JUNIOR_CARTOON",
      "MASTER_ROYAL_BLUE_GOLD",
      "MASTER_ROYAL_PURPLE",
      "MASTER_SCHOOL_HERITAGE",
      "MASTER_STAFF_HERITAGE",
    ]);
    setDraftTemplateIds(
      activeTpls.filter((t) => recommendedCodes.has(t.code)).map((t) => t.id)
    );
  };

  const handleSaveSchoolControl = async () => {
    if (!selectedSchool) return;
    if (draftModuleEnabled && draftSubmodules.length === 0) {
      toast.error("Select at least one submodule when Birthday Module is enabled.");
      return;
    }
    setSavingSchool(true);
    try {
      const res = await fetch(
        `/api/master/birthday-control/schools/${selectedSchool.tenantId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            moduleEnabled: draftModuleEnabled,
            allowedSubmodules: draftSubmodules,
            allowCustomArtworkUpload: draftAllowCustomUpload,
            allowedMasterTemplateIds: draftTemplateIds,
          }),
        }
      );
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        toast.success(
          `Saved Birthday licensing & template allocation for ${selectedSchool.schoolName}.`
        );
        await loadOverview(selectedSchool.tenantId);
      } else {
        toast.error(json?.message || "Failed to update school birthday control.");
      }
    } finally {
      setSavingSchool(false);
    }
  };

  const handlePickArtworkFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setTplArtworkDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateMasterTemplate = async () => {
    if (!tplName.trim()) {
      toast.error("Please enter a placeholder template name.");
      return;
    }
    setSavingTpl(true);
    try {
      const res = await fetch("/api/master/birthday-control/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: tplName.trim(),
          description: tplDesc.trim(),
          recipientScope: tplScope,
          orientation: tplOrientation,
          categoryLabel: tplCategory.trim() || "Master Placeholder",
          artworkDataUrl: tplArtworkDataUrl || undefined,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        toast.success("Placeholder template saved to Master Vault!");
        setCreateOpen(false);
        setTplName("");
        setTplDesc("");
        setTplArtworkDataUrl("");
        setCacheBust((n) => n + 1);
        await loadOverview();
      } else {
        toast.error(json?.message || "Failed to create master template.");
      }
    } finally {
      setSavingTpl(false);
    }
  };

  const handleToggleMasterTemplateActive = async (tpl: MasterTemplateDto) => {
    const res = await fetch(`/api/master/birthday-control/templates/${tpl.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !tpl.isActive }),
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.success) {
      toast.success(
        `${tpl.name} ${!tpl.isActive ? "activated globally" : "deactivated globally"}.`
      );
      setCacheBust((n) => n + 1);
      await loadOverview();
    } else {
      toast.error(json?.message || "Update failed.");
    }
  };

  const handleDeleteMasterTemplate = async (tpl: MasterTemplateDto) => {
    const res = await fetch(`/api/master/birthday-control/templates/${tpl.id}`, {
      method: "DELETE",
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.success) {
      toast.success(`${tpl.name} deleted from Master Vault.`);
      await loadOverview();
    } else {
      toast.error(json?.message || "Cannot delete built-in template.");
    }
  };

  const previewUrl = (tplId: string) =>
    `/api/master/birthday-control/templates/${tplId}/preview?v=${cacheBust}`;

  return (
    <div className="space-y-5 pb-10">
      {/* Header Banner */}
      <div className="rounded-2xl bg-linear-to-r from-[#081B4B] via-[#103D8C] to-[#1D4ED8] px-6 py-5 text-white shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 border border-white/25 backdrop-blur-xs">
            <Cake className="h-6 w-6 text-amber-300" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight">
              Master Birthday Control Center
            </h1>
            <p className="text-xs text-blue-100 mt-0.5">
              A–Z Multi-Tenant Licensing: Assign Birthday Module, Submodules &amp; Placeholder Card Templates per School
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadOverview()}
            className="uiverse-pill-btn uiverse-pill-sm bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs cursor-pointer"
          >
            <span className="uiverse-pill-icon">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </span>
            <span className="uiverse-pill-label">Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("vault");
              setCreateOpen(true);
            }}
            className="uiverse-pill-btn uiverse-pill-sm bg-white hover:bg-blue-50 text-[#103D8C] text-xs cursor-pointer"
          >
            <span className="uiverse-pill-icon">
              <Plus className="h-3.5 w-3.5" />
            </span>
            <span className="uiverse-pill-label">Add Placeholder Template</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card className="rounded-2xl border-slate-200/80 dark:border-[#243456]">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Total Schools
              </p>
              <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                {data?.schools.length ?? 0}
              </p>
            </div>
            <Building2 className="h-8 w-8 text-blue-500/80" />
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-slate-200/80 dark:border-[#243456]">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Module Licensed
              </p>
              <p className="text-2xl font-extrabold text-emerald-600 mt-0.5 tabular-nums">
                {licensedCount}
              </p>
            </div>
            <ShieldCheck className="h-8 w-8 text-emerald-500/80" />
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-slate-200/80 dark:border-[#243456]">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Placeholder Templates
              </p>
              <p className="text-2xl font-extrabold text-indigo-600 mt-0.5 tabular-nums">
                {data?.templates.length ?? 0}
              </p>
            </div>
            <Palette className="h-8 w-8 text-indigo-500/80" />
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-slate-200/80 dark:border-[#243456]">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                06:00 AM Ready
              </p>
              <p className="text-2xl font-extrabold text-amber-600 mt-0.5 tabular-nums">
                {data?.readinessSummary?.overallReadyCount ?? 0}
              </p>
            </div>
            <Sparkles className="h-8 w-8 text-amber-500/80" />
          </CardContent>
        </Card>
      </div>

      {/* Tab Switcher */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/80 dark:border-[#243456] bg-white dark:bg-[#0F172A] p-2 shadow-xs">
        {[
          {
            id: "allocation" as const,
            label: "School Licensing & Allocation",
            icon: SlidersHorizontal,
          },
          {
            id: "vault" as const,
            label: "Master Placeholder Templates Vault",
            icon: Palette,
          },
          {
            id: "readiness" as const,
            label: "Messaging Readiness & Credentials",
            icon: CheckCircle2,
          },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
                active
                  ? "bg-[#103D8C] text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: SCHOOL LICENSING, SUBMODULES & TEMPLATE ALLOCATION */}
      {tab === "allocation" && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left Rail: Schools Selector */}
          <div className="xl:col-span-4 rounded-2xl border border-slate-200/90 dark:border-[#243456] bg-white dark:bg-[#0F172A] p-4 shadow-xs space-y-3 h-fit">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Select School Tenant
              </h2>
              <span className="text-[11px] font-bold text-slate-400">
                {filteredSchools.length} schools
              </span>
            </div>

            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={schoolSearch}
                onChange={(e) => setSchoolSearch(e.target.value)}
                placeholder="Search school name or code..."
                className="w-full rounded-xl border border-slate-200 dark:border-[#243456] bg-slate-50 dark:bg-[#13203C] pl-8 pr-3 py-2 text-xs font-medium text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>

            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {loading && !data ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2 text-blue-600" />
                  Loading school tenants...
                </div>
              ) : filteredSchools.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  No matching schools found.
                </p>
              ) : (
                filteredSchools.map((s) => {
                  const selected = s.tenantId === selectedTenantId;
                  return (
                    <button
                      key={s.tenantId}
                      type="button"
                      onClick={() => handleSelectSchool(s)}
                      className={`w-full text-left rounded-xl border p-3 transition-all cursor-pointer ${
                        selected
                          ? "border-blue-600 bg-blue-50/70 dark:bg-blue-950/30 ring-2 ring-blue-500/20"
                          : "border-slate-200/80 dark:border-[#243456] hover:border-blue-300 dark:hover:border-blue-800"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                            {s.schoolName}
                          </p>
                          <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
                            {s.schoolCode} {s.city ? `• ${s.city}` : ""}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            s.moduleEnabled
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {s.moduleEnabled ? (
                            <>
                              <Unlock className="h-2.5 w-2.5" /> Assigned
                            </>
                          ) : (
                            <>
                              <Lock className="h-2.5 w-2.5" /> Locked
                            </>
                          )}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-slate-500">
                        <span className="rounded-md bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 px-1.5 py-0.5">
                          {s.allowedSubmodules.length} Submodules
                        </span>
                        <span className="rounded-md bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 px-1.5 py-0.5">
                          {s.allowedMasterTemplateIds.length} Master Templates
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Workspace: Selected School Controls */}
          <div className="xl:col-span-8 space-y-4">
            {!selectedSchool ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-xs text-slate-400">
                Select a school from the left list to configure Birthday Module access, submodules, and templates.
              </div>
            ) : (
              <>
                {/* School License Banner */}
                <div className="rounded-2xl border border-slate-200/90 dark:border-[#243456] bg-white dark:bg-[#0F172A] p-5 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-[#243456]">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                          {selectedSchool.schoolName}
                        </h2>
                        <span className="rounded-full bg-blue-50 text-blue-700 px-2.5 py-0.5 text-[10px] font-extrabold">
                          {selectedSchool.schoolCode}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        If disabled, Birthday Management will NOT appear in this school&apos;s sidebar, routes, or 06:00 AM cron scheduler.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setDraftModuleEnabled((v) => !v)}
                      className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition-all cursor-pointer ${
                        draftModuleEnabled
                          ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
                          : "bg-slate-200 hover:bg-slate-300 text-slate-700"
                      }`}
                    >
                      <Power className="h-3.5 w-3.5" />
                      {draftModuleEnabled ? "Birthday Module: ON" : "Birthday Module: OFF"}
                    </button>
                  </div>

                  {/* Step A: Submodules Access Control */}
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                          <Layers className="h-3.5 w-3.5 text-blue-600" />
                          1. Allowed Submodules ({draftSubmodules.length}/{data?.submodules.length || 10})
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Control exactly which pages &amp; API endpoints this school can open.
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setDraftSubmodules((data?.submodules || []).map((x) => x.key))
                          }
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          Select All
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftSubmodules(["dashboard", "students", "staff", "card-studio", "history"])
                          }
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          Core Only
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                      {(data?.submodules || []).map((sub) => {
                        const checked = draftSubmodules.includes(sub.key);
                        return (
                          <button
                            key={sub.key}
                            type="button"
                            onClick={() => toggleSubmodule(sub.key)}
                            className={`flex items-center justify-between gap-1.5 rounded-xl border px-3 py-2 text-left text-[11px] font-bold transition-all cursor-pointer ${
                              checked
                                ? "border-blue-500 bg-blue-50/70 text-blue-800 dark:bg-blue-950/30 dark:text-blue-200"
                                : "border-slate-200 dark:border-[#243456] text-slate-500 hover:border-slate-300"
                            }`}
                          >
                            <span className="truncate">{sub.label}</span>
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-md border ${
                                checked
                                  ? "border-blue-600 bg-blue-600 text-white"
                                  : "border-slate-300 bg-white"
                              }`}
                            >
                              {checked && <Check className="h-2.5 w-2.5" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Custom artwork upload toggle */}
                    <label className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-amber-200/80 bg-amber-50/50 dark:bg-amber-950/10 dark:border-amber-800/40 px-3.5 py-2.5 cursor-pointer">
                      <div>
                        <p className="text-xs font-extrabold text-slate-800 dark:text-amber-100">
                          Allow School to Upload Custom Templates / Artwork
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Keep OFF if this school should ONLY use Master Admin allocated templates.
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={draftAllowCustomUpload}
                        onChange={(e) => setDraftAllowCustomUpload(e.target.checked)}
                        className="h-4 w-4 accent-blue-600 rounded cursor-pointer"
                      />
                    </label>
                  </div>

                  {/* Step B: Placeholder Template Selection */}
                  <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-[#243456]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                          <Palette className="h-3.5 w-3.5 text-indigo-600" />
                          2. Allocate Placeholder Templates ({draftTemplateIds.length} selected)
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Selected templates contain zero school branding — once assigned, {selectedSchool.schoolName}&apos;s logo, name &amp; student/staff photos populate automatically.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => applyQuickTemplatePreset("RECOMMENDED")}
                          className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
                        >
                          Recommended 5
                        </button>
                        <button
                          type="button"
                          onClick={() => applyQuickTemplatePreset("ALL")}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          All Active
                        </button>
                        <button
                          type="button"
                          onClick={() => applyQuickTemplatePreset("NONE")}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          Clear All
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {(data?.templates || [])
                        .filter((t) => t.isActive)
                        .map((tpl) => {
                          const assigned = draftTemplateIds.includes(tpl.id);
                          return (
                            <div
                              key={tpl.id}
                              onClick={() => toggleTemplateAlloc(tpl.id)}
                              className={`group rounded-xl border p-2.5 transition-all cursor-pointer ${
                                assigned
                                  ? "border-blue-600 bg-blue-50/50 dark:bg-blue-950/20 ring-2 ring-blue-500/20"
                                  : "border-slate-200 dark:border-[#243456] hover:border-blue-300"
                              }`}
                            >
                              <div className="relative h-36 rounded-lg bg-slate-100 dark:bg-[#13203C] overflow-hidden flex items-center justify-center">
                                <img
                                  src={previewUrl(tpl.id)}
                                  alt={tpl.name}
                                  className="max-h-full max-w-full object-contain"
                                />
                                <button
                                  type="button"
                                  title="Inspect full placeholder preview"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPreviewTpl(tpl);
                                  }}
                                  className="absolute top-1.5 left-1.5 rounded-lg bg-slate-900/75 text-white p-1.5 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                                >
                                  <Eye className="h-3 w-3" />
                                </button>
                                <span
                                  className={`absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full border shadow-xs ${
                                    assigned
                                      ? "border-blue-600 bg-blue-600 text-white"
                                      : "border-slate-300 bg-white/90 text-transparent"
                                  }`}
                                >
                                  <Check className="h-3 w-3" />
                                </span>
                              </div>
                              <div className="mt-2">
                                <div className="flex items-center justify-between gap-1.5">
                                  <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                                    {tpl.name}
                                  </p>
                                  <span
                                    className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-extrabold ${
                                      tpl.recipientScope === "STAFF"
                                        ? "bg-amber-100 text-amber-700"
                                        : "bg-indigo-100 text-indigo-700"
                                    }`}
                                  >
                                    {tpl.recipientScope}
                                  </span>
                                </div>
                                <p className="text-[10px] font-semibold text-slate-500 mt-0.5">
                                  {tpl.orientation} • {tpl.categoryLabel}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>

                  {/* Save Button Footer */}
                  <div className="pt-3 border-t border-slate-100 dark:border-[#243456] flex flex-wrap items-center justify-between gap-3">
                    <p className="text-[11px] font-medium text-slate-500">
                      Changes sync templates &amp; permissions immediately to{" "}
                      <span className="font-bold text-slate-700 dark:text-slate-200">
                        {selectedSchool.schoolName}
                      </span>
                      .
                    </p>
                    <button
                      type="button"
                      disabled={savingSchool}
                      onClick={() => void handleSaveSchoolControl()}
                      className="uiverse-pill-btn uiverse-pill-sm bg-[#103D8C] hover:bg-[#081B4B] text-white text-xs cursor-pointer disabled:opacity-60"
                    >
                      <span className="uiverse-pill-icon">
                        {savingSchool ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <span className="uiverse-pill-label">
                        {savingSchool ? "Saving Allocation..." : "Save School Control"}
                      </span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: MASTER PLACEHOLDER TEMPLATES VAULT */}
      {tab === "vault" && (
        <div className="rounded-2xl border border-slate-200/90 dark:border-[#243456] bg-white dark:bg-[#0F172A] p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Master Placeholder Card Vault ({data?.templates.length ?? 0} templates)
              </h2>
              <p className="text-xs text-slate-500">
                Every template in this vault renders live placeholders (
                <code className="text-blue-600">{"{school_name}"}</code>,{" "}
                <code className="text-blue-600">{"{student_name}"}</code>,{" "}
                <code className="text-blue-600">{"{class} - {section}"}</code>
                ) — zero school branding or real student photos stored in Master Vault.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="uiverse-pill-btn uiverse-pill-sm bg-[#103D8C] hover:bg-[#081B4B] text-white text-xs cursor-pointer"
            >
              <span className="uiverse-pill-icon">
                <ImagePlus className="h-3.5 w-3.5" />
              </span>
              <span className="uiverse-pill-label">Upload Custom Placeholder</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {(data?.templates || []).map((tpl) => (
              <div
                key={tpl.id}
                className={`rounded-2xl border p-3 flex flex-col justify-between gap-3 ${
                  tpl.isActive
                    ? "border-slate-200 dark:border-[#243456]"
                    : "border-slate-200/60 opacity-65 bg-slate-50 dark:bg-slate-900/40"
                }`}
              >
                <div>
                  <div className="relative h-48 rounded-xl bg-slate-100 dark:bg-[#13203C] overflow-hidden flex items-center justify-center">
                    <img
                      src={previewUrl(tpl.id)}
                      alt={tpl.name}
                      className="max-h-full max-w-full object-contain"
                    />
                    <span
                      className={`absolute top-2 left-2 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        tpl.isActive
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-600 text-white"
                      }`}
                    >
                      {tpl.isActive ? "ACTIVE" : "INACTIVE"}
                    </span>
                    <span className="absolute top-2 right-2 rounded-full bg-slate-900/75 text-white px-2 py-0.5 text-[10px] font-bold">
                      {tpl.orientation}
                    </span>
                  </div>

                  <div className="mt-2.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                        {tpl.name}
                      </p>
                      <span className="rounded-md bg-blue-50 text-blue-700 px-1.5 py-0.5 text-[10px] font-bold shrink-0">
                        {tpl.recipientScope}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 line-clamp-2">
                      {tpl.description || tpl.categoryLabel}
                    </p>
                    <p className="text-[10px] font-bold text-indigo-600">
                      Assigned to {tpl.assignedSchoolCount} school(s)
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-slate-100 dark:border-[#243456]">
                  <button
                    type="button"
                    onClick={() => setPreviewTpl(tpl)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <Eye className="h-3 w-3" /> Preview
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleToggleMasterTemplateActive(tpl)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      <Power className="h-3 w-3" />
                      {tpl.isActive ? "Disable" : "Enable"}
                    </button>
                    {!tpl.isSystem && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteMasterTemplate(tpl)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: READINESS MONITOR */}
      {tab === "readiness" && <BirthdayReadinessView />}

      {/* FULL PLACEHOLDER PREVIEW MODAL */}
      {previewTpl && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-[#243456] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 dark:border-[#243456]">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {previewTpl.name} — Placeholder Preview
                </h3>
                <p className="text-[11px] text-slate-500">
                  Placeholders dynamically populate with the assigned school&apos;s branding &amp; student/staff data at runtime.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTpl(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 bg-slate-50 dark:bg-[#091224] flex items-center justify-center max-h-[75vh]">
              <img
                src={previewUrl(previewTpl.id)}
                alt={previewTpl.name}
                className="max-h-[65vh] w-auto rounded-xl shadow-lg"
              />
            </div>
          </div>
        </div>
      )}

      {/* UPLOAD / CREATE MASTER PLACEHOLDER TEMPLATE MODAL */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-[#243456] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-[#243456]">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Add New Placeholder Template to Master Vault
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Template Name *
                </label>
                <input
                  type="text"
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="e.g. Festive Gold Ribbon Celebration"
                  className="w-full rounded-xl border border-slate-200 dark:border-[#243456] bg-white dark:bg-[#13203C] px-3 py-2 text-xs font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Recipient Scope
                  </label>
                  <select
                    value={tplScope}
                    onChange={(e) =>
                      setTplScope(e.target.value === "STAFF" ? "STAFF" : "STUDENT")
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-[#243456] bg-white dark:bg-[#13203C] px-3 py-2 text-xs font-medium"
                  >
                    <option value="STUDENT">STUDENT</option>
                    <option value="STAFF">STAFF</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Orientation
                  </label>
                  <select
                    value={tplOrientation}
                    onChange={(e) =>
                      setTplOrientation(
                        e.target.value === "LANDSCAPE" ? "LANDSCAPE" : "PORTRAIT"
                      )
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-[#243456] bg-white dark:bg-[#13203C] px-3 py-2 text-xs font-medium"
                  >
                    <option value="PORTRAIT">PORTRAIT</option>
                    <option value="LANDSCAPE">LANDSCAPE</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Category Tag
                </label>
                <input
                  type="text"
                  value={tplCategory}
                  onChange={(e) => setTplCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#243456] bg-white dark:bg-[#13203C] px-3 py-2 text-xs font-medium"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={tplDesc}
                  onChange={(e) => setTplDesc(e.target.value)}
                  placeholder="Describe artwork style; keep school name & photos placeholder-driven."
                  className="w-full rounded-xl border border-slate-200 dark:border-[#243456] bg-white dark:bg-[#13203C] px-3 py-2 text-xs font-medium"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Clean Blank Background Artwork (Optional PNG/JPG, max 8 MB)
                </label>
                <input
                  ref={artworkFileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handlePickArtworkFile}
                  className="hidden"
                />
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => artworkFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <ImagePlus className="h-3.5 w-3.5 text-blue-600" />
                    Choose Artwork File
                  </button>
                  {tplArtworkDataUrl && (
                    <span className="text-[11px] font-bold text-emerald-600">
                      Artwork attached cleanly
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 dark:border-[#243456] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingTpl}
                onClick={() => void handleCreateMasterTemplate()}
                className="uiverse-pill-btn uiverse-pill-sm bg-[#103D8C] hover:bg-[#081B4B] text-white text-xs cursor-pointer disabled:opacity-60"
              >
                <span className="uiverse-pill-icon">
                  {savingTpl ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                </span>
                <span className="uiverse-pill-label">Save to Master Vault</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
