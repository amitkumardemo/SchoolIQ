"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  QrCode,
  Users,
  Search,
  RefreshCw,
  Download,
  FileArchive,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Loader2,
  History,
  UserPlus,
  Upload,
  Printer,
  Layers,
  ShieldAlert,
} from "lucide-react";
import { ExpoCandidatesImportModal } from "./ExpoCandidatesImportModal";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { ExaminationNav } from "./ExaminationNav";
import { OmrA4PreviewPane } from "./OmrA4PreviewPane";
import type { OmrRenderPayloadInput } from "@/lib/omrSheetRenderer";
import type {
  ExamAssignedStudentDto,
  ExamEligibleStudentDto,
  OmrConfigResponse,
  OmrGenerationJobDto,
  OmrSheetSummaryDto,
} from "@/types/examinations";
import {
  apiAssignStudentsToExam,
  apiFetchAllExamAssignedStudents,
  apiFetchAllOmrSheets,
  apiFetchEligibleStudents,
  apiFetchOmrConfig,
  apiFetchOmrJobStatus,
  apiFetchOmrRenderPayload,
  apiRegenerateOmrSheet,
  apiGenerateOmrBatch,
} from "@/services/examinationsApiService";

export const OmrGeneratorView: React.FC = () => {
  const toast = useToast();

  const [config, setConfig] = useState<OmrConfigResponse | null>(null);
  const [selectedExamId, setSelectedExamId] = useState("");
  const [sectionFilter, setSectionFilter] = useState("");
  const [paperSetFilter, setPaperSetFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const [assignments, setAssignments] = useState<ExamAssignedStudentDto[]>([]);
  const [sheets, setSheets] = useState<OmrSheetSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Configuration options
  const [templateCode, setTemplateCode] = useState("OMR-A4-V1-4OPT");
  const [optionsPerQuestion, setOptionsPerQuestion] = useState<4 | 5>(4);
  const [questionCountOverride, setQuestionCountOverride] = useState("");
  const [regenerateExisting, setRegenerateExisting] = useState(false);

  // Selections
  const [selectedAssignmentIds, setSelectedAssignmentIds] = useState<string[]>([]);
  const [previewAssignmentId, setPreviewAssignmentId] = useState<string>("");
  const [previewRenderPayload, setPreviewRenderPayload] =
    useState<OmrRenderPayloadInput | null>(null);

  // Generation job progress
  const [activeJob, setActiveJob] = useState<OmrGenerationJobDto | null>(null);
  const [submittingJob, setSubmittingJob] = useState(false);
  const [exportingBulk, setExportingBulk] = useState<"" | "combined_pdf" | "zip" | "print">("");
  const [regeneratingSheetId, setRegeneratingSheetId] = useState<string | null>(null);

  // Assign Students Modal & Expo Import Modal
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showExpoImportModal, setShowExpoImportModal] = useState(false);
  const [assignScope, setAssignScope] = useState<"exam" | "all" | "expo">("exam");
  const [assignSearch, setAssignSearch] = useState("");
  const [loadingEligible, setLoadingEligible] = useState(false);
  const [eligibleStudents, setEligibleStudents] = useState<ExamEligibleStudentDto[]>([]);
  const [selectedStudentIdsToAssign, setSelectedStudentIdsToAssign] = useState<string[]>([]);
  const [assignMode, setAssignMode] = useState<"round_robin" | "single_set">("round_robin");
  const [assignSingleSetId, setAssignSingleSetId] = useState("");
  const [assigningStudents, setAssigningStudents] = useState(false);

  const loadExamData = useCallback(async (examId: string) => {
    const [cfgRes, assignRes, sheetRes] = await Promise.all([
      apiFetchOmrConfig(examId || undefined),
      examId ? apiFetchAllExamAssignedStudents(examId) : Promise.resolve(null),
      examId ? apiFetchAllOmrSheets({ examId, status: "ACTIVE" }) : Promise.resolve(null),
    ]);

    setLoading(false);
    if (!cfgRes.success || !cfgRes.data) {
      setErrorMsg(cfgRes.error || "Unable to load OMR generator configuration.");
      return;
    }

    setErrorMsg(null);
    setConfig(cfgRes.data);

    if (assignRes && assignRes.success && assignRes.data) {
      setAssignments(assignRes.data.assignments);
      if (assignRes.data.assignments.length > 0) {
        setPreviewAssignmentId((prev) =>
          assignRes.data!.assignments.some((a) => a.id === prev)
            ? prev
            : assignRes.data!.assignments[0].id
        );
      }
    } else {
      setAssignments([]);
    }

    if (sheetRes && sheetRes.success && sheetRes.data) {
      setSheets(sheetRes.data.sheets);
    } else {
      setSheets([]);
    }
  }, []);

  // Initial config boot (no synchronous setState inside effect body)
  useEffect(() => {
    let active = true;
    void apiFetchOmrConfig().then((res) => {
      if (!active) return;
      if (!res.success || !res.data) {
        setLoading(false);
        setErrorMsg(res.error || "Unable to load OMR workspace.");
        return;
      }
      setConfig(res.data);
      const published = (res.data.exams || []).filter((e) => e.status === "PUBLISHED");
      const firstId = published[0]?.id || res.data.exams?.[0]?.id || "";
      if (firstId) {
        setSelectedExamId(firstId);
      } else {
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Load details when selectedExamId changes
  useEffect(() => {
    if (!selectedExamId) return;
    let active = true;
    void Promise.all([
      apiFetchOmrConfig(selectedExamId),
      apiFetchAllExamAssignedStudents(selectedExamId),
      apiFetchAllOmrSheets({ examId: selectedExamId, status: "ACTIVE" }),
    ]).then(([cfgRes, assignRes, sheetRes]) => {
      if (!active) return;
      setLoading(false);
      if (!cfgRes.success || !cfgRes.data) {
        setErrorMsg(cfgRes.error || "Failed to load selected exam OMR configuration.");
        return;
      }
      setErrorMsg(null);
      setConfig(cfgRes.data);
      const nextAssignments =
        assignRes.success && assignRes.data ? assignRes.data.assignments : [];
      setAssignments(nextAssignments);
      setSheets(sheetRes.success && sheetRes.data ? sheetRes.data.sheets : []);
      setSelectedAssignmentIds([]);
      setPreviewAssignmentId(nextAssignments[0]?.id || "");
      setPreviewRenderPayload(null);

      if (cfgRes.data.selectedExam) {
        setQuestionCountOverride(
          String(Math.max(1, cfgRes.data.selectedExam.questionCount || 20))
        );
      }
    });
    return () => {
      active = false;
    };
  }, [selectedExamId]);

  // Poll active batch job progress cleanly
  useEffect(() => {
    if (
      !activeJob ||
      !["QUEUED", "PROCESSING"].includes(activeJob.status)
    ) {
      return;
    }

    const timer = setInterval(() => {
      void apiFetchOmrJobStatus(activeJob.id).then((res) => {
        if (!res.success || !res.data) return;
        setActiveJob(res.data);
        if (!["QUEUED", "PROCESSING"].includes(res.data.status)) {
          if (res.data.status === "COMPLETED") {
            toast.success(
              `Generated ${res.data.processedCount} personalized OMR sheets cleanly.`
            );
          } else {
            toast.warning(
              `Job finished (${res.data.status}): ${res.data.processedCount} generated, ${res.data.failedCount} failed.`
            );
          }
          void loadExamData(selectedExamId);
        }
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [activeJob, selectedExamId, loadExamData, toast]);

  const activeSheetByStudentExamId = useMemo(() => {
    const map = new Map<string, OmrSheetSummaryDto>();
    for (const s of sheets) {
      if (s.status === "ACTIVE") {
        map.set(s.studentExamId, s);
      }
    }
    return map;
  }, [sheets]);

  // Load actual generated QR render payload when previewing a student with an active sheet
  useEffect(() => {
    const sheet = previewAssignmentId
      ? activeSheetByStudentExamId.get(previewAssignmentId)
      : undefined;
    if (!sheet) {
      const clearTimer = setTimeout(() => setPreviewRenderPayload(null), 0);
      return () => clearTimeout(clearTimer);
    }

    let active = true;
    void apiFetchOmrRenderPayload(sheet.id).then((res) => {
      if (!active) return;
      if (res.success && res.data) {
        setPreviewRenderPayload(res.data);
      } else {
        setPreviewRenderPayload(null);
      }
    });
    return () => {
      active = false;
    };
  }, [previewAssignmentId, activeSheetByStudentExamId]);

  const publishedExams = useMemo(
    () => (config?.exams || []).filter((e) => e.status === "PUBLISHED"),
    [config]
  );
  const unpublishedCount = useMemo(
    () => (config?.exams || []).filter((e) => e.status !== "PUBLISHED").length,
    [config]
  );

  const selectedExam = config?.selectedExam || null;
  const isExamPublished = selectedExam?.status === "PUBLISHED";

  const filteredAssignments = useMemo(() => {
    return assignments.filter((a) => {
      if (sectionFilter && a.student.section?.id !== sectionFilter) return false;
      if (paperSetFilter && a.paperSet?.id !== paperSetFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const name = `${a.student.firstName} ${a.student.lastName}`.toLowerCase();
        const roll = (a.student.rollNo || "").toLowerCase();
        const adm = a.student.admissionNo.toLowerCase();
        if (!name.includes(q) && !roll.includes(q) && !adm.includes(q)) return false;
      }
      return true;
    });
  }, [assignments, sectionFilter, paperSetFilter, searchQuery]);

  const selectedActiveSheetIds = useMemo(() => {
    const targetIds =
      selectedAssignmentIds.length > 0
        ? selectedAssignmentIds
        : filteredAssignments.map((a) => a.id);
    const ids: string[] = [];
    for (const aId of targetIds) {
      const sheet = activeSheetByStudentExamId.get(aId);
      if (sheet) ids.push(sheet.id);
    }
    return ids;
  }, [selectedAssignmentIds, filteredAssignments, activeSheetByStudentExamId]);

  const previewAssignment = useMemo(
    () => assignments.find((a) => a.id === previewAssignmentId) || null,
    [assignments, previewAssignmentId]
  );

  const handleTemplateSelect = (code: string) => {
    setTemplateCode(code);
    setOptionsPerQuestion(code === "OMR-A4-V1-5OPT" ? 5 : 4);
  };

  const fetchEligibleForScope = useCallback(
    async (scope: "exam" | "all" | "expo") => {
      if (!selectedExamId) return;
      setLoadingEligible(true);
      const res = await apiFetchEligibleStudents(
        selectedExamId,
        scope === "exam" ? sectionFilter || undefined : undefined,
        scope
      );
      setLoadingEligible(false);
      if (res.success && res.data) {
        setEligibleStudents(res.data);
        setSelectedStudentIdsToAssign(res.data.map((s) => s.id));
      } else {
        setEligibleStudents([]);
        setSelectedStudentIdsToAssign([]);
      }
    },
    [selectedExamId, sectionFilter]
  );

  const handleOpenAssignModal = async () => {
    if (!selectedExamId) return;
    setAssignScope("exam");
    setAssignSearch("");
    setShowAssignModal(true);
    await fetchEligibleForScope("exam");
  };

  const handleAssignScopeChange = async (nextScope: "exam" | "all" | "expo") => {
    setAssignScope(nextScope);
    await fetchEligibleForScope(nextScope);
  };

  const filteredEligibleStudents = useMemo(() => {
    const q = assignSearch.trim().toLowerCase();
    if (!q) return eligibleStudents;
    return eligibleStudents.filter((s) => {
      const fullName = `${s.firstName} ${s.lastName}`.toLowerCase();
      return (
        fullName.includes(q) ||
        (s.admissionNo || "").toLowerCase().includes(q) ||
        (s.rollNo || "").toLowerCase().includes(q) ||
        (s.section?.class?.name || "").toLowerCase().includes(q) ||
        (s.section?.name || "").toLowerCase().includes(q)
      );
    });
  }, [eligibleStudents, assignSearch]);

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExamId || selectedStudentIdsToAssign.length === 0) {
      toast.error("Select at least one student to assign.");
      return;
    }
    setAssigningStudents(true);
    const res = await apiAssignStudentsToExam(selectedExamId, {
      studentIds: selectedStudentIdsToAssign,
      distributePaperSets: assignMode === "round_robin",
      paperSetId: assignMode === "single_set" ? assignSingleSetId || undefined : undefined,
      seatPrefix: selectedExam?.paperCode || "SEAT",
    });
    setAssigningStudents(false);
    if (!res.success) {
      toast.error(res.error || "Failed to assign students");
      return;
    }
    toast.success(`Assigned ${res.data?.assignedCount || 0} students to exam`);
    setShowAssignModal(false);
    await loadExamData(selectedExamId);
  };

  const handleGenerateBatch = async () => {
    if (!selectedExam) return;
    if (!isExamPublished) {
      toast.error("Only PUBLISHED examinations can generate official OMR sheets.");
      return;
    }
    const qCount = Number(questionCountOverride || selectedExam.questionCount || 20);
    if (!Number.isFinite(qCount) || qCount < 1 || qCount > 204) {
      toast.error("Question count must be between 1 and 204.");
      return;
    }
    const targetIds =
      selectedAssignmentIds.length > 0
        ? selectedAssignmentIds
        : filteredAssignments.map((a) => a.id);
    if (targetIds.length === 0) {
      toast.error("Assign and select at least one student first.");
      return;
    }

    setSubmittingJob(true);
    const res = await apiGenerateOmrBatch({
      examId: selectedExam.id,
      templateCode,
      optionsPerQuestion,
      questionCount: qCount,
      studentExamIds: targetIds,
      regenerateExisting,
    });
    setSubmittingJob(false);

    if (!res.success || !res.data) {
      toast.error(res.error || "Failed to queue OMR batch generation.");
      return;
    }

    setActiveJob(res.data);
    toast.info(`Queued OMR job for ${res.data.totalRequested} student(s)...`);
  };

  const handleDownloadIndividualPdf = async (sheet: OmrSheetSummaryDto) => {
    try {
      const res = await fetch(
        `/api/examinations/omr/sheets/${encodeURIComponent(sheet.id)}/pdf`
      );
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        toast.error(err?.error || "Failed to download OMR PDF.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `OMR-${sheet.student.rollNo || sheet.student.admissionNo}-Set-${sheet.paperSetCode}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Downloaded personalized OMR PDF");
    } catch {
      toast.error("PDF download failed");
    }
  };

  const handleBulkExport = async (mode: "combined_pdf" | "zip") => {
    if (selectedActiveSheetIds.length === 0) {
      toast.error("Generate OMR sheets for selected students first.");
      return;
    }
    const CHUNK_SIZE = 100;
    const totalBatches = Math.ceil(selectedActiveSheetIds.length / CHUNK_SIZE);
    setExportingBulk(mode);
    try {
      for (let b = 0; b < totalBatches; b += 1) {
        const chunkIds = selectedActiveSheetIds.slice(
          b * CHUNK_SIZE,
          (b + 1) * CHUNK_SIZE
        );
        if (totalBatches > 1) {
          toast.info(`Exporting batch ${b + 1} of ${totalBatches} (${chunkIds.length} sheets)...`);
        }
        const res = await fetch("/api/examinations/omr/export-bulk", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sheetIds: chunkIds, mode }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => null);
          toast.error(err?.error || `Bulk export failed on batch ${b + 1}.`);
          return;
        }
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        const partSuffix = totalBatches > 1 ? `-part${b + 1}of${totalBatches}` : "";
        a.download =
          mode === "zip"
            ? `omr-sheets-${chunkIds.length}${partSuffix}.zip`
            : `omr-sheets-batch-${chunkIds.length}${partSuffix}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      }
      toast.success(
        mode === "zip"
          ? `Exported ${selectedActiveSheetIds.length} individual PDFs in ${totalBatches} ZIP file(s)`
          : `Exported ${selectedActiveSheetIds.length} sheets across ${totalBatches} PDF file(s)`
      );
    } catch {
      toast.error("Bulk export error");
    } finally {
      setExportingBulk("");
    }
  };

  const handleRegenerateSingleSheet = async (sheetId: string) => {
    setRegeneratingSheetId(sheetId);
    const res = await apiRegenerateOmrSheet(sheetId, "Admin UI regeneration");
    setRegeneratingSheetId(null);
    if (!res.success) {
      toast.error(res.error || "Failed to regenerate sheet");
      return;
    }
    toast.success("Old QR token revoked & new personalized OMR sheet minted");
    await loadExamData(selectedExamId);
  };

  const toggleAllVisible = () => {
    if (
      filteredAssignments.length > 0 &&
      filteredAssignments.every((a) => selectedAssignmentIds.includes(a.id))
    ) {
      setSelectedAssignmentIds([]);
    } else {
      setSelectedAssignmentIds(filteredAssignments.map((a) => a.id));
    }
  };

  const handleBulkPrint = async () => {
    if (!selectedExamId || selectedActiveSheetIds.length === 0) {
      toast.warning("Select at least one student with an active generated OMR sheet to print.");
      return;
    }
    if (selectedActiveSheetIds.length > 100) {
      toast.info(
        `Browser direct print supports up to 100 sheets at a time; downloading all ${selectedActiveSheetIds.length} sheets in PDF batches instead.`
      );
      await handleBulkExport("combined_pdf");
      return;
    }

    setExportingBulk("print");
    try {
      const res = await fetch("/api/examinations/omr/export-bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          examId: selectedExamId,
          sheetIds: selectedActiveSheetIds,
          mode: "combined_pdf",
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        toast.error(err?.error || err?.message || `Print export failed (HTTP ${res.status})`);
        return;
      }

      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);

      const iframe = document.createElement("iframe");
      iframe.style.position = "fixed";
      iframe.style.right = "0";
      iframe.style.bottom = "0";
      iframe.style.width = "0";
      iframe.style.height = "0";
      iframe.style.border = "0";
      iframe.src = blobUrl;

      iframe.onload = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch {
          window.open(blobUrl, "_blank", "noopener,noreferrer");
        }
        setTimeout(() => {
          URL.revokeObjectURL(blobUrl);
          iframe.remove();
        }, 60000);
      };

      document.body.appendChild(iframe);
    } catch {
      toast.error("Unable to prepare OMR sheets for printing.");
    } finally {
      setExportingBulk("");
    }
  };

  return (
    <div className="space-y-4">
      <ExaminationNav />

      <PageHeader
        title="OMR Sheets"
        actions={
          selectedExam ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                iconOnly
                tooltip={`Assign School Students (${assignments.length})`}
                onClick={handleOpenAssignModal}
                leftIcon={<UserPlus className="h-4 w-4" />}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                iconOnly
                tooltip="Upload Expo Candidates"
                onClick={() => setShowExpoImportModal(true)}
                className="border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/70 dark:bg-indigo-500/15 text-indigo-800 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-500/25"
                leftIcon={<Upload className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                iconOnly
                tooltip={`Bulk Print (${selectedActiveSheetIds.length})`}
                disabled={Boolean(exportingBulk) || selectedActiveSheetIds.length === 0}
                onClick={() => void handleBulkPrint()}
                className="border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/25"
                leftIcon={
                  exportingBulk === "print" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Printer className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                  )
                }
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                iconOnly
                tooltip={`Bulk PDF (${selectedActiveSheetIds.length})`}
                disabled={Boolean(exportingBulk) || selectedActiveSheetIds.length === 0}
                onClick={() => void handleBulkExport("combined_pdf")}
                leftIcon={
                  exportingBulk === "combined_pdf" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4 text-blue-600 dark:text-sky-400" />
                  )
                }
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                iconOnly
                tooltip={`Bulk ZIP (${selectedActiveSheetIds.length})`}
                disabled={Boolean(exportingBulk) || selectedActiveSheetIds.length === 0}
                onClick={() => void handleBulkExport("zip")}
                leftIcon={
                  exportingBulk === "zip" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileArchive className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                  )
                }
              />
            </div>
          ) : null
        }
      />

      {errorMsg ? (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      {/* Top Exam & Configuration Bar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Examination *
            </label>
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
            >
              {(config?.exams || []).length === 0 ? (
                <option value="">No examinations found</option>
              ) : null}
              {(config?.exams || []).map((ex) => (
                <option key={ex.id} value={ex.id}>
                  [{ex.status}] {ex.title} — {ex.class?.name} ({ex.subject?.name})
                </option>
              ))}
            </select>
            {unpublishedCount > 0 && publishedExams.length === 0 ? (
              <p className="mt-1 text-[11px] text-amber-700">
                Publish your exam in{" "}
                <Link
                  href="/examination/paper-designer"
                  className="font-bold underline"
                >
                  Paper Designer Studio
                </Link>{" "}
                before generating official OMR sheets.
              </p>
            ) : null}
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
              OMR Template Version
            </label>
            <select
              value={templateCode}
              onChange={(e) => handleTemplateSelect(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
            >
              {(config?.templates || []).map((t) => (
                <option key={t.code} value={t.code}>
                  {t.name} (v{t.version})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Question Count
            </label>
            <input
              type="number"
              min="1"
              max="204"
              value={questionCountOverride}
              onChange={(e) => setQuestionCountOverride(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex items-end md:col-span-2">
            <Button
              type="button"
              size="sm"
              iconOnly
              tooltip="Generate OMR"
              onClick={handleGenerateBatch}
              disabled={submittingJob || !isExamPublished}
              className="w-full md:w-auto bg-blue-600 text-white hover:bg-blue-700 disabled:bg-slate-300 dark:disabled:bg-slate-700"
              leftIcon={
                submittingJob ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <QrCode className="h-4 w-4" />
                )
              }
            />
          </div>
        </div>

        {/* Status banner + options */}
        {selectedExam ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  isExamPublished
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-800"
                }`}
              >
                {selectedExam.status}
              </span>
              <span className="text-slate-600">
                Paper Sets:{" "}
                <strong>
                  {selectedExam.paperSets?.length
                    ? selectedExam.paperSets.map((p) => p.setCode).join(", ")
                    : "MASTER ONLY"}
                </strong>
              </span>
              <span className="text-slate-600">
                · Exam Questions: <strong>{selectedExam.questionCount}</strong>
              </span>
              <span className="text-slate-600">
                · Assigned: <strong>{selectedExam.assignedCount}</strong>
              </span>
              <span className="text-slate-600">
                · Active OMRs: <strong>{selectedExam.activeSheetCount}</strong>
              </span>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={regenerateExisting}
                onChange={(e) => setRegenerateExisting(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
              />
              <span>Regenerate &amp; revoke existing active sheets</span>
            </label>
          </div>
        ) : null}

        {selectedExam && !isExamPublished ? (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>Generation Locked:</strong> This examination is currently{" "}
              <strong>{selectedExam.status}</strong>. Publish it in{" "}
              <Link
                href={`/examination/paper-designer?examId=${encodeURIComponent(
                  selectedExam.id
                )}`}
                className="font-bold underline"
              >
                Paper Designer Studio
              </Link>{" "}
              before generating official OMR sheets.
            </span>
          </div>
        ) : null}

        {activeJob ? (
          <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50/70 p-2.5 text-xs text-blue-950">
            <div className="flex items-center justify-between font-semibold">
              <span>
                Batch Job: <code>{activeJob.id.slice(0, 8)}</code> ·{" "}
                {activeJob.status}
              </span>
              <span>
                {activeJob.processedCount} / {activeJob.totalRequested} processed
                {activeJob.failedCount > 0
                  ? ` (${activeJob.failedCount} failed)`
                  : ""}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-blue-200">
              <div
                className="h-full bg-blue-600 transition-all"
                style={{
                  width: `${Math.round(
                    ((activeJob.processedCount + activeJob.failedCount) /
                      Math.max(1, activeJob.totalRequested)) *
                      100
                  )}%`,
                }}
              />
            </div>
          </div>
        ) : null}
      </Card>

      {/* Main Split Studio: Left Students/Sheets + Right Live A4 Preview */}
      {loading ? (
        <Card className="p-10 text-center text-xs text-slate-500">
          Loading personalized OMR workspace...
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* LEFT: Student Roster + Generated OMR Sheets + Job History */}
          <div className="space-y-4 lg:col-span-7">
            <Card className="p-3.5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                  <Users className="h-4 w-4 text-blue-600" />
                  <span>Assigned Students &amp; OMR Sheets</span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search name, roll, adm..."
                      className="rounded-lg border border-slate-200 py-1.5 pl-8 pr-2.5 text-xs focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  {selectedExam?.class?.sections?.length ? (
                    <select
                      value={sectionFilter}
                      onChange={(e) => setSectionFilter(e.target.value)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:outline-none"
                    >
                      <option value="">All Sections</option>
                      {selectedExam.class.sections.map((sec) => (
                        <option key={sec.id} value={sec.id}>
                          Sec {sec.name}
                        </option>
                      ))}
                    </select>
                  ) : null}

                  {selectedExam?.paperSets?.length ? (
                    <select
                      value={paperSetFilter}
                      onChange={(e) => setPaperSetFilter(e.target.value)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:outline-none"
                    >
                      <option value="">All Sets</option>
                      {selectedExam.paperSets.map((ps) => (
                        <option key={ps.id} value={ps.id}>
                          Set {ps.setCode}
                        </option>
                      ))}
                    </select>
                  ) : null}
                </div>
              </div>

              {filteredAssignments.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-10 text-center">
                  <Sparkles className="mb-2 h-6 w-6 text-blue-500" />
                  <p className="text-xs font-bold text-slate-800">
                    No assigned students match this filter
                  </p>
                  <p className="mt-1 max-w-sm text-[11px] text-slate-500">
                    Assign class/section students to this exam (with automatic Round-Robin Paper Set A/B/C/D assignment) before generating personalized OMR sheets.
                  </p>
                  {selectedExam ? (
                    <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleOpenAssignModal}
                        className="bg-blue-600 text-xs text-white hover:bg-blue-700"
                      >
                        <UserPlus className="mr-1.5 h-3.5 w-3.5" /> Assign School Students
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setShowExpoImportModal(true)}
                        className="border-indigo-200 bg-indigo-50 text-xs text-indigo-800 hover:bg-indigo-100"
                      >
                        <Upload className="mr-1.5 h-3.5 w-3.5 text-indigo-600" /> Upload Expo Candidates
                      </Button>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-500">
                        <th className="p-2">
                          <input
                            type="checkbox"
                            checked={
                              filteredAssignments.length > 0 &&
                              filteredAssignments.every((a) =>
                                selectedAssignmentIds.includes(a.id)
                              )
                            }
                            onChange={toggleAllVisible}
                            aria-label="Select all students"
                          />
                        </th>
                        <th className="p-2">Student &amp; Roll</th>
                        <th className="p-2">Set</th>
                        <th className="p-2">OMR Status</th>
                        <th className="p-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredAssignments.map((a) => {
                        const sheet = activeSheetByStudentExamId.get(a.id);
                        const isSelected = selectedAssignmentIds.includes(a.id);
                        const isPreviewing = previewAssignmentId === a.id;

                        return (
                          <tr
                            key={a.id}
                            onClick={() => setPreviewAssignmentId(a.id)}
                            className={`cursor-pointer transition-colors ${
                              isPreviewing
                                ? "bg-blue-50/70"
                                : "hover:bg-slate-50/70"
                            }`}
                          >
                            <td
                              className="p-2"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={(e) =>
                                  setSelectedAssignmentIds((prev) =>
                                    e.target.checked
                                      ? [...prev, a.id]
                                      : prev.filter((id) => id !== a.id)
                                  )
                                }
                              />
                            </td>
                            <td className="p-2">
                              <div className="flex flex-wrap items-center gap-1.5 font-bold text-slate-900">
                                <span>
                                  {a.student.firstName} {a.student.lastName}
                                </span>
                                {a.student.recordType === "EXAM_CANDIDATE" ? (
                                  <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-indigo-800">
                                    Expo
                                  </span>
                                ) : null}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                Roll: {a.student.rollNo || "-"} ·{" "}
                                {a.student.recordType === "EXAM_CANDIDATE" ? "Reg:" : "Adm:"}{" "}
                                {a.student.admissionNo}
                                {a.student.externalSchoolName
                                  ? ` · ${a.student.externalSchoolName}`
                                  : a.student.section
                                  ? ` · Sec ${a.student.section.name}`
                                  : ""}
                              </div>
                            </td>
                            <td className="p-2">
                              <span className="rounded bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white">
                                {a.paperSet?.setCode || "MASTER"}
                              </span>
                            </td>
                            <td className="p-2">
                              {sheet ? (
                                <div className="space-y-0.5">
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                    <CheckCircle2 className="h-3 w-3" /> Active ·
                                    Gen #{sheet.generationNumber}
                                  </span>
                                  <div className="text-[10px] text-slate-400">
                                    QR {sheet.tokenHint} · {sheet.questionCount}Q /{" "}
                                    {sheet.pageCount}P
                                  </div>
                                </div>
                              ) : (
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                                  Pending
                                </span>
                              )}
                            </td>
                            <td
                              className="p-2 text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {sheet ? (
                                <div className="inline-flex items-center gap-1">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                      void handleDownloadIndividualPdf(sheet)
                                    }
                                    className="px-2 py-1 text-[11px]"
                                    title="Download personalized A4 OMR PDF"
                                  >
                                    <Download className="h-3 w-3" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={regeneratingSheetId === sheet.id}
                                    onClick={() =>
                                      void handleRegenerateSingleSheet(sheet.id)
                                    }
                                    className="px-2 py-1 text-[11px]"
                                    title="Revoke old QR and regenerate sheet"
                                  >
                                    {regeneratingSheetId === sheet.id ? (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                      <RefreshCw className="h-3 w-3" />
                                    )}
                                  </Button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setPreviewAssignmentId(a.id)}
                                  className="text-[11px] font-semibold text-blue-600 hover:underline"
                                >
                                  Preview Layout
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            {/* Generation Job History */}
            <Card className="p-3.5">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <History className="h-4 w-4 text-slate-500" />
                <span>Recent OMR Generation Jobs</span>
              </div>
              {!selectedExam?.jobs?.length ? (
                <p className="text-xs text-slate-400">
                  No OMR batch jobs recorded yet for this examination.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {selectedExam.jobs.map((job) => (
                    <div
                      key={job.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            job.status === "COMPLETED"
                              ? "bg-emerald-50 text-emerald-700"
                              : job.status === "FAILED"
                              ? "bg-rose-50 text-rose-700"
                              : "bg-blue-50 text-blue-700"
                          }`}
                        >
                          {job.status}
                        </span>
                        <span className="font-semibold text-slate-800">
                          {job.templateCode} v{job.templateVersion}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {job.processedCount}/{job.totalRequested} sheets ·{" "}
                        {new Date(job.createdAt).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* RIGHT: Live A4 Deterministic OMR Preview */}
          <div className="lg:col-span-5">
            <OmrA4PreviewPane
              renderPayload={previewRenderPayload}
              fallbackPreview={
                selectedExam && config?.school && previewAssignment
                  ? {
                      schoolName: config.school.name,
                      schoolCode: config.school.schoolCode,
                      schoolLogoUrl: config.school.logoUrl,
                      board: config.school.board,
                      city: config.school.city,
                      state: config.school.state,
                      examTitle: selectedExam.title,
                      sessionName: selectedExam.academicSession?.name || "",
                      className: selectedExam.class?.name || "",
                      subjectName: selectedExam.subject?.name || "",
                      studentName: `${previewAssignment.student.firstName} ${previewAssignment.student.lastName}`.trim(),
                      rollNo: previewAssignment.student.rollNo,
                      admissionNo: previewAssignment.student.admissionNo,
                      sectionName: previewAssignment.student.section?.name || null,
                      paperSetCode: previewAssignment.paperSet?.setCode || "MASTER",
                      optionsPerQuestion,
                      questionCount: Math.max(
                        1,
                        Number(questionCountOverride || selectedExam.questionCount || 20)
                      ),
                    }
                  : selectedExam && config?.school
                  ? {
                      schoolName: config.school.name,
                      schoolCode: config.school.schoolCode,
                      schoolLogoUrl: config.school.logoUrl,
                      board: config.school.board,
                      city: config.school.city,
                      state: config.school.state,
                      examTitle: selectedExam.title,
                      sessionName: selectedExam.academicSession?.name || "",
                      className: selectedExam.class?.name || "",
                      subjectName: selectedExam.subject?.name || "",
                      studentName: "SAMPLE STUDENT",
                      rollNo: "001",
                      admissionNo: "ADM-SAMPLE",
                      sectionName: selectedExam.section?.name || "A",
                      paperSetCode: selectedExam.paperSets?.[0]?.setCode || "A",
                      optionsPerQuestion,
                      questionCount: Math.max(
                        1,
                        Number(questionCountOverride || selectedExam.questionCount || 20)
                      ),
                    }
                  : null
              }
            />
          </div>
        </div>
      )}

      {/* Assign Class/Section Students Modal */}
      <Modal
        isOpen={showAssignModal}
        onClose={() => setShowAssignModal(false)}
        title="Assign Class Students & Paper Sets"
        description="Assign active students to this examination and balance Paper Sets (A/B/C/D) automatically."
        size="lg"
      >
        <form onSubmit={handleAssignSubmit} className="space-y-4 text-xs">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
            <div className="flex items-center gap-1.5 font-bold text-slate-800">
              <Layers className="h-3.5 w-3.5 text-blue-600" />
              <span>Paper Set Assignment Policy</span>
            </div>
            <div className="flex flex-wrap gap-3">
              <label className="inline-flex items-center gap-1.5 font-medium">
                <input
                  type="radio"
                  checked={assignMode === "round_robin"}
                  onChange={() => setAssignMode("round_robin")}
                />
                Round-Robin Distribute Across All Paper Sets (A/B/C/D)
              </label>
              <label className="inline-flex items-center gap-1.5 font-medium">
                <input
                  type="radio"
                  checked={assignMode === "single_set"}
                  onChange={() => setAssignMode("single_set")}
                />
                Single Paper Set
              </label>
            </div>
            {assignMode === "single_set" ? (
              <select
                value={assignSingleSetId}
                onChange={(e) => setAssignSingleSetId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="">Master Paper (No Set)</option>
                {(selectedExam?.paperSets || []).map((ps) => (
                  <option key={ps.id} value={ps.id}>
                    Set {ps.setCode}
                  </option>
                ))}
              </select>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => void handleAssignScopeChange("exam")}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                  assignScope === "exam"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Exam Class / Section
              </button>
              <button
                type="button"
                onClick={() => void handleAssignScopeChange("all")}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                  assignScope === "all"
                    ? "bg-white text-blue-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                All School Students
              </button>
              <button
                type="button"
                onClick={() => void handleAssignScopeChange("expo")}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                  assignScope === "expo"
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Expo Candidates Pool
              </button>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={assignSearch}
                onChange={(e) => setAssignSearch(e.target.value)}
                placeholder="Filter name, adm no, class..."
                className="w-44 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] outline-none focus:border-blue-400"
              />
              <button
                type="button"
                onClick={() =>
                  setSelectedStudentIdsToAssign(filteredEligibleStudents.map((s) => s.id))
                }
                className="font-semibold text-blue-600 hover:underline"
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setSelectedStudentIdsToAssign([])}
                className="font-semibold text-slate-500 hover:underline"
              >
                None
              </button>
            </div>
          </div>

          <div className="max-h-64 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
            {loadingEligible ? (
              <p className="flex items-center justify-center gap-2 py-6 text-slate-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading students...
              </p>
            ) : filteredEligibleStudents.length === 0 ? (
              <div className="py-6 text-center text-slate-400 space-y-2">
                <p>
                  {assignScope === "expo"
                    ? "No Expo / external candidates uploaded yet for this school."
                    : assignScope === "exam"
                    ? "No active admitted students in this exam's class/section yet."
                    : "No matching enrolled students found in this school."}
                </p>
                {assignScope === "expo" ? (
                  <button
                    type="button"
                    onClick={() => {
                      setShowAssignModal(false);
                      setShowExpoImportModal(true);
                    }}
                    className="font-semibold text-indigo-600 hover:underline"
                  >
                    + Upload Expo Registration Sheet (.xlsx / .csv)
                  </button>
                ) : null}
              </div>
            ) : (
              filteredEligibleStudents.map((stu) => {
                const checked = selectedStudentIdsToAssign.includes(stu.id);
                return (
                  <label
                    key={stu.id}
                    className="flex cursor-pointer items-center justify-between rounded px-2 py-1.5 hover:bg-slate-50"
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setSelectedStudentIdsToAssign((prev) =>
                            e.target.checked
                              ? [...prev, stu.id]
                              : prev.filter((id) => id !== stu.id)
                          )
                        }
                      />
                      <strong>
                        {stu.firstName} {stu.lastName}
                      </strong>
                      {stu.recordType === "EXAM_CANDIDATE" ? (
                        <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-indigo-800">
                          {stu.expoCampaign || "Expo"}
                        </span>
                      ) : null}
                    </span>
                    <span className="text-slate-500">
                      Roll: {stu.rollNo || "-"} · {stu.admissionNo} ·{" "}
                      {stu.externalSchoolName ||
                        `${stu.section?.class?.name ? `${stu.section.class.name} - ` : "Sec "}${
                          stu.section?.name || "-"
                        }`}
                    </span>
                  </label>
                );
              })
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAssignModal(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={assigningStudents || selectedStudentIdsToAssign.length === 0}
              className="bg-blue-600 text-white hover:bg-blue-700"
            >
              {assigningStudents
                ? "Assigning..."
                : `Assign ${selectedStudentIdsToAssign.length} Student(s)`}
            </Button>
          </div>
        </form>
      </Modal>

      {selectedExam ? (
        <ExpoCandidatesImportModal
          isOpen={showExpoImportModal}
          onClose={() => setShowExpoImportModal(false)}
          examId={selectedExam.id}
          examTitle={selectedExam.title}
          examClassName={selectedExam.class?.name}
          onImported={() => loadExamData(selectedExam.id)}
        />
      ) : null}
    </div>
  );
};

