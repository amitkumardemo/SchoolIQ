"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ShieldCheck, Save, RotateCcw } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { TransportErpNav } from "./TransportErpNav";
import { useToast } from "@/components/ui/Toast";

const ROLES = [
  { key: "PRINCIPAL", label: "Principal" },
  { key: "SCHOOL_ADMIN", label: "School Admin" },
  { key: "TRANSPORT_MANAGER", label: "Transport Manager" },
  { key: "ACCOUNTANT", label: "Accountant" },
  { key: "TEACHER", label: "Teacher" },
];

const PERMISSIONS = [
  { key: "routeMaster", label: "Route Master", desc: "Create, edit & delete transport routes" },
  { key: "routeAssign", label: "Route Assign Master", desc: "Assign/unassign students to routes" },
  { key: "routeList", label: "Transport Route List", desc: "View & export route reports" },
  { key: "vehicles", label: "Vehicles", desc: "Manage school fleet, drivers & insurance" },
  { key: "assignVehicle", label: "Assign Vehicle", desc: "Map vehicles and shifts to routes" },
  { key: "pickupPoints", label: "Pickup Points", desc: "Manage bus stops & stop-wise fees" },
  { key: "routePickupPoints", label: "Route Pickup Points", desc: "Configure stop sequence & timings" },
];

const DEFAULT_MATRIX: Record<string, Record<string, boolean>> = {
  PRINCIPAL: Object.fromEntries(PERMISSIONS.map((p) => [p.key, true])),
  SCHOOL_ADMIN: Object.fromEntries(PERMISSIONS.map((p) => [p.key, true])),
  TRANSPORT_MANAGER: Object.fromEntries(PERMISSIONS.map((p) => [p.key, true])),
  ACCOUNTANT: {
    routeMaster: false,
    routeAssign: true,
    routeList: true,
    vehicles: false,
    assignVehicle: false,
    pickupPoints: false,
    routePickupPoints: false,
  },
  TEACHER: {
    routeMaster: false,
    routeAssign: false,
    routeList: true,
    vehicles: false,
    assignVehicle: false,
    pickupPoints: false,
    routePickupPoints: false,
  },
};

export const TransportRolesPermissionsView: React.FC = () => {
  const { toast } = useToast();
  const [matrix, setMatrix] = useState<Record<string, Record<string, boolean>>>(DEFAULT_MATRIX);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/school/transport/bootstrap", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      if (json?.rolePermissions && typeof json.rolePermissions === "object") {
        setMatrix({ ...DEFAULT_MATRIX, ...json.rolePermissions });
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const toggleCell = (roleKey: string, permKey: string) => {
    setMatrix((prev) => ({
      ...prev,
      [roleKey]: {
        ...(prev[roleKey] || {}),
        [permKey]: !(prev[roleKey]?.[permKey] ?? false),
      },
    }));
  };

  const toggleRoleColumn = (roleKey: string) => {
    const allChecked = PERMISSIONS.every((p) => matrix[roleKey]?.[p.key]);
    setMatrix((prev) => ({
      ...prev,
      [roleKey]: Object.fromEntries(PERMISSIONS.map((p) => [p.key, !allChecked])),
    }));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const res = await fetch("/api/school/transport/role-permissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rolePermissions: matrix }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Transport roles & permissions saved!", variant: "success" });
    } catch {
      toast({ title: "Could not save permissions", variant: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Transport Roles & Permissions"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Transport", href: "/transport/route-master" },
          { label: "Roles & Permissions" },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setMatrix(DEFAULT_MATRIX)}
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            >
              Reset Defaults
            </Button>
            <Button
              size="sm"
              isLoading={isSaving}
              onClick={() => void handleSave()}
              className="cursor-pointer bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
              leftIcon={<Save className="h-3.5 w-3.5" />}
            >
              Save Permissions
            </Button>
          </div>
        }
      />
      <TransportErpNav />

      <Card className="overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-800 dark:text-slate-100">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Module Access Matrix</span>
          </div>
          <span className="text-[11px] text-slate-500">
            Control which staff roles can view &amp; manage each Transport module
          </span>
        </div>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase text-slate-500">
                  <th className="py-3 px-4">Transport Sub-Module</th>
                  {ROLES.map((r) => (
                    <th key={r.key} className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => toggleRoleColumn(r.key)}
                        title="Toggle all permissions for this role"
                        className="cursor-pointer hover:text-indigo-600 transition-colors"
                      >
                        {r.label}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {isLoading ? (
                  <tr>
                    <td colSpan={ROLES.length + 1} className="py-10 text-center">
                      <OrbitLoader size="sm" label="loading" />
                    </td>
                  </tr>
                ) : (
                  PERMISSIONS.map((perm) => (
                    <tr
                      key={perm.key}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <p className="font-bold text-slate-800 dark:text-slate-100">{perm.label}</p>
                        <p className="text-[10px] text-slate-500">{perm.desc}</p>
                      </td>
                      {ROLES.map((role) => {
                        const checked = Boolean(matrix[role.key]?.[perm.key]);
                        return (
                          <td key={role.key} className="py-3 px-4 text-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleCell(role.key, perm.key)}
                              className="cursor-pointer h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
