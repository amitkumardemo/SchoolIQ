"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Printer, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StudentsNav } from "@/components/students/StudentsNav";

interface StudentReportRow {
  studentId: string;
  admissionNo: string;
  name: string;
  className: string;
  days: Record<number, string>;
}

export const StudentAttendanceReportView: React.FC = () => {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [rows, setRows] = useState<StudentReportRow[]>([]);
  const [daysInMonth, setDaysInMonth] = useState(31);
  const [isLoading, setIsLoading] = useState(true);

  const loadReport = useCallback(async (m: string) => {
    setIsLoading(true);
    try {
      const [y, mo] = m.split("-").map(Number);
      if (y && mo) setDaysInMonth(new Date(Date.UTC(y, mo, 0)).getUTCDate());
      const [stuRes, repRes] = await Promise.all([
        fetch("/api/school/students", { cache: "no-store" }),
        fetch(`/api/attendance/report?month=${encodeURIComponent(m)}`, {
          cache: "no-store",
        }),
      ]);
      const stuJson = stuRes.ok ? await stuRes.json().catch(() => ({})) : {};
      const repJson = repRes.ok ? await repRes.json().catch(() => ({})) : {};

      if (Array.isArray(repJson?.students) && repJson.students.length > 0) {
        setRows(repJson.students);
      } else if (Array.isArray(stuJson?.students)) {
        setRows(
          stuJson.students
            .filter((s: { status: string }) => s.status === "ACTIVE")
            .map((s: { id: string; admissionNo: string; name: string; className: string }) => ({
              studentId: s.id,
              admissionNo: s.admissionNo,
              name: s.name,
              className: s.className,
              days: {},
            }))
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReport(month);
  }, [month, loadReport]);

  const dayNumbers = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Student Monthly Attendance Matrix"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Students", href: "/students" },
          { label: "Attendance Report" },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              leftIcon={<Printer className="h-3.5 w-3.5" />}
            >
              Print Matrix
            </Button>
          </div>
        }
      />

      <StudentsNav />

      <Card className="overflow-hidden border border-slate-300 dark:border-slate-700">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-900 border-b border-slate-300 dark:border-slate-700 font-bold text-slate-700 dark:text-slate-200">
                <th className="py-2.5 px-3 border-r border-slate-300 dark:border-slate-700 min-w-[180px] sticky left-0 bg-slate-100 dark:bg-slate-900">
                  Student
                </th>
                {dayNumbers.map((d) => (
                  <th
                    key={d}
                    className="py-2 px-1.5 text-center border-r border-slate-300 dark:border-slate-700 min-w-[28px]"
                  >
                    {d}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={daysInMonth + 1} className="py-10 text-center text-slate-500">
                    <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
                    Loading monthly attendance matrix...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={daysInMonth + 1} className="py-10 text-center text-slate-500">
                    No student records found for {month}.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr
                    key={r.studentId}
                    className="border-b border-slate-300 dark:border-slate-700 hover:bg-slate-50/70"
                  >
                    <td className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 sticky left-0 bg-white dark:bg-slate-950 font-semibold">
                      <div>{r.name}</div>
                      <div className="text-[9px] text-slate-500 font-mono">
                        {r.admissionNo} • {r.className}
                      </div>
                    </td>
                    {dayNumbers.map((d) => {
                      const code = r.days?.[d] || "—";
                      return (
                        <td
                          key={d}
                          className="py-2 px-1 text-center border-r border-slate-200 dark:border-slate-800 font-bold"
                        >
                          <span
                            className={
                              code === "P"
                                ? "text-emerald-600"
                                : code === "A"
                                ? "text-rose-600"
                                : code === "L"
                                ? "text-amber-600"
                                : "text-slate-300"
                            }
                          >
                            {code}
                          </span>
                        </td>
                      );
                    })}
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
