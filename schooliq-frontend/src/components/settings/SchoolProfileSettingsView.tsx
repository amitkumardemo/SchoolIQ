"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatedDownloadButton } from "@/components/ui/AnimatedDownloadButton";
import {
  Bot,
  Building2,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  DatabaseBackup,
  Download,
  ExternalLink,
  Globe,
  Hash,
  Image as ImageIcon,
  Layers,
  Loader2,
  LogIn,
  Mail,
  MapPin,
  Palette,
  Phone,
  Printer,
  Receipt,
  Save,
  Settings,
  Sliders,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { resolveMediaSrc } from "@/lib/studentMappers";
import { syncAuthSessionFromServer } from "@/services/masterAdminStore";
import { DedicatedNeonDbCard } from "./DedicatedNeonDbCard";

type SettingsSectionId =
  | "general"
  | "branding"
  | "loginPage"
  | "mobileApp"
  | "printing"
  | "receiptSettings"
  | "idAutoNumber"
  | "feeStructure"
  | "menuVisibility"
  | "attendance"
  | "backupRestore"
  | "aiSettings";

interface SystemSettingsPayload {
  general: {
    displayDateFormat: string;
    academicSessionEndMonth: string;
    staffDashboardFeeView: string;
    loginCredentialsPasswordMode: string;
  };
  loginPage: {
    welcomeTitle: string;
    welcomeSubtitle: string;
    showLogo: boolean;
  };
  printing: {
    showHeaderAddress: boolean;
    footerNote: string;
  };
  receiptSettings: {
    prefix: string;
    startingNumber: number;
    includeSessionYear: boolean;
    headerNote: string;
    footerTerms: string;
  };
  idAutoNumber: {
    admissionPrefix: string;
    expoPrefix: string;
    employeePrefix: string;
    padDigits: number;
    separator: string;
  };
  feeStructure: {
    lateFeePerDay: number;
    graceDays: number;
    enabledPaymentModes: string[];
  };
  menuVisibility: {
    hiddenGroups: string[];
  };
  mobileApp: {
    appName: string;
    apkUrl: string;
    customDomain: string;
  };
  ai: {
    aiPaperBuilderEnabled: boolean;
    defaultDifficulty: string;
    defaultQuestionCount: number;
    includeExplanations: boolean;
  };
}

const DEFAULT_SYSTEM_SETTINGS: SystemSettingsPayload = {
  general: {
    displayDateFormat: "DD-MM-YYYY",
    academicSessionEndMonth: "Default (12 Months / Auto)",
    staffDashboardFeeView: "Default (Show All: Total, Monthly, Today & Pending)",
    loginCredentialsPasswordMode: "Default (Fixed Password: Admin@123)",
  },
  loginPage: {
    welcomeTitle: "",
    welcomeSubtitle: "",
    showLogo: true,
  },
  printing: {
    showHeaderAddress: true,
    footerNote: "Computer-generated document. Verified by School Administration.",
  },
  receiptSettings: {
    prefix: "REC",
    startingNumber: 1001,
    includeSessionYear: true,
    headerNote: "Official Fee Receipt",
    footerTerms: "Fees once paid are non-refundable unless approved by Principal.",
  },
  idAutoNumber: {
    admissionPrefix: "ADM",
    expoPrefix: "EXP",
    employeePrefix: "EMP",
    padDigits: 4,
    separator: "-",
  },
  feeStructure: {
    lateFeePerDay: 50,
    graceDays: 10,
    enabledPaymentModes: ["Cash", "UPI", "Card", "Bank Transfer", "Online"],
  },
  menuVisibility: {
    hiddenGroups: [],
  },
  mobileApp: {
    appName: "",
    apkUrl: "",
    customDomain: "",
  },
  ai: {
    aiPaperBuilderEnabled: true,
    defaultDifficulty: "Balanced",
    defaultQuestionCount: 20,
    includeExplanations: true,
  },
};

function mergeSystemSettings(raw?: unknown): SystemSettingsPayload {
  const obj =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, Record<string, unknown>>)
      : {};
  return {
    general: { ...DEFAULT_SYSTEM_SETTINGS.general, ...(obj.general as Record<string, string>) },
    loginPage: {
      ...DEFAULT_SYSTEM_SETTINGS.loginPage,
      ...(obj.loginPage as Partial<SystemSettingsPayload["loginPage"]>),
    },
    printing: {
      ...DEFAULT_SYSTEM_SETTINGS.printing,
      ...(obj.printing as Partial<SystemSettingsPayload["printing"]>),
    },
    receiptSettings: {
      ...DEFAULT_SYSTEM_SETTINGS.receiptSettings,
      ...(obj.receiptSettings as Partial<SystemSettingsPayload["receiptSettings"]>),
    },
    idAutoNumber: {
      ...DEFAULT_SYSTEM_SETTINGS.idAutoNumber,
      ...(obj.idAutoNumber as Partial<SystemSettingsPayload["idAutoNumber"]>),
    },
    feeStructure: {
      ...DEFAULT_SYSTEM_SETTINGS.feeStructure,
      ...(obj.feeStructure as Partial<SystemSettingsPayload["feeStructure"]>),
    },
    menuVisibility: {
      hiddenGroups: Array.isArray(obj.menuVisibility?.hiddenGroups)
        ? (obj.menuVisibility.hiddenGroups as string[])
        : [],
    },
    mobileApp: {
      ...DEFAULT_SYSTEM_SETTINGS.mobileApp,
      ...(obj.mobileApp as Partial<SystemSettingsPayload["mobileApp"]>),
    },
    ai: {
      ...DEFAULT_SYSTEM_SETTINGS.ai,
      ...(obj.ai as Partial<SystemSettingsPayload["ai"]>),
    },
  };
}

interface SchoolProfileDto {
  id: string;
  schoolCode: string;
  subdomain?: string | null;
  name: string;
  legalName?: string | null;
  campusAddress: string | null;
  city: string | null;
  state: string | null;
  postalCode?: string | null;
  affiliationBoard: string | null;
  affiliationNo?: string | null;
  udiseNumber?: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  schoolWebsite?: string | null;
  sessionStartMonth?: string | null;
  logoUrl: string | null;
  crestUrl: string | null;
  olympiadLogoUrl?: string | null;
  coordinatorSignatureUrl?: string | null;
  coordinatorName?: string | null;
  coordinatorDesignation?: string | null;
  resultCardTemplate?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  tagline?: string | null;
  systemSettings?: unknown;
}

