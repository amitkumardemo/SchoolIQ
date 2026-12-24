"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Bus, Plus, Pencil, Trash2, Loader2, Save, X } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { TransportErpNav } from "./TransportErpNav";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";

interface VehicleItem {
  id: string;
  vehicleNo: string;
  model: string;
  capacity: number;
  driverName: string;
  driverPhone: string;
  driverUserId?: string;
  driverEmail?: string;
  licenseNo: string;
  insuranceExpiry: string;
  status: string;
}

interface DriverAccountOption {
  userId: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
}

export const VehiclesView: React.FC = () => {
  const { toast } = useToast();
  const [vehicles, setVehicles] = useState<VehicleItem[]>([]);
  const [driverAccounts, setDriverAccounts] = useState<DriverAccountOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState({
    vehicleNo: "",
    model: "",
    capacity: "40",
    driverName: "",
    driverPhone: "",
    driverUserId: "",
    driverEmail: "",
    licenseNo: "",
    insuranceExpiry: "",
    status: "Active",
  });

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [bootRes, usersRes] = await Promise.all([
        fetch("/api/school/transport/bootstrap", { cache: "no-store" }),
        fetch("/api/school/users", { cache: "no-store" }).catch(() => null),
      ]);
      const json = bootRes.ok ? await bootRes.json().catch(() => ({})) : {};
      setVehicles(Array.isArray(json?.vehicles) ? json.vehicles : []);
      if (usersRes && usersRes.ok) {
        const usersJson = await usersRes.json().catch(() => ({}));
        const allUsers = Array.isArray(usersJson?.users) ? usersJson.users : [];
        const drivers = allUsers.filter(
          (u: DriverAccountOption) =>
            u.isActive !== false &&
            (u.role === "DRIVER" || u.role === "TRANSPORT_MANAGER")
        );
        setDriverAccounts(drivers);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const resetForm = () => {
    setEditingId(null);
    setForm({
      vehicleNo: "",
      model: "",
      capacity: "40",
      driverName: "",
      driverPhone: "",
      driverUserId: "",
      driverEmail: "",
      licenseNo: "",
      insuranceExpiry: "",
      status: "Active",
    });
  };

  const handleSave = async () => {
    if (!form.vehicleNo.trim()) {
      toast({ title: "Vehicle Number is required.", variant: "danger" });
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch("/api/school/transport/vehicles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingId || undefined,
          ...form,
          capacity: Number(form.capacity || 40),
        }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: editingId ? "Vehicle updated!" : "Vehicle added!", variant: "success" });
      resetForm();
      await loadData();
    } catch {
      toast({ title: "Could not save vehicle", variant: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/school/transport/vehicles/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Vehicle deleted.", variant: "success" });
      await loadData();
    } catch {
      toast({ title: "Could not delete vehicle", variant: "danger" });
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return vehicles;
    return vehicles.filter((v) =>
      `${v.vehicleNo} ${v.model} ${v.driverName} ${v.driverPhone}`.toLowerCase().includes(q)
    );
  }, [vehicles, search]);

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Vehicles Fleet"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Transport", href: "/transport/route-master" },
          { label: "Vehicles" },
        ]}
      />
      <TransportErpNav />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <Card className="lg:col-span-4">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-100">
                <Bus className="h-4 w-4 text-indigo-600" />
                <span>{editingId ? "Edit Vehicle" : "Add Vehicle"}</span>
              </div>
              {editingId && (
                <button type="button" onClick={resetForm} className="cursor-pointer text-slate-400">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Assign Driver Account (From User Management)
              </label>
              <select
                value={form.driverUserId}
                onChange={(e) => {
                  const selectedId = e.target.value;
                  const found = driverAccounts.find((d) => d.userId === selectedId);
                  setForm((prev) => ({
                    ...prev,
                    driverUserId: selectedId,
                    driverEmail: found?.email || "",
                    driverName: found ? found.name : prev.driverName,
                  }));
                }}
                className="cursor-pointer w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
              >
                <option value="">
                  {driverAccounts.length > 0
                    ? "Select Driver Login Account..."
                    : "No Driver accounts found (Add in Settings → User Management)"}
                </option>
                {driverAccounts.map((d) => (
                  <option key={d.userId} value={d.userId}>
                    {d.name} ({d.role === "DRIVER" ? "Bus Driver" : "Transport Manager"} — {d.email})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Vehicle No *
                </label>
                <input
                  type="text"
                  value={form.vehicleNo}
                  onChange={(e) => setForm({ ...form, vehicleNo: e.target.value })}
                  placeholder="HR-19-A-1024"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none uppercase"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Capacity (Seats)
                </label>
                <input
                  type="number"
                  min={1}
                  value={form.capacity}
                  onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Model / Type
              </label>
              <input
                type="text"
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
                placeholder="Tata Starbus 40-Seater"
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Assign Driver Account (From User Management)
              </label>
              <select
                value={form.driverUserId}
                onChange={(e) => {
                  const selectedId = e.target.value;
                  const found = driverAccounts.find((d) => d.userId === selectedId);
                  setForm((prev) => ({
                    ...prev,
                    driverUserId: selectedId,
                    driverEmail: found?.email || "",
                    driverName: found ? found.name : prev.driverName,
                  }));
                }}
                className="cursor-pointer w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
              >
                <option value="">
                  {driverAccounts.length > 0
                    ? "Select Driver Login Account..."
                    : "No Driver accounts found (Add in Settings → User Management)"}
                </option>
                {driverAccounts.map((d) => (
                  <option key={d.userId} value={d.userId}>
                    {d.name} ({d.role === "DRIVER" ? "Bus Driver" : "Transport Manager"} — {d.email})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Driver Name
                </label>
                <input
                  type="text"
                  value={form.driverName}
                  onChange={(e) => setForm({ ...form, driverName: e.target.value })}
                  placeholder="Ramesh Kumar"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Driver Phone
                </label>
                <input
                  type="text"
                  value={form.driverPhone}
                  onChange={(e) => setForm({ ...form, driverPhone: e.target.value })}
                  placeholder="9812345678"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Assign Driver Account (From User Management)
              </label>
              <select
                value={form.driverUserId}
                onChange={(e) => {
                  const selectedId = e.target.value;
                  const found = driverAccounts.find((d) => d.userId === selectedId);
                  setForm((prev) => ({
                    ...prev,
                    driverUserId: selectedId,
                    driverEmail: found?.email || "",
                    driverName: found ? found.name : prev.driverName,
                  }));
                }}
                className="cursor-pointer w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
              >
                <option value="">
                  {driverAccounts.length > 0
                    ? "Select Driver Login Account..."
                    : "No Driver accounts found (Add in Settings → User Management)"}
                </option>
                {driverAccounts.map((d) => (
                  <option key={d.userId} value={d.userId}>
                    {d.name} ({d.role === "DRIVER" ? "Bus Driver" : "Transport Manager"} — {d.email})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Insurance Expiry
                </label>
                <input
                  type="date"
                  value={form.insuranceExpiry}
                  onChange={(e) => setForm({ ...form, insuranceExpiry: e.target.value })}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Status
                </label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="cursor-pointer w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
                >
                  <option value="Active">Active</option>
                  <option value="Maintenance">Maintenance</option>
                </select>
              </div>
            </div>

            <Button
              className="cursor-pointer w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
              isLoading={isSaving}
              onClick={() => void handleSave()}
              leftIcon={editingId ? <Save className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            >
              {editingId ? "Update Vehicle" : "Save Vehicle"}
            </Button>
          </CardContent>
        </Card>

        <Card className="lg:col-span-8 overflow-hidden">
          <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="font-bold text-slate-800 dark:text-slate-100">
              Registered Vehicles ({filtered.length})
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search vehicle or driver..."
              className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none w-48"
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[10px] font-bold uppercase text-slate-500">
                  <th className="py-3 px-4">Vehicle No</th>
                  <th className="py-3 px-4">Model</th>
                  <th className="py-3 px-4">Capacity</th>
                  <th className="py-3 px-4">Driver</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center">
                      <OrbitLoader size="sm" label="loading" />
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      No vehicles registered yet.
                    </td>
                  </tr>
                ) : (
                  filtered.map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                      <td className="py-2.5 px-4 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        {v.vehicleNo}
                      </td>
                      <td className="py-2.5 px-4">{v.model || "-"}</td>
                      <td className="py-2.5 px-4 font-semibold">{v.capacity} Seats</td>
                      <td className="py-2.5 px-4">
                        <p className="font-bold">{v.driverName || "-"}</p>
                        {v.driverEmail && (
                          <p className="text-[10px] text-teal-600 font-mono">{v.driverEmail}</p>
                        )}
                        <p className="text-[10px] text-slate-500 font-mono">{v.driverPhone}</p>
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold",
                            v.status === "Active"
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                              : "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
                          )}
                        >
                          {v.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            title="Edit Vehicle"
                            aria-label="Edit Vehicle"
                            onClick={() => {
                              setEditingId(v.id);
                              setForm({
                                vehicleNo: v.vehicleNo,
                                model: v.model,
                                capacity: String(v.capacity || 40),
                                driverName: v.driverName,
                                driverPhone: v.driverPhone,
                                driverUserId: v.driverUserId || "",
                                driverEmail: v.driverEmail || "",
                                licenseNo: v.licenseNo,
                                insuranceExpiry: v.insuranceExpiry,
                                status: v.status || "Active",
                              });
                            }}
                            className="uiverse-pill-btn uiverse-pill-sm bg-indigo-50 text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:text-indigo-400"
                          >
                            <span className="uiverse-pill-icon"><Pencil className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Edit</span>
                          </button>
                          <button
                            type="button"
                            title="Delete Vehicle"
                            aria-label="Delete Vehicle"
                            onClick={() => void handleDelete(v.id)}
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
