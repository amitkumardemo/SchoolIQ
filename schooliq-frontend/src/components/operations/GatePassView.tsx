"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ShieldCheck,
  LogIn,
  LogOut,
  Plus,
  Printer,
  Trash2,
  Search,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { useToast } from "@/components/ui/Toast";
import { getActiveAuthSession } from "@/services/masterAdminStore";

interface GatePassItem {
  id: string;
  passNo: string;
  passType: string;
  personName: string;
  phone: string;
  idProof: string;
  purpose: string;
  whomToMeet: string;
  vehicleNo: string;
  entryTime: string;
  exitTime: string;
  status: "IN" | "OUT";
  issuedBy: string;
}

export const GatePassView: React.FC = () => {
  const { toast } = useToast();
  const [passes, setPasses] = useState<GatePassItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "IN" | "OUT">("ALL");
  const [printPass, setPrintPass] = useState<GatePassItem | null>(null);

  const [form, setForm] = useState({
    passType: "Visitor Entry",
    personName: "",
    phone: "",
    idProof: "",
    purpose: "",
    whomToMeet: "",
    vehicleNo: "",
  });

  const loadPasses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/school/operations/gate-passes", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      setPasses(Array.isArray(json?.passes) ? json.passes : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPasses();
  }, [loadPasses]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.personName.trim() || !form.purpose.trim()) {
      toast({ title: "Person name and purpose are required.", variant: "danger" });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/school/operations/gate-passes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || "Failed");
      toast({ title: `GatePass ${data.pass?.passNo || ""} issued!`, variant: "success" });
      setForm({
        passType: "Visitor Entry",
        personName: "",
        phone: "",
        idProof: "",
        purpose: "",
        whomToMeet: "",
        vehicleNo: "",
      });
      if (data.pass) setPrintPass(data.pass);
      await loadPasses();
    } catch (err: any) {
      toast({ title: err?.message || "Could not issue GatePass.", variant: "danger" });
    } finally {
      setSaving(false);
    }
  };

  const handleMarkExit = async (pass: GatePassItem) => {
    try {
      const res = await fetch(
        `/api/school/operations/gate-passes/${encodeURIComponent(pass.id)}/exit`,
        { method: "PATCH" }
      );
      if (!res.ok) throw new Error("Failed");
      toast({ title: `${pass.personName} marked EXITED (OUT).`, variant: "success" });
      await loadPasses();
    } catch {
      toast({ title: "Could not mark exit.", variant: "danger" });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(
        `/api/school/operations/gate-passes/${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed");
      toast({ title: "GatePass removed.", variant: "success" });
      await loadPasses();
    } catch {
      toast({ title: "Could not delete GatePass.", variant: "danger" });
    }
  };

  const filtered = passes.filter((p) => {
    const matchesStatus = statusFilter === "ALL" || p.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      `${p.passNo} ${p.personName} ${p.phone} ${p.purpose} ${p.whomToMeet} ${p.vehicleNo}`
        .toLowerCase()
        .includes(q);
    return matchesStatus && matchesSearch;
  });

  const insideCount = passes.filter((p) => p.status === "IN").length;
  const exitedCount = passes.filter((p) => p.status === "OUT").length;
  const schoolName = getActiveAuthSession()?.tenant?.name || "SchoolIQ Campus";

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="GatePass & Visitor Entry/Exit"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Operations", href: "/operations/library" },
          { label: "GatePass" },
        ]}
      />

      {/* Summary KPIs */}
      <div className="grid grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-3.5 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-400">Total Passes</p>
              <p className="text-lg font-extrabold text-slate-900">{passes.length}</p>
            </div>
            <ShieldCheck className="h-5 w-5 text-indigo-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-400">Currently Inside (IN)</p>
              <p className="text-lg font-extrabold text-emerald-700">{insideCount}</p>
            </div>
            <LogIn className="h-5 w-5 text-emerald-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-400">Exited (OUT)</p>
              <p className="text-lg font-extrabold text-slate-700">{exitedCount}</p>
            </div>
            <LogOut className="h-5 w-5 text-slate-500" />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Issue GatePass Form */}
        <Card className="lg:col-span-4 self-start">
          <CardContent className="p-4 space-y-3">
            <h3 className="font-bold text-sm text-slate-900">Issue Entry / Exit GatePass</h3>
            <form onSubmit={handleCreate} className="space-y-2.5">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Pass Type *
                </label>
                <select
                  value={form.passType}
                  onChange={(e) => setForm({ ...form, passType: e.target.value })}
                  className="cursor-pointer w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white outline-none font-semibold"
                >
                  <option value="Visitor Entry">Visitor / Parent Entry</option>
                  <option value="Student Early Exit">Student Early Exit Pass</option>
                  <option value="Staff Exit">Staff Short Leave / Exit</option>
                  <option value="Delivery / Vendor">Delivery / Vendor Entry</option>
                </select>
              </div>
              <input
                type="text"
                required
                value={form.personName}
                onChange={(e) => setForm({ ...form, personName: e.target.value })}
                placeholder="Full Name (Visitor / Student / Staff) *"
                className="w-full h-9 px-3 rounded-lg border border-slate-200 outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="Mobile Number"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 outline-none"
                />
                <input
                  type="text"
                  value={form.vehicleNo}
                  onChange={(e) => setForm({ ...form, vehicleNo: e.target.value })}
                  placeholder="Vehicle No (Optional)"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={form.whomToMeet}
                  onChange={(e) => setForm({ ...form, whomToMeet: e.target.value })}
                  placeholder="Whom to Meet / Class"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 outline-none"
                />
                <input
                  type="text"
                  value={form.idProof}
                  onChange={(e) => setForm({ ...form, idProof: e.target.value })}
                  placeholder="ID Proof / Aadhaar"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 outline-none"
                />
              </div>
              <textarea
                rows={2}
                required
                value={form.purpose}
                onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                placeholder="Purpose of Entry / Exit *"
                className="w-full p-2.5 rounded-lg border border-slate-200 outline-none"
              />
              <Button
                type="submit"
                isLoading={saving}
                className="cursor-pointer w-full bg-[#081B4B] hover:bg-[#0f2766] text-white font-bold"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
              >
                Issue GatePass
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Register */}
        <Card className="lg:col-span-8">
          <CardContent className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {(["ALL", "IN", "OUT"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`cursor-pointer px-2.5 py-1 rounded-lg font-bold border text-[11px] ${
                      statusFilter === st
                        ? "bg-[#081B4B] text-white border-[#081B4B]"
                        : "bg-white text-slate-600 border-slate-200"
                    }`}
                  >
                    {st === "ALL" ? "All" : st === "IN" ? "Inside (IN)" : "Exited (OUT)"}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search pass, name, phone..."
                  className="h-8 pl-8 pr-3 rounded-lg border border-slate-200 outline-none"
                />
              </div>
            </div>

            {loading ? (
              <div className="py-10 flex justify-center">
                <OrbitLoader size="sm" label="loading" />
              </div>
            ) : filtered.length === 0 ? (
              <p className="py-10 text-center text-slate-400">No GatePass records found.</p>
            ) : (
              <div className="space-y-2">
                {filtered.map((p) => (
                  <div
                    key={p.id}
                    className="p-3 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-indigo-700">{p.passNo}</span>
                        <span className="font-bold text-slate-900">{p.personName}</span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                          {p.passType}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            p.status === "IN"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {p.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-1">
                        {p.purpose}
                        {p.whomToMeet ? ` • Meet/Class: ${p.whomToMeet}` : ""}
                        {p.phone ? ` • Ph: ${p.phone}` : ""}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        Entry: {new Date(p.entryTime).toLocaleString("en-IN")}
                        {p.exitTime ? ` • Exit: ${new Date(p.exitTime).toLocaleString("en-IN")}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {p.status === "IN" && (
                        <button
                          type="button"
                          title="Mark Exit"
                          aria-label="Mark Exit"
                          onClick={() => void handleMarkExit(p)}
                          className="uiverse-pill-btn uiverse-pill-sm bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100"
                        >
                          <span className="uiverse-pill-icon"><LogOut className="h-3.5 w-3.5" /></span>
                          <span className="uiverse-pill-label">Mark Exit</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setPrintPass(p)}
                        title="Print GatePass"
                        aria-label="Print GatePass"
                        className="uiverse-pill-btn uiverse-pill-sm bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                      >
                        <span className="uiverse-pill-icon"><Printer className="h-3.5 w-3.5" /></span>
                        <span className="uiverse-pill-label">Print</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(p.id)}
                        title="Delete Pass"
                        aria-label="Delete Pass"
                        className="uiverse-pill-btn uiverse-pill-sm bg-rose-50 text-rose-600 hover:bg-rose-100"
                      >
                        <span className="uiverse-pill-icon"><Trash2 className="h-3.5 w-3.5" /></span>
                        <span className="uiverse-pill-label">Delete</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Printable GatePass Slip Modal */}
      {printPass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 bg-[#081B4B] text-white print:bg-white print:text-black print:border-b">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#19D3AE] print:text-slate-600">
                  {schoolName}
                </p>
                <h3 className="text-sm font-bold">OFFICIAL GATE PASS — {printPass.passNo}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPrintPass(null)}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer print:hidden"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 space-y-2 text-xs text-slate-800">
              <p><strong>Pass Type:</strong> {printPass.passType}</p>
              <p><strong>Person Name:</strong> {printPass.personName}</p>
              <p><strong>Mobile:</strong> {printPass.phone || "-"}</p>
              <p><strong>Whom to Meet / Class:</strong> {printPass.whomToMeet || "-"}</p>
              <p><strong>Purpose:</strong> {printPass.purpose}</p>
              <p><strong>Vehicle No:</strong> {printPass.vehicleNo || "-"}</p>
              <p><strong>Entry Time:</strong> {new Date(printPass.entryTime).toLocaleString("en-IN")}</p>
              {printPass.exitTime && (
                <p><strong>Exit Time:</strong> {new Date(printPass.exitTime).toLocaleString("en-IN")}</p>
              )}
              <div className="pt-4 mt-4 border-t border-dashed border-slate-300 flex justify-between text-[11px] text-slate-500">
                <span>Issued By: {printPass.issuedBy}</span>
                <span>Security Signature</span>
              </div>
            </div>
            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2 print:hidden">
              <Button type="button" variant="outline" onClick={() => setPrintPass(null)} className="cursor-pointer">
                Close
              </Button>
              <Button
                type="button"
                onClick={() => window.print()}
                className="cursor-pointer bg-[#081B4B] text-white font-bold"
                leftIcon={<Printer className="h-3.5 w-3.5" />}
              >
                Print GatePass
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
