"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileWarning,
  IdCard,
  IndianRupee,
  MessageCircle,
  RotateCcw,
  Search,
  Send,
  Users,
  Wallet,
} from "lucide-react";
import { useToast } from "@/components/ui/Toast";

interface FeeStudentRow {
  studentId: string;
  studentName: string;
  admissionNo: string;
  rollNumber: string;
  className: string;
  sectionName: string;
  parentPhone: string;
  parentName: string;
  paidAmount: number;
  dueAmount: number;
  feeStatus: "CLEARED" | "PARTIAL" | "DUE";
  admitEligible: boolean;
}

interface FeeClearanceResponse {
  summary: {
    totalStudents: number;
    feeCleared: number;
    dueFeeStudents: number;
    eligibleForAdmitCard: number;
    clearedPercent: number;
  };
  students: FeeStudentRow[];
}

export const FeeClearanceView: React.FC = () => {
  const { success, warning } = useToast();
  const [data, setData] = useState<FeeClearanceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  const load = async (st = statusFilter, q = search) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (st !== "ALL") qs.set("status", st);
      if (q.trim()) qs.set("search", q.trim());
      const res = await fetch(`/api/report-card/fee-clearance?${qs.toString()}`, {
        credentials: "include",
      });
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/report-card/fee-clearance", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json) setData(json);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const summary = data?.summary || {
    totalStudents: 0,
    feeCleared: 0,
    dueFeeStudents: 0,
    eligibleForAdmitCard: 0,
    clearedPercent: 0,
  };

  const handleWhatsAppAdmit = (s: FeeStudentRow) => {
    if (s.feeStatus !== "CLEARED") {
      warning(
        `Fee Pending (₹${s.dueAmount.toLocaleString("en-IN")}) for ${s.studentName}. Send Demand Letter first or use Principal Override.`
      );
      return;
    }
    const phone = s.parentPhone.replace(/\D/g, "");
    const msg = encodeURIComponent(
      `Dear Parent, ${s.studentName} (${s.admissionNo}) fee is cleared. Your exam Admit Card is ready!`
    );
    if (phone.length >= 10) {
      window.open(`https://wa.me/${phone.length === 10 ? `91${phone}` : phone}?text=${msg}`, "_blank");
    }
    success(`Admit Card WhatsApp action initiated for ${s.studentName}.`);
  };

  const handleDemandLetter = async (s: FeeStudentRow) => {
    let paymentLinkText = "";
    try {
      const res = await fetch("/api/report-card/razorpay/payment-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          studentId: s.studentId,
          studentName: s.studentName,
          admissionNo: s.admissionNo,
          amountInr: s.dueAmount,
          parentPhone: s.parentPhone,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.shortUrl) {
          paymentLinkText = ` Pay securely via UPI/Card: ${data.shortUrl}`;
        }
      }
    } catch {
      // Fallback to standard reminder if school hasn't entered Razorpay keys yet
    }

    const phone = s.parentPhone.replace(/\D/g, "");
    const msg = encodeURIComponent(
      `Fee Reminder: Dear Parent, ₹${s.dueAmount.toLocaleString("en-IN")} is pending for ${s.studentName} (${s.className}-${s.sectionName}). Please clear dues to receive the exam Admit Card.${paymentLinkText}`
    );
    if (phone.length >= 10) {
      window.open(`https://wa.me/${phone.length === 10 ? `91${phone}` : phone}?text=${msg}`, "_blank");
    }
    success(
      paymentLinkText
        ? `Demand Letter with Razorpay UPI Link ready for ${s.studentName}!`
        : `Demand Letter queued for ${s.studentName} (add Razorpay keys in Exam Settings to attach UPI link).`
    );
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Hero Banner */}
      <div className="flex flex-col gap-3 rounded-2xl bg-gradient-to-r from-[#0B5ED7] via-[#1D4ED8] to-[#0B1E47] p-5 text-white shadow-lg sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
            <Wallet className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold sm:text-2xl">
              Fee Clearance &amp; Due Fee Management
            </h1>
            <p className="text-xs font-medium text-sky-100">
              Admit Card Eligibility Control &bull; Green WhatsApp = Paid &bull; Red WhatsApp = Fee Pending
            </p>
          </div>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-blue-100 bg-white p-4 shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600"><Users className="h-4 w-4" /> Total Students</div>
          <div className="mt-2 text-2xl font-black">{loading ? "—" : summary.totalStudents}</div>
        </div>
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4 shadow-sm dark:border-emerald-500/20 dark:bg-emerald-500/10">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-700"><IndianRupee className="h-4 w-4" /> Fee Cleared</div>
          <div className="mt-2 text-2xl font-black text-emerald-800 dark:text-emerald-200">{loading ? "—" : summary.feeCleared}</div>
          <p className="text-[10px] font-bold text-emerald-600">{summary.clearedPercent}% cleared</p>
        </div>
        <div className="rounded-2xl border border-rose-100 bg-rose-50/60 p-4 shadow-sm dark:border-rose-500/20 dark:bg-rose-500/10">
          <div className="flex items-center gap-2 text-xs font-bold text-rose-700"><AlertTriangle className="h-4 w-4" /> Due Fee Students</div>
          <div className="mt-2 text-2xl font-black text-rose-800 dark:text-rose-200">{loading ? "—" : summary.dueFeeStudents}</div>
        </div>
        <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 shadow-sm dark:border-indigo-500/20 dark:bg-indigo-500/10">
          <div className="flex items-center gap-2 text-xs font-bold text-indigo-700"><IdCard className="h-4 w-4" /> Eligible for Admit Card</div>
          <div className="mt-2 text-2xl font-black text-indigo-800 dark:text-indigo-200">{loading ? "—" : summary.eligibleForAdmitCard}</div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-[#2A3B5F] dark:bg-[#0D1628]"
        >
          <option value="ALL">All Status</option>
          <option value="CLEARED">Cleared (Paid)</option>
          <option value="PARTIAL">Partial Pay</option>
          <option value="DUE">Due Fee (Pending)</option>
        </select>
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student name or admission number..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs font-semibold outline-none focus:border-blue-500 dark:border-[#2A3B5F] dark:bg-[#0D1628]"
          />
        </div>
        <button type="button" onClick={() => load(statusFilter, search)} className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700">
          Search
        </button>
        <button type="button" onClick={() => { setStatusFilter("ALL"); setSearch(""); load("ALL", ""); }} className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50">
          <RotateCcw className="h-3.5 w-3.5" /> Reset
        </button>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243456] dark:bg-[#111B30] xl:col-span-9">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0B1E47] text-[10px] font-bold uppercase text-white">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-3 py-3">Student</th>
                  <th className="px-3 py-3">Class</th>
                  <th className="px-3 py-3 text-center">Fee Status</th>
                  <th className="px-3 py-3 text-right">Due Amount</th>
                  <th className="px-3 py-3 text-center">Eligibility</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#243456]">
                {loading ? (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">Loading students...</td></tr>
                ) : (!data?.students || data.students.length === 0) ? (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">No students match the current filter.</td></tr>
                ) : (
                  data.students.slice(0, 40).map((s, idx) => (
                    <tr key={s.studentId} className="hover:bg-slate-50/70 dark:hover:bg-white/5">
                      <td className="px-4 py-2.5 font-bold text-slate-400">{idx + 1}</td>
                      <td className="px-3 py-2.5">
                        <div className="font-bold text-slate-800 dark:text-slate-100">{s.studentName}</div>
                        <div className="text-[10px] font-semibold text-slate-400">Adm: {s.admissionNo} &bull; Roll: {s.rollNumber}</div>
                      </td>
                      <td className="px-3 py-2.5 font-semibold">{s.className} - {s.sectionName}</td>
                      <td className="px-3 py-2.5 text-center">
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          s.feeStatus === "CLEARED"
                            ? "bg-emerald-100 text-emerald-700"
                            : s.feeStatus === "PARTIAL"
                              ? "bg-amber-100 text-amber-700"
                              : "bg-rose-100 text-rose-700"
                        }`}>
                          {s.feeStatus === "CLEARED" ? "Cleared" : s.feeStatus === "PARTIAL" ? "Partial Pay" : "Due Fee"}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-extrabold">₹{s.dueAmount.toLocaleString("en-IN")}</td>
                      <td className="px-3 py-2.5 text-center">
                        {s.admitEligible ? (
                          <span className="text-[11px] font-bold text-emerald-600">Eligible</span>
                        ) : (
                          <span className="text-[11px] font-bold text-rose-500">Blocked</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleWhatsAppAdmit(s)}
                            title={s.feeStatus === "CLEARED" ? "Send Admit Card on WhatsApp (Paid)" : "Fee Pending — WhatsApp Admit Card Blocked"}
                            className={`no-btn-anim rounded-full p-1.5 text-white shadow-sm ${
                              s.feeStatus === "CLEARED"
                                ? "bg-emerald-600 hover:bg-emerald-700"
                                : "bg-rose-600 hover:bg-rose-700"
                            }`}
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                          </button>
                          {s.feeStatus !== "CLEARED" && (
                            <button
                              type="button"
                              onClick={() => handleDemandLetter(s)}
                              title="Send Demand Letter & Fee Reminder"
                              className="no-btn-anim rounded-full bg-amber-500 p-1.5 text-white shadow-sm hover:bg-amber-600"
                            >
                              <FileWarning className="h-3.5 w-3.5" />
                            </button>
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

        {/* Right Control Column */}
        <div className="space-y-4 xl:col-span-3">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-center dark:border-emerald-500/30 dark:bg-emerald-500/10">
            <CheckCircle2 className="mx-auto mb-2 h-10 w-10 text-emerald-600" />
            <h3 className="text-sm font-extrabold text-emerald-900 dark:text-emerald-200">Admit Card Control</h3>
            <p className="mt-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              {summary.eligibleForAdmitCard} students cleared for instant Admit Card generation.
            </p>
            <Link href="/examination/admit-cards" className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-700">
              <Send className="h-3.5 w-3.5" /> Generate Admit Cards
            </Link>
          </div>

          {summary.dueFeeStudents > 0 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
              <h4 className="flex items-center gap-1.5 text-xs font-extrabold text-amber-800 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4" /> Pending Fee Alert
              </h4>
              <p className="mt-1 text-[11px] font-semibold text-amber-700">
                {summary.dueFeeStudents} students have pending fee dues. Use Demand Letter reminders to notify parents.
              </p>
              <button
                type="button"
                onClick={() => { setStatusFilter("DUE"); load("DUE", search); }}
                className="mt-3 w-full rounded-xl bg-amber-500 py-2 text-xs font-bold text-white hover:bg-amber-600"
              >
                View Due Fee List &rarr;
              </button>
            </div>
          )}

          <button type="button" onClick={() => window.print()} className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50 dark:border-[#2A3B5F] dark:bg-[#111B30] dark:text-slate-200">
            <Download className="h-3.5 w-3.5" /> Export Due Report
          </button>
        </div>
      </div>
    </div>
  );
};