const MENU_CATEGORIES: Array<{
  heading: string;
  items: Array<{
    id: SettingsSectionId;
    label: string;
    icon: React.ElementType;
    accent: string;
  }>;
}> = [
  {
    heading: "IDENTITY & BRANDING",
    items: [
      { id: "general", label: "General", icon: Sliders, accent: "text-blue-500" },
      { id: "branding", label: "Branding", icon: Palette, accent: "text-pink-500" },
      { id: "loginPage", label: "Login Page", icon: LogIn, accent: "text-sky-500" },
      { id: "mobileApp", label: "Mobile App & Domain", icon: Smartphone, accent: "text-emerald-500" },
    ],
  },
  {
    heading: "DOCUMENT PRINTING",
    items: [
      { id: "printing", label: "Print Header & Footer", icon: Printer, accent: "text-amber-500" },
      { id: "receiptSettings", label: "Receipt Settings", icon: Receipt, accent: "text-orange-500" },
    ],
  },
  {
    heading: "ACADEMIC & OPERATIONS",
    items: [
      { id: "idAutoNumber", label: "ID Auto Number", icon: Hash, accent: "text-emerald-500" },
      { id: "feeStructure", label: "Fee Structure", icon: Wallet, accent: "text-violet-500" },
      { id: "menuVisibility", label: "Menu Visibility", icon: Layers, accent: "text-indigo-500" },
      { id: "attendance", label: "Attendance", icon: CalendarCheck2, accent: "text-teal-500" },
    ],
  },
  {
    heading: "SYSTEM & TOOLS",
    items: [
      { id: "backupRestore", label: "Backup & Restore", icon: DatabaseBackup, accent: "text-slate-500" },
      { id: "aiSettings", label: "AI Settings", icon: Bot, accent: "text-purple-500" },
    ],
  },
];

const SIDEBAR_MODULES_LIST = [
  { id: "admissions", label: "Admissions CRM" },
  { id: "academics", label: "Academics" },
  { id: "attendance", label: "Attendance" },
  { id: "examination", label: "Examination & Learning" },
  { id: "finance", label: "Finance & Fees" },
  { id: "transport", label: "Transport" },
  { id: "communication", label: "Communication" },
  { id: "ai-intelligence", label: "AI Intelligence" },
  { id: "operations", label: "Operations & Library" },
  { id: "reports", label: "Reports & Analytics" },
];

const PAYMENT_MODES = ["Cash", "UPI", "Card", "Bank Transfer", "Online", "Cheque"];

