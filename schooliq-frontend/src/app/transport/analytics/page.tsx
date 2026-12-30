"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Fuel,
  Play,
  Pause,
  RotateCcw,
  ShieldAlert,
  Gauge,
  RefreshCw,
  Calendar,
} from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { LiveFleetLeafletMap } from "@/components/transport/LiveFleetLeafletMap";

interface VehicleMetric {
  vehicleId: string;
  registrationNumber: string;
  imei: string | null;
  isOnline: boolean;
  pointsCount: number;
  distanceKm: number;
  maxSpeedKmh: number;
  overspeedCount: number;
  stopCount: number;
  safetyScore: number;
}

interface PlaybackPoint {
  latitude: number;
  longitude: number;
  speedKmh: number;
  heading: number;
  recordedAt: string;
}

export default function TransportAnalyticsPage() {
  const [tab, setTab] = useState<"fuel" | "playback" | "scorecard">("fuel");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [speedLimit, setSpeedLimit] = useState(60);
  const [fuelPrice, setFuelPrice] = useState(90);
  const [mileageMap, setMileageMap] = useState<Record<string, number>>({});
  const [manualFillMap, setManualFillMap] = useState<Record<string, number>>({});

  const [vehicles, setVehicles] = useState<VehicleMetric[]>([]);
  const [loading, setLoading] = useState(true);

  // Playback state
  const [playbackVehicleId, setPlaybackVehicleId] = useState("");
  const [playbackPoints, setPlaybackPoints] = useState<PlaybackPoint[]>([]);
  const [playbackIdx, setPlaybackIdx] = useState(0);
  const [playing, setPlaying] = useState(false);

  const loadMetrics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/v1/transport/analytics/fuel?date=${encodeURIComponent(date)}&speedLimit=${speedLimit}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        const rows: VehicleMetric[] = Array.isArray(data?.vehicles) ? data.vehicles : [];
        setVehicles(rows);
        if (!playbackVehicleId && rows.length > 0) {
          setPlaybackVehicleId(rows[0].vehicleId);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [date, speedLimit, playbackVehicleId]);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  const loadPlayback = useCallback(async () => {
    if (!playbackVehicleId) return;
    setPlaying(false);
    setPlaybackIdx(0);
    const res = await fetch(
      `/api/v1/transport/analytics/playback?vehicleId=${encodeURIComponent(playbackVehicleId)}&date=${encodeURIComponent(date)}`,
      { cache: "no-store" }
    );
    if (res.ok) {
      const data = await res.json();
      setPlaybackPoints(Array.isArray(data?.points) ? data.points : []);
    }
  }, [playbackVehicleId, date]);

  useEffect(() => {
    if (tab === "playback" && playbackVehicleId) {
      loadPlayback();
    }
  }, [tab, playbackVehicleId, date, loadPlayback]);

  useEffect(() => {
    if (!playing || playbackPoints.length === 0) return;
    const t = setInterval(() => {
      setPlaybackIdx((prev) => {
        if (prev + 1 >= playbackPoints.length) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 500);
    return () => clearInterval(t);
  }, [playing, playbackPoints.length]);

  const activePlaybackVehicle = vehicles.find((v) => v.vehicleId === playbackVehicleId);
  const currentPoint = playbackPoints[playbackIdx] || null;

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-[1440px] space-y-5 px-3 py-4 sm:px-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#06345C] via-[#085A8C] to-[#087E91] p-5 text-white shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
              <Fuel className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold sm:text-xl">
                Fuel Calculator, Playback &amp; Scorecard
              </h1>
              <p className="text-xs text-sky-100">
                Real GPS distance • Auto diesel cost • Route history replay • Safety score
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
              onClick={loadMetrics}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-bold hover:bg-white/25"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs dark:border-slate-700/70 dark:bg-[#112240]">
          {(
            [
              { id: "fuel", label: "Auto Fuel & Diesel Calculator", icon: Fuel },
              { id: "playback", label: "Route Playback Replay", icon: Play },
              { id: "scorecard", label: "Alerts & Driver Scorecard", icon: ShieldAlert },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                  tab === t.id
                    ? "bg-[#06345C] text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {tab === "fuel" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-700/70 dark:bg-[#112240]">
              <div>
                <label className="block text-[10.5px] font-bold uppercase text-slate-500">
                  Diesel / Fuel Rate (₹ / Litre)
                </label>
                <input
                  type="number"
                  min={1}
                  value={fuelPrice}
                  onChange={(e) => setFuelPrice(Math.max(1, Number(e.target.value) || 0))}
                  className="mt-1 w-36 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs font-bold outline-none dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <p className="text-xs text-slate-500">
                Har bus ka <b>Average (km/L)</b> aur <b>Manual Fill (L)</b> daalein — GPS distance
                se real fuel cost &amp; mismatch alert auto-calculate hoga!
              </p>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-700/70 dark:bg-[#112240]">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500 dark:border-slate-700 dark:bg-slate-800/60">
                  <tr>
                    <th className="px-4 py-3">Bus Reg. No</th>
                    <th className="px-4 py-3">GPS Distance</th>
                    <th className="px-4 py-3">Avg (km/L)</th>
                    <th className="px-4 py-3">Est. Fuel Used</th>
                    <th className="px-4 py-3">Est. Fuel Cost</th>
                    <th className="px-4 py-3">Manual Fill (L)</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                        Calculating GPS distance...
                      </td>
                    </tr>
                  ) : vehicles.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                        No vehicles registered yet.
                      </td>
                    </tr>
                  ) : (
                    vehicles.map((v) => {
                      const avg = mileageMap[v.vehicleId] ?? 5;
                      const estFuel = avg > 0 ? v.distanceKm / avg : 0;
                      const estCost = estFuel * fuelPrice;
                      const manualFill = manualFillMap[v.vehicleId] ?? 0;
                      const mismatch = manualFill > 0 && manualFill > estFuel + 3;

                      return (
                        <tr key={v.vehicleId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="px-4 py-3 font-mono font-bold text-slate-900 dark:text-white">
                            {v.registrationNumber}
                          </td>
                          <td className="px-4 py-3 font-mono font-bold text-blue-600 dark:text-blue-400">
                            {v.distanceKm.toFixed(2)} km
                          </td>
                          <td className="px-4 py-3">
                            <input
                              type="number"
                              step="0.5"
                              min="1"
                              value={avg}
                              onChange={(e) =>
                                setMileageMap((m) => ({
                                  ...m,
                                  [v.vehicleId]: Math.max(1, Number(e.target.value) || 1),
                                }))
                              }
                              className="w-20 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
                            />
                          </td>
                          <td className="px-4 py-3 font-mono font-bold">
                            {estFuel.toFixed(2)} L
                          </td>
                          <td className="px-4 py-3 font-mono font-extrabold text-emerald-700 dark:text-emerald-300">
                            ₹{estCost.toFixed(0)}
                          </td>
                          <td className="px-4 py-3">
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              value={manualFill || ""}
                              placeholder="0"
                              onChange={(e) =>
                                setManualFillMap((m) => ({
                                  ...m,
                                  [v.vehicleId]: Number(e.target.value) || 0,
                                }))
                              }
                              className="w-20 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
                            />
                          </td>
                          <td className="px-4 py-3">
                            {mismatch ? (
                              <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-bold text-rose-700">
                                Extra Fill Alert!
                              </span>
                            ) : (
                              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                                Normal
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "playback" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-700/70 dark:bg-[#112240]">
              <select
                value={playbackVehicleId}
                onChange={(e) => setPlaybackVehicleId(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold outline-none dark:border-slate-700 dark:bg-slate-800"
              >
                {vehicles.map((v) => (
                  <option key={v.vehicleId} value={v.vehicleId}>
                    {v.registrationNumber}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={playbackPoints.length === 0}
                onClick={() => setPlaying((p) => !p)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#06345C] px-4 py-2 text-xs font-bold text-white hover:bg-[#085A8C] disabled:opacity-50"
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {playing ? "Pause" : "Play Replay"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setPlaybackIdx(0);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>

              <span className="text-xs font-semibold text-slate-500">
                {playbackPoints.length > 0
                  ? `Point ${playbackIdx + 1} / ${playbackPoints.length} • ${
                      currentPoint ? `${currentPoint.speedKmh.toFixed(1)} km/h • ${new Date(currentPoint.recordedAt).toLocaleTimeString()}` : ""
                    }`
                  : "Is date par koi GPS history point nahi mila."}
              </span>
            </div>

            <LiveFleetLeafletMap
              vehicles={
                activePlaybackVehicle && currentPoint
                  ? [
                      {
                        vehicleId: activePlaybackVehicle.vehicleId,
                        registrationNumber: activePlaybackVehicle.registrationNumber,
                        imei: activePlaybackVehicle.imei,
                        isOnline: true,
                        location: currentPoint,
                      },
                    ]
                  : []
              }
              selectedVehicleId={activePlaybackVehicle?.vehicleId || null}
              heightClass="h-[460px]"
            />
          </div>
        )}

        {tab === "scorecard" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-700/70 dark:bg-[#112240]">
              <div className="flex items-center gap-2">
                <Gauge className="h-4 w-4 text-amber-600" />
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Overspeed Limit (km/h):
                </label>
                <input
                  type="number"
                  min={20}
                  max={120}
                  value={speedLimit}
                  onChange={(e) => setSpeedLimit(Math.max(20, Number(e.target.value) || 60))}
                  className="w-20 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs font-bold dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-700/70 dark:bg-[#112240]">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500 dark:border-slate-700 dark:bg-slate-800/60">
                  <tr>
                    <th className="px-4 py-3">Bus Reg. No</th>
                    <th className="px-4 py-3">Distance</th>
                    <th className="px-4 py-3">Max Speed</th>
                    <th className="px-4 py-3">Overspeed Alerts</th>
                    <th className="px-4 py-3">Stoppages</th>
                    <th className="px-4 py-3">Safety Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {vehicles.map((v) => (
                    <tr key={v.vehicleId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-mono font-bold text-slate-900 dark:text-white">
                        {v.registrationNumber}
                      </td>
                      <td className="px-4 py-3 font-mono">{v.distanceKm.toFixed(2)} km</td>
                      <td className="px-4 py-3 font-mono font-bold">
                        {v.maxSpeedKmh.toFixed(1)} km/h
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            v.overspeedCount > 0
                              ? "bg-rose-100 text-rose-700"
                              : "bg-emerald-100 text-emerald-700"
                          }`}
                        >
                          {v.overspeedCount}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono">{v.stopCount}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`font-mono text-sm font-extrabold ${
                            v.safetyScore >= 85
                              ? "text-emerald-600"
                              : v.safetyScore >= 60
                                ? "text-amber-600"
                                : "text-rose-600"
                          }`}
                        >
                          {v.safetyScore} / 100
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
