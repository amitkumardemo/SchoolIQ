"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Copy, FileSpreadsheet, Download, Printer } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { TransportErpNav } from "./TransportErpNav";
import { useToast } from "@/components/ui/Toast";

interface RouteItem {
  id: string;
  routeCode?: string;
  routeName: string;
  startPoint?: string;
  monthlyFare?: number;
}

export const TransportRouteListView: React.FC = () => {
  const { toast } = useToast();
  const [routes, setRoutes] = useState<RouteItem[]>([]);
  const [vehicles, setVehicles] = useState<Array<Record<string, any>>>([]);
  const [vehicleAssignments, setVehicleAssignments] = useState<Array<Record<string, any>>>([]);
  const [routePickupPoints, setRoutePickupPoints] = useState<Array<Record<string, any>>>([]);
  const [studentAssignments, setStudentAssignments] = useState<Array<Record<string, any>>>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/school/transport/bootstrap", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      setRoutes(Array.isArray(json?.routes) ? json.routes : []);
      setVehicles(Array.isArray(json?.vehicles) ? json.vehicles : []);
      setVehicleAssignments(Array.isArray(json?.vehicleAssignments) ? json.vehicleAssignments : []);
      setRoutePickupPoints(Array.isArray(json?.routePickupPoints) ? json.routePickupPoints : []);
      setStudentAssignments(Array.isArray(json?.studentAssignments) ? json.studentAssignments : []);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return routes
      .filter((r) => !q || `${r.routeName} ${r.routeCode} ${r.startPoint}`.toLowerCase().includes(q))
      .map((r) => {
        const va = vehicleAssignments.find((v) => v.routeId === r.id);
        const veh = va ? vehicles.find((v) => v.id === va.vehicleId) : null;
        const stopsCount = routePickupPoints.filter((rp) => rp.routeId === r.id).length;
        const studentsCount = studentAssignments.filter((sa) => sa.routeId === r.id).length;
        return {
          ...r,
          vehicleNo: veh?.vehicleNo || "Unassigned",
          driverName: veh?.driverName || "-",
          driverPhone: veh?.driverPhone || "",
          stopsCount,
          studentsCount,
        };
      });
  }, [routes, vehicles, vehicleAssignments, routePickupPoints, studentAssignments, search]);

  const handleCopy = async () => {
    const txt = [
      ["Code", "Route Name", "Vehicle", "Driver", "Stops", "Students", "Fare (₹)"].join("\t"),
      ...rows.map((r) =>
        [
          r.routeCode || "-",
          r.routeName,
          r.vehicleNo,
          r.driverName,
          r.stopsCount,
          r.studentsCount,
          r.monthlyFare || 0,
        ].join("\t")
      ),
    ].join("\n");
    await navigator.clipboard?.writeText(txt).catch(() => {});
    toast({ title: "Route list copied to clipboard.", variant: "success" });
  };

  const handleExport = (ext: "csv" | "xls") => {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = [
      ["Code", "Route Name", "Vehicle", "Driver", "Stops", "Students", "Fare (₹)"].map(esc).join(","),
      ...rows.map((r) =>
        [
          r.routeCode || "-",
          r.routeName,
          r.vehicleNo,
          r.driverName,
          r.stopsCount,
          r.studentsCount,
          r.monthlyFare || 0,
        ]
          .map(esc)
          .join(",")
      ),
    ].join("\n");
    const blob = new Blob([csv], {
      type: ext === "xls" ? "application/vnd.ms-excel;charset=utf-8;" : "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `transport-route-list.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Transport Route List"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Transport", href: "/transport/route-master" },
          { label: "Transport Route List" },
        ]}
      />
      <TransportErpNav />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-[10px] font-bold uppercase text-slate-500">Total Routes</p>
            <p className="text-lg font-extrabold text-indigo-600 mt-1">{routes.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[10px] font-bold uppercase text-slate-500">Total Vehicles</p>
            <p className="text-lg font-extrabold text-emerald-600 mt-1">{vehicles.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[10px] font-bold uppercase text-slate-500">Total Stops Mapped</p>
            <p className="text-lg font-extrabold text-sky-600 mt-1">{routePickupPoints.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[10px] font-bold uppercase text-slate-500">Assigned Students</p>
            <p className="text-lg font-extrabold text-amber-500 mt-1">{studentAssignments.length}</p>
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search routes..."
            className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none w-56"
          />
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              title="Copy Table"
              aria-label="Copy Table"
              onClick={() => void handleCopy()}
              className="uiverse-pill-btn uiverse-pill-sm bg-slate-600 hover:bg-slate-700 text-white"
            >
              <span className="uiverse-pill-icon"><Copy className="h-3.5 w-3.5" /></span>
              <span className="uiverse-pill-label">Copy</span>
            </button>
            <button
              type="button"
              title="Export Excel"
              aria-label="Export Excel"
              onClick={() => handleExport("xls")}
              className="uiverse-pill-btn uiverse-pill-sm bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <span className="uiverse-pill-icon"><FileSpreadsheet className="h-3.5 w-3.5" /></span>
              <span className="uiverse-pill-label">Excel</span>
            </button>
            <button
              type="button"
              title="Export CSV"
              aria-label="Export CSV"
              onClick={() => handleExport("csv")}
              className="uiverse-pill-btn uiverse-pill-sm bg-cyan-600 hover:bg-cyan-700 text-white"
            >
              <span className="uiverse-pill-icon"><Download className="h-3.5 w-3.5" /></span>
              <span className="uiverse-pill-label">CSV</span>
            </button>
            <button
              type="button"
              title="Print List"
              aria-label="Print List"
              onClick={() => window.print()}
              className="uiverse-pill-btn uiverse-pill-sm bg-amber-400 hover:bg-amber-500 text-slate-900"
            >
              <span className="uiverse-pill-icon"><Printer className="h-3.5 w-3.5" /></span>
              <span className="uiverse-pill-label">Print</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[10px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Route Name</th>
                <th className="py-3 px-4">Vehicle</th>
                <th className="py-3 px-4">Driver</th>
                <th className="py-3 px-4 text-center">Stops</th>
                <th className="py-3 px-4 text-center">Students</th>
                <th className="py-3 px-4 text-right">Monthly Fare (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center">
                    <OrbitLoader size="sm" label="loading" />
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No transport routes available.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                    <td className="py-2.5 px-4 font-mono font-bold">{r.routeCode || "-"}</td>
                    <td className="py-2.5 px-4 font-bold">{r.routeName}</td>
                    <td className="py-2.5 px-4 font-mono text-indigo-600 dark:text-indigo-400">
                      {r.vehicleNo}
                    </td>
                    <td className="py-2.5 px-4">
                      {r.driverName} {r.driverPhone ? `(${r.driverPhone})` : ""}
                    </td>
                    <td className="py-2.5 px-4 text-center font-bold">{r.stopsCount}</td>
                    <td className="py-2.5 px-4 text-center font-bold">{r.studentsCount}</td>
                    <td className="py-2.5 px-4 text-right font-bold text-emerald-600">
                      ₹{Number(r.monthlyFare || 0).toLocaleString("en-IN")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
