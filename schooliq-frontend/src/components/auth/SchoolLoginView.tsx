"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  User,
  Lock,
  Building2,
  Calendar,
  Eye,
  EyeOff,
  LogIn,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Phone,
  Mail,
  Globe,
  Smartphone,
} from "lucide-react";
import { setActiveAuthSession } from "@/services/masterAdminStore";
import { AuthSession, ModuleKey, SchoolTenant } from "@/types/masterAdmin";
import { DynamicTabBranding } from "@/components/layout/DynamicTabBranding";
import { DownloadAppModal } from "@/components/layout/DownloadAppModal";
import { RoboticsBackdrop } from "./RoboticsBackdrop";
import { SpeederAuthLoader } from "@/components/ui/SpeederAuthLoader";

const RESERVED_PLATFORM_SUBDOMAINS = new Set([
  "www",
  "schooliq",
  "schooliqcrm",
  "app",
  "crm",
  "portal",
  "login",
  "master",
  "admin",
  "api",
  "staging",
  "dev",
]);

interface PublicTenantBranding {
  id: string;
  schoolCode: string;
  subdomain?: string | null;
  name: string;
  logoUrl?: string | null;
  crestUrl?: string | null;
  primaryColor?: string;
  secondaryColor?: string;
  affiliationBoard?: string;
  city?: string;
  state?: string;
  tagline?: string | null;
  loginPage?: {
    welcomeTitle?: string;
    welcomeSubtitle?: string;
    showLogo?: boolean;
  } | null;
  mobileApp?: {
    appName?: string | null;
    apkUrl?: string | null;
    customDomain?: string | null;
  } | null;
  academicSession?: string;
}

interface SchoolLoginViewProps {
  initialSchoolCode?: string;
}

