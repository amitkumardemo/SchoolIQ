"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Bell,
  Cpu,
  DoorOpen,
  ExternalLink,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Wifi,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";

type TabKey = "devices" | "movement" | "qr" | "jobs";

interface DeviceItem {
  id: string;
  name: string;
  deviceType: string;
  serialNumber?: string | null;
  ipAddress?: string | null;
  port?: number | null;
  location?: string | null;
  isActive: boolean;
  lastHeartbeat?: string | null;
  health?: {
    healthy: boolean;
    status: "ONLINE" | "DEGRADED" | "OFFLINE";
    latencyMs: number | null;
    message: string;
  };
}

interface SyncErrorItem {
  id: string;
  adapterType: string;
  errorMessage: string;
  retryCount: number;
  status: string;
  createdAt: string;
}

interface MovementItem {
  id: string;
  studentId: string;
  studentName: string;
  admissionNo: string;
  className: string;
  sectionName: string;
  movementType: string;
  timestamp: string;
  gateLocation?: string | null;
  authorizedBy?: string | null;
  authorizationReason?: string | null;
  guardianNotified: boolean;
}

interface QrStudentItem {
  id: string;
  admissionNo: string;
  rollNo: string;
  fullName: string;
  className: string;
  sectionName: string;
  qrReady: boolean;
  qrTokenRevoked: boolean;
  qrTokenIssuedAt: string;
}

interface JobRunItem {
  id: string;
  jobName: string;
  status: string;
  processedCount: number;
  failedCount: number;
  startedAt: string;
}

interface NotificationItem {
  id: string;
  eventType: string;
  channel: string;
  recipient: string;
  message: string;
  status: string;
  attempts: number;
  createdAt: string;
}

