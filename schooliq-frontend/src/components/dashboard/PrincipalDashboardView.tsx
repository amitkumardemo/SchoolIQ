"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { AlertCircle, RefreshCw, Camera, Upload, ClipboardCheck, ArrowRight } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { AdmissionEnquiryChart } from "@/components/dashboard/AdmissionEnquiryChart";
import { FeeCollectionChart } from "@/components/dashboard/FeeCollectionChart";
import {
  SmartShortcutsCard,
  DashboardGatePassSummary,
  DashboardAttendancePulse,
  DashboardPendingApprovals,
  DashboardExamPulse,
} from "@/components/dashboard/SmartShortcutsCard";
import { GatePassMonitorCard } from "@/components/dashboard/GatePassMonitorCard";
import { AttendancePulseCard } from "@/components/dashboard/AttendancePulseCard";
import { BusTrackingCard } from "@/components/dashboard/BusTrackingCard";
import { RecentActivitiesCard } from "@/components/dashboard/RecentActivitiesCard";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  AdmissionDataPoint,
  FeeCollectionDataPoint,
  BusTrackingItem,
  RecentActivityItem,
} from "@/types/dashboard";
import { getActiveAuthSession } from "@/services/masterAdminStore";
import { getRolePolicy, normalizeRole } from "@/lib/rbac";

interface SchoolDashboardOverviewResponse {
  success: boolean;
  tenantId: string;
  kpis: {
    totalStudents: number;
    totalTeachers: number;
    newEnquiries: number;
    applicationsCount: number;
    todayAttendancePercent: number | null;
    hasAttendanceRecordsToday: boolean;
    feeCollectionMtdInr: number | null;
    pendingDuesInr: number | null;
    hasFinanceLedger: boolean;
  };
  gatePassSummary?: DashboardGatePassSummary;
  attendancePulse?: DashboardAttendancePulse;
  pendingApprovals?: DashboardPendingApprovals;
  examPulse?: DashboardExamPulse;
  admissionTrend: AdmissionDataPoint[];
  feeCollectionData: FeeCollectionDataPoint[];
  busFleet: BusTrackingItem[];
  recentActivities: RecentActivityItem[];
}