export const SchoolLoginView: React.FC<SchoolLoginViewProps> = ({
  initialSchoolCode,
}) => {
  const [showMobileHelp, setShowMobileHelp] = useState(false);
  const [showDownloadAppModal, setShowDownloadAppModal] = useState(false);
  const [legalModal, setLegalModal] = useState<"terms" | "privacy" | null>(null);

  const playFlipSound = () => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(260, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(520, ctx.currentTime + 0.09);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    } catch {
      // ignore audio errors
    }
  };
  const [tenantBranding, setTenantBranding] =
    useState<PublicTenantBranding | null>(null);
  const [brandingNotice, setBrandingNotice] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [schoolCode, setSchoolCode] = useState(
    initialSchoolCode?.trim().toUpperCase() || ""
  );
  const [showPassword, setShowPassword] = useState(false);

  // Status feedback
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const fetchBranding = async (codeOrHost: string, showMissingNotice = false) => {
    const clean = codeOrHost.trim();
    if (!clean) {
      setTenantBranding(null);
      setBrandingNotice("");
      return;
    }
    try {
      const res = await fetch(
        `/api/auth/tenant-branding?code=${encodeURIComponent(clean)}`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        setTenantBranding(null);
        setSchoolCode("");
        if (showMissingNotice) {
          setBrandingNotice(
            `No active customized school portal found for "${clean.toUpperCase()}". Showing ANVAYROBO SchoolIQ default portal.`
          );
        }
        return;
      }
      const data = await res.json();
      if (data?.success && data.tenant) {
        setTenantBranding(data.tenant as PublicTenantBranding);
        setBrandingNotice("");
        setSchoolCode(data.tenant.schoolCode);
      } else {
        setTenantBranding(null);
        setSchoolCode("");
        if (showMissingNotice) {
          setBrandingNotice(
            `No active customized school portal found for "${clean.toUpperCase()}". Showing ANVAYROBO SchoolIQ default portal.`
          );
        }
      }
    } catch {
      setTenantBranding(null);
      setSchoolCode("");
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (initialSchoolCode && initialSchoolCode.trim()) {
      const cleanInit = initialSchoolCode.trim().toUpperCase();
      const t = setTimeout(() => {
        setSchoolCode(cleanInit);
        void fetchBranding(cleanInit, true);
      }, 0);
      return () => clearTimeout(t);
    }

    const params = new URLSearchParams(window.location.search);
    const querySchool = params.get("school") || params.get("code");
    if (querySchool && querySchool.trim()) {
      const cleanQuery = querySchool.trim().toUpperCase();
      const t = setTimeout(() => {
        setSchoolCode(cleanQuery);
        void fetchBranding(cleanQuery, true);
      }, 0);
      return () => clearTimeout(t);
    }

    const host = window.location.hostname.toLowerCase();
    if (
      host.includes(".") &&
      !host.startsWith("localhost") &&
      !host.startsWith("127.0.0.1") &&
      !host.endsWith(".vercel.app")
    ) {
      const sub = host.split(".")[0];
      if (!RESERVED_PLATFORM_SUBDOMAINS.has(host) && host !== sub) {
        const t = setTimeout(() => {
          void fetchBranding(host, false);
        }, 0);
        return () => clearTimeout(t);
      }
      if (sub && !RESERVED_PLATFORM_SUBDOMAINS.has(sub)) {
        const t = setTimeout(() => {
          void fetchBranding(sub, false);
        }, 0);
        return () => clearTimeout(t);
      }
    }

    const defaultEnvSchool = (
      process.env.NEXT_PUBLIC_DEFAULT_SCHOOL_CODE || ""
    ).trim();
    if (defaultEnvSchool) {
      const t = setTimeout(() => {
        void fetchBranding(defaultEnvSchool, false);
      }, 0);
      return () => clearTimeout(t);
    }
  }, [initialSchoolCode]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!email.trim() || !password.trim()) {
      setErrorMsg("Please enter your User Id / Email and Password.");
      return;
    }

    const cleanCode = schoolCode.trim().toUpperCase();
    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: email.trim(),
          password: password.trim(),
          ...(cleanCode ? { schoolCode: cleanCode } : {}),
          mode: "SCHOOL",
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success || data.userType !== "SCHOOL_USER") {
        setIsLoading(false);
        setErrorMsg(
          data.message || "Invalid User Id / Email or Password. Please try again."
        );
        return;
      }

      const resolvedSession =
        data.academicSession || tenantBranding?.academicSession || "2026 - 2027";

      const tenantSummary: SchoolTenant | undefined = data.tenant
        ? {
          id: data.tenant.id,
          schoolCode: data.tenant.schoolCode,
          name: data.tenant.name,
          board: data.tenant.affiliationBoard || "CBSE",
          schoolCategory: "Co-Educational",
          schoolType: "Day School",
          mediumOfInstruction: "English",
          campusAddress: "",
          city: data.tenant.city || "",
          state: data.tenant.state || "",
          postalCode: "",
          totalClassrooms: 0,
          studentCapacity: 0,
          currentStudentCount: 0,
          staffCapacity: 0,
          currentStaffCount: 0,
          principalName: data.user?.name || "",
          principalEmail: data.user?.email || "",
          principalPhone: "",
          contactEmail: data.user?.email || "",
          contactPhone: "",
          status: "Active",
          plan: "Standard",
          academicSession: resolvedSession,
          sessionStartMonth: "April",
          subscriptionStartDate: "",
          subscriptionEndDate: "",
          enabledModules: (data.tenant.enabledModules || []) as ModuleKey[],
          hardwareEntitlements: {
            posiflowScannerEnabled: false,
            realtimeBiometricsEnabled: false,
            rfidGateBoomBarrier: false,
            gpsTrackingEnabled: false,
          },
          branding: {
            logoUrl: data.tenant.logoUrl || undefined,
            crestUrl: data.tenant.crestUrl || undefined,
            primaryColor: data.tenant.primaryColor || "#081B4B",
            secondaryColor: data.tenant.secondaryColor || "#00BFA6",
          },
          adminUsername: data.user?.email || "",
          adminPasswordPreview: "",
          createdAt: "",
        }
        : undefined;

      const session: AuthSession = {
        isAuthenticated: true,
        userType: "SCHOOL_USER",
        tenant: tenantSummary,
        user: data.user,
      };

      setActiveAuthSession(session);
      setSuccessMsg(
        data.message || `Welcome to ${data.tenant?.name || "SchoolIQ"}!`
      );
      setTimeout(() => {
        window.location.assign("/");
      }, 300);
    } catch (err) {
      console.error("Login submission error:", err);
      setIsLoading(false);
      setErrorMsg(
        "Authentication service is unreachable. Please verify your network connection and try again."
      );
    }
  };

  const displaySchoolName = tenantBranding?.name || "ANVAYROBO SchoolIQ";
  const displaySession = tenantBranding?.academicSession
    ? tenantBranding.academicSession.replace(/\s*[–-]\s*/g, "-")
    : "2026-2027";
  const schoolInitials = tenantBranding?.schoolCode || "ANVAYROBO";

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-[#F0F7FF] via-[#FFFFFF] to-[#ECFDFB] relative flex items-center justify-center p-4 sm:p-8 lg:p-12 overflow-hidden font-sans select-none">
      {isLoading && (
        <SpeederAuthLoader schoolName={displaySchoolName} />
      )}
      <DynamicTabBranding
        schoolCode={tenantBranding?.schoolCode}
        schoolName={tenantBranding?.name}
        logoUrl={tenantBranding?.logoUrl}
        crestUrl={tenantBranding?.crestUrl}
        primaryColor={tenantBranding?.primaryColor}
        fallbackPageTitle="Portal"
      />
      {/* Subtle Blueprint Dot Grid */}
      <div
        className="absolute inset-0 opacity-[0.5] pointer-events-none"
        style={{
          backgroundImage: "radial-gradient(#BAE6FD 1.25px, transparent 1.25px)",
          backgroundSize: "28px 28px",
        }}
      />

      {/* Animated Robotics & Hardware Icons in White Outer Background */}
      <RoboticsBackdrop variant="backdrop" tone="light" />

      {/* ========================================================= */}
      {/* OVERLAPPING TWO-CARD LOGIN STAGE                          */}
      {/* ========================================================= */}
      <div className="relative z-10 w-full max-w-[1060px] grid grid-cols-1 lg:flex lg:flex-row items-center justify-center [perspective:1400px]">

        {/* LEFT CARD: SCHOOL BRANDING TOP WHITE WAVE + DEEP BLUE NEED HELP */}
        <div
          className={`col-start-1 row-start-1 w-full lg:w-[58%] rounded-[22px] bg-[#045B9E] shadow-[0_18px_50px_rgba(15,23,42,0.14)] border border-slate-200/90 overflow-hidden relative flex flex-col justify-between min-h-[500px] sm:min-h-[560px] [backface-visibility:hidden] transition-all duration-700 ease-in-out lg:transition-none ${
            showMobileHelp
              ? "z-20 opacity-100 pointer-events-auto [transform:rotateY(0deg)] lg:[transform:none]"
              : "z-10 opacity-0 pointer-events-none [transform:rotateY(-180deg)] lg:opacity-100 lg:pointer-events-auto lg:[transform:none]"
          }`}
        >

          {/* Top White Curved Header Area (School Logo + School Name) */}
          <div className="relative bg-white pt-9 pb-4 px-6 sm:px-10 text-center z-10">
            {/* School Uploaded Logo or Crest (Default: ANVAYROBO Logo) */}
            <div className="flex justify-center mb-3.5">
              {tenantBranding && (tenantBranding.logoUrl || tenantBranding.crestUrl) ? (
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-white p-2 flex items-center justify-center border border-slate-100 shadow-xs overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={tenantBranding.logoUrl || tenantBranding.crestUrl || undefined}
                    alt={`${tenantBranding.name} Logo`}
                    className="max-w-full max-h-full object-contain"
                    onError={(e) => {
                      const target = e.currentTarget;
                      if (target.src.includes("schooliqcrm.anvayrobo.com/")) {
                        const pathPart = target.src.split("schooliqcrm.anvayrobo.com/")[1];
                        if (pathPart) {
                          target.src = `/api/media?key=${encodeURIComponent(pathPart)}`;
                        }
                      }
                    }}
                  />
                </div>
              ) : tenantBranding ? (
                <svg
                  viewBox="0 0 100 108"
                  className="w-24 h-26 sm:w-26 sm:h-28 drop-shadow-sm"
                >
                  <path
                    d="M20 90 C10 65 15 35 32 18 C30 28 32 40 40 50 C28 65 24 78 20 90 Z"
                    fill="#D4AF37"
                    opacity="0.9"
                  />
                  <path
                    d="M80 90 C90 65 85 35 68 18 C70 28 68 40 60 50 C72 65 76 78 80 90 Z"
                    fill="#D4AF37"
                    opacity="0.9"
                  />
                  <path
                    d="M26 22 L74 22 C74 22 76 65 50 88 C24 65 26 22 26 22 Z"
                    fill="#08245B"
                    stroke="#0284C7"
                    strokeWidth="2.5"
                  />
                  <circle cx="50" cy="40" r="8" fill="#F4B400" />
                  <path d="M38 58 Q50 52 62 58 Q50 64 38 58 Z" fill="#FFFFFF" />
                  <path d="M50 54 L50 64" stroke="#08245B" strokeWidth="1.5" />
                  <text
                    x="50"
                    y="32"
                    fontSize="6"
                    fontWeight="900"
                    textAnchor="middle"
                    fill="#FFFFFF"
                  >
                    {schoolInitials.slice(0, 10)}
                  </text>
                  <path
                    d="M24 88 L50 84 L76 88 L70 96 L50 92 L30 96 Z"
                    fill="#0284C7"
                  />
                  <text
                    x="50"
                    y="91"
                    fontSize="4.5"
                    fontWeight="bold"
                    textAnchor="middle"
                    fill="#FFFFFF"
                  >
                    {tenantBranding.affiliationBoard || "CBSE"}
                  </text>
                </svg>
              ) : (
                <div className="w-28 h-24 sm:w-32 sm:h-24 flex items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/anvayrobo-logo.png"
                    alt="ANVAYROBO SchoolIQ Logo"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
              )}
            </div>

            {/* Official School Name & Custom Login Greeting */}
            <h1 className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-[#064579] leading-snug">
              {tenantBranding?.loginPage?.welcomeTitle?.trim() || displaySchoolName}
            </h1>

            <p className="mt-1 text-xs font-semibold text-slate-500">
              {tenantBranding?.loginPage?.welcomeSubtitle?.trim()
                ? tenantBranding.loginPage.welcomeSubtitle
                : tenantBranding
                ? `${tenantBranding.city ? `${tenantBranding.city}${tenantBranding.state ? `, ${tenantBranding.state}` : ""} • ` : ""}${tenantBranding.affiliationBoard || "Verified"} Campus Portal`
                : "School CRM & AI Operating System • Principal, Teachers & Staff"}
            </p>
          </div>

          {/* Flowing Curved White-to-Blue Wave Transition */}
          <div className="relative bg-gradient-to-br from-[#0264A5] via-[#044982] to-[#042856] flex-1 flex flex-col justify-between px-6 sm:px-10 pt-14 sm:pt-16 pb-6 text-white">
            {/* Curved Wave SVG Overlapping Top of Blue Section */}
            <div className="absolute top-0 left-0 right-0 w-full overflow-hidden leading-none pointer-events-none z-10">
              <svg
                viewBox="0 0 1200 120"
                preserveAspectRatio="none"
                className="w-full h-12 sm:h-16 block"
              >
                <path
                  d="M0,0 L1200,0 L1200,22 C950,92 720,96 490,54 C270,12 110,36 0,92 Z"
                  fill="#FFFFFF"
                />
              </svg>
            </div>

            {/* White Robotics & Hardware Nodes inside the Blue Wave Area */}
            <RoboticsBackdrop variant="panel" />

            {/* Subtle Geometric Ring Graphics */}
            <div className="absolute -left-16 bottom-6 w-56 h-56 rounded-full border-[22px] border-white/[0.05] pointer-events-none" />
            <div className="absolute right-8 -bottom-16 w-48 h-48 rounded-full border-[18px] border-white/[0.05] pointer-events-none" />

            {/* Center Need Help Block */}
            <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center pt-6 pb-4">
              <div className="inline-flex items-center justify-center px-6 py-1.5 rounded-full bg-white text-[#044982] text-xs font-extrabold shadow-md mb-5">
                Need Help?
              </div>

              <div className="space-y-2.5 text-xs text-white/95 font-medium">
                <p className="flex items-center justify-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-[#00CFE8]" />
                  <span>ANVAYROBO 24/7 Campus &amp; CRM Support Desk</span>
                </p>
                <p className="flex items-center justify-center gap-2">
                  <Globe className="w-3.5 h-3.5 text-[#00CFE8]" />
                  <span>schooliqcrm.anvayrobo.com</span>
                </p>
                <p className="flex items-center justify-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-[#00CFE8]" />
                  <span className="font-mono">support@anvayrobo.com</span>
                </p>
              </div>
            </div>

            {/* Mobile Back to Login Button */}
            <div className="lg:hidden relative z-10 text-center pt-2">
              <button
                type="button"
                onClick={() => {
                  playFlipSound();
                  setShowMobileHelp(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2 text-xs font-bold text-[#045B9E] shadow-md hover:bg-slate-100 transition-colors cursor-pointer"
              >
                &larr; Back to Login
              </button>
            </div>

            {/* Footer Copyright */}
            <div className="relative z-10 text-center text-[11px] text-white/75 font-medium pt-2">
              Powered by <strong className="text-white">SchoolIQ</strong> &bull; Copyright &copy; {new Date().getFullYear()} ANVAYROBO Technologies Pvt. Ltd.
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* RIGHT OVERLAPPING WHITE CREDENTIALS CARD (COMPANY LOGO)   */}
        {/* ========================================================= */}
        <div
          className={`col-start-1 row-start-1 mx-auto w-full max-w-[440px] lg:w-[46%] lg:-ml-12 lg:mt-0 relative [backface-visibility:hidden] transition-all duration-700 ease-in-out lg:transition-none ${
            showMobileHelp
              ? "z-10 opacity-0 pointer-events-none [transform:rotateY(180deg)] lg:opacity-100 lg:pointer-events-auto lg:z-20 lg:[transform:none]"
              : "z-20 opacity-100 pointer-events-auto [transform:rotateY(0deg)] lg:[transform:none]"
          }`}
        >
          <div className="relative bg-white rounded-[20px] shadow-[0_20px_50px_rgba(15,23,42,0.16)] border border-slate-200/90 px-6 sm:px-8 pt-12 pb-7">

            {/* Floating Top Circular Badge: School Logo on Mobile, Company Logo on Desktop */}
            <div className="absolute -top-10 left-1/2 -translate-x-1/2">
              <div className="w-20 h-20 rounded-full bg-white shadow-[0_10px_25px_rgba(4,91,158,0.2)] border-2 border-sky-200 flex items-center justify-center p-2 overflow-hidden">
                {tenantBranding && (tenantBranding.logoUrl || tenantBranding.crestUrl) ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={tenantBranding.logoUrl || tenantBranding.crestUrl || undefined}
                      alt={`${tenantBranding.name} Logo`}
                      className="lg:hidden max-w-full max-h-full object-contain"
                    />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/anvayrobo-logo.png"
                      alt="ANVAYROBO Company Logo"
                      className="hidden lg:block max-w-full max-h-full object-contain scale-110"
                    />
                  </>
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src="/anvayrobo-logo.png"
                    alt="ANVAYROBO Company Logo"
                    className="max-w-full max-h-full object-contain scale-110"
                  />
                )}
              </div>
            </div>

            {/* Mobile-only School Name */}
            {tenantBranding && (
              <div className="lg:hidden mb-3 text-center">
                <h2 className="text-sm font-bold text-[#081B4B] leading-tight">
                  {tenantBranding.name}
                </h2>
              </div>
            )}

            {/* Feedback Banners */}
            {brandingNotice && !errorMsg && (
              <div className="mb-4 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>{brandingNotice}</span>
              </div>
            )}

            {errorMsg && (
              <div className="mb-4 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="mb-4 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              {/* FIELD 1: USER ID / EMAIL */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  User Id
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setErrorMsg("");
                    }}
                    placeholder="Enter your User Id / Email"
                    className="w-full pl-10 pr-3.5 py-2.5 text-xs font-semibold text-slate-900 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0264A5] focus:border-transparent transition-all placeholder:text-slate-400"
                  />
                </div>
              </div>

              {/* FIELD 2: PASSWORD */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setErrorMsg("");
                    }}
                    placeholder="Enter your Password"
                    className="w-full pl-10 pr-10 py-2.5 text-xs font-semibold text-slate-900 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0264A5] focus:border-transparent transition-all placeholder:text-slate-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* FIELD 3: SCHOOL NAME (AUTOMATIC READ-ONLY — NO DROPDOWN) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  School Name
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    readOnly
                    tabIndex={-1}
                    value={displaySchoolName}
                    className="w-full pl-10 pr-3.5 py-2.5 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg bg-slate-50 cursor-default focus:outline-none select-none"
                  />
                </div>
              </div>

              {/* FIELD 4: ACADEMIC SESSION (AUTOMATIC READ-ONLY — NO DROPDOWN) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Academic Session
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    readOnly
                    tabIndex={-1}
                    value={displaySession}
                    className="w-full pl-10 pr-3.5 py-2.5 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg bg-slate-50 cursor-default focus:outline-none select-none"
                  />
                </div>
              </div>

              {/* SUBMIT BUTTON */}
              <div className="pt-1.5">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="group relative overflow-hidden w-full py-2.5 px-4 rounded-lg font-extrabold text-xs sm:text-sm tracking-wider uppercase text-white bg-gradient-to-r from-[#0264A5] via-[#0374B8] to-[#0284C7] hover:from-[#035B99] hover:via-[#0284C7] hover:to-[#00BFA6] hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(2,132,199,0.42)] active:translate-y-0 active:scale-[0.98] transition-all duration-300 shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:hover:translate-y-0"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -translate-x-full skew-x-[-20deg] bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[260%]"
                  />
                  {isLoading ? (
                    <>
                      <Loader2 className="relative z-10 w-4 h-4 animate-spin" />
                      <span className="relative z-10">Signing In...</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="relative z-10 w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5" />
                      <span className="relative z-10">LOGIN</span>
                    </>
                  )}
                </button>
              </div>

              <div className="pt-1 text-center text-[11px] font-semibold text-[#0264A5] flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setLegalModal("terms")}
                  className="hover:underline cursor-pointer"
                >
                  Terms of Service
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={() => setLegalModal("privacy")}
                  className="hover:underline cursor-pointer"
                >
                  Privacy Policy
                </button>
                <span className="text-slate-300">•</span>
                <button
                  type="button"
                  onClick={() => setShowDownloadAppModal(true)}
                  className="inline-flex items-center gap-1 font-semibold text-[#045B9E] hover:underline cursor-pointer"
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  Download App
                </button>
              </div>

              <div className="lg:hidden pt-2 text-center">
                <button
                  type="button"
                  onClick={() => {
                    playFlipSound();
                    setShowMobileHelp(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-4 py-1.5 text-xs font-semibold text-[#045B9E] hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Need Help? / School Info &rarr;
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
      {legalModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          onClick={() => setLegalModal(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 max-h-[82vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {legalModal === "terms"
                  ? "Terms of Service — SchoolIQ"
                  : "Privacy Policy — SchoolIQ"}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="mt-4 overflow-y-auto pr-1 text-xs leading-relaxed text-slate-600 space-y-3">
              {legalModal === "terms" ? (
                <>
                  <p>
                    <strong>1. Authorized School Use:</strong> SchoolIQ (powered by ANVAYROBO Technologies Pvt. Ltd.) is provided exclusively for authorized school administrators, faculty, and exam invigilators.
                  </p>
                  <p>
                    <strong>2. Account &amp; OMR Integrity:</strong> Users are responsible for keeping their login credentials confidential. OMR sheet scans, answer keys, and student evaluations are logged for audit integrity.
                  </p>
                  <p>
                    <strong>3. Tenant Isolation:</strong> Each school workspace is strictly isolated. Unauthorized access attempts or tampering with examination records is prohibited.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    <strong>1. Student &amp; Staff Data:</strong> All student records, guardian contacts, attendance, and OMR examination results belong strictly to the respective school and are stored in tenant-isolated databases.
                  </p>
                  <p>
                    <strong>2. Security &amp; Encryption:</strong> Passwords are hashed, sessions use HTTP-only cookies, and uploaded media/OMR sheets are served via authenticated, tenant-scoped storage.
                  </p>
                  <p>
                    <strong>3. Zero Third-Party Sale:</strong> ANVAYROBO Technologies Pvt. Ltd. never sells or shares school, parent, or student data with third-party advertisers.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      )}
      {showDownloadAppModal ? (
        <DownloadAppModal
          isOpen={showDownloadAppModal}
          onClose={() => setShowDownloadAppModal(false)}
          schoolName={tenantBranding?.name}
          schoolCode={tenantBranding?.schoolCode || schoolCode}
          logoUrl={tenantBranding?.logoUrl || tenantBranding?.crestUrl}
          apkUrl={tenantBranding?.mobileApp?.apkUrl}
          customDomain={
            tenantBranding?.mobileApp?.customDomain || tenantBranding?.subdomain
          }
        />
      ) : null}
    </div>
  );
};
