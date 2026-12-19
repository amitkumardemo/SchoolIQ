"use client";

import React from "react";
import { Breadcrumbs, BreadcrumbEntry } from "./Breadcrumbs";
import { cn } from "@/lib/utils";

export interface PageHeaderProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  breadcrumbs?: BreadcrumbEntry[];
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  breadcrumbs,
  badge,
  actions,
  className,
}) => {
  return (
    <div className={cn("mb-4 sm:mb-6 space-y-2 sm:space-y-3", className)}>
      {breadcrumbs && breadcrumbs.length > 0 && (
        <Breadcrumbs items={breadcrumbs} className="mb-2" />
      )}

      <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5 sm:gap-4">
        <div className="min-w-0 flex-1 order-1">
          <div className="flex items-center flex-wrap gap-2 sm:gap-3">
            <h1 className="text-base sm:text-xl lg:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate sm:whitespace-normal">
              {title}
            </h1>
            {badge && <div className="shrink-0">{badge}</div>}
          </div>
        </div>

        <div
          id="schooliq-page-header-nav-slot"
          className="order-3 w-full lg:order-2 lg:w-auto flex items-center justify-center shrink-0 empty:hidden"
        />

        {actions && (
          <div className="order-2 lg:order-3 flex items-center justify-end flex-wrap gap-2 sm:gap-2.5 shrink-0 sm:self-center">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
};

