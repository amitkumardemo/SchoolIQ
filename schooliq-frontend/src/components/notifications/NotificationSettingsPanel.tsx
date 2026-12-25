"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  BellRing,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Send,
  Lock,
  Save,
  Mail,
  AlertTriangle,
  Search,
  Filter,
  RotateCcw,
} from "lucide-react";
import { getActiveAuthSession } from "@/services/masterAdminStore";

interface CategoryPref {
  category: string;
  label: string;
  description: string;
  isMandatory: boolean;
  isEnabled: boolean;
  customRecipients: string[];
  updatedAt: string | null;
}

interface DeliveryLogItem {
  id: string;
  eventId: string;
  eventKey: string;
  category: string;
  eventTitle: string;
  actorEmail: string | null;
  actorName: string | null;
  tenantId: string | null;
  schoolName: string;
  schoolCode: string;
  recipientEmail: string;
  recipientName: string | null;
  recipientAudience: string;
  subject: string;
  status: string;
  retryCount: number;
  maxRetries: number;
  nextRetryAt: string | null;
  provider: string;
  providerMessageId: string | null;
  errorDetails: string | null;
  sentAt: string | null;
  createdAt: string;
}

interface LogSummary {
  total: number;
  sentCount: number;
  failedCount: number;
  retryingCount: number;
}

interface Props {
  mode: "MASTER" | "SCHOOL";
}

