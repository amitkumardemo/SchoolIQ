"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Building2,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Loader2,
  Search,
  UserCog,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { AnimatedDownloadButton } from "@/components/ui/AnimatedDownloadButton";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import type { OmrHubStudentDto } from "@/types/examinations";
import { apiBulkUpdateOmrStudentMeta } from "@/services/examinationsApiService";

export interface RosterModalInitialScope {
  title: string;
  classId?: string;
  gender?: "ALL" | "BOY" | "GIRL" | "OTHER";
  schoolName?: string;
  uploadStatus?: "ALL" | "UPLOADED" | "PENDING";
}

interface OmrHubStudentRosterModalProps {
  scope: RosterModalInitialScope | null;
  allStudents: OmrHubStudentDto[];
  classOptions: Array<{ value: string; label: string }>;
  schoolOptions: Array<{ value: string; label: string }>;
  onClose: () => void;
  onUpdated: () => Promise<void> | void;
}

export const OmrHubStudentRosterModal: React.FC<OmrHubStudentRosterModalProps> = ({
  scope,
  allStudents,
  classOptions,
  schoolOptions,
  onClose,
  onUpdated,
}) => {
  const scopeKey = scope
    ? `${scope.title}|${scope.classId || ""}|${scope.gender || ""}|${scope.schoolName || ""}|${scope.uploadStatus || ""}`
    : "closed";

  return (
    <Modal
      isOpen={Boolean(scope)}
      onClose={onClose}
      title={scope?.title || "Student Roster & Details"}
      description="Inspect enrolled & Olympiad candidates, participating schools, gender split, and fix missing school/gender tags inline."
      size="xl"
    >
      {scope ? (
        <OmrHubStudentRosterBody
          key={scopeKey}
          scope={scope}
          allStudents={allStudents}
          classOptions={classOptions}
          schoolOptions={schoolOptions}
          onUpdated={onUpdated}
        />
      ) : null}
    </Modal>
  );
};