export const PrincipalDashboardView: React.FC = () => {
  const [overview, setOverview] =
    useState<SchoolDashboardOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [unauthorized, setUnauthorized] = useState(false);
  const [activeRole, setActiveRole] = useState<string | undefined>(undefined);
  const [enabledModules, setEnabledModules] = useState<string[]>([]);

  const fetchOverview = useCallback(async () => {
    setApiError(null);
    setUnauthorized(false);
    try {
      const res = await fetch("/api/school/dashboard/overview", {
        cache: "no-store",
      });
      if (res.status === 401 || res.status === 403) {
        setUnauthorized(true);
        setLoading(false);
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setApiError(
          data?.message ||
            data?.error ||
            `Dashboard API failed (HTTP ${res.status}).`
        );
        setLoading(false);
        return;
      }
      setOverview(data as SchoolDashboardOverviewResponse);
    } catch (err: unknown) {
      setApiError(
        err instanceof Error
          ? err.message
          : "Unable to connect to SchoolIQ backend server."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const syncSessionContext = () => {
      const session = getActiveAuthSession();
      setActiveRole(session?.user?.role);
      setEnabledModules((session?.tenant?.enabledModules || []) as string[]);
    };

    const timer = setTimeout(() => {
      if (!active) return;
      syncSessionContext();
      void fetchOverview();
    }, 0);

    window.addEventListener("schooliq_session_updated", syncSessionContext);
    return () => {
      active = false;
      clearTimeout(timer);
      window.removeEventListener("schooliq_session_updated", syncSessionContext);
    };
  }, [fetchOverview]);

  const k = overview?.kpis;
  const kpiCards = k
    ? [
        {
          id: "total-students",
          title: "Total Students",
          value: k.totalStudents.toLocaleString("en-IN"),
          trend: k.totalStudents === 0 ? "No records" : "Live DB",
          trendDirection: (k.totalStudents === 0 ? "neutral" : "up") as
            | "up"
            | "down"
            | "neutral",
          iconName: "Users",
          accentColor: "#2563EB",
          waveColors: ["#93C5FD", "#60A5FA", "#3B82F6"] as [
            string,
            string,
            string,
          ],
        },
        {
          id: "total-teachers",
          title: "Total Faculty",
          value: k.totalTeachers.toLocaleString("en-IN"),
          trend: k.totalTeachers === 0 ? "No records" : "Active DB",
          trendDirection: (k.totalTeachers === 0 ? "neutral" : "up") as
            | "up"
            | "down"
            | "neutral",
          iconName: "GraduationCap",
          accentColor: "#0D9488",
          waveColors: ["#99F6E4", "#5EEAD4", "#14B8A6"] as [
            string,
            string,
            string,
          ],
        },
        {
          id: "new-enquiries",
          title: "Admission Enquiries",
          value: k.newEnquiries.toLocaleString("en-IN"),
          trend: `${k.applicationsCount} apps`,
          trendDirection: (k.newEnquiries === 0 ? "neutral" : "up") as
            | "up"
            | "down"
            | "neutral",
          iconName: "UserPlus",
          accentColor: "#6366F1",
          waveColors: ["#C4B5FD", "#A78BFA", "#818CF8"] as [
            string,
            string,
            string,
          ],
        },
        {
          id: "today-attendance",
          title: "Today's Attendance",
          value:
            k.hasAttendanceRecordsToday && k.todayAttendancePercent !== null
              ? `${k.todayAttendancePercent}%`
              : "N/A",
          trend: k.hasAttendanceRecordsToday ? "Recorded" : "Not marked",
          trendDirection: (k.hasAttendanceRecordsToday ? "up" : "neutral") as
            | "up"
            | "down"
            | "neutral",
          iconName: "ClipboardCheck",
          accentColor: "#059669",
          waveColors: ["#A7F3D0", "#6EE7B7", "#10B981"] as [
            string,
            string,
            string,
          ],
        },
        {
          id: "fee-collection",
          title: "Fee Collection (MTD)",
          value:
            k.hasFinanceLedger && k.feeCollectionMtdInr !== null
              ? `₹${k.feeCollectionMtdInr.toLocaleString("en-IN")}`
              : "Unavailable",
          trend: k.hasFinanceLedger ? "Recorded" : "Ledger Pending",
          trendDirection: (k.hasFinanceLedger ? "up" : "neutral") as
            | "up"
            | "down"
            | "neutral",
          iconName: "IndianRupee",
          accentColor: "#D97706",
          waveColors: ["#FDE68A", "#FCD34D", "#F59E0B"] as [
            string,
            string,
            string,
          ],
        },
        {
          id: "pending-dues",
          title: "Pending Dues",
          value:
            k.hasFinanceLedger && k.pendingDuesInr !== null
              ? `₹${k.pendingDuesInr.toLocaleString("en-IN")}`
              : "Unavailable",
          trend: k.hasFinanceLedger ? "Tracked" : "Ledger Pending",
          trendDirection: "neutral" as const,
          iconName: "AlertTriangle",
          accentColor: "#DC2626",
          waveColors: ["#FECDD3", "#FDA4AF", "#F43F5E"] as [
            string,
            string,
            string,
          ],
        },
      ]
    : [];

  const rolePolicy = getRolePolicy(activeRole);
  const visibleKpiCards = kpiCards.filter((c) =>
    rolePolicy.visibleKpiIds.includes(c.id)
  );

  const canShowAdmissions =
    rolePolicy.canViewAdmissions && enabledModules.includes("admissions");
  const canShowFinance =
    rolePolicy.canViewFinance && enabledModules.includes("finance");
  const canShowTransport =
    rolePolicy.canViewTransport &&
    enabledModules.includes("transport") &&
    (overview?.busFleet?.length ?? 0) > 0;

  const shortcutColSpan =
    canShowAdmissions && canShowFinance
      ? "lg:col-span-3"
      : canShowAdmissions || canShowFinance
        ? "lg:col-span-7"
        : "lg:col-span-12";

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <DashboardHeader />

        {unauthorized ? (
          <Card className="p-6 border border-amber-200 bg-amber-50 text-xs text-amber-900 flex items-center justify-between gap-3">
            <span>
              Your session is not authorized for this school dashboard. Please sign in again.
            </span>
            <Link href="/">
              <Button size="sm" className="text-xs h-8">
                Sign In
              </Button>
            </Link>
          </Card>
        ) : apiError ? (
          <Card className="p-4 border border-rose-200 bg-rose-50 text-xs text-rose-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span className="font-semibold">{apiError}</span>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setLoading(true);
                void fetchOverview();
              }}
              className="text-xs h-8 border-rose-300 text-rose-700"
            >
              <RefreshCw className="w-3.5 h-3.5 mr-1" />
              Retry
            </Button>
          </Card>
        ) : loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Card
                key={i}
                className="h-28 rounded-2xl bg-white border border-slate-200/80 animate-pulse"
              />
            ))}
          </div>
        ) : normalizeRole(activeRole) === "TEACHER" ? (
          <section
            aria-label="Teacher OMR Workspace"
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
          >
            <Card className="p-6 border-slate-200/80 shadow-sm flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-teal-50 text-teal-700 text-xs font-semibold">
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  Assigned Class &amp; Exam
                </div>
                <h2 className="text-lg font-bold text-slate-900">
                  OMR Duty &amp; Class Upload
                </h2>
                <p className="text-sm text-slate-600">
                  Apni assigned class ke students ki OMR sheets scan ya upload karein.
                </p>
              </div>
              <div>
                <Link href="/examination/omr-upload">
                  <Button className="w-full sm:w-auto gap-2">
                    Open Teacher Upload
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </Card>

            <Card className="p-6 border-slate-200/80 shadow-sm flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold">
                  <Camera className="h-3.5 w-3.5" />
                  Quick Scan / Upload OMR
                </div>
                <h2 className="text-lg font-bold text-slate-900">
                  Scan with Camera or Upload PDF
                </h2>
                <p className="text-sm text-slate-600">
                  Mobile camera se OMR scan karein ya PDF / image file upload karein.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <Link href="/examination/omr-scanner">
                  <Button variant="primary" className="gap-2">
                    <Camera className="h-4 w-4" />
                    OMR Scanner
                  </Button>
                </Link>
                <Link href="/examination/omr-upload">
                  <Button variant="outline" className="gap-2">
                    <Upload className="h-4 w-4" />
                    Upload PDF / Photo
                  </Button>
                </Link>
              </div>
            </Card>
          </section>
        ) : (
          <>
            {/* Live Database KPI Cards */}
            <section aria-label="Key Performance Indicators">
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-3 xl:grid-cols-6 sm:gap-3.5">
                {visibleKpiCards.map((card) => (
                  <MetricCard
                    key={card.id}
                    title={card.title}
                    value={card.value}
                    trend={card.trend}
                    trendDirection={card.trendDirection}
                    icon={card.iconName}
                    accentColor={card.accentColor}
                    waveColors={card.waveColors}
                  />
                ))}
              </div>
            </section>

            {/* Row 1: Charts & Daily Live Shortcuts */}
            <section
              aria-label="Overview Charts and Daily Shortcuts"
              className="grid grid-cols-1 lg:grid-cols-12 gap-4"
            >
              {canShowAdmissions && (
                <div className="lg:col-span-5 flex flex-col">
                  <AdmissionEnquiryChart data={overview?.admissionTrend || []} />
                </div>
              )}

              {canShowFinance && (
                <div className="lg:col-span-4 flex flex-col">
                  <FeeCollectionChart data={overview?.feeCollectionData || []} />
                </div>
              )}

              <div className={`${shortcutColSpan} flex flex-col`}>
                <SmartShortcutsCard
                  gatePassSummary={overview?.gatePassSummary}
                  attendancePulse={overview?.attendancePulse}
                  examPulse={overview?.examPulse}
                  enabledModules={enabledModules}
                  canViewFinance={rolePolicy.canViewFinance}
                />
              </div>
            </section>

            {/* Row 2: Live Gate Pass Monitor, Attendance Pulse & Activity Feed */}
            <section
              aria-label="Live Gate Pass, Attendance Pulse and Activity Feed"
              className="grid grid-cols-1 lg:grid-cols-12 gap-4"
            >
              <div className="lg:col-span-5 flex flex-col">
                <GatePassMonitorCard summary={overview?.gatePassSummary} />
              </div>

              <div className="lg:col-span-4 flex flex-col">
                <AttendancePulseCard
                  attendancePulse={overview?.attendancePulse}
                  pendingApprovals={overview?.pendingApprovals}
                  examPulse={overview?.examPulse}
                />
              </div>

              <div className="lg:col-span-3 flex flex-col">
                <RecentActivitiesCard
                  activities={overview?.recentActivities || []}
                />
              </div>
            </section>

            {canShowTransport && (
              <section aria-label="Live Bus Fleet">
                <BusTrackingCard buses={overview?.busFleet || []} />
              </section>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
};
