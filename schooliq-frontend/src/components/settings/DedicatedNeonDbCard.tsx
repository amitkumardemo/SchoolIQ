"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Database,
  ShieldCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  ArrowRightLeft,
  ExternalLink,
  BookOpen,
  Copy,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";

interface DedicatedDbStatus {
  enabled: boolean;
  hasUrl: boolean;
  maskedUrl: string;
  host: string;
  schemaInitialized: boolean;
  lastSyncedAt: string | null;
  lastTransferSummary: Record<string, number> | null;
}

export const DedicatedNeonDbCard: React.FC = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<DedicatedDbStatus | null>(null);
  const [databaseUrl, setDatabaseUrl] = useState("");
  const [showUrl, setShowUrl] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [purgePlatformData, setPurgePlatformData] = useState(true);
  const [busyAction, setBusyAction] = useState<"" | "test" | "init" | "transfer" | "save">("");

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/school/database", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setStatus(json);
        setEnabled(Boolean(json.enabled));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleTest = async () => {
    if (!databaseUrl.trim()) {
      toast({ title: "Enter your Neon PostgreSQL URL to test.", variant: "danger" });
      return;
    }
    setBusyAction("test");
    try {
      const res = await fetch("/api/school/database/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ databaseUrl }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Connection test failed.");
      toast({
        title: `Connected to ${json.host} (${json.latencyMs}ms)!`,
        variant: "success",
      });
    } catch (err: any) {
      toast({ title: err?.message || "Connection failed.", variant: "danger" });
    } finally {
      setBusyAction("");
    }
  };

  const handleInitSchema = async () => {
    setBusyAction("init");
    try {
      const res = await fetch("/api/school/database/init-schema", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(databaseUrl.trim() ? { databaseUrl } : {}),
          purgePlatformData,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Schema init failed.");
      toast({ title: json.message || "Tables initialized!", variant: "success" });
      await loadStatus();
    } catch (err: any) {
      toast({ title: err?.message || "Schema initialization failed.", variant: "danger" });
    } finally {
      setBusyAction("");
    }
  };

  const handleSave = async (nextEnabled = enabled) => {
    setBusyAction("save");
    try {
      const res = await fetch("/api/school/database/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(databaseUrl.trim() ? { databaseUrl } : {}),
          enabled: nextEnabled,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed to save database config.");
      setStatus(json);
      setEnabled(Boolean(json.enabled));
      setDatabaseUrl("");
      toast({
        title: json.enabled
          ? "Dedicated Neon DB encrypted & activated!"
          : "Dedicated Neon DB config saved.",
        variant: "success",
      });
    } catch (err: any) {
      toast({ title: err?.message || "Could not save DB settings.", variant: "danger" });
    } finally {
      setBusyAction("");
    }
  };

  const handleTransfer = async () => {
    setBusyAction("transfer");
    try {
      const res = await fetch("/api/school/database/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(databaseUrl.trim() ? { databaseUrl } : {}),
          purgePlatformData,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Transfer failed.");
      toast({ title: json.message || "School data transferred!", variant: "success" });
      await loadStatus();
    } catch (err: any) {
      toast({ title: err?.message || "Data transfer failed.", variant: "danger" });
    } finally {
      setBusyAction("");
    }
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-2xs text-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-600 flex items-center justify-center">
            <Database className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span>Dedicated Neon PostgreSQL Database (BYOD)</span>
              {status?.enabled && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                  Active
                </span>
              )}
            </h3>
            <p className="text-[11px] text-slate-500">
              AES-256-GCM encrypted per-school database isolation. Operational data lives on your own Neon DB.
            </p>
          </div>
        </div>
        <button
          type="button"
          title="Refresh Status"
          aria-label="Refresh Status"
          onClick={() => void loadStatus()}
          className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 self-start"
        >
          <span className="uiverse-pill-icon"><RefreshCw className="h-3.5 w-3.5" /></span>
          <span className="uiverse-pill-label">Refresh</span>
        </button>
      </div>

      {loading ? (
        <div className="py-6 flex justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-teal-600" />
        </div>
      ) : (
        <>
          {status?.hasUrl && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                <span>Saved Encrypted Connection: {status.host}</span>
              </div>
              <p className="font-mono text-[10.5px] text-slate-500 break-all">
                {status.maskedUrl}
              </p>
              <p className="text-[10.5px] text-slate-500">
                Schema Initialized:{" "}
                <strong>{status.schemaInitialized ? "Yes" : "No"}</strong>
                {status.lastSyncedAt
                  ? ` · Last Transferred: ${new Date(status.lastSyncedAt).toLocaleString("en-IN")}`
                  : ""}
              </p>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
              Neon PostgreSQL Connection URL
            </label>
            <div className="relative">
              <input
                type={showUrl ? "text" : "password"}
                value={databaseUrl}
                onChange={(e) => setDatabaseUrl(e.target.value)}
                placeholder={
                  status?.hasUrl
                    ? "Leave blank to keep saved encrypted URL, or paste new postgresql://..."
                    : "postgresql://neondb_owner:...@ep-xxx.aws.neon.tech/neondb?sslmode=require"
                }
                className="w-full h-10 pl-3 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs outline-none focus:ring-2 focus:ring-teal-500"
              />
              <button
                type="button"
                onClick={() => setShowUrl((v) => !v)}
                className="cursor-pointer absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showUrl ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
            />
            <span>Enable Dedicated Neon DB routing for this school</span>
          </label>

          <label className="flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300 cursor-pointer">
            <input
              type="checkbox"
              checked={purgePlatformData}
              onChange={(e) => setPurgePlatformData(e.target.checked)}
            />
            <span>
              Move &amp; Delete school operational data from Platform DB after transfer (keep data only on school&apos;s Neon DB)
            </span>
          </label>

          <div className="flex flex-wrap gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              isLoading={busyAction === "test"}
              onClick={() => void handleTest()}
              className="cursor-pointer"
            >
              1. Test Connection
            </Button>
            <Button
              type="button"
              variant="outline"
              isLoading={busyAction === "init"}
              onClick={() => void handleInitSchema()}
              className="cursor-pointer"
            >
              2. Initialize Tables
            </Button>
            <Button
              type="button"
              variant="outline"
              isLoading={busyAction === "transfer"}
              onClick={() => void handleTransfer()}
              className="cursor-pointer border-indigo-300 text-indigo-700"
              leftIcon={<ArrowRightLeft className="h-3.5 w-3.5" />}
            >
              3. Transfer School Data
            </Button>
            <Button
              type="button"
              isLoading={busyAction === "save"}
              onClick={() => void handleSave(enabled)}
              className="cursor-pointer bg-[#081B4B] hover:bg-[#0f2766] text-white font-bold"
              leftIcon={<CheckCircle2 className="h-3.5 w-3.5 text-[#00BFA6]" />}
            >
              Save &amp; Apply
            </Button>
          </div>

          {/* Step-by-Step Neon PostgreSQL Setup Guide */}
          <div className="mt-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-teal-600" />
                <h4 className="text-xs font-extrabold text-slate-900 dark:text-white">
                  Step-by-Step Guide: Neon PostgreSQL Connection URL Kaise Nikalein?
                </h4>
              </div>
              <a
                href="https://console.neon.tech/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold self-start sm:self-center shadow-2xs"
              >
                <span>Open Neon Console</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Numbered Steps */}
              <ol className="lg:col-span-7 space-y-2 text-[11.5px] text-slate-700 dark:text-slate-300 leading-relaxed">
                <li>
                  <strong>1. Neon Account Open Karein:</strong> Upar{" "}
                  <a
                    href="https://console.neon.tech/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 font-bold underline"
                  >
                    console.neon.tech
                  </a>{" "}
                  par click karke Google / GitHub / Email se Sign In karein.
                </li>
                <li>
                  <strong>2. New Project Banayein:</strong>{" "}
                  <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-semibold">
                    + New Project
                  </span>{" "}
                  click karein → Project Name mein school ka naam dalein (e.g.{" "}
                  <code className="font-mono">SRPS-DB</code>) → Region{" "}
                  <strong>Asia Pacific (Singapore)</strong> select karke{" "}
                  <strong>Create Project</strong> dabayein.
                </li>
                <li>
                  <strong>3. Connect Button Dabayein:</strong> Project Dashboard khulne par upar{" "}
                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                    Connect
                  </span>{" "}
                  button par click karein.
                </li>
                <li>
                  <strong>4. Connection String Copy Karein:</strong> Modal mein{" "}
                  <strong>Branch:</strong> <code>main</code>, <strong>Database:</strong>{" "}
                  <code>neondb</code>, <strong>Role:</strong> <code>neondb_owner</code> select
                  rakhein aur <code>postgresql://...</code> URL ko{" "}
                  <strong>Copy</strong> kar lein.
                </li>
                <li>
                  <strong>5. SchoolIQ mein Connect &amp; Transfer Karein:</strong> Upar box mein
                  URL paste karein aur sequence mein click karein:{" "}
                  <strong>1. Test Connection</strong> → <strong>2. Initialize Tables</strong> →{" "}
                  <strong>3. Transfer School Data</strong> → Checkbox ON karke{" "}
                  <strong>Save &amp; Apply</strong>!
                </li>
              </ol>

              {/* Visual Neon Console Reference Card */}
              <div className="lg:col-span-5 rounded-xl border border-slate-300 dark:border-slate-700 bg-[#0B1220] text-slate-100 p-3.5 space-y-2.5 shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-700/80 pb-2">
                  <span className="text-[10.5px] font-bold text-emerald-400">
                    Neon Console → Connect to your database
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-bold">
                    Visual Guide
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                  <div className="p-1.5 rounded bg-slate-800/90 border border-slate-700">
                    <span className="text-slate-400 block">Branch</span>
                    <strong className="text-white">main</strong>
                  </div>
                  <div className="p-1.5 rounded bg-slate-800/90 border border-slate-700">
                    <span className="text-slate-400 block">Database</span>
                    <strong className="text-white">neondb</strong>
                  </div>
                  <div className="p-1.5 rounded bg-slate-800/90 border border-slate-700">
                    <span className="text-slate-400 block">Role</span>
                    <strong className="text-white">neondb_owner</strong>
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-slate-900 border border-emerald-500/40 flex items-center justify-between gap-2">
                  <code className="text-[9.5px] text-emerald-300 font-mono truncate">
                    postgresql://neondb_owner:npg_xxxx@ep-xxx.aws.neon.tech/neondb?sslmode=require
                  </code>
                  <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-bold">
                    <Copy className="h-2.5 w-2.5" /> Copy
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 leading-snug">
                  Tip: &ldquo;Connection pooling&rdquo; OFF ya ON dono chalenge, bas URL{" "}
                  <code className="text-slate-200">sslmode=require</code> ke sath hona chahiye.
                </p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
