"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Bus,
  Calendar,
  CheckCircle2,
  QrCode,
  RefreshCw,
  Users,
} from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";

interface BoardedStudent {
  studentId: string;
  admissionNo: string;
  name: string;
  classLabel: string;
  morningAt: string | null;
  returnAt: string | null;
}

interface BoardingSummary {
  date: string;
  vehicle: { id: string; registrationNumber: string; capacity: number } | null;
  capacity: number;
  morningBoardedCount: number;
  returnBoardedCount: number;
  missingOnReturnCount: number;
  missingOnReturn: BoardedStudent[];
  morningBoarded: BoardedStudent[];
  returnBoarded: BoardedStudent[];
}

export default function BusBoardingAlertsPage() {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [vehicles, setVehicles] = useState<Array<{ id: string; registrationNumber: string }>>([]);
  const [vehicleId, setVehicleId] = useState("");
  const [tripType, setTripType] = useState<"PICKUP" | "DROP">("DROP");
  const [admInput, setAdmInput] = useState("");
  const [scanning, setScanning] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [summary, setSummary] = useState<BoardingSummary | null>(null);

  const loadVehicles = useCallback(async () => {
    const res = await fetch("/api/v1/transport/vehicles", { cache: "no-store" });
    if (res.ok) {
      const list = await res.json();
      setVehicles(Array.isArray(list) ? list : []);
      if (!vehicleId && Array.isArray(list) && list.length > 0) {
        setVehicleId(list[0].id);
      }
    }
  }, [vehicleId]);

  const loadSummary = useCallback(async () => {
    const qs = new URLSearchParams({ date });
    if (vehicleId) qs.set("vehicleId", vehicleId);
    const res = await fetch(`/api/v1/transport/boarding/summary?${qs.toString()}`, {
      cache: "no-store",
    });
    if (res.ok) setSummary(await res.json());
  }, [date, vehicleId]);

  useEffect(() => {
    loadVehicles();
  }, [loadVehicles]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!admInput.trim()) return;
    setScanning(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/transport/boarding/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vehicleId: vehicleId || undefined,
          tripType,
          admissionNo: admInput.trim(),
          date,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "err", msg: data?.message || data?.error || "Scan failed." });
        return;
      }
      setFeedback({
        type: "ok",
        msg: data.alreadyScanned
          ? `${data.studentName} (${data.classLabel}) already marked for ${tripType}.`
          : `${data.studentName} (${data.classLabel}) marked BOARDED (${tripType})!`,
      });
      setAdmInput("");
      await loadSummary();
    } finally {
      setScanning(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-[1440px] space-y-5 px-3 py-4 sm:px-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#06345C] via-[#085A8C] to-[#087E91] p-5 text-white shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
              <QrCode className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold sm:text-xl">
                Bus Boarding &amp; Missing Student Alert
              </h1>
              <p className="text-xs text-sky-100">
                Subah vs Shaam mismatch check • Day-wise boarded &amp; left-behind report
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={vehicleId}
              onChange={(e) => setVehicleId(e.target.value)}
              className="rounded-xl bg-white/15 px-3 py-2 text-xs font-bold text-white outline-none [&_option]:text-slate-900"
            >
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.registrationNumber}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold">
              <Calendar className="h-3.5 w-3.5" />
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="bg-transparent text-xs font-bold text-white outline-none [color-scheme:dark]"
              />
            </label>
            <button
              type="button"
              onClick={loadSummary}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-bold hover:bg-white/25"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-700/70 dark:bg-[#112240]">
            <p className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
              <Bus className="h-3.5 w-3.5" /> Bus Capacity
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#0F294A] dark:text-white">
              {summary?.capacity ?? 0}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-700/70 dark:bg-[#112240]">
            <p className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
              <Users className="h-3.5 w-3.5" /> Morning Boarded
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-blue-600 dark:text-blue-400">
              {summary?.morningBoardedCount ?? 0}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-700/70 dark:bg-[#112240]">
            <p className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
              <CheckCircle2 className="h-3.5 w-3.5" /> Return Boarded
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {summary?.returnBoardedCount ?? 0}
            </p>
          </div>
          <div
            className={`rounded-2xl border p-4 shadow-xs ${
              (summary?.missingOnReturnCount ?? 0) > 0
                ? "border-rose-300 bg-rose-50 dark:border-rose-500/40 dark:bg-rose-500/15"
                : "border-slate-200 bg-white dark:border-slate-700/70 dark:bg-[#112240]"
            }`}
          >
            <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-300 flex items-center gap-1">
              <AlertTriangle className="h-3.5 w-3.5" /> Missing (Left Behind)
            </p>
            <p className="mt-1 font-mono text-2xl font-extrabold text-rose-600 dark:text-rose-300">
              {summary?.missingOnReturnCount ?? 0}
            </p>
          </div>
        </div>

        {/* Missing Students Alert Banner */}
        {(summary?.missingOnReturnCount ?? 0) > 0 && (
          <div className="rounded-2xl border border-rose-300 bg-rose-50 p-4 dark:border-rose-500/40 dark:bg-rose-500/10">
            <div className="flex items-center gap-2 text-sm font-extrabold text-rose-700 dark:text-rose-300">
              <AlertTriangle className="h-5 w-5" />
              ALERT: {summary!.missingOnReturnCount} student(s) boarded this morning but have NOT
              boarded the return bus yet!
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {summary!.missingOnReturn.map((s) => (
                <div
                  key={s.studentId}
                  className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 shadow-2xs dark:border-rose-500/30 dark:bg-[#112240] dark:text-white"
                >
                  {s.name}{" "}
                  <span className="font-mono text-[10.5px] text-rose-600">
                    ({s.classLabel} • Adm: {s.admissionNo})
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Quick QR / Admission No Scan Form */}
        <form
          onSubmit={handleScan}
          className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-700/70 dark:bg-[#112240]"
        >
          <select
            value={tripType}
            onChange={(e) => setTripType(e.target.value as "PICKUP" | "DROP")}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold outline-none dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="PICKUP">Morning (PICKUP)</option>
            <option value="DROP">Afternoon (DROP)</option>
          </select>
          <input
            required
            value={admInput}
            onChange={(e) => setAdmInput(e.target.value)}
            placeholder="Scan Student QR or Enter Admission No..."
            className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono text-xs font-semibold outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
          />
          <button
            type="submit"
            disabled={scanning}
            className="cursor-pointer rounded-xl bg-[#06345C] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#085A8C] disabled:opacity-60"
          >
            {scanning ? "Marking..." : "Mark Boarded"}
          </button>
          {feedback && (
            <span
              className={`w-full text-xs font-bold ${
                feedback.type === "ok" ? "text-emerald-600" : "text-rose-600"
              }`}
            >
              {feedback.msg}
            </span>
          )}
        </form>

        {/* Day-wise Boarding Table */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-700/70 dark:bg-[#112240]">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500 dark:border-slate-700 dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-3">Adm No</th>
                <th className="px-4 py-3">Student Name</th>
                <th className="px-4 py-3">Class</th>
                <th className="px-4 py-3">Morning (PICKUP)</th>
                <th className="px-4 py-3">Afternoon (DROP)</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {!summary || summary.morningBoarded.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    Is date par abhi koi boarding scan record nahi hua hai.
                  </td>
                </tr>
              ) : (
                summary.morningBoarded.map((s) => {
                  const isMissing = !s.returnAt;
                  return (
                    <tr key={s.studentId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-mono font-bold">{s.admissionNo}</td>
                      <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                        {s.name}
                      </td>
                      <td className="px-4 py-3">{s.classLabel}</td>
                      <td className="px-4 py-3 font-mono text-blue-600">
                        {s.morningAt ? new Date(s.morningAt).toLocaleTimeString() : "—"}
                      </td>
                      <td className="px-4 py-3 font-mono text-emerald-600">
                        {s.returnAt ? new Date(s.returnAt).toLocaleTimeString() : "Not Scanned"}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            isMissing
                              ? "bg-rose-100 text-rose-700"
                              : "bg-emerald-100 text-emerald-700"
                          }`}
                        >
                          {isMissing ? "MISSING ON RETURN" : "SAFE / BOARDED"}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
}
