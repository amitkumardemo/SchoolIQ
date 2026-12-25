/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  ExternalLink,
  Loader2,
  Palette,
  Save,
} from "lucide-react";

export type BirthdaySubmoduleDef = {
  key: string;
  label: string;
  path: string;
};

export type BirthdayMasterTemplateOption = {
  id: string;
  code: string;
  name: string;
  recipientScope: "STUDENT" | "STAFF";
  orientation: "PORTRAIT" | "LANDSCAPE";
  categoryLabel: string;
  isActive: boolean;
};

export type BirthdaySchoolAllocationDraft = {
  allowedSubmodules: string[];
  allowCustomArtworkUpload: boolean;
  allowedMasterTemplateIds: string[];
};

interface BirthdayAllocationPanelProps {
  allowedSubmodules: string[];
  onChangeSubmodules: (next: string[]) => void;
  allowCustomArtworkUpload: boolean;
  onChangeCustomArtworkUpload: (next: boolean) => void;
  allowedMasterTemplateIds: string[];
  onChangeMasterTemplateIds: (next: string[]) => void;
  preloadedSubmodules?: BirthdaySubmoduleDef[];
  preloadedTemplates?: BirthdayMasterTemplateOption[];
  compact?: boolean;
  onInlineSave?: () => void;
  savingInline?: boolean;
}

const RECOMMENDED_CODES = new Set([
  "MASTER_JUNIOR_CARTOON",
  "MASTER_ROYAL_BLUE_GOLD",
  "MASTER_ROYAL_PURPLE",
  "MASTER_SCHOOL_HERITAGE",
  "MASTER_STAFF_HERITAGE",
]);

