"use client";

import React, { useState, useEffect, useCallback } from "react";
import { AlertCircle, Download, RefreshCw } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { AdmissionsNav } from "@/components/admissions/AdmissionsNav";
import {
  AdmissionsReportsPayload,
  apiFetchAdmissionsReports,
} from "@/services/admissionsApiService";

export const AdmissionReportsView: React.FC = () => {
  const [data, setData] = useState<AdmissionsReportsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const res = await apiFetchAdmissionsReports();
    if (!res.success || !res.data) {
      setErrorMsg(res.error || "Unable to load admissions reports.");
      setLoading(false);
      return;
    }
    setData(res.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void loadReports();
    });
    return () => cancelAnimationFrame(raf);
  }, [loadReports]);

  const handleExportCsv = () => {
    if (!data) return;
    const rows = [
      ["Class", "SanctionedCapacity", "Enquiries", "Applications", "Enrolled"],
      ...data.classCapacity.map((c) => [
        c.className,
        String(c.capacity),
        String(c.enquiries),
        String(c.applications),
        String(c.enrolled),
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `admissions-report-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admission Reports"
        subtitle="Live grade-wise seat utilization and counsellor conversion metrics from PostgreSQL"
        breadcrumbs={[
          { label: "Admissions CRM", href: "/admissions/overview" },
          { label: "Reports & Analytics" },
        ]}
        actions={
          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={loadReports}
              leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />}
            >
              Refresh
            </Button>
            <Button
              variant="teal"
              size="sm"
              iconOnly
              tooltip="Export CSV Report"
              icon={<Download className="h-4 w-4" />}
              onClick={handleExportCsv}
              disabled={!data || data.classCapacity.length === 0}
            />
          </div>
        }
      />

      <AdmissionsNav />

      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-center justify-between">
          <span className="flex items-center gap-2 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 text-rose-600" />
            {errorMsg}
          </span>
          <Button variant="outline" size="sm" onClick={loadReports}>
            Retry
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8">
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="text-sm font-bold text-slate-900">
                Grade-Wise Capacity &amp; Seat Utilization
              </CardTitle>
              <p className="text-xs text-slate-500">
                Sanctioned seats vs live enquiries, submitted applications, and enrolled students
              </p>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="h-72 rounded-xl bg-slate-50 animate-pulse" />
              ) : !data || data.classCapacity.length === 0 ? (
                <div className="h-72 flex items-center justify-center text-xs text-slate-400">
                  No class-level enquiries, applications, or sections recorded yet.
                </div>
              ) : (
                <div className="h-80 w-full pt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.classCapacity} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis dataKey="className" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "#64748B" }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "#64748B" }} allowDecimals={false} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="capacity" name="Capacity" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="enquiries" name="Enquiries" fill="#2563EB" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="applications" name="Applications" fill="#0EA5E9" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="enrolled" name="Enrolled SIS" fill="#00BFA6" radius={[4, 4, 0, 0]} />
                    </BarChart>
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
                Counsellor Conversion Metrics
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="h-72 rounded-xl bg-slate-50 animate-pulse" />
              ) : !data || data.counsellorPerformance.length === 0 ? (
                <div className="h-72 flex items-center justify-center text-xs text-slate-400 text-center">
                  No counsellor enquiry assignments logged yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {data.counsellorPerformance.map((c) => (
                    <div
                      key={c.name}
                      className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900">{c.name}</span>
                        <span className="text-xs font-bold text-[#00BFA6]">
                          {c.conversionRate}% Conv.
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>Total: {c.totalEnquiries}</span>
                        <span>Admitted: {c.converted}</span>
                        <span>Active: {c.pending}</span>
                      </div>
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
