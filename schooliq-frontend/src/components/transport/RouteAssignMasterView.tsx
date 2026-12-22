"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Search, Users } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { TransportErpNav } from "./TransportErpNav";
import { useToast } from "@/components/ui/Toast";

interface StudentOpt {
  id: string;
  admissionNo: string;
  rollNo?: string;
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

interface RoutePickupMap {
  routeId: string;
  pickupPointId: string;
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
  const [routePickupPoints, setRoutePickupPoints] = useState<RoutePickupMap[]>([]);
  const [assignments, setAssignments] = useState<StudentAssignItem[]>([]);

  const [routeId, setRouteId] = useState("");
  const [pickupPointId, setPickupPointId] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [sectionFilter, setSectionFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [hasAppliedFilter, setHasAppliedFilter] = useState(false);
  const [appliedCriteria, setAppliedCriteria] = useState({
    classFilter: "",
    sectionFilter: "ALL",
    search: "",
  });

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
      setRoutes(Array.isArray(json?.routes) ? json.routes : []);
      setPickupPoints(Array.isArray(json?.pickupPoints) ? json.pickupPoints : []);
      setRoutePickupPoints(
        Array.isArray(json?.routePickupPoints) ? json.routePickupPoints : []
      );
      setAssignments(Array.isArray(json?.studentAssignments) ? json.studentAssignments : []);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const classOptions = useMemo(() => {
    if (classes.length > 0) return classes.map((c) => c.name);
    return Array.from(new Set(students.map((s) => s.className).filter(Boolean)));
  }, [classes, students]);

  const sectionOptions = useMemo(() => {
    if (classFilter) {
      const cls = classes.find((c) => c.name === classFilter);
      if (cls && cls.sections.length > 0) return cls.sections.map((s) => s.name);
      return Array.from(
        new Set(
          students
            .filter((s) => s.className === classFilter)
            .map((s) => s.sectionName)
            .filter(Boolean)
        )
      );
    }
    const allSecs = classes.flatMap((c) => c.sections.map((s) => s.name));
    return Array.from(new Set(allSecs));
  }, [classes, students, classFilter]);

  const routePickupOptions = useMemo(() => {
    if (!routeId) return [];
    const mappedIds = routePickupPoints
      .filter((rp) => rp.routeId === routeId)
      .map((rp) => rp.pickupPointId);
    if (mappedIds.length > 0) {
      return pickupPoints.filter((p) => mappedIds.includes(p.id));
    }
    return pickupPoints;
  }, [routeId, routePickupPoints, pickupPoints]);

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

  const handleFilter = () => {
    if (!classFilter && !search.trim()) {
      toast({ title: "Please select a Class or enter a search term.", variant: "warning" });
      return;
    }
    setAppliedCriteria({ classFilter, sectionFilter, search });
    setHasAppliedFilter(true);
    setSelectedIds([]);
  };

  const filteredStudents = useMemo(() => {
    if (!hasAppliedFilter) return [];
    const q = appliedCriteria.search.trim().toLowerCase();
    return students.filter((s) => {
      if (appliedCriteria.classFilter && s.className !== appliedCriteria.classFilter) return false;
      if (
        appliedCriteria.sectionFilter !== "ALL" &&
        s.sectionName !== appliedCriteria.sectionFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${s.name} ${s.admissionNo} ${s.rollNo || ""} ${s.guardianMobile} ${s.fatherName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [students, hasAppliedFilter, appliedCriteria]);

  const handleAssign = async () => {
    if (!routeId) {
      toast({ title: "Please select a Route first.", variant: "danger" });
      return;
    }
    if (selectedIds.length === 0) {
      toast({ title: "Select at least one student.", variant: "danger" });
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
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed");
      toast({
        title: `Assigned route to ${json?.assignedCount || selectedIds.length} student(s).`,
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
      toast({ title: "Unassigned selected students from transport.", variant: "success" });
      setSelectedIds([]);
      await loadData();
    } catch {
      toast({ title: "Could not unassign students", variant: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Assign Students to Route"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Transport", href: "/transport/route-master" },
          { label: "Route Assign Master" },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-amber-500" />
            <span className="font-bold text-slate-800 dark:text-slate-100">
              Route Assignment Console
            </span>
            <span className="inline-flex items-center rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-extrabold text-slate-900">
              Student Assignment
            </span>
          </div>
        }
      />
      <TransportErpNav />

      <Card>
        <CardContent className="p-5 space-y-4">
          {/* Row 1: Route List, Pickup Point, Class *, Section */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-[11px] font-bold text-indigo-700 dark:text-indigo-300 mb-1">
                Route List
              </label>
              <select
                value={routeId}
                onChange={(e) => {
                  setRouteId(e.target.value);
                  setPickupPointId("");
                }}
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
              <label className="block text-[11px] font-bold text-indigo-700 dark:text-indigo-300 mb-1">
                Pickup Point
              </label>
              <select
                value={pickupPointId}
                onChange={(e) => setPickupPointId(e.target.value)}
                disabled={!routeId}
                className="cursor-pointer w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none disabled:bg-slate-50 dark:disabled:bg-slate-900 disabled:text-slate-400"
              >
                <option value="">
                  {routeId ? "Select Pickup Point" : "Select Route First"}
                </option>
                {routePickupOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (₹{p.monthlyFee})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-indigo-700 dark:text-indigo-300 mb-1">
                Class <span className="text-rose-500">*</span>
              </label>
              <select
                value={classFilter}
                onChange={(e) => {
                  setClassFilter(e.target.value);
                  setSectionFilter("ALL");
                }}
                className="cursor-pointer w-full h-9 px-3 rounded-lg border border-indigo-400/80 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
              >
                <option value="">Select Class</option>
                {classOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-indigo-700 dark:text-indigo-300 mb-1">
                Section
              </label>
              <select
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                className="cursor-pointer w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 outline-none"
              >
                <option value="ALL">All</option>
                {sectionOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 2: Search Student + Filter button (right aligned) */}
          <div className="flex flex-wrap items-end justify-end gap-2">
            <div>
              <label className="block text-[11px] font-bold text-indigo-700 dark:text-indigo-300 mb-1">
                Search Student
              </label>
              <div className="flex items-center">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleFilter();
                  }}
                  placeholder="Name, Adm No, Roll, Mobile"
                  className="h-9 px-3 rounded-l-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none w-56"
                />
                <Button
                  size="sm"
                  onClick={handleFilter}
                  className="cursor-pointer h-9 rounded-l-none rounded-r-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-4"
                  leftIcon={<Search className="h-3.5 w-3.5" />}
                >
                  Filter
                </Button>
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100/80 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-3 w-9">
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
                  <th className="py-2.5 px-3">Adm No</th>
                  <th className="py-2.5 px-3">Name</th>
                  <th className="py-2.5 px-3">Class</th>
                  <th className="py-2.5 px-3">Section</th>
                  <th className="py-2.5 px-3">Roll No</th>
                  <th className="py-2.5 px-3">Mobile</th>
                  <th className="py-2.5 px-3">Assigned Pickup Point</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {isLoading ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center">
                      <OrbitLoader size="sm" label="loading" />
                    </td>
                  </tr>
                ) : !hasAppliedFilter ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      Please select a Class and click <strong>Filter</strong> to load students
                    </td>
                  </tr>
                ) : filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      No students found for the selected Class / Section.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((s) => {
                    const assigned = assignMap.get(s.id);
                    return (
                      <tr
                        key={s.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
                      >
                        <td className="py-2.5 px-3">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(s.id)}
                            onChange={(e) =>
                              setSelectedIds((prev) =>
                                e.target.checked
                                  ? [...prev, s.id]
                                  : prev.filter((id) => id !== s.id)
                              )
                            }
                            className="cursor-pointer rounded border-slate-300"
                          />
                        </td>
                        <td className="py-2.5 px-3 font-mono">{s.admissionNo}</td>
                        <td className="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-100">
                          {s.name}
                        </td>
                        <td className="py-2.5 px-3">{s.className}</td>
                        <td className="py-2.5 px-3">{s.sectionName}</td>
                        <td className="py-2.5 px-3 font-mono">{s.rollNo || "-"}</td>
                        <td className="py-2.5 px-3 font-mono">{s.guardianMobile || "-"}</td>
                        <td className="py-2.5 px-3">
                          {assigned ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                              {routeNameMap.get(assigned.routeId) || "Route"}
                              {assigned.pickupPointId
                                ? ` • ${pointNameMap.get(assigned.pickupPointId) || ""}`
                                : ""}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Bottom-right Unassign Selected & Assign Selected */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <Button
              size="sm"
              isLoading={isSaving}
              onClick={() => void handleUnassign()}
              className="cursor-pointer bg-rose-500 hover:bg-rose-600 text-white font-bold px-4"
            >
              Unassign Selected
            </Button>
            <Button
              size="sm"
              isLoading={isSaving}
              onClick={() => void handleAssign()}
              className="cursor-pointer bg-emerald-500 hover:bg-emerald-600 text-white font-bold px-4"
            >
              Assign Selected
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
