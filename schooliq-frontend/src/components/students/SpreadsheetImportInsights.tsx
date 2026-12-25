"use client";

import React, { useMemo, useState } from "react";
import { Building2, ChevronDown, ChevronUp, Columns, AlertTriangle } from "lucide-react";
import {
  normalizePreviewGenderBucket,
  STUDENT_IMPORT_FIELD_OPTIONS,
  type ParsedStudentRow,
} from "@/lib/studentSpreadsheetParser";

interface SpreadsheetImportInsightsProps {
  headers: string[];
  mappedFields: Array<keyof ParsedStudentRow | null>;
  rows: ParsedStudentRow[];
  defaultExternalSchoolName: string;
  onOverrideColumn: (colIndex: number, field: keyof ParsedStudentRow | "IGNORE" | "") => void;
}

export const SpreadsheetImportInsights: React.FC<SpreadsheetImportInsightsProps> = ({
  headers,
  mappedFields,
  rows,
  defaultExternalSchoolName,
  onOverrideColumn,
}) => {
  const [showMapper, setShowMapper] = useState(false);

  const diagnostics = useMemo(() => {
    const schoolCounts = new Map<string, number>();
    let boys = 0;
    let girls = 0;
    let unspecified = 0;
    let missingSchool = 0;
    const fallback = defaultExternalSchoolName.trim();

    for (const r of rows) {
      const sc = String(r.externalSchoolName || "").trim() || fallback;
      if (sc) {
        schoolCounts.set(sc, (schoolCounts.get(sc) || 0) + 1);
      } else {
        missingSchool += 1;
      }
      const g = normalizePreviewGenderBucket(r.gender);
      if (g === "BOY") boys += 1;
      else if (g === "GIRL") girls += 1;
      else unspecified += 1;
    }

    const schools = Array.from(schoolCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    const unmappedCount = mappedFields.filter((m) => !m).length;
    const hasSchoolCol = mappedFields.includes("externalSchoolName");
    const hasGenderCol = mappedFields.includes("gender");

    return {
      schools,
      boys,
      girls,
      unspecified,
      missingSchool,
      unmappedCount,
      hasSchoolCol,
      hasGenderCol,
    };
  }, [rows, mappedFields, defaultExternalSchoolName]);

  if (headers.length === 0) return null;

  return (
    <div className="space-y-2.5 rounded-xl border border-slate-200 dark:border-[#253456] bg-slate-50/70 dark:bg-[#111B30] p-3 text-xs">
      {/* Column Mapper Toggle Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Columns className="h-4 w-4 text-blue-600 dark:text-sky-400" />
          <span className="font-bold text-slate-800 dark:text-slate-100">
            Excel Column Detection ({headers.length} columns)
          </span>
          {!diagnostics.hasSchoolCol && (
            <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
              <AlertTriangle className="h-3 w-3" /> School column auto-mapped nahi hua
            </span>
          )}
          {!diagnostics.hasGenderCol && (
            <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
              <AlertTriangle className="h-3 w-3" /> Gender column missing
            </span>
          )}
        </div>

        <button
          type="button"
          title={showMapper ? "Hide Column Mapper" : "Check / Map Columns"}
          aria-label={showMapper ? "Hide Column Mapper" : "Check / Map Columns"}
          onClick={() => setShowMapper((p) => !p)}
          className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] text-[11px] text-blue-700 dark:text-sky-300 hover:border-blue-400 cursor-pointer"
        >
          <span className="uiverse-pill-icon">
            {showMapper ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </span>
          <span className="uiverse-pill-label">
            {showMapper ? "Hide Mapper" : "Map Columns"}
          </span>
        </button>
      </div>

      {/* Interactive Column Mapping Grid */}
      {showMapper && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 pt-1">
          {headers.map((header, idx) => {
            const currentField = mappedFields[idx] || "";
            return (
              <div
                key={`${header}-${idx}`}
                className="flex flex-col gap-1 rounded-lg border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] p-2"
              >
                <span
                  className="truncate text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  title={header}
                >
                  Excel: {header || `Column ${idx + 1}`}
                </span>
                <select
                  value={currentField}
                  onChange={(e) =>
                    onOverrideColumn(
                      idx,
                      (e.target.value as keyof ParsedStudentRow | "") || "IGNORE"
                    )
                  }
                  className="h-7 rounded-md border border-slate-200 dark:border-[#253456] bg-slate-50 dark:bg-[#111B30] px-2 text-[11px] font-semibold text-slate-800 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                >
                  {STUDENT_IMPORT_FIELD_OPTIONS.map((opt) => (
                    <option key={opt.value || "IGNORE"} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
      )}

      {/* Detected Schools & Gender Summary Strip */}
      {rows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 dark:border-[#253456] pt-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <Building2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              Schools ({diagnostics.schools.length}):
            </span>
            {diagnostics.schools.length > 0 ? (
              diagnostics.schools.slice(0, 6).map((sc) => (
                <span
                  key={sc.name}
                  className="rounded-md border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:text-emerald-300"
                >
                  {sc.name} ({sc.count})
                </span>
              ))
            ) : (
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Home School default ({diagnostics.missingSchool} rows)
              </span>
            )}
            {diagnostics.schools.length > 6 && (
              <span className="text-[10px] font-semibold text-slate-500">
                +{diagnostics.schools.length - 6} more
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
            <span className="rounded bg-indigo-50 dark:bg-indigo-500/15 px-2 py-0.5 text-indigo-700 dark:text-indigo-300">
              Boys: {diagnostics.boys}
            </span>
            <span className="rounded bg-pink-50 dark:bg-pink-500/15 px-2 py-0.5 text-pink-700 dark:text-pink-300">
              Girls: {diagnostics.girls}
            </span>
            {diagnostics.unspecified > 0 && (
              <span className="rounded bg-amber-50 dark:bg-amber-500/15 px-2 py-0.5 text-amber-800 dark:text-amber-300">
                Unspecified: {diagnostics.unspecified}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
