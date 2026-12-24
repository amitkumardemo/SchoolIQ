"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { MapPin, Plus, Pencil, Trash2, Loader2, Save, X } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { TransportErpNav } from "./TransportErpNav";
import { useToast } from "@/components/ui/Toast";

interface PickupPointItem {
  id: string;
  name: string;
  landmark: string;
  monthlyFee: number;
  distanceKm: number;
}

export const PickupPointsView: React.FC = () => {
  const { toast } = useToast();
  const [points, setPoints] = useState<PickupPointItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState({
    name: "",
    landmark: "",
    monthlyFee: "",
    distanceKm: "",
  });

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/school/transport/bootstrap", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      setPoints(Array.isArray(json?.pickupPoints) ? json.pickupPoints : []);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const resetForm = () => {
    setEditingId(null);
    setForm({ name: "", landmark: "", monthlyFee: "", distanceKm: "" });
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast({ title: "Pickup Point Name is required.", variant: "danger" });
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch("/api/school/transport/pickup-points", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingId || undefined,
          ...form,
          monthlyFee: Number(form.monthlyFee || 0),
          distanceKm: Number(form.distanceKm || 0),
        }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: editingId ? "Pickup point updated!" : "Pickup point added!", variant: "success" });
      resetForm();
      await loadData();
    } catch {
      toast({ title: "Could not save pickup point", variant: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/school/transport/pickup-points/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Pickup point deleted.", variant: "success" });
      await loadData();
    } catch {
      toast({ title: "Could not delete pickup point", variant: "danger" });
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return points;
    return points.filter((p) => `${p.name} ${p.landmark}`.toLowerCase().includes(q));
  }, [points, search]);

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Pickup Points"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Transport", href: "/transport/route-master" },
          { label: "Pickup Points" },
        ]}
      />
      <TransportErpNav />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <Card className="lg:col-span-4">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-100">
                <MapPin className="h-4 w-4 text-indigo-600" />
                <span>{editingId ? "Edit Pickup Point" : "Add Pickup Point"}</span>
              </div>
              {editingId && (
                <button type="button" onClick={resetForm} className="cursor-pointer text-slate-400">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Point Name *
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Main Chowk"
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Landmark
              </label>
              <input
                type="text"
                value={form.landmark}
                onChange={(e) => setForm({ ...form, landmark: e.target.value })}
                placeholder="Near Bus Stand"
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Monthly Fee (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.monthlyFee}
                  onChange={(e) => setForm({ ...form, monthlyFee: e.target.value })}
                  placeholder="900"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Distance (KM)
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.distanceKm}
                  onChange={(e) => setForm({ ...form, distanceKm: e.target.value })}
                  placeholder="5"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
                />
              </div>
            </div>

            <Button
              className="cursor-pointer w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
              isLoading={isSaving}
              onClick={() => void handleSave()}
              leftIcon={editingId ? <Save className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            >
              {editingId ? "Update Pickup Point" : "Save Pickup Point"}
            </Button>
          </CardContent>
        </Card>

        <Card className="lg:col-span-8 overflow-hidden">
          <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="font-bold text-slate-800 dark:text-slate-100">
              Pickup Points ({filtered.length})
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search pickup points..."
              className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none w-48"
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[10px] font-bold uppercase text-slate-500">
                  <th className="py-3 px-4">Point Name</th>
                  <th className="py-3 px-4">Landmark</th>
                  <th className="py-3 px-4 text-right">Distance</th>
                  <th className="py-3 px-4 text-right">Monthly Fee (₹)</th>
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
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      No pickup points added yet.
                    </td>
                  </tr>
                ) : (
                  filtered.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                      <td className="py-2.5 px-4 font-bold text-slate-800 dark:text-slate-100">
                        {p.name}
                      </td>
                      <td className="py-2.5 px-4 text-slate-500">{p.landmark || "-"}</td>
                      <td className="py-2.5 px-4 text-right">{p.distanceKm || 0} km</td>
                      <td className="py-2.5 px-4 text-right font-bold text-emerald-600">
                        ₹{Number(p.monthlyFee || 0).toLocaleString("en-IN")}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            title="Edit Pickup Point"
                            aria-label="Edit Pickup Point"
                            onClick={() => {
                              setEditingId(p.id);
                              setForm({
                                name: p.name,
                                landmark: p.landmark,
                                monthlyFee: String(p.monthlyFee || ""),
                                distanceKm: String(p.distanceKm || ""),
                              });
                            }}
                            className="uiverse-pill-btn uiverse-pill-sm bg-indigo-50 text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:text-indigo-400"
                          >
                            <span className="uiverse-pill-icon"><Pencil className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Edit</span>
                          </button>
                          <button
                            type="button"
                            title="Delete Pickup Point"
                            aria-label="Delete Pickup Point"
                            onClick={() => void handleDelete(p.id)}
                            className="uiverse-pill-btn uiverse-pill-sm bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400"
                          >
                            <span className="uiverse-pill-icon"><Trash2 className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
};
