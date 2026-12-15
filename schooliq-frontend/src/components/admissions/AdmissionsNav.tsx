"use client";

import React from "react";
import {
  BarChart3,
  HelpCircle,
  FileSpreadsheet,
  Clock,
  Kanban,
  FileCheck2,
  UserCheck,
  TrendingUp,
} from "lucide-react";
import {
  ModuleIconNav,
  ModuleIconNavItem,
} from "@/components/ui/ModuleIconNav";

const navItems: ModuleIconNavItem[] = [
  { label: "Overview", href: "/admissions/overview", icon: BarChart3 },
  { label: "Enquiries", href: "/admissions/enquiries", icon: HelpCircle },
  { label: "Follow-ups", href: "/admissions/follow-ups", icon: Clock },
  { label: "Applications", href: "/admissions/applications", icon: FileSpreadsheet },
  { label: "Pipeline (Kanban)", href: "/admissions/pipeline", icon: Kanban },
  {
    label: "Document Verification",
    href: "/admissions/document-verification",
    icon: FileCheck2,
  },
  {
    label: "Enrollment & Seat Allotment",
    href: "/admissions/admissions",
    icon: UserCheck,
  },
  { label: "Conversion Analytics", href: "/admissions/reports", icon: TrendingUp },
];

export const AdmissionsNav: React.FC = () => (
  <ModuleIconNav
    items={navItems}
    ariaLabel="Admissions CRM modules"
    basePath="/admissions"
    isItemActive={(item, pathname) =>
      pathname === item.href ||
      (item.href === "/admissions/overview" && pathname === "/admissions") ||
      (item.href !== "/admissions" && pathname.startsWith(item.href))
    }
  />
);
