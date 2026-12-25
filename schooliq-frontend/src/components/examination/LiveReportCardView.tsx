"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronRight,
  Home,
  LockOpen,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useToast } from "@/components/ui/Toast";

interface ApprovalCardRow {
  id: string;
  studentId: string;
  termKey: string;
  percentage: string | number;
  overallGrade: string | null;
  workflowState: string;
  isLocked: boolean;
  verificationId: string | null;
  student: { firstName: string; lastName: string; admissionNo: string };
  class: { name: string };
  section?: { name: string } | null;
}

interface AuditRow {
  id: string;
  scopeType: string;
  scopeId: string;
  action: string;
  reason: string;
  actorName: string | null;
  createdAt: string;
}

interface RevaluationRow {
  id: string;
  studentName: string;
  admissionNo: string;
  subjectName: string;
  reason: string;
  status: string;
  requestedBy?: string;
}

export const LiveReportCardView: React.FC = () => {
  const { success, error } = useToast();
  const [tab, setTab] = useState<"APPROVALS" | "UNLOCK" | "REVALUATIONS" | "AUDIT">("APPROVALS");
  const [cards, setCards] = useState<ApprovalCardRow[]>([]);
  const [audits, setAudits] = useState<AuditRow[]>([]);
  const [revals, setRevals] = useState<RevaluationRow[]>([]);
  const [revStudent, setRevStudent] = useState("");
  const [revAdm, setRevAdm] = useState("");
  const [revSubject, setRevSubject] = useState("");
  const [revReason, setRevReason] = useState("");
  const [rejectReason, setRejectReason] = useState("Correction required in entered marks.");

  const [unlockScope, setUnlockScope] = useState<"STUDENT" | "TEACHER" | "CLASS" | "SECTION" | "SUBJECT" | "EXAM_CYCLE">("STUDENT");
  const [unlockScopeId, setUnlockScopeId] = useState("");
  const [unlockReason, setUnlockReason] = useState("");

  const refresh = () => {
    fetch("/api/report-card/report-cards", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => Array.isArray(d) && setCards(d))
      .catch(() => null);
    fetch("/api/report-card/audit-logs", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => Array.isArray(d) && setAudits(d))
      .catch(() => null);
    fetch("/api/report-card/revaluations", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => Array.isArray(d) && setRevals(d))
      .catch(() => null);
  };

  useEffect(() => {
    refresh();
  }, []);

  const act = async (id: string, action: "approve" | "reject" | "publish") => {
    try {
      const res = await fetch(`/api/report-card/report-cards/${id}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(action === "reject" ? { reason: rejectReason } : {}),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || `Action ${action} failed.`);
      }
      success(`Report card ${action}d successfully!`);
      refresh();
    } catch (e) {
      error(e instanceof Error ? e.message : "Action failed.");
    }
  };

  const handleUnlock = async () => {
    if (!unlockScopeId.trim() || !unlockReason.trim()) {
      error("Scope ID and mandatory reason are required.");
      return;
    }
    try {
      const res = await fetch("/api/report-card/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          scopeType: unlockScope,
          scopeId: unlockScopeId.trim(),
          reason: unlockReason.trim(),
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || "Unlock failed.");
      }
      success("Unlocked successfully and logged in audit trail.");
      setUnlockScopeId("");
      setUnlockReason("");
      refresh();
    } catch (e) {
      error(e instanceof Error ? e.message : "Unlock failed.");
    }
  };

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0B1E47] to-[#1D4ED8] text-white shadow-lg">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">
              Live Report Card Approval &amp; Lock Control
            </h1>
            <p className="text-xs font-medium text-slate-500">
              Principal Accept / Reject (stays locked), Publish, Granular Unlock &amp; Audit Trail
            </p>
          </div>
        </div>
        <nav className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          <Link href="/" className="hover:text-blue-600"><Home className="h-3.5 w-3.5" /></Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          <span>Examination</span>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          <span className="text-blue-700">Live Report Card</span>
        </nav>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
        {(["APPROVALS", "UNLOCK", "REVALUATIONS", "AUDIT"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`no-btn-anim rounded-xl px-4 py-2 text-xs font-bold transition ${tab === t ? "bg-blue-600 text-white shadow" : "text-slate-600 hover:bg-slate-100"}`}
          >
            {t === "APPROVALS"
              ? "Approval Queue"
              : t === "UNLOCK"
                ? "Granular Unlock"
                : t === "REVALUATIONS"
                  ? "Revaluations"
                  : "Audit History"}
          </button>
        ))}
      </div>

      {tab === "APPROVALS" && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs dark:border-[#243456] dark:bg-[#111B30]">
            <span className="font-bold text-slate-600">Default Rejection Reason:</span>
            <input value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs outline-none dark:border-[#2A3B5F] dark:bg-[#0D1628]" />
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0B1E47] text-[10px] font-bold uppercase text-white">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-3 py-3">Class</th>
                  <th className="px-3 py-3 text-center">Score</th>
                  <th className="px-3 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Principal Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#243456]">
                {cards.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-400">No report cards in approval queue yet.</td></tr>
                ) : (
                  cards.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-2.5 font-bold">{c.student.firstName} {c.student.lastName}</td>
                      <td className="px-3 py-2.5">{c.class.name}{c.section ? ` - ${c.section.name}` : ""}</td>
                      <td className="px-3 py-2.5 text-center font-extrabold text-blue-600">{Number(c.percentage).toFixed(1)}% ({c.overallGrade || "—"})</td>
                      <td className="px-3 py-2.5 text-center">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold">{c.workflowState}</span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex gap-1.5">
                          <button type="button" onClick={() => act(c.id, "approve")} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-emerald-700"><CheckCircle2 className="h-3 w-3" /> Accept</button>
                          <button type="button" onClick={() => act(c.id, "reject")} className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-rose-700"><XCircle className="h-3 w-3" /> Reject</button>
                          {c.workflowState === "APPROVED" && (
                            <button type="button" onClick={() => act(c.id, "publish")} className="rounded-lg bg-blue-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-blue-700">Publish</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "UNLOCK" && (
        <div className="max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold"><LockOpen className="h-4 w-4 text-amber-500" /> Admin / Principal Granular Unlock</h3>
          <div className="space-y-3 text-xs">
            <select value={unlockScope} onChange={(e) => setUnlockScope(e.target.value as typeof unlockScope)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-bold dark:border-[#2A3B5F] dark:bg-[#0D1628]">
              <option value="STUDENT">Individual Student</option>
              <option value="TEACHER">Teacher Scope</option>
              <option value="CLASS">Entire Class</option>
              <option value="SECTION">Section Scope</option>
              <option value="SUBJECT">Subject Scope</option>
              <option value="EXAM_CYCLE">Exam Cycle</option>
            </select>
            <input value={unlockScopeId} onChange={(e) => setUnlockScopeId(e.target.value)} placeholder="Paste target ID (studentId, classId, teacherUserId...)" className="w-full rounded-xl border border-slate-200 px-3 py-2 font-semibold outline-none dark:border-[#2A3B5F] dark:bg-[#0D1628]" />
            <textarea rows={3} value={unlockReason} onChange={(e) => setUnlockReason(e.target.value)} placeholder="Mandatory unlock reason (saved in immutable audit log)" className="w-full rounded-xl border border-slate-200 px-3 py-2 font-semibold outline-none dark:border-[#2A3B5F] dark:bg-[#0D1628]" />
            <button type="button" onClick={handleUnlock} className="w-full rounded-xl bg-amber-500 py-2.5 font-bold text-white shadow hover:bg-amber-600">
              Unlock &amp; Record Audit Trail
            </button>
          </div>
        </div>
      )}

      {tab === "REVALUATIONS" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-[#243456] dark:bg-[#111B30] md:grid-cols-5">
            <input value={revStudent} onChange={(e) => setRevStudent(e.target.value)} placeholder="Student Name" className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold outline-none dark:border-[#2A3B5F] dark:bg-[#0D1628]" />
            <input value={revAdm} onChange={(e) => setRevAdm(e.target.value)} placeholder="Adm No." className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold outline-none dark:border-[#2A3B5F] dark:bg-[#0D1628]" />
            <input value={revSubject} onChange={(e) => setRevSubject(e.target.value)} placeholder="Subject" className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold outline-none dark:border-[#2A3B5F] dark:bg-[#0D1628]" />
            <input value={revReason} onChange={(e) => setRevReason(e.target.value)} placeholder="Rechecking reason" className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold outline-none dark:border-[#2A3B5F] dark:bg-[#0D1628]" />
            <button
              type="button"
              onClick={async () => {
                if (!revStudent.trim() || !revSubject.trim()) {
                  error("Student Name and Subject are required.");
                  return;
                }
                const res = await fetch("/api/report-card/revaluations", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  credentials: "include",
                  body: JSON.stringify({
                    studentName: revStudent,
                    admissionNo: revAdm,
                    subjectName: revSubject,
                    reason: revReason,
                  }),
                });
                if (res.ok) {
                  success("Revaluation request added.");
                  setRevStudent("");
                  setRevAdm("");
                  setRevSubject("");
                  setRevReason("");
                  refresh();
                }
              }}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
            >
              Add Request
            </button>
          </div>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0B1E47] text-[10px] font-bold uppercase text-white">
                <tr><th className="px-4 py-3">Student</th><th className="px-3 py-3">Subject</th><th className="px-3 py-3">Reason</th><th className="px-3 py-3 text-center">Status</th><th className="px-4 py-3 text-right">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#243456]">
                {revals.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">No revaluation requests yet.</td></tr>
                ) : (
                  revals.map((rv) => (
                    <tr key={rv.id}>
                      <td className="px-4 py-2.5 font-bold">{rv.studentName} <span className="text-[10px] text-slate-400">({rv.admissionNo})</span></td>
                      <td className="px-3 py-2.5">{rv.subjectName}</td>
                      <td className="px-3 py-2.5">{rv.reason}</td>
                      <td className="px-3 py-2.5 text-center font-bold">{rv.status}</td>
                      <td className="px-4 py-2.5 text-right">
                        {rv.status === "PENDING" && (
                          <div className="inline-flex gap-1.5">
                            <button type="button" onClick={async () => { await fetch(`/api/report-card/revaluations/${rv.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ status: "APPROVED" }) }); refresh(); }} className="rounded bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white">Approve</button>
                            <button type="button" onClick={async () => { await fetch(`/api/report-card/revaluations/${rv.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ status: "REJECTED" }) }); refresh(); }} className="rounded bg-rose-600 px-2 py-1 text-[10px] font-bold text-white">Reject</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "AUDIT" && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0B1E47] text-[10px] font-bold uppercase text-white">
              <tr>
                <th className="px-4 py-3">Action</th>
                <th className="px-3 py-3">Scope</th>
                <th className="px-3 py-3">Reason</th>
                <th className="px-3 py-3">Actor</th>
                <th className="px-4 py-3 text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#243456]">
              {audits.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">No lock/unlock actions logged yet.</td></tr>
              ) : (
                audits.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-2.5 font-extrabold text-blue-700">{a.action}</td>
                    <td className="px-3 py-2.5 font-semibold">{a.scopeType}</td>
                    <td className="px-3 py-2.5">{a.reason}</td>
                    <td className="px-3 py-2.5">{a.actorName || "Admin"}</td>
                    <td className="px-4 py-2.5 text-right text-[11px] text-slate-500">{new Date(a.createdAt).toLocaleString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
