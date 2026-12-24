/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  History,
  Download,
  Printer,
  Search,
  ShieldCheck,
  Eye,
  X,
  UserCheck,
  Calendar,
} from "lucide-react";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { useToast } from "@/components/ui/Toast";
import { resolveMediaSrc } from "@/lib/studentMappers";
import { getActiveAuthSession } from "@/services/masterAdminStore";

export const ExitHistoryView: React.FC = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<any[]>([]);
  const [stats, setStats] = useState({ dailyCount: 0, weeklyCount: 0, monthlyCount: 0 });
  const [range, setRange] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [category, setCategory] = useState("ALL");
  const [gateName, setGateName] = useState("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [selectedTx, setSelectedTx] = useState<any | null>(null);
  const [correctionNote, setCorrectionNote] = useState("");
  const [correcting, setCorrecting] = useState(false);

  // Guard Assignment management (Admin / Principal)
  const [guardsData, setGuardsData] = useState<{ assignments: any[]; guardUsers: any[] }>({
    assignments: [],
    guardUsers: [],
  });
  const [assignGuardUserId, setAssignGuardUserId] = useState("");
  const [assignGateName, setAssignGateName] = useState("Main Gate");
  const [assigning, setAssigning] = useState(false);

  const session = getActiveAuthSession();
  const isAdmin =
    session?.user?.role === "PRINCIPAL" || session?.user?.role === "VICE_PRINCIPAL";

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: "20" });
      if (range !== "ALL") qs.set("range", range);
      if (fromDate) qs.set("fromDate", fromDate);
      if (toDate) qs.set("toDate", toDate);
      if (category !== "ALL") qs.set("category", category);
      if (gateName !== "ALL") qs.set("gateName", gateName);
      if (search.trim()) qs.set("search", search.trim());

      const res = await fetch(`/api/school/gatepass/exit-history?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (Array.isArray(json?.items)) setItems(json.items);
      if (json?.stats) setStats(json.stats);
      if (json?.pagination?.totalPages) setTotalPages(json.pagination.totalPages);
    } finally {
      setLoading(false);
    }
  }, [page, range, fromDate, toDate, category, gateName, search]);

  const loadGuards = useCallback(async () => {
    if (!isAdmin) return;
    const res = await fetch("/api/school/gatepass/guards", { cache: "no-store" });
    const json = await res.json().catch(() => ({}));
    if (json?.success) {
      setGuardsData({
        assignments: json.assignments || [],
        guardUsers: json.guardUsers || [],
      });
    }
  }, [isAdmin]);

  useEffect(() => {
    const t = setTimeout(() => void loadHistory(), 250);
    return () => clearTimeout(t);
  }, [loadHistory]);

  useEffect(() => {
    void loadGuards();
  }, [loadGuards]);

  const exportCsv = () => {
    const headers = [
      "Exit Tx No",
      "Exit Date",
      "Exit Time",
      "Name",
      "ID",
      "Class/Dept",
      "Purpose",
      "Pass ID",
      "Guard Name",
      "Guard ID",
      "Gate",
      "Status",
    ];
    const rows = items.map((r) => [
      r.exitTxNo,
      new Date(r.actualExitAt).toLocaleDateString(),
      new Date(r.actualExitAt).toLocaleTimeString(),
      r.personName,
      r.personCode || "",
      r.classOrDepartment || "",
      r.purpose,
      r.gatePass?.passNo || "",
      r.guardName,
      r.guardCode || "",
      r.gateName,
      r.exitStatus,
    ]);
    const csv = [headers, ...rows]
      .map((line) => line.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gate-exit-history-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCorrectRecord = async () => {
    if (!selectedTx || !correctionNote.trim()) return;
    setCorrecting(true);
    try {
      const res = await fetch(`/api/school/gatepass/exit-history/${selectedTx.id}/correct`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ correctionNote: correctionNote.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.message || "Failed");
      toast({ title: "Correction Logged", description: "Audit entry saved.", variant: "success" });
      setCorrectionNote("");
      setSelectedTx(null);
      await loadHistory();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "danger" });
    } finally {
      setCorrecting(false);
    }
  };

  const handleAssignGuard = async () => {
    if (!assignGuardUserId) return;
    setAssigning(true);
    try {
      const res = await fetch("/api/school/gatepass/guards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guardUserId: assignGuardUserId,
          gateName: assignGateName,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.message || "Assignment failed");
      toast({ title: "Guard Assigned", description: `Assigned to ${assignGateName}`, variant: "success" });
      await loadGuards();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "danger" });
    } finally {
      setAssigning(false);
    }
  };

  return (
    <div className="space-y-4 text-xs pb-8">
      {/* Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0B2B5B] via-[#0E4D7A] to-[#0D7377] text-white p-4 sm:p-5 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-lg sm:text-xl font-extrabold tracking-tight flex items-center gap-2">
            <History className="h-5 w-5 text-teal-200" />
            <span>Gate Exit History &amp; Guard Audit Log</span>
          </h1>
          <p className="text-xs text-teal-100">
            Immutable server-timestamped physical exit transactions
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            title="Export CSV"
            aria-label="Export CSV"
            onClick={exportCsv}
            className="uiverse-pill-btn uiverse-pill-sm bg-white/15 hover:bg-white/25 text-white"
          >
            <span className="uiverse-pill-icon"><Download className="h-3.5 w-3.5" /></span>
            <span className="uiverse-pill-label">Export CSV</span>
          </button>
          <button
            type="button"
            title="Export PDF"
            aria-label="Export PDF"
            onClick={() => window.print()}
            className="uiverse-pill-btn uiverse-pill-sm bg-emerald-500 hover:bg-emerald-600 text-white"
          >
            <span className="uiverse-pill-icon"><Printer className="h-3.5 w-3.5" /></span>
            <span className="uiverse-pill-label">Export PDF</span>
          </button>
          <Link
            href="/gatepass/guard-scan"
            title="Guard Scanner"
            aria-label="Guard Scanner"
            className="uiverse-pill-btn uiverse-pill-sm bg-white text-[#0B2B5B]"
          >
            <span className="uiverse-pill-icon"><ShieldCheck className="h-3.5 w-3.5" /></span>
            <span className="uiverse-pill-label">Guard Scanner</span>
          </Link>
        </div>
      </div>

      {/* Daily, Weekly, Monthly Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { label: "Today's Exits", val: stats.dailyCount },
          { label: "Last 7 Days Exits", val: stats.weeklyCount },
          { label: "Last 30 Days Exits", val: stats.monthlyCount },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between shadow-sm"
          >
            <div>
              <div className="text-[11px] font-bold text-slate-500">{s.label}</div>
              <div className="text-2xl font-extrabold text-[#0B2B5B] dark:text-teal-300">
                {s.val}
              </div>
            </div>
            <Calendar className="h-7 w-7 text-teal-600/30" />
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search Name, ID, Pass No, Guard..."
              className="h-8 w-56 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <select
            value={range}
            onChange={(e) => {
              setRange(e.target.value);
              setPage(1);
            }}
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="ALL">All Dates</option>
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
          </select>
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="ALL">Student &amp; Staff</option>
            <option value="STUDENT">Student Only</option>
            <option value="STAFF">Staff Only</option>
          </select>
          <select
            value={gateName}
            onChange={(e) => {
              setGateName(e.target.value);
              setPage(1);
            }}
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="ALL">All Gates</option>
            <option value="Main Gate">Main Gate</option>
            <option value="Back Gate">Back Gate</option>
          </select>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setRange("ALL");
              setFromDate(e.target.value);
              setPage(1);
            }}
            className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setRange("ALL");
              setToDate(e.target.value);
              setPage(1);
            }}
            className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>

        {loading ? (
          <OrbitLoader label="Loading exit history..." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[10.5px] uppercase text-slate-500">
                  <th className="py-2.5 px-3">Exit Date &amp; Time</th>
                  <th className="py-2.5 px-2">Person</th>
                  <th className="py-2.5 px-2">ID / Class</th>
                  <th className="py-2.5 px-2">Purpose</th>
                  <th className="py-2.5 px-2">Pass ID</th>
                  <th className="py-2.5 px-2">Guard &amp; ID</th>
                  <th className="py-2.5 px-2">Gate</th>
                  <th className="py-2.5 px-2">Status</th>
                  <th className="py-2.5 px-3 text-right print:hidden">Audit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-400">
                      No exit transactions recorded for the selected filters.
                    </td>
                  </tr>
                ) : (
                  items.map((tx) => {
                    const photo = resolveMediaSrc(tx.gatePass?.photoUrl);
                    return (
                      <tr key={tx.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-bold">
                            {new Date(tx.actualExitAt).toLocaleDateString()}
                          </div>
                          <div className="text-[10.5px] text-slate-500">
                            {new Date(tx.actualExitAt).toLocaleTimeString()}
                          </div>
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="flex items-center gap-2">
                            <div className="h-7 w-7 rounded-full bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center text-[10px] font-bold">
                              {photo ? (
                                <img src={photo} alt={tx.personName} className="h-full w-full object-cover" />
                              ) : (
                                tx.personName.slice(0, 1)
                              )}
                            </div>
                            <span className="font-bold text-slate-900 dark:text-white">
                              {tx.personName}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-2">
                          {tx.personCode || "—"} · {tx.classOrDepartment || "—"}
                        </td>
                        <td className="py-2.5 px-2">{tx.purpose}</td>
                        <td className="py-2.5 px-2 font-bold text-[#0B2B5B] dark:text-teal-300">
                          {tx.gatePass?.passNo || tx.exitTxNo}
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="font-semibold">{tx.guardName}</div>
                          <div className="text-[10px] text-slate-400">{tx.guardCode || "—"}</div>
                        </td>
                        <td className="py-2.5 px-2">{tx.gateName}</td>
                        <td className="py-2.5 px-2">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[10px]">
                            Allowed
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right print:hidden">
                          <button
                            type="button"
                            title="View Details"
                            aria-label="View Details"
                            onClick={() => setSelectedTx(tx)}
                            className="uiverse-pill-btn uiverse-pill-sm bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                          >
                            <span className="uiverse-pill-icon"><Eye className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Details</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 print:hidden">
          <span className="text-[11px] text-slate-500">
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="cursor-pointer px-3 py-1 rounded-lg border border-slate-200 disabled:opacity-40 font-semibold"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="cursor-pointer px-3 py-1 rounded-lg border border-slate-200 disabled:opacity-40 font-semibold"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Guard Gate Assignment Management (Admin / Principal only) */}
      {isAdmin && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3 print:hidden">
          <div className="font-extrabold text-sm text-[#0B2B5B] dark:text-white flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-teal-600" />
            <span>Gate Guard Assignments (Admin / Principal Only)</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={assignGuardUserId}
              onChange={(e) => setAssignGuardUserId(e.target.value)}
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="">Select Guard User (GATE_OPERATOR)...</option>
              {guardsData.guardUsers.map((g) => (
                <option key={g.userId} value={g.userId}>
                  {g.name} ({g.email})
                </option>
              ))}
            </select>
            <select
              value={assignGateName}
              onChange={(e) => setAssignGateName(e.target.value)}
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="Main Gate">Main Gate</option>
              <option value="Back Gate">Back Gate</option>
            </select>
            <button
              type="button"
              title="Assign Guard"
              aria-label="Assign Guard"
              disabled={assigning || !assignGuardUserId}
              onClick={() => void handleAssignGuard()}
              className="uiverse-pill-btn uiverse-pill-sm bg-[#0B2B5B] text-white"
            >
              <span className="uiverse-pill-icon"><UserCheck className="h-3.5 w-3.5" /></span>
              <span className="uiverse-pill-label">
                {assigning ? "Saving..." : "Assign Guard"}
              </span>
            </button>
          </div>
          {guardsData.assignments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {guardsData.assignments.map((a) => (
                <span
                  key={a.id}
                  className="px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-bold"
                >
                  {a.guardName} ({a.guardCode}) → {a.gateName}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Transaction & Audit Detail Modal */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2.5">
              <div className="font-extrabold text-sm text-[#0B2B5B] dark:text-white">
                Exit Transaction: {selectedTx.exitTxNo}
              </div>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="cursor-pointer p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-1 text-[11px]">
              <div>
                <strong>Person:</strong> {selectedTx.personName} ({selectedTx.personCode || "—"})
              </div>
              <div>
                <strong>Pass No:</strong> {selectedTx.gatePass?.passNo} ·{" "}
                <strong>Approved By:</strong> {selectedTx.gatePass?.approvedByName || "—"}
              </div>
              <div>
                <strong>Guard:</strong> {selectedTx.guardName} ({selectedTx.guardCode}) ·{" "}
                <strong>Gate:</strong> {selectedTx.gateName}
              </div>
              <div>
                <strong>Server Exit Timestamp:</strong>{" "}
                {new Date(selectedTx.actualExitAt).toLocaleString()}
              </div>
              {selectedTx.correctionNote && (
                <div className="p-2 rounded-lg bg-amber-50 text-amber-900">
                  <strong>Admin Correction:</strong> {selectedTx.correctionNote}
                </div>
              )}
            </div>

            {isAdmin && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <div className="font-bold text-[11px]">Admin Audit Correction Note</div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={correctionNote}
                    onChange={(e) => setCorrectionNote(e.target.value)}
                    placeholder="Reason for correction..."
                    className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                  <button
                    type="button"
                    title="Save Correction Note"
                    aria-label="Save Correction Note"
                    disabled={correcting || !correctionNote.trim()}
                    onClick={() => void handleCorrectRecord()}
                    className="uiverse-pill-btn uiverse-pill-sm bg-amber-600 text-white"
                  >
                    <span className="uiverse-pill-icon"><ShieldCheck className="h-3.5 w-3.5" /></span>
                    <span className="uiverse-pill-label">Save Note</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
