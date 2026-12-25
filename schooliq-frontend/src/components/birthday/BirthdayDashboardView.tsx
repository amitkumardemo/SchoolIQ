/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Clock,
  Eye,
  Loader2,
  Mail,
  RotateCw,
  Send,
  Settings,
  UserCheck,
  Users,
} from "lucide-react";
import { BirthdayNav } from "@/components/birthday/BirthdayNav";
import { BirthdayPreviewModal } from "@/components/birthday/BirthdayPreviewModal";
import type { BirthdayPersonRow } from "@/components/birthday/types";
import { useToast } from "@/components/ui/Toast";
import { resolveMediaSrc } from "@/lib/studentMappers";
import { getActiveAuthSession } from "@/services/masterAdminStore";

interface DashboardResponse {
  success: boolean;
  schoolName: string;
  todayIst: string;
  todayDisplay: string;
  stats: {
    todayStudentsCount: number;
    todayStaffCount: number;
    tomorrowCount: number;
    thisWeekCount: number;
    wishesSentToday: number;
    failedDeliveries: number;
  };
  todayStudents: BirthdayPersonRow[];
  todayStaff: BirthdayPersonRow[];
  automationOverview: {
    isEnabled: boolean;
    sendTime: string;
    timezone: string;
    deliveryChannel: string;
    providerConfigured: boolean;
    nextRunDisplay: string;
    lastRunDisplay: string;
    studentsEligible: number;
    staffEligible: number;
    messagesQueued: number;
    messagesSent: number;
    messagesFailed: number;
  };
}

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatDobMonthLabel(dob: string): string {
  const m = /^(\d{2})\/(\d{2})/.exec((dob || "").trim());
  if (!m) return dob || "—";
  const day = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  return `${String(day).padStart(2, "0")} ${MONTH_NAMES[monthIdx] || m[2]}`;
}

function getTemplateBadgeStyle(themeKey: string, name: string): { label: string; cls: string } {
  const k = (themeKey || "").toUpperCase();
  if (k === "JUNIOR_CARTOON") {
    return {
      label: "Junior Cartoon",
      cls: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
    };
  }
  if (k === "ROYAL_BLUE_GOLD") {
    return {
      label: "Royal Blue",
      cls: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30",
    };
  }
  if (k === "ROYAL_PURPLE") {
    return {
      label: "Royal Purple",
      cls: "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30",
    };
  }
  if (k === "SCHOOL_LANDSCAPE" || k === "STAFF_LANDSCAPE") {
    return {
      label: k === "STAFF_LANDSCAPE" ? "Staff Royal" : "Landscape",
      cls: "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30",
    };
  }
  return {
    label: name || "Custom",
    cls: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  };
}

function getStatusPillStyle(status: string): { label: string; cls: string } {
  const s = (status || "PENDING").toUpperCase();
  if (s === "SENT" || s === "DELIVERED") {
    return {
      label: s === "DELIVERED" ? "Delivered" : "Sent",
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
    };
  }
  if (s === "FAILED") {
    return {
      label: "Failed",
      cls: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
    };
  }
  if (s === "SKIPPED") {
    return {
      label: "Skipped",
      cls: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
    };
  }
  return {
    label: "Pending",
    cls: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  };
}

const PAGE_SIZE = 5;

