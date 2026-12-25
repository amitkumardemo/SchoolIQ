/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Cake,
  Download,
  Eye,
  Filter,
  History,
  Loader2,
  Lock,
  Palette,
  RefreshCw,
  Search,
  Send,
  X,
} from "lucide-react";
import { BirthdayNav } from "@/components/birthday/BirthdayNav";
import { BirthdayPreviewModal } from "@/components/birthday/BirthdayPreviewModal";
import {
  BIRTHDAY_STATUS_STYLES,
  type BirthdayPersonRow,
  type BirthdayTemplateDto,
} from "@/components/birthday/types";
import { Card, CardContent } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { resolveMediaSrc } from "@/lib/studentMappers";
import { getActiveAuthSession } from "@/services/masterAdminStore";

type RangeType = "TODAY" | "TOMORROW" | "WEEK" | "MONTH" | "CUSTOM" | "ALL";

export const StudentBirthdaysView: React.FC<{ initialRange?: RangeType }> = ({
  initialRange = "TODAY",
}) => {
  const toast = useToast();
  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);
  const [range, setRange] = useState<RangeType>(initialRange);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [className, setClassName] = useState("");
  const [sectionName, setSectionName] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");

  const [students, setStudents] = useState<BirthdayPersonRow[]>([]);
  const [classes, setClasses] = useState<string[]>([]);
  const [templates, setTemplates] = useState<BirthdayTemplateDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [sendingId, setSendingId] = useState<string | null>(null);

  const [previewTarget, setPreviewTarget] = useState<BirthdayPersonRow | null>(null);
  const [detailData, setDetailData] = useState<{
    student: {
      id: string;
      name: string;
      admissionNo: string;
      fatherName: string;
      motherName: string;
      className: string;
      sectionName: string;
      dateOfBirth: string;
      mobile: string;
      templateId?: string | null;
      messageText: string;
    };
    history: Array<{
      id: string;
      birthdayDateIst: string;
      channel: string;
      templateName?: string | null;
      status: string;
    }>;
  } | null>(null);
  const [overrideTplId, setOverrideTplId] = useState("");
  const [savingOverride, setSavingOverride] = useState(false);

  const fetchStudents = useCallback(async () => {
    if (getActiveAuthSession()?.userType === "MASTER_ADMIN") {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      qs.set("range", range);
      if (range === "CUSTOM" && fromDate && toDate) {
        qs.set("fromDate", fromDate);
        qs.set("toDate", toDate);
      }
      if (className) qs.set("className", className);
      if (sectionName) qs.set("sectionName", sectionName);
      if (templateId) qs.set("templateId", templateId);
      if (status) qs.set("status", status);
      if (search.trim()) qs.set("search", search.trim());

      const res = await fetch(`/api/school/birthday/students?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setStudents(json.students || []);
        setClasses(json.classes || []);
        setTemplates(json.templates || []);
      } else {
        toastRef.current.error(
          json?.message || json?.error || "Student birthdays fetch failed."
        );
      }
    } finally {
      setLoading(false);
    }
  }, [range, fromDate, toDate, className, sectionName, templateId, status, search]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void fetchStudents();
    });
    return () => cancelAnimationFrame(raf);
  }, [fetchStudents]);

  const openDetail = async (stuId: string) => {
    const res = await fetch(`/api/school/birthday/students/${stuId}`, {
      cache: "no-store",
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.success) {
      setDetailData({ student: json.student, history: json.history || [] });
      setOverrideTplId(json.student?.templateId || "");
    } else {
      toast.error("Could not load student birthday profile.");
    }
  };

  const handleSaveOverride = async () => {
    if (!detailData?.student?.id) return;
    setSavingOverride(true);
    try {
      const res = await fetch("/api/school/birthday/overrides", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientType: "STUDENT",
          recipientId: detailData.student.id,
          templateId: overrideTplId || null,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        toast.success("Student template override saved!");
        void fetchStudents();
        void openDetail(detailData.student.id);
      } else {
        toast.error(json?.message || "Failed to update template override.");
      }
    } finally {
      setSavingOverride(false);
    }
  };

  const handleSendManual = async (row: BirthdayPersonRow) => {
    setSendingId(row.id);
    try {
      const res = await fetch("/api/school/birthday/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientType: "STUDENT",
          recipientId: row.id,
          templateId: row.templateId || undefined,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        toast.success(json.message || "Wish sent!");
      } else {
        toast.error(json?.message || json?.error || "Send failed.");
      }
      void fetchStudents();
    } finally {
      setSendingId(null);
    }
  };

  return (
    <div className="space-y-4 pb-10">
      <BirthdayNav />

      <div className="rounded-2xl bg-linear-to-r from-[#071B4B] via-[#103D8C] to-[#1D4ED8] px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div>
          <h1 className="text-lg sm:text-xl font-extrabold">Student Birthdays</h1>
          <p className="text-xs text-blue-100">
            Live ERP student DOB roster, class-wise theme assignment &amp; instant wishes
          </p>
        </div>

        <button
          type="button"
          title="Refresh List"
          aria-label="Refresh List"
          onClick={() => void fetchStudents()}
          className="uiverse-pill-btn uiverse-pill-sm bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs cursor-pointer"
        >
          <span className="uiverse-pill-icon">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </span>
          <span className="uiverse-pill-label">Refresh</span>
        </button>
      </div>

      {/* Filters */}
      <Card className="border-slate-200/90 dark:border-[#243456]">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "TODAY", label: "Today" },
                { id: "TOMORROW", label: "Tomorrow" },
                { id: "WEEK", label: "This Week" },
                { id: "MONTH", label: "This Month" },
                { id: "CUSTOM", label: "Custom Range" },
                { id: "ALL", label: "All Students" },
              ] as const
            ).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRange(r.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
                  range === r.id
                    ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                    : "bg-white dark:bg-[#0B1222] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-[#253456]"
                }`}
              >
                {r.label}
              </button>
            ))}

            {range === "CUSTOM" && (
              <div className="flex items-center gap-2 ml-2">
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-[#253456] px-2.5 py-1 text-xs"
                />
                <span className="text-xs font-bold text-slate-400">to</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-[#253456] px-2.5 py-1 text-xs"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <div className="relative lg:col-span-2">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Name, Adm No, Father, Class..."
                className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] pl-8 pr-3 py-2 text-xs"
              />
            </div>

            <div className="relative">
              <Filter className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] pl-8 pr-3 py-2 text-xs font-semibold"
              >
                <option value="">All Classes</option>
                {classes.map((c) => (
                  <option key={c} value={c}>
                    Class {c}
                  </option>
                ))}
              </select>
            </div>

            <select
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2 text-xs font-semibold"
            >
              <option value="">All Templates</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>

            <div className="flex gap-2">
              <input
                type="text"
                value={sectionName}
                onChange={(e) => setSectionName(e.target.value)}
                placeholder="Section"
                className="w-1/2 rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2 text-xs"
              />
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-1/2 rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-2.5 py-2 text-xs font-semibold"
              >
                <option value="">All Status</option>
                <option value="PENDING">Pending</option>
                <option value="SENT">Sent</option>
                <option value="DELIVERED">Delivered</option>
                <option value="FAILED">Failed</option>
                <option value="SKIPPED">Skipped</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Results Table */}
      <Card className="border-slate-200/90 dark:border-[#243456] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#0B1222] text-[11px] font-bold uppercase text-slate-500 border-b border-slate-200 dark:border-[#243456]">
              <tr>
                <th className="py-2.5 px-3">Student</th>
                <th className="py-2.5 px-3">Adm. No</th>
                <th className="py-2.5 px-3">Father</th>
                <th className="py-2.5 px-3">Class - Sec</th>
                <th className="py-2.5 px-3">DOB</th>
                <th className="py-2.5 px-3">Parent Mobile</th>
                <th className="py-2.5 px-3">Template</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#243456]">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto mb-1.5 text-blue-600" />
                    Loading student birthdays...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500">
                    <Cake className="h-8 w-8 mx-auto text-blue-400 mb-2" />
                    No student birthdays matched your current filter.
                  </td>
                </tr>
              ) : (
                students.slice(0, 200).map((row) => {
                  const badge =
                    BIRTHDAY_STATUS_STYLES[row.deliveryStatus] ||
                    BIRTHDAY_STATUS_STYLES.PENDING;
                  const avatar = resolveMediaSrc(row.photoUrl);
                  return (
                    <tr
                      key={row.id}
                      className="hover:bg-blue-50/40 dark:hover:bg-[#162442]/60"
                    >
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2.5">
                          {avatar ? (
                            <img
                              src={avatar}
                              alt={row.name}
                              className="h-8 w-8 rounded-full object-cover border border-slate-200"
                            />
                          ) : (
                            <div className="h-8 w-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-extrabold text-[11px]">
                              {row.name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => void openDetail(row.id)}
                            className="font-bold text-slate-900 dark:text-white hover:text-blue-600 cursor-pointer text-left"
                          >
                            {row.name}
                          </button>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px]">{row.admissionNo}</td>
                      <td className="py-2.5 px-3">{row.fatherName}</td>
                      <td className="py-2.5 px-3 font-semibold">
                        {row.className} - {row.sectionName}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px]">{row.dob}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px]">
                        {row.mobile || "Missing"}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="inline-block rounded-full bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 px-2.5 py-0.5 text-[10px] font-bold">
                          {row.templateName}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            title="View Details & Override"
                            onClick={() => void openDetail(row.id)}
                            className="uiverse-pill-btn uiverse-pill-sm bg-slate-100 text-slate-700 hover:bg-slate-800 hover:text-white text-xs cursor-pointer"
                          >
                            <span className="uiverse-pill-icon">
                              <Palette className="h-3.5 w-3.5" />
                            </span>
                            <span className="uiverse-pill-label">Details</span>
                          </button>
                          <button
                            type="button"
                            title="Live Preview Card"
                            onClick={() => setPreviewTarget(row)}
                            className="uiverse-pill-btn uiverse-pill-sm bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white text-xs cursor-pointer"
                          >
                            <span className="uiverse-pill-icon">
                              <Eye className="h-3.5 w-3.5" />
                            </span>
                            <span className="uiverse-pill-label">Preview</span>
                          </button>
                          <button
                            type="button"
                            title="Send Birthday Wish"
                            disabled={sendingId === row.id}
                            onClick={() => void handleSendManual(row)}
                            className="uiverse-pill-btn uiverse-pill-sm bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white text-xs cursor-pointer"
                          >
                            <span className="uiverse-pill-icon">
                              {sendingId === row.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Send className="h-3.5 w-3.5" />
                              )}
                            </span>
                            <span className="uiverse-pill-label">Send Wish</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Student Detail & Template Override Drawer Modal */}
      {detailData && (
        <div
          onClick={() => setDetailData(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-[#243456] bg-white dark:bg-[#0F172A] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="flex items-center justify-between px-5 py-3.5 bg-linear-to-r from-[#071B4B] to-[#1D4ED8] text-white">
              <div>
                <h3 className="text-sm font-extrabold">{detailData.student.name}</h3>
                <p className="text-[11px] text-blue-100">
                  Adm No: {detailData.student.admissionNo} · Class {detailData.student.className} -{" "}
                  {detailData.student.sectionName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailData(null)}
                className="uiverse-pill-btn uiverse-pill-sm bg-white/15 text-white text-xs cursor-pointer"
              >
                <span className="uiverse-pill-icon">
                  <X className="h-4 w-4" />
                </span>
                <span className="uiverse-pill-label">Close</span>
              </button>
            </div>

            <div className="p-5 overflow-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 dark:border-[#243456] p-3 space-y-1">
                  <div className="text-slate-400 font-bold uppercase text-[10px]">
                    Parents &amp; Contact
                  </div>
                  <div>Father: <strong>{detailData.student.fatherName}</strong></div>
                  <div>Mother: <strong>{detailData.student.motherName}</strong></div>
                  <div>Mobile: <strong>{detailData.student.mobile || "Missing"}</strong></div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-[#243456] p-3 space-y-1">
                  <div className="flex items-center justify-between text-slate-400 font-bold uppercase text-[10px]">
                    <span>Date of Birth</span>
                    <span className="inline-flex items-center gap-1 text-amber-600">
                      <Lock className="h-3 w-3" /> Read-only
                    </span>
                  </div>
                  <div className="font-mono font-bold text-sm">
                    {detailData.student.dateOfBirth}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Original ERP DOB cannot be modified from Birthday module.
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-blue-200/80 dark:border-blue-500/30 bg-blue-50/50 dark:bg-blue-500/10 p-3.5 space-y-2">
                <div className="font-extrabold text-slate-900 dark:text-white">
                  Assigned Birthday Template Override
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={overrideTplId}
                    onChange={(e) => setOverrideTplId(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2 text-xs font-semibold"
                  >
                    <option value="">Use Class Default Template</option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.orientation})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={savingOverride}
                    onClick={() => void handleSaveOverride()}
                    className="uiverse-pill-btn uiverse-pill-sm bg-blue-600 text-white text-xs cursor-pointer"
                  >
                    <span className="uiverse-pill-icon">
                      <Download className="h-3.5 w-3.5" />
                    </span>
                    <span className="uiverse-pill-label">Save Template</span>
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-[#243456] p-3">
                <div className="font-bold text-slate-500 mb-1">Resolved Message Preview</div>
                <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 dark:text-slate-200">
                  {detailData.student.messageText}
                </pre>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-extrabold text-slate-800 dark:text-white">
                    Previous Birthday History ({detailData.history.length})
                  </span>
                  <Link
                    href={`/birthday/history?search=${encodeURIComponent(detailData.student.name)}`}
                    className="inline-flex items-center gap-1 text-blue-600 font-bold hover:underline"
                  >
                    <History className="h-3.5 w-3.5" /> Full History
                  </Link>
                </div>
                {detailData.history.length === 0 ? (
                  <p className="text-slate-400">No birthday messages recorded yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {detailData.history.map((h) => (
                      <div
                        key={h.id}
                        className="flex items-center justify-between rounded-lg border border-slate-100 dark:border-[#243456] px-3 py-2"
                      >
                        <span>
                          {h.birthdayDateIst} · {h.channel} · {h.templateName}
                        </span>
                        <span className="font-bold">{h.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {previewTarget && (
        <BirthdayPreviewModal
          isOpen={Boolean(previewTarget)}
          onClose={() => setPreviewTarget(null)}
          recipientType="STUDENT"
          recipientId={previewTarget.id}
          recipientName={previewTarget.name}
          templateId={previewTarget.templateId}
          customMessage={previewTarget.messageText}
          onWishSent={() => void fetchStudents()}
        />
      )}
    </div>
  );
};
