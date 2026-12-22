"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { UserCheck, Trash2, Loader2, CheckCircle2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { TransportErpNav } from "./TransportErpNav";
import { useToast } from "@/components/ui/Toast";

interface StudentOpt {
  id: string;
  admissionNo: string;
  name: string;
  className: string;
  sectionName: string;
  fatherName: string;
  guardianMobile: string;
}

interface ClassOpt {
  id: string;
  name: string;
  sections: { id: string; name: string }[];
}

interface RouteOpt {
  id: string;
  routeName: string;
  monthlyFare: number;
}

interface PickupOpt {
  id: string;
  name: string;
  monthlyFee: number;
}

interface StudentAssignItem {
  studentId: string;
  routeId: string;
  pickupPointId: string;
  monthlyFee: number;
  status: string;
}

export const RouteAssignMasterView: React.FC = () => {
  const { toast } = useToast();
  const [students, setStudents] = useState<StudentOpt[]>([]);
  const [classes, setClasses] = useState<ClassOpt[]>([]);
  const [routes, setRoutes] = useState<RouteOpt[]>([]);
  const [pickupPoints, setPickupPoints] = useState<PickupOpt[]>([]);
  const [assignments, setAssignments] = useState<StudentAssignItem[]>([]);

  const [classFilter, setClassFilter] = useState("ALL");
  const [sectionFilter, setSectionFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [routeId, setRouteId] = useState("");
  const [pickupPointId, setPickupPointId] = useState("");
  const [monthlyFee, setMonthlyFee] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/school/transport/bootstrap", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      setStudents(Array.isArray(json?.students) ? json.students : []);
      setClasses(Array.isArray(json?.classes) ? json.classes : []);
      const rts: RouteOpt[] = Array.isArray(json?.routes) ? json.routes : [];
      const pps: PickupOpt[] = Array.isArray(json?.pickupPoints) ? json.pickupPoints : [];
      setRoutes(rts);
      setPickupPoints(pps);
      setAssignments(Array.isArray(json?.studentAssignments) ? json.studentAssignments : []);
      if (!routeId && rts.length > 0) setRouteId(rts[0].id);
      if (!pickupPointId && pps.length > 0) setPickupPointId(pps[0].id);
    } finally {
      setIsLoading(false);
    }
  }, [routeId, pickupPointId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const classOptions = useMemo(() => {
    if (classes.length > 0) return classes.map((c) => c.name);
    return Array.from(new Set(students.map((s) => s.className).filter(Boolean)));
  }, [classes, students]);

  const sectionOptions = useMemo(() => {
    if (classFilter !== "ALL") {
      const cls = classes.find((c) => c.name === classFilter);
      if (cls && cls.sections.length > 0) return cls.sections.map((s) => s.name);
    }
    const allSecs = classes.flatMap((c) => c.sections.map((s) => s.name));
    return Array.from(new Set(allSecs));
  }, [classes, classFilter]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (classFilter !== "ALL" && s.className !== classFilter) return false;
      if (sectionFilter !== "ALL" && s.sectionName !== sectionFilter) return false;
      if (q && !`${s.name} ${s.admissionNo} ${s.fatherName}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [students, classFilter, sectionFilter, search]);

  const assignMap = useMemo(() => {
    const map = new Map<string, StudentAssignItem>();
    assignments.forEach((a) => map.set(a.studentId, a));
    return map;
  }, [assignments]);

  const routeNameMap = useMemo(() => {
    const map = new Map<string, string>();
    routes.forEach((r) => map.set(r.id, r.routeName));
    return map;
  }, [routes]);

  const pointNameMap = useMemo(() => {
    const map = new Map<string, string>();
    pickupPoints.forEach((p) => map.set(p.id, p.name));
    return map;
  }, [pickupPoints]);

  const handleAssign = async () => {
    if (selectedIds.length === 0 || !routeId) {
      toast({ title: "Select students and a route.", variant: "danger" });
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch("/api/school/transport/assign-students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentIds: selectedIds,
          routeId,
          pickupPointId: pickupPointId || undefined,
          monthlyFee: monthlyFee ? Number(monthlyFee) : undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed");
      toast({
        title: `Assigned transport route to ${json?.assignedCount || selectedIds.length} student(s).`,
        variant: "success",
      });
      setSelectedIds([]);
      await loadData();
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not assign route",
        variant: "danger",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleUnassign = async () => {
    if (selectedIds.length === 0) {
      toast({ title: "Select students to unassign.", variant: "danger" });
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch("/api/school/transport/unassign-students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentIds: selectedIds }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Unassigned transport from selected students.", variant: "success" });
      setSelectedIds([]);
      await loadData();
    } catch {
      toast({ title: "Could not unassign", variant: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Route Assign Master"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Transport", href: "/transport/route-master" },
          { label: "Route Assign Master" },
        ]}
      />
      <TransportErpNav />

      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <select
              value={classFilter}
              onChange={(e) => {
                setClassFilter(e.target.value);
                setSectionFilter("ALL");
              }}
              className="cursor-pointer h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
            >
              <option value="ALL">All Classes</option>
              {classOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              className="cursor-pointer h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
            >
              <option value="ALL">All Sections</option>
              {sectionOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              value={routeId}
              onChange={(e) => setRouteId(e.target.value)}
              className="cursor-pointer h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold outline-none"
            >
              <option value="">Select Route *</option>
              {routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.routeName} (₹{r.monthlyFare})
                </option>
              ))}
            </select>
            <select
              value={pickupPointId}
              onChange={(e) => setPickupPointId(e.target.value)}
              className="cursor-pointer h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
            >
              <option value="">Pickup Point (Optional)</option>
              {pickupPoints.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (₹{p.monthlyFee})
                </option>
              ))}
            </select>
            <input
              type="number"
              min={0}
              value={monthlyFee}
              onChange={(e) => setMonthlyFee(e.target.value)}
              placeholder="Custom Fee ₹"
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student..."
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-slate-500 font-medium">
              {selectedIds.length} student(s) selected
            </span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                isLoading={isSaving}
                onClick={() => void handleAssign()}
                className="cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                leftIcon={<UserCheck className="h-3.5 w-3.5" />}
              >
                Assign Route
              </Button>
              <Button
                size="sm"
                isLoading={isSaving}
                onClick={() => void handleUnassign()}
                className="cursor-pointer bg-rose-600 hover:bg-rose-700 text-white font-bold"
                leftIcon={<Trash2 className="h-3.5 w-3.5" />}
              >
                Unassign
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[10px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={
                      filteredStudents.length > 0 &&
                      filteredStudents.every((s) => selectedIds.includes(s.id))
                    }
                    onChange={(e) =>
                      setSelectedIds(
                        e.target.checked ? filteredStudents.map((s) => s.id) : []
                      )
                    }
                    className="cursor-pointer rounded border-slate-300"
                  />
                </th>
                <th className="py-3 px-4">Adm No</th>
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Class</th>
                <th className="py-3 px-4">Assigned Route</th>
                <th className="py-3 px-4">Pickup Point</th>
                <th className="py-3 px-4 text-right">Monthly Fee (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center">
                    <OrbitLoader size="sm" label="loading" />
                  </td>
                </tr>
              ) : (
                filteredStudents.map((s) => {
                  const assigned = assignMap.get(s.id);
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                      <td className="py-2.5 px-4">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(s.id)}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked ? [...prev, s.id] : prev.filter((id) => id !== s.id)
                            )
                          }
                          className="cursor-pointer rounded border-slate-300"
                        />
                      </td>
                      <td className="py-2.5 px-4 font-mono">{s.admissionNo}</td>
                      <td className="py-2.5 px-4 font-bold">{s.name}</td>
                      <td className="py-2.5 px-4">
                        {s.className}-{s.sectionName}
                      </td>
                      <td className="py-2.5 px-4">
                        {assigned ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            {routeNameMap.get(assigned.routeId) || "Assigned"}
                          </span>
                        ) : (
                          <span className="text-slate-400">Not Assigned</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4">
                        {assigned?.pickupPointId
                          ? pointNameMap.get(assigned.pickupPointId) || "-"
                          : "-"}
                      </td>
                      <td className="py-2.5 px-4 text-right font-bold">
                        {assigned ? `₹${Number(assigned.monthlyFee || 0).toLocaleString("en-IN")}` : "-"}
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