function formatDate(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

export const NotificationSettingsPanel: React.FC<Props> = ({ mode }) => {
  const apiPrefix =
    mode === "MASTER" ? "/api/master/notifications" : "/api/school/notifications";

  const [activeTab, setActiveTab] = useState<"preferences" | "logs">("preferences");
  const [categories, setCategories] = useState<CategoryPref[]>([]);
  const [customDrafts, setCustomDrafts] = useState<Record<string, string>>({});
  const [logs, setLogs] = useState<DeliveryLogItem[]>([]);
  const [summary, setSummary] = useState<LogSummary>({
    total: 0,
    sentCount: 0,
    failedCount: 0,
    retryingCount: 0,
  });

  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [testEmail, setTestEmail] = useState("");

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      const email = getActiveAuthSession()?.user?.email || "";
      if (email) {
        setTestEmail((prev) => prev || email);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const [loadingPrefs, setLoadingPrefs] = useState(true);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const fetchPreferences = useCallback(async () => {
    try {
      const res = await fetch(`${apiPrefix}/preferences`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || data.message || "Failed to load preferences.");
      }
      const list: CategoryPref[] = Array.isArray(data.categories)
        ? data.categories
        : [];
      setCategories(list);
      const drafts: Record<string, string> = {};
      for (const c of list) {
        drafts[c.category] = (c.customRecipients || []).join(", ");
      }
      setCustomDrafts(drafts);
    } catch (err: unknown) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Could not load notification settings.",
      });
    } finally {
      setLoadingPrefs(false);
    }
  }, [apiPrefix]);

  const fetchLogs = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      qs.set("limit", "40");
      if (statusFilter !== "ALL") qs.set("status", statusFilter);
      if (categoryFilter !== "ALL") qs.set("category", categoryFilter);
      if (searchQuery.trim()) qs.set("search", searchQuery.trim());

      const res = await fetch(`${apiPrefix}/logs?${qs.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || data.message || "Failed to load delivery logs.");
      }
      setLogs(Array.isArray(data.items) ? data.items : []);
      if (data.summary) setSummary(data.summary);
    } catch (err: unknown) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Could not fetch email delivery logs.",
      });
    } finally {
      setLoadingLogs(false);
    }
  }, [apiPrefix, statusFilter, categoryFilter, searchQuery]);

  useEffect(() => {
    let cancelled = false;
    const loadAll = async () => {
      if (cancelled) return;
      await Promise.all([fetchPreferences(), fetchLogs()]);
    };
    void loadAll();
    return () => {
      cancelled = true;
    };
  }, [fetchPreferences, fetchLogs]);

  const handleToggleCategory = (category: string) => {
    setCategories((prev) =>
      prev.map((item) =>
        item.category === category && !item.isMandatory
          ? { ...item, isEnabled: !item.isEnabled }
          : item
      )
    );
  };

  const handleSavePreferences = async () => {
    setSavingPrefs(true);
    setBanner(null);
    try {
      const payload = categories.map((c) => ({
        category: c.category,
        isEnabled: c.isMandatory ? true : c.isEnabled,
        customRecipients: (customDrafts[c.category] || "")
          .split(/[\s,;]+/)
          .map((e) => e.trim())
          .filter(Boolean),
      }));

      const res = await fetch(`${apiPrefix}/preferences`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferences: payload }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || data.message || "Failed to save preferences.");
      }

      setBanner({
        type: "success",
        text: "Notification preferences and custom recipient lists updated successfully.",
      });
      await fetchPreferences();
    } catch (err: unknown) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save notification settings.",
      });
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingTest(true);
    setBanner(null);
    try {
      const res = await fetch(`${apiPrefix}/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: testEmail.trim() }),
      });
      const data = await res.json();
      if (data?.deliveryLog?.status === "SENT") {
        setBanner({
          type: "success",
          text: `Test email delivered cleanly via Resend (ID: ${
            data.deliveryLog.providerMessageId || "confirmed"
          }).`,
        });
      } else {
        setBanner({
          type: "error",
          text:
            data?.deliveryLog?.errorDetails ||
            data?.error ||
            "Test email failed to deliver. Inspect delivery logs for details.",
        });
      }
      await fetchLogs();
    } catch (err: unknown) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Test email request failed.",
      });
    } finally {
      setSendingTest(false);
    }
  };

  const handleRetryLog = async (logId: string) => {
    setRetryingId(logId);
    setBanner(null);
    try {
      const res = await fetch(`${apiPrefix}/logs/${encodeURIComponent(logId)}/retry`, {
        method: "POST",
      });
      const data = await res.json();
      if (data.success) {
        setBanner({
          type: "success",
          text: `Retry succeeded (${data.log?.providerMessageId || "delivered"}).`,
        });
      } else {
        setBanner({
          type: "error",
          text: data.log?.errorDetails || data.error || "Retry attempt failed.",
        });
      }
      await fetchLogs();
    } catch (err: unknown) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Retry call failed.",
      });
    } finally {
      setRetryingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#051336] to-[#0A2A6E] text-[#00D4B2]">
            <BellRing className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              {mode === "MASTER"
                ? "Platform Email Notification Center"
                : "School Email Notifications & Delivery Logs"}
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              {mode === "MASTER"
                ? "Configure platform-wide alert preferences, custom subscribers, and monitor Resend delivery across all schools."
                : "Manage your school's notification categories, authorized recipients, and verify delivered alerts."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            title="Refresh Settings"
            aria-label="Refresh Settings"
            onClick={() => {
              void fetchPreferences();
              void fetchLogs();
            }}
            className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <span className="uiverse-pill-icon"><RefreshCw className="h-3.5 w-3.5" /></span>
            <span className="uiverse-pill-label">Refresh</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">Total Emails Logged</div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">{summary.total}</div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Delivered (SENT)
          </div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-800">
            {summary.sentCount}
          </div>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700">
            <Clock className="h-3.5 w-3.5" />
            Pending Retry
          </div>
          <div className="mt-1 text-2xl font-extrabold text-amber-800">
            {summary.retryingCount}
          </div>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700">
            <XCircle className="h-3.5 w-3.5" />
            Failed Deliveries
          </div>
          <div className="mt-1 text-2xl font-extrabold text-rose-800">
            {summary.failedCount}
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium ${
            banner.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs underline ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Test Notification Dispatch Box */}
      <form
        onSubmit={handleSendTest}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
      >
        <div className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
          <Mail className="h-4 w-4 text-blue-600 shrink-0" />
          <span>Send a live verification email through Resend and audit log:</span>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <input
            type="email"
            required
            value={testEmail}
            onChange={(e) => setTestEmail(e.target.value)}
            placeholder="admin@school.org"
            className="w-full sm:w-64 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
          />
          <button
            type="submit"
            title="Send Test Email"
            aria-label="Send Test Email"
            disabled={sendingTest}
            className="uiverse-pill-btn uiverse-pill-sm shrink-0 bg-[#051336] text-white hover:bg-[#0A2A6E]"
          >
            <span className="uiverse-pill-icon"><Send className="h-3.5 w-3.5" /></span>
            <span className="uiverse-pill-label">
              {sendingTest ? "Sending..." : "Send Test Email"}
            </span>
          </button>
        </div>
      </form>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab("preferences")}
          className={`px-4 py-2.5 text-sm font-bold border-b-2 transition-colors ${
            activeTab === "preferences"
              ? "border-[#051336] text-[#051336]"
              : "border-transparent text-slate-500 hover:text-slate-700"
          }`}
        >
          Notification Preferences & Recipients
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("logs")}
          className={`px-4 py-2.5 text-sm font-bold border-b-2 transition-colors ${
            activeTab === "logs"
              ? "border-[#051336] text-[#051336]"
              : "border-transparent text-slate-500 hover:text-slate-700"
          }`}
        >
          Email Delivery Logs ({summary.total})
        </button>
      </div>

      {/* Preferences Panel */}
      {activeTab === "preferences" && (
        <div className="space-y-4">
          {loadingPrefs ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Loading notification categories...
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {categories.map((cat) => (
                  <div
                    key={cat.category}
                    className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900">
                            {cat.label}
                          </h3>
                          {cat.isMandatory && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              <Lock className="h-2.5 w-2.5" />
                              Mandatory
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-1">{cat.description}</p>
                      </div>

                      <button
                        type="button"
                        disabled={cat.isMandatory}
                        onClick={() => handleToggleCategory(cat.category)}
                        title={
                          cat.isMandatory
                            ? "Critical security and account notifications cannot be disabled."
                            : "Toggle category email delivery"
                        }
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                          cat.isMandatory
                            ? "bg-emerald-600 opacity-75 cursor-not-allowed"
                            : cat.isEnabled
                              ? "bg-emerald-600 cursor-pointer"
                              : "bg-slate-300 cursor-pointer"
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                            cat.isEnabled || cat.isMandatory
                              ? "translate-x-6"
                              : "translate-x-1"
                          }`}
                        />
                      </button>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        Additional Recipient Emails (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={customDrafts[cat.category] || ""}
                        onChange={(e) =>
                          setCustomDrafts((prev) => ({
                            ...prev,
                            [cat.category]: e.target.value,
                          }))
                        }
                        placeholder="e.g. alerts@school.org, coordinator@school.org"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  title="Save Notification Preferences"
                  aria-label="Save Notification Preferences"
                  disabled={savingPrefs}
                  onClick={handleSavePreferences}
                  className="uiverse-pill-btn bg-[#051336] text-white hover:bg-[#0A2A6E]"
                >
                  <span className="uiverse-pill-icon"><Save className="h-4 w-4" /></span>
                  <span className="uiverse-pill-label">
                    {savingPrefs ? "Saving..." : "Save Preferences"}
                  </span>
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Delivery Logs Panel */}
      {activeTab === "logs" && (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search recipient email, subject, or event..."
                className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-slate-400" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <option value="ALL">All Statuses</option>
                <option value="SENT">SENT</option>
                <option value="RETRYING">RETRYING</option>
                <option value="FAILED">FAILED</option>
                <option value="SKIPPED">SKIPPED</option>
                <option value="QUEUED">QUEUED</option>
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <option value="ALL">All Categories</option>
                {categories.map((c) => (
                  <option key={c.category} value={c.category}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-bold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Event</th>
                  {mode === "MASTER" && <th className="px-4 py-3">School</th>}
                  <th className="px-4 py-3">Recipient</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Provider ID / Error</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loadingLogs ? (
                  <tr>
                    <td
                      colSpan={mode === "MASTER" ? 8 : 7}
                      className="px-4 py-8 text-center text-slate-500"
                    >
                      Loading email delivery logs...
                    </td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={mode === "MASTER" ? 8 : 7}
                      className="px-4 py-8 text-center text-slate-500"
                    >
                      No email notifications logged yet matching the active filter.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 whitespace-nowrap text-slate-500">
                        {formatDate(log.sentAt || log.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {log.eventKey}
                        </div>
                        <div className="text-[10px] text-slate-500">{log.category}</div>
                      </td>
                      {mode === "MASTER" && (
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-800">
                            {log.schoolName}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {log.schoolCode}
                          </div>
                        </td>
                      )}
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800">
                          {log.recipientEmail}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {log.recipientAudience}
                        </div>
                      </td>
                      <td className="px-4 py-3 max-w-[260px] truncate text-slate-700">
                        {log.subject}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            log.status === "SENT"
                              ? "bg-emerald-100 text-emerald-800"
                              : log.status === "FAILED"
                                ? "bg-rose-100 text-rose-800"
                                : log.status === "RETRYING"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {log.status}
                        </span>
                        {log.retryCount > 0 && (
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            Retries: {log.retryCount}/{log.maxRetries}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 max-w-[220px]">
                        {log.providerMessageId ? (
                          <code className="text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                            {log.providerMessageId}
                          </code>
                        ) : log.errorDetails ? (
                          <span className="text-[11px] text-rose-600 line-clamp-2">
                            {log.errorDetails}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {(log.status === "FAILED" || log.status === "RETRYING") && (
                          <button
                            type="button"
                            disabled={retryingId === log.id}
                            onClick={() => handleRetryLog(log.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                          >
                            <RotateCcw className="h-3 w-3" />
                            {retryingId === log.id ? "Retrying..." : "Retry"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
