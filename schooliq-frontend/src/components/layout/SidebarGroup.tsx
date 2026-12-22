"use client";

import React, { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  UserPlus,
  Users,
  GraduationCap,
  CalendarCheck2,
  Briefcase,
  Award,
  Wallet,
  Bus,
  Bell,
  Sparkles,
  Layers,
  BarChart3,
  Settings,
  FolderKanban,
  type LucideIcon,
} from "lucide-react";
import { NavigationGroup } from "@/types/dashboard";
import { SidebarItem } from "./SidebarItem";
import { cn } from "@/lib/utils";

interface SidebarGroupProps {
  group: NavigationGroup;
  isCollapsed?: boolean;
  onNavigate?: () => void;
}

const GROUP_ICON_MAP: Record<string, { icon: LucideIcon; colorClass: string }> = {
  admissions: { icon: UserPlus, colorClass: "text-amber-400 bg-amber-500/15" },
  student: { icon: Users, colorClass: "text-rose-400 bg-rose-500/15" },
  students: { icon: Users, colorClass: "text-rose-400 bg-rose-500/15" },
  academics: { icon: GraduationCap, colorClass: "text-sky-400 bg-sky-500/15" },
  attendance: { icon: CalendarCheck2, colorClass: "text-emerald-400 bg-emerald-500/15" },
  staff: { icon: Briefcase, colorClass: "text-indigo-400 bg-indigo-500/15" },
  "staff-hr": { icon: Briefcase, colorClass: "text-indigo-400 bg-indigo-500/15" },
  examinations: { icon: Award, colorClass: "text-cyan-400 bg-cyan-500/15" },
  examination: { icon: Award, colorClass: "text-cyan-400 bg-cyan-500/15" },
  finance: { icon: Wallet, colorClass: "text-violet-400 bg-violet-500/15" },
  fees: { icon: Wallet, colorClass: "text-violet-400 bg-violet-500/15" },
  transport: { icon: Bus, colorClass: "text-amber-400 bg-amber-500/15" },
  communication: { icon: Bell, colorClass: "text-pink-400 bg-pink-500/15" },
  ai: { icon: Sparkles, colorClass: "text-teal-400 bg-teal-500/15" },
  "ai-intelligence": { icon: Sparkles, colorClass: "text-teal-400 bg-teal-500/15" },
  operations: { icon: Layers, colorClass: "text-orange-400 bg-orange-500/15" },
  reports: { icon: BarChart3, colorClass: "text-emerald-400 bg-emerald-500/15" },
  settings: { icon: Settings, colorClass: "text-blue-400 bg-blue-500/15" },
};

function getGroupStyle(group: NavigationGroup) {
  const key = group.id.toLowerCase();
  if (GROUP_ICON_MAP[key]) return GROUP_ICON_MAP[key];
  const title = group.title.toLowerCase();
  if (title.includes("admission")) return GROUP_ICON_MAP.admissions;
  if (title.includes("student")) return GROUP_ICON_MAP.student;
  if (title.includes("academic")) return GROUP_ICON_MAP.academics;
  if (title.includes("attendance")) return GROUP_ICON_MAP.attendance;
  if (title.includes("staff") || title.includes("hr")) return GROUP_ICON_MAP.staff;
  if (title.includes("exam")) return GROUP_ICON_MAP.examinations;
  if (title.includes("fee") || title.includes("finance")) return GROUP_ICON_MAP.fees;
  if (title.includes("transport")) return GROUP_ICON_MAP.transport;
  if (title.includes("communicat")) return GROUP_ICON_MAP.communication;
  if (title.includes("ai")) return GROUP_ICON_MAP.ai;
  if (title.includes("operation")) return GROUP_ICON_MAP.operations;
  if (title.includes("report")) return GROUP_ICON_MAP.reports;
  if (title.includes("setting")) return GROUP_ICON_MAP.settings;
  return { icon: FolderKanban, colorClass: "text-slate-300 bg-slate-500/15" };
}

export const SidebarGroup: React.FC<SidebarGroupProps> = ({
  group,
  isCollapsed = false,
  onNavigate,
}) => {
  const [isOpen, setIsOpen] = useState(group.defaultOpen ?? true);

  const toggleOpen = () => {
    if (!isCollapsed) {
      setIsOpen((prev) => !prev);
    }
  };

  const { icon: GroupIcon, colorClass } = getGroupStyle(group);

  return (
    <div className="py-1">
      {/* Group Header (Category Label with Colorful Module Icon) */}
      {!isCollapsed ? (
        <button
          onClick={toggleOpen}
          className={cn(
            "flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-[11px] font-bold tracking-wider uppercase transition-all cursor-pointer select-none",
            isOpen
              ? "bg-white/[0.06] text-white"
              : "text-slate-300/90 hover:bg-white/[0.04] hover:text-white"
          )}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <span
              className={cn(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg",
                colorClass
              )}
            >
              <GroupIcon className="h-3.5 w-3.5" />
            </span>
            <span className="truncate">{group.title}</span>
          </span>
          <span className="ml-1 text-slate-400 shrink-0">
            {isOpen ? (
              <ChevronDown className="h-3.5 w-3.5 transition-transform" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 transition-transform" />
            )}
          </span>
        </button>
      ) : (
        <div className="my-2 h-[1px] bg-white/10 mx-2" />
      )}

      {/* Group Items */}
      {(!isCollapsed ? isOpen : true) && (
        <div className={cn("space-y-0.5", !isCollapsed && "mt-1 pl-1")}>
          {group.items.map((item) => (
            <SidebarItem
              key={item.id}
              item={item}
              isCollapsed={isCollapsed}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      )}
    </div>
  );
};
