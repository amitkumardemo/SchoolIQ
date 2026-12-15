"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  ScanLine,
  Upload,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  Eye,
  Sliders,
  Pencil,
  History,
  ZoomIn,
  ZoomOut,
  FileSearch,
  Trash2,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { ExaminationNav } from "./ExaminationNav";
import { OmrCameraCaptureModal } from "./OmrCameraCaptureModal";
import type {
  OmrCalibrationConfig,
  OmrConfigExamOption,
  OmrScanJobDto,
  OmrScanPageDto,
  OmrScanResponseDto,
} from "@/types/examinations";
import {
  apiBatchGradeOmrScan,
  apiFetchOmrConfig,
  apiFetchOmrScanDetail,
  apiFetchOmrScanResponses,
  apiFetchOmrScans,
  apiInstantGradeOmrPage,
  apiPublishOmrScanResults,
  apiReprocessOmrScan,
  apiSubmitOmrManualReview,
  apiUploadOmrScan,
  type BatchOmrScanResponseDto,
  type BatchOmrStudentResultDto,
  type InstantOmrResultDto,
} from "@/services/examinationsApiService";

const STATUS_BADGE: Record<string, string> = {
  COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  NEEDS_REVIEW: "bg-amber-50 text-amber-800 border-amber-200",
  PARTIAL_FAILED: "bg-orange-50 text-orange-800 border-orange-200",
  FAILED: "bg-rose-50 text-rose-700 border-rose-200",
  QUEUED: "bg-blue-50 text-blue-700 border-blue-200",
  PROCESSING: "bg-indigo-50 text-indigo-700 border-indigo-200",
};

const RESP_BADGE: Record<string, string> = {
  DETECTED: "bg-emerald-50 text-emerald-700",
  BLANK: "bg-slate-100 text-slate-600",
  MULTIPLE_MARKS: "bg-rose-50 text-rose-700",
  AMBIGUOUS: "bg-amber-50 text-amber-800",
  LOW_CONFIDENCE: "bg-orange-50 text-orange-800",
  INVALID_SHEET: "bg-rose-100 text-rose-900",
};

