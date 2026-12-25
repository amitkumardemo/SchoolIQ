/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Briefcase,
  Calendar,
  Eye,
  Loader2,
  Pencil,
  RefreshCw,
  Save,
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

export const StaffBirthdaysView: React.FC<{ initialRange?: string }> = ({
  initialRange = "ALL",
}) => {
  const toast = useToast();
  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);
  const [range, setRange] = useState(initialRange);
  const [category, setCategory] = useState("ALL");
  const [templateId, setTemplateId] = useState("");
  const [search, setSearch] = useState("");

  const [staff, setStaff] = useState<BirthdayPersonRow[]>([]);
  const [templates, setTemplates] = useState<BirthdayTemplateDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [previewTarget, setPreviewTarget] = useState<BirthdayPersonRow | null>(null);

  const [editingStaff, setEditingStaff] = useState<BirthdayPersonRow | null>(null);
  const [editDob, setEditDob] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editCategory, setEditCategory] = useState("TEACHER");
  const [editOverrideTplId, setEditOverrideTplId] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchStaff = useCallback(async () => {
    if (getActiveAuthSession()?.userType === "MASTER_ADMIN") {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const qs = new URLSearchParams({ range, category });
      if (templateId) qs.set("templateId", templateId);
      if (search.trim()) qs.set("search", search.trim());

      const res = await fetch(`/api/school/birthday/staff?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setStaff(json.staff || []);
        setTemplates(json.templates || []);
      } else {
        toastRef.current.error(
          json?.message || json?.error || "Staff birthdays load nahi ho paye."
        );
      }
    } finally {
      setLoading(false);
    }
  }, [range, category, templateId, search]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void fetchStaff();
    });
    return () => cancelAnimationFrame(raf);
  }, [fetchStaff]);

  const openEditModal = (row: BirthdayPersonRow) => {
    setEditingStaff(row);
    setEditDob(row.dateOfBirthRaw || "");
    setEditPhone(row.mobile || "");
    setEditCategory(row.staffCategory || "TEACHER");
    setEditOverrideTplId(row.templateId || "");
  };

  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff) return;
    setSaving(true);
    try {
      await fetch(`/api/school/birthday/staff/${editingStaff.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dateOfBirth: editDob,
          phone: editPhone,
          staffCategory: editCategory,
        }),
      });
      if (editOverrideTplId !== (editingStaff.templateId || "")) {
        await fetch("/api/school/birthday/overrides", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            recipientType: "STAFF",
            recipientId: editingStaff.id,
            templateId: editOverrideTplId || null,
          }),
        });
      }
      toast.success("Staff birthday details updated!");
      setEditingStaff(null);
      void fetchStaff();
    } finally {
      setSaving(false);
    }
  };

  const handleSendManual = async (row: BirthdayPersonRow) => {
    setSendingId(row.id);
    try {
      const res = await fetch("/api/school/birthday/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientType: "STAFF",
          recipientId: row.id,
          templateId: row.templateId || undefined,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        toast.success(json.message || "Staff birthday wish sent!");
      } else {
        toast.error(json?.message || json?.error || "Send failed.");
      }
      void fetchStaff();
    } finally {
      setSendingId(null);
    }
  };

  return (
    <div className="space-y-4 pb-10">
      <BirthdayNav />

      <div className="rounded-2xl bg-linear-to-r from-[#071B4B] via-[#103D8C] to-[#1D4ED8] px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div>
          <h1 className="text-lg sm:text-xl font-extrabold">
            Staff &amp; Faculty Birthdays
          </h1>
          <p className="text-xs text-blue-100">
            Dedicated staff templates separate from student themes · Teachers, Principal &amp; Admin
          </p>
        </div>

        <button
          type="button"
          title="Refresh Staff"
          aria-label="Refresh Staff"
          onClick={() => void fetchStaff()}
          className="uiverse-pill-btn uiverse-pill-sm bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs cursor-pointer"
        >
          <span className="uiverse-pill-icon">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </span>
          <span className="uiverse-pill-label">Refresh</span>
        </button>
      </div>

      <Card className="border-slate-200/90 dark:border-[#243456]">
        <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(["ALL", "TODAY", "TOMORROW", "WEEK", "MONTH"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold border cursor-pointer ${
                  range === r
                    ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                    : "bg-white dark:bg-[#0B1222] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-[#253456]"
                }`}
              >
                {r === "ALL" ? "All Staff" : r}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Name, Emp ID, Dept..."
                className="rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-1.5 text-xs font-semibold"
            >
              <option value="ALL">All Categories</option>
              <option value="PRINCIPAL">Principal / Admin Head</option>
              <option value="TEACHER">Teachers</option>
              <option value="OFFICE_STAFF">Office Staff</option>
              <option value="SUPPORT_STAFF">Non-Teaching / Support</option>
            </select>
            <select
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-1.5 text-xs font-semibold"
            >
              <option value="">All Staff Templates</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      <Card className="border-slate-200/90 dark:border-[#243456] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#0B1222] text-[11px] font-bold uppercase text-slate-500 border-b border-slate-200 dark:border-[#243456]">
              <tr>
                <th className="py-2.5 px-3">Staff</th>
                <th className="py-2.5 px-3">Emp ID</th>
                <th className="py-2.5 px-3">Designation</th>
                <th className="py-2.5 px-3">Department</th>
                <th className="py-2.5 px-3">DOB</th>
                <th className="py-2.5 px-3">Mobile</th>
                <th className="py-2.5 px-3">Assigned Template</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#243456]">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto mb-1.5 text-blue-600" />
                    Loading staff directory...
                  </td>
                </tr>
              ) : staff.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500">
                    <Briefcase className="h-8 w-8 mx-auto text-blue-400 mb-2" />
                    No staff members found for this filter.
                  </td>
                </tr>
              ) : (
                staff.map((row) => {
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
                            <div className="h-8 w-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-extrabold text-[11px]">
                              {row.name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <span className="font-bold text-slate-900 dark:text-white">
                            {row.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px]">{row.employeeId}</td>
                      <td className="py-2.5 px-3">{row.designation}</td>
                      <td className="py-2.5 px-3">{row.department}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px]">
                        {row.dob === "Not Set" ? (
                          <button
                            type="button"
                            onClick={() => openEditModal(row)}
                            className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-700 cursor-pointer"
                          >
                            <Calendar className="h-3 w-3" /> Set DOB
                          </button>
                        ) : (
                          row.dob
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px]">
                        {row.mobile || "Missing"}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="inline-block rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 px-2.5 py-0.5 text-[10px] font-bold">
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
                            title="Edit DOB / Phone / Template"
                            onClick={() => openEditModal(row)}
                            className="uiverse-pill-btn uiverse-pill-sm bg-slate-100 text-slate-700 hover:bg-slate-800 hover:text-white text-xs cursor-pointer"
                          >
                            <span className="uiverse-pill-icon">
                              <Pencil className="h-3.5 w-3.5" />
                            </span>
                            <span className="uiverse-pill-label">Edit</span>
                          </button>
                          <button
                            type="button"
                            title="Preview Staff Card"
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

      {/* Edit Staff DOB / Mobile / Staff Template Override Modal */}
      {editingStaff && (
        <div
          onClick={() => setEditingStaff(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <form
            onSubmit={handleSaveStaff}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-[#243456] bg-white dark:bg-[#0F172A] p-5 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Staff Birthday Profile — {editingStaff.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="uiverse-pill-btn uiverse-pill-sm bg-slate-100 text-slate-700 text-xs cursor-pointer"
              >
                <span className="uiverse-pill-icon">
                  <X className="h-3.5 w-3.5" />
                </span>
                <span className="uiverse-pill-label">Close</span>
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-bold mb-1">Date of Birth</label>
                <input
                  type="date"
                  value={editDob}
                  onChange={(e) => setEditDob(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Mobile Number</label>
                <input
                  type="text"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="9876543210"
                  className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Staff Category</label>
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2 text-xs"
                >
                  <option value="TEACHER">Teacher</option>
                  <option value="PRINCIPAL">Principal</option>
                  <option value="OFFICE_STAFF">Administrative / Office Staff</option>
                  <option value="SUPPORT_STAFF">Non-Teaching / Support Staff</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Staff Birthday Template</label>
                <select
                  value={editOverrideTplId}
                  onChange={(e) => setEditOverrideTplId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2 text-xs"
                >
                  <option value="">Use Staff Category Default</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="uiverse-pill-btn uiverse-pill-sm bg-blue-600 text-white text-xs cursor-pointer"
              >
                <span className="uiverse-pill-icon">
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                </span>
                <span className="uiverse-pill-label">Save Details</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {previewTarget && (
        <BirthdayPreviewModal
          isOpen={Boolean(previewTarget)}
          onClose={() => setPreviewTarget(null)}
          recipientType="STAFF"
          recipientId={previewTarget.id}
          recipientName={previewTarget.name}
          templateId={previewTarget.templateId}
          customMessage={previewTarget.messageText}
          onWishSent={() => void fetchStaff()}
        />
      )}
    </div>
  );
};