export const BirthdayAllocationPanel: React.FC<BirthdayAllocationPanelProps> = ({
  allowedSubmodules,
  onChangeSubmodules,
  allowCustomArtworkUpload,
  onChangeCustomArtworkUpload,
  allowedMasterTemplateIds,
  onChangeMasterTemplateIds,
  preloadedSubmodules,
  preloadedTemplates,
  compact = false,
  onInlineSave,
  savingInline = false,
}) => {
  const [submodules, setSubmodules] = useState<BirthdaySubmoduleDef[]>(
    preloadedSubmodules || []
  );
  const [templates, setTemplates] = useState<BirthdayMasterTemplateOption[]>(
    preloadedTemplates || []
  );
  const [loading, setLoading] = useState(
    !preloadedSubmodules?.length || !preloadedTemplates?.length
  );

  useEffect(() => {
    if (preloadedSubmodules?.length && preloadedTemplates?.length) {
      return;
    }
    let active = true;
    const raf = requestAnimationFrame(() => {
      fetch("/api/master/birthday-control", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (!active || !json?.success) return;
          setSubmodules(json.submodules || []);
          setTemplates(
            (json.templates || []).filter(
              (t: BirthdayMasterTemplateOption) => t.isActive
            )
          );
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoading(false);
        });
    });
    return () => {
      active = false;
      cancelAnimationFrame(raf);
    };
  }, [preloadedSubmodules?.length, preloadedTemplates?.length]);

  const effectiveSubmodules = preloadedSubmodules?.length
    ? preloadedSubmodules
    : submodules;
  const effectiveTemplates = preloadedTemplates?.length
    ? preloadedTemplates
    : templates;

  const toggleSubmodule = (key: string) => {
    onChangeSubmodules(
      allowedSubmodules.includes(key)
        ? allowedSubmodules.filter((k) => k !== key)
        : [...allowedSubmodules, key]
    );
  };

  const toggleTemplate = (id: string) => {
    onChangeMasterTemplateIds(
      allowedMasterTemplateIds.includes(id)
        ? allowedMasterTemplateIds.filter((x) => x !== id)
        : [...allowedMasterTemplateIds, id]
    );
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="rounded-2xl border border-blue-200/80 dark:border-blue-800/50 bg-slate-50/80 dark:bg-[#0B1222] p-3.5 space-y-3.5 cursor-default animate-in fade-in duration-150"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-extrabold text-slate-900 dark:text-white">
            Birthday Submodules ({allowedSubmodules.length}/{effectiveSubmodules.length || 10}) &amp; Placeholder Templates
          </p>
          <p className="text-[11px] text-slate-500">
            Select which Birthday screens &amp; placeholder cards this school gets. School logo, name &amp; photos populate dynamically.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              onChangeSubmodules(effectiveSubmodules.map((x) => x.key))
            }
            className="rounded-lg border border-slate-200 bg-white dark:bg-[#13203C] px-2.5 py-1 text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
          >
            All Submodules
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeSubmodules([
                "dashboard",
                "students",
                "staff",
                "card-studio",
                "history",
              ])
            }
            className="rounded-lg border border-slate-200 bg-white dark:bg-[#13203C] px-2.5 py-1 text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
          >
            Core Only
          </button>
          <Link
            href="/master-admin/birthday-control"
            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700 hover:bg-blue-100"
          >
            Control Center <ExternalLink className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="py-5 text-center text-xs text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin mx-auto mb-1 text-blue-600" />
          Loading Birthday submodules &amp; placeholder templates...
        </div>
      ) : (
        <>
          {/* Submodules Checkboxes */}
          <div
            className={`grid gap-2 ${
              compact
                ? "grid-cols-2 sm:grid-cols-3"
                : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
            }`}
          >
            {effectiveSubmodules.map((sub) => {
              const checked = allowedSubmodules.includes(sub.key);
              return (
                <button
                  key={sub.key}
                  type="button"
                  onClick={() => toggleSubmodule(sub.key)}
                  className={`flex items-center justify-between gap-1.5 rounded-xl border px-2.5 py-2 text-left text-[11px] font-bold transition-all cursor-pointer ${
                    checked
                      ? "border-blue-500 bg-blue-50 text-blue-800 dark:bg-blue-950/30 dark:text-blue-200"
                      : "border-slate-200 dark:border-[#243456] bg-white dark:bg-[#0F172A] text-slate-500 hover:border-slate-300"
                  }`}
                >
                  <span className="truncate">{sub.label}</span>
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                      checked
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-300 bg-white"
                    }`}
                  >
                    {checked && <Check className="h-2.5 w-2.5" />}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Custom Artwork Toggle */}
          <label className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 dark:bg-amber-950/15 dark:border-amber-800/40 px-3 py-2 cursor-pointer">
            <div>
              <p className="text-[11px] font-extrabold text-slate-800 dark:text-amber-100">
                Allow School to Upload Custom Artwork / Create Templates
              </p>
              <p className="text-[10px] text-slate-500">
                Keep OFF so the school uses only the placeholder templates you assign below.
              </p>
            </div>
            <input
              type="checkbox"
              checked={allowCustomArtworkUpload}
              onChange={(e) => onChangeCustomArtworkUpload(e.target.checked)}
              className="h-4 w-4 accent-blue-600 cursor-pointer"
            />
          </label>

          {/* Placeholder Templates Picker */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Palette className="h-3.5 w-3.5 text-indigo-600" />
                Allocate Birthday Placeholder Templates ({allowedMasterTemplateIds.length} selected)
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onChangeMasterTemplateIds(
                      effectiveTemplates
                        .filter((t) => RECOMMENDED_CODES.has(t.code))
                        .map((t) => t.id)
                    )
                  }
                  className="rounded-lg border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
                >
                  Recommended 5
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeMasterTemplateIds(effectiveTemplates.map((t) => t.id))
                  }
                  className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => onChangeMasterTemplateIds([])}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            <div
              className={`grid gap-2.5 ${
                compact
                  ? "grid-cols-2 sm:grid-cols-3"
                  : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
              }`}
            >
              {effectiveTemplates.map((tpl) => {
                const assigned = allowedMasterTemplateIds.includes(tpl.id);
                return (
                  <div
                    key={tpl.id}
                    onClick={() => toggleTemplate(tpl.id)}
                    className={`rounded-xl border p-2 transition-all cursor-pointer ${
                      assigned
                        ? "border-blue-600 bg-blue-50/70 dark:bg-blue-950/30 ring-1 ring-blue-500/20"
                        : "border-slate-200 dark:border-[#243456] bg-white dark:bg-[#0F172A] hover:border-blue-300"
                    }`}
                  >
                    <div className="relative h-24 rounded-lg bg-slate-100 dark:bg-[#13203C] overflow-hidden flex items-center justify-center">
                      <img
                        src={`/api/master/birthday-control/templates/${tpl.id}/preview`}
                        alt={tpl.name}
                        className="max-h-full max-w-full object-contain"
                      />
                      <span
                        className={`absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full border ${
                          assigned
                            ? "border-blue-600 bg-blue-600 text-white"
                            : "border-slate-300 bg-white text-transparent"
                        }`}
                      >
                        <Check className="h-2.5 w-2.5" />
                      </span>
                    </div>
                    <p className="mt-1.5 text-[10.5px] font-extrabold text-slate-800 dark:text-white truncate">
                      {tpl.name}
                    </p>
                    <p className="text-[9.5px] font-semibold text-slate-500">
                      {tpl.recipientScope} • {tpl.orientation}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {onInlineSave && (
            <div className="flex justify-end pt-1">
              <button
                type="button"
                disabled={savingInline}
                onClick={onInlineSave}
                className="uiverse-pill-btn uiverse-pill-sm bg-[#103D8C] hover:bg-[#081B4B] text-white text-xs cursor-pointer disabled:opacity-60"
              >
                <span className="uiverse-pill-icon">
                  {savingInline ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                </span>
                <span className="uiverse-pill-label">
                  {savingInline
                    ? "Saving..."
                    : "Save Birthday Submodules & Templates"}
                </span>
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
