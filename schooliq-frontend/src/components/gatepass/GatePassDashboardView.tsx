"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Plus,
  Clock,
  Shield,
  GraduationCap,
  User,
  BarChart3,
  Ticket,
  DoorOpen,
  CheckCircle2,
  XCircle,
  Siren,
  Calendar,
  ArrowUpRight,
  Zap,
} from "lucide-react";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { getActiveAuthSession } from "@/services/masterAdminStore";

interface PassItem {
  id: string;
  passNo: string;
  category: "STUDENT" | "VISITOR" | "STAFF";
  passType: string;
  status: string;
  willReturnToCampus?: boolean;
  createdAt: string;
}

const DONUT_COLORS = [
  "#2563EB",
  "#14B8A6",
  "#F59E0B",
  "#EF4444",
  "#8B5CF6",
  "#EC4899",
];

export const GatePassDashboardView: React.FC = () => {
  const [passes, setPasses] = useState<PassItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [schoolCode, setSchoolCode] = useState("SRPS");

  useEffect(() => {
    const s = getActiveAuthSession();
    const code = s?.tenant?.schoolCode || s?.tenant?.name || "CAMPUS";
    setSchoolCode(code.split("-")[0].toUpperCase());
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/school/gatepass", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      setPasses(Array.isArray(json?.passes) ? json.passes : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const greeting = useMemo(() => {
    const hr = new Date().getHours();
    if (hr < 12) return "Good morning";
    if (hr < 17) return "Good afternoon";
    return "Good evening";
  }, []);

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const todayLabel = useMemo(
    () =>
      new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    []
  );

  const kpis = useMemo(() => {
    const isToday = (iso?: string) => (iso || "").slice(0, 10) === todayStr;
    return {
      todayPasses: passes.filter((p) => isToday(p.createdAt)).length,
      studentsOutside: passes.filter(
        (p) => p.category === "STUDENT" && p.status === "OUT"
      ).length,
      studentsReturned: passes.filter(
        (p) => p.category === "STUDENT" && p.status === "RETURNED"
      ).length,
      pendingApprovals: passes.filter(
        (p) => p.status === "PENDING_OTP" || p.status === "PENDING_APPROVAL"
      ).length,
      approvedRequests: passes.filter(
        (p) => p.status === "APPROVED" || p.status === "OUT" || p.status === "RETURNED"
      ).length,
      rejectedRequests: passes.filter((p) => p.status === "EXPIRED").length,
      visitorPasses: passes.filter((p) => p.category === "VISITOR").length,
      emergencyPasses: passes.filter((p) =>
        ["Emergency", "Medical"].includes(p.passType)
      ).length,
    };
  }, [passes, todayStr]);

  // Last 7 days daily volume
  const dailySeries = useMemo(() => {
    const days: Array<{ date: string; label: string; count: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
      const count = passes.filter((p) => (p.createdAt || "").slice(0, 10) === iso).length;
      days.push({ date: iso, label, count });
    }
    return days;
  }, [passes]);

  // Reasons breakdown
  const reasonStats = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of passes) {
      const key = (p.passType || "Other").toUpperCase();
      counts[key] = (counts[key] || 0) + 1;
    }
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const total = entries.reduce((sum, [, v]) => sum + v, 0);
    return { entries, total };
  }, [passes]);

  const maxDaily = Math.max(4, ...dailySeries.map((d) => d.count));

  const svgPoints = useMemo(() => {
    const w = 520;
    const h = 150;
    const padX = 18;
    const padY = 16;
    return dailySeries
      .map((d, idx) => {
        const x = padX + (idx * (w - padX * 2)) / Math.max(1, dailySeries.length - 1);
        const y = h - padY - (d.count / maxDaily) * (h - padY * 2);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }, [dailySeries, maxDaily]);

  const formatTwoDigit = (n: number) => String(n).padStart(2, "0");

  return (
    <div className="space-y-5 pb-12 text-xs">
      {/* Compact Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight">
          Gate Pass Dashboard
        </h1>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            <span>{todayLabel}</span>
          </span>
          <Link
            href="/gatepass/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New gate pass</span>
          </Link>
        </div>
      </div>

      {/* Hero Gradient Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#1D4ED8] via-[#0284C7] to-[#14B8A6] p-5 sm:p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
        <div className="flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
            <ShieldCheck className="h-5 w-5 text-white" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold tracking-tight">
              Safer departures. Peace of mind.
            </h2>
            <p className="text-xs text-white/85">
              Every pass verified, every student accounted for.
            </p>
          </div>
        </div>
        <Link
          href="/gatepass"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold text-white self-start sm:self-center"
        >
          <span>Open guard station</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Quick Actions */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
          <Zap className="h-3.5 w-3.5 text-amber-500" />
          <span>Quick actions</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {[
            { label: "New gate pass", href: "/gatepass/new", icon: Plus, color: "text-blue-600" },
            { label: "Pending queue", href: "/gatepass/pending", icon: Clock, color: "text-amber-600" },
            { label: "Guard station", href: "/gatepass", icon: Shield, color: "text-teal-600" },
            { label: "Student directory", href: "/students", icon: GraduationCap, color: "text-emerald-600" },
            { label: "Visitor entry", href: "/gatepass/visitors", icon: User, color: "text-purple-600" },
            { label: "All passes", href: "/gatepass", icon: BarChart3, color: "text-indigo-600" },
          ].map((qa) => {
            const Icon = qa.icon;
            return (
              <Link
                key={qa.label}
                href={qa.href}
                className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 transition-colors font-semibold text-slate-800 dark:text-slate-100"
              >
                <Icon className={`h-4 w-4 ${qa.color} shrink-0`} />
                <span className="truncate">{qa.label}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center">
          <OrbitLoader size="md" label="loading" />
        </div>
      ) : (
        <>
          {/* 8 KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              {
                title: "Today's gate passes",
                value: kpis.todayPasses,
                sub: "Created today",
                dot: "bg-blue-500",
                icon: Ticket,
                iconBg: "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400",
              },
              {
                title: "Students outside",
                value: kpis.studentsOutside,
                sub: "Currently out on pass",
                dot: "bg-teal-500",
                icon: DoorOpen,
                iconBg: "bg-teal-50 text-teal-600 dark:bg-teal-950/60 dark:text-teal-400",
              },
              {
                title: "Students returned",
                value: kpis.studentsReturned,
                sub: "Returned to campus",
                dot: "bg-emerald-500",
                icon: CheckCircle2,
                iconBg: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400",
              },
              {
                title: "Pending approvals",
                value: kpis.pendingApprovals,
                sub: "Awaiting review",
                dot: "bg-amber-500",
                icon: Clock,
                iconBg: "bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400",
              },
              {
                title: "Approved requests",
                value: kpis.approvedRequests,
                sub: "Cleared passes",
                dot: "bg-emerald-500",
                icon: CheckCircle2,
                iconBg: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400",
              },
              {
                title: "Expired / Closed",
                value: kpis.rejectedRequests,
                sub: "Expired passes",
                dot: "bg-rose-500",
                icon: XCircle,
                iconBg: "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400",
              },
              {
                title: "Visitor passes",
                value: kpis.visitorPasses,
                sub: "Total visitor passes",
                dot: "bg-purple-500",
                icon: User,
                iconBg: "bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400",
              },
              {
                title: "Emergency / Medical",
                value: kpis.emergencyPasses,
                sub: "Urgent exits",
                dot: "bg-rose-500",
                icon: Siren,
                iconBg: "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400",
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {card.title}
                    </span>
                    <div
                      className={`h-8 w-8 rounded-xl flex items-center justify-center ${card.iconBg}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                    {formatTwoDigit(card.value)}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                    <span className={`h-1.5 w-1.5 rounded-full ${card.dot}`} />
                    <span>{card.sub}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Gate pass activity
                  </h3>
                  <p className="text-[11px] text-slate-500">Daily campus pass volume</p>
                </div>
                <span className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-500">
                  Last 7 days
                </span>
              </div>

              <div className="w-full overflow-hidden">
                <svg viewBox="0 0 520 165" className="w-full h-44">
                  <polyline
                    fill="none"
                    stroke="#2563EB"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={svgPoints}
                  />
                  {dailySeries.map((d, idx) => {
                    const x = 18 + (idx * (520 - 36)) / Math.max(1, dailySeries.length - 1);
                    const y = 150 - 16 - (d.count / maxDaily) * (150 - 32);
                    return (
                      <g key={d.date}>
                        <circle cx={x} cy={y} r="4" fill="#2563EB" />
                        <text
                          x={x}
                          y={162}
                          textAnchor="middle"
                          fontSize="9"
                          fill="#94A3B8"
                        >
                          {d.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Reasons for leaving
                </h3>
                <p className="text-[11px] text-slate-500">Pass requests · total {reasonStats.total}</p>
              </div>

              {reasonStats.total === 0 ? (
                <div className="py-12 text-center text-slate-400">
                  No pass data recorded yet.
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex justify-center">
                    <div className="relative h-32 w-32 rounded-full border-[14px] border-blue-600 flex items-center justify-center">
                      <div className="text-center">
                        <p className="text-lg font-black text-slate-900 dark:text-white">
                          {reasonStats.total}
                        </p>
                        <p className="text-[10px] text-slate-400">Passes</p>
                      </div>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    {reasonStats.entries.map(([label, count], idx) => (
                      <div
                        key={label}
                        className="flex items-center justify-between text-[11px]"
                      >
                        <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300 font-semibold">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{
                              backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length],
                            }}
                          />
                          {label}
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {count}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
