"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Briefcase,
  Check,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { BirthdayNav } from "@/components/birthday/BirthdayNav";
import type { BirthdayTemplateDto } from "@/components/birthday/types";
import { Card, CardContent } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";

interface ClassOption {
  id: string;
  name: string;
  numericGrade: number;
}

interface AssignmentRow {
  id: string;
  templateId: string;
  recipientScope: "STUDENT" | "STAFF";
  className?: string | null;
  staffCategory?: string | null;
}

const STAFF_CATEGORIES = [
  { id: "ALL", label: "All Staff (Fallback)" },
  { id: "TEACHER", label: "Teachers" },
  { id: "PRINCIPAL", label: "Principal & Admin Head" },
  { id: "OFFICE_STAFF", label: "Office Staff" },
  { id: "SUPPORT_STAFF", label: "Support / Non-Teaching Staff" },
];

export const TemplateAssignmentView: React.FC = () => {
  const toast = useToast();
  const [templates, setTemplates] = useState<BirthdayTemplateDto[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [draftStudentClasses, setDraftStudentClasses] = useState<Record<string, string[]>>({});
  const [draftStaffCats, setDraftStaffCats] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [savingTplId, setSavingTplId] = useState<string | null>(null);
  const [conflictPrompt, setConflictPrompt] = useState<{
    templateId: string;
    scope: "STUDENT" | "STAFF";
    targets: string[];
    message: string;
  } | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/school/birthday/assignments", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        const tpls = (json.templates || []) as BirthdayTemplateDto[];
        const assigns = (json.assignments || []) as AssignmentRow[];
        setTemplates(tpls);
        setClasses(json.classes || []);

        const stuMap: Record<string, string[]> = {};
        const staffMap: Record<string, string[]> = {};
        for (const t of tpls) {
          stuMap[t.id] = [];
          staffMap[t.id] = [];
        }
        for (const a of assigns) {
          if (a.recipientScope === "STUDENT" && a.className) {
            stuMap[a.templateId] = [...(stuMap[a.templateId] || []), a.className];
          }
          if (a.recipientScope === "STAFF" && a.staffCategory) {
            staffMap[a.templateId] = [...(staffMap[a.templateId] || []), a.staffCategory];
          }
        }
        setDraftStudentClasses(stuMap);
        setDraftStaffCats(staffMap);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void loadOverview();
    });
    return () => cancelAnimationFrame(raf);
  }, [loadOverview]);

  const addRangeToTemplate = (tplId: string, matcher: (c: ClassOption) => boolean) => {
    const matchedNames = classes.filter(matcher).map((c) => c.name);
    if (matchedNames.length === 0) {
      toast.warning("No matching classes found in ERP database.");
      return;
    }
    setDraftStudentClasses((prev) => ({
      ...prev,
      [tplId]: Array.from(new Set([...(prev[tplId] || []), ...matchedNames])),
    }));
  };

  const addSingleClass = (tplId: string, className: string) => {
    if (!className) return;
    setDraftStudentClasses((prev) => ({
      ...prev,
      [tplId]: Array.from(new Set([...(prev[tplId] || []), className])),
    }));
  };

  const removeClassChip = (tplId: string, className: string) => {
    setDraftStudentClasses((prev) => ({
      ...prev,
      [tplId]: (prev[tplId] || []).filter((c) => c !== className),
    }));
  };

  const toggleStaffCat = (tplId: string, catId: string) => {
    setDraftStaffCats((prev) => {
      const cur = prev[tplId] || [];
      return {
        ...prev,
        [tplId]: cur.includes(catId) ? cur.filter((x) => x !== catId) : [...cur, catId],
      };
    });
  };

  const handleSave = async (
    tplId: string,
    scope: "STUDENT" | "STAFF",
    forceReplace = false,
    explicitTargets?: string[]
  ) => {
    setSavingTplId(tplId);
    const targets =
      explicitTargets ??
      (scope === "STUDENT" ? draftStudentClasses[tplId] || [] : draftStaffCats[tplId] || []);

    try {
      const res = await fetch("/api/school/birthday/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateId: tplId,
          recipientScope: scope,
          ...(scope === "STUDENT" ? { classNames: targets } : { staffCategories: targets }),
          forceReplace,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.status === 409) {
        setConflictPrompt({
          templateId: tplId,
          scope,
          targets,
          message: json?.message || "Duplicate class assignment detected.",
        });
        return;
      }
      if (res.ok && json?.success) {
        toast.success("Template assignment saved!");
        setConflictPrompt(null);
        void loadOverview();
      } else {
        toast.error(json?.message || "Assignment save failed.");
      }
    } finally {
      setSavingTplId(null);
    }
  };

  const studentTemplates = templates.filter((t) => t.recipientScope === "STUDENT");
  const staffTemplates = templates.filter((t) => t.recipientScope === "STAFF");

  return (
    <div className="space-y-4 pb-10">
      <BirthdayNav />

      <div className="rounded-2xl bg-linear-to-r from-[#071B4B] via-[#103D8C] to-[#1D4ED8] px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 border border-white/25">
            <Layers className="h-5 w-5 text-amber-300" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold">Template Assignment</h1>
            <p className="text-xs text-blue-100">
              Assign Student birthday themes class-wise and keep Staff categories cleanly separated
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadOverview()}
          className="uiverse-pill-btn uiverse-pill-sm bg-white/15 border border-white/25 text-white text-xs cursor-pointer"
        >
          <span className="uiverse-pill-icon">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </span>
          <span className="uiverse-pill-label">Refresh</span>
        </button>
      </div>

      {/* Conflict Confirmation Banner */}
      {conflictPrompt && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5 text-amber-900 dark:text-amber-200">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
            <div>
              <div className="font-extrabold">Conflict Warning — Duplicate Assignment</div>
              <p className="mt-0.5">{conflictPrompt.message}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              title="Cancel"
              onClick={() => setConflictPrompt(null)}
              className="uiverse-pill-btn uiverse-pill-sm border border-slate-300 bg-white text-slate-700 text-xs cursor-pointer"
            >
              <span className="uiverse-pill-icon">
                <X className="h-3.5 w-3.5" />
              </span>
              <span className="uiverse-pill-label">Cancel</span>
            </button>
            <button
              type="button"
              title="Confirm & Move Classes Here"
              onClick={() =>
                void handleSave(
                  conflictPrompt.templateId,
                  conflictPrompt.scope,
                  true,
                  conflictPrompt.targets
                )
              }
              className="uiverse-pill-btn uiverse-pill-sm bg-amber-600 text-white text-xs cursor-pointer"
            >
              <span className="uiverse-pill-icon">
                <Check className="h-3.5 w-3.5" />
              </span>
              <span className="uiverse-pill-label">Move Classes Here</span>
            </button>
          </div>
        </div>
      )}

      {/* Student Class-wise Assignment Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {studentTemplates.map((tpl) => {
          const assigned = draftStudentClasses[tpl.id] || [];
          return (
            <Card key={tpl.id} className="border-slate-200/90 dark:border-[#243456] shadow-sm">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {tpl.name}
                      </h3>
                      <span className="rounded-full bg-blue-50 text-blue-700 px-2 py-0.5 text-[10px] font-bold">
                        {tpl.orientation}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">{tpl.categoryLabel}</p>
                  </div>
                  <span className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-1 text-[11px] font-extrabold">
                    Assigned ({assigned.length})
                  </span>
                </div>

                {/* Quick Range Buttons */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      addRangeToTemplate(tpl.id, (c) =>
                        /BALVATIKA|NURSERY|LKG|UKG|KG/i.test(c.name)
                      )
                    }
                    className="rounded-full bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                  >
                    + Balvatika
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      addRangeToTemplate(tpl.id, (c) => c.numericGrade >= 1 && c.numericGrade <= 5)
                    }
                    className="rounded-full bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                  >
                    + Class 1–5
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      addRangeToTemplate(tpl.id, (c) => c.numericGrade >= 6 && c.numericGrade <= 8)
                    }
                    className="rounded-full bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                  >
                    + Class 6–8
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      addRangeToTemplate(tpl.id, (c) => c.numericGrade >= 1 && c.numericGrade <= 8)
                    }
                    className="rounded-full bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                  >
                    + Class 1–8
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      addRangeToTemplate(tpl.id, (c) => c.numericGrade >= 9 && c.numericGrade <= 12)
                    }
                    className="rounded-full bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                  >
                    + Class 9–12
                  </button>
                </div>

                {/* Assigned Class Chips */}
                <div className="min-h-[60px] rounded-xl border border-slate-200 dark:border-[#243456] bg-slate-50/70 dark:bg-[#0B1222] p-3 flex flex-wrap items-center gap-1.5">
                  {assigned.length === 0 ? (
                    <span className="text-[11px] text-slate-400">
                      No classes assigned to this template yet.
                    </span>
                  ) : (
                    assigned.map((clsName) => (
                      <span
                        key={clsName}
                        className="inline-flex items-center gap-1 rounded-full bg-blue-600 text-white px-2.5 py-1 text-[11px] font-bold"
                      >
                        {clsName}
                        <button
                          type="button"
                          onClick={() => removeClassChip(tpl.id, clsName)}
                          className="hover:text-amber-200 cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))
                  )}
                </div>

                {/* Specific Class Dropdown + Clear / Save */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="relative flex-1 min-w-[170px]">
                    <Plus className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      value=""
                      onChange={(e) => addSingleClass(tpl.id, e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] pl-8 pr-3 py-2 text-xs font-semibold"
                    >
                      <option value="">+ Assign Specific Class</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      title="Clear All"
                      onClick={() =>
                        setDraftStudentClasses((p) => ({ ...p, [tpl.id]: [] }))
                      }
                      className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 bg-white text-slate-700 text-xs cursor-pointer"
                    >
                      <span className="uiverse-pill-icon">
                        <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                      </span>
                      <span className="uiverse-pill-label">Clear All</span>
                    </button>

                    <button
                      type="button"
                      disabled={savingTplId === tpl.id}
                      onClick={() => void handleSave(tpl.id, "STUDENT")}
                      className="uiverse-pill-btn uiverse-pill-sm bg-blue-600 text-white text-xs cursor-pointer"
                    >
                      <span className="uiverse-pill-icon">
                        {savingTplId === tpl.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <span className="uiverse-pill-label">Save Assignment</span>
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Dedicated Staff Category Assignment */}
      <Card className="border-indigo-200/80 dark:border-indigo-500/30 shadow-sm">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
              <Briefcase className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Staff &amp; Faculty Template Assignment
              </h2>
              <p className="text-[11px] text-slate-500">
                Completely isolated from Student templates — assign staff cards per category
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {staffTemplates.map((tpl) => {
              const selectedCats = draftStaffCats[tpl.id] || [];
              return (
                <div
                  key={tpl.id}
                  className="rounded-2xl border border-slate-200 dark:border-[#243456] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                      {tpl.name}
                    </span>
                    <span className="rounded-full bg-indigo-50 text-indigo-700 px-2.5 py-0.5 text-[10px] font-bold">
                      {tpl.orientation}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {STAFF_CATEGORIES.map((cat) => {
                      const active = selectedCats.includes(cat.id);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => toggleStaffCat(tpl.id, cat.id)}
                          className={`rounded-full px-3 py-1 text-[11px] font-bold border cursor-pointer ${
                            active
                              ? "bg-indigo-600 text-white border-indigo-600"
                              : "bg-white dark:bg-[#0B1222] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-[#253456]"
                          }`}
                        >
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={savingTplId === tpl.id}
                      onClick={() => void handleSave(tpl.id, "STAFF")}
                      className="uiverse-pill-btn uiverse-pill-sm bg-indigo-600 text-white text-xs cursor-pointer"
                    >
                      <span className="uiverse-pill-icon">
                        <Save className="h-3.5 w-3.5" />
                      </span>
                      <span className="uiverse-pill-label">Save Staff Assignment</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
