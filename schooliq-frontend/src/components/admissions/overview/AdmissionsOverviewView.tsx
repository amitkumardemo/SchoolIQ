"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Users,
  UserPlus,
  FileSpreadsheet,
  Clock,
  CheckCircle2,
  TrendingUp,
  AlertCircle,
  HelpCircle,
  ArrowRight,
  PhoneCall,
  Calendar,
  Sparkles,
  Kanban,
  RefreshCw,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { AdmissionsNav } from "@/components/admissions/AdmissionsNav";
import {
  AdmissionsOverviewPayload,
  apiFetchAdmissionsOverview,
} from "@/services/admissionsApiService";

export const AdmissionsOverviewView: React.FC = () => {
  const [data, setData] = useState<AdmissionsOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const res = await apiFetchAdmissionsOverview();
    if (!res.success || !res.data) {
      setErrorMsg(res.error || "Unable to fetch admissions overview from backend.");
      setLoading(false);
      return;
    }
    setData(res.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void loadOverview();
    });
    const refreshHandler = () => void loadOverview();
    window.addEventListener("schooliq_enquiries_updated", refreshHandler);
    window.addEventListener("schooliq_applications_updated", refreshHandler);
    window.addEventListener("schooliq_session_updated", refreshHandler);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("schooliq_enquiries_updated", refreshHandler);
      window.removeEventListener("schooliq_applications_updated", refreshHandler);
      window.removeEventListener("schooliq_session_updated", refreshHandler);
    };
  }, [loadOverview]);

  const metrics = data?.metrics;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admissions"
        actions={
          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={loadOverview}
              leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />}
            >
              Refresh
            </Button>
            <Button
              variant="teal"
              size="sm"
              href="/admissions/enquiries/new"
              iconOnly
              tooltip="New Enquiry"
              icon={<UserPlus className="h-4 w-4" />}
            />
            <Button
              variant="secondary"
              size="sm"
              href="/admissions/applications/new"
              iconOnly
              tooltip="New Application"
              icon={<FileSpreadsheet className="h-4 w-4" />}
            />
          </div>
        }
      />

      <AdmissionsNav />

      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-rose-800 text-xs">
            <AlertCircle className="h-5 w-5 text-rose-600 shrink-0" />
            <span>
              <strong>Failed to load admissions data:</strong> {errorMsg}
            </span>
          </div>
          <Button variant="outline" size="sm" onClick={loadOverview}>
            Retry
          </Button>
        </div>
      )}

      {/* KPI Grid */}
      {loading && !data ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-22 rounded-2xl bg-white border border-slate-100 animate-pulse p-3.5"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
          <div className="rounded-2xl border border-slate-100 bg-white p-3.5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Total Enquiries
              </span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                <HelpCircle className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-xl font-extrabold text-slate-900">
              {metrics?.totalEnquiries ?? 0}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-white p-3.5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                New (7 Days)
              </span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-50 text-[#00BFA6]">
                <UserPlus className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-xl font-extrabold text-slate-900">
              {metrics?.newEnquiries ?? 0}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-white p-3.5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Applications
              </span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <FileSpreadsheet className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-xl font-extrabold text-slate-900">
              {metrics?.applicationsReceived ?? 0}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-white p-3.5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Under Review
              </span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <Clock className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-xl font-extrabold text-slate-900">
              {metrics?.applicationsUnderReview ?? 0}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-white p-3.5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Approved
              </span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-50 text-[#00BFA6]">
                <CheckCircle2 className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-xl font-extrabold text-slate-900">
              {metrics?.approvedApplications ?? 0}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-white p-3.5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Enrolled SIS
              </span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <Users className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-xl font-extrabold text-emerald-700">
              {metrics?.confirmedAdmissions ?? 0}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-white p-3.5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Conversion
              </span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-50 text-purple-600">
                <TrendingUp className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-xl font-extrabold text-slate-900">
              {metrics?.conversionRate ?? 0}%
            </p>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-white p-3.5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Follow-ups
              </span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                <PhoneCall className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-xl font-extrabold text-slate-900">
              {metrics?.pendingFollowUps ?? 0}
            </p>
          </div>
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8">
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="text-sm font-bold text-slate-900">
                6-Month Intake Velocity (Real DB Trends)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!data || data.trends.every((t) => t.enquiries === 0 && t.applications === 0) ? (
                <div className="h-64 flex flex-col items-center justify-center text-xs text-slate-400">
                  <Sparkles className="h-8 w-8 text-slate-300 mb-2" />
                  No enquiries or applications recorded yet. Create your first enquiry to populate live trends.
                </div>
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.trends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "#64748B" }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "#64748B" }} allowDecimals={false} />
                      <Tooltip />
                      <Area type="monotone" dataKey="enquiries" name="Enquiries" stroke="#2563EB" fill="#2563EB20" strokeWidth={2} />
                      <Area type="monotone" dataKey="applications" name="Applications" stroke="#00BFA6" fill="#00BFA620" strokeWidth={2} />
                      <Area type="monotone" dataKey="admissions" name="Enrolled SIS" stroke="#10B981" fill="#10B98120" strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-4">
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="text-sm font-bold text-slate-900">
                Lead Source Breakdown
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!data || data.sourceDistribution.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-xs text-slate-400 text-center">
                  No enquiry lead sources logged yet.
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={data.sourceDistribution}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={45}
                          outerRadius={70}
                          paddingAngle={3}
                        >
                          {data.sourceDistribution.map((entry, idx) => (
                            <Cell key={idx} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-1.5">
                    {data.sourceDistribution.map((src) => (
                      <div key={src.name} className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-2 text-slate-600">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: src.color }} />
                          {src.name}
                        </span>
                        <span className="font-bold text-slate-900">{src.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Pipeline Stages + Recent Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4">
          <Card className="h-full">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Kanban className="h-4 w-4 text-[#2563EB]" />
                Stage Funnel
              </CardTitle>
              <Link href="/admissions/pipeline" className="text-xs font-bold text-[#2563EB] hover:underline">
                Open Board →
              </Link>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {(data?.applicationStageCounts || []).map((st) => (
                <div key={st.stage} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs">
                  <span className="font-medium text-slate-700">{st.stage}</span>
                  <span className="font-mono font-bold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-900">
                    {st.count}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-4">
          <Card className="h-full">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-bold text-slate-900">Recent Enquiries</CardTitle>
              <Link href="/admissions/enquiries" className="text-xs font-bold text-[#2563EB] hover:underline">
                View All <ArrowRight className="inline h-3 w-3" />
              </Link>
            </CardHeader>
            <CardContent>
              {!data || data.recentEnquiries.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  No enquiries found. Click &ldquo;New Enquiry&rdquo; to register your first prospect.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.recentEnquiries.map((enq) => (
                    <Link
                      key={enq.id}
                      href={`/admissions/enquiries/${enq.id}`}
                      className="py-2.5 flex items-center justify-between hover:bg-slate-50 px-2 rounded-lg transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">{enq.studentName}</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {enq.interestedClass} • {enq.parentName}
                        </p>
                      </div>
                      <StatusBadge variant="info">{enq.enquiryNumber}</StatusBadge>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-4">
          <Card className="h-full">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Calendar className="h-4 w-4 text-amber-500" />
                Upcoming Follow-ups
              </CardTitle>
              <Link href="/admissions/follow-ups" className="text-xs font-bold text-[#2563EB] hover:underline">
                View Schedule →
              </Link>
            </CardHeader>
            <CardContent>
              {!data || data.upcomingFollowUps.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  No follow-ups scheduled yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.upcomingFollowUps.map((f) => (
                    <div key={f.id} className="py-2.5 flex items-center justify-between px-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">{f.studentName || f.enquiryNumber}</p>
                        <p className="text-[11px] text-slate-500">
                          {f.date} at {f.time} • {f.assignedCounsellor}
                        </p>
                      </div>
                      <StatusBadge variant={f.status === "overdue" ? "danger" : "warning"}>
                        {f.status}
                      </StatusBadge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
