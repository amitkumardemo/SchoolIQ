"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Briefcase,
  Cake,
  CalendarClock,
  History,
  KeyRound,
  Layers,
  MessageSquare,
  Palette,
  Settings,
  Users,
} from "lucide-react";
import {
  ModuleIconNav,
  ModuleIconNavItem,
} from "@/components/ui/ModuleIconNav";
import { getActiveAuthSession } from "@/services/masterAdminStore";
import { isBirthdaySubmoduleAllowed } from "@/lib/rbac";

const navItems: ModuleIconNavItem[] = [
  { label: "Dashboard", href: "/birthday/dashboard", icon: Cake, exact: true },
  { label: "Students", href: "/birthday/students", icon: Users },
  { label: "Staff", href: "/birthday/staff", icon: Briefcase },
  { label: "Card Studio", href: "/birthday/card-studio", icon: Palette },
  { label: "Assignments", href: "/birthday/template-assignment", icon: Layers },
  { label: "Messages", href: "/birthday/messages", icon: MessageSquare },
  { label: "Scheduler", href: "/birthday/scheduler", icon: CalendarClock },
  { label: "History", href: "/birthday/history", icon: History },
  { label: "Credentials", href: "/birthday/credentials", icon: KeyRound },
  { label: "Settings", href: "/birthday/settings", icon: Settings },
];

export const BirthdayNav: React.FC = () => {
  const [sysSettings, setSysSettings] = useState<Record<string, unknown> | null>(
    null
  );

  useEffect(() => {
    const refresh = () => {
      const s = getActiveAuthSession();
      setSysSettings(
        (s?.tenant?.systemSettings as Record<string, unknown> | null) || null
      );
    };
    refresh();
    window.addEventListener("schooliq_session_updated", refresh);
    return () => window.removeEventListener("schooliq_session_updated", refresh);
  }, []);

  const visibleItems = useMemo(
    () =>
      navItems.filter((item) =>
        isBirthdaySubmoduleAllowed(item.href, sysSettings)
      ),
    [sysSettings]
  );

  return (
    <ModuleIconNav
      items={visibleItems}
      ariaLabel="Birthday management modules"
      basePath="/birthday"
    />
  );
};
