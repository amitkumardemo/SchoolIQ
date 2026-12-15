"use client";

import React from "react";
import {
  Users,
  UserPlus,
  LayoutDashboard,
  Building2,
  Award,
  CalendarCheck2,
  CalendarDays,
  Clock,
  Briefcase,
  FileText,
  TrendingUp,
  FileSpreadsheet,
  IdCard,
} from "lucide-react";
import {
  ModuleIconNav,
  ModuleIconNavItem,
} from "@/components/ui/ModuleIconNav";

const navItems: ModuleIconNavItem[] = [
  { label: "HR Dashboard", href: "/staff", icon: LayoutDashboard, exact: true },
  { label: "Staff Directory", href: "/staff/directory", icon: Users },
  { label: "New Staff", href: "/staff/new", icon: UserPlus },
  { label: "Departments", href: "/staff/departments", icon: Building2 },
  { label: "Designations", href: "/staff/designations", icon: Award },
  { label: "Daily Attendance", href: "/staff/attendance", icon: CalendarCheck2 },
  { label: "Biometric Logs", href: "/staff/biometric", icon: Clock },
  { label: "Leave Applications", href: "/staff/leaves", icon: CalendarDays },
  { label: "Payroll Engine", href: "/staff/payroll", icon: Briefcase },
  { label: "Salary Slips", href: "/staff/payslips", icon: FileText },
  { label: "Appraisal & Reviews", href: "/staff/reviews", icon: TrendingUp },
  { label: "HR Reports", href: "/staff/reports", icon: FileSpreadsheet },
  { label: "Employee Master (ERP)", href: "/staff/employee-master", icon: IdCard },
];

export const StaffNav: React.FC = () => (
  <ModuleIconNav
    items={navItems}
    ariaLabel="Staff and HR modules"
    basePath="/staff"
  />
);
