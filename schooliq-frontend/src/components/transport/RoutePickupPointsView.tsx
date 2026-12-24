"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Route, Plus, Trash2, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { TransportErpNav } from "./TransportErpNav";
import { useToast } from "@/components/ui/Toast";

export const RoutePickupPointsView: React.FC = () => {
  const { toast } = useToast();
  const [routes, setRoutes] = useState<Array<Record<string, any>>>([]);
  const [points, setPoints] = useState<Array<Record<string, any>>>([]);
  const [mappings, setMappings] = useState<Array<Record<string, any>>>([]);
  const [routeId, setRouteId] = useState("");
  const [pickupPointId, setPickupPointId] = useState("");
  const [sequence, setSequence] = useState("1");
  const [pickupTime, setPickupTime] = useState("07:30");
  const [dropTime, setDropTime] = useState("14:30");
  const [monthlyFee, setMonthlyFee] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/school/transport/bootstrap", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      const rts = Array.isArray(json?.routes) ? json.routes : [];
      const pps = Array.isArray(json?.pickupPoints) ? json.pickupPoints : [];
      setRoutes(rts);
      setPoints(pps);
      setMappings(Array.isArray(json?.routePickupPoints) ? json.routePickupPoints : []);
      if (!routeId && rts.length > 0) setRouteId(rts[0].id);
      if (!pickupPointId && pps.length > 0) setPickupPointId(pps[0].id);
    } finally {
      setIsLoading(false);
    }
  }, [routeId, pickupPointId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSave = async () => {
    if (!routeId || !pickupPointId) {
      toast({ title: "Select both Route and Pickup Point.", variant: "danger" });
      return;
    }
    setIsSaving(true);
    try {
      const pt = points.find((p) => p.id === pickupPointId);
      const res = await fetch("/api/school/transport/route-pickup-points", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          routeId,
          pickupPointId,
          sequence: Number(sequence || 1),
          pickupTime,
          dropTime,
          monthlyFee: monthlyFee ? Number(monthlyFee) : Number(pt?.monthlyFee || 0),
        }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Pickup point added to route!", variant: "success" });
      await loadData();
    } catch {
      toast({ title: "Could not save route pickup point", variant: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/school/transport/route-pickup-points/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Stop removed from route.", variant: "success" });
      await loadData();
    } catch {
      toast({ title: "Could not remove stop", variant: "danger" });
    }
  };

  const sortedMappings = useMemo(
    () =>
      [...mappings].sort((a, b) => {
        if (a.routeId !== b.routeId) return String(a.routeId).localeCompare(String(b.routeId));
        return Number(a.sequence || 0) - Number(b.sequence || 0);
      }),
    [mappings]
  );

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Route Pickup Points"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Transport", href: "/transport/route-master" },
          { label: "Route Pickup Points" },
        ]}
      />
      <TransportErpNav />

      <Card>
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 items-end">
          <div className="lg:col-span-2">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Route *
            </label>
            <select
              value={routeId}
              onChange={(e) => setRouteId(e.target.value)}
              className="cursor-pointer w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
            >
              <option value="">Select Route</option>
              {routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.routeName}
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-2">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Pickup Point *
            </label>
            <select
              value={pickupPointId}
              onChange={(e) => setPickupPointId(e.target.value)}
              className="cursor-pointer w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
            >
              <option value="">Select Pickup Point</option>
              {points.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (₹{p.monthlyFee})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Stop #
            </label>
            <input
              type="number"
              min={1}
              value={sequence}
              onChange={(e) => setSequence(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Pickup / Drop
            </label>
            <div className="flex gap-1">
              <input
                type="time"
                value={pickupTime}
                onChange={(e) => setPickupTime(e.target.value)}
                className="w-1/2 h-9 px-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
              />
              <input
                type="time"
                value={dropTime}
                onChange={(e) => setDropTime(e.target.value)}
                className="w-1/2 h-9 px-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
              />
            </div>
          </div>
          <Button
            className="cursor-pointer h-9 bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
            isLoading={isSaving}
            onClick={() => void handleSave()}
            leftIcon={<Plus className="h-3.5 w-3.5" />}
          >
            Add Stop
          </Button>
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 font-bold">
          <Route className="h-4 w-4 text-indigo-600" />
          <span>Mapped Route Stops ({sortedMappings.length})</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[10px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Stop #</th>
                <th className="py-3 px-4">Route</th>
                <th className="py-3 px-4">Pickup Point</th>
                <th className="py-3 px-4">Pickup Time</th>
                <th className="py-3 px-4">Drop Time</th>
                <th className="py-3 px-4 text-right">Monthly Fee (₹)</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center">
                    <OrbitLoader size="sm" label="loading" />
                  </td>
                </tr>
              ) : sortedMappings.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No pickup points mapped to routes yet.
                  </td>
                </tr>
              ) : (
                sortedMappings.map((m) => {
                  const rt = routes.find((r) => r.id === m.routeId);
                  const pt = points.find((p) => p.id === m.pickupPointId);
                  return (
                    <tr key={m.id}>
                      <td className="py-2.5 px-4 font-mono font-bold">#{m.sequence}</td>
                      <td className="py-2.5 px-4 font-bold">{rt?.routeName || m.routeId}</td>
                      <td className="py-2.5 px-4 font-semibold">{pt?.name || m.pickupPointId}</td>
                      <td className="py-2.5 px-4 font-mono">{m.pickupTime}</td>
                      <td className="py-2.5 px-4 font-mono">{m.dropTime}</td>
                      <td className="py-2.5 px-4 text-right font-bold text-emerald-600">
                        ₹{Number(m.monthlyFee || 0).toLocaleString("en-IN")}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          title="Remove Stop"
                          aria-label="Remove Stop"
                          onClick={() => void handleDelete(m.id)}
                          className="uiverse-pill-btn uiverse-pill-sm bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400"
                        >
                          <span className="uiverse-pill-icon"><Trash2 className="h-3.5 w-3.5" /></span>
                          <span className="uiverse-pill-label">Remove</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
