"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Building2, Calendar, CheckCircle2, Plus, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";

interface SessionItem {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  _count?: { classes: number; exams: number };
}

interface BranchItem {
  id: string;
  name: string;
  code: string;
  city?: string | null;
  isMain: boolean;
}

export const AcademicConfigurationView: React.FC = () => {
  const { toast } = useToast();
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [isSessionModalOpen, setIsSessionModalOpen] = useState(false);
  const [sessionForm, setSessionForm] = useState({
    name: "2027-2028",
    startDate: "2027-04-01",
    endDate: "2028-03-31",
    isCurrent: false,
  });

  const [isBranchModalOpen, setIsBranchModalOpen] = useState(false);
  const [branchForm, setBranchForm] = useState({
    name: "",
    code: "",
    city: "",
  });

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const [overviewRes, sessRes] = await Promise.all([
        fetch("/api/academics/overview", { cache: "no-store" }),
        fetch("/api/academics/sessions", { cache: "no-store" }),
      ]);
      const overviewJson = await overviewRes.json();
      const sessJson = await sessRes.json();
      if (overviewJson?.success) setBranches(overviewJson.branches || []);
      if (sessJson?.success) setSessions(sessJson.sessions || []);
    } catch {
      toast({ title: "Unable to load academic configuration", variant: "danger" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadConfig();
    }, 0);
    return () => clearTimeout(t);
  }, [loadConfig]);

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/academics/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sessionForm),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.message || "Create failed");
      toast({ title: `Session ${sessionForm.name} created`, variant: "success" });
      setIsSessionModalOpen(false);
      await loadConfig();
    } catch (err: unknown) {
      toast({ title: err instanceof Error ? err.message : "Error", variant: "danger" });
    }
  };

  const handleSetCurrent = async (id: string) => {
    try {
      const res = await fetch(`/api/academics/sessions/${encodeURIComponent(id)}/set-current`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.message || "Failed");
      toast({ title: "Active academic session updated", variant: "success" });
      await loadConfig();
    } catch (err: unknown) {
      toast({ title: err instanceof Error ? err.message : "Error", variant: "danger" });
    }
  };

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/academics/branches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(branchForm),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.message || "Create failed");
      toast({ title: `Branch ${branchForm.name} created`, variant: "success" });
      setIsBranchModalOpen(false);
      setBranchForm({ name: "", code: "", city: "" });
      await loadConfig();
    } catch (err: unknown) {
      toast({ title: err instanceof Error ? err.message : "Error", variant: "danger" });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic Settings"
        breadcrumbs={[
          { label: "Settings", href: "/settings/school-profile" },
          { label: "Academic Settings" },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" iconOnly tooltip="Refresh" onClick={loadConfig} leftIcon={<RefreshCw className="w-4 h-4" />} />
            <Button variant="outline" size="sm" iconOnly tooltip="Add Branch" onClick={() => setIsBranchModalOpen(true)} leftIcon={<Building2 className="w-4 h-4" />} />
            <Button variant="primary" size="sm" iconOnly tooltip="New Academic Session" onClick={() => setIsSessionModalOpen(true)} leftIcon={<Plus className="w-4 h-4" />} />
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center gap-2">
            <Calendar className="w-4 h-4 text-blue-600" />
            <CardTitle className="text-sm font-bold">Academic Sessions</CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-3">
            {loading ? (
              <p className="text-xs text-slate-400">Loading sessions...</p>
            ) : (
              sessions.map((s) => (
                <div
                  key={s.id}
                  className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                    s.isCurrent ? "border-emerald-300 bg-emerald-50/40" : "border-slate-200 bg-white"
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{s.name}</span>
                      {s.isCurrent && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" /> Active Session
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {new Date(s.startDate).toLocaleDateString("en-IN")} –{" "}
                      {new Date(s.endDate).toLocaleDateString("en-IN")} · {s._count?.classes ?? 0} Classes
                    </div>
                  </div>
                  {!s.isCurrent && (
                    <Button size="sm" variant="outline" onClick={() => handleSetCurrent(s.id)}>
                      Set as Active
                    </Button>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center gap-2">
            <Building2 className="w-4 h-4 text-teal-600" />
            <CardTitle className="text-sm font-bold">Campus Branches</CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-2.5 text-xs">
            {branches.map((b) => (
              <div key={b.id} className="p-3 rounded-lg border border-slate-200 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-900">{b.name}</div>
                  <div className="text-[11px] text-slate-500">
                    Code: {b.code} {b.city ? `· ${b.city}` : ""}
                  </div>
                </div>
                {b.isMain && (
                  <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[10px]">
                    Main
                  </span>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {isSessionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleCreateSession} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-slate-900 text-base">Create Academic Session</h3>
              <button type="button" onClick={() => setIsSessionModalOpen(false)} className="text-slate-400 cursor-pointer">
                ✕
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <input
                type="text"
                required
                value={sessionForm.name}
                onChange={(e) => setSessionForm({ ...sessionForm, name: e.target.value })}
                placeholder="e.g. 2027-2028"
                className="w-full p-2.5 rounded-lg border border-slate-200"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  required
                  value={sessionForm.startDate}
                  onChange={(e) => setSessionForm({ ...sessionForm, startDate: e.target.value })}
                  className="p-2 rounded-lg border border-slate-200"
                />
                <input
                  type="date"
                  required
                  value={sessionForm.endDate}
                  onChange={(e) => setSessionForm({ ...sessionForm, endDate: e.target.value })}
                  className="p-2 rounded-lg border border-slate-200"
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sessionForm.isCurrent}
                  onChange={(e) => setSessionForm({ ...sessionForm, isCurrent: e.target.checked })}
                />
                <span>Make this the active academic session immediately</span>
              </label>
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsSessionModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Create Session
              </Button>
            </div>
          </form>
        </div>
      )}

      {isBranchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleCreateBranch} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-slate-900 text-base">Add Campus Branch</h3>
              <button type="button" onClick={() => setIsBranchModalOpen(false)} className="text-slate-400 cursor-pointer">
                ✕
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <input
                type="text"
                required
                value={branchForm.name}
                onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })}
                placeholder="Branch Name (e.g. Junior Wing)"
                className="w-full p-2.5 rounded-lg border border-slate-200"
              />
              <input
                type="text"
                required
                value={branchForm.code}
                onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value.toUpperCase() })}
                placeholder="Code (e.g. BR-02)"
                className="w-full p-2.5 rounded-lg border border-slate-200 uppercase"
              />
              <input
                type="text"
                value={branchForm.city}
                onChange={(e) => setBranchForm({ ...branchForm, city: e.target.value })}
                placeholder="City (Optional)"
                className="w-full p-2.5 rounded-lg border border-slate-200"
              />
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsBranchModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Create Branch
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
