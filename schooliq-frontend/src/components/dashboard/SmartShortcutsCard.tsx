"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  BookOpen,
  Briefcase,
  Bus,
  Cake,
  ClipboardCheck,
  FileCheck2,
  IndianRupee,
  type LucideIcon,
  MessageSquare,
  Settings,
  Ticket,
  UserPlus,
  Users,
  Wand2,
  Zap,
} from "lucide-react";
import { SIDEBAR_NAVIGATION } from "@/data/navigation";
import {
  isBirthdaySubmoduleAllowed,
  isGroupAllowedForTenant,
} from "@/lib/rbac";
import { getActiveAuthSession } from "@/services/masterAdminStore";

export interface DashboardGatePassSummary {
  todayTotal: number;
  activeApproved: number;
  pendingAction: number;
  exitedToday: number;
  expiredToday: number;
  recentPasses: Array<{
    id: string;
    passNo: string;
    category: string;
    personName: string;
    classOrDepartment: string;
    purpose: string;
    gateName: string;
    requestTime: string;
    status: string;
  }>;
}

export interface DashboardAttendancePulse {
  students: {
    total: number;
    marked: number;
    present: number;
    absent: number;
    leave: number;
    percent: number | null;
  };
  staff: {
    total: number;
    marked: number;
    present: number;
    absent: number;
    leave: number;
    percent: number | null;
  };
  sections: {
    total: number;
    marked: number;
    unmarkedCount: number;
    unmarkedList: Array<{
      id: string;
      className: string;
      sectionName: string;
      studentCount: number;
    }>;
  };
}

export interface DashboardPendingApprovals {
  totalPending: number;
  studentLeaves: number;
  attendanceCorrections: number;
  gatePasses: number;
  followUpsDue: number;
}

export interface DashboardExamPulse {
  activeExamsCount: number;
  latestExamId: string | null;
  latestExamTitle: string | null;
  totalSheets: number;
  scannedPages: number;
  flaggedPages: number;
}

interface SmartShortcutsCardProps {
  gatePassSummary?: DashboardGatePassSummary;
  attendancePulse?: DashboardAttendancePulse;
  examPulse?: DashboardExamPulse;
  enabledModules: string[];
  canViewFinance?: boolean;
}

interface CoreModuleActionConfig {
  id: string;
  groupId: string;
  label: string;
  href: string;
  icon: LucideIcon;
  rgbColor: string;
  rgbGlow: string;
}

const CORE_MODULE_ACTIONS: CoreModuleActionConfig[] = [
  {
    id: "birthday",
    groupId: "birthday",
    label: "Birthday",
    href: "/birthday/dashboard",
    icon: Cake,
    rgbColor: "rgb(244, 63, 94)",
    rgbGlow: "rgba(244, 63, 94, 0.42)",
  },
  {
    id: "attendance",
    groupId: "attendance",
    label: "Attendance",
    href: "/attendance",
    icon: ClipboardCheck,
    rgbColor: "rgb(16, 185, 129)",
    rgbGlow: "rgba(16, 185, 129, 0.42)",
  },
  {
    id: "students",
    groupId: "students",
    label: "Students",
    href: "/students",
    icon: Users,
    rgbColor: "rgb(37, 99, 235)",
    rgbGlow: "rgba(37, 99, 235, 0.42)",
  },
  {
    id: "finance",
    groupId: "finance",
    label: "Fees & Finance",
    href: "/finance/fees-receipt",
    icon: IndianRupee,
    rgbColor: "rgb(245, 158, 11)",
    rgbGlow: "rgba(245, 158, 11, 0.42)",
  },
  {
    id: "admissions",
    groupId: "admissions",
    label: "Admissions",
    href: "/admissions/overview",
    icon: UserPlus,
    rgbColor: "rgb(99, 102, 241)",
    rgbGlow: "rgba(99, 102, 241, 0.42)",
  },
  {
    id: "gatepass",
    groupId: "gatepass",
    label: "Gate Pass",
    href: "/gatepass",
    icon: Ticket,
    rgbColor: "rgb(20, 184, 166)",
    rgbGlow: "rgba(20, 184, 166, 0.42)",
  },
  {
    id: "staff-hr",
    groupId: "staff-hr",
    label: "Staff & HR",
    href: "/staff",
    icon: Briefcase,
    rgbColor: "rgb(147, 51, 234)",
    rgbGlow: "rgba(147, 51, 234, 0.42)",
  },
  {
    id: "examination",
    groupId: "examination",
    label: "Examinations",
    href: "/examination/examinations",
    icon: FileCheck2,
    rgbColor: "rgb(217, 70, 239)",
    rgbGlow: "rgba(217, 70, 239, 0.42)",
  },
  {
    id: "academics",
    groupId: "academics",
    label: "Academics",
    href: "/academics/classes",
    icon: BookOpen,
    rgbColor: "rgb(14, 165, 233)",
    rgbGlow: "rgba(14, 165, 233, 0.42)",
  },
  {
    id: "transport",
    groupId: "transport",
    label: "Transport",
    href: "/transport/route-master",
    icon: Bus,
    rgbColor: "rgb(234, 88, 12)",
    rgbGlow: "rgba(234, 88, 12, 0.42)",
  },
  {
    id: "communication",
    groupId: "communication",
    label: "Communication",
    href: "/communication/parent-communication",
    icon: MessageSquare,
    rgbColor: "rgb(239, 68, 68)",
    rgbGlow: "rgba(239, 68, 68, 0.42)",
  },
  {
    id: "ai-intelligence",
    groupId: "ai-intelligence",
    label: "AI Teach",
    href: "/ai/iq-teach",
    icon: Wand2,
    rgbColor: "rgb(124, 58, 237)",
    rgbGlow: "rgba(124, 58, 237, 0.42)",
  },
  {
    id: "reports",
    groupId: "reports",
    label: "Reports",
    href: "/reports/overview",
    icon: BarChart3,
    rgbColor: "rgb(101, 163, 13)",
    rgbGlow: "rgba(101, 163, 13, 0.42)",
  },
  {
    id: "settings",
    groupId: "settings",
    label: "Settings",
    href: "/settings/school-profile",
    icon: Settings,
    rgbColor: "rgb(71, 85, 105)",
    rgbGlow: "rgba(71, 85, 105, 0.42)",
  },
];

