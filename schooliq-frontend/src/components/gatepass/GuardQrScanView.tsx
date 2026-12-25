/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  QrCode,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  LogOut,
  Camera,
  History,
  Home,
  FileText,
  Settings,
  Clock,
  MapPin,
  X,
  WifiOff,
  ChevronRight,
  Info,
  Printer,
} from "lucide-react";
import { CameraQrScanner } from "@/components/attendance/CameraQrScanner";
import { useToast } from "@/components/ui/Toast";
import { resolveMediaSrc } from "@/lib/studentMappers";

interface GuardInfo {
  userId: string;
  name: string;
  role: string;
  guardCode: string;
  gateName: string;
}

interface VerificationResult {
  success: boolean;
  verificationStatus: string;
  headline: string;
  message: string;
  allowExit: boolean;
  pass?: {
    passId: string;
    passNo: string;
    category: string;
    personName: string;
    personCode?: string;
    classOrDepartment?: string;
    fatherName?: string;
    photoUrl?: string;
    purpose: string;
    reason: string;
    requestDate: string;
    requestTime: string;
    approvedByName?: string;
    approvedAt?: string;
    assignedGateName: string;
    verifiedByGuardName: string;
    guardCode: string;
    guardGate: string;
    serverTime: string;
  };
}

export const GuardQrScanView: React.FC = () => {
  const { toast } = useToast();
  const [school, setSchool] = useState<any>({
    name: "Shree Ram Public School",
    tagline: "Learn • Grow • Excel",
  });
  const [guard, setGuard] = useState<GuardInfo>({
    userId: "",
    name: "Main Gate Guard",
    role: "GATE_OPERATOR",
    guardCode: "GRD-MAIN",
    gateName: "Main Gate",
  });
  const [summary, setSummary] = useState({
    totalPass: 0,
    studentToday: 0,
    staffToday: 0,
    exitsCompleted: 0,
    pendingCount: 0,
  });
  const [recentExits, setRecentExits] = useState<any[]>([]);

  // Scanner & Verification state
  const [scannerOpen, setScannerOpen] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verification, setVerification] = useState<VerificationResult | null>(null);
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);
  const [allowingExit, setAllowingExit] = useState(false);
  const [exitRecordedTx, setExitRecordedTx] = useState<any | null>(null);
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    const updateNet = () => setIsOnline(navigator.onLine);
    updateNet();
    window.addEventListener("online", updateNet);
    window.addEventListener("offline", updateNet);
    return () => {
      window.removeEventListener("online", updateNet);
      window.removeEventListener("offline", updateNet);
    };
  }, []);

  const loadGuardHome = useCallback(async () => {
    try {
      const res = await fetch("/api/school/gatepass/guard/me", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (json?.school) setSchool(json.school);
      if (json?.guard) setGuard(json.guard);
      if (json?.summary) setSummary(json.summary);
      if (Array.isArray(json?.recentExits)) setRecentExits(json.recentExits);
    } catch {
      // handled gracefully
    }
  }, []);

  useEffect(() => {
    void loadGuardHome();
  }, [loadGuardHome]);

  const handleVerifyCode = async (rawCode: string) => {
    const code = rawCode.trim();
    if (!code) return;
    if (!navigator.onLine) {
      toast({
        title: "Offline Blocked",
        description: "Internet connection is required for live server QR verification.",
        variant: "danger",
      });
      return;
    }

    setScannerOpen(false);
    setVerifying(true);
    setExitRecordedTx(null);
    try {
      const res = await fetch("/api/school/gatepass/guard/verify-qr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok && !json?.verificationStatus) {
        throw new Error(json?.message || "Verification request failed.");
      }
      setVerification(json);
    } catch (err: any) {
      toast({ title: "Verification Error", description: err.message, variant: "danger" });
    } finally {
      setVerifying(false);
    }
  };

  const handleConfirmExit = async () => {
    if (!verification?.pass?.passId || allowingExit) return;
    setAllowingExit(true);
    try {
      const res = await fetch("/api/school/gatepass/guard/allow-exit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          passId: verification.pass.passId,
          gateName: guard.gateName,
          deviceId: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 60) : undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Could not record exit.");
      }
      setExitRecordedTx(json.transaction);
      setConfirmExitOpen(false);
      toast({
        title: "EXIT RECORDED SUCCESSFULLY",
        description: `Exit Tx: ${json.transaction.exitTxNo}`,
        variant: "success",
      });
      await loadGuardHome();
    } catch (err: any) {
      toast({ title: "Exit Blocked", description: err.message, variant: "danger" });
      setConfirmExitOpen(false);
    } finally {
      setAllowingExit(false);
    }
  };

  const logoSrc = resolveMediaSrc(school.logoUrl);

  return (
    <div className="space-y-4 text-xs pb-20 md:pb-6">
      {!isOnline && (
        <div className="rounded-xl bg-[#DC2626] text-white px-4 py-2.5 flex items-center gap-2 font-bold">
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>No Internet Connection — Server QR verification &amp; exit recording are paused.</span>
        </div>
      )}

      {/* ================= DESKTOP PORTAL (Exact Reference Images 2 & 3) ================= */}
      <div className="hidden md:block space-y-4">
        {/* Top Navy-Teal Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-[#06345C] via-[#075985] to-[#087E91] text-white p-4 shadow-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {logoSrc ? (
              <img
                src={logoSrc}
                alt={school.name}
                className="h-13 w-13 rounded-xl bg-white p-1 object-contain shrink-0"
              />
            ) : (
              <div className="h-13 w-13 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <ShieldCheck className="h-7 w-7 text-[#13A34A]" />
              </div>
            )}
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight leading-tight">
                Guard QR Scan
              </h1>
              <p className="text-xs text-sky-100 mt-0.5">
                Scan the Gate Pass QR Code to Verify Student / Staff Exit
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#052B4D]/80 border border-white/20 text-white font-bold">
              <span className="h-2.5 w-2.5 rounded-full bg-[#13A34A] animate-pulse" />
              <span>{guard.gateName}</span>
            </span>
          </div>
        </div>

        {/* 3-Step Workflow Bar */}
        <div className="rounded-2xl bg-white border border-[#D5E2F5] px-5 py-3 shadow-xs grid grid-cols-3 gap-4">
          {[
            { n: 1, title: "Scan QR Code", desc: "Tap the button & scan gate pass QR", icon: QrCode },
            { n: 2, title: "Verify Gate Pass", desc: "System will validate the pass", icon: ShieldCheck },
            { n: 3, title: "Allow Exit", desc: "Student/Staff can exit the school", icon: LogOut },
          ].map((step) => {
            const Icon = step.icon;
            return (
              <div key={step.n} className="flex items-center gap-3">
                <span className="h-7 w-7 rounded-full bg-[#0878D1] text-white font-extrabold flex items-center justify-center shrink-0">
                  {step.n}
                </span>
                <div className="h-9 w-9 rounded-xl bg-[#EAF2FF] text-[#06345C] flex items-center justify-center shrink-0">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <div className="font-extrabold text-[#101B36]">{step.title}</div>
                  <div className="text-[11px] text-[#52627A]">{step.desc}</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* 3-Column Guard Portal */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* LEFT: Scan QR Code (Inline Phone-Frame Viewfinder — No Fullscreen Overlay) */}
          <div className="lg:col-span-4 rounded-2xl bg-white border border-[#D5E2F5] shadow-sm overflow-hidden flex flex-col">
            <div className="bg-[#06345C] text-white px-4 py-2.5 font-extrabold text-sm flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <Camera className="h-4 w-4 text-sky-200" />
                <span>Scan QR Code</span>
              </span>
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-sky-100">
                {scannerOpen ? "Phone View ON" : "Inline Scanner"}
              </span>
            </div>
            <div className="p-4 flex-1 flex flex-col items-center justify-between text-center space-y-3">
              {scannerOpen ? (
                <CameraQrScanner
                  compactPhoneFrame
                  autoStart
                  cooldownMs={3500}
                  onClose={() => setScannerOpen(false)}
                  onScan={(code) => void handleVerifyCode(code)}
                />
              ) : (
                <div className="mx-auto w-full max-w-[248px] rounded-[26px] border-[3px] border-[#06345C] bg-gradient-to-b from-[#F4F8FF] to-[#EAF2FF] p-2.5 shadow-md">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <span className="text-[9.5px] font-extrabold text-[#06345C]">
                      {guard.gateName}
                    </span>
                    <span className="h-1.5 w-10 rounded-full bg-[#06345C]/25" />
                    <span className="text-[9.5px] font-bold text-[#13A34A]">READY</span>
                  </div>
                  <div className="flex h-[206px] items-center justify-center rounded-[16px] bg-white/85 border border-[#D5E2F5]">
                    <button
                      type="button"
                      onClick={() => setScannerOpen(true)}
                      className="cursor-pointer h-40 w-40 rounded-full bg-gradient-to-br from-[#0878D1] to-[#06345C] text-white shadow-xl ring-[8px] ring-[#EAF2FF] flex flex-col items-center justify-center transition-transform hover:scale-105 active:scale-95"
                    >
                      <QrCode className="h-12 w-12 mb-1 text-sky-100" />
                      <span className="text-base font-extrabold tracking-wide">Tap to Scan</span>
                      <span className="text-[9.5px] text-sky-100 px-4 mt-0.5 leading-tight">
                        Open Live Camera Inside Frame
                      </span>
                    </button>
                  </div>
                </div>
              )}

              <div className="w-full space-y-2">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value)}
                    placeholder="Or enter Pass ID (GP-2026-...)"
                    className="flex-1 h-9 px-3 rounded-lg border border-[#D5E2F5] bg-white outline-none"
                  />
                  <button
                    type="button"
                    title="Verify Pass ID"
                    aria-label="Verify Pass ID"
                    disabled={verifying || !manualCode.trim()}
                    onClick={() => void handleVerifyCode(manualCode)}
                    className="uiverse-pill-btn uiverse-pill-sm bg-[#06345C] text-white"
                  >
                    <span className="uiverse-pill-icon"><ShieldCheck className="h-3.5 w-3.5" /></span>
                    <span className="uiverse-pill-label">Verify</span>
                  </button>
                </div>

                <div className="rounded-xl bg-[#EAF2FF] border border-[#D5E2F5] p-2.5 text-left flex items-start gap-2 text-[11px] text-[#101B36]">
                  <Info className="h-4 w-4 text-[#0878D1] shrink-0 mt-0.5" />
                  <span>
                    <strong>Note:</strong> Please scan the QR code printed on the Gate Pass from student or staff.
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* CENTER: Verification Result */}
          <div className="lg:col-span-4 rounded-2xl bg-white border border-[#D5E2F5] shadow-sm overflow-hidden flex flex-col">
            <div
              className={`px-4 py-2.5 font-extrabold text-sm flex items-center gap-2 text-white ${
                verification?.allowExit || exitRecordedTx
                  ? "bg-[#13A34A]"
                  : verification && !verification.allowExit
                    ? verification.verificationStatus === "PENDING"
                      ? "bg-[#F59E0B]"
                      : "bg-[#DC2626]"
                    : "bg-[#06345C]"
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {exitRecordedTx
                  ? "Exit Recorded!"
                  : verification
                    ? verification.headline
                    : "Verification Status"}
              </span>
            </div>

            <div className="p-4 flex-1 flex flex-col justify-center">
              {verifying ? (
                <div className="text-center py-10 text-[#52627A] font-bold">
                  Validating Gate Pass with server...
                </div>
              ) : exitRecordedTx ? (
                <div className="rounded-xl bg-[#E8F9EE] border border-[#13A34A]/40 p-5 text-center space-y-2.5">
                  <div className="h-14 w-14 rounded-full bg-[#13A34A] text-white flex items-center justify-center mx-auto">
                    <CheckCircle2 className="h-8 w-8" />
                  </div>
                  <div className="text-base font-extrabold text-[#13A34A]">
                    EXIT RECORDED SUCCESSFULLY
                  </div>
                  <div className="text-xs font-bold text-[#101B36]">
                    Tx: {exitRecordedTx.exitTxNo} · Guard: {exitRecordedTx.guardName}
                  </div>
                  <div className="text-[11px] text-[#52627A]">
                    Server Time: {new Date(exitRecordedTx.actualExitAt).toLocaleString()}
                  </div>
                  <button
                    type="button"
                    title="Scan Next Pass"
                    aria-label="Scan Next Pass"
                    onClick={() => {
                      setExitRecordedTx(null);
                      setVerification(null);
                      setManualCode("");
                    }}
                    className="uiverse-pill-btn uiverse-pill-sm mt-2 bg-[#13A34A] text-white"
                  >
                    <span className="uiverse-pill-icon"><QrCode className="h-3.5 w-3.5" /></span>
                    <span className="uiverse-pill-label">Scan Next Pass</span>
                  </button>
                </div>
              ) : !verification ? (
                <div className="text-center py-10 space-y-2 text-[#52627A]">
                  <ShieldCheck className="h-12 w-12 mx-auto text-[#0878D1]/40" />
                  <div className="font-extrabold text-[#101B36]">Ready to Verify</div>
                  <p className="text-[11px]">
                    Click <strong>Tap to Scan</strong> to verify a Gate Pass QR code.
                  </p>
                </div>
              ) : verification.allowExit && verification.pass ? (
                <div className="space-y-3">
                  <div className="rounded-xl bg-[#13A34A] text-white p-2.5 text-center">
                    <div className="font-extrabold text-sm">Gate Pass Valid</div>
                    <div className="text-[11px] text-emerald-50">{verification.message}</div>
                  </div>

                  <div className="rounded-xl border border-[#D5E2F5] bg-[#F8FBFF] p-3 flex items-start gap-3">
                    <div className="h-18 w-16 rounded-xl bg-white border border-[#D5E2F5] overflow-hidden shrink-0 flex items-center justify-center font-bold text-[#06345C]">
                      {resolveMediaSrc(verification.pass.photoUrl) ? (
                        <img
                          src={resolveMediaSrc(verification.pass.photoUrl)!}
                          alt={verification.pass.personName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        verification.pass.personName.slice(0, 1)
                      )}
                    </div>
                    <div className="space-y-0.5 text-[11px] text-[#101B36]">
                      <div className="font-extrabold text-sm text-[#06345C]">
                        {verification.pass.personName}
                      </div>
                      <div>
                        <strong>ID:</strong> {verification.pass.personCode || "—"}
                      </div>
                      <div>
                        <strong>Class / Dept:</strong> {verification.pass.classOrDepartment || "—"}
                      </div>
                      <div>
                        <strong>Purpose:</strong> {verification.pass.purpose}
                      </div>
                      <div>
                        <strong>Exit Time:</strong> {verification.pass.requestDate}{" "}
                        {verification.pass.requestTime}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#E8F9EE] border border-[#13A34A]/30 px-3 py-2 flex items-center justify-between text-[10.5px] text-[#101B36]">
                    <span>
                      <strong>Verified by:</strong> {verification.pass.verifiedByGuardName}
                    </span>
                    <span>
                      <strong>Gate:</strong> {verification.pass.guardGate}
                    </span>
                  </div>

                  <button
                    type="button"
                    title="Allow Exit"
                    aria-label="Allow Exit"
                    onClick={() => setConfirmExitOpen(true)}
                    className="uiverse-pill-btn bg-[#13A34A] hover:bg-emerald-700 text-white shadow-md mx-auto"
                  >
                    <span className="uiverse-pill-icon"><LogOut className="h-4 w-4" /></span>
                    <span className="uiverse-pill-label">Allow Exit</span>
                  </button>

                  <Link
                    href="/gatepass"
                    title="Print / View Gate Pass"
                    aria-label="Print / View Gate Pass"
                    className="uiverse-pill-btn uiverse-pill-sm border border-[#D5E2F5] bg-white text-[#06345C] mx-auto"
                  >
                    <span className="uiverse-pill-icon"><Printer className="h-3.5 w-3.5" /></span>
                    <span className="uiverse-pill-label">Print / View Pass</span>
                  </Link>
                </div>
              ) : (
                <div
                  className={`rounded-xl border-2 p-5 text-center space-y-2 ${
                    verification.verificationStatus === "PENDING"
                      ? "bg-amber-50 border-[#F59E0B] text-amber-900"
                      : "bg-rose-50 border-[#DC2626] text-rose-900"
                  }`}
                >
                  {verification.verificationStatus === "PENDING" ? (
                    <AlertTriangle className="h-10 w-10 mx-auto text-[#F59E0B]" />
                  ) : (
                    <XCircle className="h-10 w-10 mx-auto text-[#DC2626]" />
                  )}
                  <div className="text-sm font-extrabold">{verification.headline}</div>
                  <div className="text-[11px] font-medium">{verification.message}</div>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Exit History */}
          <div className="lg:col-span-4 rounded-2xl bg-white border border-[#D5E2F5] shadow-sm overflow-hidden flex flex-col">
            <div className="bg-[#06345C] text-white px-4 py-2.5 font-extrabold text-sm flex items-center justify-between">
              <span className="flex items-center gap-2">
                <History className="h-4 w-4 text-sky-200" />
                <span>Exit History</span>
              </span>
              <Link
                href="/gatepass/exit-history"
                className="px-2.5 py-0.5 rounded-lg bg-[#0878D1] text-white text-[11px] font-bold"
              >
                View All →
              </Link>
            </div>
            <div className="divide-y divide-slate-100 max-h-[360px] overflow-y-auto flex-1">
              {recentExits.length === 0 ? (
                <div className="p-8 text-center text-slate-400">No exits recorded yet today.</div>
              ) : (
                recentExits.map((ex) => {
                  const photo = resolveMediaSrc(ex.gatePass?.photoUrl);
                  return (
                    <div key={ex.id} className="p-3 flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="h-9 w-9 rounded-lg bg-[#EAF2FF] border border-[#D5E2F5] overflow-hidden shrink-0 flex items-center justify-center font-bold text-[#06345C]">
                          {photo ? (
                            <img src={photo} alt={ex.personName} className="h-full w-full object-cover" />
                          ) : (
                            ex.personName.slice(0, 1)
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-[#101B36] truncate">{ex.personName}</div>
                          <div className="text-[10.5px] text-[#52627A] truncate">
                            {ex.classOrDepartment || ex.personCategory} · {ex.purpose}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[10px] font-semibold text-[#52627A]">
                          {ex.guardName}
                        </div>
                        <div className="text-[10px] text-[#52627A]">
                          {new Date(ex.actualExitAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                        <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-[#E8F9EE] text-[#13A34A] font-bold text-[10px]">
                          ✓ Allowed
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Bottom Security Status Bar */}
        <div className="rounded-xl bg-white border border-[#D5E2F5] px-4 py-2.5 flex items-center justify-between text-[11px] font-bold text-[#101B36] shadow-xs">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#13A34A]" />
            <span>Gate Pass QR Scan Module | Secure • Verified • Logged</span>
          </span>
          <span className="flex items-center gap-1.5 text-[#13A34A]">
            <span className="h-2 w-2 rounded-full bg-[#13A34A]" />
            <span>All Systems Operational</span>
          </span>
        </div>
      </div>

      {/* ================= MOBILE GUARD HOME (Exact Reference Image 4 - Screen 1) ================= */}
      <div className="md:hidden space-y-3">
        <div className="-mx-4 -mt-4 rounded-b-3xl bg-gradient-to-b from-[#06345C] to-[#052B4D] text-white p-4 space-y-3 shadow-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              {logoSrc && (
                <img
                  src={logoSrc}
                  alt={school.name}
                  className="h-10 w-10 rounded-full bg-white p-0.5 object-contain"
                />
              )}
              <div>
                <div className="font-extrabold text-sm leading-tight">{school.name}</div>
                <div className="text-[10px] text-sky-200">{school.tagline}</div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-bold">{guard.name}</div>
              <div className="text-[10px] text-sky-200">({guard.gateName} Guard)</div>
            </div>
          </div>

          <div className="flex justify-center">
            <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#052B4D] border border-white/25 font-extrabold text-xs">
              <MapPin className="h-3.5 w-3.5 text-[#13A34A]" />
              <span>{guard.gateName}</span>
            </span>
          </div>
        </div>

        {/* Inline Phone-Frame Scanner on Mobile (no fullscreen jump) */}
        {scannerOpen ? (
          <div className="rounded-2xl bg-white border border-[#D5E2F5] p-3.5 space-y-3 shadow-sm">
            <CameraQrScanner
              compactPhoneFrame
              autoStart
              cooldownMs={3500}
              onClose={() => setScannerOpen(false)}
              onScan={(code) => void handleVerifyCode(code)}
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Or enter Pass ID (GP-2026-...)"
                className="flex-1 h-9 px-3 rounded-lg border border-[#D5E2F5] bg-white outline-none"
              />
              <button
                type="button"
                title="Verify Pass ID"
                aria-label="Verify Pass ID"
                disabled={verifying || !manualCode.trim()}
                onClick={() => void handleVerifyCode(manualCode)}
                className="uiverse-pill-btn uiverse-pill-sm bg-[#06345C] text-white"
              >
                <span className="uiverse-pill-icon"><ShieldCheck className="h-3.5 w-3.5" /></span>
                <span className="uiverse-pill-label">Verify</span>
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="cursor-pointer w-full rounded-2xl bg-white border border-[#D5E2F5] p-4 flex items-center justify-between shadow-sm"
          >
            <div className="flex items-center gap-3 text-left">
              <div className="h-12 w-12 rounded-2xl bg-[#0878D1] text-white flex items-center justify-center shrink-0">
                <QrCode className="h-6 w-6" />
              </div>
              <div>
                <div className="text-sm font-extrabold text-[#101B36]">Guard QR Scan</div>
                <div className="text-[11px] text-[#52627A]">
                  Open Phone Viewfinder &amp; Scan Gate Pass QR
                </div>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 text-[#06345C]" />
          </button>
        )}

        <Link
          href="/gatepass"
          className="w-full rounded-2xl bg-white border border-[#D5E2F5] p-4 flex items-center justify-between shadow-sm"
        >
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-2xl bg-[#13A34A] text-white flex items-center justify-center shrink-0">
              <FileText className="h-6 w-6" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-[#101B36]">View Gate Pass</div>
              <div className="text-[11px] text-[#52627A]">
                Check Recent Gate Pass Records
              </div>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 text-[#06345C]" />
        </Link>

        {/* Mobile Verification Result if scanned */}
        {(verification || exitRecordedTx) && (
          <div className="rounded-2xl bg-white border border-[#D5E2F5] p-4 space-y-3 shadow-sm">
            {exitRecordedTx ? (
              <div className="text-center space-y-1.5 text-[#13A34A]">
                <CheckCircle2 className="h-9 w-9 mx-auto" />
                <div className="font-extrabold text-sm">EXIT RECORDED SUCCESSFULLY</div>
                <div className="text-[11px] text-[#52627A]">
                  {exitRecordedTx.exitTxNo} · {new Date(exitRecordedTx.actualExitAt).toLocaleTimeString()}
                </div>
              </div>
            ) : verification?.allowExit && verification.pass ? (
              <div className="space-y-2.5">
                <div className="rounded-xl bg-[#13A34A] text-white p-2 text-center font-extrabold">
                  Gate Pass Valid — {verification.pass.personName}
                </div>
                <button
                  type="button"
                  title="Allow Exit"
                  aria-label="Allow Exit"
                  onClick={() => setConfirmExitOpen(true)}
                  className="uiverse-pill-btn bg-[#13A34A] text-white mx-auto"
                >
                  <span className="uiverse-pill-icon"><LogOut className="h-4 w-4" /></span>
                  <span className="uiverse-pill-label">Allow Exit</span>
                </button>
              </div>
            ) : (
              <div className="rounded-xl bg-rose-50 border border-[#DC2626] p-3 text-center text-[#DC2626] font-extrabold">
                {verification?.headline}: {verification?.message}
              </div>
            )}
          </div>
        )}

        {/* Today's Summary */}
        <div className="rounded-2xl bg-white border border-[#D5E2F5] p-3.5 shadow-xs">
          <div className="font-extrabold text-[#06345C] mb-2">Today&apos;s Summary</div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-[#EAF2FF] p-2.5">
              <div className="text-lg font-extrabold text-[#06345C]">{summary.totalPass}</div>
              <div className="text-[10.5px] font-semibold text-[#52627A]">Total Pass</div>
            </div>
            <div className="rounded-xl bg-[#E8F9EE] p-2.5">
              <div className="text-lg font-extrabold text-[#13A34A]">{summary.studentToday}</div>
              <div className="text-[10.5px] font-semibold text-[#52627A]">Students</div>
            </div>
            <div className="rounded-xl bg-[#EAF2FF] p-2.5">
              <div className="text-lg font-extrabold text-[#087E91]">{summary.staffToday}</div>
              <div className="text-[10.5px] font-semibold text-[#52627A]">Staff</div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-[#06345C] text-white p-3 text-center italic text-[11px] font-semibold">
          Better Education · Brighter Future
        </div>
      </div>

      {/* Inline scanner renders inside card; Confirm Physical Exit Dialog below */}

      {/* Confirm Physical Exit Dialog */}
      {confirmExitOpen && verification?.pass && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl text-center">
            <ShieldCheck className="h-10 w-10 text-[#13A34A] mx-auto" />
            <div className="font-extrabold text-sm text-[#06345C]">Confirm Physical Exit</div>
            <p className="text-xs text-[#52627A]">
              Confirm that <strong>{verification.pass.personName}</strong> (
              {verification.pass.passNo}) is physically exiting through{" "}
              <strong>{guard.gateName}</strong>?
            </p>
            <div className="flex justify-center gap-2">
              <button
                type="button"
                title="Cancel"
                aria-label="Cancel"
                onClick={() => setConfirmExitOpen(false)}
                className="uiverse-pill-btn uiverse-pill-sm border border-[#D5E2F5] text-[#101B36]"
              >
                <span className="uiverse-pill-icon"><X className="h-3.5 w-3.5" /></span>
                <span className="uiverse-pill-label">Cancel</span>
              </button>
              <button
                type="button"
                title="Confirm Exit"
                aria-label="Confirm Exit"
                disabled={allowingExit}
                onClick={() => void handleConfirmExit()}
                className="uiverse-pill-btn uiverse-pill-sm bg-[#13A34A] text-white"
              >
                <span className="uiverse-pill-icon"><CheckCircle2 className="h-3.5 w-3.5" /></span>
                <span className="uiverse-pill-label">
                  {allowingExit ? "Recording..." : "Confirm Exit"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#D5E2F5] grid grid-cols-4 py-1.5 px-2 shadow-lg">
        <Link
          href="/gatepass/guard-scan"
          className="flex flex-col items-center gap-0.5 text-[10px] font-bold text-[#06345C]"
        >
          <Home className="h-4 w-4" />
          <span>Home</span>
        </Link>
        <button
          type="button"
          onClick={() => setScannerOpen(true)}
          className="cursor-pointer flex flex-col items-center gap-0.5 text-[10px] font-extrabold text-[#0878D1]"
        >
          <QrCode className="h-4 w-4" />
          <span>Scan</span>
        </button>
        <Link
          href="/gatepass/exit-history"
          className="flex flex-col items-center gap-0.5 text-[10px] font-bold text-[#52627A]"
        >
          <History className="h-4 w-4" />
          <span>History</span>
        </Link>
        <Link
          href="/gatepass"
          className="flex flex-col items-center gap-0.5 text-[10px] font-bold text-[#52627A]"
        >
          <Settings className="h-4 w-4" />
          <span>Passes</span>
        </Link>
      </nav>
    </div>
  );
};
