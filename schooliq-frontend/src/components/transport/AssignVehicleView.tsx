"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Link2, Plus, Trash2, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { TransportErpNav } from "./TransportErpNav";
import { useToast } from "@/components/ui/Toast";

export const AssignVehicleView: React.FC = () => {
  const { toast } = useToast();
  const [routes, setRoutes] = useState<Array<Record<string, any>>>([]);
  const [vehicles, setVehicles] = useState<Array<Record<string, any>>>([]);
  const [assignments, setAssignments] = useState<Array<Record<string, any>>>([]);
  const [routeId, setRouteId] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [shift, setShift] = useState("Morning & Afternoon");
  const [notes, setNotes] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/school/transport/bootstrap", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      const rts = Array.isArray(json?.routes) ? json.routes : [];
      const vehs = Array.isArray(json?.vehicles) ? json.vehicles : [];
      setRoutes(rts);
      setVehicles(vehs);
      setAssignments(Array.isArray(json?.vehicleAssignments) ? json.vehicleAssignments : []);
      if (!routeId && rts.length > 0) setRouteId(rts[0].id);
      if (!vehicleId && vehs.length > 0) setVehicleId(vehs[0].id);
    } finally {
      setIsLoading(false);
    }
  }, [routeId, vehicleId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAssign = async () => {
    if (!routeId || !vehicleId) {
      toast({ title: "Select both Route and Vehicle.", variant: "danger" });
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch("/api/school/transport/assign-vehicle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ routeId, vehicleId, shift, notes }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Vehicle assigned to route!", variant: "success" });
      setNotes("");
      await loadData();
    } catch {
      toast({ title: "Could not assign vehicle", variant: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/school/transport/assign-vehicle/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Assignment removed.", variant: "success" });
      await loadData();
    } catch {
      toast({ title: "Could not remove assignment", variant: "danger" });
    }
  };

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Assign Vehicle"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Transport", href: "/transport/route-master" },
          { label: "Assign Vehicle" },
        ]}
      />
      <TransportErpNav />

      <Card>
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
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
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Vehicle *
            </label>
            <select
              value={vehicleId}
              onChange={(e) => setVehicleId(e.target.value)}
              className="cursor-pointer w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
            >
              <option value="">Select Vehicle</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.vehicleNo} ({v.driverName || "No Driver"})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Shift
            </label>
            <select
              value={shift}
              onChange={(e) => setShift(e.target.value)}
              className="cursor-pointer w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
            >
              <option value="Morning & Afternoon">Morning &amp; Afternoon</option>
              <option value="Morning Only">Morning Only</option>
              <option value="Afternoon Only">Afternoon Only</option>
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Notes
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional note..."
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
            />
          </div>
          <Button
            className="cursor-pointer h-9 bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
            isLoading={isSaving}
            onClick={() => void handleAssign()}
            leftIcon={<Plus className="h-3.5 w-3.5" />}
          >
            Assign Vehicle
          </Button>
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 font-bold">
          <Link2 className="h-4 w-4 text-indigo-600" />
          <span>Route ↔ Vehicle Assignments ({assignments.length})</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[10px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Route</th>
                <th className="py-3 px-4">Vehicle</th>
                <th className="py-3 px-4">Driver</th>
                <th className="py-3 px-4">Shift</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center">
                    <OrbitLoader size="sm" label="loading" />
                  </td>
                </tr>
              ) : assignments.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    No vehicles assigned to routes yet.
                  </td>
                </tr>
              ) : (
                assignments.map((a) => {
                  const rt = routes.find((r) => r.id === a.routeId);
                  const veh = vehicles.find((v) => v.id === a.vehicleId);
                  return (
                    <tr key={a.id}>
                      <td className="py-2.5 px-4 font-bold">{rt?.routeName || a.routeId}</td>
                      <td className="py-2.5 px-4 font-mono font-bold text-indigo-600">
                        {veh?.vehicleNo || a.vehicleId}
                      </td>
                      <td className="py-2.5 px-4">
                        {veh?.driverName || "-"} {veh?.driverPhone ? `(${veh.driverPhone})` : ""}
                      </td>
                      <td className="py-2.5 px-4">{a.shift}</td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          title="Remove Assignment"
                          aria-label="Remove Assignment"
                          onClick={() => void handleDelete(a.id)}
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
