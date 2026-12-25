"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { AnimatedDownloadButton } from "@/components/ui/AnimatedDownloadButton";
import { resolveMediaSrc } from "@/lib/studentMappers";
import { getActiveAuthSession } from "@/services/masterAdminStore";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window {
    __schooliqDeferredInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

export interface DownloadAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  schoolName?: string | null;
  schoolCode?: string | null;
  logoUrl?: string | null;
  apkUrl?: string | null;
  customDomain?: string | null;
}

export const DownloadAppModal: React.FC<DownloadAppModalProps> = ({
  isOpen,
  onClose,
  schoolName: propSchoolName,
  schoolCode: propSchoolCode,
  logoUrl: propLogoUrl,
  apkUrl: propApkUrl,
  customDomain: propCustomDomain,
}) => {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(() =>
      typeof window !== "undefined"
        ? window.__schooliqDeferredInstallPrompt || null
        : null
    );
  const [installing, setInstalling] = useState(false);
  const [installedNow, setInstalledNow] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const session = typeof window !== "undefined" ? getActiveAuthSession() : null;
  const sysMobile =
    (session?.tenant?.systemSettings?.mobileApp as
      | { appName?: string; apkUrl?: string; customDomain?: string }
      | undefined) || undefined;

  const schoolName = (
    propSchoolName ||
    sysMobile?.appName ||
    session?.tenant?.name ||
    "SchoolIQ"
  ).trim();
  const schoolCode = (propSchoolCode || session?.tenant?.schoolCode || "").trim();
  const resolvedLogo =
    resolveMediaSrc(propLogoUrl || session?.tenant?.branding?.logoUrl) ||
    "/schooliq-icon.png";
  const apkUrl = (propApkUrl || sysMobile?.apkUrl || "").trim();

  const rawDomain = (
    propCustomDomain ||
    sysMobile?.customDomain ||
    session?.tenant?.subdomain ||
    ""
  ).trim();
  const cleanHostname = rawDomain
    .replace(/^https?:\/\//i, "")
    .replace(/\/.*$/, "")
    .replace(/:\d+$/, "");

  const currentOrigin =
    typeof window !== "undefined" ? window.location.origin : "";
  const appPortalUrl = cleanHostname
    ? `https://${cleanHostname}`
    : schoolCode && currentOrigin
    ? `${currentOrigin}/portal/${encodeURIComponent(schoolCode)}`
    : currentOrigin;

  const isStandaloneOrApp =
    typeof window !== "undefined" &&
    (window.matchMedia?.("(display-mode: standalone)")?.matches ||
      Boolean((window as unknown as { Capacitor?: unknown }).Capacitor));

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handler = (e: Event) => {
      e.preventDefault();
      const bip = e as BeforeInstallPromptEvent;
      window.__schooliqDeferredInstallPrompt = bip;
      setDeferredPrompt(bip);
    };
    const installedHandler = () => {
      window.__schooliqDeferredInstallPrompt = null;
      setDeferredPrompt(null);
      setInstalledNow(true);
    };
    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("appinstalled", installedHandler);
    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      window.removeEventListener("appinstalled", installedHandler);
    };
  }, []);

  const handleInstallPwa = async () => {
    const promptEvent =
      deferredPrompt ||
      (typeof window !== "undefined"
        ? window.__schooliqDeferredInstallPrompt
        : null);
    if (!promptEvent) return;
    setInstalling(true);
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === "accepted") {
        setInstalledNow(true);
        window.__schooliqDeferredInstallPrompt = null;
        setDeferredPrompt(null);
      }
    } finally {
      setInstalling(false);
    }
  };

  const handleCopyPortalUrl = async () => {
    if (!appPortalUrl) return;
    try {
      await navigator.clipboard.writeText(appPortalUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      title={`Download ${schoolName} App`}
      description="Install directly on your phone with your school's logo and name — all features run live."
    >
      <div className="space-y-4">
        {/* School App Identity Preview */}
        <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 dark:border-[#253456] bg-gradient-to-br from-slate-50 to-blue-50/70 dark:from-[#0B1222] dark:to-[#13203C] p-4">
          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-slate-200 dark:border-[#253456] bg-white p-1.5 shadow-xs flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={resolvedLogo}
              alt={schoolName}
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h3 className="truncate text-sm font-extrabold text-slate-900 dark:text-slate-100">
                {schoolName}
              </h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                <Sparkles className="h-2.5 w-2.5" /> Live App
              </span>
            </div>
            <p className="mt-0.5 truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {appPortalUrl}
            </p>
          </div>
        </div>

        {isStandaloneOrApp || installedNow ? (
          <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 p-3.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>
              {schoolName} App is installed! All OMR, Attendance, and CRM updates sync live automatically.
            </span>
          </div>
        ) : (
          <div className="rounded-xl border border-blue-200/80 dark:border-blue-500/30 bg-blue-50/50 dark:bg-blue-500/10 p-4 space-y-3">
            {deferredPrompt ? (
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {installing ? "Installing App..." : `Install ${schoolName} App`}
                </span>
                <AnimatedDownloadButton
                  label="Install"
                  doneLabel="Open"
                  disabled={installing}
                  onClick={() => void handleInstallPwa()}
                />
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                  <Smartphone className="h-4 w-4 text-blue-600 dark:text-sky-400" />
                  1-Tap Install on Phone
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300 space-y-1 leading-relaxed">
                  <p>
                    • <strong>Android (Chrome):</strong> Tap <strong>⋮</strong> (top-right menu) →{" "}
                    <strong>Install app</strong> / <strong>Add to Home screen</strong>.
                  </p>
                  <p>
                    • <strong>iPhone (Safari):</strong> Tap <strong>Share</strong> →{" "}
                    <strong>Add to Home Screen</strong>.
                  </p>
                </div>
              </div>
            )}

            {apkUrl ? (
              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Android APK
                </span>
                <AnimatedDownloadButton
                  label="Download"
                  doneLabel="Open"
                  onClick={() => window.open(apkUrl, "_blank", "noopener,noreferrer")}
                />
              </div>
            ) : null}
          </div>
        )}

        {/* Teacher WhatsApp Share Link */}
        {appPortalUrl ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-[#253456] bg-slate-50/70 dark:bg-[#0B1222] px-3 py-2.5">
            <span className="truncate text-[11px] font-mono text-slate-600 dark:text-slate-300">
              {appPortalUrl}
            </span>
            <button
              type="button"
              title="Copy Share Link"
              aria-label="Copy Share Link"
              onClick={() => void handleCopyPortalUrl()}
              className="uiverse-pill-btn uiverse-pill-sm shrink-0 border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#111B30] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#182542]"
            >
              <span className="uiverse-pill-icon">
                {copiedUrl ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              </span>
              <span className="uiverse-pill-label">{copiedUrl ? "Copied!" : "Share Link"}</span>
            </button>
          </div>
        ) : null}
      </div>
    </Modal>
  );
};
