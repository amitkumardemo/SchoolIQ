"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CalendarDays, Plus, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { Card, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { StudentsNav } from "@/components/students/StudentsNav";
import { useToast } from "@/components/ui/Toast";

interface StudentLeave {
  id: string;
  studentId: string;
  studentName: string;
  rollNumber?: string;
  classSection?: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: string;
}

interface StudentOpt {
  id: string;
  admissionNo: string;
  name: string;
  className: string;
}

export const StudentLeavesView: React.FC = () => {
  const { toast } = useToast();
  const [leaves, setLeaves] = useState<StudentLeave[]>([]);
  const [students, setStudents] = useState<StudentOpt[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [form, setForm] = useState({
    studentId: "",
    leaveType: "Sick Leave",
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    reason: "",
  });

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const [lRes, sRes] = await Promise.all([
        fetch("/api/attendance/leaves", { cache: "no-store" }),
        fetch("/api/school/students", { cache: "no-store" }),
      ]);
      const lJson = lRes.ok ? await lRes.json().catch(() => ({})) : {};
      const sJson = sRes.ok ? await sRes.json().catch(() => ({})) : {};
      setLeaves(Array.isArray(lJson?.leaves) ? lJson.leaves : []);
      const stuList: StudentOpt[] = Array.isArray(sJson?.students) ? sJson.students : [];
      setStudents(stuList);
      setForm((prev) => ({ ...prev, studentId: prev.studentId || stuList[0]?.id || "" }));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSubmit = async () => {
    if (!form.studentId || !form.reason.trim()) {
      toast({ title: "Select student and enter a reason.", variant: "danger" });
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch("/api/attendance/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed");
      toast({ title: "Student leave request submitted!", variant: "success" });
      setIsModalOpen(false);
      setForm((prev) => ({ ...prev, reason: "" }));
      await loadAll();
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not submit leave",
        variant: "danger",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleReview = async (id: string, status: "APPROVED" | "REJECTED") => {
    try {
      const res = await fetch(`/api/attendance/leaves/${encodeURIComponent(id)}/review`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: `Leave ${status.toLowerCase()}`, variant: "success" });
      await loadAll();
    } catch {
      toast({ title: "Could not review leave", variant: "danger" });
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Student Leave Requests & Approvals"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Students", href: "/students" },
          { label: "Leaves" },
        ]}
        actions={
          <Button
            size="sm"
            onClick={() => setIsModalOpen(true)}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Apply Student Leave
          </Button>
        }
      />

      <StudentsNav />

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Leave Type</th>
                <th className="py-3 px-4">Dates</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    <OrbitLoader size="sm" label="loading" />
                  </td>
                </tr>
              ) : leaves.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No student leave requests found.
                  </td>
                </tr>
              ) : (
                leaves.map((l) => (
                  <tr key={l.id}>
                    <td className="py-3 px-4 font-bold">
                      {l.studentName}
                      <div className="text-[10px] font-normal text-slate-500">
                        {l.classSection || ""}
                      </div>
                    </td>
                    <td className="py-3 px-4">{l.leaveType}</td>
                    <td className="py-3 px-4 font-mono">
                      {String(l.startDate).slice(0, 10)} to {String(l.endDate).slice(0, 10)}
                    </td>
                    <td className="py-3 px-4 max-w-xs truncate">{l.reason}</td>
                    <td className="py-3 px-4 font-bold">{l.status}</td>
                    <td className="py-3 px-4 text-right">
                      {l.status === "Pending" && (
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleReview(l.id, "APPROVED")}
                            className="uiverse-pill-btn uiverse-pill-sm bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            title="Approve"
                            aria-label="Approve"
                          >
                            <span className="uiverse-pill-icon"><CheckCircle2 className="h-4 w-4" /></span>
                            <span className="uiverse-pill-label">Approve</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleReview(l.id, "REJECTED")}
                            className="uiverse-pill-btn uiverse-pill-sm bg-rose-50 text-rose-700 hover:bg-rose-100"
                            title="Reject"
                            aria-label="Reject"
                          >
                            <span className="uiverse-pill-icon"><XCircle className="h-4 w-4" /></span>
                            <span className="uiverse-pill-label">Reject</span>
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Apply Student Leave"
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Student *</label>
            <select
              value={form.studentId}
              onChange={(e) => setForm({ ...form, studentId: e.target.value })}
              className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.admissionNo} - {s.className})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Leave Type</label>
            <select
              value={form.leaveType}
              onChange={(e) => setForm({ ...form, leaveType: e.target.value })}
              className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="Sick Leave">Sick Leave</option>
              <option value="Family Function">Family Function</option>
              <option value="Urgent Personal">Urgent Personal</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="date"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <input
              type="date"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <textarea
            rows={3}
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
            placeholder="Reason..."
            className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" isLoading={isSaving} onClick={() => void handleSubmit()}>
              Submit Leave
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
