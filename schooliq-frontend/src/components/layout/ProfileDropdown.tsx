"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  User,
  Building,
  Settings,
  LogOut,
  ChevronDown,
  ShieldCheck,
  HelpCircle,
  Sun,
  Moon,
  Monitor,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getActiveAuthSession, logoutAuthSession } from "@/services/masterAdminStore";
import { getRolePolicy } from "@/lib/rbac";
import { resolveMediaSrc } from "@/lib/studentMappers";
import { useTheme } from "@/components/theme/ThemeProvider";
import { SpeederAuthLoader } from "@/components/ui/SpeederAuthLoader";

export interface ProfileDropdownProps {
  name?: string;
  role?: string;
  id?: string;
  email?: string;
  className?: string;
}

export const ProfileDropdown: React.FC<ProfileDropdownProps> = ({
  name = "Dr. Rajeshwar Sharma",
  role = "Principal",
  id = "PR-0428",
  email = "principal@dpa.edu",
  className,
}) => {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [imgError, setImgError] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isMasterAdmin, setIsMasterAdmin] = useState(false);
  const [canManageUsers, setCanManageUsers] = useState(false);
  const [tenantCode, setTenantCode] = useState<string>("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [adminDisplayName, setAdminDisplayName] = useState<string | null>(null);
  const displayName = adminDisplayName || name;

  useEffect(() => {
    let active = true;
    fetch("/api/examinations/school-profile")
      .then((r) => r.json())
      .then((j) => {
        if (!active || !j?.success || !j?.adminProfile) return;
        if (j.adminProfile.name) setAdminDisplayName(j.adminProfile.name);
        const resolved = resolveMediaSrc(j.adminProfile.image);
        if (resolved) {
          setAvatarUrl(resolved);
          setImgError(false);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const sync = () => {
      const session = getActiveAuthSession();
      setIsMasterAdmin(session?.userType === "MASTER_ADMIN");
      setCanManageUsers(getRolePolicy(session?.user?.role).canManageUsers);
      setTenantCode(session?.tenant?.schoolCode || "");
    };
    const t = setTimeout(sync, 0);
    window.addEventListener("schooliq_session_updated", sync);
    return () => {
      clearTimeout(t);
      window.removeEventListener("schooliq_session_updated", sync);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const initials = displayName
    .split(" ")
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const logoutUrl = isMasterAdmin
    ? "/master-admin/login"
    : tenantCode
    ? `/portal/${encodeURIComponent(tenantCode)}`
    : "/";

  const handleSignOut = async () => {
    setIsOpen(false);
    setSigningOut(true);
    await logoutAuthSession();
    router.replace(logoutUrl);
  };

  return (
    <div ref={containerRef} className={cn("relative shrink-0", className)}>
      {signingOut && <SpeederAuthLoader message="Signing out..." />}
      <button
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label="User Profile"
        className="flex items-center gap-1.5 sm:gap-2 p-0.5 sm:pl-1 sm:pr-2 sm:py-1 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer select-none"
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#081B4B] dark:bg-blue-600 text-white font-bold text-xs shadow-xs">
          {avatarUrl && !imgError ? (
            <img
              src={avatarUrl}
              alt={displayName}
              onError={() => setImgError(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            initials || "PS"
          )}
        </div>
        <ChevronDown
          className={cn(
            "hidden sm:block h-3.5 w-3.5 text-slate-400 transition-transform duration-150",
            isOpen && "rotate-180"
          )}
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-1.5rem)] rounded-2xl bg-white dark:bg-slate-900 p-2.5 shadow-2xl border border-slate-100 dark:border-slate-800 z-50 animate-in fade-in zoom-in-95 duration-150 text-xs">
          {/* Header user identity */}
          <div className="px-3 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/70 rounded-xl mb-1.5">
            <div className="flex items-center justify-between gap-1">
              <p className="font-bold text-slate-900 dark:text-slate-100 truncate">{displayName}</p>
              {id && (
                <span className="text-[9px] font-mono text-slate-400">ID: {id}</span>
              )}
            </div>
            <div className="flex items-center gap-1.5 mt-1">
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/70 text-[9.5px] font-bold text-[#00BFA6]">
                <ShieldCheck className="h-3 w-3" /> {role}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate mt-1">{email}</p>
          </div>

          {/* Theme Appearance Selector */}
          <div className="px-2 py-1.5 mb-1 border-b border-slate-100 dark:border-slate-800">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 px-1">
              Appearance
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              {(
                [
                  { id: "light", label: "Light", icon: Sun },
                  { id: "dark", label: "Dark", icon: Moon },
                  { id: "system", label: "Auto", icon: Monitor },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                const active = theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTheme(opt.id)}
                    className={cn(
                      "flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer",
                      active
                        ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-sky-300 shadow-2xs"
                        : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                    )}
                  >
                    <Icon className="h-3 w-3" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Navigation Links */}
          <div className="py-1 space-y-0.5">
            {canManageUsers && (
              <>
                <Link
                  href="/settings/school-profile"
                  onClick={() => setIsOpen(false)}
                  className="flex w-full items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors"
                >
                  <User className="h-4 w-4 text-slate-400" />
                  <span>Profile Settings</span>
                </Link>

                <Link
                  href="/academics/configuration"
                  onClick={() => setIsOpen(false)}
                  className="flex w-full items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors"
                >
                  <Building className="h-4 w-4 text-slate-400" />
                  <span>Academic Settings</span>
                </Link>

                <Link
                  href="/settings/roles-and-permissions"
                  onClick={() => setIsOpen(false)}
                  className="flex w-full items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors"
                >
                  <Settings className="h-4 w-4 text-slate-400" />
                  <span>Staff Users &amp; Roles</span>
                </Link>

                <Link
                  href="/attendance/settings"
                  onClick={() => setIsOpen(false)}
                  className="flex w-full items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors"
                >
                  <HelpCircle className="h-4 w-4 text-slate-400" />
                  <span>Attendance Settings</span>
                </Link>
              </>
            )}

            {/* MULTI-TENANT CHECK: Only show Master Admin Console to actual Master Admins */}
            {isMasterAdmin && (
              <Link
                href="/master-admin"
                onClick={() => setIsOpen(false)}
                className="flex w-full items-center gap-2.5 px-3 py-2 rounded-xl bg-blue-50/80 dark:bg-blue-950/70 hover:bg-blue-100/80 dark:hover:bg-blue-900/70 text-blue-800 dark:text-blue-200 font-bold text-xs transition-colors"
              >
                <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>Master Admin Console</span>
              </Link>
            )}
          </div>

          {/* Sign Out */}
          <div className="pt-1 mt-1 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleSignOut}
              className="flex w-full items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/60 text-rose-600 dark:text-rose-400 font-semibold transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
