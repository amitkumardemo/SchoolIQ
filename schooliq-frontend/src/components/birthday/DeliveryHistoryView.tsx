/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Download,
  Eye,
  FileText,
  History,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { BirthdayNav } from "@/components/birthday/BirthdayNav";
import { BIRTHDAY_STATUS_STYLES } from "@/components/birthday/types";
import { Card, CardContent } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { resolveMediaSrc } from "@/lib/studentMappers";

interface DeliveryLogItem {
  id: string;
  channel: string;
  providerName: string;
  httpStatus?: number | null;
  status: string;
  requestSummary?: string | null;
  providerResponse?: string | null;
}

interface DeliveryHistoryItem {
  id: string;
  birthdayDateIst: string;
  createdAt: string;
  recipientName: string;
  recipientType: string;
  recipientCode?: string | null;
  classOrDesignation?: string | null;
  mobileNumber?: string | null;
  templateName?: string | null;
  channel: string;
  status: string;
  providerName?: string | null;
  providerMessageId?: string | null;
  failureReason?: string | null;
  generatedCardUrl?: string | null;
  messageText?: string;
  isTest?: boolean;
  logs?: DeliveryLogItem[];
}

export const DeliveryHistoryView: React.FC<{
  initialStatus?: string;
  initialSearch?: string;
}> = ({ initialStatus = "ALL", initialSearch = "" }) => {
  const toast = useToast();
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [recipientType, setRecipientType] = useState("ALL");
  const [channel, setChannel] = useState("ALL");
  const [status, setStatus] = useState(initialStatus);
  const [search, setSearch] = useState(initialSearch);

  const [items, setItems] = useState<DeliveryHistoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [inspectItem, setInspectItem] = useState<DeliveryHistoryItem | null>(null);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        recipientType,
        channel,
        status,
        limit: "50",
      });
      if (fromDate) qs.set("fromDate", fromDate);
      if (toDate) qs.set("toDate", toDate);
      if (search.trim()) qs.set("search", search.trim());

      const res = await fetch(`/api/school/birthday/history?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setItems(json.items || []);
        setTotal(json.total || 0);
      }
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, recipientType, channel, status, search]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void fetchHistory();
    });
    return () => cancelAnimationFrame(raf);
  }, [fetchHistory]);

  const handleRetry = async (historyId: string) => {
    setRetryingId(historyId);
    try {
      const res = await fetch(`/api/school/birthday/history/${historyId}/retry`, {
        method: "POST",
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        toast.success("Retry wish dispatched successfully!");
      } else {
        toast.error(json?.message || json?.error || "Retry failed.");
      }
      void fetchHistory();
    } finally {
      setRetryingId(null);
    }
  };

  const handleExportCsv = () => {
    const header = [
      "Date",
      "Recipient Name",
      "Type",
      "Code",
      "Class/Designation",
      "Mobile",
      "Template",
      "Channel",
      "Status",
      "Provider",
      "Message ID",
      "Reason",
    ];
    const lines = [
      header.join(","),
      ...items.map((r) =>
        [
          r.birthdayDateIst,
          r.recipientName,
          r.recipientType,
          r.recipientCode || "",
          r.classOrDesignation || "",
          r.mobileNumber || "",
          r.templateName || "",
          r.channel,
          r.status,
          r.providerName || "",
          r.providerMessageId || "",
          r.failureReason || "",
        ]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Birthday_Delivery_History_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4 pb-10">
      <BirthdayNav />

      <div className="rounded-2xl bg-linear-to-r from-[#071B4B] via-[#103D8C] to-[#1D4ED8] px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 border border-white/25">
            <History className="h-5 w-5 text-amber-300" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold">Delivery History</h1>
            <p className="text-xs text-blue-100">
              Audit trail of all generated cards, WhatsApp/SMS delivery logs &amp; retries ({total} records)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="uiverse-pill-btn uiverse-pill-sm bg-white/15 border border-white/25 text-white text-xs cursor-pointer"
          >
            <span className="uiverse-pill-icon">
              <Download className="h-3.5 w-3.5" />
            </span>
            <span className="uiverse-pill-label">Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => void fetchHistory()}
            className="uiverse-pill-btn uiverse-pill-sm bg-white text-[#103D8C] text-xs cursor-pointer"
          >
            <span className="uiverse-pill-icon">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </span>
            <span className="uiverse-pill-label">Refresh</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <Card className="border-slate-200 dark:border-[#243456]">
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
          <div className="relative lg:col-span-2">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Name, ID, Class, Mobile..."
              className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] pl-8 pr-3 py-2"
            />
          </div>
          <select
            value={recipientType}
            onChange={(e) => setRecipientType(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2 font-semibold"
          >
            <option value="ALL">All Recipients</option>
            <option value="STUDENT">Students Only</option>
            <option value="STAFF">Staff Only</option>
          </select>
          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2 font-semibold"
          >
            <option value="ALL">All Channels</option>
            <option value="WHATSAPP">WhatsApp</option>
            <option value="SMS">SMS</option>
            <option value="WHATSAPP_AND_SMS">WhatsApp + SMS</option>
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2 font-semibold"
          >
            <option value="ALL">All Statuses</option>
            <option value="SENT">Sent</option>
            <option value="DELIVERED">Delivered</option>
            <option value="FAILED">Failed</option>
            <option value="SKIPPED">Skipped</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="QUEUED">Queued</option>
          </select>
          <div className="flex gap-1.5">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-1/2 rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-2 py-2"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-1/2 rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-2 py-2"
            />
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="border-slate-200 dark:border-[#243456] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#0B1222] text-[11px] font-bold uppercase text-slate-500 border-b border-slate-200 dark:border-[#243456]">
              <tr>
                <th className="py-2.5 px-3">Date / Time</th>
                <th className="py-2.5 px-3">Recipient</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">ID</th>
                <th className="py-2.5 px-3">Class / Desig.</th>
                <th className="py-2.5 px-3">Template</th>
                <th className="py-2.5 px-3">Channel</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#243456]">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto mb-1.5 text-blue-600" />
                    Loading delivery history...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500">
                    No delivery transactions found.
                  </td>
                </tr>
              ) : (
                items.map((h) => {
                  const badge =
                    BIRTHDAY_STATUS_STYLES[h.status] || BIRTHDAY_STATUS_STYLES.QUEUED;
                  return (
                    <tr key={h.id} className="hover:bg-blue-50/30">
                      <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[11px]">
                        <div>{h.birthdayDateIst}</div>
                        <div className="text-[10px] text-slate-400">
                          {new Date(h.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-bold">
                        {h.recipientName}
                        {h.isTest && (
                          <span className="ml-1.5 rounded bg-amber-100 text-amber-800 px-1.5 py-0.5 text-[9px]">
                            TEST
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-semibold">{h.recipientType}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px]">{h.recipientCode || "—"}</td>
                      <td className="py-2.5 px-3">{h.classOrDesignation || "—"}</td>
                      <td className="py-2.5 px-3">{h.templateName || "—"}</td>
                      <td className="py-2.5 px-3 font-semibold">{h.channel}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            title="View Card, Message & Provider Response"
                            onClick={() => setInspectItem(h)}
                            className="uiverse-pill-btn uiverse-pill-sm bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white text-xs cursor-pointer"
                          >
                            <span className="uiverse-pill-icon">
                              {h.generatedCardUrl ? (
                                <Eye className="h-3.5 w-3.5" />
                              ) : (
                                <FileText className="h-3.5 w-3.5" />
                              )}
                            </span>
                            <span className="uiverse-pill-label">Details</span>
                          </button>
                          {h.status === "FAILED" && (
                            <button
                              type="button"
                              title="Retry Failed Wish"
                              disabled={retryingId === h.id}
                              onClick={() => void handleRetry(h.id)}
                              className="uiverse-pill-btn uiverse-pill-sm bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white text-xs cursor-pointer"
                            >
                              <span className="uiverse-pill-icon">
                                {retryingId === h.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <RotateCcw className="h-3.5 w-3.5" />
                                )}
                              </span>
                              <span className="uiverse-pill-label">Retry</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Inspect Transaction Modal */}
      {inspectItem && (
        <div
          onClick={() => setInspectItem(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-[#243456] bg-white dark:bg-[#0F172A] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="flex items-center justify-between px-5 py-3.5 bg-linear-to-r from-[#071B4B] to-[#1D4ED8] text-white">
              <div className="font-extrabold text-sm">
                Transaction Details — {inspectItem.recipientName}
              </div>
              <button
                type="button"
                onClick={() => setInspectItem(null)}
                className="uiverse-pill-btn uiverse-pill-sm bg-white/15 text-white text-xs cursor-pointer"
              >
                <span className="uiverse-pill-icon">
                  <X className="h-4 w-4" />
                </span>
                <span className="uiverse-pill-label">Close</span>
              </button>
            </div>
            <div className="p-5 overflow-auto space-y-4 text-xs">
              {inspectItem.generatedCardUrl && (
                <div className="flex justify-center bg-slate-50 dark:bg-[#0B1222] rounded-xl p-3">
                  <img
                    src={resolveMediaSrc(inspectItem.generatedCardUrl) || ""}
                    alt="Generated Card"
                    className="max-h-64 rounded-xl shadow-md"
                  />
                </div>
              )}

              <div className="rounded-xl border border-slate-200 dark:border-[#243456] p-3">
                <div className="font-bold text-slate-500 mb-1">Sent Message</div>
                <pre className="whitespace-pre-wrap font-sans">{inspectItem.messageText}</pre>
              </div>

              {inspectItem.failureReason && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-800 font-semibold">
                  Reason: {inspectItem.failureReason}
                </div>
              )}

              <div>
                <div className="font-extrabold mb-1.5">Provider Delivery Logs</div>
                {(inspectItem.logs || []).length === 0 ? (
                  <p className="text-slate-400">No external provider calls recorded.</p>
                ) : (
                  <div className="space-y-2">
                    {(inspectItem.logs || []).map((l) => (
                      <div
                        key={l.id}
                        className="rounded-xl border border-slate-200 dark:border-[#243456] p-3 space-y-1 font-mono text-[11px]"
                      >
                        <div className="font-bold">
                          [{l.channel}] {l.providerName} · HTTP {l.httpStatus || "—"} · {l.status}
                        </div>
                        <div className="text-slate-500">{l.requestSummary}</div>
                        {l.providerResponse && (
                          <div className="text-slate-600 break-all">{l.providerResponse}</div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
