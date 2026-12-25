"use client";

import React from "react";
import {
  Users,
  UserPlus,
  FileUp,
  Camera,
  IdCard,
  QrCode,
  FileSpreadsheet,
  CalendarDays,
  Receipt,
  Mail,
  ArrowUpRight,
  KeyRound,
} from "lucide-react";
import {
  ModuleIconNav,
  ModuleIconNavItem,
} from "@/components/ui/ModuleIconNav";

const navItems: ModuleIconNavItem[] = [
  { label: "Directory", href: "/students", icon: Users, color: "#2563EB", exact: true },
  { label: "Add Student", href: "/students/new", icon: UserPlus, color: "#059669" },
  { label: "Bulk Upload", href: "/students/bulk-upload", icon: FileUp, color: "#7C3AED" },
  { label: "Bulk Photos", href: "/students/bulk-photos", icon: Camera, color: "#EA580C" },
  { label: "ID Cards", href: "/students/id-cards", icon: IdCard, color: "#0891B2" },
  { label: "Attendance", href: "/students/attendance", icon: QrCode, color: "#16A34A" },
  { label: "Att. Report", href: "/students/attendance/report", icon: FileSpreadsheet, color: "#4F46E5" },
  { label: "Leaves", href: "/students/leaves", icon: CalendarDays, color: "#D97706" },
  { label: "Fee Dues", href: "/students/fees", icon: Receipt, color: "#E11D48" },
  { label: "Messages", href: "/students/messages", icon: Mail, color: "#DB2777" },
  { label: "Promote", href: "/students/promote", icon: ArrowUpRight, color: "#0D9488" },
  { label: "Bulk Login", href: "/students/bulk-login", icon: KeyRound, color: "#9333EA" },
];

export const StudentsNav: React.FC = () => (
  <ModuleIconNav
    items={navItems}
    ariaLabel="Student management modules"
    basePath="/students"
  />
);
