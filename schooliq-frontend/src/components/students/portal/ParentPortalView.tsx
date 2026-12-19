/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  TrendingUp,
  CalendarCheck2,
  IndianRupee,
  Bell,
  Loader2,
  Printer,
  Plus,
  MessageSquare,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";

interface PortalData {
  student: {
    id: string;
    admissionNo: string;
    firstName: string;
    lastName: string;
    photoUrl?: string | null;
    section?: { name: string; class?: { name: string } };
  };
  attendance: {
    totalMarked: number;
    presentCount: number;
    attendancePercent: number;
    records: Array<{ id: string; date: string; status: string }>;
  };
  holidays: Array<{ id: string; date: string; name: string; type: string }>;
  leaves: Array<{
    id: string;
    leaveType: string;
    startDate: string;
    endDate: string;
    reason: string;
    status: string;
  }>;
  fees: Array<{
    id: string;
    month: string;
    title: string;
    amount: number;
    dueDate: string;
    status: string;
    receiptNo?: string | null;
  }>;
  messages: Array<{
    id: string;
    title: string;
    message: string;
    category: string;
    sentBy: string;
    sentAt: string;
  }>;
  performance: Array<{
    id: string;
    examName: string;
    obtainedMarks: number;
    maxMarks: number;
    percentage: number;
    grade: string;
  }>;
}