const OmrHubStudentRosterBody: React.FC<{
  scope: RosterModalInitialScope;
  allStudents: OmrHubStudentDto[];
  classOptions: Array<{ value: string; label: string }>;
  schoolOptions: Array<{ value: string; label: string }>;
  onUpdated: () => Promise<void> | void;
}> = ({ scope, allStudents, classOptions, schoolOptions, onUpdated }) => {
  const toast = useToast();

  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState(scope.classId || "ALL");
  const [schoolFilter, setSchoolFilter] = useState(scope.schoolName || "ALL");
  const [genderFilter, setGenderFilter] = useState<"ALL" | "BOY" | "GIRL" | "OTHER">(
    scope.gender || "ALL"
  );
  const [statusFilter, setStatusFilter] = useState<"ALL" | "UPLOADED" | "PENDING">(
    scope.uploadStatus || "ALL"
  );

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkSchoolInput, setBulkSchoolInput] = useState("");
  const [savingMeta, setSavingMeta] = useState(false);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allStudents.filter((st) => {
      if (classFilter !== "ALL" && st.classId !== classFilter) return false;
      if (schoolFilter !== "ALL" && st.schoolName !== schoolFilter) return false;
      if (genderFilter !== "ALL" && st.gender !== genderFilter) return false;
      if (statusFilter === "UPLOADED" && !st.uploaded) return false;
      if (statusFilter === "PENDING" && st.uploaded) return false;
      if (q) {
        const hay = `${st.name} ${st.admissionNo} ${st.rollNo || ""} ${st.schoolName} ${st.className}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allStudents, classFilter, schoolFilter, genderFilter, statusFilter, search]);

  const stats = useMemo(() => {
    let uploaded = 0;
    let boys = 0;
    let girls = 0;
    let other = 0;
    for (const st of filteredStudents) {
      if (st.uploaded) uploaded += 1;
      if (st.gender === "BOY") boys += 1;
      else if (st.gender === "GIRL") girls += 1;
      else other += 1;
    }
    return {
      total: filteredStudents.length,
      uploaded,
      pending: filteredStudents.length - uploaded,
      boys,
      girls,
      other,
    };
  }, [filteredStudents]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const allVisibleSelected =
    filteredStudents.length > 0 && filteredStudents.every((s) => selectedSet.has(s.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredStudents.slice(0, 500).map((s) => s.id));
    }
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const applyQuickMeta = async (
    targetIds: string[],
    payload: {
      gender?: "MALE" | "FEMALE" | "OTHER";
      externalSchoolName?: string | null;
      clearExternalSchool?: boolean;
    },
    successMsg: string
  ) => {
    if (targetIds.length === 0) return;
    setSavingMeta(true);
    const res = await apiBulkUpdateOmrStudentMeta({
      studentIds: targetIds,
      ...payload,
    });
    setSavingMeta(false);
    if (!res.success) {
      toast.error(res.error || "Failed to update student metadata");
      return;
    }
    toast.success(successMsg);
    await onUpdated();
  };

  const handleExportCsv = () => {
    if (filteredStudents.length === 0) return;
    const headers = [
      "Student Name",
      "Admission / Reg No",
      "Roll No",
      "Class",
      "Section",
      "Gender",
      "Participating School",
      "Paper Set",
      "OMR Status",
    ];
    const rows = filteredStudents.map((st) => [
      `"${st.name.replace(/"/g, '""')}"`,
      st.admissionNo,
      st.rollNo || "-",
      `"${st.className}"`,
      st.sectionName,
      st.gender === "OTHER" ? "Unspecified" : st.gender,
      `"${st.schoolName.replace(/"/g, '""')}"`,
      st.paperSetCode || "-",
      st.uploaded ? "Uploaded" : "Pending",
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `omr_students_roster_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
        <div className="space-y-3.5 text-xs">
          {/* Summary Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-[#253456] bg-slate-50 dark:bg-[#111B30] px-3 py-2">
            <div className="flex flex-wrap items-center gap-2 font-semibold">
              <span className="text-slate-900 dark:text-slate-100">
                Showing: {stats.total} student(s)
              </span>
              <span className="rounded bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">
                Uploaded: {stats.uploaded}
              </span>
              <span className="rounded bg-amber-50 dark:bg-amber-500/15 px-2 py-0.5 text-amber-800 dark:text-amber-300">
                Pending: {stats.pending}
              </span>
              <span className="rounded bg-indigo-50 dark:bg-indigo-500/15 px-2 py-0.5 text-indigo-700 dark:text-indigo-300">
                Boys: {stats.boys}
              </span>
              <span className="rounded bg-pink-50 dark:bg-pink-500/15 px-2 py-0.5 text-pink-700 dark:text-pink-300">
                Girls: {stats.girls}
              </span>
              {stats.other > 0 && (
                <span className="rounded bg-slate-200 dark:bg-slate-800 px-2 py-0.5 text-slate-700 dark:text-slate-300">
                  Unspecified: {stats.other}
                </span>
              )}
            </div>

            <AnimatedDownloadButton
              label="Export CSV"
              doneLabel="Saved"
              onClick={handleExportCsv}
              disabled={filteredStudents.length === 0}
              title="Export Student Roster CSV"
            />
          </div>

          {/* Filter Strip */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, roll, adm no, school..."
                className="h-9 w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] pl-8 pr-3 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <Select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              options={[{ value: "ALL", label: "All Classes" }, ...classOptions]}
            />

            <Select
              value={schoolFilter}
              onChange={(e) => setSchoolFilter(e.target.value)}
              options={[{ value: "ALL", label: "All Schools" }, ...schoolOptions]}
            />

            <div className="grid grid-cols-2 gap-2">
              <Select
                value={genderFilter}
                onChange={(e) =>
                  setGenderFilter(e.target.value as "ALL" | "BOY" | "GIRL" | "OTHER")
                }
                options={[
                  { value: "ALL", label: "All Gender" },
                  { value: "BOY", label: "Boys" },
                  { value: "GIRL", label: "Girls" },
                  { value: "OTHER", label: "Unspecified" },
                ]}
              />
              <Select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as "ALL" | "UPLOADED" | "PENDING")
                }
                options={[
                  { value: "ALL", label: "All OMR" },
                  { value: "UPLOADED", label: "Uploaded" },
                  { value: "PENDING", label: "Pending" },
                ]}
              />
            </div>
          </div>

          {/* Bulk Quick-Fix Action Bar when rows are selected */}
          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 dark:border-blue-500/40 bg-blue-50/70 dark:bg-blue-500/15 px-3 py-2">
              <div className="flex flex-wrap items-center gap-2">
                <UserCog className="h-4 w-4 text-blue-600 dark:text-sky-400" />
                <span className="font-bold text-blue-900 dark:text-sky-200">
                  {selectedIds.length} selected:
                </span>
                <button
                  type="button"
                  disabled={savingMeta}
                  onClick={() =>
                    void applyQuickMeta(
                      selectedIds,
                      { gender: "MALE" },
                      `Marked ${selectedIds.length} student(s) as Boy`
                    )
                  }
                  className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-700 cursor-pointer disabled:opacity-50"
                >
                  Set Boy
                </button>
                <button
                  type="button"
                  disabled={savingMeta}
                  onClick={() =>
                    void applyQuickMeta(
                      selectedIds,
                      { gender: "FEMALE" },
                      `Marked ${selectedIds.length} student(s) as Girl`
                    )
                  }
                  className="rounded-lg bg-pink-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-pink-700 cursor-pointer disabled:opacity-50"
                >
                  Set Girl
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-slate-500" />
                <input
                  type="text"
                  value={bulkSchoolInput}
                  onChange={(e) => setBulkSchoolInput(e.target.value)}
                  placeholder="External School Name..."
                  className="h-7 w-44 rounded-lg border border-slate-300 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-2 text-[11px] text-slate-900 dark:text-slate-100"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  disabled={savingMeta || !bulkSchoolInput.trim()}
                  onClick={() =>
                    void applyQuickMeta(
                      selectedIds,
                      { externalSchoolName: bulkSchoolInput.trim() },
                      `Updated school for ${selectedIds.length} student(s)`
                    )
                  }
                >
                  {savingMeta ? <Loader2 className="h-3 w-3 animate-spin" /> : "Apply School"}
                </Button>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="text-[11px] font-semibold text-slate-500 hover:underline ml-1"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {/* Roster Table */}
          <div className="max-h-96 overflow-auto rounded-xl border border-slate-200 dark:border-[#253456]">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-[#182542] text-[10px] font-bold uppercase text-slate-500 dark:text-slate-300">
                <tr>
                  <th className="p-2.5 w-8">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAll}
                      title="Select all visible"
                    />
                  </th>
                  <th className="p-2.5">Student</th>
                  <th className="p-2.5">Class / Set</th>
                  <th className="p-2.5">Participating School</th>
                  <th className="p-2.5">Gender (Quick Fix)</th>
                  <th className="p-2.5">OMR Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#253456]">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-500 dark:text-slate-400">
                      No students match the selected filters.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.slice(0, 300).map((st) => (
                    <tr
                      key={st.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-[#182542]/50 transition-colors"
                    >
                      <td className="p-2.5">
                        <input
                          type="checkbox"
                          checked={selectedSet.has(st.id)}
                          onChange={() => toggleOne(st.id)}
                        />
                      </td>
                      <td className="p-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            {st.name}
                          </span>
                          <Link
                            href={`/academics/students/${st.id}`}
                            target="_blank"
                            title="Open student profile"
                            className="text-slate-400 hover:text-blue-600 dark:hover:text-sky-400"
                          >
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          {st.admissionNo} {st.rollNo ? `· Roll ${st.rollNo}` : ""}
                        </div>
                      </td>
                      <td className="p-2.5 text-slate-700 dark:text-slate-300">
                        <div className="font-semibold">
                          {st.className} - {st.sectionName}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          {st.paperSetCode ? `Set ${st.paperSetCode}` : "No set"} ·{" "}
                          {st.recordType === "EXAM_CANDIDATE" ? "Olympiad Pool" : "Regular"}
                        </div>
                      </td>
                      <td className="p-2.5">
                        <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-200">
                          <Building2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          {st.schoolName}
                        </span>
                      </td>
                      <td className="p-2.5">
                        <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#253456] bg-slate-50 dark:bg-[#0B1222] p-0.5 text-[10px] font-bold">
                          <button
                            type="button"
                            disabled={savingMeta}
                            onClick={() =>
                              st.gender !== "BOY" &&
                              void applyQuickMeta([st.id], { gender: "MALE" }, `${st.name} -> Boy`)
                            }
                            className={`rounded px-1.5 py-0.5 cursor-pointer ${
                              st.gender === "BOY"
                                ? "bg-indigo-600 text-white"
                                : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                            }`}
                          >
                            Boy
                          </button>
                          <button
                            type="button"
                            disabled={savingMeta}
                            onClick={() =>
                              st.gender !== "GIRL" &&
                              void applyQuickMeta(
                                [st.id],
                                { gender: "FEMALE" },
                                `${st.name} -> Girl`
                              )
                            }
                            className={`rounded px-1.5 py-0.5 cursor-pointer ${
                              st.gender === "GIRL"
                                ? "bg-pink-600 text-white"
                                : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                            }`}
                          >
                            Girl
                          </button>
                          {st.gender === "OTHER" && (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-700 dark:text-amber-300">
                              ?
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-2.5">
                        {st.uploaded ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" /> Uploaded
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                            <Clock className="h-3 w-3" /> Pending
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {filteredStudents.length > 300 && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Showing first 300 of {filteredStudents.length} students. Use filters or Export CSV to view all.
            </p>
          )}
        </div>
  );
};
