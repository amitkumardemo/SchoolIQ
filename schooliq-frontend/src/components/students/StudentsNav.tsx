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
  { label: "Directory", href: "/students", icon: Users, exact: true },
  { label: "Add Student", href: "/students/new", icon: UserPlus },
  { label: "Bulk Upload", href: "/students/bulk-upload", icon: FileUp },
  { label: "Bulk Photos", href: "/students/bulk-photos", icon: Camera },
  { label: "ID Cards", href: "/students/id-cards", icon: IdCard },
  { label: "Attendance", href: "/students/attendance", icon: QrCode },
  { label: "Att. Report", href: "/students/attendance/report", icon: FileSpreadsheet },
  { label: "Leaves", href: "/students/leaves", icon: CalendarDays },
  { label: "Fee Dues", href: "/students/fees", icon: Receipt },
  { label: "Messages", href: "/students/messages", icon: Mail },
  { label: "Promote", href: "/students/promote", icon: ArrowUpRight },
  { label: "Bulk Login", href: "/students/bulk-login", icon: KeyRound },
];

export const StudentsNav: React.FC = () => (
  <ModuleIconNav
    items={navItems}
    ariaLabel="Student management modules"
    basePath="/students"
  />
);
