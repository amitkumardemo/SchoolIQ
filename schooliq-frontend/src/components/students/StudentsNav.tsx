"use client";

import React from "react";
import { Users, UserPlus, ArrowUpRight, FileText } from "lucide-react";
import {
  ModuleIconNav,
  ModuleIconNavItem,
} from "@/components/ui/ModuleIconNav";

const navItems: ModuleIconNavItem[] = [
  {
    label: "Student Directory",
    href: "/academics/students",
    icon: Users,
    exact: true,
  },
  {
    label: "New Registration",
    href: "/academics/students/new",
    icon: UserPlus,
  },
  {
    label: "Promotion Workflow",
    href: "/academics/students/promotion",
    icon: ArrowUpRight,
  },
  {
    label: "Transfer & TC",
    href: "/academics/students/transfer",
    icon: FileText,
  },
];

export const StudentsNav: React.FC = () => (
  <ModuleIconNav
    items={navItems}
    ariaLabel="Student management modules"
    basePath="/academics/students"
  />
);
