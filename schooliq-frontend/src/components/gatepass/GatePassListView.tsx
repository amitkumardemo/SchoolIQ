"use client";

import React, { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Ticket,
  Plus,
  Clock,
  DoorOpen,
  User,
  Briefcase,
  Search,
  Printer,
  CheckCircle2,
  LogOut,
  RotateCcw,
  Trash2,
  X,
  QrCode,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { useToast } from "@/components/ui/Toast";
import { CameraQrScanner } from "@/components/attendance/CameraQrScanner";
import {
  ThermalGatePassReceipt,
  ThermalPassData,
  ThermalSchoolMeta,
} from "./ThermalGatePassReceipt";

export type GatePassTab = "all" | "pending" | "outside" | "visitors" | "staff";

interface GatePassRow extends ThermalPassData {
  id: string;
  category: "STUDENT" | "VISITOR" | "STAFF";
  phone: string;
  reason: string;
  status: string;
  withoutOtp: boolean;
  otpVerified: boolean;
  exitTime?: string;
  returnTime?: string;
  createdAt: string;
}

export const GatePassListView: React.FC<{
  tab?: GatePassTab;
  title?: string;
}> = ({ tab = "all", title = "Gate Passes" }) => {
  const { toast } = useToast();
  const [passes, setPasses] = useState<GatePassRow[]>([]);
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    studentsOutside: 0,
    visitorsInside: 0,
    staffOut: 0,
  });
  const [schoolMeta, setSchoolMeta] = useState<ThermalSchoolMeta>({
    name: "SchoolIQ Campus",
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [printTarget, setPrintTarget] = useState<GatePassRow | null>(null);
  const [showQrScanner, setShowQrScanner] = useState(false);
  const [manualQrCode, setManualQrCode] = useState("");

  // Quick Visitor / Staff creation modal
  const [showQuickModal, setShowQuickModal] = useState(false);
  const [quickSaving, setQuickSaving] = useState(false);
  const [quickForm, setQuickForm] = useState({
    category: tab === "staff" ? "STAFF" : "VISITOR",
    personName: "",
    phone: "",
    passType: tab === "staff" ? "Short Leave" : "Visitor Entry",
    reason: "",
    authorizedPersonName: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (tab !== "all") qs.set("tab", tab);
      if (search.trim()) qs.set("search", search.trim());
      const res = await fetch(`/api/school/gatepass?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      setPasses(Array.isArray(json?.passes) ? json.passes : []);
      if (json?.stats) setStats(json.stats);
      if (json?.schoolMeta) setSchoolMeta(json.schoolMeta);
    } finally {
      setLoading(false);
    }
  }, [tab, search]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAction = async (
    id: string,
    action: "approve" | "exit" | "return",
    successLabel: string
  ) => {
    const res = await fetch(
      `/api/school/gatepass/${encodeURIComponent(id)}/${action}`,
      { method: "PATCH" }
    );
    if (!res.ok) {
      toast({ title: "Action failed.", variant: "danger" });
      return;
    }
    toast({ title: successLabel, variant: "success" });
    await loadData();
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/school/gatepass/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      toast({ title: "Gate pass deleted.", variant: "success" });
      await loadData();
    }
  };

  const handleScanQr = async (rawCode: string) => {
    const code = rawCode.trim();
    if (!code) return;
    try {
      const res = await fetch("/api/school/gatepass/scan-qr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        toast({
          title: json?.message || `Gate Pass "${code}" rejected.`,
          variant: "danger",
        });
        return;
      }
      toast({
        title: `${json.pass?.personName} (${json.pass?.passNo}) — ${
          json.action === "RETURN" ? "Marked RETURNED!" : "Marked EXITED (OUT)!"
        }`,
        variant: "success",
      });
      setManualQrCode("");
      await loadData();
    } catch {
      toast({ title: "Unable to verify Gate Pass QR.", variant: "danger" });
    }
  };

  const handleQuickCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuickSaving(true);
    try {
      const res = await fetch("/api/school/gatepass", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...quickForm,
          withoutOtp: true,
          otpVerified: true,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed");
      toast({
        title: `Pass ${json.pass?.passNo || ""} sent to Pending Requests for Principal/Admin approval!`,
        variant: "success",
      });
      setShowQuickModal(false);
      setQuickForm({
        category: tab === "staff" ? "STAFF" : "VISITOR",
        personName: "",
        phone: "",
        passType: tab === "staff" ? "Short Leave" : "Visitor Entry",
        reason: "",
        authorizedPersonName: "",
      });
      await loadData();
    } catch (err: any) {
      toast({ title: err?.message || "Could not create pass.", variant: "danger" });
    } finally {
      setQuickSaving(false);
    }
  };

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title={title}
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Gate Pass", href: "/gatepass" },
          ...(tab !== "all" ? [{ label: title }] : []),
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant={showQrScanner ? "primary" : "outline"}
              onClick={() => setShowQrScanner((v) => !v)}
              className="cursor-pointer"
              leftIcon={<QrCode className="h-3.5 w-3.5" />}
            >
              {showQrScanner ? "Hide Gate Scanner" : "Scan Gate Pass QR"}
            </Button>
            {(tab === "visitors" || tab === "staff") && (
              <Button
                type="button"
                onClick={() => setShowQuickModal(true)}
                className="cursor-pointer bg-teal-600 hover:bg-teal-700 text-white font-bold"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
              >
                {tab === "staff" ? "New Staff Pass" : "New Visitor Pass"}
              </Button>
            )}
            <Link
              href="/gatepass/new"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New gate pass</span>
            </Link>
          </div>
        }
      />

      {showQrScanner && (
        <Card className="print:hidden">
          <CardContent className="p-4 space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleScanQr(manualQrCode);
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <input
                type="text"
                value={manualQrCode}
                onChange={(e) => setManualQrCode(e.target.value)}
                placeholder="Scan or enter Gate Pass ID (e.g. SRPS-GP-2026-000001)..."
                className="flex-1 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs outline-none"
              />
              <Button type="submit" className="cursor-pointer bg-blue-600 text-white font-bold">
                Verify &amp; Mark Gate Scan
              </Button>
            </form>
            <CameraQrScanner
              label="Gate Pass QR Camera Scanner"
              onScan={(code) => {
                void handleScanQr(code);
              }}
            />
          </CardContent>
        </Card>
      )}

      {/* Quick Sub-Navigation Tabs */}
      <div className="flex flex-wrap gap-2 print:hidden">
        {[
          { key: "all", label: "Gate passes", href: "/gatepass", count: stats.total, icon: Ticket },
          { key: "pending", label: "Pending requests", href: "/gatepass/pending", count: stats.pending, icon: Clock },
          { key: "outside", label: "Students outside", href: "/gatepass/students-outside", count: stats.studentsOutside, icon: DoorOpen },
          { key: "visitors", label: "Visitors", href: "/gatepass/visitors", count: stats.visitorsInside, icon: User },
          { key: "staff", label: "Staff movement", href: "/gatepass/staff", count: stats.staffOut, icon: Briefcase },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <Link
              key={item.key}
              href={item.href}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl font-bold border transition-colors ${
                active
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-50"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                  active ? "bg-white text-blue-600" : "bg-slate-100 text-slate-600"
                }`}
              >
                {item.count}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Register Table */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-sm text-slate-900 dark:text-white">
              {title} ({passes.length})
            </span>
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search pass ID, student, phone..."
                className="h-8 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-10 flex justify-center">
              <OrbitLoader size="sm" label="loading" />
            </div>
          ) : passes.length === 0 ? (
            <p className="py-10 text-center text-slate-400">No gate passes found.</p>
          ) : (
            <div className="space-y-2">
              {passes.map((p) => (
                <div
                  key={p.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-blue-600">{p.passNo}</span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {p.personName}
                      </span>
                      {p.className && (
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                          {p.className}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                        {p.passType}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          p.status === "APPROVED"
                            ? "bg-emerald-50 text-emerald-700"
                            : p.status === "OUT"
                              ? "bg-amber-50 text-amber-700"
                              : p.status === "RETURNED"
                                ? "bg-teal-50 text-teal-700"
                                : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {p.status}
                      </span>
                      {p.withoutOtp && (
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px]">
                          Without OTP
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      {p.reason || "No reason"} {p.phone ? `· Ph: ${p.phone}` : ""}
                      {p.authorizedPersonName ? ` · With: ${p.authorizedPersonName}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {(p.status === "PENDING_OTP" || p.status === "PENDING_APPROVAL") && (
                      <button
                        type="button"
                        onClick={() => void handleAction(p.id, "approve", "Pass approved!")}
                        className="cursor-pointer px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold hover:bg-emerald-100 flex items-center gap-1"
                      >
                        <CheckCircle2 className="h-3 w-3" /> Approve
                      </button>
                    )}
                    {p.status === "APPROVED" && (
                      <button
                        type="button"
                        onClick={() => void handleAction(p.id, "exit", "Marked EXITED!")}
                        className="cursor-pointer px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 font-bold hover:bg-amber-100 flex items-center gap-1"
                      >
                        <LogOut className="h-3 w-3" /> Mark Exit
                      </button>
                    )}
                    {p.status === "OUT" && (
                      <button
                        type="button"
                        onClick={() => void handleAction(p.id, "return", "Marked RETURNED!")}
                        className="cursor-pointer px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 font-bold hover:bg-teal-100 flex items-center gap-1"
                      >
                        <RotateCcw className="h-3 w-3" /> Mark Returned
                      </button>
                    )}
                    {(p.status === "APPROVED" || p.status === "OUT" || p.status === "RETURNED") ? (
                      <button
                        type="button"
                        onClick={() => setPrintTarget(p)}
                        title="Print 80mm Thermal Pass"
                        className="cursor-pointer p-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100"
                      >
                        <Printer className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <span className="px-2 py-1 rounded-lg bg-slate-100 text-slate-500 text-[10px] font-semibold">
                        Approve to Print
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDelete(p.id)}
                      title="Delete"
                      className="cursor-pointer p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 80mm Thermal Print Modal (Rendered in document.body via Portal so it never sits behind topbar) */}
      {printTarget &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-4 print:static print:p-0 print:bg-transparent">
            <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl print:max-h-none print:overflow-visible print:border-none print:shadow-none">
              <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-3.5 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 print:hidden">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  Print Gate Pass (80mm KP307-UEWB)
                </h3>
                <button
                  type="button"
                  onClick={() => setPrintTarget(null)}
                  aria-label="Close print preview"
                  className="cursor-pointer p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:bg-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-5 print:p-0">
                <ThermalGatePassReceipt pass={printTarget} school={schoolMeta} />
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Quick Visitor / Staff Pass Modal */}
      {showQuickModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                {tab === "staff" ? "Issue Staff Movement Pass" : "Issue Visitor Gate Pass"}
              </h3>
              <button
                type="button"
                onClick={() => setShowQuickModal(false)}
                className="cursor-pointer p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleQuickCreate} className="space-y-2.5">
              <input
                type="text"
                required
                value={quickForm.personName}
                onChange={(e) => setQuickForm({ ...quickForm, personName: e.target.value })}
                placeholder="Full Name *"
                className="w-full h-9 px-3 rounded-lg border border-slate-200 outline-none"
              />
              <input
                type="text"
                value={quickForm.phone}
                onChange={(e) => setQuickForm({ ...quickForm, phone: e.target.value })}
                placeholder="Mobile Number"
                className="w-full h-9 px-3 rounded-lg border border-slate-200 outline-none"
              />
              <input
                type="text"
                value={quickForm.authorizedPersonName}
                onChange={(e) =>
                  setQuickForm({ ...quickForm, authorizedPersonName: e.target.value })
                }
                placeholder={tab === "staff" ? "Department / Designation" : "Whom to Meet"}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 outline-none"
              />
              <textarea
                rows={2}
                required
                value={quickForm.reason}
                onChange={(e) => setQuickForm({ ...quickForm, reason: e.target.value })}
                placeholder="Purpose *"
                className="w-full p-2.5 rounded-lg border border-slate-200 outline-none"
              />
              <Button
                type="submit"
                isLoading={quickSaving}
                className="cursor-pointer w-full bg-blue-600 hover:bg-blue-700 text-white font-bold"
              >
                Issue &amp; Print 80mm Pass
              </Button>
            </form>
          </div>
        </div>,
          document.body
        )}
    </div>
  );
};
