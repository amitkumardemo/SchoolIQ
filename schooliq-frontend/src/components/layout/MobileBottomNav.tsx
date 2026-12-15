"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Camera,
  Upload,
  Users,
  Award,
  Menu,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getActiveAuthSession } from "@/services/masterAdminStore";
import { normalizeRole } from "@/lib/rbac";

interface MobileBottomNavProps {
  onOpenMenu: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ onOpenMenu }) => {
  const pathname = usePathname();
  const [isTeacher, setIsTeacher] = useState(false);
  const [menuActive, setMenuActive] = useState(false);

  useEffect(() => {
    const sync = () => {
      const role = normalizeRole(getActiveAuthSession()?.user?.role);
      setIsTeacher(role === "TEACHER");
    };
    sync();
    window.addEventListener("schooliq_session_updated", sync);
    return () => window.removeEventListener("schooliq_session_updated", sync);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setMenuActive(false), 0);
    return () => clearTimeout(t);
  }, [pathname]);

  const items = isTeacher
    ? [
        { key: "home", label: "Home", href: "/", icon: Home },
        { key: "upload", label: "Upload", href: "/examination/omr-upload", icon: Upload },
        { key: "scanner", label: "Scanner", href: "/examination/omr-scanner", icon: Camera },
      ]
    : [
        { key: "home", label: "Home", href: "/", icon: Home },
        { key: "students", label: "Students", href: "/academics/students", icon: Users },
        { key: "scanner", label: "OMR Scan", href: "/examination/omr-scanner", icon: Camera },
        { key: "results", label: "Results", href: "/examination/results", icon: Award },
        { key: "menu", label: "Menu", href: null as string | null, icon: Menu },
      ];

  const totalTabs = items.length;
  const routeIndex = items.findIndex((item) => {
    if (!item.href) return false;
    return item.href === "/"
      ? pathname === "/"
      : pathname === item.href || pathname.startsWith(item.href + "/");
  });

  const activeIndex = menuActive
    ? totalTabs - 1
    : routeIndex >= 0
      ? routeIndex
      : 0;

  // Center X percentage of the active tab (e.g. 10%, 30%, 50%, 70%, 90% for 5 tabs)
  const centerPercent = ((activeIndex + 0.5) / totalTabs) * 100;

  return (
    <div className="fixed bottom-3 inset-x-3 z-40 md:hidden pb-[env(safe-area-inset-bottom)] pointer-events-none">
      <nav
        aria-label="Mobile App Navigation"
        className="pointer-events-auto relative mx-auto max-w-md h-[68px] select-none"
      >
        {/* Sliding Curved-Notch Background */}
        <div className="absolute inset-0 flex items-end drop-shadow-[0_8px_24px_rgba(15,23,42,0.12)] dark:drop-shadow-[0_8px_24px_rgba(0,0,0,0.5)] pointer-events-none">
          {/* Left solid bar */}
          <div
            className="h-[64px] bg-white dark:bg-slate-900 rounded-l-[24px] transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
            style={{ width: `calc(${centerPercent}% - 44px)` }}
          />
          {/* Fixed-width SVG curved cutout notch with flowing water-wave highlight */}
          <svg
            width="88"
            height="64"
            viewBox="0 0 88 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="shrink-0"
          >
            <defs>
              <linearGradient id="navWaterWave" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#4F46E5" stopOpacity="0.15" />
                <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#4F46E5" stopOpacity="0.15" />
                <animate attributeName="x1" values="-100%;100%" dur="2.4s" repeatCount="indefinite" />
                <animate attributeName="x2" values="0%;200%" dur="2.4s" repeatCount="indefinite" />
              </linearGradient>
            </defs>
            <path
              d="M0 0 C14 0 18 28 44 28 C70 28 74 0 88 0 L88 64 L0 64 Z"
              className="fill-white dark:fill-slate-900"
            />
            <path
              d="M0 1 C14 1 18 29 44 29 C70 29 74 1 88 1"
              stroke="url(#navWaterWave)"
              strokeWidth="2.5"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
          {/* Right solid bar */}
          <div className="h-[64px] flex-1 bg-white dark:bg-slate-900 rounded-r-[24px]" />
        </div>

        {/* Navigation Items */}
        <div className="relative z-10 flex items-end justify-around h-full px-1 pb-2.5">
          {items.map((item, idx) => {
            const Icon = item.icon;
            const isActive = idx === activeIndex;

            const innerContent = (
              <>
                <div
                  className={cn(
                    "relative flex items-center justify-center transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)]",
                    isActive
                      ? "-translate-y-4 h-12 w-12 rounded-full bg-[#EEF2FF] border-[3px] border-[#4F46E5] text-[#4F46E5] shadow-[0_6px_20px_rgba(79,70,229,0.38)] scale-110"
                      : "h-6 w-6 text-slate-400"
                  )}
                >
                  {isActive && (
                    <span className="pointer-events-none absolute -inset-1 rounded-full bg-[#4F46E5]/15 animate-pulse" />
                  )}
                  <Icon
                    className={cn(
                      "transition-all duration-200",
                      isActive ? "h-5 w-5 stroke-[2.2]" : "h-5 w-5 stroke-[1.8]"
                    )}
                  />
                </div>
                <span
                  className={cn(
                    "text-[10.5px] leading-none transition-colors duration-200",
                    isActive
                      ? "-mt-2 font-bold text-slate-900 dark:text-white"
                      : "mt-1 font-medium text-slate-400"
                  )}
                >
                  {item.label}
                </span>
              </>
            );

            if (!item.href) {
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setMenuActive(true);
                    onOpenMenu();
                  }}
                  className="flex flex-col items-center justify-end flex-1 h-full cursor-pointer active:scale-95 transition-transform"
                >
                  {innerContent}
                </button>
              );
            }

            return (
              <Link
                key={item.key}
                href={item.href}
                onClick={() => setMenuActive(false)}
                className="flex flex-col items-center justify-end flex-1 h-full active:scale-95 transition-transform"
              >
                {innerContent}
              </Link>
            );
          })}
        </div>

        {/* Bottom Home Indicator Pill */}
        <div className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 z-10 h-1 w-24 rounded-full bg-slate-300/80 dark:bg-slate-700" />
      </nav>
    </div>
  );
};