export default function SchoolProfileSettingsView() {
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const [activeSection, setActiveSection] = useState<SettingsSectionId>(() => {
    const t = searchParams?.get("tab");
    return t === "mobileApp" ? "mobileApp" : "general";
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState<string | null>(null);
  const [copiedPortal, setCopiedPortal] = useState(false);

  const [profile, setProfile] = useState<SchoolProfileDto | null>(null);

  // Identity & General
  const [name, setName] = useState("");
  const [schoolCode, setSchoolCode] = useState("");
  const [subdomain, setSubdomain] = useState("");
  const [campusAddress, setCampusAddress] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [schoolWebsite, setSchoolWebsite] = useState("");
  const [sessionStartMonth, setSessionStartMonth] = useState("April");
  const [board, setBoard] = useState("CBSE");
  const [affiliationNo, setAffiliationNo] = useState("");
  const [udiseNumber, setUdiseNumber] = useState("");
  const [tagline, setTagline] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#051336");
  const [secondaryColor, setSecondaryColor] = useState("#00BFA6");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [crestUrl, setCrestUrl] = useState<string | null>(null);
  const [olympiadLogoUrl, setOlympiadLogoUrl] = useState<string | null>(null);
  const [coordinatorSignatureUrl, setCoordinatorSignatureUrl] = useState<string | null>(null);
  const [coordinatorName, setCoordinatorName] = useState("");
  const [coordinatorDesignation, setCoordinatorDesignation] = useState("");
  const [resultCardTemplate, setResultCardTemplate] = useState("OLYMPIAD_CLASSIC");
  const [adminName, setAdminName] = useState("");

  // Structured System Settings JSON
  const [sys, setSys] = useState<SystemSettingsPayload>(DEFAULT_SYSTEM_SETTINGS);

  // Live Attendance Policy (real /api/attendance/settings)
  const [attPolicy, setAttPolicy] = useState<{
    studentRecordingMode: "IN_ONLY" | "IN_AND_OUT";
    schoolStartTime: string;
    lateCutoffTime: string;
    autoAbsentEnabled: boolean;
    autoAbsentTime: string;
    minimumPercentageThreshold: number;
    staffStartTime: string;
    staffLateCutoffTime: string;
  } | null>(null);
  const [savingAtt, setSavingAtt] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [profRes, attRes] = await Promise.all([
          fetch("/api/examinations/school-profile", { cache: "no-store" }),
          fetch("/api/attendance/settings", { cache: "no-store" }).catch(() => null),
        ]);
        const json = await profRes.json();
        if (!active) return;
        if (profRes.ok && json?.success && json?.profile) {
          const p: SchoolProfileDto = json.profile;
          setProfile(p);
          setName(p.name || "");
          setSchoolCode(p.schoolCode || "");
          setSubdomain(p.subdomain || "");
          setCampusAddress(p.campusAddress || "");
          setCity(p.city || "");
          setStateName(p.state || "");
          setPostalCode(p.postalCode || "");
          setPhone(p.contactPhone || "");
          setEmail(p.contactEmail || "");
          setSchoolWebsite(p.schoolWebsite || "");
          setSessionStartMonth(p.sessionStartMonth || "April");
          setBoard(p.affiliationBoard || "CBSE");
          setAffiliationNo(p.affiliationNo || "");
          setUdiseNumber(p.udiseNumber || "");
          setTagline(p.tagline || "");
          setPrimaryColor(p.primaryColor || "#051336");
          setSecondaryColor(p.secondaryColor || "#00BFA6");
          setLogoUrl(p.logoUrl || null);
          setCrestUrl(p.crestUrl || null);
          setOlympiadLogoUrl(p.olympiadLogoUrl || null);
          setCoordinatorSignatureUrl(p.coordinatorSignatureUrl || null);
          setCoordinatorName(p.coordinatorName || "");
          setCoordinatorDesignation(p.coordinatorDesignation || "");
          setResultCardTemplate(p.resultCardTemplate || "OLYMPIAD_CLASSIC");
          setSys(mergeSystemSettings(p.systemSettings));
          if (json.adminProfile) {
            setAdminName(json.adminProfile.name || "");
          }
        }

        if (attRes && attRes.ok) {
          const attJson = await attRes.json().catch(() => null);
          if (active && attJson?.success && attJson?.policy) {
            setAttPolicy(attJson.policy);
          }
        }
      } catch {
        if (active) {
          toast({ title: "Failed to load school settings", variant: "danger" });
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [toast]);

  const portalUrl = useMemo(() => {
    const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
    return schoolCode ? `${origin}/portal/${schoolCode}` : origin;
  }, [schoolCode]);

  const uploadMediaFile = async (
    file: File,
    folder: string,
    onUrl: (url: string) => void
  ) => {
    setUploadingAsset(folder);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", folder);
      if (schoolCode) fd.append("schoolCode", schoolCode);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok || !json?.success || !json?.url) {
        throw new Error(json?.error || "Upload failed");
      }
      onUrl(json.url);
      toast({ title: "Uploaded successfully — click Save to apply", variant: "success" });
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : "Upload failed",
        variant: "danger",
      });
    } finally {
      setUploadingAsset(null);
    }
  };

  const saveAllSettings = async (overrideSys?: SystemSettingsPayload) => {
    setSaving(true);
    try {
      const resp = await fetch("/api/examinations/school-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          campusAddress,
          city,
          state: stateName,
          postalCode,
          board,
          affiliationNo,
          udiseNumber,
          phone,
          email,
          schoolWebsite,
          subdomain,
          sessionStartMonth,
          logoUrl,
          crestUrl,
          olympiadLogoUrl,
          coordinatorSignatureUrl,
          coordinatorName,
          coordinatorDesignation,
          resultCardTemplate,
          primaryColor,
          secondaryColor,
          tagline,
          adminName,
          systemSettings: overrideSys || sys,
        }),
      });
      const json = await resp.json();
      if (!resp.ok || !json?.success) {
        throw new Error(json?.message || json?.error || "Failed to save settings");
      }
      setProfile(json.profile);
      await syncAuthSessionFromServer();
      toast({
        title: "Settings saved & synced across SchoolIQ!",
        variant: "success",
      });
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : "Save failed",
        variant: "danger",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAttendanceQuick = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!attPolicy) return;
    setSavingAtt(true);
    try {
      const res = await fetch("/api/attendance/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(attPolicy),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Failed to save attendance policy");
      }
      toast({ title: "Attendance policy updated live!", variant: "success" });
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : "Update failed",
        variant: "danger",
      });
    } finally {
      setSavingAtt(false);
    }
  };

  const handleExportSnapshot = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      schoolCode,
      name,
      campusAddress,
      city,
      state: stateName,
      postalCode,
      board,
      affiliationNo,
      udiseNumber,
      phone,
      email,
      schoolWebsite,
      sessionStartMonth,
      primaryColor,
      secondaryColor,
      tagline,
      systemSettings: sys,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(schoolCode || "schooliq").toLowerCase()}_settings_backup.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestoreSnapshot = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== "object") {
        throw new Error("Invalid backup JSON");
      }
      const nextSys = mergeSystemSettings(parsed.systemSettings);
      if (parsed.name) setName(String(parsed.name));
      if (parsed.campusAddress) setCampusAddress(String(parsed.campusAddress));
      if (parsed.city) setCity(String(parsed.city));
      if (parsed.state) setStateName(String(parsed.state));
      if (parsed.phone) setPhone(String(parsed.phone));
      if (parsed.email) setEmail(String(parsed.email));
      if (parsed.tagline !== undefined) setTagline(String(parsed.tagline || ""));
      setSys(nextSys);
      await saveAllSettings(nextSys);
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : "Restore failed",
        variant: "danger",
      });
    }
  };

  const inputCls =
    "h-9 w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none";

  if (loading) {
    return (
      <div className="flex min-h-[340px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
      </div>
    );
  }

  const samplePad = String(1).padStart(Math.max(2, Math.min(6, sys.idAutoNumber.padDigits)), "0");
  const sep = sys.idAutoNumber.separator || "-";
  const curYear = new Date().getFullYear();

  return (
    <div className="space-y-4">
      {/* Top Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#1E1B4B] via-[#312E81] to-[#1D4ED8] p-4 sm:p-5 text-white shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 border border-white/20">
              <Settings className="h-5 w-5 text-sky-200" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight">
                General Setting
              </h1>
              <p className="text-xs text-indigo-100/90">
                {name || "SchoolIQ"} · {schoolCode || "LIVE"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/40 bg-emerald-400/20 px-3 py-1 text-[11px] font-bold text-emerald-100">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              System Active
            </span>
          </div>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        {/* Left Vertical Settings Menu */}
        <Card className="lg:col-span-3 p-3 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#253456] pb-2 px-1">
            <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
              Settings Menu
            </span>
            <span className="rounded-md bg-blue-50 dark:bg-blue-500/15 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:text-sky-300">
              Navigation
            </span>
          </div>

          {MENU_CATEGORIES.map((cat) => (
            <div key={cat.heading} className="space-y-1">
              <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {cat.heading}
              </div>
              <div className="space-y-0.5">
                {cat.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveSection(item.id)}
                      className={`w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                        active
                          ? "bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-sm"
                          : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#182542]"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? "text-white" : item.accent
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </Card>

        {/* Right Active Panel */}
        <Card className="lg:col-span-9 p-5">
          {/* 1. GENERAL SCHOOL DETAILS */}
          {activeSection === "general" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void saveAllSettings();
              }}
              className="space-y-5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-[#253456] pb-3">
                <div>
                  <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                    <Sliders className="h-4 w-4 text-blue-600 dark:text-sky-400" />
                    General School Details
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Official institution details printed across marksheets, receipts, OMR sheets, and reports.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 dark:bg-blue-500/15 px-2.5 py-1 text-[10px] font-bold text-blue-700 dark:text-sky-300">
                  <Building2 className="h-3 w-3" /> Official Profile
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                    School Name *
                  </label>
                  <div className="relative">
                    <Building2 className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className={`${inputCls} pl-8`}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                    School Code *
                  </label>
                  <div className="relative">
                    <Hash className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      readOnly
                      value={schoolCode}
                      className={`${inputCls} pl-8 opacity-80 cursor-not-allowed`}
                    />
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                    Complete School Address *
                  </label>
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={campusAddress}
                      onChange={(e) => setCampusAddress(e.target.value)}
                      className={`${inputCls} pl-8`}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                    City
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className={inputCls}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                      State
                    </label>
                    <input
                      type="text"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                      PIN Code
                    </label>
                    <input
                      type="text"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                    Official Mobile / Phone *
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className={`${inputCls} pl-8`}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                    Official Email Address *
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={`${inputCls} pl-8`}
                    />
                  </div>
                </div>

                <Select
                  label="Display Date Format *"
                  value={sys.general.displayDateFormat}
                  onChange={(e) =>
                    setSys((p) => ({
                      ...p,
                      general: { ...p.general, displayDateFormat: e.target.value },
                    }))
                  }
                  options={[
                    { value: "DD-MM-YYYY", label: "DD-MM-YYYY (e.g. 15-12-2026)" },
                    { value: "YYYY-MM-DD", label: "YYYY-MM-DD (e.g. 2026-12-15)" },
                    { value: "MM-DD-YYYY", label: "MM-DD-YYYY (e.g. 12-15-2026)" },
                  ]}
                />

                <Select
                  label="Academic Session Start Month *"
                  value={sessionStartMonth}
                  onChange={(e) => setSessionStartMonth(e.target.value)}
                  options={[
                    { value: "April", label: "Default (April)" },
                    { value: "June", label: "June" },
                    { value: "January", label: "January" },
                    { value: "July", label: "July" },
                  ]}
                />

                <Select
                  label="Academic Session End Month"
                  value={sys.general.academicSessionEndMonth}
                  onChange={(e) =>
                    setSys((p) => ({
                      ...p,
                      general: { ...p.general, academicSessionEndMonth: e.target.value },
                    }))
                  }
                  options={[
                    { value: "Default (12 Months / Auto)", label: "Default (12 Months / Auto)" },
                    { value: "March", label: "March" },
                    { value: "May", label: "May" },
                    { value: "December", label: "December" },
                  ]}
                />

                <Select
                  label="Staff Dashboard Fee View"
                  value={sys.general.staffDashboardFeeView}
                  onChange={(e) =>
                    setSys((p) => ({
                      ...p,
                      general: { ...p.general, staffDashboardFeeView: e.target.value },
                    }))
                  }
                  options={[
                    {
                      value: "Default (Show All: Total, Monthly, Today & Pending)",
                      label: "Default (Show All: Total, Monthly, Today & Pending)",
                    },
                    { value: "Summary Only", label: "Summary Totals Only" },
                    { value: "Hidden for Staff", label: "Hide Fee Cards for Teachers" },
                  ]}
                />

                <Select
                  label="Login Credentials Password Mode"
                  value={sys.general.loginCredentialsPasswordMode}
                  onChange={(e) =>
                    setSys((p) => ({
                      ...p,
                      general: {
                        ...p.general,
                        loginCredentialsPasswordMode: e.target.value,
                      },
                    }))
                  }
                  options={[
                    {
                      value: "Default (Fixed Password: Admin@123)",
                      label: "Default (Fixed Password: Admin@123)",
                    },
                    {
                      value: "Auto Random Password",
                      label: "Auto-Generate Random Secure Password",
                    },
                  ]}
                />
              </div>

              <div className="flex justify-end border-t border-slate-100 dark:border-[#253456] pt-4">
                <Button
                  type="submit"
                  variant="primary"
                  disabled={saving}
                  leftIcon={
                    saving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )
                  }
                >
                  {saving ? "Saving..." : "Save General Details"}
                </Button>
              </div>
            </form>
          )}

          {/* 2. BRANDING */}
          {activeSection === "branding" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void saveAllSettings();
              }}
              className="space-y-5 text-xs"
            >
              <div className="border-b border-slate-100 dark:border-[#253456] pb-3">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <Palette className="h-4 w-4 text-pink-500" />
                  School Branding &amp; Theme
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-slate-200 dark:border-[#253456] bg-slate-50/70 dark:bg-[#0B1222] p-4 flex items-center gap-4">
                  <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#111B30] shrink-0">
                    {logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={resolveMediaSrc(logoUrl) || logoUrl}
                        alt="Logo"
                        className="h-full w-full object-contain p-1.5"
                      />
                    ) : (
                      <ImageIcon className="h-6 w-6 text-slate-400" />
                    )}
                  </div>
                  <div className="space-y-2">
                    <div className="font-bold text-slate-800 dark:text-slate-100">Official School Logo</div>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-blue-700">
                        {uploadingAsset === "logos" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5" />
                        )}
                        Upload
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void uploadMediaFile(f, "logos", (url) => setLogoUrl(url));
                          }}
                        />
                      </label>
                      {logoUrl && (
                        <button
                          type="button"
                          title="Remove Logo"
                          aria-label="Remove Logo"
                          onClick={() => setLogoUrl(null)}
                          className="uiverse-pill-btn uiverse-pill-sm border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400"
                        >
                          <span className="uiverse-pill-icon"><Trash2 className="h-3.5 w-3.5" /></span>
                          <span className="uiverse-pill-label">Remove</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 dark:border-[#253456] bg-slate-50/70 dark:bg-[#0B1222] p-4">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                      Primary Color
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={primaryColor}
                        onChange={(e) => setPrimaryColor(e.target.value)}
                        className="h-9 w-12 rounded-lg border border-slate-200 cursor-pointer"
                      />
                      <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        {primaryColor}
                      </span>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                      Accent Color
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={secondaryColor}
                        onChange={(e) => setSecondaryColor(e.target.value)}
                        className="h-9 w-12 rounded-lg border border-slate-200 cursor-pointer"
                      />
                      <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        {secondaryColor}
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                    School Tagline / Motto
                  </label>
                  <input
                    type="text"
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    placeholder="e.g., Excellence in Education & Innovation"
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                    Admin Display Name
                  </label>
                  <input
                    type="text"
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    className={inputCls}
                  />
                </div>

                <Select
                  label="Affiliation Board"
                  value={board}
                  onChange={(e) => setBoard(e.target.value)}
                  options={[
                    { value: "CBSE", label: "CBSE" },
                    { value: "ICSE", label: "ICSE" },
                    { value: "IB", label: "IB" },
                    { value: "CAMBRIDGE", label: "Cambridge" },
                    { value: "STATE_BOARD", label: "State Board" },
                  ]}
                />

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                      Affiliation No.
                    </label>
                    <input
                      type="text"
                      value={affiliationNo}
                      onChange={(e) => setAffiliationNo(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                      UDISE Number
                    </label>
                    <input
                      type="text"
                      value={udiseNumber}
                      onChange={(e) => setUdiseNumber(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end border-t border-slate-100 dark:border-[#253456] pt-4">
                <Button type="submit" variant="primary" disabled={saving} leftIcon={<Save className="h-4 w-4" />}>
                  {saving ? "Saving..." : "Save Branding"}
                </Button>
              </div>
            </form>
          )}

          {/* 3. LOGIN PAGE */}
          {activeSection === "loginPage" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void saveAllSettings();
              }}
              className="space-y-5 text-xs"
            >
              <div className="border-b border-slate-100 dark:border-[#253456] pb-3">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <LogIn className="h-4 w-4 text-sky-500" />
                  Login Portal Settings
                </h2>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/70 dark:bg-blue-500/15 p-3">
                <div>
                  <div className="text-[10px] font-bold uppercase text-blue-700 dark:text-sky-300">
                    Dedicated School Login URL
                  </div>
                  <div className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {portalUrl}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void navigator.clipboard.writeText(portalUrl);
                      setCopiedPortal(true);
                      setTimeout(() => setCopiedPortal(false), 1800);
                    }}
                    leftIcon={copiedPortal ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  >
                    {copiedPortal ? "Copied" : "Copy"}
                  </Button>
                  <Link href={`/portal/${schoolCode}`} target="_blank">
                    <Button type="button" size="sm" variant="primary" leftIcon={<ExternalLink className="h-3.5 w-3.5" />}>
                      Preview
                    </Button>
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                    Custom Portal Heading (leave blank for School Name)
                  </label>
                  <input
                    type="text"
                    value={sys.loginPage.welcomeTitle}
                    onChange={(e) =>
                      setSys((p) => ({
                        ...p,
                        loginPage: { ...p.loginPage, welcomeTitle: e.target.value },
                      }))
                    }
                    placeholder={name}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                    Login Subtitle / Campus Tagline
                  </label>
                  <input
                    type="text"
                    value={sys.loginPage.welcomeSubtitle}
                    onChange={(e) =>
                      setSys((p) => ({
                        ...p,
                        loginPage: { ...p.loginPage, welcomeSubtitle: e.target.value },
                      }))
                    }
                    placeholder={`${city}${stateName ? `, ${stateName}` : ""} · Verified Campus Portal`}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="flex justify-end border-t border-slate-100 dark:border-[#253456] pt-4">
                <Button type="submit" variant="primary" disabled={saving} leftIcon={<Save className="h-4 w-4" />}>
                  {saving ? "Saving..." : "Save Login Page"}
                </Button>
              </div>
            </form>
          )}

          {/* 4. PRINT HEADER & FOOTER */}
          {activeSection === "printing" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void saveAllSettings();
              }}
              className="space-y-5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-[#253456] pb-3">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <Printer className="h-4 w-4 text-amber-500" />
                  Print Header, Footer &amp; Result Card Branding
                </h2>
                <Link href="/settings/exam-branding" className="text-[11px] font-bold text-blue-600 dark:text-sky-400 hover:underline">
                  Full Exam Branding Studio →
                </Link>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                    Exam Co-ordinator Name
                  </label>
                  <input
                    type="text"
                    value={coordinatorName}
                    onChange={(e) => setCoordinatorName(e.target.value)}
                    placeholder="e.g., Dr. R. K. Sharma"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                    Designation
                  </label>
                  <input
                    type="text"
                    value={coordinatorDesignation}
                    onChange={(e) => setCoordinatorDesignation(e.target.value)}
                    placeholder="Exam Co-ordinator"
                    className={inputCls}
                  />
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-[#253456] bg-slate-50/70 dark:bg-[#0B1222] p-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-slate-800 dark:text-slate-100">Olympiad / Exam Logo</div>
                    <div className="text-[11px] text-slate-500">Printed on OMR Sheets &amp; Result Cards</div>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-blue-700">
                    <Upload className="h-3.5 w-3.5" />
                    {olympiadLogoUrl ? "Change" : "Upload"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void uploadMediaFile(f, "branding", (u) => setOlympiadLogoUrl(u));
                      }}
                    />
                  </label>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-[#253456] bg-slate-50/70 dark:bg-[#0B1222] p-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-slate-800 dark:text-slate-100">Coordinator Signature</div>
                    <div className="text-[11px] text-slate-500">Auto-signed on Result PDFs</div>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-blue-700">
                    <Upload className="h-3.5 w-3.5" />
                    {coordinatorSignatureUrl ? "Change" : "Upload"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void uploadMediaFile(f, "branding", (u) => setCoordinatorSignatureUrl(u));
                      }}
                    />
                  </label>
                </div>

                <div className="md:col-span-2">
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                    Print Footer Note
                  </label>
                  <input
                    type="text"
                    value={sys.printing.footerNote}
                    onChange={(e) =>
                      setSys((p) => ({
                        ...p,
                        printing: { ...p.printing, footerNote: e.target.value },
                      }))
                    }
                    className={inputCls}
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sys.printing.showHeaderAddress}
                  onChange={(e) =>
                    setSys((p) => ({
                      ...p,
                      printing: { ...p.printing, showHeaderAddress: e.target.checked },
                    }))
                  }
                />
                Print full school address in document headers
              </label>

              <div className="flex justify-end border-t border-slate-100 dark:border-[#253456] pt-4">
                <Button type="submit" variant="primary" disabled={saving} leftIcon={<Save className="h-4 w-4" />}>
                  {saving ? "Saving..." : "Save Print Settings"}
                </Button>
              </div>
            </form>
          )}

          {/* 5. RECEIPT SETTINGS */}
          {activeSection === "receiptSettings" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void saveAllSettings();
              }}
              className="space-y-5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-[#253456] pb-3">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <Receipt className="h-4 w-4 text-orange-500" />
                  Fee Receipt Settings
                </h2>
                <Link href="/finance/settings" className="text-[11px] font-bold text-blue-600 dark:text-sky-400 hover:underline">
                  Finance Policy →
                </Link>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                    Receipt Number Prefix
                  </label>
                  <input
                    type="text"
                    value={sys.receiptSettings.prefix}
                    onChange={(e) =>
                      setSys((p) => ({
                        ...p,
                        receiptSettings: { ...p.receiptSettings, prefix: e.target.value.toUpperCase() },
                      }))
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                    Starting Sequence No.
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={sys.receiptSettings.startingNumber}
                    onChange={(e) =>
                      setSys((p) => ({
                        ...p,
                        receiptSettings: {
                          ...p.receiptSettings,
                          startingNumber: Number(e.target.value) || 1001,
                        },
                      }))
                    }
                    className={inputCls}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                    Receipt Header Title
                  </label>
                  <input
                    type="text"
                    value={sys.receiptSettings.headerNote}
                    onChange={(e) =>
                      setSys((p) => ({
                        ...p,
                        receiptSettings: { ...p.receiptSettings, headerNote: e.target.value },
                      }))
                    }
                    className={inputCls}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                    Terms &amp; Disclaimer
                  </label>
                  <input
                    type="text"
                    value={sys.receiptSettings.footerTerms}
                    onChange={(e) =>
                      setSys((p) => ({
                        ...p,
                        receiptSettings: { ...p.receiptSettings, footerTerms: e.target.value },
                      }))
                    }
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="flex justify-end border-t border-slate-100 dark:border-[#253456] pt-4">
                <Button type="submit" variant="primary" disabled={saving} leftIcon={<Save className="h-4 w-4" />}>
                  {saving ? "Saving..." : "Save Receipt Settings"}
                </Button>
              </div>
            </form>
          )}

          {/* 6. ID AUTO NUMBER */}
          {activeSection === "idAutoNumber" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void saveAllSettings();
              }}
              className="space-y-5 text-xs"
            >
              <div className="border-b border-slate-100 dark:border-[#253456] pb-3">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <Hash className="h-4 w-4 text-emerald-500" />
                  ID Auto-Numbering Rules
                </h2>
              </div>

              <div className="rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/15 p-3 flex flex-wrap items-center gap-4">
                <div>
                  <div className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">Admission Preview</div>
                  <div className="font-mono text-xs font-extrabold text-slate-900 dark:text-slate-100">
                    {sys.idAutoNumber.admissionPrefix}{sep}{curYear}{sep}{samplePad}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-indigo-700 dark:text-indigo-300">Olympiad / Expo Preview</div>
                  <div className="font-mono text-xs font-extrabold text-slate-900 dark:text-slate-100">
                    {sys.idAutoNumber.expoPrefix}{sep}{curYear}{sep}{samplePad}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-blue-700 dark:text-sky-300">Staff ID Preview</div>
                  <div className="font-mono text-xs font-extrabold text-slate-900 dark:text-slate-100">
                    {sys.idAutoNumber.employeePrefix}{sep}{curYear}{sep}{samplePad}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Admission Prefix</label>
                  <input
                    type="text"
                    value={sys.idAutoNumber.admissionPrefix}
                    onChange={(e) =>
                      setSys((p) => ({
                        ...p,
                        idAutoNumber: { ...p.idAutoNumber, admissionPrefix: e.target.value.toUpperCase() },
                      }))
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Expo / Olympiad Prefix</label>
                  <input
                    type="text"
                    value={sys.idAutoNumber.expoPrefix}
                    onChange={(e) =>
                      setSys((p) => ({
                        ...p,
                        idAutoNumber: { ...p.idAutoNumber, expoPrefix: e.target.value.toUpperCase() },
                      }))
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Staff Prefix</label>
                  <input
                    type="text"
                    value={sys.idAutoNumber.employeePrefix}
                    onChange={(e) =>
                      setSys((p) => ({
                        ...p,
                        idAutoNumber: { ...p.idAutoNumber, employeePrefix: e.target.value.toUpperCase() },
                      }))
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Number Digits</label>
                  <input
                    type="number"
                    min={3}
                    max={6}
                    value={sys.idAutoNumber.padDigits}
                    onChange={(e) =>
                      setSys((p) => ({
                        ...p,
                        idAutoNumber: { ...p.idAutoNumber, padDigits: Number(e.target.value) || 4 },
                      }))
                    }
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="flex justify-end border-t border-slate-100 dark:border-[#253456] pt-4">
                <Button type="submit" variant="primary" disabled={saving} leftIcon={<Save className="h-4 w-4" />}>
                  {saving ? "Saving..." : "Save ID Rules"}
                </Button>
              </div>
            </form>
          )}

          {/* 7. FEE STRUCTURE DEFAULTS */}
          {activeSection === "feeStructure" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void saveAllSettings();
              }}
              className="space-y-5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-[#253456] pb-3">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <CreditCard className="h-4 w-4 text-violet-500" />
                  Fee Policy &amp; Late Fine Rules
                </h2>
                <Link href="/finance/fee-structure" className="text-[11px] font-bold text-blue-600 dark:text-sky-400 hover:underline">
                  Manage Fee Heads →
                </Link>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                    Late Fee Fine (INR / Day)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={sys.feeStructure.lateFeePerDay}
                    onChange={(e) =>
                      setSys((p) => ({
                        ...p,
                        feeStructure: { ...p.feeStructure, lateFeePerDay: Number(e.target.value) || 0 },
                      }))
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                    Due Date Grace Period (Days)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={sys.feeStructure.graceDays}
                    onChange={(e) =>
                      setSys((p) => ({
                        ...p,
                        feeStructure: { ...p.feeStructure, graceDays: Number(e.target.value) || 0 },
                      }))
                    }
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <div className="mb-2 font-semibold text-slate-700 dark:text-slate-300">
                  Enabled Payment Modes
                </div>
                <div className="flex flex-wrap gap-2">
                  {PAYMENT_MODES.map((mode) => {
                    const active = sys.feeStructure.enabledPaymentModes.includes(mode);
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() =>
                          setSys((p) => ({
                            ...p,
                            feeStructure: {
                              ...p.feeStructure,
                              enabledPaymentModes: active
                                ? p.feeStructure.enabledPaymentModes.filter((m) => m !== mode)
                                : [...p.feeStructure.enabledPaymentModes, mode],
                            },
                          }))
                        }
                        className={`rounded-xl border px-3 py-1.5 font-bold cursor-pointer transition-colors ${
                          active
                            ? "border-blue-500 bg-blue-50 dark:bg-blue-500/20 text-blue-700 dark:text-sky-300"
                            : "border-slate-200 dark:border-[#253456] text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        {active ? "✓ " : ""}{mode}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end border-t border-slate-100 dark:border-[#253456] pt-4">
                <Button type="submit" variant="primary" disabled={saving} leftIcon={<Save className="h-4 w-4" />}>
                  {saving ? "Saving..." : "Save Fee Rules"}
                </Button>
              </div>
            </form>
          )}

          {/* 8. MENU VISIBILITY (REAL-TIME SIDEBAR TOGGLES) */}
          {activeSection === "menuVisibility" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void saveAllSettings();
              }}
              className="space-y-5 text-xs"
            >
              <div className="border-b border-slate-100 dark:border-[#253456] pb-3">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <Layers className="h-4 w-4 text-indigo-500" />
                  Sidebar Menu Visibility (Real-Time)
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Hide or show module groups in the left navigation bar immediately upon saving.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {SIDEBAR_MODULES_LIST.map((mod) => {
                  const isHidden = sys.menuVisibility.hiddenGroups.includes(mod.id);
                  return (
                    <label
                      key={mod.id}
                      className={`flex items-center justify-between rounded-xl border p-3 cursor-pointer transition-colors ${
                        !isHidden
                          ? "border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-500/10"
                          : "border-slate-200 dark:border-[#253456] bg-slate-50/60 dark:bg-[#0B1222]"
                      }`}
                    >
                      <span className="font-bold text-slate-800 dark:text-slate-100">
                        {mod.label}
                      </span>
                      <input
                        type="checkbox"
                        checked={!isHidden}
                        onChange={(e) => {
                          const show = e.target.checked;
                          setSys((p) => ({
                            ...p,
                            menuVisibility: {
                              hiddenGroups: show
                                ? p.menuVisibility.hiddenGroups.filter((g) => g !== mod.id)
                                : [...p.menuVisibility.hiddenGroups, mod.id],
                            },
                          }));
                        }}
                      />
                    </label>
                  );
                })}
              </div>

              <div className="flex justify-end border-t border-slate-100 dark:border-[#253456] pt-4">
                <Button type="submit" variant="primary" disabled={saving} leftIcon={<Save className="h-4 w-4" />}>
                  {saving ? "Applying..." : "Apply Menu Visibility"}
                </Button>
              </div>
            </form>
          )}

          {/* 9. ATTENDANCE POLICY (SYNCED TO REAL /api/attendance/settings) */}
          {activeSection === "attendance" && (
            <form onSubmit={handleSaveAttendanceQuick} className="space-y-5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-[#253456] pb-3">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <CalendarCheck2 className="h-4 w-4 text-teal-500" />
                  Attendance Timing &amp; Automation
                </h2>
                <div className="flex items-center gap-3 text-[11px] font-bold">
                  <Link href="/attendance/devices" className="text-cyan-600 dark:text-cyan-400 hover:underline">
                    Manage Machines →
                  </Link>
                  <Link href="/attendance/settings" className="text-blue-600 dark:text-sky-400 hover:underline">
                    Full Attendance Policy →
                  </Link>
                </div>
              </div>

              {attPolicy ? (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <Select
                      label="Student Recording Mode"
                      value={attPolicy.studentRecordingMode}
                      onChange={(e) =>
                        setAttPolicy((p) =>
                          p
                            ? {
                                ...p,
                                studentRecordingMode: e.target.value as "IN_ONLY" | "IN_AND_OUT",
                              }
                            : p
                        )
                      }
                      options={[
                        { value: "IN_ONLY", label: "IN Only (Single Scan = Present)" },
                        { value: "IN_AND_OUT", label: "IN & OUT (Gate Punch)" },
                      ]}
                    />
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                        School Start Time
                      </label>
                      <input
                        type="time"
                        value={attPolicy.schoolStartTime}
                        onChange={(e) =>
                          setAttPolicy((p) => (p ? { ...p, schoolStartTime: e.target.value } : p))
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                        Late Cutoff Time
                      </label>
                      <input
                        type="time"
                        value={attPolicy.lateCutoffTime}
                        onChange={(e) =>
                          setAttPolicy((p) => (p ? { ...p, lateCutoffTime: e.target.value } : p))
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                        Auto-Absent Cutoff Time
                      </label>
                      <input
                        type="time"
                        value={attPolicy.autoAbsentTime}
                        onChange={(e) =>
                          setAttPolicy((p) => (p ? { ...p, autoAbsentTime: e.target.value } : p))
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                        Staff Start Time
                      </label>
                      <input
                        type="time"
                        value={attPolicy.staffStartTime}
                        onChange={(e) =>
                          setAttPolicy((p) => (p ? { ...p, staffStartTime: e.target.value } : p))
                        }
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                        Min Attendance %
                      </label>
                      <input
                        type="number"
                        min={50}
                        max={100}
                        value={attPolicy.minimumPercentageThreshold}
                        onChange={(e) =>
                          setAttPolicy((p) =>
                            p
                              ? { ...p, minimumPercentageThreshold: Number(e.target.value) || 75 }
                              : p
                          )
                        }
                        className={inputCls}
                      />
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={attPolicy.autoAbsentEnabled}
                      onChange={(e) =>
                        setAttPolicy((p) =>
                          p ? { ...p, autoAbsentEnabled: e.target.checked } : p
                        )
                      }
                    />
                    Automatically mark Absent after cutoff if Posiflow / manual scan is missing
                  </label>

                  <div className="flex justify-end border-t border-slate-100 dark:border-[#253456] pt-4">
                    <Button type="submit" variant="primary" disabled={savingAtt} leftIcon={<Save className="h-4 w-4" />}>
                      {savingAtt ? "Saving..." : "Save Attendance Policy"}
                    </Button>
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-slate-200 dark:border-[#253456] p-6 text-center text-slate-500">
                  Attendance module is not enabled or policy could not be loaded.
                </div>
              )}
            </form>
          )}

          {/* 10. BACKUP & RESTORE */}
          {activeSection === "backupRestore" && (
            <div className="space-y-5 text-xs">
              <div className="border-b border-slate-100 dark:border-[#253456] pb-3">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <DatabaseBackup className="h-4 w-4 text-slate-500" />
                  Backup &amp; Restore Configuration
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 dark:border-[#253456] bg-slate-50/70 dark:bg-[#0B1222] p-4 space-y-3">
                  <div className="font-bold text-slate-900 dark:text-slate-100">
                    Export Settings Snapshot
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Download your school&apos;s branding, receipt rules, ID prefixes, and module visibility as JSON.
                  </p>
                  <AnimatedDownloadButton
                    label="Backup"
                    doneLabel="Saved"
                    onClick={handleExportSnapshot}
                    title="Download JSON Backup"
                  />
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-[#253456] bg-slate-50/70 dark:bg-[#0B1222] p-4 space-y-3">
                  <div className="font-bold text-slate-900 dark:text-slate-100">
                    Restore from Backup
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Upload a previously exported <code>.json</code> snapshot to restore all settings in real time.
                  </p>
                  <input
                    ref={restoreInputRef}
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleRestoreSnapshot(f);
                      e.target.value = "";
                    }}
                  />
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={saving}
                    onClick={() => restoreInputRef.current?.click()}
                    leftIcon={<Upload className="h-3.5 w-3.5" />}
                  >
                    Upload &amp; Restore JSON
                  </Button>
                </div>
              </div>

              {profile && (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-500/10 p-3 flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Connected to live Neon PostgreSQL tenant record <code>{profile.schoolCode}</code>.</span>
                </div>
              )}
            </div>
          )}

          {/* 3B. MOBILE APP & CUSTOM DOMAIN */}
          {activeSection === "mobileApp" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const cleanedHost = subdomain
                  .trim()
                  .toLowerCase()
                  .replace(/^https?:\/\//i, "")
                  .replace(/\/.*$/, "")
                  .replace(/:\d+$/, "");
                setSubdomain(cleanedHost);
                const nextSys: SystemSettingsPayload = {
                  ...sys,
                  mobileApp: {
                    ...sys.mobileApp,
                    customDomain: cleanedHost,
                  },
                };
                setSys(nextSys);
                void saveAllSettings(nextSys);
              }}
              className="space-y-5 text-xs"
            >
              <div className="border-b border-slate-100 dark:border-[#253456] pb-3">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <Smartphone className="h-4 w-4 text-emerald-500" />
                  School App &amp; Custom Domain
                </h2>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Set your school&apos;s custom domain (e.g. <code>schooliqcrm.srpskanhra.com</code>) and app name. Teachers and parents can install your branded app directly from the Dashboard &quot;Download App&quot; button with zero setup.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                    <Globe className="h-3.5 w-3.5 text-blue-500" />
                    School Custom Domain
                  </label>
                  <input
                    type="text"
                    value={subdomain}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSubdomain(val);
                      setSys((p) => ({
                        ...p,
                        mobileApp: { ...p.mobileApp, customDomain: val },
                      }));
                    }}
                    placeholder="e.g. schooliqcrm.srpskanhra.com"
                    className={inputCls}
                  />
                  <p className="mt-1 text-[10.5px] text-slate-500 dark:text-slate-400">
                    Enter only the domain name (e.g. <code>schooliqcrm.srpskanhra.com</code>) — it auto-loads {name || "your school"}&apos;s logo and portal.
                  </p>
                </div>

                <div>
                  <label className="mb-1 flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                    <Smartphone className="h-3.5 w-3.5 text-emerald-500" />
                    Phone App Display Name
                  </label>
                  <input
                    type="text"
                    value={sys.mobileApp.appName}
                    onChange={(e) =>
                      setSys((p) => ({
                        ...p,
                        mobileApp: { ...p.mobileApp, appName: e.target.value },
                      }))
                    }
                    placeholder={name || "Shree Ram Public School"}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="flex justify-end border-t border-slate-100 dark:border-[#253456] pt-4">
                <Button type="submit" variant="primary" disabled={saving} leftIcon={<Save className="h-4 w-4" />}>
                  {saving ? "Saving..." : "Save App & Domain Settings"}
                </Button>
              </div>
            </form>
          )}

          {/* 11. AI SETTINGS */}
          {activeSection === "aiSettings" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void saveAllSettings();
              }}
              className="space-y-5 text-xs"
            >
              <div className="border-b border-slate-100 dark:border-[#253456] pb-3">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <Sparkles className="h-4 w-4 text-purple-500" />
                  AI Question &amp; Automation Settings
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Select
                  label="Default AI Question Difficulty"
                  value={sys.ai.defaultDifficulty}
                  onChange={(e) =>
                    setSys((p) => ({
                      ...p,
                      ai: { ...p.ai, defaultDifficulty: e.target.value },
                    }))
                  }
                  options={[
                    { value: "Easy", label: "Easy (Foundation)" },
                    { value: "Balanced", label: "Balanced (Board / Olympiad)" },
                    { value: "Challenging", label: "Challenging (HOTS / Competitive)" },
                  ]}
                />

                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                    Default Questions per Batch
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={100}
                    value={sys.ai.defaultQuestionCount}
                    onChange={(e) =>
                      setSys((p) => ({
                        ...p,
                        ai: { ...p.ai, defaultQuestionCount: Number(e.target.value) || 20 },
                      }))
                    }
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sys.ai.aiPaperBuilderEnabled}
                    onChange={(e) =>
                      setSys((p) => ({
                        ...p,
                        ai: { ...p.ai, aiPaperBuilderEnabled: e.target.checked },
                      }))
                    }
                  />
                  Enable AI Question Paper Generator in Paper Designer
                </label>
                <label className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sys.ai.includeExplanations}
                    onChange={(e) =>
                      setSys((p) => ({
                        ...p,
                        ai: { ...p.ai, includeExplanations: e.target.checked },
                      }))
                    }
                  />
                  Include step-by-step Answer Explanations in AI questions
                </label>
              </div>

              <div className="flex justify-end border-t border-slate-100 dark:border-[#253456] pt-4">
                <Button type="submit" variant="primary" disabled={saving} leftIcon={<Save className="h-4 w-4" />}>
                  {saving ? "Saving..." : "Save AI Settings"}
                </Button>
              </div>
            </form>
          )}
        </Card>
      </div>

      <DedicatedNeonDbCard />
    </div>
  );
}
