"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { getActiveAuthSession } from "@/services/masterAdminStore";
import OmrTeacherUploadView from "./OmrTeacherUploadView";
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
  ArrowLeft,
  Building2,
  Users,
  Award,
  Download,
  Search,
  UserCheck,
  Camera,
  ExternalLink,
  FileSpreadsheet,
  UserPlus,
  Trophy,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { ExaminationNav } from "./ExaminationNav";
import { OmrCameraCaptureModal } from "./OmrCameraCaptureModal";
import { ExpoCandidatesImportModal } from "./ExpoCandidatesImportModal";
import { OmrConsolidatedMeritModal } from "./OmrConsolidatedMeritModal";
import {
  OmrHubStudentRosterModal,
  type RosterModalInitialScope,
} from "./OmrHubStudentRosterModal";
import type {
  OmrCalibrationConfig,
  OmrCentralHubResponseDto,
  OmrHubClassSummaryDto,
  OmrScanJobDto,
  OmrScanPageDto,
  OmrScanResponseDto,
} from "@/types/examinations";
import {
  apiBatchGradeOmrScan,
  apiFetchCentralOmrHub,
  apiFetchOmrScanDetail,
  apiFetchOmrScanResponses,
  apiFetchOmrScans,
  apiGradeClassOmrBatch,
  apiInstantGradeOmrPage,
  apiPublishOmrScanResults,
  apiReprocessOmrScan,
  apiSubmitOmrManualReview,
  apiUploadOmrScan,
  type BatchOmrScanResponseDto,
  type InstantOmrResultDto,
} from "@/services/examinationsApiService";

const STATUS_BADGE: Record<string, string> = {
  COMPLETED: "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30",
  NEEDS_REVIEW: "bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30",
  PARTIAL_FAILED: "bg-orange-50 dark:bg-orange-500/15 text-orange-800 dark:text-orange-300 border-orange-200 dark:border-orange-500/30",
  FAILED: "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30",
  QUEUED: "bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-sky-300 border-blue-200 dark:border-blue-500/30",
  PROCESSING: "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-500/30",
};

const RESP_BADGE: Record<string, string> = {
  DETECTED: "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  BLANK: "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300",
  MULTIPLE_MARKS: "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300",
  AMBIGUOUS: "bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300",
  LOW_CONFIDENCE: "bg-orange-50 dark:bg-orange-500/15 text-orange-800 dark:text-orange-300",
  INVALID_SHEET: "bg-rose-100 dark:bg-rose-500/20 text-rose-900 dark:text-rose-300",
};