export const OmrScannerView: React.FC = () => {
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [exams, setExams] = useState<OmrConfigExamOption[]>([]);
  const [selectedExamId, setSelectedExamId] = useState("");
  const [scans, setScans] = useState<OmrScanJobDto[]>([]);
  const [selectedScanId, setSelectedScanId] = useState("");
  const [scanDetail, setScanDetail] = useState<OmrScanJobDto | null>(null);
  const [selectedPageId, setSelectedPageId] = useState("");
  const [responses, setResponses] = useState<OmrScanResponseDto[]>([]);

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [reprocessing, setReprocessing] = useState(false);
  const [approvingPage, setApprovingPage] = useState(false);
  const [instantGrading, setInstantGrading] = useState(false);
  const [instantResult, setInstantResult] = useState<InstantOmrResultDto | null>(null);
  const [batchResult, setBatchResult] = useState<BatchOmrScanResponseDto | null>(null);
  const [publishingBatch, setPublishingBatch] = useState(false);
  const [showTechDebug, setShowTechDebug] = useState(false);

  // Upload & calibration options
  const [showCalibration, setShowCalibration] = useState(false);
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [calib, setCalib] = useState<OmrCalibrationConfig>({
    filledThreshold: 0.42,
    emptyThreshold: 0.11,
    ambiguousMinThreshold: 0.12,
    minMarkerConfidence: 0.55,
    minQrConfidence: 0.5,
    renderDpi: 220,
  });

  // Reviewer view filters
  const [imageKind, setImageKind] = useState<"aligned" | "raw">("aligned");
  const [imageZoom, setImageZoom] = useState(1);
  const [onlyNeedsReview, setOnlyNeedsReview] = useState(false);

  // Manual Correction Modal
  const [editingResponse, setEditingResponse] = useState<OmrScanResponseDto | null>(
    null
  );
  const [correctedOption, setCorrectedOption] = useState<string>("A");
  const [correctionReason, setCorrectionReason] = useState("");
  const [savingCorrection, setSavingCorrection] = useState(false);

  const refreshScanListAndDetail = useCallback(
    async (examId: string, focusScanId?: string) => {
      const listRes = await apiFetchOmrScans({
        examId: examId || undefined,
        limit: 30,
      });
      if (!listRes.success || !listRes.data) return;
      const list = listRes.data.scans || [];
      setScans(list);

      const targetId = focusScanId || selectedScanId || list[0]?.id || "";
      if (targetId && list.some((s) => s.id === targetId)) {
        setSelectedScanId(targetId);
        const detRes = await apiFetchOmrScanDetail(targetId);
        if (detRes.success && detRes.data) {
          setScanDetail(detRes.data);
          const pages = detRes.data.pages || [];
          const nextPageId =
            pages.find((p) => p.id === selectedPageId)?.id || pages[0]?.id || "";
          setSelectedPageId(nextPageId);
          if (nextPageId) {
            const respRes = await apiFetchOmrScanResponses(targetId, {
              scanPageId: nextPageId,
            });
            if (respRes.success && respRes.data) {
              setResponses(respRes.data);
            }
          } else {
            setResponses([]);
          }
        }
      } else {
        setSelectedScanId("");
        setScanDetail(null);
        setSelectedPageId("");
        setResponses([]);
      }
    },
    [selectedScanId, selectedPageId]
  );

  // Boot exams + scans cleanly
  useEffect(() => {
    let active = true;
    void apiFetchOmrConfig().then((res) => {
      if (!active) return;
      if (!res.success || !res.data) {
        setLoading(false);
        return;
      }
      const list = res.data.exams || [];
      setExams(list);
      const published = list.filter((e) => e.status === "PUBLISHED");
      const firstId = published[0]?.id || list[0]?.id || "";
      setSelectedExamId(firstId);
      if (!firstId) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  // Load scan jobs when selectedExamId changes
  useEffect(() => {
    if (!selectedExamId) return;
    let active = true;
    void apiFetchOmrScans({ examId: selectedExamId, limit: 30 }).then((res) => {
      if (!active) return;
      setLoading(false);
      if (!res.success || !res.data) return;
      const list = res.data.scans || [];
      setScans(list);
      setSelectedScanId(list[0]?.id || "");
      setScanDetail(null);
      setSelectedPageId("");
      setResponses([]);
    });
    return () => {
      active = false;
    };
  }, [selectedExamId]);

  // Load scan detail when selectedScanId changes
  useEffect(() => {
    if (!selectedScanId) return;
    let active = true;
    void apiFetchOmrScanDetail(selectedScanId).then((res) => {
      if (!active) return;
      if (!res.success || !res.data) return;
      setScanDetail(res.data);
      const firstPageId = res.data.pages?.[0]?.id || "";
      setSelectedPageId(firstPageId);
      setResponses([]);
    });
    return () => {
      active = false;
    };
  }, [selectedScanId]);

  // Load responses when selectedPageId changes
  useEffect(() => {
    if (!selectedScanId || !selectedPageId) return;
    let active = true;
    void apiFetchOmrScanResponses(selectedScanId, {
      scanPageId: selectedPageId,
    }).then((res) => {
      if (!active) return;
      if (res.success && res.data) {
        setResponses(res.data);
      }
    });
    return () => {
      active = false;
    };
  }, [selectedScanId, selectedPageId]);

  // Poll active QUEUED / PROCESSING scan job cleanly
  useEffect(() => {
    const activeJob = scans.find((s) =>
      ["QUEUED", "PROCESSING"].includes(s.status)
    );
    if (!activeJob) return;

    const timer = setInterval(() => {
      void refreshScanListAndDetail(selectedExamId, activeJob.id);
    }, 1500);
    return () => clearInterval(timer);
  }, [scans, selectedExamId, refreshScanListAndDetail]);

  const selectedPage: OmrScanPageDto | null = useMemo(() => {
    if (!scanDetail?.pages?.length) return null;
    return (
      scanDetail.pages.find((p) => p.id === selectedPageId) ||
      scanDetail.pages[0] ||
      null
    );
  }, [scanDetail, selectedPageId]);

  const visibleResponses = useMemo(() => {
    if (!onlyNeedsReview) return responses;
    return responses.filter((r) => r.needsReview);
  }, [responses, onlyNeedsReview]);

  const uncertainCount = useMemo(
    () => responses.filter((r) => r.needsReview).length,
    [responses]
  );

  const handleFileUpload = async (file: File) => {
    if (!selectedExamId) {
      toast.error("Select an examination before uploading scanned sheets.");
      return;
    }
    setUploading(true);
    const res = await apiUploadOmrScan({
      examId: selectedExamId,
      file,
      allowDuplicate,
      calibrationConfig: calib,
    });
    setUploading(false);

    if (!res.success || !res.data) {
      toast.error(res.error || "Failed to ingest OMR scan");
      return;
    }

    toast.success(
      `Uploaded "${res.data.originalFileName}". Matching answer key & generating results...`
    );
    await refreshScanListAndDetail(selectedExamId, res.data.id);
    const batchRes = await apiBatchGradeOmrScan(res.data.id);
    if (batchRes.success && batchRes.data) {
      setBatchResult(batchRes.data);
      toast.success(
        `Results ready for ${batchRes.data.gradedCount} student(s)!`
      );
    }
  };

  const handleReprocess = async () => {
    if (!scanDetail) return;
    setReprocessing(true);
    const res = await apiReprocessOmrScan(scanDetail.id, calib);
    setReprocessing(false);
    if (!res.success) {
      toast.error(res.error || "Reprocessing failed");
      return;
    }
    toast.info("Reprocessing scan with updated OpenCV calibration...");
    await refreshScanListAndDetail(selectedExamId, scanDetail.id);
  };

  const handleApproveAllFlagged = async () => {
    if (!scanDetail || !selectedPage) return;
    const flagged = responses.filter((r) => r.needsReview);
    if (flagged.length === 0) return;

    setApprovingPage(true);
    const payload = flagged.map((r) => ({
      responseId: r.id,
      correctedOption: (r.finalOption || r.detectedOption || "").trim() || null,
      reason: "Approved detected OMR response",
    }));
    const res = await apiSubmitOmrManualReview(scanDetail.id, payload);
    setApprovingPage(false);

    if (!res.success) {
      toast.error(res.error || "Failed to approve flagged responses");
      return;
    }
    toast.success(`Approved ${flagged.length} response(s) — scan is ready for result evaluation!`);
    await refreshScanListAndDetail(selectedExamId, scanDetail.id);
  };

  const handleInstantResult = async () => {
    if (!scanDetail || !selectedPage) return;
    setInstantGrading(true);
    const [singleRes, batchRes] = await Promise.all([
      apiInstantGradeOmrPage(scanDetail.id, selectedPage.id),
      apiBatchGradeOmrScan(scanDetail.id),
    ]);
    setInstantGrading(false);
    if (!singleRes.success || !singleRes.data) {
      toast.error(singleRes.error || "Could not compute instant result");
      return;
    }
    setInstantResult(singleRes.data);
    if (batchRes.success && batchRes.data) {
      setBatchResult(batchRes.data);
    }
    toast.success(
      `Result: ${singleRes.data.obtainedMarks}/${singleRes.data.maxMarks} (${singleRes.data.percentage}%)`
    );
    await refreshScanListAndDetail(selectedExamId, scanDetail.id);
  };

  const handlePublishBatchResults = async () => {
    if (!scanDetail) return;
    setPublishingBatch(true);
    const res = await apiPublishOmrScanResults(scanDetail.id);
    setPublishingBatch(false);
    if (!res.success || !res.data) {
      toast.error(res.error || "Failed to publish results");
      return;
    }
    setBatchResult(res.data);
    toast.success(
      `Published ${res.data.publishedCount} student result(s) to Published Results!`
    );
  };

  const handleDownloadBatchCsv = () => {
    if (!batchResult || batchResult.students.length === 0) return;
    const headers = [
      "Rank",
      "Student Name",
      "Admission / Reg No",
      "Roll No",
      "Class",
      "Section",
      "Paper Set",
      "Correct",
      "Wrong",
      "Blank",
      "Obtained Marks",
      "Max Marks",
      "Percentage",
    ];
    const rows = batchResult.students.map((st) => [
      st.rank,
      `"${st.studentName.replace(/"/g, '""')}"`,
      st.admissionNo,
      st.rollNo,
      `"${st.className}"`,
      st.sectionName,
      st.paperSetCode,
      st.correctCount,
      st.incorrectCount,
      st.unansweredCount,
      st.obtainedMarks,
      st.maxMarks,
      `${st.percentage}%`,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(batchResult.examTitle || "omr_results").replace(/\s+/g, "_")}_results.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintStudentResultCard = (st: BatchOmrStudentResultDto) => {
    if (!batchResult) return;
    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${st.studentName} - Result Card</title>
  <style>
    body { font-family: Arial, sans-serif; padding: 24px; color: #0f172a; }
    .card { max-width: 760px; margin: 0 auto; border: 2px solid #132b42; border-radius: 10px; padding: 20px; }
    .header { text-align: center; border-bottom: 2px solid #132b42; padding-bottom: 12px; margin-bottom: 16px; }
    .school { font-size: 20px; font-weight: 800; color: #132b42; }
    .sub { font-size: 12px; color: #64748b; margin-top: 2px; }
    .exam { font-size: 14px; font-weight: 700; color: #245b85; margin-top: 6px; }
    .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 13px; margin-bottom: 16px; background: #f8fafc; padding: 12px; border-radius: 8px; }
    .score-box { display: flex; justify-content: space-around; background: #132b42; color: #fff; padding: 12px; border-radius: 8px; margin-bottom: 16px; text-align: center; }
    .score-val { font-size: 18px; font-weight: 800; }
    .score-lbl { font-size: 11px; opacity: 0.85; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: center; }
    th { background: #eff4f8; color: #132b42; }
    .ok { color: #15803d; font-weight: 700; }
    .bad { color: #b91c1c; font-weight: 700; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div class="school">${batchResult.school.name}</div>
      <div class="sub">${[batchResult.school.city, batchResult.school.state].filter(Boolean).join(", ")}</div>
      <div class="exam">${batchResult.examTitle} · OFFICIAL OMR RESULT CARD</div>
    </div>
    <div class="meta">
      <div><strong>Student Name:</strong> ${st.studentName}</div>
      <div><strong>Adm / Reg No:</strong> ${st.admissionNo}</div>
      <div><strong>Class &amp; Sec:</strong> ${st.className} - ${st.sectionName}</div>
      <div><strong>Paper Set / Rank:</strong> Set ${st.paperSetCode} · Rank #${st.rank}</div>
    </div>
    <div class="score-box">
      <div><div class="score-val">${st.obtainedMarks} / ${st.maxMarks}</div><div class="score-lbl">SCORE</div></div>
      <div><div class="score-val">${st.percentage}%</div><div class="score-lbl">PERCENTAGE</div></div>
      <div><div class="score-val">${st.correctCount}</div><div class="score-lbl">CORRECT</div></div>
      <div><div class="score-val">${st.incorrectCount}</div><div class="score-lbl">WRONG</div></div>
      <div><div class="score-val">${st.unansweredCount}</div><div class="score-lbl">BLANK</div></div>
    </div>
    <table>
      <thead><tr><th>Q.No</th><th>Marked</th><th>Answer Key</th><th>Marks</th><th>Status</th></tr></thead>
      <tbody>
        ${st.questions
          .map(
            (q) => `<tr>
              <td>Q${q.printedQuestionNumber}</td>
              <td>${q.markedOption || "-"}</td>
              <td>${q.correctOptions.join("/") || "-"}</td>
              <td>${q.marksAwarded}</td>
              <td class="${q.isBlank ? "" : q.isCorrect ? "ok" : "bad"}">${
              q.isBlank ? "Blank" : q.isCorrect ? "✓ Correct" : "✗ Wrong"
            }</td>
            </tr>`
          )
          .join("")}
      </tbody>
    </table>
  </div>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`;
    const w = window.open("", "_blank");
    if (w) {
      w.document.open();
      w.document.write(html);
      w.document.close();
    }
  };

  const openCorrectionModal = (r: OmrScanResponseDto) => {
    setEditingResponse(r);
    setCorrectedOption(r.finalOption || r.detectedOption || "BLANK");
    setCorrectionReason("");
  };

  const handleSaveCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scanDetail || !editingResponse) return;
    if (correctionReason.trim().length < 3) {
      toast.error("Provide a brief reason for audit log compliance.");
      return;
    }

    setSavingCorrection(true);
    const res = await apiSubmitOmrManualReview(scanDetail.id, [
      {
        responseId: editingResponse.id,
        correctedOption: correctedOption === "BLANK" ? null : correctedOption,
        reason: correctionReason.trim(),
      },
    ]);
    setSavingCorrection(false);

    if (!res.success) {
      toast.error(res.error || "Failed to save manual correction");
      return;
    }

    toast.success(`Q${editingResponse.printedQuestionNumber} updated & audit logged`);
    setEditingResponse(null);
    await refreshScanListAndDetail(selectedExamId, scanDetail.id);
  };

  return (
    <div className="space-y-4">
      <ExaminationNav />

      <PageHeader
        title="OMR Scanner"
        subtitle="Upload scanned PDFs or mobile photos, verify QR identity, align 4 corner fiducials, and inspect deterministic OpenCV bubble detections."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/settings/exam-branding"
              className="inline-flex items-center rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Exam Branding (Logo &amp; Sign)
            </a>
            {scanDetail ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={reprocessing}
                onClick={handleReprocess}
                className="text-xs"
              >
                {reprocessing ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                )}
                Reprocess Scan
              </Button>
            ) : null}
          </div>
        }
      />

      {/* Upload + Calibration Bar */}
      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Target Examination
            </label>
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
            >
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  [{ex.status}] {ex.title} — {ex.class?.name} ({ex.subject?.name})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-7">
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Upload OMR Scan (PDF Multi-Page, JPG, PNG · Max 25MB)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,image/jpeg,image/png,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileUpload(file);
                  e.target.value = "";
                }}
              />
              <Button
                type="button"
                disabled={uploading || !selectedExamId}
                onClick={() => fileInputRef.current?.click()}
                className="bg-blue-600 text-xs text-white hover:bg-blue-700"
              >
                {uploading ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="mr-1.5 h-3.5 w-3.5" />
                )}
                {uploading ? "Uploading to Worker..." : "Select & Upload Scan File"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={uploading}
                onClick={() => setShowCameraModal(true)}
                className="text-xs"
              >
                Scan with Camera
              </Button>

              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={allowDuplicate}
                  onChange={(e) => setAllowDuplicate(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                />
                <span>Allow duplicate file hash</span>
              </label>
            </div>
          </div>
        </div>

        {showCalibration ? (
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-6">
            <label>
              <span className="block font-semibold text-slate-600">Filled ≥</span>
              <input
                type="number"
                step="0.02"
                min="0.25"
                max="0.85"
                value={calib.filledThreshold}
                onChange={(e) =>
                  setCalib((c) => ({ ...c, filledThreshold: Number(e.target.value) }))
                }
                className="mt-1 w-full rounded border border-slate-200 bg-white px-2 py-1"
              />
            </label>
            <label>
              <span className="block font-semibold text-slate-600">Empty ≤</span>
              <input
                type="number"
                step="0.02"
                min="0.05"
                max="0.4"
                value={calib.emptyThreshold}
                onChange={(e) =>
                  setCalib((c) => ({ ...c, emptyThreshold: Number(e.target.value) }))
                }
                className="mt-1 w-full rounded border border-slate-200 bg-white px-2 py-1"
              />
            </label>
            <label>
              <span className="block font-semibold text-slate-600">Ambiguous ≥</span>
              <input
                type="number"
                step="0.02"
                min="0.08"
                max="0.45"
                value={calib.ambiguousMinThreshold}
                onChange={(e) =>
                  setCalib((c) => ({
                    ...c,
                    ambiguousMinThreshold: Number(e.target.value),
                  }))
                }
                className="mt-1 w-full rounded border border-slate-200 bg-white px-2 py-1"
              />
            </label>
            <label>
              <span className="block font-semibold text-slate-600">Min Marker Conf</span>
              <input
                type="number"
                step="0.05"
                min="0.3"
                max="0.95"
                value={calib.minMarkerConfidence}
                onChange={(e) =>
                  setCalib((c) => ({ ...c, minMarkerConfidence: Number(e.target.value) }))
                }
                className="mt-1 w-full rounded border border-slate-200 bg-white px-2 py-1"
              />
            </label>
            <label>
              <span className="block font-semibold text-slate-600">Min QR Conf</span>
              <input
                type="number"
                step="0.05"
                min="0.3"
                max="0.95"
                value={calib.minQrConfidence}
                onChange={(e) =>
                  setCalib((c) => ({ ...c, minQrConfidence: Number(e.target.value) }))
                }
                className="mt-1 w-full rounded border border-slate-200 bg-white px-2 py-1"
              />
            </label>
            <label>
              <span className="block font-semibold text-slate-600">PDF DPI</span>
              <input
                type="number"
                step="10"
                min="150"
                max="350"
                value={calib.renderDpi}
                onChange={(e) =>
                  setCalib((c) => ({ ...c, renderDpi: Number(e.target.value) }))
                }
                className="mt-1 w-full rounded border border-slate-200 bg-white px-2 py-1"
              />
            </label>
          </div>
        ) : null}
      </Card>

      {loading ? (
        <Card className="p-10 text-center text-xs text-slate-500">
          Loading OMR Scanner workspace...
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* LEFT: Scan Jobs & Multi-Page Sheet Navigator */}
          <div className="space-y-4 lg:col-span-3">
            <Card className="p-3">
              <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-900">
                <span className="flex items-center gap-1.5">
                  <History className="h-3.5 w-3.5 text-blue-600" />
                  Scan Jobs ({scans.length})
                </span>
              </div>

              {scans.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  No scans uploaded yet for this exam.
                </div>
              ) : (
                <div className="max-h-[260px] space-y-1.5 overflow-y-auto pr-0.5">
                  {scans.map((job) => (
                    <div
                      key={job.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedScanId(job.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") setSelectedScanId(job.id);
                      }}
                      className={`w-full cursor-pointer rounded-lg border p-2.5 text-left text-xs transition-colors ${
                        selectedScanId === job.id
                          ? "border-blue-500 bg-blue-50/70"
                          : "border-slate-200 bg-white hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate font-bold text-slate-900">
                          {job.originalFileName}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[9px] font-bold ${
                              STATUS_BADGE[job.status] || "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {job.status}
                          </span>
                          <button
                            type="button"
                            title="Delete scan job"
                            onClick={async (e) => {
                              e.stopPropagation();
                              try {
                                const res = await fetch(
                                  `/api/examinations/omr/scans/${encodeURIComponent(job.id)}`,
                                  { method: "DELETE" }
                                );
                                if (!res.ok) throw new Error("Failed to delete scan job");
                                setScans((prev) => prev.filter((s) => s.id !== job.id));
                                if (selectedScanId === job.id) {
                                  setSelectedScanId("");
                                }
                                toast.success("Scan job deleted");
                              } catch {
                                toast.error("Could not delete scan job");
                              }
                            }}
                            className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500">
                        <span>
                          {job.processedPages}/{job.totalPages} pages ·{" "}
                          {job.flaggedPages} flagged
                        </span>
                        <span>{new Date(job.createdAt).toLocaleTimeString()}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Scanned Pages List inside selected Scan Job */}
            {scanDetail ? (
              <Card className="p-3">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-900">
                  <FileSearch className="h-3.5 w-3.5 text-blue-600" />
                  <span>Detected Pages ({scanDetail.pages?.length || 0})</span>
                </div>

                {!scanDetail.pages?.length ? (
                  <p className="py-4 text-center text-xs text-slate-400">
                    {["QUEUED", "PROCESSING"].includes(scanDetail.status)
                      ? "OpenCV vision pipeline running..."
                      : scanDetail.errorSummary || "No pages extracted."}
                  </p>
                ) : (
                  <div className="max-h-[340px] space-y-1.5 overflow-y-auto pr-0.5">
                    {scanDetail.pages.map((pg) => (
                      <button
                        key={pg.id}
                        type="button"
                        onClick={() => setSelectedPageId(pg.id)}
                        className={`w-full rounded-lg border p-2.5 text-left text-xs transition-colors ${
                          selectedPageId === pg.id
                            ? "border-blue-500 bg-blue-50/70"
                            : "border-slate-200 bg-white hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900">
                            Scan Page #{pg.pageIndex}
                            {pg.detectedOmrPage ? ` (OMR P${pg.detectedOmrPage})` : ""}
                          </span>
                          {pg.status === "PROCESSED" ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5 text-rose-600" />
                          )}
                        </div>
                        {pg.student ? (
                          <div className="mt-1 text-[11px] font-semibold text-slate-800">
                            {pg.student.firstName} {pg.student.lastName} · Roll{" "}
                            {pg.student.rollNo || "-"} · Set{" "}
                            {pg.paperSetCode || "MASTER"}
                          </div>
                        ) : (
                          <div className="mt-1 text-[11px] font-medium text-rose-700">
                            {pg.qrStatus || pg.status}
                          </div>
                        )}
                        <div className="mt-0.5 text-[10px] text-slate-500">
                          QR: {pg.qrStatus || "-"} · Align:{" "}
                          {pg.alignmentConfidence !== null &&
                          pg.alignmentConfidence !== undefined
                            ? `${Math.round(pg.alignmentConfidence * 100)}%`
                            : "-"}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </Card>
            ) : null}
          </div>

          {/* CENTER + RIGHT: Scanned Image Preview & Response Reviewer */}
          {selectedPage ? (
            <>
              {/* Aligned Scanned Image Preview */}
              <div className="lg:col-span-4">
                <Card className="flex h-[680px] flex-col overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setImageKind("aligned")}
                        className={`rounded px-2 py-1 text-[11px] font-bold ${
                          imageKind === "aligned"
                            ? "bg-blue-600 text-white"
                            : "bg-white text-slate-700"
                        }`}
                      >
                        Aligned + Detections
                      </button>
                      <button
                        type="button"
                        onClick={() => setImageKind("raw")}
                        className={`rounded px-2 py-1 text-[11px] font-bold ${
                          imageKind === "raw"
                            ? "bg-blue-600 text-white"
                            : "bg-white text-slate-700"
                        }`}
                      >
                        Raw Upload
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setImageZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))
                        }
                        className="rounded border border-slate-200 bg-white p-1"
                      >
                        <ZoomOut className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-10 text-center text-[11px] font-semibold">
                        {Math.round(imageZoom * 100)}%
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setImageZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))
                        }
                        className="rounded border border-slate-200 bg-white p-1"
                      >
                        <ZoomIn className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 overflow-auto bg-slate-200/70 p-3">
                    {selectedPage.status !== "PROCESSED" && imageKind === "aligned" ? (
                      <div className="mb-2 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
                        <strong>Alignment/QR Diagnostic:</strong>{" "}
                        {String(
                          (selectedPage.diagnostics as Record<string, unknown>)?.error ||
                            selectedPage.qrStatus ||
                            selectedPage.status
                        )}
                      </div>
                    ) : null}

                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/examinations/omr/scans/${encodeURIComponent(
                        selectedPage.scanJobId
                      )}/pages/${encodeURIComponent(
                        selectedPage.id
                      )}/image?kind=${imageKind}`}
                      alt={`Scanned OMR Page ${selectedPage.pageIndex}`}
                      style={{ width: `${Math.round(100 * imageZoom)}%` }}
                      className="mx-auto max-w-none rounded bg-white shadow ring-1 ring-slate-300"
                    />
                  </div>
                </Card>
              </div>

              {/* Extracted Responses + Manual Override Reviewer */}
              <div className="lg:col-span-5">
                <Card className="flex h-[680px] flex-col overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3.5 py-2.5 text-xs">
                    <div>
                      <div className="flex items-center gap-1.5 font-bold text-slate-900">
                        <ScanLine className="h-4 w-4 text-blue-600" />
                        <span>
                          {selectedPage.student
                            ? `${selectedPage.student.firstName} ${selectedPage.student.lastName}`
                            : `Scan Page #${selectedPage.pageIndex}`}
                        </span>
                        {selectedPage.paperSetCode ? (
                          <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-white">
                            Set {selectedPage.paperSetCode}
                          </span>
                        ) : null}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {responses.length} extracted · {uncertainCount} flagged for manual review
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {selectedPage.status === "PROCESSED" ? (
                        <Button
                          type="button"
                          size="sm"
                          disabled={instantGrading}
                          onClick={() => void handleInstantResult()}
                          className="h-7 bg-indigo-600 px-2.5 text-[11px] font-bold text-white hover:bg-indigo-700"
                        >
                          {instantGrading ? (
                            <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                          ) : (
                            <CheckCircle2 className="mr-1 h-3 w-3" />
                          )}
                          Check Result Now
                        </Button>
                      ) : null}

                      {uncertainCount > 0 ? (
                        <Button
                          type="button"
                          size="sm"
                          disabled={approvingPage}
                          onClick={() => void handleApproveAllFlagged()}
                          className="h-7 bg-emerald-600 px-2.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                        >
                          {approvingPage ? (
                            <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                          ) : (
                            <CheckCircle2 className="mr-1 h-3 w-3" />
                          )}
                          Approve ({uncertainCount})
                        </Button>
                      ) : null}

                      <button
                        type="button"
                        onClick={() => setShowTechDebug((v) => !v)}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        {showTechDebug ? "Hide Tech Ratios" : "Technical Debug"}
                      </button>

                      {batchResult && batchResult.students.length > 0 ? (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={handleDownloadBatchCsv}
                            className="h-7 border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                          >
                            Download Excel (.csv)
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            disabled={publishingBatch}
                            onClick={() => void handlePublishBatchResults()}
                            className="h-7 bg-emerald-600 px-2.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                          >
                            {publishingBatch ? "Publishing..." : "Publish Results"}
                          </Button>
                        </>
                      ) : null}

                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                        <input
                          type="checkbox"
                          checked={onlyNeedsReview}
                          onChange={(e) => setOnlyNeedsReview(e.target.checked)}
                          className="h-3.5 w-3.5 rounded"
                        />
                        Needs Review ({uncertainCount})
                      </label>
                    </div>
                  </div>

                  {instantResult ? (
                    <div className="mb-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-indigo-950">
                            {instantResult.studentName} · Score: {instantResult.obtainedMarks} /{" "}
                            {instantResult.maxMarks} ({instantResult.percentage}%)
                          </div>
                          <div className="mt-0.5 text-[11px] text-indigo-800">
                            Correct: <strong>{instantResult.correctCount}</strong> · Wrong:{" "}
                            <strong>{instantResult.incorrectCount}</strong> · Blank:{" "}
                            <strong>{instantResult.unansweredCount}</strong>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setInstantResult(null)}
                          className="text-[11px] font-semibold text-indigo-700 hover:underline"
                        >
                          Hide
                        </button>
                      </div>
                      <div className="mt-2 grid max-h-36 grid-cols-3 gap-1.5 overflow-y-auto sm:grid-cols-5">
                        {instantResult.questions.map((gq) => (
                          <div
                            key={gq.printedQuestionNumber}
                            className={`rounded-lg border px-2 py-1 text-[11px] ${
                              gq.isBlank
                                ? "border-slate-200 bg-white text-slate-500"
                                : gq.isCorrect
                                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                                : "border-rose-200 bg-rose-50 text-rose-900"
                            }`}
                          >
                            <span className="font-bold">Q{gq.printedQuestionNumber}:</span>{" "}
                            {gq.markedOption || "-"} (Key: {gq.correctOptions.join("/") || "-"})
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {batchResult && batchResult.students.length > 0 ? (
                    <div className="mb-3 rounded-xl border border-slate-200 bg-white p-3 text-xs">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="font-bold text-slate-900">
                          Batch Analyzed Results ({batchResult.gradedCount} Student(s))
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Click Print Card for school-branded marksheet
                        </span>
                      </div>
                      <div className="max-h-36 overflow-auto rounded-lg border border-slate-200">
                        <table className="w-full text-left text-[11px]">
                          <thead className="sticky top-0 bg-slate-100 text-slate-700">
                            <tr>
                              <th className="px-2 py-1">Rank</th>
                              <th className="px-2 py-1">Student</th>
                              <th className="px-2 py-1">Score</th>
                              <th className="px-2 py-1">C / W / B</th>
                              <th className="px-2 py-1 text-right">Result Card</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {batchResult.students.map((st) => (
                              <tr key={st.pageId}>
                                <td className="px-2 py-1 font-bold">#{st.rank}</td>
                                <td className="px-2 py-1 font-medium">
                                  {st.studentName} ({st.admissionNo})
                                  {st.correctCount === 0 &&
                                    st.incorrectCount === 0 &&
                                    st.unansweredCount > 0 && (
                                      <span className="ml-2 inline-flex items-center rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                        BLANK SHEET
                                      </span>
                                    )}
                                </td>
                                <td className="px-2 py-1 font-bold text-indigo-700">
                                  {st.obtainedMarks}/{st.maxMarks} ({st.percentage}%)
                                </td>
                                <td className="px-2 py-1">
                                  <span className="text-emerald-700">{st.correctCount}</span> /{" "}
                                  <span className="text-rose-700">{st.incorrectCount}</span> /{" "}
                                  <span className="text-slate-500">{st.unansweredCount}</span>
                                </td>
                                <td className="px-2 py-1 text-right">
                                  <a
                                    href={`/api/examinations/omr/scans/${encodeURIComponent(
                                      selectedScanId || ""
                                    )}/pages/${encodeURIComponent(st.pageId)}/result-card.pdf?inline=1`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="font-semibold text-blue-600 hover:underline"
                                  >
                                    Preview &amp; Print PDF
                                  </a>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : null}

                  <div className="flex-1 overflow-auto">
                    {visibleResponses.length === 0 ? (
                      <div className="flex h-full flex-col items-center justify-center p-6 text-center text-xs text-slate-400">
                        <Eye className="mb-2 h-6 w-6 text-slate-300" />
                        {onlyNeedsReview
                          ? "Zero uncertain answers left on this page!"
                          : "No bubble responses extracted for this scan page."}
                      </div>
                    ) : (
                      <table className="w-full text-left text-xs">
                        <thead className="sticky top-0 bg-slate-50 text-[10px] font-bold uppercase text-slate-500 shadow-2xs">
                          <tr>
                            <th className="p-2">Q.No</th>
                            <th className="p-2">Marked</th>
                            {showTechDebug ? (
                              <th className="p-2">Fill Ratios &amp; Conf</th>
                            ) : (
                              <th className="p-2">Answer Key</th>
                            )}
                            <th className="p-2">Status</th>
                            <th className="p-2 text-right">Edit</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {visibleResponses.map((r) => {
                            const gradedQ = instantResult?.questions.find(
                              (q) => q.printedQuestionNumber === r.printedQuestionNumber
                            );
                            return (
                              <tr
                                key={r.id}
                                className={
                                  gradedQ
                                    ? gradedQ.isBlank
                                      ? ""
                                      : gradedQ.isCorrect
                                      ? "bg-emerald-50/30"
                                      : "bg-rose-50/30"
                                    : r.needsReview
                                    ? "bg-amber-50/40"
                                    : ""
                                }
                              >
                                <td className="p-2 font-bold text-slate-900">
                                  Q{r.printedQuestionNumber}
                                </td>
                                <td className="p-2">
                                  <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                                    {r.finalOption || r.detectedOption || "-"}
                                  </span>
                                  {showTechDebug ? (
                                    <span
                                      className={`ml-1.5 inline-block rounded px-1.5 py-0.5 text-[9px] font-bold ${
                                        RESP_BADGE[r.detectionStatus] ||
                                        "bg-slate-100 text-slate-700"
                                      }`}
                                    >
                                      {r.detectionStatus}
                                    </span>
                                  ) : null}
                                </td>
                                {showTechDebug ? (
                                  <td className="p-2">
                                    <div className="flex flex-wrap gap-1 font-mono text-[10px] text-slate-600">
                                      {Object.entries(r.fillRatios || {}).map(
                                        ([lbl, val]) => (
                                          <span
                                            key={lbl}
                                            className={`rounded px-1 ${
                                              val >= calib.filledThreshold
                                                ? "bg-emerald-100 font-bold text-emerald-800"
                                                : val >= calib.ambiguousMinThreshold
                                                ? "bg-amber-100 font-bold text-amber-800"
                                                : "bg-slate-100"
                                            }`}
                                          >
                                            {lbl}:{Math.round(Number(val) * 100)}%
                                          </span>
                                        )
                                      )}
                                    </div>
                                    <div className="mt-0.5 text-[10px] text-slate-400">
                                      Conf: {Math.round(r.confidenceScore * 100)}%
                                    </div>
                                  </td>
                                ) : (
                                  <td className="p-2 font-mono font-bold text-slate-700">
                                    {gradedQ?.correctOptions.join("/") || "-"}
                                  </td>
                                )}
                                <td className="p-2">
                                  {gradedQ ? (
                                    gradedQ.isBlank ? (
                                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                        Blank (0)
                                      </span>
                                    ) : gradedQ.isCorrect ? (
                                      <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                        ✓ Correct (+{gradedQ.marksAwarded})
                                      </span>
                                    ) : (
                                      <span className="rounded bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                                        ✗ Wrong ({gradedQ.marksAwarded})
                                      </span>
                                    )
                                  ) : (
                                    <span className="text-[11px] text-slate-400">
                                      Click Check Result
                                    </span>
                                  )}
                                </td>
                                <td className="p-2 text-right">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => openCorrectionModal(r)}
                                    className="px-2 py-1 text-[11px]"
                                  >
                                    <Pencil className="h-3 w-3" />
                                  </Button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                </Card>
              </div>
            </>
          ) : (
            <div className="lg:col-span-9">
              <Card className="flex h-[540px] flex-col items-center justify-center p-10 text-center">
                <ScanLine className="mb-3 h-8 w-8 text-blue-500" />
                <h3 className="text-sm font-bold text-slate-900">
                  Upload or Select an OMR Scan Job
                </h3>
                <p className="mt-1 max-w-md text-xs text-slate-500">
                  Upload a scanned PDF or camera image above. The Python OpenCV worker verifies each QR code server-side, aligns the 4 corner fiducials to A4 coordinates, and flags ambiguous or multiple marks for operator audit.
                </p>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* Manual Review Audit Correction Modal */}
      <Modal
        isOpen={Boolean(editingResponse)}
        onClose={() => setEditingResponse(null)}
        title={`Audit Review — Q${editingResponse?.printedQuestionNumber ?? ""}`}
        description="Original machine-detected response stays immutable. Corrections record reviewer, timestamp, and reason."
        size="md"
      >
        {editingResponse ? (
          <form onSubmit={handleSaveCorrection} className="space-y-4 text-xs">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1">
              <div>
                Machine Detection (Immutable):{" "}
                <strong>{editingResponse.detectedOption || "BLANK"}</strong> (
                {editingResponse.detectionStatus}, Confidence{" "}
                {Math.round(editingResponse.confidenceScore * 100)}%)
              </div>
              <div className="font-mono text-[11px] text-slate-600">
                Fill Ratios:{" "}
                {Object.entries(editingResponse.fillRatios || {})
                  .map(([k, v]) => `${k}=${Math.round(Number(v) * 100)}%`)
                  .join(" · ")}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block font-bold text-slate-700">
                Verified Answer Selection
              </label>
              <div className="flex flex-wrap gap-2">
                {[...Object.keys(editingResponse.fillRatios || { A: 0, B: 0, C: 0, D: 0 }), "BLANK"].map(
                  (opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setCorrectedOption(opt)}
                      className={`rounded-lg border px-3 py-1.5 font-bold transition-colors ${
                        correctedOption === opt
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {opt}
                    </button>
                  )
                )}
              </div>
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700">
                Correction Reason (Required for Audit Log) *
              </label>
              <textarea
                value={correctionReason}
                onChange={(e) => setCorrectionReason(e.target.value)}
                rows={2}
                placeholder="e.g., Light pencil erasure smudge confirmed option B clearly darker."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                required
              />
            </div>

            {editingResponse.corrections && editingResponse.corrections.length > 0 ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-2.5">
                <div className="mb-1 flex items-center gap-1 font-bold text-amber-900">
                  <AlertTriangle className="h-3.5 w-3.5" /> Correction Audit Trail
                </div>
                <div className="max-h-28 space-y-1 overflow-y-auto text-[11px] text-amber-950">
                  {editingResponse.corrections.map((c) => (
                    <div key={c.id} className="border-t border-amber-200/70 pt-1">
                      <strong>{c.previousOption || "BLANK"}</strong> →{" "}
                      <strong>{c.correctedOption || "BLANK"}</strong> by{" "}
                      {c.correctedByName || "Staff"} ({c.reason})
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingResponse(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={savingCorrection}
                className="bg-blue-600 text-white hover:bg-blue-700"
              >
                {savingCorrection ? "Saving Audit..." : "Save Audit Correction"}
              </Button>
            </div>
          </form>
        ) : null}
      </Modal>
      <OmrCameraCaptureModal
        open={showCameraModal}
        onClose={() => setShowCameraModal(false)}
        onCaptureFile={(file) => void handleFileUpload(file)}
      />
    </div>
  );
};