export const SmartShortcutsCard: React.FC<SmartShortcutsCardProps> = ({
  enabledModules,
  canViewFinance = true,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const firstHalfRef = useRef<HTMLDivElement | null>(null);
  const floatPosRef = useRef(0);
  const isPausedRef = useRef(false);
  const [isPaused, setIsPaused] = useState(false);

  const [sessionCtx, setSessionCtx] = useState<{
    role: string | null;
    userType: string | null;
    customAllowedModules: string[] | null;
    systemSettings: Record<string, unknown> | null;
    tenantModules: string[];
  }>({
    role: null,
    userType: null,
    customAllowedModules: null,
    systemSettings: null,
    tenantModules: enabledModules,
  });

  useEffect(() => {
    const sync = () => {
      const s = getActiveAuthSession();
      setSessionCtx({
        role: s?.user?.role || null,
        userType: s?.userType || null,
        customAllowedModules: s?.user?.assignedScope?.allowedModules || null,
        systemSettings:
          (s?.tenant?.systemSettings as Record<string, unknown> | null) || null,
        tenantModules:
          enabledModules.length > 0
            ? enabledModules
            : s?.tenant?.enabledModules || [],
      });
    };
    const raf = requestAnimationFrame(sync);
    window.addEventListener("schooliq_session_updated", sync);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("schooliq_session_updated", sync);
    };
  }, [enabledModules]);

  const actions = useMemo<CoreModuleActionConfig[]>(() => {
    const effectiveMods =
      enabledModules.length > 0 ? enabledModules : sessionCtx.tenantModules;
    const birthdayGroup = SIDEBAR_NAVIGATION.find((g) => g.id === "birthday");
    const list: CoreModuleActionConfig[] = [];

    for (const mod of CORE_MODULE_ACTIONS) {
      if (!canViewFinance && mod.groupId === "finance") {
        continue;
      }
      if (
        !isGroupAllowedForTenant(
          sessionCtx.role,
          effectiveMods,
          mod.groupId,
          sessionCtx.customAllowedModules
        )
      ) {
        continue;
      }

      if (mod.groupId === "birthday") {
        if (
          !isBirthdaySubmoduleAllowed(mod.href, sessionCtx.systemSettings)
        ) {
          const fallbackItem = birthdayGroup?.items.find((item) =>
            isBirthdaySubmoduleAllowed(item.href, sessionCtx.systemSettings)
          );
          if (!fallbackItem) continue;
          list.push({ ...mod, href: fallbackItem.href });
          continue;
        }
      }

      list.push(mod);
    }

    return list;
  }, [enabledModules, canViewFinance, sessionCtx]);

  const shouldLoop = actions.length >= 10;

  // Smooth slow bottom-to-top auto-scroll using sub-pixel float accumulator
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    let rafId = 0;
    const step = () => {
      if (!isPausedRef.current && scrollContainerRef.current) {
        const scroller = scrollContainerRef.current;
        const maxScroll = scroller.scrollHeight - scroller.clientHeight;
        if (maxScroll > 4) {
          floatPosRef.current += 0.35;
          const halfHeight = firstHalfRef.current?.offsetHeight || 0;
          if (shouldLoop && halfHeight > 0 && floatPosRef.current >= halfHeight) {
            floatPosRef.current -= halfHeight;
          } else if (!shouldLoop && floatPosRef.current >= maxScroll) {
            floatPosRef.current = 0;
          }
          scroller.scrollTop = floatPosRef.current;
        }
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [actions.length, shouldLoop]);

  const handlePause = () => {
    isPausedRef.current = true;
    setIsPaused(true);
  };

  const handleResume = () => {
    if (scrollContainerRef.current) {
      floatPosRef.current = scrollContainerRef.current.scrollTop;
    }
    isPausedRef.current = false;
    setIsPaused(false);
  };

  const handleManualScroll = () => {
    if (isPausedRef.current && scrollContainerRef.current) {
      floatPosRef.current = scrollContainerRef.current.scrollTop;
    }
  };

  const renderGrid = (keyPrefix: string, isClone = false) => (
    <div
      ref={isClone ? undefined : firstHalfRef}
      aria-hidden={isClone ? true : undefined}
      className="grid grid-cols-3 gap-x-3 gap-y-5 px-3 py-3"
    >
      {actions.map((item, idx) => {
        const Icon = item.icon;
        const col = idx % 3;
        const anchorClass =
          col === 0
            ? "left-0"
            : col === 2
              ? "right-0"
              : "left-1/2 -translate-x-1/2";

        return (
          <div
            key={`${keyPrefix}-${item.id}`}
            className="relative h-[42px] w-[42px] mx-auto flex items-center justify-center hover:z-40 focus-within:z-40"
          >
            <Link
              href={item.href}
              title={item.label}
              tabIndex={isClone ? -1 : 0}
              style={{
                backgroundColor: item.rgbColor,
                boxShadow: `0 6px 14px -4px ${item.rgbGlow}`,
              }}
              className={`uiverse-pill-btn !absolute top-0 ${anchorClass} z-10 hover:z-50 focus-visible:z-50 text-white text-xs`}
            >
              <span className="uiverse-pill-icon">
                <Icon className="h-[18px] w-[18px]" strokeWidth={2.2} />
              </span>
              <span className="uiverse-pill-label text-[11px]">
                {item.label}
              </span>
            </Link>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="relative flex flex-col justify-between rounded-2xl bg-white dark:bg-[#111B30] p-5 border border-slate-100 dark:border-[#253456] shadow-[0_4px_16px_rgba(15,23,42,0.03)] h-full">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100/90 dark:border-[#243456]">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <Zap className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              Actions
            </h3>
            <p className="text-[11px] font-medium text-slate-400">
              Hover icon to view &bull; scroll anytime
            </p>
          </div>
        </div>

        <span
          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
            isPaused
              ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30"
              : "bg-slate-50 text-slate-600 border-slate-200 dark:bg-[#13203C] dark:text-slate-300 dark:border-[#243456]"
          }`}
        >
          {actions.length} modules
        </span>
      </div>

      {/* Scrollable Bottom-to-Top Auto-Scrolling Icon Dock */}
      <div
        ref={scrollContainerRef}
        onMouseEnter={handlePause}
        onMouseLeave={handleResume}
        onTouchStart={handlePause}
        onTouchEnd={handleResume}
        onFocus={handlePause}
        onBlur={handleResume}
        onScroll={handleManualScroll}
        className="light-scrollbar relative mt-2 h-[245px] overflow-y-auto overflow-x-hidden pr-0.5 select-none"
      >
        {actions.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-slate-400">
            No active module actions assigned.
          </div>
        ) : (
          <>
            {renderGrid("primary", false)}
            {shouldLoop && renderGrid("loop", true)}
          </>
        )}
      </div>
    </div>
  );
};