export const OmrScannerView: React.FC = () => {
  const toast = useToast();
  const searchParams = useSearchParams();
  const initialExamId = searchParams?.get("examId") || "";
  const initialClassId = searchParams?.get("classId") || "";
  const initialScanJobId = searchParams?.get("scanJobId") || "";
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isTeacher, setIsTeacher] = useState(false);

  useEffect(() => {
    const role = String(getActiveAuthSession()?.user?.role || "").toUpperCase();
    setIsTeacher(role === "TEACHER");
  }, []);

  if (isTeacher) {
    return <OmrTeacherUploadView />;
  }

  // Centralized Class-Wise Hub state (Landing view — zero unrequested CV auto-fetch!)
  const [viewMode, setViewMode] = useState<"hub" | "inspector">("hub");
  const [hub, setHub] = useState<OmrCentralHubResponseDto | null>(null);
  const [selectedExamId, setSelectedExamId] = useState(initialExamId);
  const [hubLoading, setHubLoading] = useState(true);
  const [hubSearch, setHubSearch] = useState("");
  const [schoolFilter, setSchoolFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [hubGrouping, setHubGrouping] = useState<"class" | "school">("class");
  const [uploadTargetClassId, setUploadTargetClassId] = useState(initialClassId);
  const [showOlympiadImportModal, setShowOlympiadImportModal] = useState(false);
  const [showConsolidatedModal, setShowConsolidatedModal] = useState(false);

  // Interactive Student Roster & Quick-Fix Modal
  const [rosterScope, setRosterScope] = useState<RosterModalInitialScope | null>(null);

  // On-Demand Class Result Drawer/Modal
  const [classResultLoading, setClassResultLoading] = useState(false);
  const [classResultData, setClassResultData] = useState<BatchOmrScanResponseDto | null>(null);
  const [classResultTitle, setClassResultTitle] = useState("");
  const [resultSchoolFilter, setResultSchoolFilter] = useState("ALL");
  const [resultGenderFilter, setResultGenderFilter] = useState<"ALL" | "BOY" | "GIRL">("ALL");
  const [resultSearch, setResultSearch] = useState("");
  const [publishingClass, setPublishingClass] = useState(false);

  // Class-Scoped CV Scanner Inspector state (loaded ONLY when Admin clicks Inspect Scans!)
  const [inspectorClass, setInspectorClass] = useState<{ id: string; name: string } | null>(null);
  const [scans, setScans] = useState<OmrScanJobDto[]>([]);
  const [selectedScanId, setSelectedScanId] = useState("");
  const [scanDetail, setScanDetail] = useState<OmrScanJobDto | null>(null);
  const [selectedPageId, setSelectedPageId] = useState("");
  const [responses, setResponses] = useState<OmrScanResponseDto[]>([]);
  const [inspectorLoading, setInspectorLoading] = useState(false);

  // Shared Upload & Calibration state
  const [uploading, setUploading] = useState(false);
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [reprocessing, setReprocessing] = useState(false);
  const [approvingPage, setApprovingPage] = useState(false);
  const [instantGrading, setInstantGrading] = useState(false);
  const [instantResult, setInstantResult] = useState<InstantOmrResultDto | null>(null);
  const [batchResult, setBatchResult] = useState<BatchOmrScanResponseDto | null>(null);
  const [publishingBatch, setPublishingBatch] = useState(false);
  const [showTechDebug, setShowTechDebug] = useState(false);

  const [showCalibration, setShowCalibration] = useState(false);
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [calib, setCalib] = useState<OmrCalibrationConfig>({
    filledThreshold: 0.42,
    emptyThreshold: 0.2,
    ambiguousMinThreshold: 0.22,
    minMarkerConfidence: 0.55,
    minQrConfidence: 0.5,
    renderDpi: 220,
  });

  const [imageKind, setImageKind] = useState<"aligned" | "raw">("aligned");
  const [imageZoom, setImageZoom] = useState(1);
  const [failedImageSrc, setFailedImageSrc] = useState<string | null>(null);
  const [imageRetryNonce, setImageRetryNonce] = useState(0);
  const [onlyNeedsReview, setOnlyNeedsReview] = useState(false);

  const [editingResponse, setEditingResponse] = useState<OmrScanResponseDto | null>(null);
  const [correctedOption, setCorrectedOption] = useState<string>("A");
  const [correctionReason, setCorrectionReason] = useState("");
  const [savingCorrection, setSavingCorrection] = useState(false);

  // Load Centralized Hub ONLY (no page images / bubble responses fetched automatically)
  const loadHub = useCallback(async (examIdOverride?: string) => {
    setHubLoading(true);
    const res = await apiFetchCentralOmrHub(examIdOverride || undefined);
    setHubLoading(false);
    if (!res.success || !res.data) {
      toast.error(res.error || "Failed to load OMR Command Hub");
      return;
    }
    setHub(res.data);
    if (res.data.selectedExam?.id && res.data.selectedExam.id !== selectedExamId) {
      setSelectedExamId(res.data.selectedExam.id);
    }
  }, [selectedExamId, toast]);

  useEffect(() => {
    let active = true;
    void apiFetchCentralOmrHub(initialExamId || undefined).then((res) => {
      if (!active) return;
      setHubLoading(false);
      if (!res.success || !res.data) {
        toast.error(res.error || "Failed to load OMR Command Hub");
        return;
      }
      setHub(res.data);
      if (res.data.selectedExam?.id) {
        setSelectedExamId(res.data.selectedExam.id);
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Inspector helpers — ONLY triggered inside Inspector mode
  const refreshScanListAndDetail = useCallback(
    async (examId: string, classId?: string, focusScanId?: string) => {
      const listRes = await apiFetchOmrScans({
        examId: examId || undefined,
        classId: classId || undefined,
        limit: 40,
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

  const autoOpenedRef = useRef(false);
  useEffect(() => {
    if (autoOpenedRef.current || !hub || !initialClassId || isTeacher) return;
    const matched = hub.classes?.find((c) => c.classId === initialClassId);
    if (matched) {
      autoOpenedRef.current = true;
      void openClassInspector(
        { id: matched.classId, name: matched.className },
        initialScanJobId || undefined
      );
    }
  }, [hub, initialClassId, initialScanJobId, isTeacher]);

  const openClassInspector = async (cls: { id: string; name: string }, focusScanId?: string) => {
    setInspectorClass(cls);
    setUploadTargetClassId(cls.id);
    setViewMode("inspector");
    setInspectorLoading(true);
    setScans([]);
    setSelectedScanId("");
    setScanDetail(null);
    setSelectedPageId("");
    setResponses([]);
    setInstantResult(null);
    setBatchResult(null);
    await refreshScanListAndDetail(selectedExamId, cls.id, focusScanId);
    setInspectorLoading(false);
  };

  // Load scan detail when user selects another scan job inside Inspector mode
  useEffect(() => {
    if (viewMode !== "inspector" || !selectedScanId) return;
    let active = true;
    void apiFetchOmrScanDetail(selectedScanId).then((res) => {
      if (!active || !res.success || !res.data) return;
      setScanDetail(res.data);
      const firstPageId = res.data.pages?.[0]?.id || "";
      setSelectedPageId(firstPageId);
      setResponses([]);
    });
    return () => {
      active = false;
    };
  }, [viewMode, selectedScanId]);

  // Load page responses when user selects another page inside Inspector mode
  useEffect(() => {
    if (viewMode !== "inspector" || !selectedScanId || !selectedPageId) return;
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
  }, [viewMode, selectedScanId, selectedPageId]);

  // Poll active QUEUED / PROCESSING scan jobs when in Inspector mode
  useEffect(() => {
    if (viewMode !== "inspector") return;
    const activeJob = scans.find((s) => ["QUEUED", "PROCESSING"].includes(s.status));
    if (!activeJob) return;

    const timer = setInterval(() => {
      void refreshScanListAndDetail(selectedExamId, inspectorClass?.id, activeJob.id);
    }, 1500);
    return () => clearInterval(timer);
  }, [viewMode, scans, selectedExamId, inspectorClass?.id, refreshScanListAndDetail]);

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

  const allHubStudents = useMemo(
    () => (hub?.classes || []).flatMap((c) => c.students || []),
    [hub]
  );

  const rosterClassOptions = useMemo(
    () => (hub?.classes || []).map((c) => ({ value: c.classId, label: c.className })),
    [hub]
  );

  const rosterSchoolOptions = useMemo(
    () => (hub?.schools || []).map((s) => ({ value: s.schoolName, label: s.schoolName })),
    [hub]
  );

  // Hub filtering
  const filteredClasses = useMemo(() => {
    const classes = hub?.classes || [];
    const q = hubSearch.trim().toLowerCase();
    return classes.filter((c) => {
      if (initialClassId && viewMode === "hub" && hubSearch === "" && statusFilter === "ALL" && schoolFilter === "ALL") {
        // When deep-linked to a class, highlight it first rather than hiding others
      }
      if (schoolFilter !== "ALL") {
        if (!c.schools.some((s) => s.schoolName === schoolFilter)) return false;
      }
      if (statusFilter !== "ALL") {
        const hasStatus =
          statusFilter === "UPLOADED"
            ? c.uploadedStudents > 0
            : statusFilter === "PENDING"
            ? c.uploadedStudents === 0
            : c.evaluation.status === "PUBLISHED";
        if (!hasStatus) return false;
      }
      if (!q) return true;
      return (
        c.className.toLowerCase().includes(q) ||
        c.teachers.some(
          (t) =>
            t.teacherName.toLowerCase().includes(q) ||
            t.teacherEmail.toLowerCase().includes(q)
        ) ||
        c.schools.some((s) => s.schoolName.toLowerCase().includes(q))
      );
    });
  }, [hub, hubSearch, schoolFilter, statusFilter, initialClassId, viewMode]);

  // On-demand Class Result Check
  const handleCheckClassResult = async (cls: OmrHubClassSummaryDto) => {
    if (!selectedExamId) return;
    setClassResultTitle(cls.className);
    setClassResultLoading(true);
    setClassResultData(null);
    setResultSchoolFilter(schoolFilter !== "ALL" ? schoolFilter : "ALL");
    setResultGenderFilter("ALL");
    setResultSearch("");

    const res = await apiGradeClassOmrBatch(selectedExamId, cls.classId, { publish: false });
    setClassResultLoading(false);
    if (!res.success || !res.data) {
      toast.error(res.error || "Unable to compute class results");
      return;
    }
    setClassResultData(res.data);
  };

  const handlePublishClassResult = async () => {
    if (!selectedExamId || !classResultData?.classId) return;
    setPublishingClass(true);
    const res = await apiGradeClassOmrBatch(selectedExamId, classResultData.classId, {
      publish: true,
    });
    setPublishingClass(false);
    if (!res.success || !res.data) {
      toast.error(res.error || "Failed to publish class results");
      return;
    }
    setClassResultData(res.data);
    toast.success(`Published ${res.data.publishedCount} student result(s) for ${classResultTitle}!`);
    void loadHub(selectedExamId);
  };

  const filteredClassResults = useMemo(() => {
    const list = classResultData?.students || [];
    const q = resultSearch.trim().toLowerCase();
    return list.filter((s) => {
      if (resultSchoolFilter !== "ALL" && s.schoolName !== resultSchoolFilter) return false;
      if (resultGenderFilter !== "ALL" && s.gender !== resultGenderFilter) return false;
      if (!q) return true;
      return (
        s.studentName.toLowerCase().includes(q) ||
        s.admissionNo.toLowerCase().includes(q) ||
        (s.schoolName || "").toLowerCase().includes(q)
      );
    });
  }, [classResultData, resultSchoolFilter, resultGenderFilter, resultSearch]);

  const classResultStats = useMemo(() => {
    const list = filteredClassResults;
    const total = list.length;
    const passed = list.filter((s) => s.isPassed ?? s.percentage >= 33).length;
    const boys = list.filter((s) => s.gender === "BOY").length;
    const girls = list.filter((s) => s.gender === "GIRL").length;
    const avgPct =
      total > 0
        ? Number((list.reduce((acc, s) => acc + s.percentage, 0) / total).toFixed(2))
        : 0;
    const schools = Array.from(
      new Set((classResultData?.students || []).map((s) => s.schoolName).filter(Boolean))
    ) as string[];
    return { total, passed, boys, girls, avgPct, schools };
  }, [filteredClassResults, classResultData]);

  const handleExportClassResultCsv = () => {
    if (!classResultData || filteredClassResults.length === 0) return;
    const headers = [
      "Rank",
      "Student Name",
      "Admission No",
      "Roll No",
      "Gender",
      "School Name",
      "Class",
      "Section",
      "Paper Set",
      "Correct",
      "Wrong",
      "Blank",
      "Obtained Marks",
      "Max Marks",
      "Percentage",
      "Status",
    ];
    const rows = filteredClassResults.map((st) => [
      st.rank,
      `"${st.studentName.replace(/"/g, '""')}"`,
      st.admissionNo,
      st.rollNo,
      st.gender || "-",
      `"${(st.schoolName || "-").replace(/"/g, '""')}"`,
      `"${st.className}"`,
      st.sectionName,
      st.paperSetCode,
      st.correctCount,
      st.incorrectCount,
      st.unansweredCount,
      st.obtainedMarks,
      st.maxMarks,
      `${st.percentage}%`,
      (st.isPassed ?? st.percentage >= 33) ? "PASS" : "FAIL",
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(classResultTitle || "class").replace(/\s+/g, "_")}_omr_results.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Upload Scan handler (links to target class if chosen)
  const handleFileUpload = async (file: File) => {
    if (!selectedExamId) {
      toast.error("Select an examination before uploading scanned sheets.");
      return;
    }
    const targetClsId = inspectorClass?.id || uploadTargetClassId || undefined;
    setUploading(true);
    const res = await apiUploadOmrScan({
      examId: selectedExamId,
      classId: targetClsId,
      file,
      allowDuplicate,
      calibrationConfig: calib,
    });
    setUploading(false);

    if (!res.success || !res.data) {
      toast.error(res.error || "Failed to ingest OMR scan");
      return;
    }

    toast.success(`Uploaded "${res.data.originalFileName}" to OpenCV worker!`);
    if (viewMode === "inspector") {
      await refreshScanListAndDetail(selectedExamId, targetClsId, res.data.id);
    } else {
      await loadHub(selectedExamId);
      setTimeout(() => {
        void loadHub(selectedExamId);
      }, 2500);
    }
  };

  // Inspector actions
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
    await refreshScanListAndDetail(selectedExamId, inspectorClass?.id, scanDetail.id);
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
    toast.success(`Approved ${flagged.length} response(s)!`);
    await refreshScanListAndDetail(selectedExamId, inspectorClass?.id, scanDetail.id);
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
    await refreshScanListAndDetail(selectedExamId, inspectorClass?.id, scanDetail.id);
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
    toast.success(`Published ${res.data.publishedCount} student result(s)!`);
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
    await refreshScanListAndDetail(selectedExamId, inspectorClass?.id, scanDetail.id);
  };

  const examOptions = useMemo(
    () =>
      (hub?.exams || []).map((ex) => ({
        value: ex.id,
        label: `[${ex.status}] ${ex.title}${ex.subject?.name ? ` (${ex.subject.name})` : ""}`,
      })),
    [hub]
  );

  const classUploadOptions = useMemo(
    () => [
      { value: "", label: "Auto-detect Class from QR" },
      ...(hub?.classes || []).map((c) => ({ value: c.classId, label: c.className })),
    ],
    [hub]
  );

  const schoolOptions = useMemo(
    () => [
      { value: "ALL", label: "All Schools" },
      ...(hub?.schools || []).map((s) => ({
        value: s.schoolName,
        label: `${s.schoolName} (${s.uploadedCount}/${s.totalCount})`,
      })),
    ],
    [hub]
  );

  return (
    <div className="space-y-4">
      <ExaminationNav />

      <PageHeader
        title={
          viewMode === "inspector" && inspectorClass
            ? `OMR · ${inspectorClass.name}`
            : "OMR Hub"
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {viewMode === "inspector" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                iconOnly
                tooltip="Back to Class Hub"
                onClick={() => {
                  setViewMode("hub");
                  setInspectorClass(null);
                  void loadHub(selectedExamId);
                }}
                leftIcon={<ArrowLeft className="h-4 w-4" />}
              />
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  iconOnly
                  tooltip="Consolidated Top 3 & Overall Result"
                  disabled={!hub?.exams?.length}
                  onClick={() => setShowConsolidatedModal(true)}
                  className="border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/15 hover:bg-amber-100 dark:hover:bg-amber-500/25"
                  leftIcon={<Trophy className="h-4 w-4 text-amber-600 dark:text-amber-400" />}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  iconOnly
                  tooltip="Import Olympiad Excel"
                  disabled={!selectedExamId}
                  onClick={() => setShowOlympiadImportModal(true)}
                  leftIcon={<FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}
                />
                <Link href={`/examination/omr-duties${selectedExamId ? `?examId=${encodeURIComponent(selectedExamId)}` : ""}`}>
                  <Button
                    variant="outline"
                    size="sm"
                    iconOnly
                    tooltip="Teacher Duties"
                    leftIcon={<Users className="h-4 w-4" />}
                  />
                </Link>
              </div>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Refresh"
              onClick={() =>
                viewMode === "inspector"
                  ? void refreshScanListAndDetail(selectedExamId, inspectorClass?.id, scanDetail?.id)
                  : void loadHub(selectedExamId)
              }
              leftIcon={<RefreshCw className={`h-4 w-4 ${hubLoading || inspectorLoading ? "animate-spin" : ""}`} />}
            />

            <Button
              type="button"
              variant="primary"
              size="sm"
              iconOnly
              tooltip="Upload OMR Scan"
              disabled={uploading || !selectedExamId}
              onClick={() => fileInputRef.current?.click()}
              leftIcon={
                uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )
              }
            />

            <Button
              type="button"
              variant="teal"
              size="sm"
              iconOnly
              tooltip="Scan with Camera"
              disabled={uploading || !selectedExamId}
              onClick={() => setShowCameraModal(true)}
              leftIcon={<Camera className="h-4 w-4" />}
            />
          </div>
        }
      />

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

      {/* ===================================================================== */}
      {/* VIEW 1: CENTRALIZED CLASS-WISE OMR COMMAND HUB (ZERO RAW AUTO-FETCH)  */}
      {/* ===================================================================== */}
      {viewMode === "hub" ? (
        <div className="space-y-4">
          {/* Exam Switcher + Filters */}
          <Card className="p-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12 items-end">
              <div className="md:col-span-4">
                <Select
                  label="Examination"
                  value={selectedExamId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedExamId(nextId);
                    setSchoolFilter("ALL");
                    void loadHub(nextId);
                  }}
                  options={
                    examOptions.length > 0
                      ? examOptions
                      : [{ value: "", label: "No exams found" }]
                  }
                />
              </div>

              <div className="md:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Search Class / Teacher / School
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={hubSearch}
                    onChange={(e) => setHubSearch(e.target.value)}
                    placeholder="Class 10, teacher, school..."
                    className="h-9 w-full rounded-xl border border-slate-200/90 dark:border-[#253456] bg-white dark:bg-[#0B1222] pl-8 pr-3 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="md:col-span-3">
                <Select
                  label="Participating School"
                  value={schoolFilter}
                  onChange={(e) => setSchoolFilter(e.target.value)}
                  options={schoolOptions}
                />
              </div>

              <div className="md:col-span-2">
                <Select
                  label="Submission Status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  options={[
                    { value: "ALL", label: "All Statuses" },
                    { value: "UPLOADED", label: "Has Uploads" },
                    { value: "PENDING", label: "Pending Upload" },
                    { value: "PUBLISHED", label: "Result Published" },
                  ]}
                />
              </div>
            </div>

            {hub && hub.classes.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#253456] text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-500 dark:text-slate-400">
                    Direct Admin Upload Class:
                  </span>
                  <Select
                    value={uploadTargetClassId}
                    onChange={(e) => setUploadTargetClassId(e.target.value)}
                    options={classUploadOptions}
                    className="w-48"
                  />
                </div>
                <Link
                  href="/settings/exam-branding"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-sky-400 hover:underline"
                >
                  Result Card Branding <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
            )}
          </Card>

          {/* Overall Exam Telemetry Strip (All Cards Clickable to Drill Down) */}
          {hub && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              <button
                type="button"
                onClick={() => setHubGrouping("class")}
                className="text-left rounded-2xl focus:outline-none cursor-pointer group"
              >
                <Card className="p-3.5 h-full group-hover:border-blue-400 dark:group-hover:border-sky-500/60 transition-colors">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Classes
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-slate-100">
                    {hub.totals.totalClasses}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Centralized classes
                  </div>
                </Card>
              </button>

              <button
                type="button"
                onClick={() =>
                  setRosterScope({
                    title: `All Candidates · ${hub.selectedExam?.title || ""}`,
                    uploadStatus: "ALL",
                  })
                }
                className="text-left rounded-2xl focus:outline-none cursor-pointer group"
              >
                <Card className="p-3.5 h-full group-hover:border-blue-400 dark:group-hover:border-sky-500/60 transition-colors">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    OMR Uploaded
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-blue-600 dark:text-sky-400">
                    {hub.totals.uploadedStudents}
                    <span className="text-sm font-semibold text-slate-400">
                      {" "}/ {hub.totals.totalStudents}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
                    <span>Pending: {hub.totals.pendingStudents}</span>
                    <span className="text-[10px] text-blue-600 dark:text-sky-400 group-hover:underline">
                      View Details →
                    </span>
                  </div>
                </Card>
              </button>

              <button
                type="button"
                onClick={() =>
                  setRosterScope({
                    title: `Boys Roster · ${hub.selectedExam?.title || ""}`,
                    gender: "BOY",
                  })
                }
                className="text-left rounded-2xl focus:outline-none cursor-pointer group"
              >
                <Card className="p-3.5 h-full group-hover:border-indigo-400 dark:group-hover:border-indigo-500/60 transition-colors">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Boys (Up / Total)
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
                    {hub.totals.boysUploaded}
                    <span className="text-sm font-semibold text-slate-400">
                      {" "}/ {hub.totals.boysTotal}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Male candidates</span>
                    <span className="text-[10px] text-indigo-600 dark:text-indigo-400 group-hover:underline">
                      View →
                    </span>
                  </div>
                </Card>
              </button>

              <button
                type="button"
                onClick={() =>
                  setRosterScope({
                    title: `Girls Roster · ${hub.selectedExam?.title || ""}`,
                    gender: hub.totals.girlsTotal === 0 && hub.totals.otherTotal > 0 ? "OTHER" : "GIRL",
                  })
                }
                className="text-left rounded-2xl focus:outline-none cursor-pointer group"
              >
                <Card className="p-3.5 h-full group-hover:border-pink-400 dark:group-hover:border-pink-500/60 transition-colors">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Girls (Up / Total)
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-pink-600 dark:text-pink-400">
                    {hub.totals.girlsUploaded}
                    <span className="text-sm font-semibold text-slate-400">
                      {" "}/ {hub.totals.girlsTotal}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    {hub.totals.otherTotal > 0 ? (
                      <span className="text-amber-600 dark:text-amber-400 font-semibold">
                        +{hub.totals.otherTotal} Unspecified
                      </span>
                    ) : (
                      <span>Female candidates</span>
                    )}
                    <span className="text-[10px] text-pink-600 dark:text-pink-400 group-hover:underline">
                      Fix / View →
                    </span>
                  </div>
                </Card>
              </button>

              <button
                type="button"
                onClick={() => setHubGrouping("school")}
                className="text-left rounded-2xl col-span-2 sm:col-span-1 focus:outline-none cursor-pointer group"
              >
                <Card className="p-3.5 h-full group-hover:border-emerald-400 dark:group-hover:border-emerald-500/60 transition-colors">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Participating Schools
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                    {hub.totals.schoolCount}
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Distinct schools</span>
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 group-hover:underline">
                      School View →
                    </span>
                  </div>
                </Card>
              </button>
            </div>
          )}

          {/* Participating Schools Filter Pills + View Switcher */}
          {hub && (
            <Card className="p-3.5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                    <Building2 className="h-4 w-4 text-blue-600 dark:text-sky-400" />
                    Participating Schools ({hub.schools.length})
                  </span>
                  {schoolFilter !== "ALL" && (
                    <button
                      type="button"
                      onClick={() => setSchoolFilter("ALL")}
                      className="text-[11px] font-semibold text-blue-600 dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      Clear School Filter
                    </button>
                  )}
                </div>

                <div className="inline-flex rounded-xl border border-slate-200 dark:border-[#253456] bg-slate-100/80 dark:bg-[#0B1222] p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setHubGrouping("class")}
                    className={`rounded-lg px-2.5 py-1 transition-colors cursor-pointer ${
                      hubGrouping === "class"
                        ? "bg-white dark:bg-[#182542] text-blue-700 dark:text-sky-300 shadow-2xs"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    By Class ({filteredClasses.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setHubGrouping("school")}
                    className={`rounded-lg px-2.5 py-1 transition-colors cursor-pointer ${
                      hubGrouping === "school"
                        ? "bg-white dark:bg-[#182542] text-emerald-700 dark:text-emerald-300 shadow-2xs"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    }`}
                  >
                    By School ({hub.schools.length})
                  </button>
                </div>
              </div>

              {hub.schools.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {hub.schools.map((sc) => {
                    const active = schoolFilter === sc.schoolName;
                    return (
                      <div
                        key={sc.schoolName}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs transition-colors ${
                          active
                            ? "border-blue-500 bg-blue-50 dark:bg-blue-500/20 text-blue-900 dark:text-sky-300 font-bold"
                            : "border-slate-200 dark:border-[#253456] bg-slate-50/70 dark:bg-[#182542]/70 text-slate-700 dark:text-slate-200"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setSchoolFilter(active ? "ALL" : sc.schoolName)
                          }
                          className="font-semibold hover:underline cursor-pointer"
                        >
                          {sc.schoolName}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setRosterScope({
                              title: `${sc.schoolName} · Student Details`,
                              schoolName: sc.schoolName,
                            })
                          }
                          title="View student list of this school"
                          className="rounded-md bg-white dark:bg-[#0B1222] px-1.5 py-0.5 text-[10px] font-bold text-blue-700 dark:text-sky-300 hover:ring-1 hover:ring-blue-400 cursor-pointer"
                        >
                          {sc.uploadedCount}/{sc.totalCount} ↗
                        </button>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400">
                          B:{sc.boysCount} · G:{sc.girlsCount}
                          {sc.otherCount ? ` · U:${sc.otherCount}` : ""}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          )}

          {/* Class-Wise OR School-Wise Cards */}
          {hubLoading ? (
            <Card className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
              <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-blue-600" />
              Loading centralized class tracker...
            </Card>
          ) : hubGrouping === "school" && hub ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {hub.schools.map((sc) => {
                const scPct =
                  sc.totalCount > 0 ? Math.round((sc.uploadedCount / sc.totalCount) * 100) : 0;
                return (
                  <Card key={sc.schoolName} className="p-4 flex flex-col justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Building2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                            {sc.schoolName}
                          </h3>
                        </div>
                        <span className="text-sm font-extrabold text-blue-600 dark:text-sky-400 shrink-0">
                          {sc.uploadedCount}/{sc.totalCount}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${scPct}%` }}
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="rounded bg-indigo-50 dark:bg-indigo-500/15 px-2 py-0.5 font-bold text-indigo-700 dark:text-indigo-300">
                          Boys: {sc.boysCount}
                        </span>
                        <span className="rounded bg-pink-50 dark:bg-pink-500/15 px-2 py-0.5 font-bold text-pink-700 dark:text-pink-300">
                          Girls: {sc.girlsCount}
                        </span>
                        {sc.otherCount ? (
                          <span className="rounded bg-amber-50 dark:bg-amber-500/15 px-2 py-0.5 font-bold text-amber-800 dark:text-amber-300">
                            Unspecified: {sc.otherCount}
                          </span>
                        ) : null}
                        <span className="ml-auto font-semibold text-amber-600 dark:text-amber-400">
                          Pending: {sc.pendingCount}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 dark:border-[#253456] pt-2.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSchoolFilter(sc.schoolName);
                          setHubGrouping("class");
                        }}
                      >
                        Filter Classes
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() =>
                          setRosterScope({
                            title: `${sc.schoolName} · Candidates (${sc.totalCount})`,
                            schoolName: sc.schoolName,
                          })
                        }
                        leftIcon={<Users className="h-3.5 w-3.5" />}
                      >
                        View Students ({sc.totalCount})
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : filteredClasses.length === 0 ? (
            <Card className="p-10 text-center space-y-2">
              <Users className="mx-auto h-8 w-8 text-slate-400" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                No classes match the selected exam or filters
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Assign teachers in Teacher Duties or assign students to this examination to track class-wise OMR submissions.
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {filteredClasses.map((cls) => {
                const pct =
                  cls.totalStudents > 0
                    ? Math.min(100, Math.round((cls.uploadedStudents / cls.totalStudents) * 100))
                    : cls.uploadedStudents > 0
                    ? 100
                    : 0;
                const highlightCard = initialClassId && cls.classId === initialClassId;

                return (
                  <Card
                    key={cls.classId}
                    className={`p-4 flex flex-col justify-between gap-3.5 transition-all ${
                      highlightCard ? "ring-2 ring-blue-500/70" : ""
                    }`}
                  >
                    {/* Header: Class + Status + Teachers */}
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                              {cls.className}
                            </h3>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                cls.evaluation.status === "PUBLISHED"
                                  ? "border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                  : cls.uploadedStudents > 0
                                  ? "border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-sky-300"
                                  : "border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300"
                              }`}
                            >
                              {cls.evaluation.status === "PUBLISHED"
                                ? `PUBLISHED (${cls.evaluation.evaluatedCount})`
                                : cls.uploadedStudents > 0
                                ? "OMR UPLOADED"
                                : "AWAITING UPLOAD"}
                            </span>
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                            <UserCheck className="h-3.5 w-3.5 text-blue-600 dark:text-sky-400 shrink-0" />
                            {cls.teachers.length > 0 ? (
                              <span>
                                {cls.teachers.map((t) => t.teacherName).join(", ")}
                              </span>
                            ) : (
                              <>
                                <span className="text-amber-700 dark:text-amber-400 font-medium">
                                  No teacher assigned yet
                                </span>
                                <Link
                                  href={`/examination/omr-duties?examId=${encodeURIComponent(selectedExamId)}&classId=${encodeURIComponent(cls.classId)}`}
                                  className="inline-flex items-center gap-1 rounded-md border border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-500/15 px-1.5 py-0.5 text-[10px] font-bold text-blue-700 dark:text-sky-300 hover:border-blue-400"
                                >
                                  <UserPlus className="h-3 w-3" /> Assign Teacher
                                </Link>
                              </>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setRosterScope({
                              title: `${cls.className} · Student Roster (${cls.totalStudents})`,
                              classId: cls.classId,
                            })
                          }
                          title="Click to open full student roster & details"
                          className="text-right shrink-0 rounded-lg px-2 py-1 hover:bg-slate-100 dark:hover:bg-[#182542] transition-colors cursor-pointer"
                        >
                          <div className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                            {cls.uploadedStudents}
                            <span className="text-xs font-semibold text-slate-400">
                              {" "}/ {cls.totalStudents}
                            </span>
                          </div>
                          <div className="text-[10px] font-semibold text-blue-600 dark:text-sky-400">
                            View Students ({cls.totalStudents}) ↗
                          </div>
                        </button>
                      </div>

                      {/* Progress Bar */}
                      <div className="space-y-1">
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className={`h-full rounded-full transition-all ${
                              pct === 100
                                ? "bg-emerald-500"
                                : pct > 0
                                ? "bg-blue-600"
                                : "bg-slate-300 dark:bg-slate-700"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-slate-500 dark:text-slate-400">
                            {pct}% Completed · Scan Batches: {cls.scans.length}
                            {cls.flaggedPages > 0 ? (
                              <span className="ml-2 text-amber-600 dark:text-amber-400 font-bold">
                                ({cls.flaggedPages} flagged)
                              </span>
                            ) : null}
                          </span>
                          {cls.pendingStudents > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setRosterScope({
                                  title: `${cls.className} · Pending OMR Uploads (${cls.pendingStudents})`,
                                  classId: cls.classId,
                                  uploadStatus: "PENDING",
                                })
                              }
                              className="font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                            >
                              Missing: {cls.pendingStudents} (View Names)
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Gender Breakdown (Clickable Filters) */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setRosterScope({
                              title: `${cls.className} · Boys (${cls.boysTotal})`,
                              classId: cls.classId,
                              gender: "BOY",
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/70 dark:bg-indigo-500/15 px-2.5 py-1 text-[11px] font-bold text-indigo-800 dark:text-indigo-300 hover:border-indigo-400 cursor-pointer"
                        >
                          Boys: {cls.boysUploaded} / {cls.boysTotal}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setRosterScope({
                              title: `${cls.className} · Girls (${cls.girlsTotal})`,
                              classId: cls.classId,
                              gender: "GIRL",
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-pink-200/70 dark:border-pink-500/30 bg-pink-50 dark:bg-pink-500/15 px-2.5 py-1 text-[11px] font-bold text-pink-800 dark:text-pink-300 hover:border-pink-400 cursor-pointer"
                        >
                          Girls: {cls.girlsUploaded} / {cls.girlsTotal}
                        </button>
                        {cls.otherTotal > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setRosterScope({
                                title: `${cls.className} · Unspecified Gender (${cls.otherTotal})`,
                                classId: cls.classId,
                                gender: "OTHER",
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:text-amber-300 hover:border-amber-400 cursor-pointer"
                          >
                            Unspecified: {cls.otherUploaded} / {cls.otherTotal} (Fix)
                          </button>
                        )}
                      </div>

                      {/* Participating Schools inside Class (Clickable Chips) */}
                      {cls.schools.length > 0 && (
                        <div className="rounded-xl border border-slate-100 dark:border-[#253456] bg-slate-50/60 dark:bg-[#182542]/50 p-2.5">
                          <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Schools in {cls.className} ({cls.schools.length})
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {cls.schools.map((sc) => (
                              <button
                                key={sc.schoolName}
                                type="button"
                                onClick={() =>
                                  setRosterScope({
                                    title: `${cls.className} · ${sc.schoolName}`,
                                    classId: cls.classId,
                                    schoolName: sc.schoolName,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-2 py-0.5 text-[11px] text-slate-700 dark:text-slate-200 hover:border-blue-400 cursor-pointer"
                              >
                                <span className="font-semibold truncate max-w-[160px]">
                                  {sc.schoolName}
                                </span>
                                <span className="font-bold text-blue-600 dark:text-sky-400">
                                  {sc.uploadedCount}/{sc.totalCount}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Class Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-[#253456] pt-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          void openClassInspector({
                            id: cls.classId,
                            name: cls.className,
                          })
                        }
                        leftIcon={<ScanLine className="h-3.5 w-3.5" />}
                      >
                        Inspect Scans ({cls.scans.length})
                      </Button>

                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        disabled={cls.uploadedStudents === 0 && cls.scans.length === 0}
                        onClick={() => void handleCheckClassResult(cls)}
                        leftIcon={<Award className="h-3.5 w-3.5" />}
                      >
                        Check Class Result
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* ===================================================================== */
        /* VIEW 2: CLASS-SCOPED CV SCANNER INSPECTOR (ONLY OPENED ON DEMAND)     */
        /* ===================================================================== */
        <div className="space-y-4">
          <Card className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold text-slate-900 dark:text-slate-100">
                  Class Scope: {inspectorClass?.name || "All"}
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={allowDuplicate}
                    onChange={(e) => setAllowDuplicate(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                  />
                  <span>Allow duplicate file hash</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {scanDetail && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={reprocessing}
                    onClick={handleReprocess}
                    leftIcon={
                      reprocessing ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )
                    }
                  >
                    Reprocess Scan
                  </Button>
                )}
                <button
                  type="button"
                  title={showCalibration ? "Hide Calibration" : "Calibration Settings"}
                  aria-label={showCalibration ? "Hide Calibration" : "Calibration Settings"}
                  onClick={() => setShowCalibration((v) => !v)}
                  className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#111B30] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#182542]"
                >
                  <span className="uiverse-pill-icon"><Sliders className="h-3.5 w-3.5" /></span>
                  <span className="uiverse-pill-label">
                    {showCalibration ? "Hide Calibration" : "Calibration"}
                  </span>
                </button>
              </div>
            </div>

            {showCalibration ? (
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 dark:border-[#253456] bg-slate-50 dark:bg-[#182542] p-3 text-xs sm:grid-cols-6">
                <label>
                  <span className="block font-semibold text-slate-600 dark:text-slate-300">
                    Filled ≥
                  </span>
                  <input
                    type="number"
                    step="0.02"
                    min="0.25"
                    max="0.85"
                    value={calib.filledThreshold}
                    onChange={(e) =>
                      setCalib((c) => ({ ...c, filledThreshold: Number(e.target.value) }))
                    }
                    className="mt-1 w-full rounded border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-2 py-1"
                  />
                </label>
                <label>
                  <span className="block font-semibold text-slate-600 dark:text-slate-300">
                    Empty ≤
                  </span>
                  <input
                    type="number"
                    step="0.02"
                    min="0.05"
                    max="0.4"
                    value={calib.emptyThreshold}
                    onChange={(e) =>
                      setCalib((c) => ({ ...c, emptyThreshold: Number(e.target.value) }))
                    }
                    className="mt-1 w-full rounded border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-2 py-1"
                  />
                </label>
                <label>
                  <span className="block font-semibold text-slate-600 dark:text-slate-300">
                    Ambiguous ≥
                  </span>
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
                    className="mt-1 w-full rounded border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-2 py-1"
                  />
                </label>
                <label>
                  <span className="block font-semibold text-slate-600 dark:text-slate-300">
                    Min Marker Conf
                  </span>
                  <input
                    type="number"
                    step="0.05"
                    min="0.3"
                    max="0.95"
                    value={calib.minMarkerConfidence}
                    onChange={(e) =>
                      setCalib((c) => ({ ...c, minMarkerConfidence: Number(e.target.value) }))
                    }
                    className="mt-1 w-full rounded border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-2 py-1"
                  />
                </label>
                <label>
                  <span className="block font-semibold text-slate-600 dark:text-slate-300">
                    Min QR Conf
                  </span>
                  <input
                    type="number"
                    step="0.05"
                    min="0.3"
                    max="0.95"
                    value={calib.minQrConfidence}
                    onChange={(e) =>
                      setCalib((c) => ({ ...c, minQrConfidence: Number(e.target.value) }))
                    }
                    className="mt-1 w-full rounded border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-2 py-1"
                  />
                </label>
                <label>
                  <span className="block font-semibold text-slate-600 dark:text-slate-300">
                    PDF DPI
                  </span>
                  <input
                    type="number"
                    step="10"
                    min="150"
                    max="350"
                    value={calib.renderDpi}
                    onChange={(e) =>
                      setCalib((c) => ({ ...c, renderDpi: Number(e.target.value) }))
                    }
                    className="mt-1 w-full rounded border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-2 py-1"
                  />
                </label>
              </div>
            ) : null}
          </Card>

          {inspectorLoading ? (
            <Card className="p-10 text-center text-xs text-slate-500">
              <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-blue-600" />
              Loading scan batches for {inspectorClass?.name}...
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* LEFT: Scan Jobs & Multi-Page Sheet Navigator */}
              <div className="space-y-4 lg:col-span-3">
                <Card className="p-3">
                  <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-900 dark:text-slate-100">
                    <span className="flex items-center gap-1.5">
                      <History className="h-3.5 w-3.5 text-blue-600 dark:text-sky-400" />
                      Scan Jobs ({scans.length})
                    </span>
                  </div>

                  {scans.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400">
                      No scans uploaded yet for {inspectorClass?.name}.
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
                              ? "border-blue-500 bg-blue-50/70 dark:bg-blue-500/20"
                              : "border-slate-200 dark:border-[#253456] bg-white dark:bg-[#111B30] hover:bg-slate-50 dark:hover:bg-[#182542]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate font-bold text-slate-900 dark:text-slate-100">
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
                                aria-label="Delete scan job"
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
                                className="uiverse-pill-btn uiverse-pill-sm text-rose-500 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <span className="uiverse-pill-icon"><Trash2 className="h-3.5 w-3.5" /></span>
                                <span className="uiverse-pill-label">Delete</span>
                              </button>
                            </div>
                          </div>
                          <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                            <span>
                              {job.processedPages}/{job.totalPages} pages ·{" "}
                              {job.flaggedPages} flagged
                            </span>
                            <span>{new Date(job.createdAt).toLocaleTimeString()}</span>
                          </div>
                          {job.uploadedByName && (
                            <div className="mt-0.5 text-[10px] text-slate-400 truncate">
                              By: {job.uploadedByName}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                {/* Detected Pages List */}
                {scanDetail ? (
                  <Card className="p-3">
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                      <FileSearch className="h-3.5 w-3.5 text-blue-600 dark:text-sky-400" />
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
                                ? "border-blue-500 bg-blue-50/70 dark:bg-blue-500/20"
                                : "border-slate-200 dark:border-[#253456] bg-white dark:bg-[#111B30] hover:bg-slate-50 dark:hover:bg-[#182542]"
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-900 dark:text-slate-100">
                                Scan Page #{pg.pageIndex}
                                {pg.detectedOmrPage ? ` (OMR P${pg.detectedOmrPage})` : ""}
                              </span>
                              {pg.status === "PROCESSED" ? (
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                              ) : (
                                <XCircle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                              )}
                            </div>
                            {pg.student ? (
                              <div className="mt-1 text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                                {pg.student.firstName} {pg.student.lastName} · Roll{" "}
                                {pg.student.rollNo || "-"} · Set{" "}
                                {pg.paperSetCode || "MASTER"}
                              </div>
                            ) : (
                              <div className="mt-1 text-[11px] font-medium text-rose-700 dark:text-rose-400">
                                {pg.qrStatus || pg.status}
                              </div>
                            )}
                            <div className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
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
                  <div className="lg:col-span-4">
                    <Card className="flex h-[680px] flex-col overflow-hidden">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-[#253456] bg-slate-50 dark:bg-[#182542] px-3 py-2 text-xs">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setImageKind("aligned")}
                            className={`rounded px-2 py-1 text-[11px] font-bold ${
                              imageKind === "aligned"
                                ? "bg-blue-600 text-white"
                                : "bg-white dark:bg-[#0B1222] text-slate-700 dark:text-slate-200"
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
                                : "bg-white dark:bg-[#0B1222] text-slate-700 dark:text-slate-200"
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
                            className="rounded border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] p-1"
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
                            className="rounded border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] p-1"
                          >
                            <ZoomIn className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex-1 overflow-auto bg-slate-200/70 dark:bg-[#080E1A] p-3">
                        {selectedPage.status !== "PROCESSED" && imageKind === "aligned" ? (
                          <div className="mb-2 rounded-lg border border-rose-200 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-500/15 p-2.5 text-xs text-rose-800 dark:text-rose-300">
                            <strong>Alignment/QR Diagnostic:</strong>{" "}
                            {String(
                              (selectedPage.diagnostics as Record<string, unknown>)?.error ||
                                selectedPage.qrStatus ||
                                selectedPage.status
                            )}
                          </div>
                        ) : null}

                        {(() => {
                          const pageImageSrc = `/api/examinations/omr/scans/${encodeURIComponent(
                            selectedPage.scanJobId
                          )}/pages/${encodeURIComponent(
                            selectedPage.id
                          )}/image?kind=${imageKind}${imageRetryNonce ? `&v=${imageRetryNonce}` : ""}`;

                          if (failedImageSrc === pageImageSrc) {
                            return (
                              <div className="mx-auto flex min-h-[260px] max-w-md flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-[#253456] bg-white dark:bg-[#111B30] p-6 text-center">
                                <ScanLine className="mb-2 h-8 w-8 text-slate-400 dark:text-slate-500" />
                                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                  Scan image not yet in cloud storage
                                </p>
                                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                                  This scan was uploaded before R2 cloud sync was enabled (for example from your VPS). Deploy the latest backend update on the uploading server to auto-sync it, or re-scan here. Extracted answers and scores remain intact.
                                </p>
                                <button
                                  type="button"
                                  title="Retry Loading Image"
                                  aria-label="Retry Loading Image"
                                  onClick={() => {
                                    setFailedImageSrc(null);
                                    setImageRetryNonce((n) => n + 1);
                                  }}
                                  className="uiverse-pill-btn uiverse-pill-sm mt-3 border border-slate-200 dark:border-[#253456] bg-slate-50 dark:bg-[#182542] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2E4E]"
                                >
                                  <span className="uiverse-pill-icon"><RefreshCw className="h-3.5 w-3.5" /></span>
                                  <span className="uiverse-pill-label">Retry Image</span>
                                </button>
                              </div>
                            );
                          }

                          return (
                            <>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={pageImageSrc}
                                alt={`Scanned OMR Page ${selectedPage.pageIndex}`}
                                style={{ width: `${Math.round(100 * imageZoom)}%` }}
                                onError={() => setFailedImageSrc(pageImageSrc)}
                                className="mx-auto max-w-none rounded bg-white shadow ring-1 ring-slate-300 dark:ring-[#253456]"
                              />
                            </>
                          );
                        })()}
                      </div>
                    </Card>
                  </div>

                  {/* Extracted Responses + Manual Override Reviewer */}
                  <div className="lg:col-span-5">
                    <Card className="flex h-[680px] flex-col overflow-hidden">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-[#253456] bg-white dark:bg-[#111B30] px-3.5 py-2.5 text-xs">
                        <div>
                          <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-slate-100">
                            <ScanLine className="h-4 w-4 text-blue-600 dark:text-sky-400" />
                            <span>
                              {selectedPage.student
                                ? `${selectedPage.student.firstName} ${selectedPage.student.lastName}`
                                : `Scan Page #${selectedPage.pageIndex}`}
                            </span>
                            {selectedPage.paperSetCode ? (
                              <span className="rounded bg-slate-900 dark:bg-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                Set {selectedPage.paperSetCode}
                              </span>
                            ) : null}
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {responses.length} extracted · {uncertainCount} flagged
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
                              Check Page Result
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
                            title={showTechDebug ? "Hide Ratios" : "Tech Debug"}
                            aria-label={showTechDebug ? "Hide Ratios" : "Tech Debug"}
                            onClick={() => setShowTechDebug((v) => !v)}
                            className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] text-slate-600 dark:text-slate-300"
                          >
                            <span className="uiverse-pill-icon"><Eye className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">
                              {showTechDebug ? "Hide Ratios" : "Tech Debug"}
                            </span>
                          </button>

                          {batchResult && batchResult.students.length > 0 ? (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={handleDownloadBatchCsv}
                                className="h-7 px-2.5 text-[11px] font-bold"
                              >
                                CSV
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                disabled={publishingBatch}
                                onClick={() => void handlePublishBatchResults()}
                                className="h-7 bg-emerald-600 px-2.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                              >
                                {publishingBatch ? "Publishing..." : "Publish"}
                              </Button>
                            </>
                          ) : null}

                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                            <input
                              type="checkbox"
                              checked={onlyNeedsReview}
                              onChange={(e) => setOnlyNeedsReview(e.target.checked)}
                              className="h-3.5 w-3.5 rounded"
                            />
                            Review ({uncertainCount})
                          </label>
                        </div>
                      </div>

                      {instantResult ? (
                        <div className="m-2.5 rounded-xl border border-indigo-200 dark:border-indigo-500/35 bg-indigo-50/70 dark:bg-indigo-500/15 p-3 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="font-bold text-indigo-950 dark:text-indigo-200">
                                {instantResult.studentName} · Score: {instantResult.obtainedMarks} /{" "}
                                {instantResult.maxMarks} ({instantResult.percentage}%)
                              </div>
                              <div className="mt-0.5 text-[11px] text-indigo-800 dark:text-indigo-300">
                                Correct: <strong>{instantResult.correctCount}</strong> · Wrong:{" "}
                                <strong>{instantResult.incorrectCount}</strong> · Blank:{" "}
                                <strong>{instantResult.unansweredCount}</strong>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setInstantResult(null)}
                              className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 hover:underline"
                            >
                              Hide
                            </button>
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
                            <thead className="sticky top-0 bg-slate-50 dark:bg-[#182542] text-[10px] font-bold uppercase text-slate-500 dark:text-slate-300 shadow-2xs">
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
                            <tbody className="divide-y divide-slate-100 dark:divide-[#253456]">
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
                                          ? "bg-emerald-50/30 dark:bg-emerald-500/10"
                                          : "bg-rose-50/30 dark:bg-rose-500/10"
                                        : r.needsReview
                                        ? "bg-amber-50/40 dark:bg-amber-500/10"
                                        : ""
                                    }
                                  >
                                    <td className="p-2 font-bold text-slate-900 dark:text-slate-100">
                                      Q{r.printedQuestionNumber}
                                    </td>
                                    <td className="p-2">
                                      <span className="rounded bg-slate-900 dark:bg-slate-700 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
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
                                        <div className="flex flex-wrap gap-1 font-mono text-[10px] text-slate-600 dark:text-slate-300">
                                          {Object.entries(r.fillRatios || {}).map(
                                            ([lbl, val]) => (
                                              <span
                                                key={lbl}
                                                className={`rounded px-1 ${
                                                  val >= calib.filledThreshold
                                                    ? "bg-emerald-100 dark:bg-emerald-500/20 font-bold text-emerald-800 dark:text-emerald-300"
                                                    : val >= calib.ambiguousMinThreshold
                                                    ? "bg-amber-100 dark:bg-amber-500/20 font-bold text-amber-800 dark:text-amber-300"
                                                    : "bg-slate-100 dark:bg-slate-800"
                                                }`}
                                              >
                                                {lbl}:{Math.round(Number(val) * 100)}%
                                              </span>
                                            )
                                          )}
                                        </div>
                                      </td>
                                    ) : (
                                      <td className="p-2 font-mono font-bold text-slate-700 dark:text-slate-300">
                                        {gradedQ?.correctOptions.join("/") || "-"}
                                      </td>
                                    )}
                                    <td className="p-2">
                                      {gradedQ ? (
                                        gradedQ.isBlank ? (
                                          <span className="rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                                            Blank (0)
                                          </span>
                                        ) : gradedQ.isCorrect ? (
                                          <span className="rounded bg-emerald-100 dark:bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:text-emerald-300">
                                            ✓ (+{gradedQ.marksAwarded})
                                          </span>
                                        ) : (
                                          <span className="rounded bg-rose-100 dark:bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-800 dark:text-rose-300">
                                            ✗ ({gradedQ.marksAwarded})
                                          </span>
                                        )
                                      ) : (
                                        <span className="text-[11px] text-slate-400">
                                          Ready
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
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Select or Upload a Scan Batch for {inspectorClass?.name}
                    </h3>
                    <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
                      Click any scan job on the left to inspect aligned OMR sheets, verify QR student identity, or manually audit flagged bubbles.
                    </p>
                  </Card>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: INTERACTIVE STUDENT ROSTER, SCHOOLS & INLINE QUICK-FIX         */}
      {/* ===================================================================== */}
      <OmrHubStudentRosterModal
        scope={rosterScope}
        allStudents={allHubStudents}
        classOptions={rosterClassOptions}
        schoolOptions={rosterSchoolOptions}
        onClose={() => setRosterScope(null)}
        onUpdated={() => loadHub(selectedExamId)}
      />

      {hub?.selectedExam && (
        <ExpoCandidatesImportModal
          isOpen={showOlympiadImportModal}
          onClose={() => setShowOlympiadImportModal(false)}
          examId={hub.selectedExam.id}
          examTitle={hub.selectedExam.title}
          examClassName={hub.selectedExam.class?.name}
          onImported={() => loadHub(hub.selectedExam?.id)}
        />
      )}

      {/* ===================================================================== */}
      {/* MODAL: ON-DEMAND CLASS-WISE RESULT CHECK & EVALUATION                 */}
      {/* ===================================================================== */}
      <Modal
        isOpen={classResultLoading || Boolean(classResultData)}
        onClose={() => {
          setClassResultData(null);
          setClassResultLoading(false);
        }}
        title={`Class Result · ${classResultTitle}`}
        description="On-demand class merit list filtered by participating school and Boys/Girls."
        size="xl"
      >
        {classResultLoading ? (
          <div className="py-14 text-center text-xs text-slate-500">
            <Loader2 className="mx-auto mb-2 h-7 w-7 animate-spin text-blue-600" />
            Evaluating processed OMR sheets for {classResultTitle}...
          </div>
        ) : classResultData ? (
          <div className="space-y-4 text-xs">
            {/* Result Summary Strip */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              <div className="rounded-xl border border-slate-200 dark:border-[#253456] bg-slate-50 dark:bg-[#182542] p-2.5">
                <div className="text-[10px] uppercase text-slate-500">Evaluated</div>
                <div className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                  {classResultStats.total}
                </div>
              </div>
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 p-2.5">
                <div className="text-[10px] uppercase text-emerald-700 dark:text-emerald-300">Passed</div>
                <div className="text-lg font-extrabold text-emerald-800 dark:text-emerald-200">
                  {classResultStats.passed}
                </div>
              </div>
              <div className="rounded-xl border border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-500/15 p-2.5">
                <div className="text-[10px] uppercase text-blue-700 dark:text-sky-300">Avg Score</div>
                <div className="text-lg font-extrabold text-blue-800 dark:text-sky-200">
                  {classResultStats.avgPct}%
                </div>
              </div>
              <div className="rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50 dark:bg-indigo-500/15 p-2.5">
                <div className="text-[10px] uppercase text-indigo-700 dark:text-indigo-300">Boys</div>
                <div className="text-lg font-extrabold text-indigo-800 dark:text-indigo-200">
                  {classResultStats.boys}
                </div>
              </div>
              <div className="rounded-xl border border-pink-200/70 dark:border-pink-500/30 bg-pink-50 dark:bg-pink-500/15 p-2.5">
                <div className="text-[10px] uppercase text-pink-700 dark:text-pink-300">Girls</div>
                <div className="text-lg font-extrabold text-pink-800 dark:text-pink-200">
                  {classResultStats.girls}
                </div>
              </div>
            </div>

            {/* Filters + Export + Publish */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={resultSearch}
                  onChange={(e) => setResultSearch(e.target.value)}
                  placeholder="Search student or school..."
                  className="h-9 rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 text-xs text-slate-900 dark:text-slate-100"
                />
                <Select
                  value={resultSchoolFilter}
                  onChange={(e) => setResultSchoolFilter(e.target.value)}
                  className="w-44"
                  options={[
                    { value: "ALL", label: "All Schools" },
                    ...classResultStats.schools.map((sc) => ({ value: sc, label: sc })),
                  ]}
                />
                <Select
                  value={resultGenderFilter}
                  onChange={(e) =>
                    setResultGenderFilter(e.target.value as "ALL" | "BOY" | "GIRL")
                  }
                  className="w-32"
                  options={[
                    { value: "ALL", label: "All Genders" },
                    { value: "BOY", label: "Boys Only" },
                    { value: "GIRL", label: "Girls Only" },
                  ]}
                />
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  iconOnly
                  tooltip="Export Class CSV"
                  onClick={handleExportClassResultCsv}
                  leftIcon={<Download className="h-4 w-4" />}
                />
                <Button
                  type="button"
                  variant="teal"
                  size="sm"
                  disabled={publishingClass || classResultData.students.length === 0}
                  onClick={() => void handlePublishClassResult()}
                >
                  {publishingClass ? "Publishing..." : "Publish Class Results"}
                </Button>
              </div>
            </div>

            {/* Merit Table */}
            <div className="max-h-96 overflow-auto rounded-xl border border-slate-200 dark:border-[#253456]">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 dark:bg-[#182542] text-[10px] font-bold uppercase text-slate-500 dark:text-slate-300">
                  <tr>
                    <th className="p-2.5">Rank</th>
                    <th className="p-2.5">Student</th>
                    <th className="p-2.5">Gender</th>
                    <th className="p-2.5">School</th>
                    <th className="p-2.5">Set</th>
                    <th className="p-2.5">C / W / B</th>
                    <th className="p-2.5">Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#253456]">
                  {filteredClassResults.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-slate-500">
                        No graded students match these filters.
                      </td>
                    </tr>
                  ) : (
                    filteredClassResults.map((st) => (
                      <tr key={st.pageId} className="hover:bg-slate-50/70 dark:hover:bg-[#182542]/50">
                        <td className="p-2.5 font-extrabold text-slate-900 dark:text-slate-100">
                          #{st.rank}
                        </td>
                        <td className="p-2.5">
                          <div className="font-bold text-slate-900 dark:text-slate-100">
                            {st.studentName}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {st.admissionNo} {st.rollNo ? `· Roll ${st.rollNo}` : ""}
                          </div>
                        </td>
                        <td className="p-2.5">
                          <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 dark:text-slate-300">
                            {st.gender || "-"}
                          </span>
                        </td>
                        <td className="p-2.5 text-slate-700 dark:text-slate-300">
                          {st.schoolName || "-"}
                        </td>
                        <td className="p-2.5 font-mono font-semibold">
                          {st.paperSetCode}
                        </td>
                        <td className="p-2.5 font-semibold">
                          <span className="text-emerald-600 dark:text-emerald-400">{st.correctCount}</span> /{" "}
                          <span className="text-rose-600 dark:text-rose-400">{st.incorrectCount}</span> /{" "}
                          <span className="text-slate-400">{st.unansweredCount}</span>
                        </td>
                        <td className="p-2.5 font-bold text-blue-700 dark:text-sky-300">
                          {st.obtainedMarks}/{st.maxMarks} ({st.percentage}%)
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </Modal>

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
            <div className="rounded-lg border border-slate-200 dark:border-[#253456] bg-slate-50 dark:bg-[#182542] p-3 space-y-1">
              <div>
                Machine Detection (Immutable):{" "}
                <strong>{editingResponse.detectedOption || "BLANK"}</strong> (
                {editingResponse.detectionStatus}, Confidence{" "}
                {Math.round(editingResponse.confidenceScore * 100)}%)
              </div>
              <div className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                Fill Ratios:{" "}
                {Object.entries(editingResponse.fillRatios || {})
                  .map(([k, v]) => `${k}=${Math.round(Number(v) * 100)}%`)
                  .join(" · ")}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block font-bold text-slate-700 dark:text-slate-200">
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
                          : "border-slate-200 dark:border-[#253456] bg-white dark:bg-[#111B30] text-slate-700 dark:text-slate-200"
                      }`}
                    >
                      {opt}
                    </button>
                  )
                )}
              </div>
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700 dark:text-slate-200">
                Correction Reason (Required for Audit Log) *
              </label>
              <textarea
                value={correctionReason}
                onChange={(e) => setCorrectionReason(e.target.value)}
                rows={2}
                placeholder="e.g., Light pencil erasure smudge confirmed option B clearly darker."
                className="w-full rounded-lg border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                required
              />
            </div>

            {editingResponse.corrections && editingResponse.corrections.length > 0 ? (
              <div className="rounded-lg border border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/15 p-2.5">
                <div className="mb-1 flex items-center gap-1 font-bold text-amber-900 dark:text-amber-300">
                  <AlertTriangle className="h-3.5 w-3.5" /> Correction Audit Trail
                </div>
                <div className="max-h-28 space-y-1 overflow-y-auto text-[11px] text-amber-950 dark:text-amber-200">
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

            <div className="flex justify-end gap-2 border-t border-slate-100 dark:border-[#253456] pt-3">
              <Button type="button" variant="outline" onClick={() => setEditingResponse(null)}>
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

      {showConsolidatedModal ? (
        <OmrConsolidatedMeritModal
          isOpen={showConsolidatedModal}
          onClose={() => setShowConsolidatedModal(false)}
          exams={hub?.exams || []}
          defaultExamId={selectedExamId}
          onPublished={() => void loadHub(selectedExamId)}
        />
      ) : null}
    </div>
  );
};
