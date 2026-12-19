"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export interface ModuleIconNavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  badge?: string | number;
  badgeVariant?: "default" | "teal" | "warning" | "danger";
  exact?: boolean;
}

export interface ModuleIconNavProps {
  items: ModuleIconNavItem[];
  ariaLabel: string;
  basePath?: string;
  isItemActive?: (item: ModuleIconNavItem, pathname: string) => boolean;
  className?: string;
}

/**
 * Unified compact icon-only dock for all ERP module sub-navigation bars.
 * Shows active pill state and crisp hover/focus tooltips without wasting horizontal space.
 */
export const ModuleIconNav: React.FC<ModuleIconNavProps> = ({
  items,
  ariaLabel,
  basePath,
  isItemActive,
  className,
}) => {
  const pathname = usePathname() || "";
  const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const el = document.getElementById("schooliq-page-header-nav-slot");
    setHeaderSlot(el);
  }, []);

  const navContent = (
    <nav
      aria-label={ariaLabel}
      className={cn(headerSlot ? "mb-0 flex justify-center" : "mb-5 flex justify-center", className)}
    >
      <div className="inline-flex flex-wrap items-center justify-center gap-1 rounded-xl border border-slate-200/80 dark:border-[#253456] bg-white dark:bg-[#111B30] p-1 shadow-2xs">
        {items.map((item, idx) => {
          const Icon = item.icon;
          const isActive = isItemActive
            ? isItemActive(item, pathname)
            : item.exact
            ? pathname === item.href
            : pathname === item.href ||
              (item.href !== basePath && pathname.startsWith(item.href));

          const alignLeft = idx <= 1;
          const alignRight = items.length >= 6 && idx >= items.length - 2;

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              data-active={isActive ? "true" : "false"}
              className={cn(
                "group/tab relative flex items-center justify-center w-8 h-8 rounded-lg transition-all duration-150",
                isActive
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-sky-400 hover:bg-blue-50/80 dark:hover:bg-slate-800"
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />

              {item.badge !== undefined && (
                <span
                  className={cn(
                    "absolute -top-0.5 -right-0.5 min-w-[14px] h-3.5 px-1 rounded-full text-[9px] font-bold flex items-center justify-center",
                    item.badgeVariant === "teal"
                      ? "bg-teal-500 text-white"
                      : item.badgeVariant === "warning"
                      ? "bg-amber-500 text-white"
                      : "bg-rose-500 text-white"
                  )}
                >
                  {item.badge}
                </span>
              )}

              {/* Hover Tooltip */}
              <span
                role="tooltip"
                className={cn(
                  "pointer-events-none absolute bottom-full mb-2 z-50 px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-[11px] font-semibold whitespace-nowrap shadow-lg border border-transparent dark:border-slate-700 opacity-0 translate-y-1 group-hover/tab:opacity-100 group-hover/tab:translate-y-0 group-focus-visible/tab:opacity-100 group-focus-visible/tab:translate-y-0 transition-all duration-150",
                  alignLeft
                    ? "left-0"
                    : alignRight
                    ? "right-0"
                    : "left-1/2 -translate-x-1/2"
                )}
              >
                {item.label}
                <span
                  className={cn(
                    "absolute top-full -mt-1 w-2 h-2 bg-slate-900 dark:bg-slate-800 rotate-45",
                    alignLeft
                      ? "left-3"
                      : alignRight
                      ? "right-3"
                      : "left-1/2 -translate-x-1/2"
                  )}
                />
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );

  if (headerSlot) {
    return createPortal(navContent, headerSlot);
  }

  return navContent;
};
