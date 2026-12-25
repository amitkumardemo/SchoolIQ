"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Loader2,
  Save,
  X,
  PlusCircle,
  ListChecks,
  CheckCircle2,
  XCircle,
  Bus,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { TransportErpNav } from "./TransportErpNav";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";

const ALL_MONTHS = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"];

interface RouteItem {
  id: string;
  routeName: string;
  frequency?: string;
  months?: string[];
  status?: string;
}

interface FrequencyItem {
  id: string;
  name: string;
  months: string[];
}

export const RouteMasterView: React.FC = () => {
  const { toast } = useToast();
  const [routes, setRoutes] = useState<RouteItem[]>([]);
  const [frequencies, setFrequencies] = useState<FrequencyItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Route Form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [routeName, setRouteName] = useState("");
  const [frequency, setFrequency] = useState("");
  const [selectedMonths, setSelectedMonths] = useState<string[]>([]);

  // Table Controls
  const [search, setSearch] = useState("");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);

  // Frequency Modal
  const [freqModalOpen, setFreqModalOpen] = useState(false);
  const [editingFreqId, setEditingFreqId] = useState<string | null>(null);
  const [freqName, setFreqName] = useState("");
  const [freqMonths, setFreqMonths] = useState<string[]>(ALL_MONTHS);
  const [isSavingFreq, setIsSavingFreq] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/school/transport/bootstrap", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      setRoutes(Array.isArray(json?.routes) ? json.routes : []);
      setFrequencies(Array.isArray(json?.frequencies) ? json.frequencies : []);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const resetForm = () => {
    setEditingId(null);
    setRouteName("");
    setFrequency("");
    setSelectedMonths([]);
  };

  const handleFrequencyChange = (name: string) => {
    setFrequency(name);
    const matched = frequencies.find((f) => f.name === name);
    if (matched) {
      setSelectedMonths(Array.isArray(matched.months) ? matched.months : []);
    }
  };

  const toggleMonth = (m: string) => {
    setSelectedMonths((prev) =>
      prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]
    );
  };

  const handleSave = async () => {
    if (!routeName.trim()) {
      toast({ title: "Route Name is required.", variant: "danger" });
      return;
    }
    if (!frequency) {
      toast({ title: "Please select a Frequency.", variant: "danger" });
      return;
    }
    if (selectedMonths.length === 0) {
      toast({ title: "Select at least one active month.", variant: "danger" });
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch("/api/school/transport/routes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingId || undefined,
          routeName: routeName.trim(),
          frequency,
          months: selectedMonths,
          status: "Active",
        }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: editingId ? "Route updated!" : "Route saved!", variant: "success" });
      resetForm();
      await loadData();
    } catch {
      toast({ title: "Could not save route", variant: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/school/transport/routes/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Route deleted.", variant: "success" });
      await loadData();
    } catch {
      toast({ title: "Could not delete route", variant: "danger" });
    }
  };

  const openFreqModal = (editExisting: boolean) => {
    if (editExisting && frequency) {
      const found = frequencies.find((f) => f.name === frequency);
      if (found) {
        setEditingFreqId(found.id);
        setFreqName(found.name);
        setFreqMonths(Array.isArray(found.months) ? found.months : ALL_MONTHS);
        setFreqModalOpen(true);
        return;
      }
    }
    setEditingFreqId(null);
    setFreqName("");
    setFreqMonths(ALL_MONTHS);
    setFreqModalOpen(true);
  };

  const handleSaveFreq = async () => {
    if (!freqName.trim()) {
      toast({ title: "Frequency Name is required.", variant: "danger" });
      return;
    }
    setIsSavingFreq(true);
    try {
      const res = await fetch("/api/school/transport/frequencies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingFreqId || undefined,
          name: freqName.trim().toUpperCase(),
          months: freqMonths,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Frequency saved!", variant: "success" });
      setFreqModalOpen(false);
      await loadData();
      if (json?.frequency?.name) {
        setFrequency(json.frequency.name);
        setSelectedMonths(json.frequency.months || []);
      }
    } catch {
      toast({ title: "Could not save frequency", variant: "danger" });
    } finally {
      setIsSavingFreq(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return routes;
    return routes.filter((r) =>
      `${r.routeName} ${r.frequency || ""}`.toLowerCase().includes(q)
    );
  }, [routes, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Route Management"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Transport", href: "/transport/route-master" },
          { label: "Route Master" },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Bus className="h-4 w-4 text-amber-500" />
            <span className="font-bold text-slate-800 dark:text-slate-100">Route Master</span>
            <span className="inline-flex items-center rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-extrabold text-slate-900">
              Active Routes ({routes.length})
            </span>
          </div>
        }
      />
      <TransportErpNav />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Card: Create Route */}
        <Card className="lg:col-span-4">
          <CardContent className="p-4 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 font-bold text-sm text-slate-800 dark:text-slate-100">
                <PlusCircle className="h-4 w-4 text-indigo-600" />
                <span>{editingId ? "Edit Route" : "Create Route"}</span>
              </div>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="cursor-pointer text-slate-400 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Route Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={routeName}
                onChange={(e) => setRouteName(e.target.value)}
                placeholder="Enter Route Name"
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Frequency <span className="text-rose-500">*</span>
              </label>
              <div className="flex items-center gap-1.5">
                <select
                  value={frequency}
                  onChange={(e) => handleFrequencyChange(e.target.value)}
                  className="cursor-pointer flex-1 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-medium outline-none"
                >
                  <option value="">Select Frequency</option>
                  {frequencies.map((f) => (
                    <option key={f.id} value={f.name}>
                      {f.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  title="Add Frequency"
                  aria-label="Add Frequency"
                  onClick={() => openFreqModal(false)}
                  className="uiverse-pill-btn uiverse-pill-sm bg-indigo-600 hover:bg-indigo-700 text-white"
                >
                  <span className="uiverse-pill-icon"><Plus className="h-4 w-4" /></span>
                  <span className="uiverse-pill-label">Add Frequency</span>
                </button>
                <button
                  type="button"
                  title="Edit Selected Frequency"
                  aria-label="Edit Selected Frequency"
                  onClick={() => openFreqModal(true)}
                  className="uiverse-pill-btn uiverse-pill-sm bg-rose-600 hover:bg-rose-700 text-white"
                >
                  <span className="uiverse-pill-icon"><Pencil className="h-3.5 w-3.5" /></span>
                  <span className="uiverse-pill-label">Edit Frequency</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-2">
                Select Active Months <span className="text-rose-500">*</span>
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                {ALL_MONTHS.map((m) => (
                  <label
                    key={m}
                    className="cursor-pointer inline-flex items-center gap-2 text-[12px] font-medium text-slate-700 dark:text-slate-200"
                  >
                    <input
                      type="checkbox"
                      checked={selectedMonths.includes(m)}
                      onChange={() => toggleMonth(m)}
                      className="cursor-pointer rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>{m}</span>
                  </label>
                ))}
              </div>
            </div>

            <Button
              className="cursor-pointer w-full h-10 bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
              isLoading={isSaving}
              onClick={() => void handleSave()}
              leftIcon={<Save className="h-3.5 w-3.5" />}
            >
              {editingId ? "Update Route" : "Save Route"}
            </Button>
          </CardContent>
        </Card>

        {/* Right Card: Active Route List */}
        <Card className="lg:col-span-8 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 font-bold text-sm text-slate-800 dark:text-slate-100">
            <ListChecks className="h-4 w-4 text-indigo-600" />
            <span>Active Route List</span>
          </div>

          <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/40 dark:bg-slate-900/30">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <span>Show</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="cursor-pointer h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold outline-none"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
              <span>entries</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-slate-500 font-medium">Search:</span>
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Route name..."
                className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none w-44"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase text-slate-500">
                  <th className="py-3 px-3">Route Name</th>
                  <th className="py-3 px-2 text-center">Frequency</th>
                  {ALL_MONTHS.map((m) => (
                    <th key={m} className="py-3 px-1.5 text-center">
                      {m}
                    </th>
                  ))}
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {isLoading ? (
                  <tr>
                    <td colSpan={15} className="py-10 text-center">
                      <OrbitLoader size="sm" label="loading" />
                    </td>
                  </tr>
                ) : paged.length === 0 ? (
                  <tr>
                    <td colSpan={15} className="py-10 text-center text-slate-400">
                      No transport routes added yet.
                    </td>
                  </tr>
                ) : (
                  paged.map((r) => {
                    const activeMonths = Array.isArray(r.months) ? r.months : ALL_MONTHS;
                    return (
                      <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                        <td className="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-100">
                          {r.routeName}
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <span className="inline-flex rounded bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-800 px-2 py-0.5 text-[10px] font-bold text-indigo-600 dark:text-indigo-300">
                            {r.frequency || "MONTHLY"}
                          </span>
                        </td>
                        {ALL_MONTHS.map((m) => {
                          const on = activeMonths.includes(m);
                          return (
                            <td key={m} className="py-2.5 px-1.5 text-center">
                              {on ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-500 inline" />
                              ) : (
                                <XCircle className="h-4 w-4 text-rose-400/80 inline" />
                              )}
                            </td>
                          );
                        })}
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              title="Edit Route"
                              aria-label="Edit Route"
                              onClick={() => {
                                setEditingId(r.id);
                                setRouteName(r.routeName);
                                setFrequency(r.frequency || "MONTHLY");
                                setSelectedMonths(
                                  Array.isArray(r.months) ? r.months : ALL_MONTHS
                                );
                              }}
                              className="uiverse-pill-btn uiverse-pill-sm bg-amber-400 hover:bg-amber-500 text-slate-900"
                            >
                              <span className="uiverse-pill-icon"><Pencil className="h-3.5 w-3.5" /></span>
                              <span className="uiverse-pill-label">Edit</span>
                            </button>
                            <button
                              type="button"
                              title="Delete Route"
                              aria-label="Delete Route"
                              onClick={() => void handleDelete(r.id)}
                              className="uiverse-pill-btn uiverse-pill-sm bg-rose-600 hover:bg-rose-700 text-white"
                            >
                              <span className="uiverse-pill-icon"><Trash2 className="h-3.5 w-3.5" /></span>
                              <span className="uiverse-pill-label">Delete</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>
              Showing {filtered.length === 0 ? 0 : (page - 1) * pageSize + 1} to{" "}
              {Math.min(page * pageSize, filtered.length)} of {filtered.length} entries
            </span>
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="cursor-pointer p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-50"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .slice(0, 7)
                .map((pNum) => (
                  <button
                    key={pNum}
                    type="button"
                    onClick={() => setPage(pNum)}
                    className={cn(
                      "cursor-pointer w-7 h-7 rounded-lg font-bold text-[11px]",
                      page === pNum
                        ? "bg-indigo-600 text-white"
                        : "border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                    )}
                  >
                    {pNum}
                  </button>
                ))}
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="cursor-pointer p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-50"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </Card>
      </div>

      <Modal
        isOpen={freqModalOpen}
        onClose={() => setFreqModalOpen(false)}
        title={editingFreqId ? "Edit Frequency" : "Add Frequency"}
      >
        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-bold mb-1">Frequency Name *</label>
            <input
              type="text"
              value={freqName}
              onChange={(e) => setFreqName(e.target.value)}
              placeholder="e.g. MONTHLY"
              className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold mb-1.5">Active Months</label>
            <div className="grid grid-cols-4 gap-2">
              {ALL_MONTHS.map((m) => (
                <label key={m} className="cursor-pointer inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={freqMonths.includes(m)}
                    onChange={() =>
                      setFreqMonths((prev) =>
                        prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]
                      )
                    }
                  />
                  <span>{m}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setFreqModalOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" isLoading={isSavingFreq} onClick={() => void handleSaveFreq()}>
              Save Frequency
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
