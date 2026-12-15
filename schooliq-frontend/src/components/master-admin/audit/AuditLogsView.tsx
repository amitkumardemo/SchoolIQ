"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  ShieldCheck,
  Search,
  Download,
  UserCheck,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

interface AuditLogItem {
  id: string;
  createdAt: string;
  actorName: string;
  actorEmail?: string | null;
  schoolName: string;
  schoolCode: string;
  action: string;
  resource: string;
  details: Record<string, unknown>;
}

export const AuditLogsView: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchLogsData = useCallback(async () => {
    const params = new URLSearchParams({
      page: String(page),
      limit: "25",
    });
    if (searchQuery.trim()) {
      params.set("search", searchQuery.trim());
    }
    const res = await fetch(`/api/master/audit-logs?${params.toString()}`, {
      cache: "no-store",
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      throw new Error(
        data?.message ||
          data?.error ||
          `Failed to load audit logs (HTTP ${res.status}).`
      );
    }
    return data;
  }, [page, searchQuery]);

  const loadLogs = useCallback(async () => {
    setErrorMsg(null);
    try {
      const data = await fetchLogsData();
      setLogs(data.items || []);
      setTotal(Number(data.total || 0));
      setTotalPages(Math.max(1, Number(data.totalPages || 1)));
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Network error loading audit logs."
      );
    } finally {
      setLoading(false);
    }
  }, [fetchLogsData]);

  useEffect(() => {
    let active = true;
    fetchLogsData()
      .then((data) => {
        if (!active) return;
        setLogs(data.items || []);
        setTotal(Number(data.total || 0));
        setTotalPages(Math.max(1, Number(data.totalPages || 1)));
        setErrorMsg(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Network error loading audit logs."
        );
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchLogsData]);

  const handleExportCsv = () => {
    const headers = "Timestamp,Actor,School Name,School Code,Action,Resource,Details\n";
    const rows = logs
      .map(
        (l) =>
          `"${l.createdAt}","${l.actorName}","${l.schoolName}","${l.schoolCode}","${l.action}","${l.resource}","${JSON.stringify(l.details).replace(/"/g, '""')}"`
      )
      .join("\n");
    const blob = new Blob([headers + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ANVAYROBO_Audit_Logs_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
  };

  return (
    <div className="space-y-5 pb-16">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-200/60 text-indigo-600 flex items-center justify-center font-bold">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                Audit Logs &amp; Security Stream
              </h1>
              <span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-wider rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                {total} DB Events
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Paginated PostgreSQL ledger of logins, logouts, tenant provisioning, module updates, and password resets.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setLoading(true);
              void loadLogs();
            }}
            className="text-xs h-8.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            iconOnly
            tooltip="Export CSV"
            onClick={handleExportCsv}
            disabled={logs.length === 0}
            leftIcon={<Download className="w-4 h-4" />}
          />
        </div>
      </div>

      <Card className="border border-slate-200/80 bg-white shadow-xs p-3.5 rounded-2xl">
        <div className="relative w-full">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Filter audit logs by actor, tenant name, school code, or action event..."
            value={searchQuery}
            onChange={(e) => {
              setPage(1);
              setSearchQuery(e.target.value);
            }}
            className="w-full pl-10 pr-4 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
          />
        </div>
      </Card>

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
              void loadLogs();
            }}
            className="text-xs h-8 border-rose-300 text-rose-700"
          >
            Retry
          </Button>
        </Card>
      )}

      <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-bold text-[10px]">
              <tr>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Target Tenant</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    Loading audit events from database...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    No audit events found in PostgreSQL database.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString("en-IN")}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                        <span>{log.actorName}</span>
                      </div>
                      {log.actorEmail && (
                        <div className="text-[10px] text-slate-400 font-mono">
                          {log.actorEmail}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-800">
                        {log.schoolName}
                      </div>
                      <span className="font-mono text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded border border-blue-200/50">
                        {log.schoolCode}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {log.action}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-slate-600 text-[11px] max-w-md font-mono truncate">
                      {log.resource}: {JSON.stringify(log.details)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
          <span>
            Page {page} of {totalPages} ({total} total events)
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="text-xs h-7.5"
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="text-xs h-7.5"
            >
              Next
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
