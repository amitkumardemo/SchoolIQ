"use client";

import React, { useState, useRef, useEffect } from "react";
import { usePathname } from "next/navigation";
import { Bell, ShieldCheck, Activity } from "lucide-react";
import { cn } from "@/lib/utils";
import { getActiveAuthSession } from "@/services/masterAdminStore";

interface NotificationItem {
  id: string;
  title: string;
  desc: string;
  time: string;
  unread: boolean;
}

export const NotificationDropdown: React.FC = () => {
  const pathname = usePathname();
  const isMasterAdminRoute = pathname.startsWith("/master-admin");

  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => n.unread).length;

  useEffect(() => {
    const session = getActiveAuthSession();
    if (!session.isAuthenticated) return;

    let active = true;
    const endpoint = isMasterAdminRoute
      ? "/api/master/audit-logs?limit=6"
      : "/api/school/dashboard/overview";

    fetch(endpoint, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.success) return;
        if (isMasterAdminRoute && Array.isArray(data.items)) {
          setNotifications(
            data.items.map(
              (item: {
                id: string;
                action: string;
                schoolName?: string;
                actorName?: string;
                createdAt: string;
              }) => ({
                id: item.id,
                title: item.action.replace(/_/g, " "),
                desc: `${item.schoolName || "Platform"} · ${item.actorName || "Admin"}`,
                time: new Date(item.createdAt).toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                }),
                unread: false,
              })
            )
          );
        } else if (Array.isArray(data.recentActivities)) {
          setNotifications(
            data.recentActivities.map(
              (act: {
                id: string;
                title: string;
                description: string;
                timeAgo: string;
              }) => ({
                id: act.id,
                title: act.title,
                desc: act.description,
                time: act.timeAgo,
                unread: false,
              })
            )
          );
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isMasterAdminRoute]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="View notifications"
        aria-expanded={isOpen}
        className="relative flex h-8.5 w-8.5 sm:h-9 sm:w-9 items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-slate-900 shadow-xs">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute -right-10 sm:right-0 mt-2 w-[min(22rem,calc(100vw-1.5rem))] sm:w-96 rounded-2xl bg-white dark:bg-slate-900 p-3 shadow-2xl border border-slate-100 dark:border-slate-800 z-50 animate-in fade-in zoom-in-95 duration-150">
          <div className="flex items-center justify-between px-2 py-1.5 border-b border-slate-100 dark:border-slate-800 pb-2.5">
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Activity &amp; Alerts
              </h4>
              {unreadCount > 0 && (
                <span className="rounded-full bg-red-50 dark:bg-red-950/60 px-2 py-0.5 text-[10px] font-bold text-red-600 dark:text-red-400">
                  {unreadCount} new
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                onClick={markAllRead}
                className="text-[11px] font-semibold text-[#2563EB] dark:text-sky-400 hover:text-[#081B4B] dark:hover:text-sky-300 transition-colors"
              >
                Mark all read
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 my-1 max-h-80 overflow-y-auto">
            {loading ? (
              <div className="py-6 text-center text-xs text-slate-400">
                Loading database events...
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No recent backend alerts or activity logs.
              </div>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  className={cn(
                    "p-2.5 flex items-start gap-3 rounded-xl transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/70",
                    item.unread && "bg-slate-50/40 dark:bg-slate-800/40"
                  )}
                >
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400">
                    {isMasterAdminRoute ? (
                      <ShieldCheck className="h-4 w-4" />
                    ) : (
                      <Activity className="h-4 w-4" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {item.title}
                      </p>
                      <span className="text-[10px] text-slate-400 shrink-0 ml-2">
                        {item.time}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5 truncate">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
