"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Building2, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { SchoolTenant } from "@/types/masterAdmin";
import { getMasterSchools, syncSchoolsFromDb } from "@/services/masterAdminStore";
import { ManageSchoolPanel } from "@/components/master-admin/ManageSchoolModal";

export const SchoolDetailPageView: React.FC<{ schoolId: string }> = ({
  schoolId,
}) => {
  const [school, setSchool] = useState<SchoolTenant | null>(() => {
    if (typeof window === "undefined") return null;
    return (
      getMasterSchools().find(
        (s) => s.id === schoolId || s.schoolCode === schoolId
      ) || null
    );
  });
  const [loading, setLoading] = useState(true);

  const loadSchool = useCallback(async () => {
    setLoading(true);
    try {
      const list = await syncSchoolsFromDb();
      const found =
        list.find((s) => s.id === schoolId || s.schoolCode === schoolId) || null;
      setSchool(found);
    } finally {
      setLoading(false);
    }
  }, [schoolId]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void loadSchool();
    });
    return () => cancelAnimationFrame(id);
  }, [loadSchool]);

  return (
    <div className="space-y-5 max-w-6xl mx-auto pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#0F172A] p-4 rounded-2xl border border-slate-200/80 dark:border-[#1E2B45] shadow-xs">
        <div>
          <Link
            href="/master-admin/schools"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-800 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to School Directory
          </Link>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-2">
            <Building2 className="h-5 w-5 text-blue-600" />
            <span>{school ? school.name : "School Management"}</span>
          </h1>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void loadSchool()}
          className="text-xs h-8"
        >
          <RefreshCw className={`h-3.5 w-3.5 mr-1 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {loading && !school ? (
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200/80 rounded-2xl p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
          Loading school profile...
        </div>
      ) : !school ? (
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200/80 rounded-2xl p-12 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-700">
            School tenant not found.
          </p>
          <Link href="/master-admin/schools">
            <Button size="sm" variant="outline">
              Return to Directory
            </Button>
          </Link>
        </div>
      ) : (
        <ManageSchoolPanel school={school} onUpdated={() => void loadSchool()} />
      )}
    </div>
  );
};
