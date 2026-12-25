"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Building2,
  Search,
  Plus,
  Sliders,
  MoreVertical,
  Copy,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SchoolTenant } from "@/types/masterAdmin";
import {
  getMasterSchools,
  syncSchoolsFromDb,
  updateSchoolProfileRemote,
} from "@/services/masterAdminStore";
import { SchoolLogoAvatar } from "@/components/common/SchoolLogoAvatar";
import { getAppBaseUrl } from "@/lib/utils";

export const SchoolManagementView: React.FC = () => {
  const [schools, setSchools] = useState<SchoolTenant[]>(() => {
    return typeof window !== "undefined" ? getMasterSchools() : [];
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [boardFilter, setBoardFilter] = useState<string>("All");
  const [planFilter, setPlanFilter] = useState<string>("All");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadData = useCallback(() => {
    setSchools(getMasterSchools());
    syncSchoolsFromDb().then((synced) => {
      setSchools(synced);
    });
  }, []);

  useEffect(() => {
    void syncSchoolsFromDb().then((synced) => {
      setSchools(synced);
    });
    const handleUpdate = () => setSchools(getMasterSchools());
    window.addEventListener("schooliq_tenants_updated", handleUpdate);
    return () => window.removeEventListener("schooliq_tenants_updated", handleUpdate);
  }, []);

  const filteredSchools = useMemo(() => {
    return schools.filter((s) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        s.name.toLowerCase().includes(q) ||
        s.schoolCode.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.principalName?.toLowerCase().includes(q) ||
        s.adminUsername.toLowerCase().includes(q);

      const matchesStatus = statusFilter === "All" || s.status === statusFilter;
      const matchesBoard = boardFilter === "All" || s.board === boardFilter;
      const matchesPlan = planFilter === "All" || s.plan === planFilter;

      return matchesSearch && matchesStatus && matchesBoard && matchesPlan;
    });
  }, [schools, searchQuery, statusFilter, boardFilter, planFilter]);

  const handleCopyCredentials = (s: SchoolTenant) => {
    const text = `*Official SchoolIQ ERP Credentials:*\n🏫 School: ${s.name}\n🔑 School Code: ${s.schoolCode}\n🌐 Portal Login URL: ${getAppBaseUrl()}/portal/${encodeURIComponent(s.schoolCode)}\n👤 Username: ${s.adminUsername}\n🔒 Password: ${s.adminPasswordPreview}\n📦 Active Modules: ${s.enabledModules.length} Modules`;
    navigator.clipboard.writeText(text);
    setCopiedId(s.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleStatusToggle = async (school: SchoolTenant) => {
    const nextStatus = school.status === "Active" ? "Suspended" : "Active";
    const ok = window.confirm(
      `${nextStatus === "Suspended" ? "Suspend" : "Activate"} "${school.name}" (${school.schoolCode})?`
    );
    if (!ok) return;
    const res = await updateSchoolProfileRemote(school.id, { status: nextStatus });
    if (!res.success) {
      alert(res.error || "Failed to update school status.");
      return;
    }
    loadData();
  };

  return (
    <div className="space-y-5 pb-16">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-200/60 text-blue-600 flex items-center justify-center font-bold">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                School Management Directory
              </h1>
              <span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-wider rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                {schools.length} Registered Tenants
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Multi-tenant school profiles, campus branches, affiliation status, and licensing controls.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/master-admin/allocation">
            <Button variant="outline" size="sm" className="text-xs h-8.5 font-semibold">
              <Sliders className="w-3.5 h-3.5 mr-1 text-slate-500" />
              Module Allocation Matrix
            </Button>
          </Link>
          <Link href="/master-admin/schools/register">
            <Button size="sm" className="text-xs h-8.5 bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-xs">
              <Plus className="w-4 h-4 mr-1" />
              Register New School
            </Button>
          </Link>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <Card className="border border-slate-200/80 bg-white shadow-xs p-3.5 rounded-2xl">
        <div className="flex flex-col lg:flex-row items-center justify-between gap-3">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by school name, tenant code, city, or principal..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs border border-slate-200 rounded-xl px-3 py-2 font-medium bg-white"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Trial">Trial</option>
              <option value="Suspended">Suspended</option>
            </select>

            <select
              value={boardFilter}
              onChange={(e) => setBoardFilter(e.target.value)}
              className="text-xs border border-slate-200 rounded-xl px-3 py-2 font-medium bg-white"
            >
              <option value="All">All Boards</option>
              <option value="CBSE">CBSE Board</option>
              <option value="ICSE">ICSE Board</option>
              <option value="IB">IB / Cambridge</option>
              <option value="State Board">State Board</option>
            </select>

            <select
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value)}
              className="text-xs border border-slate-200 rounded-xl px-3 py-2 font-medium bg-white"
            >
              <option value="All">All Plans</option>
              <option value="Enterprise">Enterprise</option>
              <option value="Standard">Standard</option>
              <option value="Starter">Starter</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Schools Table */}
      <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-bold text-[10px]">
              <tr>
                <th className="py-3 px-4">School / Tenant Identity</th>
                <th className="py-3 px-4">Affiliation &amp; Campus</th>
                <th className="py-3 px-4">Plan &amp; Capacity</th>
                <th className="py-3 px-4">Allocated Modules</th>
                <th className="py-3 px-4">Admin Login Credentials</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSchools.map((school) => {
                return (
                  <tr key={school.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <Link
                        href={`/master-admin/schools/${encodeURIComponent(school.id)}`}
                        className="flex items-center gap-2.5 group"
                      >
                        <SchoolLogoAvatar
                          logoUrl={school.branding?.logoUrl}
                          name={school.name}
                          sizeClass="w-9 h-9"
                        />
                        <div>
                          <div className="font-bold text-slate-900 text-xs group-hover:text-blue-600 transition-colors">
                            {school.name}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="font-mono text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded border border-blue-200">
                              {school.schoolCode}
                            </span>
                            {school.udiseNumber && (
                              <span className="text-[10px] text-slate-400">
                                UDISE: {school.udiseNumber}
                              </span>
                            )}
                          </div>
                        </div>
                      </Link>
                    </td>

                    <td className="py-3.5 px-4 text-slate-600">
                      <div className="font-semibold text-slate-800">{school.board}</div>
                      <div className="text-[11px] text-slate-400">
                        {school.city}, {school.state}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                        {school.plan} Plan
                      </span>
                      <div className="text-[11px] text-slate-500 mt-1">
                        {school.currentStudentCount} / {school.studentCapacity} Enrolled
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
                          {school.enabledModules.length} Modules Active
                        </span>
                        <Link
                          href={`/master-admin/allocation?school=${school.schoolCode}`}
                          className="text-[10px] font-bold text-blue-600 hover:underline"
                        >
                          Edit
                        </Link>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-mono text-[11px] text-slate-800 font-medium">
                        {school.adminUsername}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-[10px] text-slate-400 font-medium">
                          Hashed in PostgreSQL
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCredentials(school)}
                          title="Copy Portal Details"
                          className="text-slate-400 hover:text-blue-600 transition-colors cursor-pointer"
                        >
                          {copiedId === school.id ? (
                            <span className="text-[10px] text-emerald-600 font-bold">
                              Copied!
                            </span>
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${school.status === "Active"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : school.status === "Trial"
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : "bg-rose-50 text-rose-700 border-rose-200"
                          }`}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-current" />
                        {school.status}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link href={`/master-admin/schools/${encodeURIComponent(school.id)}`}>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs font-semibold text-slate-600 hover:text-blue-700"
                          >
                            Manage
                          </Button>
                        </Link>
                        <button
                          onClick={() => handleStatusToggle(school)}
                          title={school.status === "Active" ? "Suspend Tenant" : "Activate Tenant"}
                          className="text-xs text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};