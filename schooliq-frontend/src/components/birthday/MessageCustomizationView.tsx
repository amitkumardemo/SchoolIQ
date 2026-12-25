"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Copy,
  Loader2,
  MessageSquare,
  Pencil,
  Plus,
  Save,
  Star,
  Trash2,
} from "lucide-react";
import { BirthdayNav } from "@/components/birthday/BirthdayNav";
import type { BirthdayTemplateDto } from "@/components/birthday/types";
import { Card, CardContent } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";

interface MessageDto {
  id: string;
  title: string;
  recipientScope: "STUDENT" | "STAFF";
  themeKey?: string | null;
  templateId?: string | null;
  className?: string | null;
  staffCategory?: string | null;
  language: "EN" | "HI";
  body: string;
  isDefault: boolean;
  isActive: boolean;
}

const VARIABLES = [
  "{student_name}",
  "{staff_name}",
  "{class}",
  "{section}",
  "{school_name}",
  "{designation}",
  "{birthday_date}",
  "{academic_year}",
];

const KNOWN_KEYS = new Set(VARIABLES.map((v) => v.slice(1, -1)));

export const MessageCustomizationView: React.FC = () => {
  const toast = useToast();
  const [messages, setMessages] = useState<MessageDto[]>([]);
  const [templates, setTemplates] = useState<BirthdayTemplateDto[]>([]);
  const [schoolName, setSchoolName] = useState("Shree Ram Public School");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [recipientScope, setRecipientScope] = useState<"STUDENT" | "STAFF">("STUDENT");
  const [templateId, setTemplateId] = useState("");
  const [className, setClassName] = useState("");
  const [staffCategory, setStaffCategory] = useState("ALL");
  const [language, setLanguage] = useState<"EN" | "HI">("EN");
  const [body, setBody] = useState(
    "Happy Birthday, {student_name}!\nMay your day be filled with joy and success.\nWith Best Wishes,\n{school_name}."
  );
  const [isDefault, setIsDefault] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [mRes, tRes, sRes] = await Promise.all([
        fetch("/api/school/birthday/messages", { cache: "no-store" }),
        fetch("/api/school/birthday/templates", { cache: "no-store" }),
        fetch("/api/school/birthday/settings", { cache: "no-store" }),
      ]);
      const [mJson, tJson, sJson] = await Promise.all([
        mRes.json().catch(() => null),
        tRes.json().catch(() => null),
        sRes.json().catch(() => null),
      ]);
      if (mJson?.success) setMessages(mJson.messages || []);
      if (tJson?.success) setTemplates(tJson.templates || []);
      if (sJson?.school?.name) setSchoolName(sJson.school.name);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void loadAll();
    });
    return () => cancelAnimationFrame(raf);
  }, [loadAll]);

  const startNew = () => {
    setEditingId(null);
    setTitle("");
    setRecipientScope("STUDENT");
    setTemplateId("");
    setClassName("");
    setStaffCategory("ALL");
    setLanguage("EN");
    setBody(
      "Happy Birthday, {student_name}!\nMay this special day bring you good health, happiness and continued success.\nBest Wishes,\n{school_name}."
    );
    setIsDefault(false);
  };

  const selectForEdit = (m: MessageDto) => {
    setEditingId(m.id);
    setTitle(m.title);
    setRecipientScope(m.recipientScope);
    setTemplateId(m.templateId || "");
    setClassName(m.className || "");
    setStaffCategory(m.staffCategory || "ALL");
    setLanguage(m.language || "EN");
    setBody(m.body);
    setIsDefault(m.isDefault);
  };

  const duplicateMessage = (m: MessageDto) => {
    setEditingId(null);
    setTitle(`${m.title} (Copy)`);
    setRecipientScope(m.recipientScope);
    setTemplateId(m.templateId || "");
    setClassName(m.className || "");
    setStaffCategory(m.staffCategory || "ALL");
    setLanguage(m.language || "EN");
    setBody(m.body);
    setIsDefault(false);
  };

  const variableValidation = useMemo(() => {
    const unknown: string[] = [];
    const preview = body.replace(/\{([a-zA-Z0-9_]+)\}/g, (full, key: string) => {
      const lower = key.toLowerCase();
      if (!KNOWN_KEYS.has(lower)) {
        unknown.push(full);
        return full;
      }
      const samples: Record<string, string> = {
        student_name: "Aarav Mehta",
        staff_name: "Prof. Rakesh Sharma",
        class: "5th",
        section: "MARS",
        school_name: schoolName,
        designation: "Senior Mathematics Teacher",
        birthday_date: "25 Dec 2026",
        academic_year: "2026-2027",
      };
      return samples[lower] || full;
    });
    return { unknown, preview };
  }, [body, schoolName]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (variableValidation.unknown.length > 0) {
      toast.warning(
        `Unknown variables found: ${variableValidation.unknown.join(", ")}. Please fix before saving.`
      );
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/school/birthday/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingId || undefined,
          title,
          recipientScope,
          templateId: templateId || null,
          className: recipientScope === "STUDENT" ? className || null : null,
          staffCategory: recipientScope === "STAFF" ? staffCategory || null : null,
          language,
          body,
          isDefault,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        toast.success("Custom birthday message saved!");
        startNew();
        void loadAll();
      } else {
        toast.error(json?.message || "Save failed.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/school/birthday/messages/${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      toast.success("Message deleted.");
      if (editingId === id) startNew();
      void loadAll();
    }
  };

  return (
    <div className="space-y-4 pb-10">
      <BirthdayNav />

      <div className="rounded-2xl bg-linear-to-r from-[#071B4B] via-[#103D8C] to-[#1D4ED8] px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 border border-white/25">
            <MessageSquare className="h-5 w-5 text-amber-300" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold">
              Message Customization Studio
            </h1>
            <p className="text-xs text-blue-100">
              Create Junior, Senior &amp; Staff wishes in English or Hindi with dynamic variable validation
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={startNew}
          className="uiverse-pill-btn uiverse-pill-sm bg-white text-[#103D8C] text-xs cursor-pointer"
        >
          <span className="uiverse-pill-icon">
            <Plus className="h-4 w-4" />
          </span>
          <span className="uiverse-pill-label">New Message</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Saved Messages List */}
        <div className="lg:col-span-5 space-y-3">
          {loading ? (
            <div className="py-10 text-center text-xs text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin mx-auto mb-1" /> Loading messages...
            </div>
          ) : (
            messages.map((m) => (
              <Card
                key={m.id}
                className={`border transition-all ${
                  editingId === m.id
                    ? "border-blue-500 ring-2 ring-blue-500/20"
                    : "border-slate-200 dark:border-[#243456]"
                }`}
              >
                <CardContent className="p-4 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-extrabold text-slate-900 dark:text-white">
                          {m.title}
                        </span>
                        {m.isDefault && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-bold">
                            <Star className="h-2.5 w-2.5" /> Default
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 mt-1 text-[10px] font-bold">
                        <span className="rounded-full bg-blue-50 text-blue-700 px-2 py-0.5">
                          {m.recipientScope}
                        </span>
                        <span className="rounded-full bg-slate-100 text-slate-700 px-2 py-0.5">
                          {m.language}
                        </span>
                        {m.className && (
                          <span className="rounded-full bg-emerald-50 text-emerald-700 px-2 py-0.5">
                            {m.className}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => duplicateMessage(m)}
                        title="Duplicate Message"
                        className="uiverse-pill-btn uiverse-pill-sm bg-slate-100 text-slate-700 hover:bg-blue-600 hover:text-white text-[11px] cursor-pointer"
                      >
                        <span className="uiverse-pill-icon">
                          <Copy className="h-3 w-3" />
                        </span>
                        <span className="uiverse-pill-label">Duplicate</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(m.id)}
                        title="Delete Message"
                        className="uiverse-pill-btn uiverse-pill-sm bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white text-[11px] cursor-pointer"
                      >
                        <span className="uiverse-pill-icon">
                          <Trash2 className="h-3 w-3" />
                        </span>
                        <span className="uiverse-pill-label">Delete</span>
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-3 whitespace-pre-wrap">
                    {m.body}
                  </p>
                  <button
                    type="button"
                    title="Edit Message"
                    onClick={() => selectForEdit(m)}
                    className="uiverse-pill-btn uiverse-pill-sm bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white text-[11px] cursor-pointer"
                  >
                    <span className="uiverse-pill-icon">
                      <Pencil className="h-3 w-3" />
                    </span>
                    <span className="uiverse-pill-label">Edit Message</span>
                  </button>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* Editor + Live Preview */}
        <form onSubmit={handleSave} className="lg:col-span-7">
          <Card className="border-slate-200 dark:border-[#243456]">
            <CardContent className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold mb-1">Message Title *</label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Junior Classes Wish (Hindi)"
                    className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Recipient Type</label>
                  <select
                    value={recipientScope}
                    onChange={(e) =>
                      setRecipientScope(e.target.value as "STUDENT" | "STAFF")
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2"
                  >
                    <option value="STUDENT">Student</option>
                    <option value="STAFF">Staff</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Language</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as "EN" | "HI")}
                    className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2"
                  >
                    <option value="EN">English</option>
                    <option value="HI">Hindi (हिंदी)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Link to Card Template</label>
                  <select
                    value={templateId}
                    onChange={(e) => setTemplateId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2"
                  >
                    <option value="">All {recipientScope} Templates</option>
                    {templates
                      .filter((t) => t.recipientScope === recipientScope)
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">
                    {recipientScope === "STUDENT" ? "Class Scope (Optional)" : "Staff Category"}
                  </label>
                  {recipientScope === "STUDENT" ? (
                    <input
                      value={className}
                      onChange={(e) => setClassName(e.target.value)}
                      placeholder="e.g. 5th or leave blank for all"
                      className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2"
                    />
                  ) : (
                    <select
                      value={staffCategory}
                      onChange={(e) => setStaffCategory(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2"
                    >
                      <option value="ALL">All Staff</option>
                      <option value="TEACHER">Teacher</option>
                      <option value="PRINCIPAL">Principal</option>
                      <option value="OFFICE_STAFF">Office Staff</option>
                      <option value="SUPPORT_STAFF">Support Staff</option>
                    </select>
                  )}
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="font-bold">Dynamic Variable Chips</label>
                  <span className="text-[10px] text-slate-400">Click to append</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {VARIABLES.map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setBody((prev) => `${prev}${prev.endsWith(" ") ? "" : " "}${v}`)}
                      className="rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 px-2.5 py-0.5 text-[11px] font-mono font-bold cursor-pointer"
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">Message Body *</label>
                <textarea
                  required
                  rows={5}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] p-3 text-xs leading-relaxed"
                />
              </div>

              {variableValidation.unknown.length > 0 && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-amber-800 flex items-center gap-2 font-semibold">
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                  Unrecognized variable(s): {variableValidation.unknown.join(", ")}
                </div>
              )}

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 dark:bg-emerald-950/20 p-3.5">
                <div className="text-[10px] uppercase font-extrabold text-emerald-700 mb-1">
                  Live Variable Preview
                </div>
                <pre className="whitespace-pre-wrap font-sans text-xs text-slate-800 dark:text-slate-100">
                  {variableValidation.preview}
                </pre>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isDefault}
                    onChange={(e) => setIsDefault(e.target.checked)}
                    className="h-4 w-4 rounded text-blue-600"
                  />
                  Set as Default {recipientScope} Message
                </label>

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
                  <span className="uiverse-pill-label">Save Message</span>
                </button>
              </div>
            </CardContent>
          </Card>
        </form>
      </div>
    </div>
  );
};
