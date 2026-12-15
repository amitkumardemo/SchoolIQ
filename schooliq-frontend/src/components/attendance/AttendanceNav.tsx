"use client";

import React from "react";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  ClipboardList,
  Calendar,
  FileText,
  CheckSquare,
  AlertTriangle,
  BarChart3,
  ScanLine,
  BookOpen,
} from "lucide-react";
import {
  ModuleIconNav,
  ModuleIconNavItem,
} from "@/components/ui/ModuleIconNav";

const navItems: ModuleIconNavItem[] = [
  { label: "Overview", href: "/attendance", icon: LayoutDashboard, exact: true },
  { label: "Student Attendance", href: "/attendance/students", icon: Users },
  { label: "Period Attendance", href: "/attendance/periods", icon: BookOpen },
  { label: "Gate Kiosk", href: "/attendance/kiosk", icon: ScanLine },
  { label: "Staff Attendance", href: "/attendance/staff", icon: GraduationCap },
  { label: "Monthly Register", href: "/attendance/register", icon: ClipboardList },
  { label: "Calendar", href: "/attendance/calendar", icon: Calendar },
  { label: "Student Leaves", href: "/attendance/student-leaves", icon: FileText },
  { label: "Corrections", href: "/attendance/corrections", icon: CheckSquare },
  { label: "Alerts", href: "/attendance/alerts", icon: AlertTriangle },
  { label: "Reports", href: "/attendance/reports", icon: BarChart3 },
];

export const AttendanceNav: React.FC = () => (
  <ModuleIconNav
    items={navItems}
    ariaLabel="Attendance modules"
    basePath="/attendance"
    isItemActive={(item, pathname) =>
      item.exact
        ? pathname === item.href || pathname === "/academics/attendance"
        : pathname === item.href ||
          (item.href !== "/attendance" && pathname.startsWith(item.href))
    }
  />
);
