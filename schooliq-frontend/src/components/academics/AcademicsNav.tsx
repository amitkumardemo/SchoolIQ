"use client";

import React from "react";
import {
  LayoutDashboard,
  Building2,
  BookOpen,
  CalendarDays,
  Sparkles,
  BookMarked,
  Users,
  GraduationCap,
} from "lucide-react";
import {
  ModuleIconNav,
  ModuleIconNavItem,
} from "@/components/ui/ModuleIconNav";

const navItems: ModuleIconNavItem[] = [
  { label: "Command Center", href: "/academics", icon: LayoutDashboard, exact: true },
  { label: "Classes & Sections", href: "/academics/classes", icon: Building2 },
  { label: "Subjects & Curriculum", href: "/academics/curriculum", icon: BookOpen },
  { label: "Timetable Builder", href: "/academics/timetable", icon: CalendarDays },
  { label: "Lesson Planning", href: "/academics/lesson-planning", icon: Sparkles },
  { label: "Homework & Assignments", href: "/academics/homework", icon: BookMarked },
  { label: "Students (SIS)", href: "/academics/students", icon: Users },
  { label: "Faculty (Staff)", href: "/academics/teachers", icon: GraduationCap },
];

export const AcademicsNav: React.FC = () => (
  <ModuleIconNav
    items={navItems}
    ariaLabel="Academics modules"
    basePath="/academics"
  />
);