export const ParentPortalView: React.FC<{
  section: "performance" | "attendance" | "fees" | "messages";
}> = ({ section }) => {
  const { toast } = useToast();
  const [data, setData] = useState<PortalData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  // Apply leave modal
  const [isLeaveOpen, setIsLeaveOpen] = useState(false);
  const [leaveForm, setLeaveForm] = useState({
    leaveType: "Sick Leave",
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    reason: "",
  });

  // Inquiry modal
  const [isMsgOpen, setIsMsgOpen] = useState(false);
  const [msgSubject, setMsgSubject] = useState("");
  const [msgBody, setMsgBody] = useState("");

  const loadPortal = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/school/students/portal/me", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Could not load student portal.");
      setData(json as PortalData);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not load portal.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPortal();
  }, [loadPortal]);

  const handleApplyLeave = async () => {
    if (!data?.student?.id || !leaveForm.reason.trim()) {
      toast({ title: "Please enter leave reason.", variant: "danger" });
      return;
    }
    const res = await fetch("/api/attendance/leaves", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...leaveForm, studentId: data.student.id }),
    });
    if (res.ok) {
      toast({ title: "Leave request sent to School!", variant: "success" });
      setIsLeaveOpen(false);
      setLeaveForm((prev) => ({ ...prev, reason: "" }));
      await loadPortal();
    } else {
      toast({ title: "Could not submit leave request", variant: "danger" });
    }
  };

  const handleSendDoubt = async () => {
    if (!msgSubject.trim() || !msgBody.trim()) {
      toast({ title: "Enter subject and message.", variant: "danger" });
      return;
    }
    const res = await fetch("/api/support/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subject: msgSubject.trim(),
        message: msgBody.trim(),
        moduleKey: "parent_portal_inquiry",
        priority: "NORMAL",
      }),
    });
    if (res.ok) {
      toast({ title: "Message sent to School Admin!", variant: "success" });
      setIsMsgOpen(false);
      setMsgSubject("");
      setMsgBody("");
    } else {
      toast({ title: "Could not send message", variant: "danger" });
    }
  };

  const titles = {
    performance: "Academic Performance & Results",
    attendance: "Student Attendance & Leave",
    fees: "Monthly Fee Dues & Receipts",
    messages: "School Messages & Holiday Updates",
  };

  if (isLoading) {
    return (
      <Card className="p-12 text-center text-xs text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
        Loading Parent &amp; Student Portal...
      </Card>
    );
  }

  if (errorMsg || !data) {
    return (
      <Card className="p-10 text-center text-xs text-slate-500">
        {errorMsg || "No linked student found for this account."}
      </Card>
    );
  }

  const studentName = `${data.student.firstName} ${data.student.lastName}`.trim();
  const pendingFeeTotal = data.fees
    .filter((f) => f.status !== "Paid")
    .reduce((s, f) => s + Number(f.amount || 0), 0);

  return (
    <div className="space-y-6 pb-12 text-xs">
      <PageHeader
        title={titles[section]}
        breadcrumbs={[{ label: "Parent Portal", href: "/portal/performance" }, { label: titles[section] }]}
        actions={
          <div className="flex gap-2">
            {section === "attendance" && (
              <Button
                size="sm"
                onClick={() => setIsLeaveOpen(true)}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Apply Leave
              </Button>
            )}
            {section === "messages" && (
              <Button
                size="sm"
                onClick={() => setIsMsgOpen(true)}
                leftIcon={<MessageSquare className="h-4 w-4" />}
              >
                Message School Admin
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              leftIcon={<Printer className="h-4 w-4" />}
            >
              Print
            </Button>
          </div>
        }
      />

      {/* Child Overview Strip */}
      <Card>
        <CardContent className="p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {data.student.photoUrl ? (
              <img
                src={data.student.photoUrl}
                alt={studentName}
                className="h-12 w-12 rounded-xl object-cover border"
              />
            ) : (
              <div className="h-12 w-12 rounded-xl bg-blue-600/10 text-blue-700 flex items-center justify-center font-bold text-base">
                {studentName.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">{studentName}</p>
              <p className="text-[11px] text-slate-500">
                Adm No: {data.student.admissionNo} • {data.student.section?.class?.name || ""} -{" "}
                {data.student.section?.name || ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="rounded-xl bg-emerald-500/10 px-3 py-2">
              <p className="text-[10px] font-bold uppercase text-emerald-700">Attendance</p>
              <p className="text-sm font-extrabold text-emerald-700">
                {data.attendance.attendancePercent}%
              </p>
            </div>
            <div className="rounded-xl bg-rose-500/10 px-3 py-2">
              <p className="text-[10px] font-bold uppercase text-rose-700">Pending Fees</p>
              <p className="text-sm font-extrabold text-rose-700">
                ₹{pendingFeeTotal.toLocaleString("en-IN")}
              </p>
            </div>
            <div className="rounded-xl bg-amber-500/10 px-3 py-2">
              <p className="text-[10px] font-bold uppercase text-amber-700">Holidays</p>
              <p className="text-sm font-extrabold text-amber-700">{data.holidays.length}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {section === "performance" && (
        <div className="space-y-6">
          {data.performance.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-blue-600" /> Exam Score Percentage Trend
                </CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.performance}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="examName" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="percentage" name="Percentage %" fill="#2563EB" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}
          <Card className="overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-3 px-4">Exam / Assessment</th>
                  <th className="py-3 px-4 text-center">Marks</th>
                  <th className="py-3 px-4 text-center">Percentage</th>
                  <th className="py-3 px-4 text-center">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {data.performance.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-slate-400">
                      No exam results published yet.
                    </td>
                  </tr>
                ) : (
                  data.performance.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 px-4 font-bold">{p.examName}</td>
                      <td className="py-3 px-4 text-center">
                        {p.obtainedMarks} / {p.maxMarks}
                      </td>
                      <td className="py-3 px-4 text-center font-bold text-blue-600">
                        {p.percentage}%
                      </td>
                      <td className="py-3 px-4 text-center font-bold">{p.grade || "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {section === "attendance" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <CalendarCheck2 className="h-4 w-4 text-emerald-600" /> Recent Attendance Log
              </CardTitle>
            </CardHeader>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {data.attendance.records.length === 0 ? (
                  <tr>
                    <td colSpan={2} className="py-8 text-center text-slate-400">
                      No attendance marked yet.
                    </td>
                  </tr>
                ) : (
                  data.attendance.records.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 px-4 font-mono">{r.date}</td>
                      <td className="py-2.5 px-4 font-bold">{r.status}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </Card>

          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle className="text-sm">Submitted Leave Applications</CardTitle>
            </CardHeader>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-2.5 px-4">Type &amp; Dates</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {data.leaves.length === 0 ? (
                  <tr>
                    <td colSpan={2} className="py-8 text-center text-slate-400">
                      No leave requests submitted.
                    </td>
                  </tr>
                ) : (
                  data.leaves.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2.5 px-4">
                        <div className="font-bold">{l.leaveType}</div>
                        <div className="text-[10px] text-slate-500">
                          {String(l.startDate).slice(0, 10)} to {String(l.endDate).slice(0, 10)}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 font-bold">{l.status}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {section === "fees" && (
        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <IndianRupee className="h-4 w-4 text-emerald-600" /> Monthly Fee Dues &amp; Receipts
            </CardTitle>
          </CardHeader>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Fee Title &amp; Month</th>
                <th className="py-3 px-4">Due Date</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {data.fees.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-slate-400">
                    No fee challans generated yet.
                  </td>
                </tr>
              ) : (
                data.fees.map((f) => (
                  <tr key={f.id}>
                    <td className="py-3 px-4 font-bold">
                      {f.title} ({f.month})
                    </td>
                    <td className="py-3 px-4 font-mono">{f.dueDate}</td>
                    <td className="py-3 px-4 text-right font-bold">
                      ₹{Number(f.amount || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={
                          f.status === "Paid"
                            ? "px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 font-bold"
                            : "px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-700 font-bold"
                        }
                      >
                        {f.status} {f.receiptNo ? `(${f.receiptNo})` : ""}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Card>
      )}

      {section === "messages" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <Bell className="h-4 w-4 text-amber-600" /> Declared School Holidays
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.holidays.length === 0 ? (
                <p className="text-slate-400">No upcoming holidays declared.</p>
              ) : (
                data.holidays.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/50 p-3"
                  >
                    <span className="font-bold text-slate-900">{h.name}</span>
                    <span className="font-mono text-amber-800">{h.date}</span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">School Circulars &amp; Parent Notices</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {data.messages.length === 0 ? (
                <p className="text-slate-400">No notices from school yet.</p>
              ) : (
                data.messages.map((m) => (
                  <div key={m.id} className="rounded-lg border border-slate-200 p-3 space-y-1">
                    <div className="flex justify-between">
                      <span className="font-bold">{m.title}</span>
                      <span className="text-[10px] text-slate-400">{m.sentAt.slice(0, 10)}</span>
                    </div>
                    <p className="text-slate-600">{m.message}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Apply Leave Modal */}
      <Modal
        isOpen={isLeaveOpen}
        onClose={() => setIsLeaveOpen(false)}
        title="Apply Student Leave"
      >
        <div className="space-y-3 text-xs">
          <select
            value={leaveForm.leaveType}
            onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })}
            className="w-full p-2.5 rounded-lg border border-slate-200 bg-white"
          >
            <option value="Sick Leave">Sick Leave</option>
            <option value="Family Function">Family Function</option>
            <option value="Urgent Personal">Urgent Personal</option>
          </select>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="date"
              value={leaveForm.startDate}
              onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })}
              className="p-2 rounded-lg border border-slate-200"
            />
            <input
              type="date"
              value={leaveForm.endDate}
              onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })}
              className="p-2 rounded-lg border border-slate-200"
            />
          </div>
          <textarea
            rows={3}
            value={leaveForm.reason}
            onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
            placeholder="Reason for leave..."
            className="w-full p-2.5 rounded-lg border border-slate-200"
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setIsLeaveOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={() => void handleApplyLeave()}>
              Submit Leave
            </Button>
          </div>
        </div>
      </Modal>

      {/* Message Admin Modal */}
      <Modal
        isOpen={isMsgOpen}
        onClose={() => setIsMsgOpen(false)}
        title="Message School Admin"
      >
        <div className="space-y-3 text-xs">
          <input
            type="text"
            value={msgSubject}
            onChange={(e) => setMsgSubject(e.target.value)}
            placeholder="Subject..."
            className="w-full p-2.5 rounded-lg border border-slate-200"
          />
          <textarea
            rows={4}
            value={msgBody}
            onChange={(e) => setMsgBody(e.target.value)}
            placeholder="Write your query regarding attendance, fees, or performance..."
            className="w-full p-2.5 rounded-lg border border-slate-200"
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setIsMsgOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={() => void handleSendDoubt()}>
              Send Message
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
