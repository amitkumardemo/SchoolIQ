"use client";

import React, { useEffect, useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { CheckCircle2, Save, ShieldCheck } from "lucide-react";
import { useToast } from "@/components/ui/Toast";

interface SchoolRow {
  id: string;
  name: string;
  schoolCode: string;
}

interface SubmoduleDef {
  key: string;
  label: string;
  path: string;
}

export default function MasterReportCardControlPage() {
  const { success, error } = useToast();
  const [schools, setSchools] = useState<SchoolRow[]>([]);
  const [selectedSchool, setSelectedSchool] = useState("");
  const [submodules, setSubmodules] = useState<SubmoduleDef[]>([]);
  const [allowed, setAllowed] = useState<string[]>([]);
  const [holdIfDue, setHoldIfDue] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/master/schools", { credentials: "include" }).then((r) => (r.ok ? r.json() : [])),
      fetch("/api/master/report-card-control/submodules", { credentials: "include" }).then((r) => (r.ok ? r.json() : { submodules: [] })),
    ])
      .then(([schoolData, subData]) => {
        const list = Array.isArray(schoolData?.schools) ? schoolData.schools : Array.isArray(schoolData) ? schoolData : [];
        setSchools(list);
        if (list[0]?.id) setSelectedSchool(list[0].id);
        setSubmodules(Array.isArray(subData?.submodules) ? subData.submodules : []);
      })
      .catch(() => null);
  }, []);

  useEffect(() => {
    if (!selectedSchool) return;
    fetch(`/api/master/report-card-control/schools/${selectedSchool}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.control) {
          setAllowed(Array.isArray(d.control.allowedSubmodules) ? d.control.allowedSubmodules : []);
          setHoldIfDue(Boolean(d.control.holdReportCardIfFeePending));
        }
      })
      .catch(() => null);
  }, [selectedSchool]);

  const toggleSub = (key: string) => {
    setAllowed((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const handleSave = async () => {
    if (!selectedSchool) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/master/report-card-control/schools/${selectedSchool}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          allowedSubmodules: allowed,
          holdReportCardIfFeePending: holdIfDue,
        }),
      });
      if (!res.ok) throw new Error("Failed to save school report card permissions.");
      success("School-wise Report Card submodule permissions updated!");
    } catch (e) {
      error(e instanceof Error ? e.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-5 pb-10">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#0B1E47] to-[#1D4ED8] p-5 text-white shadow-lg">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-8 w-8 text-sky-300" />
            <div>
              <h1 className="text-xl font-extrabold">Master Admin — Report Card Control Center</h1>
              <p className="text-xs text-sky-100">School-wise submodule licensing &amp; policy controls across all 19 modules</p>
            </div>
          </div>
          <select
            value={selectedSchool}
            onChange={(e) => setSelectedSchool(e.target.value)}
            className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-slate-900 outline-none"
          >
            {schools.map((s) => (
              <option key={s.id} value={s.id}>{s.name} ({s.schoolCode})</option>
            ))}
          </select>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-extrabold">Assigned Submodules ({allowed.length}/{submodules.length})</h2>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold">
              <input type="checkbox" checked={holdIfDue} onChange={(e) => setHoldIfDue(e.target.checked)} className="h-4 w-4 accent-blue-600" />
              Hold Final Report Card if Fee Pending
            </label>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {submodules.map((sub) => {
              const on = allowed.includes(sub.key);
              return (
                <button
                  key={sub.key}
                  type="button"
                  onClick={() => toggleSub(sub.key)}
                  className={`no-btn-anim flex items-center justify-between rounded-xl border p-3 text-left text-xs font-bold transition ${
                    on
                      ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200"
                      : "border-slate-200 bg-slate-50 text-slate-500 dark:border-[#243456] dark:bg-[#0D1628]"
                  }`}
                >
                  <span>{sub.label}</span>
                  <CheckCircle2 className={`h-4 w-4 ${on ? "text-emerald-600" : "text-slate-300"}`} />
                </button>
              );
            })}
          </div>
          <div className="mt-5 flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save School Control"}
            </button>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
