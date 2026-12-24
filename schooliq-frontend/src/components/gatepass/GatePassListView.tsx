/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Ticket,
  Plus,
  Search,
  Printer,
  CheckCircle2,
  XCircle,
  Ban,
  Eye,
  Clock,
  GraduationCap,
  Users,
  X,
  ShieldCheck,
  SlidersHorizontal,
  ArrowLeft,
  Home,
  QrCode,
  History,
  Settings,
} from "lucide-react";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { useToast } from "@/components/ui/Toast";
import { resolveMediaSrc } from "@/lib/studentMappers";
import { getActiveAuthSession } from "@/services/masterAdminStore";
import {
  OfficialGatePassPrint,
  OfficialPassPrintData,
  OfficialSchoolPrintMeta,
} from "./OfficialGatePassPrint";
import { ThermalGatePassReceipt } from "./ThermalGatePassReceipt";

interface GatePassRow extends OfficialPassPrintData {
  approvals?: Array<{
    id: string;
    action: string;
    actorName: string;
    actorRole: string;
    remarks?: string;
    createdAt: string;
  }>;
  notifications?: Array<{
    id: string;
    recipientName: string;
    status: string;
    errorMessage?: string;
    sentAt?: string;
  }>;
  createdAt: string;
}

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  PENDING_OTP: {
    label: "Pending OTP",
    cls: "bg-amber-50 text-amber-700 border-amber-200",
  },
  PENDING_APPROVAL: {
    label: "Pending",
    cls: "bg-amber-50 text-amber-700 border-amber-300",
  },
  APPROVED: {
    label: "Valid",
    cls: "bg-[#E8F9EE] text-[#13A34A] border-[#13A34A]/30",
  },
  REJECTED: {
    label: "Rejected",
    cls: "bg-rose-50 text-[#DC2626] border-rose-200",
  },
  EXPIRED: {
    label: "Expired",
    cls: "bg-rose-50 text-[#DC2626] border-rose-200",
  },
  EXIT_COMPLETED: {
    label: "Exit Completed",
    cls: "bg-[#EAF2FF] text-[#0878D1] border-[#0878D1]/30",
  },
  CANCELLED: {
    label: "Cancelled",
    cls: "bg-slate-100 text-slate-600 border-slate-200",
  },
};