export const DevicesMovementView: React.FC = () => {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<TabKey>("devices");

  // Devices state
  const [devices, setDevices] = useState<DeviceItem[]>([]);
  const [syncErrors, setSyncErrors] = useState<SyncErrorItem[]>([]);
  const [newDevice, setNewDevice] = useState({
    name: "",
    deviceType: "POSIFLOW_T6900_USB",
    serialNumber: "",
    ipAddress: "",
    port: "8080",
    location: "Main Gate",
  });
  const [testPunchCode, setTestPunchCode] = useState("");
  const [testPunchAdapter, setTestPunchAdapter] = useState("POSIFLOW_T6900_USB");

  // Movements state
  const [movements, setMovements] = useState<MovementItem[]>([]);
  const [movementSummary, setMovementSummary] = useState({
    total: 0,
    entries: 0,
    exits: 0,
    earlyDepartures: 0,
    emergencyExits: 0,
  });
  const [movementForm, setMovementForm] = useState({
    admissionNo: "",
    movementType: "SCHOOL_ENTRY",
    gateLocation: "Main Gate",
    authorizationReason: "",
  });

  // QR state
  const [qrStudents, setQrStudents] = useState<QrStudentItem[]>([]);
  const [qrVerifyInput, setQrVerifyInput] = useState("");
  const [qrPreview, setQrPreview] = useState<{
    fullName: string;
    admissionNo: string;
    qrDataUrl: string | null;
    tokenHint: string | null;
  } | null>(null);

  // Jobs & notifications state
  const [jobRuns, setJobRuns] = useState<JobRunItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const loadDevices = useCallback(async () => {
    try {
      const [devRes, errRes] = await Promise.all([
        fetch("/api/attendance/devices", { cache: "no-store" }),
        fetch("/api/attendance/devices/errors", { cache: "no-store" }),
      ]);
      const devJson = await devRes.json();
      const errJson = await errRes.json();
      if (devJson?.success) setDevices(devJson.devices || []);
      if (errJson?.success) setSyncErrors(errJson.errors || []);
    } catch {
      toast({ title: "Failed to load devices", variant: "danger" });
    }
  }, [toast]);

  const loadMovements = useCallback(async () => {
    try {
      const res = await fetch("/api/attendance/movements", { cache: "no-store" });
      const json = await res.json();
      if (json?.success) {
        setMovements(json.movements || []);
        if (json.summary) setMovementSummary(json.summary);
      }
    } catch {
      toast({ title: "Failed to load campus movements", variant: "danger" });
    }
  }, [toast]);

  const loadQrStudents = useCallback(async () => {
    try {
      const res = await fetch("/api/attendance/qr/students", { cache: "no-store" });
      const json = await res.json();
      if (json?.success) setQrStudents(json.students || []);
    } catch {
      toast({ title: "Failed to load student QR list", variant: "danger" });
    }
  }, [toast]);

  const loadJobsAndNotifications = useCallback(async () => {
    try {
      const [jobsRes, notifRes] = await Promise.all([
        fetch("/api/attendance/jobs", { cache: "no-store" }),
        fetch("/api/attendance/notifications", { cache: "no-store" }),
      ]);
      const jobsJson = await jobsRes.json();
      const notifJson = await notifRes.json();
      if (jobsJson?.success) setJobRuns(jobsJson.runs || []);
      if (notifJson?.success) setNotifications(notifJson.notifications || []);
    } catch {
      toast({ title: "Failed to load jobs & notifications", variant: "danger" });
    }
  }, [toast]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (activeTab === "devices") void loadDevices();
      else if (activeTab === "movement") void loadMovements();
      else if (activeTab === "qr") void loadQrStudents();
      else if (activeTab === "jobs") void loadJobsAndNotifications();
    }, 0);
    return () => clearTimeout(t);
  }, [activeTab, loadDevices, loadMovements, loadQrStudents, loadJobsAndNotifications]);

  const handleRegisterDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/attendance/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newDevice,
          port: Number(newDevice.port) || 8080,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.message || "Failed to register device");
      toast({ title: "Hardware device registered", variant: "success" });
      setNewDevice({
        name: "",
        deviceType: "POSIFLOW_T6900_USB",
        serialNumber: "",
        ipAddress: "",
        port: "8080",
        location: "Main Gate",
      });
      await loadDevices();
    } catch (err: unknown) {
      toast({ title: err instanceof Error ? err.message : "Error", variant: "danger" });
    }
  };

  const handleDeviceAction = async (deviceId: string, action: "heartbeat" | "sync") => {
    try {
      const res = await fetch(`/api/attendance/devices/${encodeURIComponent(deviceId)}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.message || "Device action failed");
      toast({
        title: action === "sync" ? "Manual sync triggered" : "Device heartbeat updated",
        variant: "success",
      });
      await loadDevices();
    } catch (err: unknown) {
      toast({ title: err instanceof Error ? err.message : "Error", variant: "danger" });
    }
  };

  const handleIngestTestPunch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testPunchCode.trim()) return;
    try {
      const res = await fetch("/api/attendance/devices/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: testPunchCode.trim(),
          adapterType: testPunchAdapter,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.message || "Ingestion failed");
      toast({
        title: `${json.student.fullName} — ${json.direction} (${json.status})`,
        variant: "success",
      });
      setTestPunchCode("");
      await loadDevices();
    } catch (err: unknown) {
      toast({ title: err instanceof Error ? err.message : "Ingestion failed", variant: "danger" });
      await loadDevices();
    }
  };

  const handleRetryErrors = async () => {
    const res = await fetch("/api/attendance/devices/errors/retry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    const json = await res.json();
    toast({
      title: `Retried ${json.processed || 0}: ${json.resolved || 0} resolved`,
      variant: "success",
    });
    await loadDevices();
  };

  const handleRecordMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/attendance/movements/record", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(movementForm),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.message || "Failed to record movement");
      toast({
        title: `Recorded ${movementForm.movementType.replace(/_/g, " ")} for ${json.student.fullName}`,
        variant: "success",
      });
      setMovementForm({
        admissionNo: "",
        movementType: "SCHOOL_ENTRY",
        gateLocation: "Main Gate",
        authorizationReason: "",
      });
      await loadMovements();
    } catch (err: unknown) {
      toast({ title: err instanceof Error ? err.message : "Error", variant: "danger" });
    }
  };

  const handleBulkGenerateQr = async () => {
    const res = await fetch("/api/attendance/qr/bulk-generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rotateExisting: false }),
    });
    const json = await res.json();
    toast({
      title: `Checked ${json.totalChecked || 0} students, issued ${json.issuedCount || 0} QR tokens`,
      variant: "success",
    });
    await loadQrStudents();
  };

  const handleQrAction = async (studentId: string, action: "view" | "rotate" | "revoke") => {
    try {
      if (action === "view") {
        const res = await fetch(`/api/attendance/qr/student/${encodeURIComponent(studentId)}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (json?.success) {
          setQrPreview({
            fullName: json.student.fullName,
            admissionNo: json.student.admissionNo,
            qrDataUrl: json.qrDataUrl,
            tokenHint: json.tokenHint,
          });
        }
        return;
      }

      const res = await fetch(
        `/api/attendance/qr/student/${encodeURIComponent(studentId)}/${action}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: action === "revoke" ? "Admin revocation" : undefined }),
        }
      );
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.message || "QR action failed");
      toast({ title: `Student QR ${action}d`, variant: "success" });
      await loadQrStudents();
    } catch (err: unknown) {
      toast({ title: err instanceof Error ? err.message : "Error", variant: "danger" });
    }
  };

  const handleVerifyQr = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/attendance/qr/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: qrVerifyInput }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.message || "QR verification failed");
      toast({
        title: `Valid QR: ${json.student.fullName} (${json.student.className}-${json.student.sectionName})`,
        variant: "success",
      });
    } catch (err: unknown) {
      toast({ title: err instanceof Error ? err.message : "Invalid QR", variant: "danger" });
    }
  };

  const handleRunJob = async (jobName: string) => {
    try {
      const res = await fetch(`/api/attendance/jobs/run/${encodeURIComponent(jobName)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ force: true }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.message || "Job failed");
      toast({ title: `Job ${jobName} completed`, variant: "success" });
      await loadJobsAndNotifications();
    } catch (err: unknown) {
      toast({ title: err instanceof Error ? err.message : "Job failed", variant: "danger" });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manage Machines"
        breadcrumbs={[
          { label: "Settings", href: "/settings/school-profile" },
          { label: "Manage Machines" },
        ]}
        actions={
          <Button href="/attendance/settings" variant="outline" size="sm">
            Attendance Settings
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2 bg-white p-1.5 rounded-xl border border-slate-200">
        {(
          [
            { id: "devices", label: "Devices & Health", icon: Cpu },
            { id: "movement", label: "Campus Movement", icon: DoorOpen },
            { id: "qr", label: "QR Pass Security", icon: QrCode },
            { id: "jobs", label: "Jobs & Alerts", icon: Bell },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === tab.id
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: DEVICES & ADAPTERS */}
      {activeTab === "devices" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <Card>
              <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-bold flex items-center gap-2">
                  <Wifi className="w-4 h-4 text-teal-600" /> Registered Terminals &amp; Health
                </CardTitle>
                <Button size="sm" variant="outline" onClick={loadDevices} leftIcon={<RefreshCw className="w-3.5 h-3.5" />}>
                  Refresh
                </Button>
              </CardHeader>
              <CardContent className="p-4 space-y-3">
                {devices.length === 0 ? (
                  <p className="text-xs text-slate-400">No devices registered yet.</p>
                ) : (
                  devices.map((d) => (
                    <div key={d.id} className="p-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">{d.name}</span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              d.health?.status === "ONLINE"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : d.health?.status === "DEGRADED"
                                  ? "bg-amber-50 text-amber-700 border-amber-200"
                                  : "bg-rose-50 text-rose-700 border-rose-200"
                            }`}
                          >
                            {d.health?.status || "OFFLINE"}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {d.deviceType} · {d.location || "Main Campus"}
                          {d.serialNumber ? ` · SN: ${d.serialNumber}` : ""}
                          {d.ipAddress ? ` · ${d.ipAddress}:${d.port || 8080}` : ""}
                        </div>
                        {d.health?.message && (
                          <div className="text-[10px] text-slate-400 mt-0.5">{d.health.message}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="outline" onClick={() => handleDeviceAction(d.id, "heartbeat")}>
                          Ping
                        </Button>
                        <Button size="sm" variant="primary" onClick={() => handleDeviceAction(d.id, "sync")}>
                          Sync Now
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-bold flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-600" /> Sync Error &amp; Retry Queue ({syncErrors.length})
                </CardTitle>
                <Button size="sm" variant="outline" onClick={handleRetryErrors} leftIcon={<RotateCcw className="w-3.5 h-3.5" />}>
                  Retry Pending
                </Button>
              </CardHeader>
              <CardContent className="p-4 space-y-2 text-xs">
                {syncErrors.length === 0 ? (
                  <p className="text-slate-400">No sync errors in queue.</p>
                ) : (
                  syncErrors.map((err) => (
                    <div key={err.id} className="p-2.5 rounded-lg border border-slate-200 flex items-center justify-between">
                      <div>
                        <span className="font-bold text-slate-800">{err.adapterType}</span>:{" "}
                        <span className="text-rose-700">{err.errorMessage}</span>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {err.status} ({err.retryCount})
                      </span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-4">
            <Card>
              <CardHeader className="p-4 border-b border-slate-100">
                <CardTitle className="text-sm font-bold">Register New Device</CardTitle>
              </CardHeader>
              <CardContent className="p-4">
                <form onSubmit={handleRegisterDevice} className="space-y-2.5 text-xs">
                  <input
                    type="text"
                    required
                    placeholder="Device Name (e.g. Gate 1 Scanner)"
                    value={newDevice.name}
                    onChange={(e) => setNewDevice({ ...newDevice, name: e.target.value })}
                    className="w-full h-8 px-2.5 rounded border border-slate-300"
                  />
                  <select
                    value={newDevice.deviceType}
                    onChange={(e) => setNewDevice({ ...newDevice, deviceType: e.target.value })}
                    className="w-full h-8 px-2.5 rounded border border-slate-300 bg-white"
                  >
                    <option value="POSIFLOW_T6900_USB">Posiflow T-6900 USB QR</option>
                    <option value="REALTIME_PRO_304_MINI">Realtime Pro 304 Mini Face</option>
                    <option value="RFID_BARRIER">RFID Turnstile Barrier</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Serial Number"
                    value={newDevice.serialNumber}
                    onChange={(e) => setNewDevice({ ...newDevice, serialNumber: e.target.value })}
                    className="w-full h-8 px-2.5 rounded border border-slate-300"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="IP (optional)"
                      value={newDevice.ipAddress}
                      onChange={(e) => setNewDevice({ ...newDevice, ipAddress: e.target.value })}
                      className="col-span-2 h-8 px-2.5 rounded border border-slate-300"
                    />
                    <input
                      type="text"
                      placeholder="Port"
                      value={newDevice.port}
                      onChange={(e) => setNewDevice({ ...newDevice, port: e.target.value })}
                      className="h-8 px-2.5 rounded border border-slate-300"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Location"
                    value={newDevice.location}
                    onChange={(e) => setNewDevice({ ...newDevice, location: e.target.value })}
                    className="w-full h-8 px-2.5 rounded border border-slate-300"
                  />
                  <Button type="submit" size="sm" variant="primary" leftIcon={<Plus className="w-3.5 h-3.5" />}>
                    Register Device
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="p-4 border-b border-slate-100">
                <CardTitle className="text-sm font-bold">Adapter Event Tester</CardTitle>
              </CardHeader>
              <CardContent className="p-4">
                <form onSubmit={handleIngestTestPunch} className="space-y-2.5 text-xs">
                  <select
                    value={testPunchAdapter}
                    onChange={(e) => setTestPunchAdapter(e.target.value)}
                    className="w-full h-8 px-2.5 rounded border border-slate-300 bg-white"
                  >
                    <option value="POSIFLOW_T6900_USB">Posiflow T-6900 USB</option>
                    <option value="REALTIME_PRO_304_MINI">Realtime Pro 304 Mini</option>
                    <option value="RFID_BARRIER">RFID Barrier</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Admission No or sqiq1... QR token"
                    value={testPunchCode}
                    onChange={(e) => setTestPunchCode(e.target.value)}
                    className="w-full h-8 px-2.5 rounded border border-slate-300"
                  />
                  <Button type="submit" size="sm" variant="outline" leftIcon={<Play className="w-3.5 h-3.5" />}>
                    Ingest Punch
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: CAMPUS MOVEMENT */}
      {activeTab === "movement" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {[
              { label: "Total Events", val: movementSummary.total },
              { label: "Entries / Re-entry", val: movementSummary.entries },
              { label: "Normal Exits", val: movementSummary.exits },
              { label: "Early Departures", val: movementSummary.earlyDepartures },
              { label: "Emergency Exits", val: movementSummary.emergencyExits },
            ].map((s) => (
              <Card key={s.label} className="p-3">
                <div className="text-[11px] font-bold text-slate-500 uppercase">{s.label}</div>
                <div className="text-xl font-black text-slate-900 mt-0.5">{s.val}</div>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card>
              <CardHeader className="p-4 border-b border-slate-100">
                <CardTitle className="text-sm font-bold">Record Gate Movement</CardTitle>
              </CardHeader>
              <CardContent className="p-4">
                <form onSubmit={handleRecordMovement} className="space-y-2.5 text-xs">
                  <input
                    type="text"
                    required
                    placeholder="Student Admission No or ID"
                    value={movementForm.admissionNo}
                    onChange={(e) => setMovementForm({ ...movementForm, admissionNo: e.target.value })}
                    className="w-full h-8 px-2.5 rounded border border-slate-300"
                  />
                  <select
                    value={movementForm.movementType}
                    onChange={(e) => setMovementForm({ ...movementForm, movementType: e.target.value })}
                    className="w-full h-8 px-2.5 rounded border border-slate-300 bg-white"
                  >
                    <option value="SCHOOL_ENTRY">School Entry</option>
                    <option value="SCHOOL_EXIT">School Exit</option>
                    <option value="EARLY_DEPARTURE">Authorized Early Departure</option>
                    <option value="RE_ENTRY">Campus Re-Entry</option>
                    <option value="EMERGENCY_EXIT">Emergency Exit Override</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Gate Location"
                    value={movementForm.gateLocation}
                    onChange={(e) => setMovementForm({ ...movementForm, gateLocation: e.target.value })}
                    className="w-full h-8 px-2.5 rounded border border-slate-300"
                  />
                  <textarea
                    placeholder="Authorization Reason (required for Early Departure / Emergency Exit)"
                    value={movementForm.authorizationReason}
                    onChange={(e) => setMovementForm({ ...movementForm, authorizationReason: e.target.value })}
                    rows={2}
                    className="w-full p-2 rounded border border-slate-300"
                  />
                  <Button type="submit" size="sm" variant="primary" leftIcon={<DoorOpen className="w-3.5 h-3.5" />}>
                    Record Movement &amp; Notify Parent
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-bold">Today&apos;s Campus Movement Log</CardTitle>
                <Button size="sm" variant="outline" onClick={loadMovements} leftIcon={<RefreshCw className="w-3.5 h-3.5" />}>
                  Refresh
                </Button>
              </CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="p-3">Student</th>
                      <th className="p-3">Type</th>
                      <th className="p-3">Gate / Auth</th>
                      <th className="p-3">Parent Alert</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {movements.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="p-6 text-center text-slate-400">
                          No gate movements recorded today.
                        </td>
                      </tr>
                    ) : (
                      movements.map((m) => (
                        <tr key={m.id}>
                          <td className="p-3">
                            <div className="font-bold text-slate-800">{m.studentName}</div>
                            <div className="text-[10px] text-slate-400">
                              {m.admissionNo} · {m.className}-{m.sectionName}
                            </div>
                          </td>
                          <td className="p-3 font-semibold text-blue-700">
                            {m.movementType.replace(/_/g, " ")}
                          </td>
                          <td className="p-3">
                            <div>{m.gateLocation || "Main Gate"}</div>
                            {m.authorizationReason && (
                              <div className="text-[10px] text-slate-500">
                                Auth: {m.authorizedBy} — {m.authorizationReason}
                              </div>
                            )}
                          </td>
                          <td className="p-3">
                            {m.guardianNotified ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">
                                Notified
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 3: QR SECURITY */}
      {activeTab === "qr" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2">
            <CardHeader className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" /> Student Revocable QR Passes
              </CardTitle>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={handleBulkGenerateQr}>
                  Bulk Issue Missing QRs
                </Button>
                <a
                  href="/api/attendance/qr/cards.html"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Print QR Cards (PDF)
                </a>
              </div>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="p-3">Student</th>
                    <th className="p-3">Class</th>
                    <th className="p-3">QR Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {qrStudents.map((s) => (
                    <tr key={s.id}>
                      <td className="p-3">
                        <div className="font-bold text-slate-800">{s.fullName}</div>
                        <div className="text-[10px] text-slate-400">{s.admissionNo}</div>
                      </td>
                      <td className="p-3">
                        {s.className} — {s.sectionName}
                      </td>
                      <td className="p-3">
                        {s.qrTokenRevoked ? (
                          <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-bold text-[10px]">
                            REVOKED
                          </span>
                        ) : s.qrReady ? (
                          <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                            ACTIVE
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 font-bold text-[10px]">
                            NEEDS ISSUE
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            title="View QR Pass"
                            aria-label="View QR Pass"
                            onClick={() => handleQrAction(s.id, "view")}
                            className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 hover:bg-slate-50 text-slate-700 dark:border-slate-700 dark:text-slate-200"
                          >
                            <span className="uiverse-pill-icon"><QrCode className="w-3.5 h-3.5" /></span>
                            <span className="uiverse-pill-label">View QR</span>
                          </button>
                          <button
                            type="button"
                            title="Rotate QR Token"
                            aria-label="Rotate QR Token"
                            onClick={() => handleQrAction(s.id, "rotate")}
                            className="uiverse-pill-btn uiverse-pill-sm border border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-300"
                          >
                            <span className="uiverse-pill-icon"><RefreshCw className="w-3.5 h-3.5" /></span>
                            <span className="uiverse-pill-label">Rotate</span>
                          </button>
                          {!s.qrTokenRevoked && (
                            <button
                              type="button"
                              title="Revoke QR Token"
                              aria-label="Revoke QR Token"
                              onClick={() => handleQrAction(s.id, "revoke")}
                              className="uiverse-pill-btn uiverse-pill-sm border border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300"
                            >
                              <span className="uiverse-pill-icon"><ShieldAlert className="w-3.5 h-3.5" /></span>
                              <span className="uiverse-pill-label">Revoke</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card>
              <CardHeader className="p-4 border-b border-slate-100">
                <CardTitle className="text-sm font-bold">Verify Scanned QR Token</CardTitle>
              </CardHeader>
              <CardContent className="p-4">
                <form onSubmit={handleVerifyQr} className="space-y-2.5 text-xs">
                  <input
                    type="text"
                    required
                    placeholder="Paste sqiq1... token or URL"
                    value={qrVerifyInput}
                    onChange={(e) => setQrVerifyInput(e.target.value)}
                    className="w-full h-8 px-2.5 rounded border border-slate-300"
                  />
                  <Button type="submit" size="sm" variant="primary">
                    Verify QR Token
                  </Button>
                </form>
              </CardContent>
            </Card>

            {qrPreview && (
              <Card>
                <CardHeader className="p-4 border-b border-slate-100">
                  <CardTitle className="text-sm font-bold">{qrPreview.fullName}</CardTitle>
                </CardHeader>
                <CardContent className="p-4 text-center space-y-2">
                  {qrPreview.qrDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={qrPreview.qrDataUrl} alt="Student QR" className="w-44 h-44 mx-auto border rounded-lg p-1" />
                  ) : (
                    <div className="p-4 text-xs text-rose-600 bg-rose-50 rounded-lg">
                      QR Token is currently revoked. Click Rotate to issue a new pass.
                    </div>
                  )}
                  <div className="text-xs font-mono text-slate-600">
                    {qrPreview.admissionNo} {qrPreview.tokenHint ? `(${qrPreview.tokenHint})` : ""}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: BACKGROUND JOBS & NOTIFICATIONS */}
      {activeTab === "jobs" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Activity className="w-4 h-4 text-blue-600" /> Background Jobs &amp; Schedulers
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: "AUTO_FINALIZE", label: "Run Auto-Finalization" },
                  { id: "ABSENCE_ALERT", label: "Run Absence Alerts" },
                  { id: "LOW_ATTENDANCE_ALERT", label: "Run Low-Attendance Alerts" },
                  { id: "DISPATCH_NOTIFICATIONS", label: "Dispatch Notification Queue" },
                  { id: "DEVICE_SYNC", label: "Retry Device Sync Queue" },
                ].map((j) => (
                  <Button key={j.id} size="sm" variant="outline" onClick={() => handleRunJob(j.id)} leftIcon={<Play className="w-3 h-3" />}>
                    {j.label}
                  </Button>
                ))}
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
                {jobRuns.length === 0 ? (
                  <p className="text-slate-400">No background job executions recorded yet.</p>
                ) : (
                  jobRuns.map((run) => (
                    <div key={run.id} className="p-2.5 rounded-lg border border-slate-200 flex items-center justify-between">
                      <div>
                        <span className="font-bold text-slate-800">{run.jobName}</span>
                        <div className="text-[10px] text-slate-400">
                          Processed: {run.processedCount} · Failed: {run.failedCount} ·{" "}
                          {new Date(run.startedAt).toLocaleString("en-IN")}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          run.status === "COMPLETED"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {run.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-600" /> Parent Notification Queue ({notifications.length})
              </CardTitle>
              <Button size="sm" variant="outline" onClick={loadJobsAndNotifications} leftIcon={<RefreshCw className="w-3.5 h-3.5" />}>
                Refresh
              </Button>
            </CardHeader>
            <CardContent className="p-4 space-y-2 text-xs max-h-[520px] overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="text-slate-400">No attendance notifications queued yet.</p>
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="p-2.5 rounded-lg border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">
                        {n.eventType} ({n.channel})
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          n.status === "SENT"
                            ? "bg-emerald-50 text-emerald-700"
                            : n.status === "FAILED"
                              ? "bg-rose-50 text-rose-700"
                              : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {n.status}
                      </span>
                    </div>
                    <div className="text-slate-600">{n.message}</div>
                    <div className="text-[10px] text-slate-400">To: {n.recipient}</div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};
