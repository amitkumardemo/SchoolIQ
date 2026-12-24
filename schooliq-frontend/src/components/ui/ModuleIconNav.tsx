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
    const raf = requestAnimationFrame(() => {
      setHeaderSlot(document.getElementById("schooliq-page-header-nav-slot"));
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  const navContent = (
    <nav
      aria-label={ariaLabel}
      className={cn(headerSlot ? "mb-0 flex justify-center" : "mb-5 flex justify-center", className)}
    >
      <div className="inline-flex flex-wrap items-center justify-center gap-1 rounded-full border border-slate-200/80 dark:border-[#253456] bg-white dark:bg-[#111B30] p-1 shadow-2xs">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = isItemActive
            ? isItemActive(item, pathname)
            : item.exact
            ? pathname === item.href
            : pathname === item.href ||
              (item.href !== basePath && pathname.startsWith(item.href));

          return (
            <div key={item.href} className="relative">
              <Link
                href={item.href}
                title={item.label}
                aria-label={item.label}
                data-active={isActive ? "true" : "false"}
                className={cn(
                  "uiverse-pill-btn uiverse-pill-sm bg-transparent shadow-none! hover:bg-blue-600 dark:hover:bg-blue-600 hover:text-white dark:hover:text-white hover:shadow-xs!",
                  isActive
                    ? "text-blue-600 dark:text-sky-400"
                    : "text-slate-500 dark:text-slate-400"
                )}
              >
                <span className="uiverse-pill-icon">
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                </span>
                <span className="uiverse-pill-label text-[11px] font-bold">
                  {item.label}
                </span>
              </Link>

              {item.badge !== undefined && (
                <span
                  className={cn(
                    "pointer-events-none absolute -top-0.5 -right-0.5 z-10 min-w-[14px] h-3.5 px-1 rounded-full text-[9px] font-bold flex items-center justify-center",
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
            </div>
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
