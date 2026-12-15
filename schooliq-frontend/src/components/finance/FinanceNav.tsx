"use client";

import React from "react";
import {
  LayoutDashboard,
  Coins,
  Layers,
  Users,
  Receipt,
  AlertTriangle,
  Percent,
  RotateCcw,
  History,
  BarChart3,
  Sliders,
} from "lucide-react";
import {
  ModuleIconNav,
  ModuleIconNavItem,
} from "@/components/ui/ModuleIconNav";

const navItems: ModuleIconNavItem[] = [
  { label: "Finance Overview", href: "/finance", icon: LayoutDashboard, exact: true },
  { label: "Fee Collection", href: "/finance/collection", icon: Coins },
  { label: "Fee Structure", href: "/finance/fee-structure", icon: Layers },
  { label: "Student Assignments", href: "/finance/assignments", icon: Users },
  { label: "Fee Receipts", href: "/finance/receipts", icon: Receipt },
  { label: "Pending Dues", href: "/finance/dues", icon: AlertTriangle },
  { label: "Scholarships", href: "/finance/scholarships", icon: Percent },
  { label: "Refund Management", href: "/finance/refunds", icon: RotateCcw },
  { label: "Transactions", href: "/finance/transactions", icon: History },
  { label: "Finance Reports", href: "/finance/reports", icon: BarChart3 },
  { label: "Rules & Settings", href: "/finance/settings", icon: Sliders },
];

export const FinanceNav: React.FC = () => (
  <ModuleIconNav
    items={navItems}
    ariaLabel="Finance and Fees modules"
    basePath="/finance"
  />
);
