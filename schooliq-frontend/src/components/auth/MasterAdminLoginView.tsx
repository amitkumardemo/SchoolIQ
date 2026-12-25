"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Lock,
  Mail,
  Eye,
  EyeOff,
  LogIn,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Cpu,
  ArrowRight,
  School,
  Globe,
  Phone,
  Building2,
} from "lucide-react";
import { setActiveAuthSession } from "@/services/masterAdminStore";
import { AuthSession } from "@/types/masterAdmin";
import { RoboticsBackdrop } from "./RoboticsBackdrop";
import { LoginMascot3D, type LoginMascotMood } from "./LoginMascot3D";
import { SpeederAuthLoader } from "@/components/ui/SpeederAuthLoader";

export const MasterAdminLoginView: React.FC = () => {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [focusedField, setFocusedField] = useState<"email" | "password" | null>(null);

  const mascotMood: LoginMascotMood = isLoading
    ? "loading"
    : errorMsg
      ? "error"
      : successMsg
        ? "success"
        : focusedField === "password"
          ? "password"
          : focusedField === "email"
            ? "typing"
            : "idle";

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: email.trim(),
          password: password.trim(),
          mode: "MASTER_ADMIN",
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success || data.userType !== "MASTER_ADMIN") {
        setIsLoading(false);
        setErrorMsg(
          data.message || "Invalid Master Admin credentials. Access denied."
        );
        return;
      }

      const session: AuthSession = {
        isAuthenticated: true,
        userType: "MASTER_ADMIN",
        user: data.user,
      };

      setActiveAuthSession(session);
      setSuccessMsg(
        data.message ||
          "Super Admin Authenticated! Redirecting to Master Console..."
      );

      setTimeout(() => {
        router.push("/master-admin");
      }, 400);
    } catch (err) {
      console.error("Master Admin login error:", err);
      setIsLoading(false);
      setErrorMsg(
        "Authentication service unreachable. Please verify backend connection and try again."
      );
    }
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-[#F0F7FF] via-[#FFFFFF] to-[#ECFDFB] relative flex items-center justify-center p-4 sm:p-8 lg:p-12 overflow-hidden font-sans select-none">
      {isLoading && <SpeederAuthLoader message="Signing in to Master Console..." />}
      {/* Subtle Blueprint Dot Grid */}
      <div
        className="absolute inset-0 opacity-[0.5] pointer-events-none"
        style={{
          backgroundImage: "radial-gradient(#BAE6FD 1.25px, transparent 1.25px)",
          backgroundSize: "28px 28px",
        }}
      />

      {/* Interactive 40-Icon Robotics Neural Backdrop */}
      <RoboticsBackdrop variant="backdrop" tone="light" />

      {/* ========================================================= */}
      {/* OVERLAPPING TWO-CARD MASTER ADMIN STAGE                   */}
      {/* ========================================================= */}
      <div className="relative z-10 w-full max-w-[1060px] flex flex-col lg:flex-row items-center justify-center">
        
        {/* LEFT CARD: PLATFORM IDENTITY TOP WHITE WAVE + DEEP BLUE SUPPORT */}
        <div className="w-full lg:w-[58%] rounded-[22px] bg-[#045B9E] shadow-[0_18px_50px_rgba(15,23,42,0.14)] border border-slate-200/90 overflow-hidden relative flex flex-col justify-between min-h-[500px] sm:min-h-[560px]">
          
          {/* Top White Curved Header Area */}
          <div className="relative bg-white pt-9 pb-4 px-6 sm:px-10 text-center z-10">
            <div className="flex justify-center mb-3.5">
              <div className="w-48 h-14 sm:w-56 sm:h-16 flex items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/schooliq-logo.png"
                  alt="SchoolIQ Logo"
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-[#0264A5] text-[10.5px] font-extrabold uppercase tracking-wider mb-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Master Console</span>
            </div>

            <h1 className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-[#064579] leading-snug">
              AnvayRobo IT Solutions Private Limited
            </h1>

            <p className="mt-1 text-xs font-semibold text-slate-500">
              SchoolIQ Super Admin &bull; Platform Control Plane &amp; Governance
            </p>
          </div>

          {/* Flowing Curved White-to-Blue Wave Transition */}
          <div className="relative bg-gradient-to-br from-[#0264A5] via-[#044982] to-[#042856] flex-1 flex flex-col justify-between px-6 sm:px-10 pt-14 sm:pt-16 pb-6 text-white">
            {/* Curved Wave SVG */}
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

            {/* White Robotics Nodes inside Blue Wave Panel */}
            <RoboticsBackdrop variant="panel" />

            {/* Subtle Geometric Rings */}
            <div className="absolute -left-16 bottom-6 w-56 h-56 rounded-full border-[22px] border-white/[0.05] pointer-events-none" />
            <div className="absolute right-8 -bottom-16 w-48 h-48 rounded-full border-[18px] border-white/[0.05] pointer-events-none" />

            {/* Center Control Info + Interactive 3D SchoolIQ Buddy */}
            <div className="relative z-10 flex-1 flex flex-col lg:flex-row items-center justify-center gap-3 lg:gap-5 pt-5 pb-3 lg:pr-8">
              <div className="hidden lg:flex items-center justify-center shrink-0">
                <LoginMascot3D mood={mascotMood} className="w-[180px] h-[215px]" />
              </div>

              <div className="flex flex-col items-center lg:items-start text-center lg:text-left">
                <div className="inline-flex items-center justify-center px-6 py-1.5 rounded-full bg-white text-[#044982] text-xs font-extrabold shadow-md mb-4">
                  Platform Command
                </div>

                <div className="space-y-2.5 text-xs text-white/95 font-medium">
                  <p className="flex items-center justify-center lg:justify-start gap-2">
                    <Cpu className="w-3.5 h-3.5 text-[#00CFE8] shrink-0" />
                    <span>Multi-Tenant Provisioning &amp; RBAC Engine</span>
                  </p>
                  <p className="flex items-center justify-center lg:justify-start gap-2">
                    <Phone className="w-3.5 h-3.5 text-[#00CFE8] shrink-0" />
                    <span>24/7 Infrastructure &amp; Security Ops Desk</span>
                  </p>
                  <p className="flex items-center justify-center lg:justify-start gap-2">
                    <Globe className="w-3.5 h-3.5 text-[#00CFE8] shrink-0" />
                    <span>schooliqcrm.anvayrobo.com</span>
                  </p>
                  <p className="flex items-center justify-center lg:justify-start gap-2">
                    <Mail className="w-3.5 h-3.5 text-[#00CFE8] shrink-0" />
                    <span className="font-mono">support@anvayrobo.com</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Footer Copyright */}
            <div className="relative z-10 text-center text-[11px] text-white/75 font-medium pt-2">
              Powered by <strong className="text-white">SchoolIQ</strong> &bull; Copyright &copy; {new Date().getFullYear()} AnvayRobo IT Solutions Private Limited.
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* RIGHT OVERLAPPING WHITE CREDENTIALS CARD (COMPANY LOGO)   */}
        {/* ========================================================= */}
        <div className="w-full max-w-[440px] lg:w-[46%] lg:-ml-12 -mt-6 lg:mt-0 z-20 relative">
          <div className="relative bg-white rounded-[20px] shadow-[0_20px_50px_rgba(15,23,42,0.16)] border border-slate-200/90 px-6 sm:px-8 pt-12 pb-7">
            
            {/* Floating Top Circular Badge with Company Logo */}
            <div className="absolute -top-10 left-1/2 -translate-x-1/2">
              <div className="w-20 h-20 rounded-full bg-white shadow-[0_10px_25px_rgba(4,91,158,0.2)] border-2 border-sky-200 flex items-center justify-center p-2.5 overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/schooliq-icon.png"
                  alt="SchoolIQ Icon"
                  className="max-w-full max-h-full object-contain"
                />
              </div>
            </div>

            {/* Feedback Messages */}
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
              {/* FIELD 1: SUPER ADMIN EMAIL */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Super Admin Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onFocus={() => setFocusedField("email")}
                    onBlur={() => setFocusedField((f) => (f === "email" ? null : f))}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setErrorMsg("");
                    }}
                    placeholder="Enter Super Admin Email"
                    className="w-full pl-10 pr-3.5 py-2.5 text-xs font-semibold text-slate-900 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0264A5] focus:border-transparent transition-all placeholder:text-slate-400"
                  />
                </div>
              </div>

              {/* FIELD 2: MASTER PASSWORD */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Master Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onFocus={() => setFocusedField("password")}
                    onBlur={() => setFocusedField((f) => (f === "password" ? null : f))}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setErrorMsg("");
                    }}
                    placeholder="Enter Master Password"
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

              {/* FIELD 3: PORTAL MODE (READ-ONLY) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Console Workspace
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    readOnly
                    tabIndex={-1}
                    value="ANVAYROBO Master Admin Console"
                    className="w-full pl-10 pr-3.5 py-2.5 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg bg-slate-50 cursor-default focus:outline-none select-none"
                  />
                </div>
              </div>

              {/* FIELD 4: ACCESS LEVEL (READ-ONLY) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Authorization Scope
                </label>
                <div className="relative">
                  <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    readOnly
                    tabIndex={-1}
                    value="PLATFORM_SUPER_ADMIN"
                    className="w-full pl-10 pr-3.5 py-2.5 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg bg-slate-50 cursor-default focus:outline-none select-none font-mono"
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
                      <span className="relative z-10">Authenticating...</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="relative z-10 w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5" />
                      <span className="relative z-10">AUTHENTICATE</span>
                    </>
                  )}
                </button>
              </div>

              {/* Link back to School Portal */}
              <div className="pt-2 border-t border-slate-100 text-center">
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0264A5] hover:underline"
                >
                  <School className="w-3.5 h-3.5" />
                  <span>Go to School Member Portal</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
