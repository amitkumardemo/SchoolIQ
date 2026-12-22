"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Circle } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { SETTINGS_NAVIGATION_ITEMS } from "@/data/navigation";
import { resolveLucideIcon } from "@/lib/iconMap";
import { getActiveAuthSession } from "@/services/masterAdminStore";
import { isPathAllowedForRole } from "@/lib/rbac";
import { cn } from "@/lib/utils";

export default function SettingsHubPage() {
  const [session, setSession] = useState<ReturnType<typeof getActiveAuthSession> | null>(null);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      setSession(getActiveAuthSession());
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  const role = session?.user?.role;
  const userType = session?.userType;
  const enabledModules =
    userType === "MASTER_ADMIN" ? undefined : session?.tenant?.enabledModules;
  const customAllowedModules = session?.user?.assignedScope?.allowedModules || null;

  const visibleSettings = useMemo(() => {
    if (!session) return SETTINGS_NAVIGATION_ITEMS;
    return SETTINGS_NAVIGATION_ITEMS.filter((item) =>
      isPathAllowedForRole(role, userType, item.href, enabledModules, customAllowedModules)
    );
  }, [session, role, userType, enabledModules, customAllowedModules]);

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <PageHeader title="Settings" />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibleSettings.map((item) => {
            const Icon = resolveLucideIcon(item.iconName, Circle);
            return (
              <Link key={item.id} href={item.href} className="group block">
                <Card className="p-4 h-full flex items-center justify-between gap-3 border-slate-200 dark:border-[#253456] hover:border-blue-400 dark:hover:border-sky-500/60 transition-colors">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={cn(
                        "inline-flex h-10 w-10 items-center justify-center rounded-xl shrink-0",
                        item.iconColorClass || "bg-blue-500/15 text-blue-500"
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                        {item.label}
                      </h3>
                      {item.description ? (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                          {item.description}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-sky-400 group-hover:translate-x-0.5 transition-all shrink-0" />
                </Card>
              </Link>
            );
          })}
        </div>
      </div>
    </DashboardLayout>
  );
}