export const BirthdayDashboardView: React.FC = () => {
  const router = useRouter();
  const toast = useToast();
  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [isMasterPreview, setIsMasterPreview] = useState(false);
  const [togglingAuto, setTogglingAuto] = useState(false);
  const [activeTab, setActiveTab] = useState<"STUDENT" | "STAFF">("STUDENT");
  const [currentPage, setCurrentPage] = useState(1);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [previewTarget, setPreviewTarget] = useState<BirthdayPersonRow | null>(null);

  const fetchDashboard = useCallback(async () => {
    const session = getActiveAuthSession();
    if (session?.userType === "MASTER_ADMIN") {
      setIsMasterPreview(true);
      setLoading(false);
      return;
    }
    setIsMasterPreview(false);
    setLoading(true);
    try {
      const res = await fetch("/api/school/birthday/dashboard", {
        cache: "no-store",
      });
      const json = (await res.json().catch(() => null)) as
        | (DashboardResponse & { message?: string; error?: string })
        | null;
      if (res.ok && json?.success) {
        setData(json);
      } else {
        toastRef.current.error(
          json?.message || json?.error || "Birthday dashboard load nahi ho paya."
        );
      }
    } catch {
      toastRef.current.error("Network error while loading birthday dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void fetchDashboard();
    });
    return () => cancelAnimationFrame(raf);
  }, [fetchDashboard]);

  const handleToggleAutomation = async () => {
    if (!data || togglingAuto) return;
    const nextVal = !data.automationOverview.isEnabled;
    setTogglingAuto(true);
    try {
      const res = await fetch("/api/school/birthday/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isEnabled: nextVal }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        toast.success(`Automation ${nextVal ? "ON" : "OFF"}`);
        void fetchDashboard();
      } else {
        toast.error(json?.message || "Failed to update automation status.");
      }
    } finally {
      setTogglingAuto(false);
    }
  };

  const handleManualSend = async (person: BirthdayPersonRow, forceResend = false) => {
    setSendingId(person.id);
    try {
      const res = await fetch("/api/school/birthday/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientType: person.recipientType,
          recipientId: person.id,
          templateId: person.templateId || undefined,
          forceResend,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        toast.success(json.message || `Wish sent to ${person.name}!`);
      } else {
        toast.error(json?.message || json?.error || "Delivery failed.");
      }
      void fetchDashboard();
    } finally {
      setSendingId(null);
    }
  };

  const activeRows = useMemo(
    () => (activeTab === "STUDENT" ? data?.todayStudents || [] : data?.todayStaff || []),
    [activeTab, data]
  );

  const totalPages = Math.max(1, Math.ceil(activeRows.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return activeRows.slice(start, start + PAGE_SIZE);
  }, [activeRows, safePage]);

  const startIdx = activeRows.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endIdx = Math.min(safePage * PAGE_SIZE, activeRows.length);

  const statCards = [
    {
      title: "Today's Student\nBirthdays",
      value: data?.stats.todayStudentsCount ?? 0,
      sub: "Active students today",
      icon: Users,
      href: "/birthday/students?range=TODAY",
      iconBox: "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300",
    },
    {
      title: "Today's Staff\nBirthdays",
      value: data?.stats.todayStaffCount ?? 0,
      sub: "All departments",
      icon: UserCheck,
      href: "/birthday/staff?range=TODAY",
      iconBox: "bg-purple-50 text-purple-600 dark:bg-purple-500/15 dark:text-purple-300",
    },
    {
      title: "Tomorrow's\nBirthdays",
      value: data?.stats.tomorrowCount ?? 0,
      sub: "Prepared",
      icon: Calendar,
      href: "/birthday/students?range=TOMORROW",
      iconBox: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
    },
    {
      title: "This Week\nBirthdays",
      value: data?.stats.thisWeekCount ?? 0,
      sub: "Upcoming",
      icon: CalendarDays,
      href: "/birthday/students?range=WEEK",
      iconBox: "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300",
    },
    {
      title: "Wishes Sent\nToday",
      value: data?.stats.wishesSentToday ?? 0,
      sub: "Automated & manual",
      icon: Send,
      href: "/birthday/history?status=SENT",
      iconBox: "bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300",
    },
    {
      title: "Failed\nDeliveries",
      value: data?.stats.failedDeliveries ?? 0,
      sub:
        (data?.stats.failedDeliveries ?? 0) > 0
          ? "Requires attention"
          : "All clear",
      icon: AlertTriangle,
      href: "/birthday/history?status=FAILED",
      iconBox: "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300",
    },
  ];

  const isAutomationOn = data?.automationOverview.isEnabled ?? true;

  return (
    <div className="space-y-4 pb-10">
      <BirthdayNav />

      {/* Hero Banner Matching Reference Pixel-for-Pixel */}
      <div className="relative overflow-hidden rounded-2xl bg-linear-to-r from-[#0A1F54] via-[#1245A8] to-[#1D5EEB] px-5 py-4 sm:px-7 sm:py-5 text-white shadow-sm">
        {/* Decorative Celebration Gift Illustration on Left Edge */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-44 opacity-90 hidden sm:block"
        >
          <svg viewBox="0 0 180 120" className="h-full w-full">
            <circle cx="28" cy="24" r="3" fill="#FDE047" />
            <circle cx="56" cy="14" r="2.5" fill="#F472B6" />
            <circle cx="96" cy="26" r="3" fill="#38BDF8" />
            <circle cx="118" cy="78" r="2.5" fill="#FBBF24" />
            <path d="M18,40 L26,28" stroke="#F472B6" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M84,18 L92,30" stroke="#FDE047" strokeWidth="2.5" strokeLinecap="round" />
            {/* Main Gift Box */}
            <rect x="24" y="54" width="66" height="58" rx="8" fill="#6D28D9" />
            <rect x="20" y="42" width="74" height="16" rx="5" fill="#7C3AED" />
            <rect x="51" y="42" width="12" height="70" fill="#FBBF24" />
            <rect x="24" y="72" width="66" height="11" fill="#F59E0B" />
            <path d="M57,42 C42,20 26,34 46,42 Z" fill="#FBBF24" />
            <path d="M57,42 C72,20 88,34 68,42 Z" fill="#FDE047" />
            {/* Small Front Gift Box */}
            <rect x="76" y="78" width="38" height="34" rx="6" fill="#EC4899" />
            <rect x="73" y="70" width="44" height="11" rx="4" fill="#F472B6" />
            <rect x="91" y="70" width="8" height="42" fill="#FDE047" />
          </svg>
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 sm:pl-28">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
              Birthday Management
            </h1>
            <p className="text-xs sm:text-sm text-blue-100/95 font-medium mt-0.5">
              Celebrate Every Birthday with {data?.schoolName || "Your School"}
            </p>
          </div>

          <div className="inline-flex items-center gap-2 rounded-xl bg-white/15 border border-white/25 backdrop-blur-md px-3.5 py-2 text-xs font-semibold text-white shadow-xs">
            <Calendar className="h-4 w-4 text-blue-100" />
            <span>Today: {data?.todayDisplay || (isMasterPreview ? "Master Admin Preview" : "Loading...")}</span>
          </div>
        </div>
      </div>

      {isMasterPreview && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50/70 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold text-blue-950">
              Master Admin Mode — School Birthday Data Is Tenant-Isolated
            </p>
            <p className="text-[11px] text-blue-800 mt-0.5">
              To assign Birthday modules, submodules &amp; placeholder templates to schools, use the Master Birthday Control Center or School Allocation Matrix.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/master-admin/birthday-control"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#103D8C] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#081B4B]"
            >
              Open Birthday Control Center <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/master-admin/allocation"
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-300 bg-white px-3.5 py-2 text-xs font-bold text-blue-800 hover:bg-blue-50"
            >
              School Allocation
            </Link>
          </div>
        </div>
      )}

      {/* 6 Crisp White KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {statCards.map((c) => {
          const Icon = c.icon;
          return (
            <button
              key={c.title}
              type="button"
              onClick={() => router.push(c.href)}
              className="group text-left rounded-2xl border border-slate-200/90 dark:border-[#243456] bg-white dark:bg-[#0F172A] p-4 shadow-xs transition-all hover:shadow-md hover:border-blue-300 dark:hover:border-blue-500/40 cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-start gap-2.5">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${c.iconBox}`}
                >
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 leading-snug whitespace-pre-line">
                  {c.title}
                </div>
              </div>

              <div className="mt-3">
                <div className="text-2xl font-extrabold text-slate-900 dark:text-white leading-none">
                  {loading ? "—" : c.value}
                </div>
                <div className="mt-1.5 text-[11px] font-medium text-slate-400">
                  {c.sub}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main 2-Column Layout: Left Table Card + Right Automation Overview Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left 8 Columns: Today's Birthdays */}
        <div className="lg:col-span-8 rounded-2xl border border-slate-200/90 dark:border-[#243456] bg-white dark:bg-[#0F172A] shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 space-y-3.5">
            {/* Header Row */}
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                Today&apos;s Birthdays
              </h2>
              <Link
                href={activeTab === "STUDENT" ? "/birthday/students" : "/birthday/staff"}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline"
              >
                View All <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {/* Full-Width Segmented Tab Bar */}
            <div className="grid grid-cols-2 rounded-xl bg-slate-100 dark:bg-[#0B1222] p-1 gap-1">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("STUDENT");
                  setCurrentPage(1);
                }}
                className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-bold transition-all cursor-pointer ${
                  activeTab === "STUDENT"
                    ? "bg-[#2563EB] text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
                }`}
              >
                <span>Students</span>
                <span
                  className={`inline-flex items-center justify-center rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                    activeTab === "STUDENT"
                      ? "bg-white text-[#2563EB]"
                      : "bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                  }`}
                >
                  {data?.stats.todayStudentsCount ?? 0}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab("STAFF");
                  setCurrentPage(1);
                }}
                className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-bold transition-all cursor-pointer ${
                  activeTab === "STAFF"
                    ? "bg-[#2563EB] text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
                }`}
              >
                <span>Staff ({data?.stats.todayStaffCount ?? 0})</span>
              </button>
            </div>

            {/* Desktop / Laptop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#243456] text-[11px] font-bold text-slate-500">
                    <th className="py-2.5 pr-3">Photo</th>
                    <th className="py-2.5 px-2.5">Name</th>
                    <th className="py-2.5 px-2.5">
                      {activeTab === "STUDENT" ? "Adm. No." : "Emp ID"}
                    </th>
                    <th className="py-2.5 px-2.5">
                      {activeTab === "STUDENT" ? "Class" : "Designation"}
                    </th>
                    <th className="py-2.5 px-2.5">
                      {activeTab === "STUDENT" ? "Section" : "Dept."}
                    </th>
                    <th className="py-2.5 px-2.5">DOB</th>
                    <th className="py-2.5 px-2.5">Template</th>
                    <th className="py-2.5 px-2.5">Status</th>
                    <th className="py-2.5 pl-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#243456]">
                  {loading ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400">
                        <Loader2 className="h-5 w-5 animate-spin mx-auto mb-1.5 text-blue-600" />
                        Loading today&apos;s birthdays...
                      </td>
                    </tr>
                  ) : paginatedRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-500">
                        No {activeTab === "STUDENT" ? "student" : "staff"} birthdays today.
                      </td>
                    </tr>
                  ) : (
                    paginatedRows.map((row) => {
                      const avatar = resolveMediaSrc(row.photoUrl);
                      const tplBadge = getTemplateBadgeStyle(row.themeKey, row.templateName);
                      const statusPill = getStatusPillStyle(row.deliveryStatus);
                      const isSent =
                        row.deliveryStatus === "SENT" ||
                        row.deliveryStatus === "DELIVERED";

                      return (
                        <tr
                          key={row.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-[#15223E]/60 transition-colors"
                        >
                          <td className="py-3 pr-3">
                            {avatar ? (
                              <img
                                src={avatar}
                                alt={row.name}
                                className="h-8 w-8 rounded-full object-cover border border-slate-200"
                              />
                            ) : (
                              <div className="h-8 w-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-extrabold text-[11px]">
                                {row.name.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-2.5 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                            {row.name}
                          </td>
                          <td className="py-3 px-2.5 text-slate-600 dark:text-slate-300 font-medium whitespace-nowrap">
                            {row.admissionNo || row.employeeId || "—"}
                          </td>
                          <td className="py-3 px-2.5 text-slate-700 dark:text-slate-200 font-medium whitespace-nowrap">
                            {activeTab === "STUDENT" ? row.className : row.designation}
                          </td>
                          <td className="py-3 px-2.5 text-slate-600 dark:text-slate-300 font-medium whitespace-nowrap">
                            {activeTab === "STUDENT" ? row.sectionName : row.department}
                          </td>
                          <td className="py-3 px-2.5 text-slate-600 dark:text-slate-300 font-medium whitespace-nowrap">
                            {formatDobMonthLabel(row.dob)}
                          </td>
                          <td className="py-3 px-2.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${tplBadge.cls}`}
                            >
                              {tplBadge.label}
                            </span>
                          </td>
                          <td className="py-3 px-2.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${statusPill.cls}`}
                            >
                              {statusPill.label}
                            </span>
                          </td>
                          <td className="py-3 pl-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {isSent ? (
                                <>
                                  <button
                                    type="button"
                                    title="View Birthday Card"
                                    onClick={() => setPreviewTarget(row)}
                                    className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 dark:border-[#2C3E66] bg-white dark:bg-[#131F38] hover:bg-blue-50 hover:text-blue-700 text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
                                  >
                                    <span className="uiverse-pill-icon">
                                      <Eye className="h-3.5 w-3.5" />
                                    </span>
                                    <span className="uiverse-pill-label">View</span>
                                  </button>
                                  <button
                                    type="button"
                                    title="Resend Birthday Wish"
                                    disabled={sendingId === row.id}
                                    onClick={() => void handleManualSend(row, true)}
                                    className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 dark:border-[#2C3E66] bg-white dark:bg-[#131F38] hover:bg-amber-50 hover:text-amber-700 text-xs text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
                                  >
                                    <span className="uiverse-pill-icon">
                                      <RotateCw className="h-3.5 w-3.5" />
                                    </span>
                                    <span className="uiverse-pill-label">Resend</span>
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    title="Send Birthday Wish"
                                    disabled={sendingId === row.id}
                                    onClick={() => void handleManualSend(row, false)}
                                    className="uiverse-pill-btn uiverse-pill-sm bg-[#2563EB] hover:bg-[#1D4ED8] text-xs text-white cursor-pointer disabled:opacity-50"
                                  >
                                    <span className="uiverse-pill-icon">
                                      {sendingId === row.id ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                      ) : (
                                        <Send className="h-3.5 w-3.5" />
                                      )}
                                    </span>
                                    <span className="uiverse-pill-label">Send</span>
                                  </button>
                                  <button
                                    type="button"
                                    title="Preview Birthday Card"
                                    onClick={() => setPreviewTarget(row)}
                                    className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 dark:border-[#2C3E66] bg-white dark:bg-[#131F38] hover:bg-slate-50 text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
                                  >
                                    <span className="uiverse-pill-icon">
                                      <Eye className="h-3.5 w-3.5" />
                                    </span>
                                    <span className="uiverse-pill-label">Preview</span>
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-[#243456]">
              {paginatedRows.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  No birthdays today.
                </div>
              ) : (
                paginatedRows.map((row) => {
                  const avatar = resolveMediaSrc(row.photoUrl);
                  return (
                    <div key={row.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {avatar ? (
                          <img
                            src={avatar}
                            alt={row.name}
                            className="h-10 w-10 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="h-10 w-10 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-extrabold text-xs shrink-0">
                            {row.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-bold text-xs text-slate-900 dark:text-white truncate">
                            {row.name}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {activeTab === "STUDENT"
                              ? `${row.className}-${row.sectionName} · ${row.admissionNo}`
                              : `${row.designation} · ${row.employeeId}`}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          title="Send Wish"
                          onClick={() => void handleManualSend(row, false)}
                          className="uiverse-pill-btn uiverse-pill-sm bg-[#2563EB] text-white text-xs cursor-pointer"
                        >
                          <span className="uiverse-pill-icon">
                            <Send className="h-3.5 w-3.5" />
                          </span>
                          <span className="uiverse-pill-label">Send</span>
                        </button>
                        <button
                          type="button"
                          title="Preview Card"
                          onClick={() => setPreviewTarget(row)}
                          className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 bg-white text-slate-700 text-xs cursor-pointer"
                        >
                          <span className="uiverse-pill-icon">
                            <Eye className="h-3.5 w-3.5" />
                          </span>
                          <span className="uiverse-pill-label">Preview</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Table Pagination Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#243456] text-xs text-slate-500">
              <span>
                Showing {startIdx}-{endIdx} of {activeRows.length}{" "}
                {activeTab === "STUDENT" ? "Students" : "Staff"}
              </span>

              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="rounded-md px-2.5 py-1 font-semibold hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setCurrentPage(pageNum)}
                    className={`h-7 w-7 rounded-md text-xs font-bold cursor-pointer ${
                      pageNum === safePage
                        ? "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-600"
                        : "text-slate-500 hover:bg-slate-100"
                    }`}
                  >
                    {pageNum}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-md px-2.5 py-1 font-semibold hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right 4 Columns: Automation Overview Card */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200/90 dark:border-[#243456] bg-white dark:bg-[#0F172A] p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
            <Bot className="h-5 w-5 text-slate-600 dark:text-slate-300" />
            <span>Automation Overview</span>
          </div>

          {/* Interactive Automation Status Pill Bar */}
          <div
            className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
              isAutomationOn
                ? "bg-[#ECFDF5] border-emerald-200/80 dark:bg-emerald-950/30 dark:border-emerald-700/40"
                : "bg-slate-100 border-slate-200 dark:bg-slate-800/60 dark:border-slate-700"
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
              <span
                className={`h-2 w-2 rounded-full ${
                  isAutomationOn ? "bg-emerald-500" : "bg-slate-400"
                }`}
              />
              <span>Automation Status: {isAutomationOn ? "ON" : "OFF"}</span>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={isAutomationOn}
              disabled={togglingAuto}
              onClick={() => void handleToggleAutomation()}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                isAutomationOn ? "bg-emerald-500" : "bg-slate-400"
              }`}
            >
              <span
                className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform ${
                  isAutomationOn ? "translate-x-5.5" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          {/* Clean Key-Value Metric Rows */}
          <div className="divide-y divide-slate-100 dark:divide-[#243456] text-xs">
            <div className="flex items-center justify-between py-2.5">
              <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300 font-medium">
                <Clock className="h-4 w-4 text-slate-400" /> Next Run:
              </span>
              <span className="font-bold text-slate-900 dark:text-white">
                {data?.automationOverview.nextRunDisplay || "06:00 AM"}
              </span>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300 font-medium">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Last Run:
              </span>
              <span className="font-bold text-slate-900 dark:text-white">
                {data?.automationOverview.lastRunDisplay || "—"}
              </span>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300 font-medium">
                <Users className="h-4 w-4 text-slate-400" /> Students Eligible:
              </span>
              <span className="font-extrabold text-slate-900 dark:text-white">
                {data?.automationOverview.studentsEligible ?? 0}
              </span>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300 font-medium">
                <UserCheck className="h-4 w-4 text-slate-400" /> Staff Eligible:
              </span>
              <span className="font-extrabold text-slate-900 dark:text-white">
                {data?.automationOverview.staffEligible ?? 0}
              </span>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300 font-medium">
                <Mail className="h-4 w-4 text-slate-400" /> Messages Queued:
              </span>
              <span className="font-extrabold text-slate-900 dark:text-white">
                {data?.automationOverview.messagesQueued ?? 0}
              </span>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300 font-medium">
                <Send className="h-4 w-4 text-slate-400" /> Messages Sent Today:
              </span>
              <span className="font-extrabold text-slate-900 dark:text-white">
                {data?.automationOverview.messagesSent ?? 0}
              </span>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300 font-medium">
                <AlertTriangle className="h-4 w-4 text-rose-500" /> Failed Messages:
              </span>
              <span className="font-extrabold text-rose-600">
                {data?.automationOverview.messagesFailed ?? 0}
              </span>
            </div>
          </div>

          <div className="flex justify-center pt-1">
            <Link
              href="/birthday/scheduler"
              title="Manage Automation"
              className="uiverse-pill-btn bg-[#2563EB] hover:bg-[#1D4ED8] text-xs font-extrabold text-white"
            >
              <span className="uiverse-pill-icon">
                <Settings className="h-4 w-4" />
              </span>
              <span className="uiverse-pill-label">Manage Automation</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Live Preview Modal */}
      {previewTarget && (
        <BirthdayPreviewModal
          isOpen={Boolean(previewTarget)}
          onClose={() => setPreviewTarget(null)}
          recipientType={previewTarget.recipientType}
          recipientId={previewTarget.id}
          recipientName={previewTarget.name}
          templateId={previewTarget.templateId}
          customMessage={previewTarget.messageText}
          onWishSent={() => void fetchDashboard()}
        />
      )}
    </div>
  );
};
