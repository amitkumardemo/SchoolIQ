"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ArrowLeft, QrCode, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { StaffQrScannerCard } from "@/components/attendance/staff/StaffQrScannerCard";

interface StaffRow {
  id: string;
  employeeId: string;
  employeeName: string;
  department: string;
  designation: string;
  status: string;
  checkInTime: string;
  checkOutTime: string;
}

export const StaffQrAttendanceView: React.FC = () => {
  const [staffList, setStaffList] = useState<StaffRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const today = new Date().toISOString().slice(0, 10);

  const loadToday = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/attendance/staff?date=${encodeURIComponent(today)}`, {
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(json?.staff)) {
        setStaffList(json.staff as StaffRow[]);
      }
    } catch {
      // ignore
    } finally {
      setIsLoading(false);
    }
  }, [today]);

  useEffect(() => {
    void loadToday();
  }, [loadToday]);

  const markedToday = staffList.filter((s) => s.status !== "Not Marked");

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Staff & Teacher QR Attendance"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Staff & HR", href: "/staff" },
          { label: "Staff Attendance", href: "/staff/attendance" },
          { label: "QR Attendance" },
        ]}
        badge={
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-[#2563EB] text-xs font-semibold">
            <QrCode className="h-3.5 w-3.5" /> {markedToday.length} / {staffList.length} Marked Today
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <Button
              href="/staff/attendance"
              variant="outline"
              size="sm"
              leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
            >
              Back to Register
            </Button>
          </div>
        }
      />

      <StaffQrScannerCard onPunchSuccess={() => void loadToday()} />

      <Card className="border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <CardTitle className="text-sm font-bold text-[#081B4B] dark:text-white">
            Today&apos;s Marked Staff ({today})
          </CardTitle>
          <Button
            variant="outline"
            size="xs"
            onClick={() => void loadToday()}
            isLoading={isLoading}
            leftIcon={<RefreshCw className="h-3 w-3" />}
          >
            Refresh
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/60 border-y border-slate-200/80 dark:border-slate-800 text-slate-500 font-semibold uppercase text-[10px]">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Designation &amp; Dept</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Check-In</th>
                  <th className="py-3 px-4">Check-Out</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {markedToday.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      No staff QR punches recorded today yet. Scan a Staff ID card above!
                    </td>
                  </tr>
                ) : (
                  markedToday.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-bold text-[#081B4B] dark:text-white">
                        {s.employeeName}{" "}
                        <span className="font-mono text-[10px] text-slate-400">({s.employeeId})</span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {s.designation} · {s.department}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status="success" label={s.status} />
                      </td>
                      <td className="py-3 px-4 font-mono">{s.checkInTime || "—"}</td>
                      <td className="py-3 px-4 font-mono">{s.checkOutTime || "—"}</td>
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
