"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatedDownloadButton } from "@/components/ui/AnimatedDownloadButton";
import {
  Plus,
  Search,
  Save,
  Printer,
  Download,
  FileCode2,
  Lock,
  CheckCircle2,
  ArrowUp,
  ArrowDown,
  Copy,
  Trash2,
  GitBranch,
  GripVertical,
  Layers,
  KeyRound,
  Settings2,
  Loader2,
  AlertTriangle,
  Sparkles,
  Upload,
  X,
  Image as ImageIcon,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { ExaminationNav } from "./ExaminationNav";
import { ExamCreateModal } from "./ExamCreateModal";
import { QuestionFormModal } from "./QuestionFormModal";
import { A4PaperPreviewPane } from "./A4PaperPreviewPane";
import {
  generateExamPaperLatex,
  renderExamPaperDocumentHtml,
} from "@/lib/examPaperRenderer";
import type {
  AnswerKeyDto,
  AnswerKeyEntryDto,
  ExamDetailDto,
  ExamQuestionDto,
  ExamSchoolContext,
  ExamSectionDto,
  PaperSetDto,
  QuestionDto,
  QuestionType,
} from "@/types/examinations";
import {
  apiAddExamSection,
  apiAddQuestionToExam,
  apiFetchAnswerKeys,
  apiFetchExamById,
  apiFetchExamContext,
  apiFetchExams,
  apiFetchQuestions,
  apiFreezeAnswerKey,
  apiGeneratePaperSets,
  apiRemoveExamQuestion,
  apiReorderExamQuestions,
  apiSaveAnswerKey,
  apiUpdateExamDraft,
  apiUpdateExamQuestion,
  apiUpdateExamStatus,
} from "@/services/examinationsApiService";

export const QuestionPaperDesignerView: React.FC = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();

  const urlExamId = searchParams.get("examId") || "";

  const [context, setContext] = useState<ExamSchoolContext | null>(null);
  const [examsList, setExamsList] = useState<ExamDetailDto[]>([]);
  const [exam, setExam] = useState<ExamDetailDto | null>(null);
  const [answerKeys, setAnswerKeys] = useState<AnswerKeyDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingState, setSavingState] = useState<"saved" | "saving">("saved");

  // Active selection states
  const [selectedSetCode, setSelectedSetCode] = useState<string>("");
  const [activeSectionId, setActiveSectionId] = useState<string>("");
  const [showKeySheetPreview, setShowKeySheetPreview] = useState(false);

  // Left panel Question Bank filters
  const [bankQuestions, setBankQuestions] = useState<QuestionDto[]>([]);
  const [bankSearch, setBankSearch] = useState("");
  const [bankSubjectId, setBankSubjectId] = useState("");
  const [bankType, setBankType] = useState<QuestionType | "">("");
  const [loadingBank, setLoadingBank] = useState(false);

  // Add Section inline form
  const [showAddSection, setShowAddSection] = useState(false);
  const [newSecCode, setNewSecCode] = useState("");
  const [newSecTitle, setNewSecTitle] = useState("");
  const [newSecInstructions, setNewSecInstructions] = useState("");

  // Drag state
  const [draggedEqId, setDraggedEqId] = useState<string | null>(null);

  // Modals
  const [showCreateExamModal, setShowCreateExamModal] = useState(false);
  const [showQuestionModal, setShowQuestionModal] = useState(false);
  const [versionSourceEq, setVersionSourceEq] = useState<ExamQuestionDto | null>(null);
  const [autoAttachSectionId, setAutoAttachSectionId] = useState<string>("");

  const [showExamSettingsModal, setShowExamSettingsModal] = useState(false);
  const [showPaperSetsModal, setShowPaperSetsModal] = useState(false);
  const [showAnswerKeyModal, setShowAnswerKeyModal] = useState(false);
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiCount, setAiCount] = useState("10");
  const [aiMarks, setAiMarks] = useState("1");
  const [aiTargetSectionId, setAiTargetSectionId] = useState("");
  const [aiGenerating, setAiGenerating] = useState(false);

  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [bulkMarks, setBulkMarks] = useState("1");
  const [bulkTargetSectionId, setBulkTargetSectionId] = useState("");
  const [bulkImporting, setBulkImporting] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  // Exam Settings Form
  const [draftTitle, setDraftTitle] = useState("");
  const [draftPaperCode, setDraftPaperCode] = useState("");
  const [draftExamDate, setDraftExamDate] = useState("");
  const [draftDuration, setDraftDuration] = useState("180");
  const [draftMaxMarks, setDraftMaxMarks] = useState("80");
  const [draftPassingMarks, setDraftPassingMarks] = useState("27");
  const [draftNegEnabled, setDraftNegEnabled] = useState(false);
  const [draftDefaultNeg, setDraftDefaultNeg] = useState("0");
  const [draftInstructions, setDraftInstructions] = useState("");

  // Paper Sets Modal State
  const [setCodesSelected, setSetCodesSelected] = useState<string[]>(["A", "B", "C", "D"]);
  const [shuffleQuestions, setShuffleQuestions] = useState(true);
  const [shuffleOptions, setShuffleOptions] = useState(true);
  const [generatingSets, setGeneratingSets] = useState(false);

  // Answer Key Modal Draft State
  const [keyDraftEntries, setKeyDraftEntries] = useState<
    Record<
      string,
      {
        correctOptionLabels: string[];
        correctTextAnswer: string;
        correctMarks: string;
        negativeMarks: string;
        isBonus: boolean;
        explanation: string;
      }
    >
  >({});
  const [keyRevisionReason, setKeyRevisionReason] = useState("");
  const [savingKey, setSavingKey] = useState(false);

  const loadBaseData = useCallback(async () => {
    const [ctxRes, listRes] = await Promise.all([
      apiFetchExamContext(),
      apiFetchExams({ limit: 40 }),
    ]);
    if (ctxRes.success && ctxRes.data) {
      setContext(ctxRes.data);
    }
    if (listRes.success && listRes.data) {
      setExamsList(listRes.data.exams || []);
    }
  }, []);

  const loadExamDetail = useCallback(
    async (targetExamId: string) => {
      if (!targetExamId) {
        setExam(null);
        setAnswerKeys([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      const [detailRes, keysRes] = await Promise.all([
        apiFetchExamById(targetExamId),
        apiFetchAnswerKeys(targetExamId),
      ]);
      setLoading(false);

      if (!detailRes.success || !detailRes.data) {
        toast.error(detailRes.error || "Unable to load examination");
        return;
      }
      const loadedExam = detailRes.data;
      setExam(loadedExam);

      if (loadedExam.sections.length > 0) {
        setActiveSectionId((prev) =>
          loadedExam.sections.some((s) => s.id === prev)
            ? prev
            : loadedExam.sections[0].id
        );
      } else {
        setActiveSectionId("");
      }

      if (keysRes.success && keysRes.data) {
        setAnswerKeys(keysRes.data);
      } else {
        setAnswerKeys([]);
      }
    },
    [toast]
  );

  const loadBankQuestions = useCallback(async () => {
    setLoadingBank(true);
    const res = await apiFetchQuestions({
      limit: 30,
      subjectId: bankSubjectId || exam?.subjectId || undefined,
      questionType: bankType || undefined,
      search: bankSearch.trim() || undefined,
    });
    setLoadingBank(false);
    if (res.success && res.data) {
      setBankQuestions(res.data.questions || []);
    }
  }, [bankSubjectId, bankType, bankSearch, exam?.subjectId]);

  useEffect(() => {
    let active = true;
    void Promise.all([apiFetchExamContext(), apiFetchExams({ limit: 40 })]).then(
      ([ctxRes, listRes]) => {
        if (!active) return;
        if (ctxRes.success && ctxRes.data) {
          setContext(ctxRes.data);
        }
        if (listRes.success && listRes.data) {
          setExamsList(listRes.data.exams || []);
        }
      }
    );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (urlExamId) {
      let active = true;
      void Promise.all([
        apiFetchExamById(urlExamId),
        apiFetchAnswerKeys(urlExamId),
      ]).then(([detailRes, keysRes]) => {
        if (!active) return;
        setLoading(false);
        if (!detailRes.success || !detailRes.data) {
          toast.error(detailRes.error || "Unable to load examination");
          return;
        }
        const loadedExam = detailRes.data;
        setExam(loadedExam);
        setActiveSectionId((prev) =>
          loadedExam.sections.some((s) => s.id === prev)
            ? prev
            : loadedExam.sections[0]?.id || ""
        );
        setAnswerKeys(keysRes.success && keysRes.data ? keysRes.data : []);
      });
      return () => {
        active = false;
      };
    }

    if (examsList.length > 0 && !exam) {
      const firstId = examsList[0].id;
      router.replace(
        `/examination/paper-designer?examId=${encodeURIComponent(firstId)}`
      );
      return;
    }

    if (examsList.length === 0) {
      const timer = setTimeout(() => setLoading(false), 0);
      return () => clearTimeout(timer);
    }
  }, [urlExamId, examsList, exam, router, toast]);

  useEffect(() => {
    let active = true;
    void apiFetchQuestions({
      limit: 30,
      subjectId: bankSubjectId || exam?.subjectId || undefined,
      questionType: bankType || undefined,
      search: bankSearch.trim() || undefined,
    }).then((res) => {
      if (!active) return;
      setLoadingBank(false);
      if (res.success && res.data) {
        setBankQuestions(res.data.questions || []);
      }
    });
    return () => {
      active = false;
    };
  }, [bankSubjectId, bankType, bankSearch, exam?.subjectId]);

  // Active Master Answer Key
  const activeMasterKey = useMemo<AnswerKeyDto | null>(() => {
    return (
      answerKeys.find((k) => k.isActive && !k.paperSetId) ||
      answerKeys.find((k) => k.isActive) ||
      answerKeys[0] ||
      null
    );
  }, [answerKeys]);

  // Selected Paper Set DTO
  const activePaperSet = useMemo<PaperSetDto | null>(() => {
    if (!exam || !selectedSetCode) return null;
    return exam.paperSets.find((s) => s.setCode === selectedSetCode) || null;
  }, [exam, selectedSetCode]);

  const isLocked = exam ? exam.status !== "DRAFT" : false;

  const totalMappedMarks = useMemo(() => {
    if (!exam) return 0;
    return (exam.examQuestions || []).reduce(
      (acc, q) => acc + Number(q.marks || 0),
      0
    );
  }, [exam]);

  // Sync modal state when opening Settings
  const openExamSettings = () => {
    if (!exam) return;
    setDraftTitle(exam.title);
    setDraftPaperCode(exam.paperCode || "");
    setDraftExamDate(exam.examDate ? exam.examDate.slice(0, 10) : "");
    setDraftDuration(String(exam.durationMinutes));
    setDraftMaxMarks(String(exam.maxMarks));
    setDraftPassingMarks(String(exam.passingMarks));
    setDraftNegEnabled(Boolean(exam.negativeMarkingEnabled));
    setDraftDefaultNeg(String(exam.defaultNegativeMarks || 0));
    setDraftInstructions(exam.instructions || "");
    setShowExamSettingsModal(true);
  };

  const handleSaveExamSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exam) return;
    setSavingState("saving");
    const res = await apiUpdateExamDraft(exam.id, {
      title: draftTitle.trim(),
      paperCode: draftPaperCode.trim() || undefined,
      examDate: draftExamDate || undefined,
      durationMinutes: Number(draftDuration),
      maxMarks: Number(draftMaxMarks),
      passingMarks: Number(draftPassingMarks),
      negativeMarkingEnabled: draftNegEnabled,
      defaultNegativeMarks: draftNegEnabled ? Number(draftDefaultNeg || 0) : 0,
      instructions: draftInstructions.trim(),
    });
    setSavingState("saved");
    if (!res.success || !res.data) {
      toast.error(res.error || "Failed to update examination settings");
      return;
    }
    toast.success("Examination details updated");
    setShowExamSettingsModal(false);
    await loadExamDetail(exam.id);
    await loadBaseData();
  };

  const handleManualSaveDraft = async () => {
    if (!exam) return;
    setSavingState("saving");
    const res = await apiUpdateExamDraft(exam.id, {
      title: exam.title,
      instructions: exam.instructions || "",
    });
    setSavingState("saved");
    if (!res.success) {
      toast.error(res.error || "Save draft check failed");
      return;
    }
    toast.success("Draft synced & verified on server");
    await loadExamDetail(exam.id);
  };

  const handleAddSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exam) return;
    if (!newSecCode.trim() || !newSecTitle.trim()) {
      toast.error("Section code and title are required");
      return;
    }
    setSavingState("saving");
    const res = await apiAddExamSection(exam.id, {
      code: newSecCode.trim().toUpperCase(),
      title: newSecTitle.trim(),
      instructions: newSecInstructions.trim() || undefined,
      orderIndex: (exam.sections?.length || 0) + 1,
    });
    setSavingState("saved");
    if (!res.success) {
      toast.error(res.error || "Could not create section");
      return;
    }
    toast.success(`Added Section ${newSecCode.trim().toUpperCase()}`);
    setNewSecCode("");
    setNewSecTitle("");
    setNewSecInstructions("");
    setShowAddSection(false);
    await loadExamDetail(exam.id);
  };

  const handleAddQuestionFromBank = async (
    q: QuestionDto,
    targetSecId?: string
  ) => {
    if (!exam) return;
    const sectionId = targetSecId || activeSectionId || exam.sections?.[0]?.id;
    if (!sectionId) {
      toast.error("Please create at least one section first");
      return;
    }
    setSavingState("saving");
    const res = await apiAddQuestionToExam(exam.id, {
      sectionId,
      questionId: q.id,
      marks: Number(q.marks || 1),
      negativeMarks: exam.negativeMarkingEnabled
        ? Number(q.negativeMarks || exam.defaultNegativeMarks || 0)
        : Number(q.negativeMarks || 0),
      isOptional: false,
    });
    setSavingState("saved");
    if (!res.success) {
      toast.error(res.error || "Failed to add question to paper");
      return;
    }
    toast.success("Question added to paper");
    await loadExamDetail(exam.id);
  };

  const handleUpdateExamQuestion = async (
    eqId: string,
    patch: { marks?: number; negativeMarks?: number; isOptional?: boolean; sectionId?: string }
  ) => {
    if (!exam) return;
    setSavingState("saving");
    const res = await apiUpdateExamQuestion(exam.id, eqId, patch);
    setSavingState("saved");
    if (!res.success) {
      toast.error(res.error || "Could not update question settings");
      return;
    }
    await loadExamDetail(exam.id);
  };

  const handleRemoveExamQuestion = async (eqId: string) => {
    if (!exam) return;
    setSavingState("saving");
    const res = await apiRemoveExamQuestion(exam.id, eqId);
    setSavingState("saved");
    if (!res.success) {
      toast.error(res.error || "Failed to remove question");
      return;
    }
    toast.success("Question removed from paper");
    await loadExamDetail(exam.id);
  };

  const handleReorderQuestions = async (
    orderedItems: Array<{ examQuestionId: string; sectionId: string }>
  ) => {
    if (!exam) return;
    setSavingState("saving");
    const res = await apiReorderExamQuestions(exam.id, orderedItems);
    setSavingState("saved");
    if (!res.success) {
      toast.error(res.error || "Failed to reorder questions");
      return;
    }
    await loadExamDetail(exam.id);
  };

  const moveQuestionStep = async (eqId: string, direction: -1 | 1) => {
    if (!exam) return;
    const sorted = [...exam.examQuestions].sort(
      (a, b) => a.orderIndex - b.orderIndex || a.questionNumber - b.questionNumber
    );
    const index = sorted.findIndex((q) => q.id === eqId);
    const swapIndex = index + direction;
    if (index < 0 || swapIndex < 0 || swapIndex >= sorted.length) return;

    const copy = [...sorted];
    const [moved] = copy.splice(index, 1);
    copy.splice(swapIndex, 0, moved);

    await handleReorderQuestions(
      copy.map((item) => ({
        examQuestionId: item.id,
        sectionId: item.sectionId,
      }))
    );
  };

  const handleDropOnQuestion = async (targetEqId: string) => {
    if (!exam || !draggedEqId || draggedEqId === targetEqId) {
      setDraggedEqId(null);
      return;
    }
    const sorted = [...exam.examQuestions].sort(
      (a, b) => a.orderIndex - b.orderIndex || a.questionNumber - b.questionNumber
    );
    const fromIdx = sorted.findIndex((q) => q.id === draggedEqId);
    const toIdx = sorted.findIndex((q) => q.id === targetEqId);
    if (fromIdx < 0 || toIdx < 0) {
      setDraggedEqId(null);
      return;
    }
    const targetSectionId = sorted[toIdx].sectionId;
    const copy = [...sorted];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, { ...moved, sectionId: targetSectionId });
    setDraggedEqId(null);

    await handleReorderQuestions(
      copy.map((item) => ({
        examQuestionId: item.id,
        sectionId: item.sectionId,
      }))
    );
  };

  // Answer Key Manager Helpers
  const openAnswerKeyManager = () => {
    if (!exam) return;
    const entryMap = new Map<string, AnswerKeyEntryDto>();
    (activeMasterKey?.entries || []).forEach((ent) => {
      entryMap.set(ent.examQuestionId, ent);
    });

    const initialDraft: typeof keyDraftEntries = {};
    for (const eq of exam.examQuestions || []) {
      const existing = entryMap.get(eq.id);
      const defaultLabels = (eq.question.options || [])
        .filter((o) => o.isCorrect)
        .map((o) => o.label);

      initialDraft[eq.id] = {
        correctOptionLabels:
          existing?.correctOptionLabels?.length
            ? existing.correctOptionLabels
            : defaultLabels,
        correctTextAnswer: existing?.correctTextAnswer || "",
        correctMarks: String(existing?.correctMarks ?? eq.marks),
        negativeMarks: String(existing?.negativeMarks ?? eq.negativeMarks ?? 0),
        isBonus: Boolean(existing?.isBonus),
        explanation: existing?.explanation || eq.question.explanation || "",
      };
    }

    setKeyDraftEntries(initialDraft);
    setKeyRevisionReason("");
    setShowAnswerKeyModal(true);
  };

  const handleSaveAnswerKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exam) return;

    if (activeMasterKey?.isFrozen && !keyRevisionReason.trim()) {
      toast.error("Master answer key is frozen. Provide a revision reason to publish v" + (activeMasterKey.version + 1));
      return;
    }

    const entries = (exam.examQuestions || []).map((eq) => {
      const d = keyDraftEntries[eq.id];
      return {
        examQuestionId: eq.id,
        correctOptionLabels: d?.correctOptionLabels || [],
        correctTextAnswer: d?.correctTextAnswer?.trim() || undefined,
        correctMarks: Number(d?.correctMarks || eq.marks),
        negativeMarks: Number(d?.negativeMarks || 0),
        isBonus: Boolean(d?.isBonus),
        explanation: d?.explanation?.trim() || undefined,
      };
    });

    setSavingKey(true);
    const res = await apiSaveAnswerKey(exam.id, {
      notes: "Updated in Paper Designer Studio",
      createRevision: Boolean(activeMasterKey?.isFrozen),
      reason: keyRevisionReason.trim() || undefined,
      entries,
    });
    setSavingKey(false);

    if (!res.success) {
      toast.error(res.error || "Failed to save answer key");
      return;
    }
    toast.success("Answer key saved securely");
    setShowAnswerKeyModal(false);
    await loadExamDetail(exam.id);
  };

  const handleFreezeKey = async () => {
    if (!exam || !activeMasterKey) return;
    setSavingKey(true);
    const res = await apiFreezeAnswerKey(exam.id, activeMasterKey.id);
    setSavingKey(false);
    if (!res.success) {
      toast.error(res.error || "Could not freeze answer key");
      return;
    }
    toast.success("Answer key frozen & locked for evaluation");
    await loadExamDetail(exam.id);
  };

  // Paper Sets Generation
  const handleGenerateSets = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exam) return;
    if (setCodesSelected.length === 0) {
      toast.error("Select at least one set code (A, B, C, or D)");
      return;
    }
    setGeneratingSets(true);
    const res = await apiGeneratePaperSets(exam.id, {
      setCodes: setCodesSelected,
      shuffleQuestions,
      shuffleOptions,
    });
    setGeneratingSets(false);
    if (!res.success) {
      toast.error(res.error || "Could not generate paper sets");
      return;
    }
    toast.success(`Generated ${setCodesSelected.join(", ")} sets`);
    setShowPaperSetsModal(false);
    await loadExamDetail(exam.id);
  };

  // Print & Export
  const handlePrintPaper = () => {
    if (!exam || !context?.school) return;
    const html = renderExamPaperDocumentHtml(
      {
        exam,
        school: context.school,
        paperSet: activePaperSet,
        answerKey: showKeySheetPreview ? activeMasterKey : null,
        includeConfidentialAnswerKey: showKeySheetPreview,
      },
      { standaloneHtml: true }
    );
    const printWin = window.open("", "_blank", "width=900,height=1100");
    if (!printWin) {
      toast.error("Pop-up blocked. Please allow pop-ups for print preview.");
      return;
    }
    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
    setTimeout(() => {
      printWin.focus();
      printWin.print();
    }, 350);
  };

  const handleDownloadPdf = async () => {
    if (!exam || !context?.school) return;
    setExportingPdf(true);
    try {
      const html = renderExamPaperDocumentHtml(
        {
          exam,
          school: context.school,
          paperSet: activePaperSet,
          includeConfidentialAnswerKey: false,
        },
        { standaloneHtml: true }
      );
      const safeName = `${exam.paperCode || exam.title}${
        activePaperSet ? `-Set-${activePaperSet.setCode}` : ""
      }`
        .replace(/[^a-zA-Z0-9._-]+/g, "-")
        .toLowerCase();

      const res = await fetch("/api/examinations/export-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ html, filename: safeName }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (!res.ok || !contentType.includes("application/pdf")) {
        const errJson = await res.json().catch(() => null);
        toast.info(errJson?.error || "Opening browser print dialog as PDF fallback...");
        handlePrintPaper();
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${safeName}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      toast.success("Downloaded exact A4 Question Paper PDF");
    } catch {
      toast.error("PDF download failed");
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportLatex = () => {
    if (!exam || !context?.school) return;
    const tex = generateExamPaperLatex({
      exam,
      school: context.school,
      paperSet: activePaperSet,
    });
    const safeName = `${exam.paperCode || exam.title}${
      activePaperSet ? `-Set-${activePaperSet.setCode}` : ""
    }`
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .toLowerCase();

    const blob = new Blob([tex], { type: "application/x-tex;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${safeName}.tex`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    toast.success("Downloaded standalone LaTeX (.tex) source");
  };

  const handleTransitionStatus = async (nextStatus: "DRAFT" | "FINALIZED" | "PUBLISHED") => {
    if (!exam) return;
    if (nextStatus !== "DRAFT" && (exam.examQuestions || []).length === 0) {
      toast.error("Add at least one question before finalizing the paper");
      return;
    }
    setSavingState("saving");
    const res = await apiUpdateExamStatus(exam.id, nextStatus);
    setSavingState("saved");
    if (!res.success) {
      toast.error(res.error || `Could not change status to ${nextStatus}`);
      return;
    }
    toast.success(
      nextStatus === "DRAFT"
        ? "Examination unpublished and unlocked for editing"
        : nextStatus === "FINALIZED"
        ? "Paper finalized and question versions locked"
        : "Examination published!"
    );
    await loadExamDetail(exam.id);
    await loadBaseData();
  };

  // No exams empty state
  if (!loading && !exam) {
    return (
      <div className="space-y-4">
        <ExaminationNav />
        <Card className="flex flex-col items-center justify-center p-12 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <Sparkles className="h-6 w-6" />
          </div>
          <h2 className="text-base font-bold text-slate-900">
            Welcome to the Question Paper Designer Studio
          </h2>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            Create an examination to unlock the three-panel paper studio with live A4 preview, Answer Key manager, Paper Sets A/B/C/D, PDF download, and LaTeX source export.
          </p>
          <Button
            type="button"
            onClick={() => setShowCreateExamModal(true)}
            className="mt-4 bg-blue-600 text-xs text-white hover:bg-blue-700"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" /> Create Examination
          </Button>
        </Card>

        <ExamCreateModal
          isOpen={showCreateExamModal}
          onClose={() => setShowCreateExamModal(false)}
          context={context}
          onContextRefresh={loadBaseData}
          onCreated={(created) => {
            router.replace(`/examination/paper-designer?examId=${encodeURIComponent(created.id)}`);
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <ExaminationNav />

      {/* Top Studio Toolbar */}
      <Card className="p-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Left: Exam Selector & Status */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={exam?.id || ""}
              onChange={(e) => {
                if (e.target.value) {
                  setSelectedSetCode("");
                  router.push(
                    `/examination/paper-designer?examId=${encodeURIComponent(e.target.value)}`
                  );
                }
              }}
              className="max-w-[240px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:border-blue-500 focus:outline-none"
            >
              {examsList.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title} ({ex.class?.name || "Class"})
                </option>
              ))}
            </select>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowCreateExamModal(true)}
              className="text-xs"
            >
              <Plus className="mr-1 h-3.5 w-3.5" /> New Exam
            </Button>

            {exam ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    exam.status === "DRAFT"
                      ? "bg-amber-50 text-amber-700"
                      : exam.status === "FINALIZED"
                      ? "bg-blue-50 text-blue-700"
                      : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  {exam.status}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    Math.abs(totalMappedMarks - Number(exam.maxMarks)) > 0.01
                      ? "bg-rose-50 text-rose-700"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {totalMappedMarks} / {Number(exam.maxMarks)} Marks
                </span>
                <span className="text-[11px] font-medium text-slate-400">
                  {savingState === "saving" ? "Saving..." : "• Synced"}
                </span>
              </div>
            ) : null}
          </div>

          {/* Right: Action Toolbar */}
          {exam ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={openExamSettings}
                className="text-xs"
              >
                <Settings2 className="mr-1 h-3.5 w-3.5" /> Details
              </Button>

              {!isLocked ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleManualSaveDraft}
                  className="text-xs"
                >
                  <Save className="mr-1 h-3.5 w-3.5" /> Save Draft
                </Button>
              ) : null}

              {/* Paper Set Switcher */}
              <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 px-1.5 py-0.5">
                <select
                  value={selectedSetCode}
                  onChange={(e) => setSelectedSetCode(e.target.value)}
                  className="bg-transparent py-1 text-xs font-semibold text-slate-700 focus:outline-none"
                  title="Preview Paper Set"
                >
                  <option value="">Master Paper</option>
                  {(exam.paperSets || []).map((ps) => (
                    <option key={ps.id} value={ps.setCode}>
                      Set {ps.setCode}
                    </option>
                  ))}
                </select>
                {!isLocked ? (
                  <button
                    type="button"
                    title="Manage Paper Sets"
                    aria-label="Manage Paper Sets"
                    onClick={() => setShowPaperSetsModal(true)}
                    className="uiverse-pill-btn uiverse-pill-sm ml-1 bg-white text-blue-600 shadow-2xs hover:bg-blue-50"
                  >
                    <span className="uiverse-pill-icon"><Plus className="h-3.5 w-3.5" /></span>
                    <span className="uiverse-pill-label">Paper Sets</span>
                  </button>
                ) : null}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={openAnswerKeyManager}
                className="text-xs"
              >
                <KeyRound className="mr-1 h-3.5 w-3.5 text-amber-600" />
                Answer Key
                {activeMasterKey?.isFrozen ? (
                  <Lock className="ml-1 h-3 w-3 text-emerald-600" />
                ) : null}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handlePrintPaper}
                className="text-xs"
              >
                <Printer className="mr-1 h-3.5 w-3.5" /> Print
              </Button>

              <AnimatedDownloadButton
                label="Export PDF"
                doneLabel="Open"
                disabled={exportingPdf}
                onClick={handleDownloadPdf}
                title="Export Question Paper PDF"
              />

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleExportLatex}
                className="text-xs"
              >
                <FileCode2 className="mr-1 h-3.5 w-3.5 text-purple-600" />
                LaTeX
              </Button>

              {exam.status === "DRAFT" ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleTransitionStatus("FINALIZED")}
                  className="bg-blue-600 text-xs text-white hover:bg-blue-700"
                >
                  <Lock className="mr-1 h-3.5 w-3.5" /> Finalize Paper
                </Button>
              ) : exam.status === "FINALIZED" ? (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleTransitionStatus("DRAFT")}
                    className="border-amber-200 bg-amber-50 text-xs text-amber-800 hover:bg-amber-100"
                  >
                    Reopen Draft
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => handleTransitionStatus("PUBLISHED")}
                    className="bg-emerald-600 text-xs text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Publish Exam
                  </Button>
                </>
              ) : exam.status === "PUBLISHED" ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleTransitionStatus("DRAFT")}
                  className="border-amber-300 bg-amber-50 text-xs text-amber-900 hover:bg-amber-100"
                >
                  Unpublish &amp; Edit
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      </Card>

      {loading || !exam || !context?.school ? (
        <Card className="p-10 text-center text-xs text-slate-500">
          Loading Paper Designer Studio...
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          {/* LEFT PANEL: Sections & Question Bank */}
          <div className="space-y-3 lg:col-span-3">
            {/* Sections Manager */}
            <Card className="p-3">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                  <Layers className="h-3.5 w-3.5 text-blue-600" />
                  <span>Sections</span>
                </div>
                {!isLocked ? (
                  <button
                    type="button"
                    title="Add Section"
                    aria-label="Add Section"
                    onClick={() => setShowAddSection((v) => !v)}
                    className="uiverse-pill-btn uiverse-pill-sm bg-blue-50 text-blue-600 hover:bg-blue-100"
                  >
                    <span className="uiverse-pill-icon"><Plus className="h-3.5 w-3.5" /></span>
                    <span className="uiverse-pill-label">Add Section</span>
                  </button>
                ) : null}
              </div>

              {showAddSection ? (
                <form
                  onSubmit={handleAddSection}
                  className="mb-2.5 space-y-2 rounded-lg border border-blue-200 bg-blue-50/40 p-2.5"
                >
                  <div className="grid grid-cols-3 gap-1.5">
                    <input
                      type="text"
                      value={newSecCode}
                      onChange={(e) => setNewSecCode(e.target.value)}
                      placeholder="B"
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-xs font-bold uppercase focus:outline-none"
                      required
                    />
                    <input
                      type="text"
                      value={newSecTitle}
                      onChange={(e) => setNewSecTitle(e.target.value)}
                      placeholder="Short Answer"
                      className="col-span-2 rounded border border-slate-200 bg-white px-2 py-1 text-xs focus:outline-none"
                      required
                    />
                  </div>
                  <input
                    type="text"
                    value={newSecInstructions}
                    onChange={(e) => setNewSecInstructions(e.target.value)}
                    placeholder="Section instructions (optional)"
                    className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs focus:outline-none"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      title="Cancel"
                      aria-label="Cancel"
                      onClick={() => setShowAddSection(false)}
                      className="uiverse-pill-btn uiverse-pill-sm bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
                    >
                      <span className="uiverse-pill-icon"><X className="h-3.5 w-3.5" /></span>
                      <span className="uiverse-pill-label">Cancel</span>
                    </button>
                    <button
                      type="submit"
                      title="Add Section"
                      aria-label="Add Section"
                      className="uiverse-pill-btn uiverse-pill-sm bg-blue-600 text-white hover:bg-blue-700"
                    >
                      <span className="uiverse-pill-icon"><Plus className="h-3.5 w-3.5" /></span>
                      <span className="uiverse-pill-label">Add</span>
                    </button>
                  </div>
                </form>
              ) : null}

              <div className="space-y-1.5">
                {exam.sections.map((sec: ExamSectionDto) => {
                  const secQs = (exam.examQuestions || []).filter(
                    (q) => q.sectionId === sec.id
                  );
                  const secMarks = secQs.reduce((s, q) => s + Number(q.marks || 0), 0);
                  const active = activeSectionId === sec.id;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setActiveSectionId(sec.id)}
                      className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors ${
                        active
                          ? "border-blue-500 bg-blue-50/70 dark:bg-blue-500/20 text-blue-900 dark:text-sky-300"
                          : "border-slate-200 dark:border-[#253456] bg-white dark:bg-[#111B30] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#182542]"
                      }`}
                    >
                      <span className="truncate font-semibold">
                        Sec {sec.code}: {sec.title}
                      </span>
                      <span className="ml-2 flex shrink-0 items-center gap-1.5 text-[10px] font-bold text-slate-500">
                        <span>{secQs.length}Q · {secMarks}M</span>
                        {!isLocked && (
                          <span
                            role="button"
                            tabIndex={0}
                            title="Delete section"
                            onClick={async (e) => {
                              e.stopPropagation();
                              const r = await fetch(`/api/examinations/sections/${sec.id}`, {
                                method: "DELETE",
                              });
                              if (!r.ok) {
                            const ej = await r.json().catch(() => null);
                            toast.error(ej?.message || ej?.error || `HTTP ${r.status}`);
                            return;
                          }
                          if (r.ok) {
                                toast.success(`Deleted Section ${sec.code}`);
                                await loadExamDetail(exam.id);
                              } else {
                                toast.error("Failed to delete section");
                              }
                            }}
                            className="rounded p-0.5 text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="h-3 w-3" />
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </Card>

            {/* Question Bank Browser */}
            <Card className="p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">
                  Question Bank
                </span>
                {!isLocked ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="New Question"
                      aria-label="New Question"
                      onClick={() => {
                        setVersionSourceEq(null);
                        setAutoAttachSectionId(activeSectionId || exam.sections?.[0]?.id || "");
                        setShowQuestionModal(true);
                      }}
                      className="uiverse-pill-btn uiverse-pill-sm bg-blue-600 text-white hover:bg-blue-700"
                    >
                      <span className="uiverse-pill-icon"><Plus className="h-3.5 w-3.5" /></span>
                      <span className="uiverse-pill-label">New Q</span>
                    </button>
                    <button
                      type="button"
                      title="AI Question Generator"
                      aria-label="AI Question Generator"
                      onClick={() => {
                        setAiTargetSectionId(activeSectionId || exam?.sections?.[0]?.id || "");
                        setShowAiModal(true);
                      }}
                      className="uiverse-pill-btn uiverse-pill-sm bg-violet-600 text-white hover:bg-violet-700"
                    >
                      <span className="uiverse-pill-icon"><Sparkles className="h-3.5 w-3.5" /></span>
                      <span className="uiverse-pill-label">AI Gen</span>
                    </button>
                    <button
                      type="button"
                      title="Bulk Paste Questions"
                      aria-label="Bulk Paste Questions"
                      onClick={() => {
                        setBulkTargetSectionId(activeSectionId || exam?.sections?.[0]?.id || "");
                        setShowBulkModal(true);
                      }}
                      className="uiverse-pill-btn uiverse-pill-sm bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      <span className="uiverse-pill-icon"><Upload className="h-3.5 w-3.5" /></span>
                      <span className="uiverse-pill-label">Bulk Paste</span>
                    </button>
                  </div>
                ) : null}
              </div>

              <div className="space-y-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={bankSearch}
                    onChange={(e) => setBankSearch(e.target.value)}
                    placeholder="Search bank questions..."
                    className="w-full rounded-lg border border-slate-200 py-1.5 pl-8 pr-2.5 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={bankSubjectId}
                    onChange={(e) => setBankSubjectId(e.target.value)}
                    className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] focus:outline-none"
                  >
                    <option value="">Exam Subject</option>
                    {context.subjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={bankType}
                    onChange={(e) => setBankType(e.target.value as QuestionType | "")}
                    className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] focus:outline-none"
                  >
                    <option value="">All Types</option>
                    <option value="MCQ">MCQ</option>
                    <option value="MULTI_SELECT">Multi-Select</option>
                    <option value="TRUE_FALSE">True/False</option>
                    <option value="NUMERICAL">Numerical</option>
                    <option value="SHORT_ANSWER">Short</option>
                    <option value="LONG_ANSWER">Long</option>
                  </select>
                </div>
              </div>

              <div className="mt-3 max-h-[460px] space-y-2 overflow-y-auto pr-0.5">
                {loadingBank ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    Loading bank...
                  </p>
                ) : bankQuestions.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    No matching bank questions. Click &quot;+ New Q&quot; to author one.
                  </p>
                ) : (
                  bankQuestions.map((q) => (
                    <div
                      key={q.id}
                      className="rounded-lg border border-slate-200 bg-white p-2.5 transition-colors hover:border-blue-200"
                    >
                      <div className="mb-1 flex items-center justify-between gap-1">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                          {q.questionType} · {Number(q.marks)}M · v{q.version}
                        </span>
                        {!isLocked ? (
                          <button
                            type="button"
                            title="Add Question to Paper"
                            aria-label="Add Question to Paper"
                            onClick={() => handleAddQuestionFromBank(q)}
                            className="uiverse-pill-btn uiverse-pill-sm bg-blue-50 text-blue-700 hover:bg-blue-100"
                          >
                            <span className="uiverse-pill-icon"><Plus className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Add</span>
                          </button>
                        ) : null}
                      </div>
                      <p className="line-clamp-3 text-[11px] leading-snug text-slate-800">
                        {q.prompt}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>

          {/* CENTER PANEL: Question Paper Builder Canvas */}
          <div className="space-y-3 lg:col-span-5">
            {Math.abs(totalMappedMarks - Number(exam.maxMarks)) > 0.01 ? (
              <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  Mapped marks ({totalMappedMarks}) differ from exam Maximum Marks ({Number(exam.maxMarks)}). Adjust marks or exam details before finalizing.
                </span>
              </div>
            ) : null}

            <div className="max-h-[calc(100vh-210px)] space-y-3 overflow-y-auto pr-1">
              {exam.sections.map((sec) => {
                const secQuestions = (exam.examQuestions || [])
                  .filter((eq) => eq.sectionId === sec.id)
                  .sort(
                    (a, b) =>
                      a.orderIndex - b.orderIndex || a.questionNumber - b.questionNumber
                  );

                return (
                  <Card key={sec.id} className="overflow-hidden border-slate-200">
                    <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-3.5 py-2.5">
                      <div>
                        <h3 className="text-xs font-extrabold text-slate-900">
                          Section {sec.code}: {sec.title}
                        </h3>
                        {sec.instructions ? (
                          <p className="text-[11px] text-slate-500">
                            {sec.instructions}
                          </p>
                        ) : null}
                      </div>
                      {!isLocked ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setVersionSourceEq(null);
                            setAutoAttachSectionId(sec.id);
                            setShowQuestionModal(true);
                          }}
                          className="text-[11px]"
                        >
                          <Plus className="mr-1 h-3 w-3" /> Add Q
                        </Button>
                      ) : null}
                    </div>

                    <div className="divide-y divide-slate-100 p-2">
                      {secQuestions.length === 0 ? (
                        <div className="py-6 text-center text-xs text-slate-400">
                          No questions in Section {sec.code} yet. Add from Question Bank or click &quot;+ Add Q&quot;.
                        </div>
                      ) : (
                        secQuestions.map((eq, idx) => (
                          <div
                            key={eq.id}
                            draggable={!isLocked}
                            onDragStart={() => setDraggedEqId(eq.id)}
                            onDragOver={(e) => {
                              if (!isLocked) e.preventDefault();
                            }}
                            onDrop={() => {
                              if (!isLocked) void handleDropOnQuestion(eq.id);
                            }}
                            className={`rounded-lg p-2.5 transition-colors ${
                              draggedEqId === eq.id
                                ? "bg-blue-50/70 opacity-60"
                                : "hover:bg-slate-50/70"
                            }`}
                          >
                            <div className="flex items-start gap-2">
                              {!isLocked ? (
                                <GripVertical className="mt-1 h-4 w-4 shrink-0 cursor-grab text-slate-300" />
                              ) : null}

                              <div className="min-w-0 flex-1 space-y-1.5">
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                  <div className="flex items-center gap-1.5">
                                    <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                      Q{eq.questionNumber}
                                    </span>
                                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                                      {eq.question.questionType}
                                    </span>
                                    <span className="rounded bg-purple-50 px-1.5 py-0.5 text-[10px] font-semibold text-purple-700">
                                      v{eq.questionVersion}
                                    </span>
                                    {eq.question.diagramUrl ? (
                                      <span className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                                        <ImageIcon className="h-2.5 w-2.5" /> Fig
                                      </span>
                                    ) : null}
                                  </div>

                                  {!isLocked ? (
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => void moveQuestionStep(eq.id, -1)}
                                        className="uiverse-pill-btn uiverse-pill-sm text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                                        title="Move up"
                                        aria-label="Move up"
                                      >
                                        <span className="uiverse-pill-icon"><ArrowUp className="h-3.5 w-3.5" /></span>
                                        <span className="uiverse-pill-label">Up</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => void moveQuestionStep(eq.id, 1)}
                                        className="uiverse-pill-btn uiverse-pill-sm text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                                        title="Move down"
                                        aria-label="Move down"
                                      >
                                        <span className="uiverse-pill-icon"><ArrowDown className="h-3.5 w-3.5" /></span>
                                        <span className="uiverse-pill-label">Down</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setVersionSourceEq(eq);
                                          setAutoAttachSectionId(eq.sectionId);
                                          setShowQuestionModal(true);
                                        }}
                                        className="uiverse-pill-btn uiverse-pill-sm text-slate-500 hover:bg-purple-50 hover:text-purple-700"
                                        title="Create edited version (vN+1)"
                                        aria-label="New Version"
                                      >
                                        <span className="uiverse-pill-icon"><GitBranch className="h-3.5 w-3.5" /></span>
                                        <span className="uiverse-pill-label">Edit Ver</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void handleAddQuestionFromBank(
                                            eq.question,
                                            eq.sectionId
                                          )
                                        }
                                        className="uiverse-pill-btn uiverse-pill-sm text-slate-500 hover:bg-blue-50 hover:text-blue-700"
                                        title="Duplicate question"
                                        aria-label="Duplicate question"
                                      >
                                        <span className="uiverse-pill-icon"><Copy className="h-3.5 w-3.5" /></span>
                                        <span className="uiverse-pill-label">Duplicate</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => void handleRemoveExamQuestion(eq.id)}
                                        className="uiverse-pill-btn uiverse-pill-sm text-rose-500 hover:bg-rose-50 hover:text-rose-600"
                                        title="Remove from paper"
                                        aria-label="Remove from paper"
                                      >
                                        <span className="uiverse-pill-icon"><Trash2 className="h-3.5 w-3.5" /></span>
                                        <span className="uiverse-pill-label">Remove</span>
                                      </button>
                                    </div>
                                  ) : null}
                                </div>

                                <p className="text-xs font-medium leading-relaxed text-slate-900">
                                  {eq.snapshotPrompt || eq.question.prompt}
                                </p>

                                {eq.question.latexSource ? (
                                  <div className="rounded bg-slate-100 px-2 py-1 font-mono text-[11px] text-slate-700">
                                    {eq.question.latexSource}
                                  </div>
                                ) : null}

                                {eq.question.options && eq.question.options.length > 0 ? (
                                  <div className="grid grid-cols-2 gap-1 pt-0.5">
                                    {eq.question.options.map((opt) => (
                                      <div
                                        key={opt.id || opt.label}
                                        className={`truncate rounded border px-2 py-1 text-[11px] ${
                                          opt.isCorrect
                                            ? "border-emerald-200 dark:border-emerald-500/40 bg-emerald-50/70 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-300"
                                            : "border-slate-200 dark:border-[#253456] bg-white dark:bg-[#111B30] text-slate-600 dark:text-slate-300"
                                        }`}
                                      >
                                        <strong>({opt.label})</strong> {opt.optionText}
                                      </div>
                                    ))}
                                  </div>
                                ) : null}

                                {/* Inline marks / neg / optional */}
                                <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-slate-600">
                                  <label className="flex items-center gap-1">
                                    <span>Marks:</span>
                                    <input
                                      type="number"
                                      min="0.5"
                                      step="0.5"
                                      disabled={isLocked}
                                      defaultValue={Number(eq.marks)}
                                      key={`m-${eq.id}-${eq.marks}`}
                                      onBlur={(e) => {
                                        const val = Number(e.target.value);
                                        if (
                                          Number.isFinite(val) &&
                                          val > 0 &&
                                          val !== Number(eq.marks)
                                        ) {
                                          void handleUpdateExamQuestion(eq.id, { marks: val });
                                        }
                                      }}
                                      className="w-14 rounded border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-1.5 py-0.5 text-xs text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-[#182542] dark:disabled:text-slate-300"
                                    />
                                  </label>

                                  <label className="flex items-center gap-1">
                                    <span>Neg:</span>
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.25"
                                      disabled={isLocked}
                                      defaultValue={Number(eq.negativeMarks)}
                                      key={`n-${eq.id}-${eq.negativeMarks}`}
                                      onBlur={(e) => {
                                        const val = Number(e.target.value);
                                        if (
                                          Number.isFinite(val) &&
                                          val >= 0 &&
                                          val !== Number(eq.negativeMarks)
                                        ) {
                                          void handleUpdateExamQuestion(eq.id, {
                                            negativeMarks: val,
                                          });
                                        }
                                      }}
                                      className="w-14 rounded border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-1.5 py-0.5 text-xs text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-[#182542] dark:disabled:text-slate-300"
                                    />
                                  </label>

                                  <label className="inline-flex cursor-pointer items-center gap-1">
                                    <input
                                      type="checkbox"
                                      disabled={isLocked}
                                      checked={eq.isOptional}
                                      onChange={(e) =>
                                        void handleUpdateExamQuestion(eq.id, {
                                          isOptional: e.target.checked,
                                        })
                                      }
                                      className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                                    />
                                    <span>Optional</span>
                                  </label>

                                  {exam.sections.length > 1 && !isLocked ? (
                                    <select
                                      value={eq.sectionId}
                                      onChange={(e) =>
                                        void handleUpdateExamQuestion(eq.id, {
                                          sectionId: e.target.value,
                                        })
                                      }
                                      className="rounded border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-1.5 py-0.5 text-[11px] text-slate-800 dark:text-slate-100"
                                      aria-label={`Section for question ${idx + 1}`}
                                    >
                                      {exam.sections.map((s) => (
                                        <option key={s.id} value={s.id}>
                                          Move to Sec {s.code}
                                        </option>
                                      ))}
                                    </select>
                                  ) : null}
                                </div>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>

          {/* RIGHT PANEL: Exact A4 Live Preview */}
          <div className="lg:col-span-4">
            <A4PaperPreviewPane
              exam={exam}
              school={context.school}
              paperSet={activePaperSet}
              answerKey={activeMasterKey}
              showConfidentialAnswerKey={showKeySheetPreview}
              onToggleAnswerKeySheet={() => setShowKeySheetPreview((v) => !v)}
            />
          </div>
        </div>
      )}

      {/* Create Examination Modal */}
      <ExamCreateModal
        isOpen={showCreateExamModal}
        onClose={() => setShowCreateExamModal(false)}
        context={context}
        onContextRefresh={loadBaseData}
        onCreated={(created) => {
          void loadBaseData();
          router.push(`/examination/paper-designer?examId=${encodeURIComponent(created.id)}`);
        }}
      />

      {/* Question Authoring / Versioning Modal */}
      <QuestionFormModal
        isOpen={showQuestionModal}
        onClose={() => {
          setShowQuestionModal(false);
          setVersionSourceEq(null);
        }}
        context={context}
        defaultSubjectId={exam?.subjectId}
        defaultClassId={exam?.classId}
        baseQuestion={versionSourceEq?.question || null}
        onSaved={async (savedQuestion, isNewVersion) => {
          await loadBankQuestions();
          if (!exam || isLocked) return;

          if (isNewVersion && versionSourceEq) {
            await apiRemoveExamQuestion(exam.id, versionSourceEq.id);
            await apiAddQuestionToExam(exam.id, {
              sectionId: versionSourceEq.sectionId,
              questionId: savedQuestion.id,
              marks: Number(savedQuestion.marks || versionSourceEq.marks || 1),
              negativeMarks: Number(savedQuestion.negativeMarks || 0),
              isOptional: versionSourceEq.isOptional,
            });
            await loadExamDetail(exam.id);
          } else if (autoAttachSectionId) {
            await handleAddQuestionFromBank(savedQuestion, autoAttachSectionId);
          }
        }}
      />

      {/* Exam Details Modal */}
      <Modal
        isOpen={showExamSettingsModal}
        onClose={() => setShowExamSettingsModal(false)}
        title="Examination Paper Settings"
        description="Update paper title, timing, marks policy, and general instructions."
        size="lg"
      >
        <form onSubmit={handleSaveExamSettings} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Examination Name *
              </label>
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                disabled={isLocked}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Paper Code
              </label>
              <input
                type="text"
                value={draftPaperCode}
                onChange={(e) => setDraftPaperCode(e.target.value)}
                disabled={isLocked}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Exam Date
              </label>
              <input
                type="date"
                value={draftExamDate}
                onChange={(e) => setDraftExamDate(e.target.value)}
                disabled={isLocked}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Duration (Mins)
              </label>
              <input
                type="number"
                min="10"
                value={draftDuration}
                onChange={(e) => setDraftDuration(e.target.value)}
                disabled={isLocked}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Max Marks
              </label>
              <input
                type="number"
                min="1"
                value={draftMaxMarks}
                onChange={(e) => setDraftMaxMarks(e.target.value)}
                disabled={isLocked}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Passing Marks
              </label>
              <input
                type="number"
                min="0"
                value={draftPassingMarks}
                onChange={(e) => setDraftPassingMarks(e.target.value)}
                disabled={isLocked}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={draftNegEnabled}
                onChange={(e) => setDraftNegEnabled(e.target.checked)}
                disabled={isLocked}
                className="h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              Enable Default Negative Marking
            </label>
            {draftNegEnabled ? (
              <input
                type="number"
                min="0"
                step="0.25"
                value={draftDefaultNeg}
                onChange={(e) => setDraftDefaultNeg(e.target.value)}
                disabled={isLocked}
                placeholder="0.25"
                className="w-24 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs"
              />
            ) : null}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              General Instructions (Shown on A4 Paper Header)
            </label>
            <textarea
              value={draftInstructions}
              onChange={(e) => setDraftInstructions(e.target.value)}
              rows={4}
              disabled={isLocked}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowExamSettingsModal(false)}
            >
              Close
            </Button>
            {!isLocked ? (
              <Button
                type="submit"
                className="bg-blue-600 text-white hover:bg-blue-700"
              >
                Save Changes
              </Button>
            ) : null}
          </div>
        </form>
      </Modal>

      {/* Generate Paper Sets Modal */}
      <Modal
        isOpen={showPaperSetsModal}
        onClose={() => setShowPaperSetsModal(false)}
        title="Generate Anti-Cheating Paper Sets (A / B / C / D)"
        description="Creates deterministic set mappings so Paper Sets can be previewed, exported, and evaluated cleanly."
        size="md"
      >
        <form onSubmit={handleGenerateSets} className="space-y-4">
          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-700">
              Select Set Codes
            </label>
            <div className="flex flex-wrap gap-2">
              {["A", "B", "C", "D"].map((code) => {
                const selected = setCodesSelected.includes(code);
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() =>
                      setSetCodesSelected((prev) =>
                        selected ? prev.filter((c) => c !== code) : [...prev, code]
                      )
                    }
                    className={`rounded-lg border px-4 py-2 text-xs font-bold transition-colors ${
                      selected
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    Set {code}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
            <label className="flex items-center gap-2 font-medium text-slate-800">
              <input
                type="checkbox"
                checked={shuffleQuestions}
                onChange={(e) => setShuffleQuestions(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              Shuffle question sequence per set (keeps Set A canonical)
            </label>
            <label className="flex items-center gap-2 font-medium text-slate-800">
              <input
                type="checkbox"
                checked={shuffleOptions}
                onChange={(e) => setShuffleOptions(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              Shuffle MCQ option labels per set & remap answer key
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowPaperSetsModal(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={generatingSets}
              className="bg-blue-600 text-white hover:bg-blue-700"
            >
              {generatingSets ? "Generating..." : "Generate Paper Sets"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Answer Key Manager Modal */}
      <Modal
        isOpen={showAnswerKeyModal}
        onClose={() => setShowAnswerKeyModal(false)}
        title={`Teacher Answer Key Manager ${
          activeMasterKey ? `(v${activeMasterKey.version})` : ""
        }`}
        description="Restricted to authorized teachers/principals. Never exposed via student APIs or student PDFs."
        size="xl"
      >
        <form onSubmit={handleSaveAnswerKey} className="space-y-4">
          {activeMasterKey?.isFrozen ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
              <div className="flex items-center gap-1.5 font-bold">
                <Lock className="h-3.5 w-3.5" /> Answer Key v{activeMasterKey.version} is FROZEN
              </div>
              <p className="mt-1 text-[11px]">
                To publish a correction, enter an audit revision reason below; a new active Answer Key version will be created.
              </p>
              <input
                type="text"
                value={keyRevisionReason}
                onChange={(e) => setKeyRevisionReason(e.target.value)}
                placeholder="Revision reason (e.g., Q4 granted bonus marks due to typo)..."
                className="mt-2 w-full rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:outline-none"
              />
            </div>
          ) : null}

          <div className="max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
            {(exam?.examQuestions || []).map((eq) => {
              const draft = keyDraftEntries[eq.id];
              const isObjective =
                eq.question.questionType === "MCQ" ||
                eq.question.questionType === "MULTI_SELECT" ||
                eq.question.questionType === "TRUE_FALSE";

              return (
                <div
                  key={eq.id}
                  className="rounded-xl border border-slate-200 bg-white p-3 text-xs"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">
                      Q{eq.questionNumber}.{" "}
                      <span className="font-normal text-slate-700">
                        {(eq.snapshotPrompt || eq.question.prompt).slice(0, 110)}
                      </span>
                    </span>
                    <label className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                      <input
                        type="checkbox"
                        checked={Boolean(draft?.isBonus)}
                        onChange={(e) =>
                          setKeyDraftEntries((prev) => ({
                            ...prev,
                            [eq.id]: { ...prev[eq.id], isBonus: e.target.checked },
                          }))
                        }
                      />
                      Bonus Question
                    </label>
                  </div>

                  {isObjective ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(eq.question.options || []).map((opt) => {
                        const checked = (draft?.correctOptionLabels || []).includes(
                          opt.label
                        );
                        return (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() =>
                              setKeyDraftEntries((prev) => {
                                const current = prev[eq.id]?.correctOptionLabels || [];
                                const nextLabels =
                                  eq.question.questionType === "MULTI_SELECT"
                                    ? checked
                                      ? current.filter((l) => l !== opt.label)
                                      : [...current, opt.label]
                                    : [opt.label];
                                return {
                                  ...prev,
                                  [eq.id]: {
                                    ...prev[eq.id],
                                    correctOptionLabels: nextLabels,
                                  },
                                };
                              })
                            }
                            className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors ${
                              checked
                                ? "border-emerald-600 bg-emerald-600 text-white"
                                : "border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300"
                            }`}
                          >
                            {opt.label}: {opt.optionText.slice(0, 28)}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={draft?.correctTextAnswer || ""}
                      onChange={(e) =>
                        setKeyDraftEntries((prev) => ({
                          ...prev,
                          [eq.id]: {
                            ...prev[eq.id],
                            correctTextAnswer: e.target.value,
                          },
                        }))
                      }
                      placeholder="Expected model / numerical answer..."
                      className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                    />
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <div className="flex items-center gap-2">
              {activeMasterKey && !activeMasterKey.isFrozen ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleFreezeKey}
                  disabled={savingKey}
                  className="border-emerald-300 text-xs text-emerald-700 hover:bg-emerald-50"
                >
                  <Lock className="mr-1.5 h-3.5 w-3.5" /> Freeze Answer Key
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const win = window.open("", "_blank", "width=850,height=900");
                  if (!win) return;
                  const qs = Object.entries(keyDraftEntries);
                  const rows = qs
                    .map(([, item], idx) => `
                        <tr>
                          <td>Q${idx + 1}</td>
                          <td><strong>${(item?.correctOptionLabels || []).join(", ") || item?.correctTextAnswer || "—"}</strong></td>
                          <td>${item?.correctMarks || 1}</td>
                          <td>${item?.negativeMarks || 0}</td>
                        </tr>`)
                    .join("");
                  win.document.write(`
                    <html>
                      <head>
                        <title>Answer Key - ${exam?.title || "Exam"}</title>
                        <style>
                          body { font-family: Arial, sans-serif; padding: 24px; color: #0f172a; }
                          h1 { font-size: 18px; margin: 0 0 4px; color: #12345A; }
                          p { font-size: 12px; color: #475569; margin: 0 0 16px; }
                          table { width: 100%; border-collapse: collapse; font-size: 12px; }
                          th, td { border: 1px solid #cbd5e1; padding: 6px 10px; text-align: center; }
                          th { background: #12345A; color: #ffffff; }
                          tr:nth-child(even) { background: #f8fafc; }
                        </style>
                      </head>
                      <body>
                        <h1>${exam?.title || "Examination"} — Official Answer Key</h1>
                        <p>Total Questions: ${qs.length} | Generated for Teacher Verification</p>
                        <table>
                          <thead>
                            <tr><th>Q.No</th><th>Correct Answer</th><th>Marks</th><th>Negative</th></tr>
                          </thead>
                          <tbody>${rows}</tbody>
                        </table>
                      </body>
                    </html>
                  `);
                  win.document.close();
                  win.focus();
                  win.print();
                }}
                className="text-xs"
              >
                Print / Download Answer Key
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowAnswerKeyModal(false)}
              >
                Close
              </Button>
              <Button
                type="submit"
                disabled={savingKey}
                className="bg-blue-600 text-white hover:bg-blue-700"
              >
                {savingKey
                  ? "Saving..."
                  : activeMasterKey?.isFrozen
                  ? "Publish Revision"
                  : "Save Answer Key"}
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* AI Question Generator Modal */}
      <Modal
        isOpen={showAiModal}
        onClose={() => setShowAiModal(false)}
        title="AI Question Generator (Gemini)"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Enter a prompt and Gemini will generate MCQs with A/B/C/D options and correct answers directly into your Question Bank.
          </p>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Prompt</label>
            <textarea
              rows={3}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="e.g. Class 8 Science Olympiad MCQs on Force, Pressure and Friction"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-violet-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Target Section</label>
              <select
                value={aiTargetSectionId}
                onChange={(e) => setAiTargetSectionId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium"
              >
                <option value="">Question Bank Only</option>
                {(exam?.sections || []).map((s) => (
                  <option key={s.id} value={s.id}>
                    Sec {s.code}: {s.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">No. of Questions</label>
              <input
                type="number"
                min={1}
                max={90}
                value={aiCount}
                onChange={(e) => setAiCount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Marks / Question</label>
              <input
                type="number"
                min={1}
                value={aiMarks}
                onChange={(e) => setAiMarks(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <Button type="button" variant="outline" onClick={() => setShowAiModal(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={aiGenerating || !aiPrompt.trim() || !exam}
              onClick={async () => {
                if (!exam) return;
                setAiGenerating(true);
                try {
                  const resp = await fetch("/api/examinations/questions/ai-generate", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      prompt: aiPrompt,
                      count: Number(aiCount) || 10,
                      marksPerQuestion: Number(aiMarks) || 1,
                    }),
                  });
                  const json = await resp.json();
                  if (!resp.ok || !json?.success || !Array.isArray(json.questions)) {
                    throw new Error(json?.message || json?.error || "AI generation failed");
                  }
                  let created = 0;
                  for (const q of json.questions) {
                    const r = await fetch("/api/examinations/questions", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        subjectId: exam.subjectId || context?.subjects?.[0]?.id,
                        questionType: "MCQ",
                        prompt: q.questionText,
                        marks: Number(q.marks) || Number(aiMarks) || 1,
                        difficulty: "MEDIUM",
                        options: (q.options || []).map((o: any, idx: number) => ({
                          label: o.label || ["A", "B", "C", "D"][idx],
                          optionText: o.optionText,
                          isCorrect: Boolean(o.isCorrect),
                        })),
                      }),
                    });
                    if (r.ok) {
                      created += 1;
                      const createdJson = await r.json().catch(() => null);
                      const qId = createdJson?.question?.id;
                      if (qId && aiTargetSectionId) {
                        await fetch(`/api/examinations/exams/${exam.id}/questions`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            sectionId: aiTargetSectionId,
                            questionId: qId,
                            marks: Number(q.marks) || Number(aiMarks) || 1,
                          }),
                        });
                      }
                    }
                  }
                  toast.success(
                    aiTargetSectionId
                      ? `Generated & added ${created} MCQ(s) directly to section!`
                      : `Generated & saved ${created} MCQ(s) to Question Bank!`
                  );
                  setShowAiModal(false);
                  setAiPrompt("");
                  await loadBankQuestions();
                  if (aiTargetSectionId) await loadExamDetail(exam.id);
                } catch (err: unknown) {
                  toast.error(err instanceof Error ? err.message : "AI generation failed");
                } finally {
                  setAiGenerating(false);
                }
              }}
              className="bg-violet-600 text-white hover:bg-violet-700"
            >
              {aiGenerating ? "Generating..." : "Generate Questions"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Bulk Paste Questions Modal */}
      <Modal
        isOpen={showBulkModal}
        onClose={() => setShowBulkModal(false)}
        title="Bulk Paste Questions (Section-wise)"
      >
        {(() => {
          const parseBulkQuestions = (raw: string) => {
            const blocks = raw
              .split(/(?=^(?:Q\.?\s*\d+|\d+)[\.\)]\s)/im)
              .map((b) => b.trim())
              .filter((b) => /^(?:Q\.?\s*\d+|\d+)[\.\)]\s/i.test(b));

            return blocks.map((block) => {
              const ansMatch = block.match(/(?:Answer|Ans)\s*:\s*\(?([A-D])\)?/i);
              const correctLabel = ansMatch ? ansMatch[1].toUpperCase() : "A";
              const withoutAns = block.replace(/(?:Answer|Ans)\s*:.*$/im, "").trim();

              const firstOptIdx = withoutAns.search(/\(A\)|^A[\.\)]/im);
              const qTextRaw =
                firstOptIdx > -1 ? withoutAns.slice(0, firstOptIdx) : withoutAns;
              const questionText = qTextRaw
                .replace(/^(?:Q\.?\s*\d+|\d+)[\.\)]\s*/i, "")
                .trim();

              const optPart = firstOptIdx > -1 ? withoutAns.slice(firstOptIdx) : "";
              const optRegex = /\(([A-D])\)\s*([\s\S]*?)(?=\([A-D]\)|$)/gi;
              const options: Array<{ label: string; optionText: string; isCorrect: boolean }> = [];
              const seenLabels = new Set<string>();
              let m: RegExpExecArray | null;
              while ((m = optRegex.exec(optPart)) !== null) {
                const lbl = m[1].toUpperCase();
                if (seenLabels.has(lbl)) continue;
                seenLabels.add(lbl);
                options.push({
                  label: lbl,
                  optionText: m[2].trim(),
                  isCorrect: lbl === correctLabel,
                });
              }

              return { questionText, options, correctLabel };
            }).filter((q) => q.questionText && q.options.length >= 2);
          };

          const parsed = parseBulkQuestions(bulkText);

          return (
            <div className="space-y-4">
              <p className="text-xs text-slate-600">
                Paste questions directly (supports inline or multi-line <code>(A) (B) (C) (D)</code>, <code>\(LaTeX\)</code>, and <code>Answer: (A)</code>).
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Target Section</label>
                  <select
                    value={bulkTargetSectionId}
                    onChange={(e) => setBulkTargetSectionId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium"
                  >
                    <option value="">Question Bank Only</option>
                    {(exam?.sections || []).map((s) => (
                      <option key={s.id} value={s.id}>
                        Sec {s.code}: {s.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Marks / Question</label>
                  <input
                    type="number"
                    min={1}
                    value={bulkMarks}
                    onChange={(e) => setBulkMarks(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <textarea
                rows={10}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder="Paste Q21..Q40 here..."
                className="w-full rounded-lg border border-slate-300 p-3 font-mono text-xs focus:border-emerald-500 focus:outline-none"
              />
              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-xs font-bold text-emerald-700">
                  {parsed.length} Question(s) Detected
                </span>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setShowBulkModal(false)}>
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    disabled={bulkImporting || parsed.length === 0 || !exam}
                    onClick={async () => {
                      if (!exam) return;
                      setBulkImporting(true);
                      try {
                        let added = 0;
                        for (const q of parsed) {
                          const r = await fetch("/api/examinations/questions", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              subjectId: exam.subjectId || context?.subjects?.[0]?.id,
                              questionType: "MCQ",
                              prompt: q.questionText,
                              marks: Number(bulkMarks) || 1,
                              difficulty: "MEDIUM",
                              options: q.options,
                            }),
                          });
                          if (!r.ok) {
                            const ej = await r.json().catch(() => null);
                            toast.error(ej?.message || ej?.error || `HTTP ${r.status}`);
                            return;
                          }
                          if (r.ok) {
                            added += 1;
                            const cj = await r.json().catch(() => null);
                            const qId = cj?.question?.id;
                            if (qId && bulkTargetSectionId) {
                              await fetch(`/api/examinations/exams/${exam.id}/questions`, {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  sectionId: bulkTargetSectionId,
                                  questionId: qId,
                                  marks: Number(bulkMarks) || 1,
                                }),
                              });
                            }
                          }
                        }
                        toast.success(`Imported ${added} question(s) successfully!`);
                        setShowBulkModal(false);
                        setBulkText("");
                        await loadBankQuestions();
                        if (bulkTargetSectionId) await loadExamDetail(exam.id);
                      } finally {
                        setBulkImporting(false);
                      }
                    }}
                    className="bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    {bulkImporting ? "Importing..." : `Add ${parsed.length} Questions`}
                  </Button>
                </div>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
};

