"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Sliders,
  CheckCircle2,
  Save,
  RotateCcw,
  Sparkles,
  Info,
  AlertTriangle,
  Cpu,
  ShieldCheck,
  Database,
  ChevronDown,
  ChevronUp,
  Layers,
} from "lucide-react";
import { BirthdayAllocationPanel } from "@/components/master-admin/BirthdayAllocationPanel";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  SchoolTenant,
  PLATFORM_MODULES,
  ModuleKey,
  ModuleDefinition,
  ModuleTestReport,
} from "@/types/masterAdmin";
import {
  getMasterSchools,
  syncSchoolsFromDb,
  updateSchoolModulesRemote,
} from "@/services/masterAdminStore";
import {
  getStoredTestReports,
  MODULE_HARDWARE_MAP,
} from "@/services/moduleTestingService";
import { CENTRAL_MODULES_CATALOG } from "@/data/subModulesCatalog";

export const SchoolAllocationView: React.FC = () => {
  const [schools, setSchools] = useState<SchoolTenant[]>([]);
  const [selectedSchoolId, setSelectedSchoolId] = useState<string>("");
  const [activeModules, setActiveModules] = useState<ModuleKey[]>([]);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  // Readiness modal
  const [warningModule, setWarningModule] = useState<ModuleDefinition | null>(
    null
  );

  // Sub-modules expandable view state
  const [expandedSubModules, setExpandedSubModules] = useState<
    Record<string, boolean>
  >({});
  const [expandAll, setExpandAll] = useState(false);

  // Master Birthday Control state (granular submodules + placeholder templates per school)
  type BirthdayControlMasterTemplate = {
    id: string;
    code: string;
    name: string;
    recipientScope: "STUDENT" | "STAFF";
    orientation: "PORTRAIT" | "LANDSCAPE";
    categoryLabel: string;
    isActive: boolean;
  };
  type BirthdayControlSchoolData = {
    tenantId: string;
    allowedSubmodules: string[];
    allowCustomArtworkUpload: boolean;
    allowedMasterTemplateIds: string[];
  };
  const [bdaySubmoduleDefs, setBdaySubmoduleDefs] = useState<
    Array<{ key: string; label: string; path: string }>
  >([]);
  const [bdayMasterTemplates, setBdayMasterTemplates] = useState<
    BirthdayControlMasterTemplate[]
  >([]);
  const [bdaySchoolConfigs, setBdaySchoolConfigs] = useState<
    Record<string, BirthdayControlSchoolData>
  >({});
  const [draftBdaySubmodules, setDraftBdaySubmodules] = useState<string[]>([]);
  const [draftBdayTemplateIds, setDraftBdayTemplateIds] = useState<string[]>([]);
  const [draftBdayCustomUpload, setDraftBdayCustomUpload] = useState(false);
  const [savingBdayInline, setSavingBdayInline] = useState(false);

  const loadBirthdayControl = useCallback(async (targetId?: string) => {
    try {
      const res = await fetch("/api/master/birthday-control", {
        cache: "no-store",
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setBdaySubmoduleDefs(json.submodules || []);
        setBdayMasterTemplates(
          (json.templates || []).filter(
            (t: BirthdayControlMasterTemplate) => t.isActive
          )
        );
        const byTenant: Record<string, BirthdayControlSchoolData> = {};
        for (const s of json.schools || []) {
          byTenant[s.tenantId] = {
            tenantId: s.tenantId,
            allowedSubmodules: s.allowedSubmodules || [],
            allowCustomArtworkUpload: Boolean(s.allowCustomArtworkUpload),
            allowedMasterTemplateIds: s.allowedMasterTemplateIds || [],
          };
        }
        setBdaySchoolConfigs(byTenant);
        if (targetId && byTenant[targetId]) {
          setDraftBdaySubmodules(byTenant[targetId].allowedSubmodules);
          setDraftBdayTemplateIds(byTenant[targetId].allowedMasterTemplateIds);
          setDraftBdayCustomUpload(byTenant[targetId].allowCustomArtworkUpload);
        }
      }
    } catch {
      // Non-blocking fallback
    }
  }, []);

  const toggleSubModulesView = (modKey: string) => {
    setExpandedSubModules((prev) => ({
      ...prev,
      [modKey]: !prev[modKey],
    }));
  };

  const handleToggleExpandAll = () => {
    const nextState = !expandAll;
    setExpandAll(nextState);
    const updated: Record<string, boolean> = {};
    PLATFORM_MODULES.forEach((m) => {
      updated[m.key] = nextState;
    });
    setExpandedSubModules(updated);
  };

  const [testReports, setTestReports] = useState<
    Partial<Record<ModuleKey, ModuleTestReport>>
  >({});

  const loadData = useCallback(() => {
    const list = getMasterSchools();
    setSchools(list);
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      setTestReports(getStoredTestReports());
      const cached = getMasterSchools();
      if (cached.length > 0) {
        setSchools(cached);
        const firstId = cached[0].id;
        setSelectedSchoolId((prev) => prev || firstId);
        setActiveModules((prev) => (prev.length > 0 ? prev : cached[0].enabledModules));
        void loadBirthdayControl(firstId);
      }
    });
    void syncSchoolsFromDb().then((synced) => {
      if (!active) return;
      setSchools(synced);
      if (synced.length > 0) {
        const firstId = synced[0].id;
        setSelectedSchoolId((prev) => prev || firstId);
        setActiveModules((prev) => (prev.length > 0 ? prev : synced[0].enabledModules));
        void loadBirthdayControl(firstId);
      }
    });
    const handleUpdate = () => loadData();
    window.addEventListener("schooliq_tenants_updated", handleUpdate);
    return () => {
      active = false;
      window.removeEventListener("schooliq_tenants_updated", handleUpdate);
    };
  }, [loadData, loadBirthdayControl]);

  const selectedSchool =
    schools.find((s) => s.id === selectedSchoolId) || schools[0];

  const handleSelectSchool = (id: string) => {
    setSelectedSchoolId(id);
    const target = schools.find((s) => s.id === id);
    if (target) {
      setActiveModules(target.enabledModules);
      setHasUnsavedChanges(false);
    }
    const cfg = bdaySchoolConfigs[id];
    if (cfg) {
      setDraftBdaySubmodules(cfg.allowedSubmodules);
      setDraftBdayTemplateIds(cfg.allowedMasterTemplateIds);
      setDraftBdayCustomUpload(cfg.allowCustomArtworkUpload);
    } else {
      void loadBirthdayControl(id);
    }
  };

  const handleToggleModule = (mod: ModuleDefinition) => {
    const isCurrentlyEnabled = activeModules.includes(mod.key);

    // If enabling a module that has pending backend or hardware, warn the admin
    if (!isCurrentlyEnabled) {
      const rep = testReports[mod.key];
      const isBackendPending = !rep?.readiness.isBackendReady;
      const isHardwareRequired =
        !!MODULE_HARDWARE_MAP[mod.key] && !rep?.readiness.isHardwareVerified;

      if (isBackendPending || isHardwareRequired) {
        setWarningModule(mod);
        return;
      }
    }

    // Toggle module directly
    applyModuleToggle(mod.key);
  };

  const applyModuleToggle = (key: ModuleKey) => {
    setActiveModules((prev) => {
      const enabling = !prev.includes(key);
      const next = enabling
        ? [...prev, key]
        : prev.filter((m) => m !== key);
      if (key === "birthday" && enabling) {
        setExpandedSubModules((ex) => ({ ...ex, birthday: true }));
      }
      setHasUnsavedChanges(true);
      return next;
    });
  };

  const handleConfirmWarningAllocation = () => {
    if (warningModule) {
      applyModuleToggle(warningModule.key);
      setWarningModule(null);
    }
  };

  // Plan presets
  const applyPreset = (preset: "starter" | "pro" | "enterprise") => {
    let presetModules: ModuleKey[] = [];
    if (preset === "starter") {
      presetModules = ["admissions", "academics", "finance", "settings"];
    } else if (preset === "pro") {
      presetModules = [
        "admissions",
        "academics",
        "staff",
        "examinations",
        "finance",
        "communication",
        "reports",
        "settings",
      ];
    } else {
      presetModules = PLATFORM_MODULES.map((m) => m.key);
    }
    setActiveModules(presetModules);
    setHasUnsavedChanges(true);
  };

  const persistBirthdayControlForSchool = async (
    schoolId: string,
    moduleEnabledOverride?: boolean
  ) => {
    const res = await fetch(
      `/api/master/birthday-control/schools/${encodeURIComponent(schoolId)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          moduleEnabled:
            moduleEnabledOverride !== undefined
              ? moduleEnabledOverride
              : activeModules.includes("birthday"),
          allowedSubmodules: draftBdaySubmodules,
          allowCustomArtworkUpload: draftBdayCustomUpload,
          allowedMasterTemplateIds: draftBdayTemplateIds,
        }),
      }
    );
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      throw new Error(
        json?.message || "Failed to save Birthday submodules & templates."
      );
    }
    await loadBirthdayControl(schoolId);
  };

  const handleSaveBirthdayInline = async () => {
    if (!selectedSchool) return;
    setSavingBdayInline(true);
    try {
      await persistBirthdayControlForSchool(
        selectedSchool.id,
        activeModules.includes("birthday")
      );
      setSaveSuccessMsg(
        `Saved Birthday submodules (${draftBdaySubmodules.length}) & placeholder templates (${draftBdayTemplateIds.length}) for ${selectedSchool.name}!`
      );
      setTimeout(() => setSaveSuccessMsg(null), 3500);
    } catch (e: unknown) {
      alert((e as Error)?.message || "Failed to save Birthday configuration.");
    } finally {
      setSavingBdayInline(false);
    }
  };

  const handleSaveChanges = async () => {
    if (!selectedSchool) return;
    const res = await updateSchoolModulesRemote(selectedSchool.id, activeModules);
    if (!res.success) {
      alert(res.error || "Failed to save module permissions in database.");
      return;
    }
    try {
      await persistBirthdayControlForSchool(
        selectedSchool.id,
        activeModules.includes("birthday")
      );
    } catch {
      // Non-blocking if birthday payload unavailable
    }
    setHasUnsavedChanges(false);
    setSaveSuccessMsg(
      `Saved ${activeModules.length} module permissions in Neon PostgreSQL for ${selectedSchool.name}!`
    );
    setTimeout(() => setSaveSuccessMsg(null), 3500);
  };

  const handleReset = () => {
    if (selectedSchool) {
      setActiveModules(selectedSchool.enabledModules);
      setHasUnsavedChanges(false);
    }
  };

  return (
    <div className="space-y-5 pb-16">
      {/* 1. TOP HEADER */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-200/60 text-indigo-600 flex items-center justify-center font-bold">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                School Module Allocation Matrix
              </h1>
              <span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-wider rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                Tenant Licensing &amp; Readiness Guard
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Select a school tenant and toggle individual ERP modules with real-time technical readiness validation.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {hasUnsavedChanges && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleReset}
              className="text-xs h-8.5 text-slate-600"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1" />
              Reset
            </Button>
          )}

          <Button
            size="sm"
            onClick={handleSaveChanges}
            disabled={!hasUnsavedChanges}
            className={`text-xs h-8.5 font-bold shadow-xs transition-all ${hasUnsavedChanges
                ? "bg-blue-600 hover:bg-blue-700 text-white animate-pulse"
                : "bg-slate-100 text-slate-400 cursor-not-allowed"
              }`}
          >
            <Save className="w-3.5 h-3.5 mr-1" />
            Save Allocation
          </Button>
        </div>
      </div>

      {/* 2. SUCCESS NOTIFICATION ALERT */}
      {saveSuccessMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{saveSuccessMsg}</span>
          </div>
          <button
            onClick={() => setSaveSuccessMsg(null)}
            className="text-emerald-600 hover:text-emerald-800"
          >
            ✕
          </button>
        </div>
      )}

      {/* 3. MODULE READINESS DASHBOARD SUMMARY (USER RECOMMENDATION) */}
      <Card className="border border-slate-200/80 bg-white shadow-xs p-4 rounded-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <h3 className="font-bold text-xs sm:text-sm text-slate-900">
              Module Technical Readiness Dashboard
            </h3>
          </div>
          <span className="text-[11px] text-slate-500 font-medium">
            Prevents premature allocation of incomplete or unverified modules
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3 text-xs">
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">
              Frontend UI
            </span>
            <span className="font-bold text-emerald-700 flex items-center gap-1 mt-0.5">
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              All {PLATFORM_MODULES.length} Engines Ready
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">
              Backend REST API
            </span>
            <span className="font-bold text-amber-700 flex items-center gap-1 mt-0.5">
              <AlertTriangle className="w-3 h-3 text-amber-600" />
              Pending Integration
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">
              Database Connectivity
            </span>
            <span className="font-bold text-amber-700 flex items-center gap-1 mt-0.5">
              <Database className="w-3 h-3 text-amber-600" />
              PostgreSQL Offline
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">
              Hardware Bridge
            </span>
            <span className="font-bold text-rose-700 flex items-center gap-1 mt-0.5">
              <Cpu className="w-3 h-3 text-rose-600" />
              Posiflow / Realtime Required
            </span>
          </div>
        </div>
      </Card>

      {/* 4. SCHOOL SELECTOR CARD & PRESET BAR */}
      <Card className="border border-slate-200/80 bg-white shadow-xs p-5 rounded-2xl">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="w-full lg:w-96">
            <label className="text-xs font-bold text-slate-700 block mb-1.5">
              Target School Tenant
            </label>
            <select
              value={selectedSchoolId}
              onChange={(e) => handleSelectSchool(e.target.value)}
              className="w-full px-3.5 py-2 text-xs font-bold text-slate-900 border border-slate-200 rounded-xl bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {schools.map((sch) => (
                <option key={sch.id} value={sch.id}>
                  {sch.name} ({sch.schoolCode}) • {sch.plan}
                </option>
              ))}
            </select>
          </div>

          {selectedSchool && (
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">
                  Affiliation Board
                </span>
                <span className="font-bold text-slate-800">
                  {selectedSchool.board}
                </span>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">
                  Contract Tier
                </span>
                <span className="font-bold text-slate-800">
                  {selectedSchool.plan} Plan
                </span>
              </div>

              <div className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-200">
                <span className="text-[10px] text-blue-600 font-bold uppercase block">
                  Entitled Modules
                </span>
                <span className="font-bold text-blue-900">
                  {activeModules.length} of {PLATFORM_MODULES.length} Active
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Quick Presets Strip */}
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 text-xs">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span className="font-bold text-slate-700">Quick Plan Presets:</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => applyPreset("starter")}
              className="text-xs h-7.5 text-slate-700 hover:bg-slate-100"
            >
              Starter (4 Modules)
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => applyPreset("pro")}
              className="text-xs h-7.5 text-slate-700 hover:bg-slate-100"
            >
              Pro (8 Modules)
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => applyPreset("enterprise")}
              className="text-xs h-7.5 bg-blue-50 text-blue-700 border-blue-200 font-bold hover:bg-blue-100"
            >
              Enterprise (All {PLATFORM_MODULES.length})
            </Button>
          </div>
        </div>
      </Card>

      {/* 5. SUB-MODULE ARCHITECTURE CONTROLS */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-blue-600" />
            <h3 className="font-bold text-xs sm:text-sm text-slate-900">
              Module &amp; Sub-Module Architecture Breakdown
            </h3>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
              Granular Clarity
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Click &quot;View Sub-Modules&quot; on any module to inspect all individual sub-features and engines allocated to this school tenant.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={handleToggleExpandAll}
          className="text-xs h-8 text-slate-700 font-semibold shrink-0"
        >
          <Layers className="w-3.5 h-3.5 mr-1.5 text-blue-600" />
          {expandAll ? "Collapse All Sub-Modules" : "Expand All Sub-Modules"}
        </Button>
      </div>

      {/* 6. MODULES MATRIX GRID WITH READINESS STATUSES & EXPANDABLE SUB-MODULES */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {PLATFORM_MODULES.map((mod) => {
          const isEnabled = activeModules.includes(mod.key);
          const rep = testReports[mod.key];
          const hardware = MODULE_HARDWARE_MAP[mod.key];
          const catalogEntry = CENTRAL_MODULES_CATALOG.find(
            (c) => c.key === mod.key
          );
          const isSubExpanded = expandedSubModules[mod.key] ?? false;

          const isFrontendReady = rep?.readiness.isFrontendReady ?? true;
          const isBackendReady = rep?.readiness.isBackendReady ?? false;
          const isDatabaseReady = rep?.readiness.isDatabaseReady ?? false;
          const isHardwareVerified = rep?.readiness.isHardwareVerified ?? false;

          return (
            <div
              key={mod.key}
              onClick={() => handleToggleModule(mod)}
              className={`p-4 rounded-2xl border transition-all cursor-pointer select-none flex flex-col justify-between gap-3 ${
                mod.key === "birthday" && isSubExpanded
                  ? "md:col-span-2 lg:col-span-3"
                  : ""
              } ${
                isEnabled
                  ? "bg-white dark:bg-[#0F172A]/90 border-slate-200/90 dark:border-slate-700/70 hover:border-teal-300 dark:hover:border-teal-500/40 shadow-sm dark:shadow-none"
                  : "bg-slate-50/70 dark:bg-[#0B1120]/60 border-slate-200/80 dark:border-slate-800/70 opacity-70 hover:opacity-100"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold shrink-0 mt-0.5 ${
                        isEnabled
                          ? "bg-teal-50 dark:bg-teal-500/10 text-[#00BFA6] dark:text-teal-400 border border-teal-200 dark:border-teal-500/20"
                          : "bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500"
                      }`}
                    >
                      <Sliders className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-bold text-xs text-slate-900 dark:text-slate-100 leading-tight">
                        {mod.name}
                      </h4>
                      <span className="font-mono text-[9.5px] font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80 px-1.5 py-0.2 rounded mt-1 inline-block">
                        {mod.shortCode} • {mod.category}
                      </span>
                    </div>
                  </div>

                  {/* Toggle Switch */}
                  <div className="shrink-0 mt-0.5">
                    <div
                      className={`w-11 h-6 flex items-center rounded-full p-0.5 transition-colors duration-200 ${
                        isEnabled
                          ? "bg-teal-500 justify-end"
                          : "bg-slate-300 justify-start"
                      }`}
                    >
                      <div className="w-5 h-5 rounded-full bg-white shadow-md" />
                    </div>
                  </div>
                </div>

                {/* Description */}
                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed mt-2">
                  {mod.description}
                </p>

                {/* Expand Sub-Modules Dropdown Button (User Requirement) */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleSubModulesView(mod.key);
                  }}
                  className={`mt-2.5 flex items-center justify-between w-full px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer ${
                    isSubExpanded
                      ? "bg-blue-50 border-blue-200 text-blue-700"
                      : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700"
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-blue-500" />
                    View Included Sub-Modules ({catalogEntry?.subModules.length || 0})
                  </span>
                  {isSubExpanded ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </button>

                {/* Granular Sub-Modules Breakdown List */}
                {isSubExpanded && mod.key === "birthday" && (
                  <div className="mt-3 pt-2 border-t border-slate-200">
                    <BirthdayAllocationPanel
                      allowedSubmodules={draftBdaySubmodules}
                      onChangeSubmodules={(next) => {
                        setDraftBdaySubmodules(next);
                        setHasUnsavedChanges(true);
                      }}
                      allowCustomArtworkUpload={draftBdayCustomUpload}
                      onChangeCustomArtworkUpload={(next) => {
                        setDraftBdayCustomUpload(next);
                        setHasUnsavedChanges(true);
                      }}
                      allowedMasterTemplateIds={draftBdayTemplateIds}
                      onChangeMasterTemplateIds={(next) => {
                        setDraftBdayTemplateIds(next);
                        setHasUnsavedChanges(true);
                      }}
                      preloadedSubmodules={bdaySubmoduleDefs}
                      preloadedTemplates={bdayMasterTemplates}
                      onInlineSave={() => void handleSaveBirthdayInline()}
                      savingInline={savingBdayInline}
                    />
                  </div>
                )}

                {isSubExpanded && mod.key !== "birthday" && catalogEntry && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="mt-2.5 pt-2 border-t border-slate-100 space-y-1.5 animate-in fade-in duration-150"
                  >
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 pb-1">
                      <span>Sub-Engines ({catalogEntry.subModules.length})</span>
                      <span className={isEnabled ? "text-emerald-600 font-bold" : "text-slate-400"}>
                        {isEnabled ? "✓ Active for School" : "Disabled"}
                      </span>
                    </div>

                    {catalogEntry.subModules.map((sub) => (
                      <div
                        key={sub.id}
                        className={`p-2 rounded-lg border text-xs transition-colors ${
                          isEnabled
                            ? "bg-emerald-50/40 border-emerald-100"
                            : "bg-slate-50 border-slate-100"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1.5">
                          <div className="flex items-start gap-1.5 min-w-0">
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 mt-1.5 ${
                                isEnabled ? "bg-emerald-500" : "bg-slate-300"
                              }`}
                            />
                            <div className="min-w-0">
                              <p className="font-bold text-[11px] text-slate-800 leading-tight">
                                {sub.name}
                              </p>
                              <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">
                                {sub.description}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {sub.badge && (
                              <span className="px-1.5 py-0.2 rounded text-[8.5px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                {sub.badge}
                              </span>
                            )}
                            {sub.hardwareRequired && (
                              <span className="px-1.5 py-0.2 rounded text-[8.5px] font-bold bg-amber-50 text-amber-800 border border-amber-200 flex items-center gap-0.5">
                                <Cpu className="w-2.5 h-2.5" />
                                HW
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* TECHNICAL READINESS PILLS (USER RECOMMENDATION) */}
              <div className="pt-2 border-t border-slate-100/80 flex flex-wrap items-center justify-between gap-1 text-[10px]">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-1.5 py-0.2 rounded font-bold ${
                      isFrontendReady
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-rose-50 text-rose-700 border border-rose-200"
                    }`}
                  >
                    FE: {isFrontendReady ? "✓ Ready" : "✗"}
                  </span>
                  <span
                    className={`px-1.5 py-0.2 rounded font-bold ${
                      isBackendReady
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-amber-50 text-amber-700 border border-amber-200"
                    }`}
                  >
                    BE: {isBackendReady ? "✓" : "Pending"}
                  </span>
                  <span
                    className={`px-1.5 py-0.2 rounded font-bold ${
                      isDatabaseReady
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-slate-100 text-slate-600 border border-slate-200"
                    }`}
                  >
                    DB: {isDatabaseReady ? "✓" : "Offline"}
                  </span>
                </div>

                {hardware && (
                  <span
                    className={`px-1.5 py-0.2 rounded font-bold flex items-center gap-0.5 ${
                      isHardwareVerified
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-rose-50 text-rose-700 border border-rose-200"
                    }`}
                  >
                    <Cpu className="w-2.5 h-2.5" />
                    HW: {isHardwareVerified ? "Verified" : "Unverified"}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 6. MULTI-TENANT SECURITY NOTE */}
      <div className="p-4 rounded-2xl bg-blue-50/60 border border-blue-200 text-xs text-blue-900 flex items-start gap-3">
        <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold text-[12px]">
            Tenant Isolation &amp; Entitlement Enforcement:
          </p>
          <p className="text-[11px] text-slate-600 mt-0.5">
            When a module is disabled for a school, it is immediately removed from the School Principal &amp; staff sidebar navigation, and backend API routes reject requests for that tenant. Historical school records are never erased when a module is temporarily suspended.
          </p>
        </div>
      </div>

      {/* 7. ALLOCATION WARNING MODAL (PREVENTS ACCIDENTAL ALLOCATION OF UNREADY MODULE) */}
      {warningModule && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <Card className="max-w-md w-full bg-white rounded-2xl p-6 border border-amber-200 shadow-2xl animate-in zoom-in-95 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900">
                  Module Technical Readiness Notice
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {warningModule.name} ({warningModule.shortCode})
                </p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-900 space-y-1.5">
              <p className="font-bold text-[11px]">
                This central module has unverified production components:
              </p>
              <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-amber-800">
                <li>
                  <strong>Frontend UI:</strong> Ready (Views and user journey are built)
                </li>
                <li>
                  <strong>Backend REST API:</strong> Offline / Pending Integration (No live API server detected)
                </li>
                <li>
                  <strong>Database Connectivity:</strong> Awaiting PostgreSQL Pool
                </li>
                {MODULE_HARDWARE_MAP[warningModule.key] && (
                  <li>
                    <strong>Hardware Device:</strong>{" "}
                    {MODULE_HARDWARE_MAP[warningModule.key]?.name} physical device not verified on bus.
                  </li>
                )}
              </ul>
            </div>

            <p className="text-xs text-slate-600">
              Allocating this module to <strong>{selectedSchool?.name}</strong> will enable it in their navigation, but dynamic real-time operations will require backend deployment.
            </p>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setWarningModule(null)}
                className="text-xs h-8"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleConfirmWarningAllocation}
                className="text-xs h-8 bg-amber-600 hover:bg-amber-700 text-white font-bold"
              >
                Proceed &amp; Allocate Anyway
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
