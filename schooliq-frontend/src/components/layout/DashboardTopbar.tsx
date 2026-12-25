"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Search, Command, ShieldCheck, School, Sun, Moon, Smartphone, Volume2, VolumeX } from "lucide-react";
import { isSoundEnabled, setSoundEnabled, playActionTone } from "@/lib/voiceFeedback";
import { GlobalSearch } from "./GlobalSearch";
import { NotificationDropdown } from "./NotificationDropdown";
import { ProfileDropdown } from "./ProfileDropdown";
import { DigitalClockWatch } from "./DigitalClockWatch";
import { DownloadAppModal } from "./DownloadAppModal";
import { useTheme } from "@/components/theme/ThemeProvider";
import { getActiveAuthSession } from "@/services/masterAdminStore";
import { AuthSession } from "@/types/masterAdmin";
import { getRoleLabel } from "@/lib/rbac";

interface DashboardTopbarProps {
  onToggleSidebar: () => void;
  isSidebarOpen?: boolean;
}

export const DashboardTopbar: React.FC<DashboardTopbarProps> = ({
  onToggleSidebar,
  isSidebarOpen = true,
}) => {
  const pathname = usePathname();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [showDownloadAppModal, setShowDownloadAppModal] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [activeSession, setActiveSession] = useState<AuthSession | null>(null);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setSoundOn(isSoundEnabled()));
    const onToggle = () => setSoundOn(isSoundEnabled());
    window.addEventListener("schooliq_sound_toggled", onToggle);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("schooliq_sound_toggled", onToggle);
    };
  }, []);

  const isMasterAdminRoute = pathname.startsWith("/master-admin");

  useEffect(() => {
    const loadSession = () => {
      setActiveSession(getActiveAuthSession());
    };
    const raf = requestAnimationFrame(loadSession);

    window.addEventListener("schooliq_session_updated", loadSession);
    window.addEventListener("schooliq_tenants_updated", loadSession);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("schooliq_session_updated", loadSession);
      window.removeEventListener("schooliq_tenants_updated", loadSession);
    };
  }, []);

  const isMasterAdminUser = activeSession?.userType === "MASTER_ADMIN";

  // Global keyboard shortcut listener for Cmd+K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setShowSearchModal((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <>
      <header
        suppressHydrationWarning
        className={`fixed top-0 right-0 left-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800/80 bg-white/95 dark:bg-[#0D1526]/95 px-2.5 sm:px-6 backdrop-blur-md transition-all duration-300 ease-in-out ${
          isSidebarOpen ? "lg:left-64" : "lg:left-[68px]"
        }`}
      >
        {/* Left: Sidebar Toggle & Title */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Hamburger Menu Toggle (mobile drawer only; desktop uses sidebar expand button) */}
          <button
            suppressHydrationWarning
            onClick={onToggleSidebar}
            aria-label="Toggle Sidebar"
            className="flex lg:hidden h-8.5 w-8.5 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>

          {/* Master Admin Title */}
          {isMasterAdminRoute && (
            <div className="hidden md:flex flex-col shrink-0 pr-2">
              <h1 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight leading-tight flex items-center gap-1.5">
                <span>ANVAYROBO – Master Admin Console</span>
              </h1>
              <p className="text-[10.5px] font-semibold text-slate-400 leading-tight">
                Platform Control Center
              </p>
            </div>
          )}
        </div>

        {/* Center: Search Bar & Real-time Digital Meter */}
        <div className="flex items-center justify-center gap-2 sm:gap-4 flex-1 min-w-0 px-0.5 sm:px-4">
          {/* Search Pill Input Bar */}
          <div className="relative w-full max-w-md min-w-0">
            <div
              onClick={() => setShowSearchModal(true)}
              className="flex items-center justify-between w-full min-w-0 rounded-xl bg-[#F0F4FA] dark:bg-slate-800/85 px-2.5 sm:px-3.5 py-2 text-xs text-slate-500 dark:text-slate-300 hover:bg-[#E8EEF8] dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-white transition-all cursor-pointer select-none border border-transparent dark:border-slate-700/70"
            >
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
                <Search className="h-4 w-4 text-[#2563EB] dark:text-sky-400 shrink-0" />
                <span className="truncate text-slate-500 dark:text-slate-400 font-medium">
                  {isMasterAdminRoute ? "Search schools, modules, tickets..." : "Search students, enquiries..."}
                </span>
              </div>
              <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded-md bg-white/80 dark:bg-slate-900 px-1.5 py-0.5 text-[10.5px] font-mono text-slate-400 dark:text-slate-300 border border-slate-200/50 dark:border-slate-700 shadow-2xs shrink-0">
                <Command className="h-2.5 w-2.5" /> K
              </kbd>
            </div>
          </div>

          {/* Real-time 7-Segment Digital Clock Watch */}
          <div className="hidden md:block shrink-0">
            <DigitalClockWatch />
          </div>
        </div>

        {/* Right: Theme Toggle, Notifications, Profile */}
        <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
          {/* Quick Context Switcher Button */}
          {isMasterAdminRoute ? (
            <Link
              href="/"
              title="Open School Tenant Workspace"
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-teal-800 dark:text-teal-300 text-xs font-bold transition-all border border-teal-200/70 dark:border-teal-800 shadow-2xs"
            >
              <School className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              <span>School ERP View</span>
            </Link>
          ) : isMasterAdminUser ? (
            <Link
              href="/master-admin"
              title="Open ANVAYROBO Master Admin Console"
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 text-xs font-bold transition-all border border-blue-200 dark:border-blue-800 shadow-2xs"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Master Admin</span>
            </Link>
          ) : null}

          {/* Download School App Button */}
          {!isMasterAdminRoute ? (
            <button
              type="button"
              onClick={() => setShowDownloadAppModal(true)}
              aria-label="Download School App"
              title="Download App"
              className="uiverse-pill-btn uiverse-pill-sm shrink-0 bg-transparent shadow-none! text-blue-600 dark:text-sky-400 hover:bg-blue-600 dark:hover:bg-blue-600 hover:text-white dark:hover:text-white hover:shadow-xs! cursor-pointer"
            >
              <span className="uiverse-pill-icon">
                <Smartphone className="h-4.5 w-4.5 shrink-0" />
              </span>
              <span className="uiverse-pill-label text-xs font-bold">
                Download App
              </span>
            </button>
          ) : null}

          {/* Voice & Sound Feedback Toggle */}
          <button
            type="button"
            onClick={() => {
              const next = !soundOn;
              setSoundEnabled(next);
              setSoundOn(next);
              if (next) playActionTone("success");
            }}
            aria-label={soundOn ? "Mute Voice & Sound Alerts" : "Enable Voice & Sound Alerts"}
            title={soundOn ? "Voice & Sound: On" : "Voice & Sound: Muted"}
            className="flex h-8.5 w-8.5 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {soundOn ? (
              <Volume2 className="h-4.5 w-4.5 text-indigo-600 dark:text-indigo-400" />
            ) : (
              <VolumeX className="h-4.5 w-4.5 text-slate-400" />
            )}
          </button>

          {/* Quick Theme Switcher (Light / Dark) */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={resolvedTheme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
            title={resolvedTheme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
            className="flex h-8.5 w-8.5 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl text-slate-600 dark:text-amber-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {resolvedTheme === "dark" ? (
              <Sun className="h-4.5 w-4.5" />
            ) : (
              <Moon className="h-4.5 w-4.5" />
            )}
          </button>

          {/* Notification Bell Dropdown */}
          <div className="relative">
            <NotificationDropdown />
          </div>

          {/* Profile Dropdown */}
          <ProfileDropdown
            name={
              activeSession?.user?.name ||
              (isMasterAdminRoute ? "Platform Super Admin" : "School Member")
            }
            role={
              isMasterAdminRoute
                ? "Platform Super Admin"
                : getRoleLabel(activeSession?.user?.role)
            }
            id={
              isMasterAdminRoute
                ? "SUPER-ADMIN"
                : activeSession?.user?.id || activeSession?.tenant?.schoolCode || "USER"
            }
            email={activeSession?.user?.email || ""}
          />
        </div>
      </header>

      {/* Global Command Palette / Search Modal */}
      <GlobalSearch
        isOpen={showSearchModal}
        onClose={() => setShowSearchModal(false)}
      />

      {/* Download Branded School App Modal */}
      {showDownloadAppModal ? (
        <DownloadAppModal
          isOpen={showDownloadAppModal}
          onClose={() => setShowDownloadAppModal(false)}
        />
      ) : null}
    </>
  );
};
