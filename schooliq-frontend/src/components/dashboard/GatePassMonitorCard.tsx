"use client";

import React from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Plus,
  QrCode,
  ArrowRight,
  Clock,
  CheckCircle2,
  Ticket,
} from "lucide-react";
import type { DashboardGatePassSummary } from "./SmartShortcutsCard";

interface GatePassMonitorCardProps {
  summary?: DashboardGatePassSummary;
}

const STATUS_BADGE: Record<string, string> = {
  APPROVED:
    "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  EXIT_COMPLETED:
    "bg-blue-50 text-blue-700 border-blue-200/80 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30",
  PENDING_APPROVAL:
    "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  PENDING_OTP:
    "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  EXPIRED:
    "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
  REJECTED:
    "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
  CANCELLED:
    "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
};

export const GatePassMonitorCard: React.FC<GatePassMonitorCardProps> = ({
  summary,
}) => {
  const data = summary || {
    todayTotal: 0,
    activeApproved: 0,
    pendingAction: 0,
    exitedToday: 0,
    expiredToday: 0,
    recentPasses: [],
  };

  return (
    <div className="relative flex flex-col justify-between rounded-2xl bg-white dark:bg-[#111B30] p-5 border border-slate-100 dark:border-[#253456] shadow-[0_4px_16px_rgba(15,23,42,0.03)] h-full">
      {/* Header + Hover Pill Actions */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-50 dark:bg-teal-500/15 text-teal-600 dark:text-teal-400">
            <ShieldCheck className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight truncate">
              Live Gate Pass Monitor
            </h3>
            <p className="text-[11px] font-medium text-slate-400 truncate">
              Today&apos;s campus passes &amp; verified gate exits
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Link
            href="/gatepass/guard-scan"
            title="Guard QR Scan"
            aria-label="Guard QR Scan"
            className="uiverse-pill-btn uiverse-pill-sm bg-blue-600 hover:bg-blue-700 text-white"
          >
            <span className="uiverse-pill-icon">
              <QrCode className="h-3.5 w-3.5" />
            </span>
            <span className="uiverse-pill-label text-xs font-bold">Scan QR</span>
          </Link>
          <Link
            href="/make-pass"
            title="Make Gate Pass"
            aria-label="Make Gate Pass"
            className="uiverse-pill-btn uiverse-pill-sm bg-teal-600 hover:bg-teal-700 text-white"
          >
            <span className="uiverse-pill-icon">
              <Plus className="h-3.5 w-3.5" />
            </span>
            <span className="uiverse-pill-label text-xs font-bold">Make Pass</span>
          </Link>
        </div>
      </div>

      {/* 4 Live Counters */}
      <div className="grid grid-cols-4 gap-2 py-3">
        <div className="rounded-xl bg-slate-50 dark:bg-[#0D1526] border border-slate-100 dark:border-[#223152] px-2.5 py-2 text-center">
          <div className="text-base font-extrabold text-slate-900 dark:text-slate-100">
            {data.todayTotal}
          </div>
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Issued
          </div>
        </div>
        <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/60 dark:border-emerald-500/25 px-2.5 py-2 text-center">
          <div className="text-base font-extrabold text-emerald-700 dark:text-emerald-300">
            {data.activeApproved}
          </div>
          <div className="text-[10px] font-bold text-emerald-600/80 dark:text-emerald-400 uppercase tracking-wider">
            Active
          </div>
        </div>
        <div className="rounded-xl bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/60 dark:border-blue-500/25 px-2.5 py-2 text-center">
          <div className="text-base font-extrabold text-blue-700 dark:text-blue-300">
            {data.exitedToday}
          </div>
          <div className="text-[10px] font-bold text-blue-600/80 dark:text-blue-400 uppercase tracking-wider">
            Exited
          </div>
        </div>
        <div className="rounded-xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/60 dark:border-amber-500/25 px-2.5 py-2 text-center">
          <div className="text-base font-extrabold text-amber-700 dark:text-amber-300">
            {data.pendingAction}
          </div>
          <div className="text-[10px] font-bold text-amber-600/80 dark:text-amber-400 uppercase tracking-wider">
            Pending
          </div>
        </div>
      </div>

      {/* Live Feed / Clean Empty State */}
      {data.recentPasses.length === 0 ? (
        <div className="flex flex-col items-center justify-center text-center py-5 px-4 rounded-xl border border-dashed border-slate-200 dark:border-[#243456] bg-slate-50/50 dark:bg-[#0B1323]/60 my-auto">
          <Ticket className="h-6 w-6 text-teal-600 dark:text-teal-400 mb-1.5" />
          <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
            No Gate Passes Issued Today
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5 max-w-xs">
            Student &amp; staff OTP/QR exit passes generated today will appear here in real time.
          </p>
        </div>
      ) : (
        <div className="space-y-2 my-auto">
          {data.recentPasses.map((pass) => {
            const badgeCls =
              STATUS_BADGE[pass.status] || STATUS_BADGE.CANCELLED;
            const statusLabel =
              pass.status === "EXIT_COMPLETED"
                ? "Exited"
                : pass.status === "PENDING_APPROVAL" || pass.status === "PENDING_OTP"
                  ? "Pending"
                  : pass.status === "APPROVED"
                    ? "Valid"
                    : pass.status.charAt(0) + pass.status.slice(1).toLowerCase();

            return (
              <Link
                key={pass.id}
                href="/gatepass"
                className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-100 dark:border-[#223152] bg-slate-50/70 dark:bg-[#0D1526] px-3 py-2 hover:border-teal-300 dark:hover:border-teal-500/40 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                      {pass.personName}
                    </span>
                    <span className="text-[10px] font-bold text-slate-400 shrink-0">
                      {pass.passNo}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[10.5px] font-medium text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    <span>{pass.classOrDepartment || pass.category}</span>
                    <span>•</span>
                    <span className="truncate">{pass.purpose}</span>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeCls}`}
                  >
                    {pass.status === "EXIT_COMPLETED" ? (
                      <CheckCircle2 className="h-2.5 w-2.5" />
                    ) : (
                      <Clock className="h-2.5 w-2.5" />
                    )}
                    {statusLabel}
                  </span>
                  <span className="text-[10px] font-semibold text-slate-400">
                    {pass.requestTime}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <div className="pt-3 mt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
        <span className="text-[11px] font-semibold text-slate-400">
          {data.expiredToday > 0
            ? `${data.expiredToday} expired today`
            : "All gates synchronized"}
        </span>
        <Link
          href="/gatepass"
          className="inline-flex items-center gap-1 text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline"
        >
          Gate Pass Console
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
};