export const GatePassListView: React.FC = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [school, setSchool] = useState<OfficialSchoolPrintMeta>({
    name: "Shree Ram Public School",
    affiliationBoard: "CBSE, New Delhi",
  });
  const [summary, setSummary] = useState({
    totalGenerated: 0,
    studentToday: 0,
    staffToday: 0,
    pendingCount: 0,
    approvedCount: 0,
    studentsOutsideCount: 0,
  });
  const [recentStudents, setRecentStudents] = useState<GatePassRow[]>([]);
  const [recentStaff, setRecentStaff] = useState<GatePassRow[]>([]);
  const [allPasses, setAllPasses] = useState<GatePassRow[]>([]);
  const [purposes, setPurposes] = useState<Array<{ id: string; label: string }>>([]);

  // Filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [mobileTab, setMobileTab] = useState<"STUDENT" | "STAFF">("STUDENT");
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [purposeFilter, setPurposeFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Modal state
  const [selectedPass, setSelectedPass] = useState<GatePassRow | null>(null);
  const [printMode, setPrintMode] = useState<"THERMAL" | "A4">("THERMAL");
  const [actingId, setActingId] = useState<string | null>(null);

  const session = getActiveAuthSession();
  const isGuardOnly = session?.user?.role === "GATE_OPERATOR";
  const canApprove =
    session?.user?.role === "PRINCIPAL" || session?.user?.role === "VICE_PRINCIPAL";

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: "15",
      });
      if (search.trim()) qs.set("search", search.trim());
      if (categoryFilter !== "ALL") qs.set("category", categoryFilter);
      if (statusFilter !== "ALL") qs.set("status", statusFilter);
      if (purposeFilter !== "ALL") qs.set("purpose", purposeFilter);
      if (fromDate) qs.set("fromDate", fromDate);
      if (toDate) qs.set("toDate", toDate);

      const [dashRes, listRes] = await Promise.all([
        fetch("/api/school/gatepass/dashboard", { cache: "no-store" }),
        fetch(`/api/school/gatepass?${qs.toString()}`, { cache: "no-store" }),
      ]);

      const dashJson = await dashRes.json().catch(() => ({}));
      const listJson = await listRes.json().catch(() => ({}));

      if (dashJson?.school) setSchool(dashJson.school);
      if (dashJson?.summary) setSummary(dashJson.summary);
      if (Array.isArray(dashJson?.recentStudents)) setRecentStudents(dashJson.recentStudents);
      if (Array.isArray(dashJson?.recentStaff)) setRecentStaff(dashJson.recentStaff);
      if (Array.isArray(dashJson?.purposes)) setPurposes(dashJson.purposes);

      if (Array.isArray(listJson?.passes)) setAllPasses(listJson.passes);
      if (listJson?.pagination?.totalPages) setTotalPages(listJson.pagination.totalPages);
    } catch {
      toast({ title: "Error", description: "Failed to load gate pass data.", variant: "danger" });
    } finally {
      setLoading(false);
    }
  }, [page, search, categoryFilter, statusFilter, purposeFilter, fromDate, toDate, toast]);

  useEffect(() => {
    const t = setTimeout(() => void loadData(), 250);
    return () => clearTimeout(t);
  }, [loadData]);

  const handleAction = async (
    id: string,
    action: "approve" | "reject" | "cancel",
    remarks?: string
  ) => {
    setActingId(id);
    try {
      const res = await fetch(`/api/school/gatepass/${id}/${action}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ remarks }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || `Failed to ${action} pass.`);
      }
      toast({
        title: `Pass ${action}d`,
        description: `Gate pass status updated successfully.`,
        variant: "success",
      });
      setSelectedPass(null);
      await loadData();
    } catch (err: any) {
      toast({ title: "Action Failed", description: err.message, variant: "danger" });
    } finally {
      setActingId(null);
    }
  };

  const openPassDetail = async (row: GatePassRow) => {
    setSelectedPass(row);
    try {
      const res = await fetch(`/api/school/gatepass/${row.id}`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (json?.pass) setSelectedPass(json.pass);
    } catch {
      // keep existing
    }
  };

  const renderBadge = (status: string) => {
    const cfg = STATUS_BADGE[status] || {
      label: status,
      cls: "bg-slate-100 text-slate-600 border-slate-200",
    };
    return (
      <span
        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border ${cfg.cls}`}
      >
        {status === "APPROVED" && <CheckCircle2 className="h-3 w-3" />}
        <span>{cfg.label}</span>
      </span>
    );
  };

  const logoSrc = resolveMediaSrc(school.logoUrl);
  const mobileFilteredPasses = allPasses.filter((p) => p.category === mobileTab);

  return (
    <div className="space-y-4 text-xs pb-20 md:pb-8">
      {/* ================= DESKTOP VIEW (Exact Reference Image 1) ================= */}
      <div className="hidden md:block space-y-4">
        {/* Top Navy-Teal Banner with White 4-Stat Pill Card */}
        <div className="rounded-2xl bg-gradient-to-r from-[#06345C] via-[#075985] to-[#087E91] text-white p-4 shadow-md flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {logoSrc ? (
              <img
                src={logoSrc}
                alt={school.name}
                className="h-14 w-14 rounded-xl bg-white p-1 object-contain shrink-0 shadow-sm"
              />
            ) : (
              <div className="h-14 w-14 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <ShieldCheck className="h-7 w-7 text-teal-200" />
              </div>
            )}
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight leading-tight">
                Gate Pass Generator
              </h1>
              <p className="text-xs text-sky-100 mt-0.5">
                Generate Gate Pass for Students &amp; Staff
              </p>
            </div>
          </div>

          {/* White 4 Summary Cards Pill */}
          <div className="bg-white text-[#101B36] rounded-xl px-4 py-2.5 shadow-sm grid grid-cols-4 gap-5 shrink-0">
            {[
              {
                label: "Total Gate Pass Generated",
                val: summary.totalGenerated.toLocaleString(),
                icon: Ticket,
              },
              {
                label: "Student Today",
                val: summary.studentToday,
                icon: GraduationCap,
              },
              {
                label: "Staff Today",
                val: summary.staffToday,
                icon: Users,
              },
              {
                label: "Pending",
                val: summary.pendingCount,
                icon: Clock,
              },
            ].map((s, idx) => {
              const Icon = s.icon;
              return (
                <div
                  key={s.label}
                  className={`flex items-center gap-2.5 ${
                    idx > 0 ? "border-l border-slate-200 pl-4" : ""
                  }`}
                >
                  <div className="h-9 w-9 rounded-lg bg-[#EAF2FF] text-[#0878D1] flex items-center justify-center shrink-0">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-[10.5px] font-semibold text-[#52627A] leading-tight">
                      {s.label}
                    </div>
                    <div className="text-lg font-extrabold text-[#06345C] leading-tight">
                      {s.val}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Quick Navigation Action Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link
              href="/gatepass"
              title="View Gate Pass"
              aria-label="View Gate Pass"
              className="uiverse-pill-btn bg-white border border-[#D5E2F5] text-[#06345C] shadow-xs hover:bg-[#EAF2FF]"
            >
              <span className="uiverse-pill-icon"><Eye className="h-4 w-4 text-[#0878D1]" /></span>
              <span className="uiverse-pill-label">View Gate Pass</span>
            </Link>
            {!isGuardOnly && (
              <Link
                href="/gatepass/new"
                title="Make Pass"
                aria-label="Make Pass"
                className="uiverse-pill-btn bg-gradient-to-r from-[#087E91] to-[#06345C] text-white shadow-xs hover:opacity-95"
              >
                <span className="uiverse-pill-icon"><Plus className="h-4 w-4" /></span>
                <span className="uiverse-pill-label">Make Pass</span>
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/gatepass/guard-scan"
              title="Guard QR Scan"
              aria-label="Guard QR Scan"
              className="uiverse-pill-btn bg-white border border-[#D5E2F5] text-[#06345C] hover:bg-[#EAF2FF]"
            >
              <span className="uiverse-pill-icon"><QrCode className="h-4 w-4 text-[#0878D1]" /></span>
              <span className="uiverse-pill-label">Guard QR Scan</span>
            </Link>
            <Link
              href="/gatepass/exit-history"
              title="Exit History"
              aria-label="Exit History"
              className="uiverse-pill-btn bg-white border border-[#D5E2F5] text-[#06345C] hover:bg-[#EAF2FF]"
            >
              <span className="uiverse-pill-icon"><History className="h-4 w-4 text-[#087E91]" /></span>
              <span className="uiverse-pill-label">Exit History</span>
            </Link>
          </div>
        </div>

        {/* Left (Recent Gate Pass Students) & Right (Recent Gate Pass Staff) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* LEFT: Recent Student Gate Passes */}
          <div className="rounded-2xl bg-white border border-[#D5E2F5] shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-[#D5E2F5] flex items-center justify-between bg-[#F8FBFF]">
              <div className="flex items-center gap-2 font-extrabold text-sm text-[#06345C]">
                <GraduationCap className="h-4 w-4 text-[#0878D1]" />
                <span>Recent Gate Pass (Students)</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter("STUDENT");
                  setPage(1);
                }}
                className="cursor-pointer text-[11px] font-bold text-[#0878D1] hover:underline"
              >
                View All →
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#D5E2F5] text-[11px] font-bold text-[#52627A] bg-[#F8FBFF]">
                    <th className="py-2.5 px-3">Date &amp; Time</th>
                    <th className="py-2.5 px-2">Name</th>
                    <th className="py-2.5 px-2">Admission No.</th>
                    <th className="py-2.5 px-2">Purpose</th>
                    <th className="py-2.5 px-2">Status</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentStudents.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        No student gate passes generated yet.
                      </td>
                    </tr>
                  ) : (
                    recentStudents.map((row) => (
                      <tr key={row.id} className="hover:bg-[#EAF2FF]/40">
                        <td className="py-2.5 px-3 whitespace-nowrap text-[11px] text-[#52627A]">
                          <div className="font-semibold text-[#101B36]">{row.requestDate}</div>
                          <div>{row.requestTime}</div>
                        </td>
                        <td className="py-2.5 px-2 font-bold text-[#101B36]">{row.personName}</td>
                        <td className="py-2.5 px-2 text-[#52627A]">{row.personCode || "—"}</td>
                        <td className="py-2.5 px-2 text-[#101B36]">{row.purpose}</td>
                        <td className="py-2.5 px-2">{renderBadge(row.status)}</td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            title="View Gate Pass"
                            aria-label="View Gate Pass"
                            onClick={() => void openPassDetail(row)}
                            className="uiverse-pill-btn uiverse-pill-sm bg-[#EAF2FF] text-[#06345C] hover:bg-[#D5E2F5]"
                          >
                            <span className="uiverse-pill-icon"><Eye className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">View</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* RIGHT: Recent Staff Gate Passes */}
          <div className="rounded-2xl bg-white border border-[#D5E2F5] shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-[#D5E2F5] flex items-center justify-between bg-[#F8FBFF]">
              <div className="flex items-center gap-2 font-extrabold text-sm text-[#06345C]">
                <Users className="h-4 w-4 text-[#087E91]" />
                <span>Recent Gate Pass (Staff)</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter("STAFF");
                  setPage(1);
                }}
                className="cursor-pointer text-[11px] font-bold text-[#0878D1] hover:underline"
              >
                View All →
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#D5E2F5] text-[11px] font-bold text-[#52627A] bg-[#F8FBFF]">
                    <th className="py-2.5 px-3">Date &amp; Time</th>
                    <th className="py-2.5 px-2">Name</th>
                    <th className="py-2.5 px-2">Staff ID</th>
                    <th className="py-2.5 px-2">Purpose</th>
                    <th className="py-2.5 px-2">Status</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentStaff.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        No staff gate passes generated yet.
                      </td>
                    </tr>
                  ) : (
                    recentStaff.map((row) => (
                      <tr key={row.id} className="hover:bg-[#EAF2FF]/40">
                        <td className="py-2.5 px-3 whitespace-nowrap text-[11px] text-[#52627A]">
                          <div className="font-semibold text-[#101B36]">{row.requestDate}</div>
                          <div>{row.requestTime}</div>
                        </td>
                        <td className="py-2.5 px-2 font-bold text-[#101B36]">{row.personName}</td>
                        <td className="py-2.5 px-2 text-[#52627A]">{row.personCode || "—"}</td>
                        <td className="py-2.5 px-2 text-[#101B36]">{row.purpose}</td>
                        <td className="py-2.5 px-2">{renderBadge(row.status)}</td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            title="View Gate Pass"
                            aria-label="View Gate Pass"
                            onClick={() => void openPassDetail(row)}
                            className="uiverse-pill-btn uiverse-pill-sm bg-[#EAF2FF] text-[#06345C] hover:bg-[#D5E2F5]"
                          >
                            <span className="uiverse-pill-icon"><Eye className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">View</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Full Searchable & Filterable Register */}
        <div className="rounded-2xl bg-white border border-[#D5E2F5] shadow-sm p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-extrabold text-sm text-[#06345C]">
              All Gate Passes &amp; Approvals
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search Name, Adm No, Staff ID, Pass ID..."
                  className="h-8 w-56 pl-8 pr-3 rounded-lg border border-[#D5E2F5] bg-white outline-none"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
                className="h-8 px-2.5 rounded-lg border border-[#D5E2F5] bg-white"
              >
                <option value="ALL">All Categories</option>
                <option value="STUDENT">Students</option>
                <option value="STAFF">Staff</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="h-8 px-2.5 rounded-lg border border-[#D5E2F5] bg-white"
              >
                <option value="ALL">All Status</option>
                <option value="PENDING_APPROVAL">Pending</option>
                <option value="APPROVED">Valid / Approved</option>
                <option value="EXIT_COMPLETED">Exit Completed</option>
                <option value="REJECTED">Rejected</option>
                <option value="EXPIRED">Expired</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
              <select
                value={purposeFilter}
                onChange={(e) => {
                  setPurposeFilter(e.target.value);
                  setPage(1);
                }}
                className="h-8 px-2.5 rounded-lg border border-[#D5E2F5] bg-white"
              >
                <option value="ALL">All Purposes</option>
                {purposes.map((p) => (
                  <option key={p.id} value={p.label}>
                    {p.label}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(1);
                }}
                className="h-8 px-2 rounded-lg border border-[#D5E2F5] bg-white"
              />
              <input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(1);
                }}
                className="h-8 px-2 rounded-lg border border-[#D5E2F5] bg-white"
              />
            </div>
          </div>

          {loading ? (
            <OrbitLoader label="Loading gate passes..." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#D5E2F5] text-[10.5px] uppercase text-[#52627A]">
                    <th className="py-2.5 px-3">Pass ID</th>
                    <th className="py-2.5 px-2">Type</th>
                    <th className="py-2.5 px-2">Person</th>
                    <th className="py-2.5 px-2">ID / Class</th>
                    <th className="py-2.5 px-2">Purpose</th>
                    <th className="py-2.5 px-2">Date &amp; Time</th>
                    <th className="py-2.5 px-2">Status</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allPasses.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400">
                        No matching gate passes found.
                      </td>
                    </tr>
                  ) : (
                    allPasses.map((row) => (
                      <tr key={row.id} className="hover:bg-[#EAF2FF]/40">
                        <td className="py-2.5 px-3 font-bold text-[#06345C]">{row.passNo}</td>
                        <td className="py-2.5 px-2">
                          <span className="px-2 py-0.5 rounded bg-[#EAF2FF] text-[#06345C] text-[10px] font-bold">
                            {row.category}
                          </span>
                        </td>
                        <td className="py-2.5 px-2 font-bold text-[#101B36]">{row.personName}</td>
                        <td className="py-2.5 px-2 text-[#52627A]">
                          {row.personCode || "—"} · {row.classOrDepartment || "—"}
                        </td>
                        <td className="py-2.5 px-2">{row.purpose}</td>
                        <td className="py-2.5 px-2 whitespace-nowrap text-[#52627A]">
                          {row.requestDate} {row.requestTime}
                        </td>
                        <td className="py-2.5 px-2">{renderBadge(row.status)}</td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {canApprove && row.status === "PENDING_APPROVAL" && (
                              <>
                                <button
                                  type="button"
                                  title="Approve Gate Pass"
                                  aria-label="Approve Gate Pass"
                                  disabled={actingId === row.id}
                                  onClick={() => void handleAction(row.id, "approve")}
                                  className="uiverse-pill-btn uiverse-pill-sm bg-[#13A34A] text-white"
                                >
                                  <span className="uiverse-pill-icon"><CheckCircle2 className="h-3.5 w-3.5" /></span>
                                  <span className="uiverse-pill-label">Approve</span>
                                </button>
                                <button
                                  type="button"
                                  title="Reject Gate Pass"
                                  aria-label="Reject Gate Pass"
                                  disabled={actingId === row.id}
                                  onClick={() => void handleAction(row.id, "reject", "Rejected")}
                                  className="uiverse-pill-btn uiverse-pill-sm bg-[#DC2626] text-white"
                                >
                                  <span className="uiverse-pill-icon"><XCircle className="h-3.5 w-3.5" /></span>
                                  <span className="uiverse-pill-label">Reject</span>
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              title="View / Print Pass"
                              aria-label="View / Print Pass"
                              onClick={() => void openPassDetail(row)}
                              className="uiverse-pill-btn uiverse-pill-sm bg-[#EAF2FF] text-[#06345C] hover:bg-[#D5E2F5]"
                            >
                              <span className="uiverse-pill-icon"><Printer className="h-3.5 w-3.5" /></span>
                              <span className="uiverse-pill-label">View / Print</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-[#D5E2F5]">
            <span className="text-[11px] text-[#52627A]">
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="cursor-pointer px-3 py-1 rounded-lg border border-[#D5E2F5] disabled:opacity-40 font-semibold"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="cursor-pointer px-3 py-1 rounded-lg border border-[#D5E2F5] disabled:opacity-40 font-semibold"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ================= MOBILE VIEW (Exact Reference Image 4 - Screen 3) ================= */}
      <div className="md:hidden space-y-3">
        {/* Navy Mobile Header */}
        <div className="-mx-4 -mt-4 bg-[#06345C] text-white px-4 py-3 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2.5">
            <Link href="/gatepass/guard-scan" className="p-1">
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <span className="text-base font-extrabold">View Gate Pass</span>
          </div>
          {logoSrc && (
            <img
              src={logoSrc}
              alt={school.name}
              className="h-8 w-8 rounded-full bg-white p-0.5 object-contain"
            />
          )}
        </div>

        {/* Student Pass / Staff Pass Tabs */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setMobileTab("STUDENT")}
            className={`cursor-pointer py-2.5 rounded-xl font-extrabold flex items-center justify-center gap-1.5 border ${
              mobileTab === "STUDENT"
                ? "bg-[#06345C] text-white border-[#06345C]"
                : "bg-white text-[#101B36] border-[#D5E2F5]"
            }`}
          >
            <GraduationCap className="h-4 w-4" />
            <span>Student Pass</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab("STAFF")}
            className={`cursor-pointer py-2.5 rounded-xl font-extrabold flex items-center justify-center gap-1.5 border ${
              mobileTab === "STAFF"
                ? "bg-[#06345C] text-white border-[#06345C]"
                : "bg-white text-[#101B36] border-[#D5E2F5]"
            }`}
          >
            <Users className="h-4 w-4" />
            <span>Staff Pass</span>
          </button>
        </div>

        {/* Search + Filter Button */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Name / Admission No."
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#D5E2F5] bg-white outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowMobileFilters((v) => !v)}
            className="cursor-pointer h-10 w-10 rounded-xl border border-[#D5E2F5] bg-white flex items-center justify-center text-[#06345C]"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
        </div>

        {showMobileFilters && (
          <div className="rounded-xl bg-white border border-[#D5E2F5] p-3 grid grid-cols-2 gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 px-2 rounded-lg border border-[#D5E2F5] bg-white"
            >
              <option value="ALL">All Status</option>
              <option value="APPROVED">Valid</option>
              <option value="PENDING_APPROVAL">Pending</option>
              <option value="EXPIRED">Expired</option>
            </select>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-9 px-2 rounded-lg border border-[#D5E2F5] bg-white"
            />
          </div>
        )}

        {/* Mobile Cards */}
        <div className="space-y-2.5">
          {mobileFilteredPasses.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[#D5E2F5] p-6 text-center text-slate-400">
              No {mobileTab.toLowerCase()} passes found.
            </div>
          ) : (
            mobileFilteredPasses.map((row) => {
              const photo = resolveMediaSrc(row.photoUrl);
              return (
                <div
                  key={row.id}
                  className="rounded-2xl bg-white border border-[#D5E2F5] p-3 shadow-xs flex items-center gap-3"
                >
                  <div className="h-14 w-12 rounded-xl bg-slate-100 border border-[#D5E2F5] overflow-hidden shrink-0 flex items-center justify-center font-bold text-[#06345C]">
                    {photo ? (
                      <img src={photo} alt={row.personName} className="h-full w-full object-cover" />
                    ) : (
                      row.personName.slice(0, 1)
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-extrabold text-sm text-[#101B36] truncate">
                      {row.personName}
                    </div>
                    <div className="text-[11px] text-[#52627A]">
                      {row.category === "STAFF" ? "Staff ID:" : "Adm. No.:"}{" "}
                      {row.personCode || "—"}
                    </div>
                    <div className="text-[11px] text-[#52627A]">
                      {row.category === "STAFF" ? "Dept:" : "Class:"}{" "}
                      {row.classOrDepartment || "—"}
                    </div>
                    <div className="text-[11px] text-[#52627A]">Purpose: {row.purpose}</div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    {renderBadge(row.status)}
                    <span className="text-[10px] text-[#52627A]">{row.requestDate}</span>
                    <button
                      type="button"
                      title="View Pass"
                      aria-label="View Pass"
                      onClick={() => void openPassDetail(row)}
                      className="uiverse-pill-btn uiverse-pill-sm bg-[#EAF2FF] text-[#06345C]"
                    >
                      <span className="uiverse-pill-icon"><Eye className="h-3.5 w-3.5" /></span>
                      <span className="uiverse-pill-label">View</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Fixed Mobile Bottom Nav */}
        <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#D5E2F5] grid grid-cols-4 py-1.5 px-2 shadow-lg">
          <Link
            href="/gatepass/guard-scan"
            className="flex flex-col items-center gap-0.5 text-[10px] font-bold text-[#52627A]"
          >
            <Home className="h-4 w-4" />
            <span>Home</span>
          </Link>
          <Link
            href="/gatepass/guard-scan"
            className="flex flex-col items-center gap-0.5 text-[10px] font-extrabold text-[#0878D1]"
          >
            <QrCode className="h-4 w-4" />
            <span>Scan</span>
          </Link>
          <Link
            href="/gatepass/exit-history"
            className="flex flex-col items-center gap-0.5 text-[10px] font-bold text-[#52627A]"
          >
            <History className="h-4 w-4" />
            <span>History</span>
          </Link>
          <Link
            href="/gatepass"
            className="flex flex-col items-center gap-0.5 text-[10px] font-bold text-[#06345C]"
          >
            <Settings className="h-4 w-4" />
            <span>Passes</span>
          </Link>
        </nav>
      </div>

      {/* View / Print Modal */}
      {selectedPass &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto print:bg-white print:p-0">
            <div className="bg-white rounded-2xl max-w-2xl w-full p-5 shadow-2xl space-y-4 my-8 print:shadow-none print:p-0 print:max-w-none">
              <div className="flex items-center justify-between border-b border-[#D5E2F5] pb-3 print:hidden">
                <div>
                  <h3 className="font-extrabold text-sm text-[#06345C]">
                    Gate Pass — {selectedPass.passNo}
                  </h3>
                  <p className="text-[11px] text-[#52627A]">
                    80mm Thermal Receipt, Official A4 &amp; Approval History
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPrintMode("THERMAL")}
                    className={`cursor-pointer px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                      printMode === "THERMAL"
                        ? "bg-[#06345C] text-white"
                        : "bg-[#EAF2FF] text-[#06345C]"
                    }`}
                  >
                    80mm Thermal
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintMode("A4")}
                    className={`cursor-pointer px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                      printMode === "A4"
                        ? "bg-[#087E91] text-white"
                        : "bg-[#EAF2FF] text-[#06345C]"
                    }`}
                  >
                    A4 Official
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPass(null)}
                    className="cursor-pointer p-1.5 rounded-lg hover:bg-slate-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {printMode === "THERMAL" ? (
                <ThermalGatePassReceipt
                  pass={{
                    passNo: selectedPass.passNo,
                    personName: selectedPass.personName,
                    className: selectedPass.classOrDepartment,
                    admissionNo: selectedPass.personCode,
                    passType: selectedPass.purpose,
                    passValidity: `${selectedPass.requestDate} ${selectedPass.requestTime}`,
                    requestedExitAt: selectedPass.requestTime,
                    reason: selectedPass.reason,
                    qrToken: selectedPass.qrToken,
                  }}
                  school={school}
                />
              ) : (
                <OfficialGatePassPrint pass={selectedPass} school={school} />
              )}

              {!isGuardOnly &&
                (selectedPass.status === "PENDING_APPROVAL" ||
                  selectedPass.status === "APPROVED") && (
                  <div className="flex justify-end gap-2 pt-2 border-t border-[#D5E2F5] print:hidden">
                    {canApprove && selectedPass.status === "PENDING_APPROVAL" && (
                      <button
                        type="button"
                        title="Approve Pass"
                        aria-label="Approve Pass"
                        onClick={() => void handleAction(selectedPass.id, "approve")}
                        className="uiverse-pill-btn uiverse-pill-sm bg-[#13A34A] text-white"
                      >
                        <span className="uiverse-pill-icon"><CheckCircle2 className="h-3.5 w-3.5" /></span>
                        <span className="uiverse-pill-label">Approve Pass</span>
                      </button>
                    )}
                    <button
                      type="button"
                      title="Cancel Pass"
                      aria-label="Cancel Pass"
                      onClick={() =>
                        void handleAction(selectedPass.id, "cancel", "Cancelled by operator")
                      }
                      className="uiverse-pill-btn uiverse-pill-sm bg-rose-50 text-[#DC2626] border border-rose-200"
                    >
                      <span className="uiverse-pill-icon"><Ban className="h-3.5 w-3.5" /></span>
                      <span className="uiverse-pill-label">Cancel Pass</span>
                    </button>
                  </div>
                )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
