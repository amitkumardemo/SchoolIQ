"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Building2,
  Cake,
  CheckCircle2,
  Lock,
  MessageCircle,
  MessageSquareText,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";

type SchoolReadiness = {
  tenantId: string;
  schoolCode: string;
  schoolName: string;
  tenantStatus: string;
  customDomain: string | null;
  isEnabled: boolean;
  sendTime: string;
  timezone: string;
  deliveryChannel: string;
  whatsappProvider: string;
  whatsappReady: boolean;
  smsProvider: string;
  smsSenderId: string;
  smsKeySource: string;
  smsTemplateSet: boolean;
  smsReady: boolean;
  publicMediaBaseUrl: string | null;
  lockedFieldCount: number;
  overallReady: boolean;
};

type ReadinessResponse = {
  success: boolean;
  envStatus: {
    envApitxtReady: boolean;
    envApitxtSender: string;
    envMetaReady: boolean;
    r2Ready: boolean;
  };
  summary: {
    totalSchools: number;
    automationEnabledCount: number;
    whatsappReadyCount: number;
    smsReadyCount: number;
    overallReadyCount: number;
  };
  schools: SchoolReadiness[];
};

export const BirthdayReadinessView: React.FC = () => {
  const [data, setData] = useState<ReadinessResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<"ALL" | "READY" | "PENDING">("ALL");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/master/birthday-readiness", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (json?.success) {
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void loadData();
    });
    return () => cancelAnimationFrame(raf);
  }, [loadData]);

  const filteredSchools = (data?.schools || []).filter((s) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      s.schoolName.toLowerCase().includes(q) ||
      s.schoolCode.toLowerCase().includes(q) ||
      s.smsSenderId.toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (filterStatus === "READY") return s.overallReady;
    if (filterStatus === "PENDING") return !s.overallReady;
    return true;
  });

  return (
    <div className="space-y-4 pb-10">
      <div className="rounded-2xl bg-linear-to-r from-[#071B4B] via-[#103D8C] to-[#1D4ED8] px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 border border-white/25">
            <Cake className="h-5 w-5 text-amber-300" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold">
              Birthday Automation Readiness (All Schools)
            </h1>
            <p className="text-xs text-blue-100">
              Multi-school WhatsApp Cloud API, APITXT DLT &amp; Scheduler readiness monitor (secrets remain encrypted per school)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          className="uiverse-pill-btn uiverse-pill-sm bg-white/15 border border-white/25 text-white text-xs cursor-pointer"
        >
          <span className="uiverse-pill-icon">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </span>
          <span className="uiverse-pill-label">Refresh Status</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
        <Card className="border-slate-200 dark:border-[#243456]">
          <CardContent className="p-4">
            <div className="text-slate-400 font-bold">Total Schools</div>
            <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
              {data?.summary.totalSchools ?? 0}
            </div>
          </CardContent>
        </Card>
        <Card className="border-slate-200 dark:border-[#243456]">
          <CardContent className="p-4">
            <div className="text-slate-400 font-bold">Channel Ready</div>
            <div className="text-2xl font-extrabold text-emerald-600 mt-1">
              {data?.summary.overallReadyCount ?? 0}
            </div>
          </CardContent>
        </Card>
        <Card className="border-slate-200 dark:border-[#243456]">
          <CardContent className="p-4">
            <div className="text-slate-400 font-bold">WhatsApp Ready</div>
            <div className="text-2xl font-extrabold text-blue-600 mt-1">
              {data?.summary.whatsappReadyCount ?? 0}
            </div>
          </CardContent>
        </Card>
        <Card className="border-slate-200 dark:border-[#243456]">
          <CardContent className="p-4">
            <div className="text-slate-400 font-bold">DLT SMS Ready</div>
            <div className="text-2xl font-extrabold text-indigo-600 mt-1">
              {data?.summary.smsReadyCount ?? 0}
            </div>
          </CardContent>
        </Card>
        <Card className="border-slate-200 dark:border-[#243456]">
          <CardContent className="p-4">
            <div className="text-slate-400 font-bold">Shared Platform .env</div>
            <div className="text-[11px] font-bold mt-1.5 flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              {data?.envStatus.envApitxtReady
                ? `APITXT Ready (${data.envStatus.envApitxtSender})`
                : "APITXT Missing"}{" "}
              · {data?.envStatus.r2Ready ? "R2 OK" : "No R2"}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="border-slate-200 dark:border-[#243456]">
        <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search school name, school code or sender ID..."
              className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] pl-9 pr-3 py-2 outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex items-center gap-1.5">
            {(["ALL", "READY", "PENDING"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilterStatus(tab)}
                className={`rounded-xl px-3 py-1.5 font-bold cursor-pointer transition ${
                  filterStatus === tab
                    ? "bg-[#103D8C] text-white"
                    : "bg-slate-100 text-slate-600 dark:bg-[#13203C] dark:text-slate-300"
                }`}
              >
                {tab === "ALL" ? "All Schools" : tab === "READY" ? "Ready" : "Needs Setup"}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Schools Table */}
      <Card className="border-slate-200 dark:border-[#243456] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#0D162B] border-b border-slate-200 dark:border-[#243456] text-[11px] uppercase text-slate-500 font-bold">
              <tr>
                <th className="px-4 py-3">School</th>
                <th className="px-4 py-3">Schedule</th>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3">WhatsApp</th>
                <th className="px-4 py-3">DLT SMS</th>
                <th className="px-4 py-3">Locks</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1E2B48]">
              {filteredSchools.map((s) => (
                <tr key={s.tenantId} className="hover:bg-slate-50/70 dark:hover:bg-[#111C35]">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-blue-600 shrink-0" />
                      <div>
                        <div className="font-extrabold text-slate-900 dark:text-white">
                          {s.schoolName}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {s.schoolCode} {s.publicMediaBaseUrl ? `· ${s.publicMediaBaseUrl}` : ""}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-semibold">
                      {s.isEnabled ? `${s.sendTime} (${s.timezone})` : "Paused"}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-bold">{s.deliveryChannel}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        s.whatsappReady
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-amber-50 text-amber-800 border border-amber-200"
                      }`}
                    >
                      <MessageCircle className="h-3 w-3" />
                      {s.whatsappReady ? `${s.whatsappProvider} Ready` : `${s.whatsappProvider} Pending`}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        s.smsReady
                          ? "bg-blue-50 text-blue-700 border border-blue-200"
                          : "bg-amber-50 text-amber-800 border border-amber-200"
                      }`}
                    >
                      <MessageSquareText className="h-3 w-3" />
                      {s.smsSenderId} · {s.smsTemplateSet ? "DLT ID Set" : "DLT ID Missing"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      <Lock className="h-3 w-3 text-amber-600" />
                      {s.lockedFieldCount}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {s.overallReady ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 font-extrabold">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Ready
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-600 font-extrabold">
                        <AlertTriangle className="h-3.5 w-3.5" /> Setup Needed
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && filteredSchools.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    No matching schools found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
