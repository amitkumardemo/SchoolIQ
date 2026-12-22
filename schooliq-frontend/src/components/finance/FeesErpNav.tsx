"use client";

import React from "react";
import {
  Sliders,
  Receipt,
  RotateCcw,
  Percent,
  FileText,
  ArrowUpRight,
  CheckSquare,
  CreditCard,
} from "lucide-react";
import { ModuleIconNav, ModuleIconNavItem } from "@/components/ui/ModuleIconNav";

const navItems: ModuleIconNavItem[] = [
  { label: "Fees Configure", href: "/finance/fees-configure", icon: Sliders },
  { label: "Fees Receipt", href: "/finance/fees-receipt", icon: Receipt },
  { label: "Payment Revert", href: "/finance/payment-revert", icon: RotateCcw },
  { label: "Discount Fees", href: "/finance/discount-fees", icon: Percent },
  { label: "Demand Bill", href: "/finance/demand-bill", icon: FileText },
  { label: "Carry Forward", href: "/finance/carry-forward", icon: ArrowUpRight },
  { label: "Payment Plans", href: "/finance/fee-management", icon: CreditCard },
  { label: "Assign Fees", href: "/finance/assign-fees", icon: CheckSquare },
];

export const FeesErpNav: React.FC = () => (
  <ModuleIconNav
    items={navItems}
    ariaLabel="Fees management modules"
    basePath="/finance"
  />
);
