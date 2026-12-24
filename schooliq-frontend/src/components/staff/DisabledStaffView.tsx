"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RotateCcw, Trash2, UserX } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { StaffNav } from "@/components/staff/StaffNav";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { useToast } from "@/components/ui/Toast";

interface DisabledStaffRow {
  membershipId: string;
  name: string;
  email: string;
  role: string;
  designation?: string | null;
  assignedScope?: {
    employeeId?: string;
    department?: string;
    phone?: string;
  } | null;
  isActive: boolean;
}

export const DisabledStaffView: React.FC = () => {
  const { toast } = useToast();
  const [rows, setRows] = useState<DisabledStaffRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/school/users", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      const list: DisabledStaffRow[] = Array.isArray(json?.users) ? json.users : [];
      setRows(list.filter((u) => !u.isActive));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleEnable = async (membershipId: string, name: string) => {
    const res = await fetch(
      `/api/school/users/${encodeURIComponent(membershipId)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: true }),
      }
    );
    if (res.ok) {
      setRows((prev) => prev.filter((r) => r.membershipId !== membershipId));
      toast({ title: `${name} enabled and restored to Staff Directory`, variant: "success" });
    } else {
      toast({ title: "Could not enable staff member", variant: "danger" });
    }
  };

  const handlePermanentDelete = async (membershipId: string, name: string) => {
    const res = await fetch(
      `/api/school/users/${encodeURIComponent(membershipId)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setRows((prev) => prev.filter((r) => r.membershipId !== membershipId));
      toast({ title: `${name} permanently deleted`, variant: "info" });
    } else {
      toast({ title: "Could not delete staff member", variant: "danger" });
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Disabled Teachers & Staff (Trash)"
        subtitle="Disabled teacher and staff accounts are kept here. Re-enable them anytime or delete permanently."
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Staff & HR", href: "/staff/directory" },
          { label: "Trash" },
        ]}
      />

      <StaffNav />

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Teacher / Staff</th>
                <th className="py-3 px-4">Designation & Dept</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    <OrbitLoader size="sm" label="loading" />
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    <UserX className="h-6 w-6 mx-auto mb-2 text-slate-300" />
                    No disabled teachers or staff found.
                  </td>
                </tr>
              ) : (
                rows.map((u) => (
                  <tr key={u.membershipId}>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {u.name}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {u.assignedScope?.employeeId || u.role}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold">{u.designation || u.role}</div>
                      <div className="text-[11px] text-slate-400">
                        {u.assignedScope?.department || "Academics"}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                      {u.email}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[11px] font-bold">
                        Disabled
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          title="Enable / Restore Staff"
                          aria-label="Enable / Restore Staff"
                          onClick={() => void handleEnable(u.membershipId, u.name)}
                          className="uiverse-pill-btn uiverse-pill-sm bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100"
                        >
                          <span className="uiverse-pill-icon"><RotateCcw className="h-3.5 w-3.5" /></span>
                          <span className="uiverse-pill-label">Restore</span>
                        </button>
                        <button
                          type="button"
                          title="Delete Permanently"
                          aria-label="Delete Permanently"
                          onClick={() => void handlePermanentDelete(u.membershipId, u.name)}
                          className="uiverse-pill-btn uiverse-pill-sm bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 hover:bg-rose-100"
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
  );
};
