"use client";

import React, { useState, useEffect, useCallback } from "react";
import { BarChart3, RefreshCw, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  TenantEnrollmentChart,
  ModuleAdoptionChart,
  BoardDistributionChart,
  PlatformUsageChart,
  SchoolsByPlanChart,
  MonthlyUsagePoint,
  PlanBreakdownPoint,
  TenantEnrollmentPoint,
  ModuleAdoptionPoint,
  BoardDistributionPoint,
} from "../charts/MasterAdminCharts";

export const PlatformAnalyticsView: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [monthlyUsage, setMonthlyUsage] = useState<MonthlyUsagePoint[]>([]);
  const [schoolsByPlan, setSchoolsByPlan] = useState<PlanBreakdownPoint[]>([]);
  const [totalSchools, setTotalSchools] = useState(0);
  const [enrollments, setEnrollments] = useState<TenantEnrollmentPoint[]>([]);
  const [moduleAdoption, setModuleAdoption] = useState<ModuleAdoptionPoint[]>([]);
  const [boardDistribution, setBoardDistribution] = useState<
    BoardDistributionPoint[]
  >([]);

  const fetchAnalyticsData = useCallback(async () => {
    const [overviewRes, analyticsRes] = await Promise.all([
      fetch("/api/master/overview", { cache: "no-store" }),
      fetch("/api/master/analytics", { cache: "no-store" }),
    ]);

    const overviewJson = await overviewRes.json().catch(() => null);
    const analyticsJson = await analyticsRes.json().catch(() => null);

    if (!overviewRes.ok || !overviewJson?.success) {
      throw new Error(
        overviewJson?.message ||
          overviewJson?.error ||
          `Overview API returned HTTP ${overviewRes.status}.`
      );
    }
    if (!analyticsRes.ok || !analyticsJson?.success) {
      throw new Error(
        analyticsJson?.message ||
          analyticsJson?.error ||
          `Analytics API returned HTTP ${analyticsRes.status}.`
      );
    }

    return { overviewJson, analyticsJson };
  }, []);

  const loadAnalytics = useCallback(async () => {
    setErrorMsg(null);
    try {
      const { overviewJson, analyticsJson } = await fetchAnalyticsData();
      setMonthlyUsage(overviewJson.monthlyUsage || []);
      setSchoolsByPlan(overviewJson.schoolsByPlan || []);
      setTotalSchools(Number(analyticsJson.totalSchools || 0));
      setEnrollments(analyticsJson.tenantEnrollments || []);
      setModuleAdoption(analyticsJson.moduleAdoption || []);
      setBoardDistribution(analyticsJson.boardDistribution || []);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Network error loading analytics from backend."
      );
    } finally {
      setLoading(false);
    }
  }, [fetchAnalyticsData]);

  useEffect(() => {
    let active = true;
    fetchAnalyticsData()
      .then(({ overviewJson, analyticsJson }) => {
        if (!active) return;
        setMonthlyUsage(overviewJson.monthlyUsage || []);
        setSchoolsByPlan(overviewJson.schoolsByPlan || []);
        setTotalSchools(Number(analyticsJson.totalSchools || 0));
        setEnrollments(analyticsJson.tenantEnrollments || []);
        setModuleAdoption(analyticsJson.moduleAdoption || []);
        setBoardDistribution(analyticsJson.boardDistribution || []);
        setErrorMsg(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Network error loading analytics from backend."
        );
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchAnalyticsData]);

  return (
    <div className="space-y-5 pb-16">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-200/60 text-blue-600 flex items-center justify-center font-bold">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
              Platform Analytics
            </h1>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setLoading(true);
            void loadAnalytics();
          }}
          className="text-xs h-8.5 text-slate-700 hover:text-blue-700 font-semibold"
        >
          <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
          Refresh Data
        </Button>
      </div>

      {errorMsg && (
        <Card className="p-4 border border-rose-200 bg-rose-50 text-xs text-rose-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-semibold">{errorMsg}</span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setLoading(true);
              void loadAnalytics();
            }}
            className="text-xs h-8 border-rose-300 text-rose-700"
          >
            Retry
          </Button>
        </Card>
      )}

      {!errorMsg && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7">
            <PlatformUsageChart data={monthlyUsage} loading={loading} />
          </div>

          <div className="lg:col-span-5">
            <SchoolsByPlanChart
              data={schoolsByPlan}
              totalSchools={totalSchools}
              loading={loading}
            />
          </div>

          <div className="lg:col-span-7">
            <TenantEnrollmentChart data={enrollments} loading={loading} />
          </div>

          <div className="lg:col-span-5">
            <BoardDistributionChart
              data={boardDistribution}
              totalSchools={totalSchools}
              loading={loading}
            />
          </div>

          <div className="lg:col-span-12">
            <ModuleAdoptionChart
              data={moduleAdoption}
              totalSchools={totalSchools}
              loading={loading}
            />
          </div>
        </div>
      )}
    </div>
  );
};
