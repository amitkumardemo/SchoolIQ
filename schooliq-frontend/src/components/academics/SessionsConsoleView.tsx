"use client";

import React, { useState } from "react";
import { Calendar, Plus, Pencil, Trash2, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { AcademicsErpNav, ExportToolbar, useAcademicsBootstrap } from "./AcademicsErpShared";
import { OrbitLoader } from "@/components/ui/OrbitLoader";

export const SessionsConsoleView: React.FC = () => {
  const { toast } = useToast();
  const { data, loading, reload } = useAcademicsBootstrap();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  const sessions = data?.sessions || [];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/academics/erp/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editingId || undefined, name: name.trim() }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: editingId ? "Session updated" : "Session saved", variant: "success" });
      setEditingId(null);
      setName("");
      await reload();
    } catch {
      toast({ title: "Could not save session", variant: "danger" });
    } finally {
      setSaving(false);
    }
  };

  const handleActivate = async (id: string) => {
    const res = await fetch(`/api/academics/sessions/${encodeURIComponent(id)}/set-current`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    if (res.ok) {
      toast({ title: "Active session switched!", variant: "success" });
      await reload();
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/academics/erp/sessions/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      toast({ title: "Session deleted", variant: "info" });
      await reload();
    } else {
      toast({ title: json?.message || "Cannot delete active session", variant: "warning" });
    }
  };

  return (
    <div className="space-y-5 pb-12">
      <div className="rounded-2xl bg-linear-to-r from-[#081B4B] via-[#0F2A6B] to-[#2563EB] px-5 py-4 text-white shadow-md flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center">
            <Calendar className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold">Academic Sessions Console</h1>
            <p className="text-xs text-blue-100">
              Manage session years and set active working academic session
            </p>
          </div>
        </div>
        <span className="px-3.5 py-1.5 rounded-full bg-white text-[#081B4B] text-xs font-bold">
          {sessions.length} Sessions Recorded
        </span>
      </div>

      <AcademicsErpNav />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Card className="lg:col-span-4 border-indigo-200/80 dark:border-slate-800">
          <div className="px-4 py-3 border-b">
            <span className="text-xs font-bold text-indigo-700 flex items-center gap-1.5">
              <Plus className="h-4 w-4" /> {editingId ? "Edit Session" : "Add New Session"}
            </span>
          </div>
          <CardContent className="p-4">
            <form onSubmit={(e) => void handleSave(e)} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold uppercase text-[11px] text-slate-600 mb-1">
                  Session Year *
                </label>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. 2026-2027"
                />
              </div>
              <Button
                type="submit"
                isLoading={saving}
                className="w-full bg-[#081B4B] hover:bg-[#0F2A6B] text-white font-bold"
              >
                {editingId ? "Update Session" : "Save Session"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-8 border-indigo-200/80 dark:border-slate-800 overflow-hidden">
          <div className="px-4 py-3 border-b flex items-center justify-between">
            <span className="text-xs font-bold text-indigo-700">Configured Session List</span>
            <ExportToolbar
              filename="academic-sessions"
              headers={["#", "Session Year", "Status"]}
              rows={sessions.map((s, i) => [
                String(i + 1),
                s.name,
                s.isCurrent ? "Active Session" : "Inactive",
              ])}
            />
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-indigo-50/60 border-b text-[11px] font-bold uppercase text-indigo-700">
                <th className="py-3 px-4">#</th>
                <th className="py-3 px-4">Session Year</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-500">
                    <OrbitLoader size="sm" label="loading" />
                  </td>
                </tr>
              ) : (
                sessions.map((s, i) => (
                  <tr key={s.id}>
                    <td className="py-3 px-4 font-mono text-slate-500">#{i + 1}</td>
                    <td className="py-3 px-4 font-bold text-slate-900">{s.name}</td>
                    <td className="py-3 px-4">
                      {s.isCurrent ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-bold">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Active Session
                        </span>
                      ) : (
                        <button
                          type="button"
                          title="Set Active Session"
                          aria-label="Set Active Session"
                          onClick={() => void handleActivate(s.id)}
                          className="uiverse-pill-btn uiverse-pill-sm bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <span className="uiverse-pill-icon"><CheckCircle2 className="h-3.5 w-3.5" /></span>
                          <span className="uiverse-pill-label">Set Active</span>
                        </button>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          title="Edit Session"
                          aria-label="Edit Session"
                          onClick={() => {
                            setEditingId(s.id);
                            setName(s.name);
                          }}
                          className="uiverse-pill-btn uiverse-pill-sm bg-indigo-50 text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                        >
                          <span className="uiverse-pill-icon"><Pencil className="h-3.5 w-3.5" /></span>
                          <span className="uiverse-pill-label">Edit</span>
                        </button>
                        <button
                          type="button"
                          title="Delete Session"
                          aria-label="Delete Session"
                          onClick={() => void handleDelete(s.id)}
                          className="uiverse-pill-btn uiverse-pill-sm bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300"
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
        </Card>
      </div>
    </div>
  );
};
