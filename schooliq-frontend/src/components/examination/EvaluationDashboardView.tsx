"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Award,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Eye,
  FileSpreadsheet,
  GitBranch,
  Lock,
  Play,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import { ExaminationNav } from "./ExaminationNav";
import { AnimatedDownloadButton } from "@/components/ui/AnimatedDownloadButton";
import {
  apiApproveEvaluation,
  apiCreateResultRevision,
  apiFetchExams,
  apiGetEvaluationOverview,
  apiGetExamAnalytics,
  apiGetStaffResultBreakdown,
  apiGradeSubjectiveResponses,
  apiPublishEvaluation,
  apiRunExamEvaluation,
  getCohortReportPdfDownloadUrl,
  getMarksheetPdfDownloadUrl,
} from "@/services/examinationsApiService";
import type {
  ExamAnalyticsDto,
  ExamDetailDto,
  ExamEvaluationOverviewDto,
  StudentExamResultDto,
} from "@/types/examinations";

const LIFECYCLE_BADGE: Record<string, string> = {
  SCAN_COMPLETED: "bg-slate-100 text-slate-700 border-slate-200",
  NEEDS_REVIEW: "bg-amber-50 text-amber-800 border-amber-200",
  READY_FOR_EVALUATION: "bg-sky-50 text-sky-800 border-sky-200",
  EVALUATION_PROCESSING: "bg-blue-50 text-blue-700 border-blue-200",
  EVALUATED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  RESULT_REVIEW: "bg-orange-50 text-orange-800 border-orange-200",
  APPROVED: "bg-indigo-50 text-indigo-800 border-indigo-200",
  PUBLISHED: "bg-green-100 text-green-900 border-green-300",
  FAILED: "bg-rose-50 text-rose-800 border-rose-200",
};

interface StaffResultBreakdownDto {
  id: string;
  paperSetCode?: string | null;
  obtainedMarks: number;
  maxMarks: number;
  student?: {
    firstName: string;
    lastName: string;
  };
  questionEvaluations?: Array<{
    id: string;
    printedQuestionNumber: number;
    baseQuestionNumber: number;
    questionType: string;
    studentResponseRaw?: string | null;
    outcome: string;
    marksAwarded: number;
    maxMarks: number;
  }>;
}

export const EvaluationDashboardView: React.FC = () => {
  const searchParams = useSearchParams();
  const initialExamId = searchParams?.get("examId") || "";

  const [exams, setExams] = useState<ExamDetailDto[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string>(initialExamId);
  const [overview, setOverview] = useState<ExamEvaluationOverviewDto | null>(null);
  const [analytics, setAnalytics] = useState<ExamAnalyticsDto | null>(null);
  const [activeTab, setActiveTab] = useState<"results" | "grading" | "analytics" | "publications">(
    "results"
  );
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Subjective grading local edits: { [questionEvaluationId]: { marksAwarded, feedback } }
  const [gradeInputs, setGradeInputs] = useState<
    Record<string, { marksAwarded: string; feedback: string }>
  >({});

  // Breakdown modal state
  const [breakdownResult, setBreakdownResult] = useState<StaffResultBreakdownDto | null>(null);

  // Post-publish Revision modal
  const [revisionOpen, setRevisionOpen] = useState(false);
  const [revisionReason, setRevisionReason] = useState("");

  const loadOverviewAndAnalytics = useCallback(async (examId: string) => {
    if (!examId) return;
    setLoading(true);
    setErrorMsg(null);
    const [ovRes, anRes] = await Promise.all([
      apiGetEvaluationOverview(examId),
      apiGetExamAnalytics(examId),
    ]);

    if (ovRes.success && ovRes.data) {
      setOverview(ovRes.data);
      const nextInputs: Record<string, { marksAwarded: string; feedback: string }> = {};
      for (const item of ovRes.data.pendingSubjectiveItems || []) {
        nextInputs[item.id] = {
          marksAwarded: String(item.marksAwarded ?? 0),
          feedback: item.feedback || "",
        };
      }
      setGradeInputs(nextInputs);
    } else {
      setOverview(null);
      setErrorMsg(ovRes.error || "Failed to load evaluation overview.");
    }

    if (anRes.success && anRes.data) {
      setAnalytics(anRes.data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      const res = await apiFetchExams({ page: 1, limit: 50 });
      if (!active) return;
      if (res.success && res.data) {
        const list = res.data.exams || [];
        setExams(list);
        if (!initialExamId && list.length > 0) {
          setSelectedExamId((prev) => prev || list[0].id);
        }
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [initialExamId]);

  useEffect(() => {
    if (!selectedExamId) return;
    let active = true;
    const timer = setTimeout(() => {
      if (active) {
        void loadOverviewAndAnalytics(selectedExamId);
      }
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [selectedExamId, loadOverviewAndAnalytics]);

  const handleRunEvaluation = async (reEvaluate = false) => {
    if (!selectedExamId) return;
    setBusyAction("evaluate");
    setErrorMsg(null);
    setSuccessMsg(null);
    const res = await apiRunExamEvaluation(selectedExamId, { reEvaluate });
    if (res.success && res.data) {
      setSuccessMsg(
        `Evaluation v${res.data.evaluation.version} completed for ${res.data.evaluation.evaluatedCount} student(s).`
      );
      await loadOverviewAndAnalytics(selectedExamId);
    } else {
      setErrorMsg(res.error || "Evaluation run failed.");
    }
    setBusyAction(null);
  };

  const handleSaveSubjectiveGrades = async () => {
    const evalId = overview?.latestEvaluation?.id;
    if (!evalId || !overview) return;
    const grades = (overview.pendingSubjectiveItems || []).map((item) => {
      const edit = gradeInputs[item.id] || { marksAwarded: "0", feedback: "" };
      return {
        questionEvaluationId: item.id,
        marksAwarded: Number(edit.marksAwarded || 0),
        feedback: edit.feedback,
      };
    });

    if (grades.length === 0) return;

    setBusyAction("grade");
    setErrorMsg(null);
    setSuccessMsg(null);
    const res = await apiGradeSubjectiveResponses(evalId, grades);
    if (res.success) {
      setSuccessMsg("Subjective grades saved and student totals recalculated.");
      await loadOverviewAndAnalytics(selectedExamId);
    } else {
      setErrorMsg(res.error || "Failed to save subjective grades.");
    }
    setBusyAction(null);
  };

  const handleApprove = async () => {
    const evalId = overview?.latestEvaluation?.id;
    if (!evalId) return;
    setBusyAction("approve");
    setErrorMsg(null);
    setSuccessMsg(null);
    const res = await apiApproveEvaluation(evalId);
    if (res.success) {
      setSuccessMsg(`Evaluation v${res.data?.version} approved for publication.`);
      await loadOverviewAndAnalytics(selectedExamId);
    } else {
      setErrorMsg(res.error || "Approval failed.");
    }
    setBusyAction(null);
  };

  const handlePublish = async () => {
    const evalId = overview?.latestEvaluation?.id;
    if (!evalId) return;
    setBusyAction("publish");
    setErrorMsg(null);
    setSuccessMsg(null);
    const res = await apiPublishEvaluation(evalId);
    if (res.success) {
      setSuccessMsg(`Results v${res.data?.version} published to students & parents.`);
      await loadOverviewAndAnalytics(selectedExamId);
    } else {
      setErrorMsg(res.error || "Publication failed.");
    }
    setBusyAction(null);
  };

  const handleCreateRevision = async () => {
    if (!selectedExamId || !revisionReason.trim()) return;
    setBusyAction("revision");
    setErrorMsg(null);
    setSuccessMsg(null);
    const res = await apiCreateResultRevision(selectedExamId, revisionReason.trim());
    if (res.success) {
      setRevisionOpen(false);
      setRevisionReason("");
      setSuccessMsg(
        `Revision v${res.data?.version} created without overwriting prior published records.`
      );
      await loadOverviewAndAnalytics(selectedExamId);
    } else {
      setErrorMsg(res.error || "Failed to initiate result revision.");
    }
    setBusyAction(null);
  };

  const handleOpenBreakdown = async (resultRow: StudentExamResultDto) => {
    const res = await apiGetStaffResultBreakdown(resultRow.id);
    if (res.success && res.data) {
      setBreakdownResult(res.data as StaffResultBreakdownDto);
    } else {
      setErrorMsg(res.error || "Unable to fetch question breakdown.");
    }
  };

  const latestEval = overview?.latestEvaluation || null;
  const resultsList = latestEval?.studentResults || [];
  const pendingSubjCount = overview?.pendingSubjectiveItems?.length ?? 0;

  return (
    <div className="min-h-screen bg-slate-50/70 p-5 md:p-7">
      <div className="mx-auto max-w-7xl space-y-5">
        <ExaminationNav />

        {/* Top Header */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#111B30] p-4 shadow-xs md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-blue-600 dark:text-sky-400" />
            <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Exam Evaluation
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:border-blue-500 focus:outline-hidden"
            >
              <option value="">Select Examination...</option>
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title} ({ex.subject?.name || "Subject"} · {ex.class?.name || "Class"})
                </option>
              ))}
            </select>

            <button
              type="button"
              title="Refresh Evaluation"
              aria-label="Refresh Evaluation"
              onClick={() => selectedExamId && loadOverviewAndAnalytics(selectedExamId)}
              disabled={loading || !selectedExamId}
              className="uiverse-pill-btn uiverse-pill-sm border border-slate-300 dark:border-[#253456] bg-white dark:bg-[#0B1222] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#182542]"
            >
              <span className="uiverse-pill-icon">
                <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              </span>
              <span className="uiverse-pill-label">Refresh</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
            <button onClick={() => setErrorMsg(null)} className="text-rose-500 hover:text-rose-700">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {successMsg && (
          <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
            <button onClick={() => setSuccessMsg(null)} className="text-emerald-600">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {overview && (
          <>
            {/* Status & Readiness KPIs */}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
              <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                <div className="text-[11px] font-medium text-slate-500">Assigned Students</div>
                <div className="mt-1 text-xl font-bold text-slate-900">
                  {overview.readinessSummary.totalAssigned}
                </div>
              </div>
              <div className="rounded-xl border border-sky-200 bg-sky-50/40 p-3.5">
                <div className="text-[11px] font-medium text-sky-700">Ready to Evaluate</div>
                <div className="mt-1 text-xl font-bold text-sky-900">
                  {overview.readinessSummary.readyCount}
                </div>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-3.5">
                <div className="text-[11px] font-medium text-amber-700">Pending OMR Review</div>
                <div className="mt-1 text-xl font-bold text-amber-900">
                  {overview.readinessSummary.needsReviewCount}
                </div>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5">
                <div className="text-[11px] font-medium text-emerald-700">Evaluated</div>
                <div className="mt-1 text-xl font-bold text-emerald-900">
                  {latestEval?.evaluatedCount ?? 0}
                </div>
              </div>
              <div className="rounded-xl border border-orange-200 bg-orange-50/40 p-3.5">
                <div className="text-[11px] font-medium text-orange-700">Subjective Queue</div>
                <div className="mt-1 text-xl font-bold text-orange-900">{pendingSubjCount}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                <div className="text-[11px] font-medium text-slate-500">Frozen Answer Key</div>
                <div className="mt-1 flex items-center gap-1.5 text-sm font-bold text-slate-900">
                  {overview.frozenAnswerKeySummary ? (
                    <>
                      <Lock className="h-3.5 w-3.5 text-emerald-600" />
                      <span>v{overview.frozenAnswerKeySummary.version}</span>
                    </>
                  ) : (
                    <span className="text-rose-600">Not Frozen</span>
                  )}
                </div>
              </div>
            </div>

            {/* Action & Lifecycle Workflow Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-xs font-semibold text-slate-600">Lifecycle Status:</span>
                <span
                  className={`rounded-full border px-3 py-1 text-xs font-bold ${
                    LIFECYCLE_BADGE[latestEval?.status || "SCAN_COMPLETED"]
                  }`}
                >
                  {latestEval
                    ? `${latestEval.status} (v${latestEval.version})`
                    : "SCAN_COMPLETED / AWAITING RUN"}
                </span>
                {overview.exam.negativeMarkingEnabled && (
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                    Negative Marking Enabled (-{overview.exam.defaultNegativeMarks})
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(!latestEval || latestEval.status !== "PUBLISHED") && (
                  <button
                    type="button"
                    title={latestEval ? "Re-run Evaluation" : "Evaluate Ready Students"}
                    aria-label={latestEval ? "Re-run Evaluation" : "Evaluate Ready Students"}
                    disabled={busyAction !== null || !overview.frozenAnswerKeySummary}
                    onClick={() => handleRunEvaluation(Boolean(latestEval))}
                    className="uiverse-pill-btn uiverse-pill-sm bg-blue-600 text-white hover:bg-blue-700"
                  >
                    <span className="uiverse-pill-icon"><Play className="h-3.5 w-3.5" /></span>
                    <span className="uiverse-pill-label">
                      {busyAction === "evaluate"
                        ? "Evaluating..."
                        : latestEval
                        ? "Re-run Evaluation"
                        : "Evaluate Ready Students"}
                    </span>
                  </button>
                )}

                {latestEval &&
                  (latestEval.status === "EVALUATED" || latestEval.status === "RESULT_REVIEW") && (
                    <button
                      type="button"
                      title="Approve Results"
                      aria-label="Approve Results"
                      disabled={busyAction !== null || pendingSubjCount > 0}
                      onClick={handleApprove}
                      className="uiverse-pill-btn uiverse-pill-sm bg-indigo-600 text-white hover:bg-indigo-700"
                    >
                      <span className="uiverse-pill-icon"><ShieldCheck className="h-3.5 w-3.5" /></span>
                      <span className="uiverse-pill-label">
                        {busyAction === "approve" ? "Approving..." : "Approve Results"}
                      </span>
                    </button>
                  )}

                {latestEval && latestEval.status === "APPROVED" && (
                  <button
                    type="button"
                    title="Publish Results"
                    aria-label="Publish Results"
                    disabled={busyAction !== null}
                    onClick={handlePublish}
                    className="uiverse-pill-btn uiverse-pill-sm bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    <span className="uiverse-pill-icon"><Award className="h-3.5 w-3.5" /></span>
                    <span className="uiverse-pill-label">
                      {busyAction === "publish" ? "Publishing..." : "Publish Results"}
                    </span>
                  </button>
                )}

                {latestEval && latestEval.status === "PUBLISHED" && (
                  <button
                    type="button"
                    title="Initiate Revision"
                    aria-label="Initiate Revision"
                    disabled={busyAction !== null}
                    onClick={() => setRevisionOpen(true)}
                    className="uiverse-pill-btn uiverse-pill-sm border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                  >
                    <span className="uiverse-pill-icon"><GitBranch className="h-3.5 w-3.5" /></span>
                    <span className="uiverse-pill-label">Initiate Revision</span>
                  </button>
                )}

                {latestEval && (
                  <>
                    <AnimatedDownloadButton
                      label="Class PDF"
                      doneLabel="Open"
                      onClick={() =>
                        window.open(
                          getCohortReportPdfDownloadUrl(
                            overview.exam.id,
                            "class-result-sheet.pdf",
                            latestEval.id
                          ),
                          "_blank",
                          "noopener,noreferrer"
                        )
                      }
                      title="Class Sheet PDF"
                    />
                    <AnimatedDownloadButton
                      label="Subject PDF"
                      doneLabel="Open"
                      onClick={() =>
                        window.open(
                          getCohortReportPdfDownloadUrl(
                            overview.exam.id,
                            "subject-report.pdf",
                            latestEval.id
                          ),
                          "_blank",
                          "noopener,noreferrer"
                        )
                      }
                      title="Subject PDF"
                    />
                    <a
                      href={getCohortReportPdfDownloadUrl(
                        overview.exam.id,
                        "exam-summary.pdf",
                        latestEval.id
                      )}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Summary PDF
                    </a>
                  </>
                )}
              </div>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
              {[
                { id: "results", label: `Student Marks & Readiness (${resultsList.length})` },
                { id: "grading", label: `Subjective Grading Queue (${pendingSubjCount})` },
                { id: "analytics", label: "Analytics & Question Difficulty" },
                {
                  id: "publications",
                  label: `Publications (${overview.publications.length}) & Revisions (${overview.revisions.length})`,
                },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id as typeof activeTab)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-all ${
                    activeTab === t.id
                      ? "bg-slate-900 text-white"
                      : "bg-white text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* TAB 1: Student Results & Readiness */}
            {activeTab === "results" && (
              <div className="space-y-4">
                {resultsList.length > 0 && (
                  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                    <div className="border-b border-slate-200 px-4 py-3 text-xs font-bold text-slate-800">
                      Evaluated Student Results (v{latestEval?.version} · Answer Key v
                      {latestEval?.answerKeyVersion})
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                          <tr>
                            <th className="px-4 py-2.5">Student</th>
                            <th className="px-4 py-2.5">Set</th>
                            <th className="px-4 py-2.5">Obtained / Max</th>
                            <th className="px-4 py-2.5">% / Grade</th>
                            <th className="px-4 py-2.5">C / W / U</th>
                            <th className="px-4 py-2.5">Status</th>
                            <th className="px-4 py-2.5 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {resultsList.map((row) => (
                            <tr key={row.id} className="hover:bg-slate-50/70">
                              <td className="px-4 py-3 font-semibold text-slate-900">
                                {row.student?.firstName} {row.student?.lastName}
                                <div className="text-[11px] font-normal text-slate-500">
                                  Adm: {row.student?.admissionNo} · Roll: {row.student?.rollNo || "-"}
                                </div>
                              </td>
                              <td className="px-4 py-3 font-semibold text-slate-700">
                                {row.paperSetCode || "MASTER"}
                              </td>
                              <td className="px-4 py-3 font-bold text-slate-900">
                                {row.obtainedMarks} / {row.maxMarks}
                              </td>
                              <td className="px-4 py-3">
                                <span className="font-semibold">{row.percentage}%</span>{" "}
                                {row.grade && (
                                  <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold">
                                    {row.grade}
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-slate-600">
                                <span className="text-emerald-700 font-semibold">
                                  {row.correctCount}C
                                </span>{" "}
                                /{" "}
                                <span className="text-rose-700 font-semibold">
                                  {row.incorrectCount}W
                                </span>{" "}
                                / {row.unansweredCount}U
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                    LIFECYCLE_BADGE[row.status]
                                  }`}
                                >
                                  {row.pendingSubjectiveCount > 0
                                    ? `${row.pendingSubjectiveCount} Subj Pending`
                                    : row.isPassed
                                    ? "PASSED"
                                    : "FAIL"}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    title="View Breakdown"
                                    aria-label="View Breakdown"
                                    onClick={() => handleOpenBreakdown(row)}
                                    className="uiverse-pill-btn uiverse-pill-sm border border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                                  >
                                    <span className="uiverse-pill-icon"><Eye className="h-3.5 w-3.5" /></span>
                                    <span className="uiverse-pill-label">Breakdown</span>
                                  </button>
                                  <a
                                    href={getMarksheetPdfDownloadUrl(row.id)}
                                    title="Download Marksheet"
                                    aria-label="Download Marksheet"
                                    className="uiverse-pill-btn uiverse-pill-sm border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
                                  >
                                    <span className="uiverse-pill-icon"><Download className="h-3.5 w-3.5" /></span>
                                    <span className="uiverse-pill-label">Marksheet</span>
                                  </a>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Readiness overview */}
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <div className="border-b border-slate-200 px-4 py-3 text-xs font-bold text-slate-800">
                    Candidate Scan & Review Readiness
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                        <tr>
                          <th className="px-4 py-2.5">Student</th>
                          <th className="px-4 py-2.5">Paper Set</th>
                          <th className="px-4 py-2.5">Scan Pages</th>
                          <th className="px-4 py-2.5">Unreviewed Marks</th>
                          <th className="px-4 py-2.5">Readiness</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {overview.studentReadiness.map((s) => (
                          <tr key={s.studentExamId}>
                            <td className="px-4 py-2.5 font-semibold text-slate-900">
                              {s.student.firstName} {s.student.lastName} ({s.student.admissionNo})
                            </td>
                            <td className="px-4 py-2.5">{s.paperSetCode}</td>
                            <td className="px-4 py-2.5">{s.scanPageCount}</td>
                            <td className="px-4 py-2.5">{s.needsReviewResponses}</td>
                            <td className="px-4 py-2.5">
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                  s.readiness === "READY_FOR_EVALUATION"
                                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                    : s.readiness === "NEEDS_REVIEW"
                                    ? "border-amber-200 bg-amber-50 text-amber-800"
                                    : "border-slate-200 bg-slate-100 text-slate-600"
                                }`}
                              >
                                {s.readiness}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: Subjective Grading */}
            {activeTab === "grading" && (
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Teacher Subjective Grading Workbench
                    </h2>
                    <p className="text-xs text-slate-500">
                      Short & long answer items stay pending until graded within configured max marks.
                    </p>
                  </div>
                  {pendingSubjCount > 0 && (
                    <button
                      type="button"
                      title="Submit Subjective Grades"
                      aria-label="Submit Subjective Grades"
                      disabled={busyAction !== null}
                      onClick={handleSaveSubjectiveGrades}
                      className="uiverse-pill-btn uiverse-pill-sm bg-blue-600 text-white hover:bg-blue-700"
                    >
                      <span className="uiverse-pill-icon"><CheckCircle2 className="h-3.5 w-3.5" /></span>
                      <span className="uiverse-pill-label">
                        {busyAction === "grade" ? "Saving..." : "Submit Grades"}
                      </span>
                    </button>
                  )}
                </div>

                {pendingSubjCount === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                    No subjective responses awaiting grading in the latest evaluation.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {overview.pendingSubjectiveItems.map((item) => {
                      const val = gradeInputs[item.id] || { marksAwarded: "0", feedback: "" };
                      const promptText =
                        item.examQuestion?.snapshotPrompt ||
                        item.examQuestion?.question?.prompt ||
                        `Question #${item.baseQuestionNumber}`;
                      const rubric =
                        item.rubricUsed ||
                        item.examQuestion?.markingRubric ||
                        item.examQuestion?.question?.markingRubric;

                      return (
                        <div
                          key={item.id}
                          className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-xs font-bold text-slate-900">
                              Q#{item.baseQuestionNumber} ({item.questionType}) —{" "}
                              {item.studentExamResult?.student?.firstName}{" "}
                              {item.studentExamResult?.student?.lastName} (
                              {item.studentExamResult?.student?.admissionNo})
                            </div>
                            <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700">
                              Max Marks: {item.maxMarks}
                            </span>
                          </div>
                          <p className="text-xs text-slate-700">{promptText}</p>
                          <div className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-800">
                            <span className="font-semibold text-slate-500">Student Response: </span>
                            {item.studentResponseRaw || "(No written response recorded)"}
                          </div>
                          {rubric && (
                            <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-2 text-[11px] text-amber-900">
                              <span className="font-bold">Rubric: </span>
                              {rubric}
                            </div>
                          )}
                          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600">
                                Marks Awarded (0 – {item.maxMarks})
                              </label>
                              <input
                                type="number"
                                step="0.5"
                                min={0}
                                max={item.maxMarks}
                                value={val.marksAwarded}
                                onChange={(e) =>
                                  setGradeInputs((prev) => ({
                                    ...prev,
                                    [item.id]: { ...val, marksAwarded: e.target.value },
                                  }))
                                }
                                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                              />
                            </div>
                            <div className="md:col-span-2">
                              <label className="block text-[11px] font-semibold text-slate-600">
                                Teacher Feedback
                              </label>
                              <input
                                type="text"
                                placeholder="Remarks on reasoning / step marks..."
                                value={val.feedback}
                                onChange={(e) =>
                                  setGradeInputs((prev) => ({
                                    ...prev,
                                    [item.id]: { ...val, feedback: e.target.value },
                                  }))
                                }
                                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: Analytics & Question Difficulty */}
            {activeTab === "analytics" && analytics && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="text-[11px] text-slate-500">Class Average</div>
                    <div className="mt-1 text-xl font-bold text-slate-900">
                      {analytics.averageMarks}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="text-[11px] text-slate-500">Highest / Lowest</div>
                    <div className="mt-1 text-xl font-bold text-slate-900">
                      {analytics.highestMarks} / {analytics.lowestMarks}
                    </div>
                  </div>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
                    <div className="text-[11px] text-emerald-700">Pass %</div>
                    <div className="mt-1 text-xl font-bold text-emerald-900">
                      {analytics.passPercentage}%
                    </div>
                  </div>
                  <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4">
                    <div className="text-[11px] text-rose-700">Fail %</div>
                    <div className="mt-1 text-xl font-bold text-rose-900">
                      {analytics.failPercentage}%
                    </div>
                  </div>
                  <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4">
                    <div className="text-[11px] text-amber-700">Frequently Incorrect Qs</div>
                    <div className="mt-1 text-xl font-bold text-amber-900">
                      {analytics.frequentlyIncorrectQuestions.length}
                    </div>
                  </div>
                </div>

                {/* Section Summary & Distribution */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <h3 className="mb-3 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <BarChart3 className="h-4 w-4 text-blue-600" />
                      Section-wise Performance Summary
                    </h3>
                    <div className="space-y-2.5">
                      {analytics.sectionSummary.map((sec) => (
                        <div key={sec.sectionId} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-semibold text-slate-700">
                              Sec {sec.code}: {sec.title}
                            </span>
                            <span className="font-bold text-slate-900">
                              {sec.averageObtained} / {sec.averageMax} ({sec.averagePercentage}%)
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-slate-100">
                            <div
                              className="h-2 rounded-full bg-blue-600"
                              style={{ width: `${Math.min(100, Math.max(0, sec.averagePercentage))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <h3 className="mb-3 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <FileSpreadsheet className="h-4 w-4 text-indigo-600" />
                      Score Distribution
                    </h3>
                    <div className="space-y-2">
                      {analytics.distribution.map((d) => (
                        <div key={d.bucket} className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-700">{d.bucket}</span>
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-bold text-slate-900">
                            {d.count} students
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Question Difficulty Table */}
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <div className="border-b border-slate-200 px-4 py-3 text-xs font-bold text-slate-800">
                    Question-wise Difficulty & Error Analysis
                  </div>
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5">Question</th>
                        <th className="px-4 py-2.5">Type</th>
                        <th className="px-4 py-2.5">Accuracy</th>
                        <th className="px-4 py-2.5">Incorrect Rate</th>
                        <th className="px-4 py-2.5">Difficulty</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {analytics.questionAnalysis.map((q) => (
                        <tr key={q.examQuestionId}>
                          <td className="px-4 py-2.5 font-bold text-slate-900">
                            Q{q.questionNumber}
                          </td>
                          <td className="px-4 py-2.5 text-slate-600">{q.questionType}</td>
                          <td className="px-4 py-2.5 font-semibold text-emerald-700">
                            {q.accuracyPercent}%
                          </td>
                          <td className="px-4 py-2.5 font-semibold text-rose-700">
                            {q.incorrectRatePercent}%
                            {q.frequentlyIncorrect && (
                              <span className="ml-1.5 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-800">
                                Frequent Error
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5">
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold">
                              {q.difficultyTag}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 4: Publications & Revisions */}
            {activeTab === "publications" && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <h3 className="mb-3 text-xs font-bold text-slate-800">
                    Immutable Result Publication Snapshots
                  </h3>
                  <div className="space-y-2.5">
                    {overview.publications.length === 0 && (
                      <p className="text-xs text-slate-500">No publications yet.</p>
                    )}
                    {overview.publications.map((pub) => (
                      <div
                        key={pub.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between font-bold text-slate-900">
                          <span>Publication v{pub.version}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] ${
                              pub.isActive
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-slate-200 text-slate-600"
                            }`}
                          >
                            {pub.isActive ? "ACTIVE" : "ARCHIVED SNAPSHOT"}
                          </span>
                        </div>
                        <div className="mt-1 text-slate-600">
                          Students: {pub.studentCount} | Passed: {pub.passedCount} | Avg:{" "}
                          {pub.averageMarks}
                        </div>
                        <div className="mt-1 flex items-center gap-1 text-[11px] text-slate-500">
                          <Clock className="h-3 w-3" />
                          {new Date(pub.publishedAt).toLocaleString()} · By{" "}
                          {pub.publishedByName || "Principal"}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <h3 className="mb-3 text-xs font-bold text-slate-800">Result Revision History</h3>
                  <div className="space-y-2.5">
                    {overview.revisions.length === 0 && (
                      <p className="text-xs text-slate-500">No post-publication revisions logged.</p>
                    )}
                    {overview.revisions.map((rev) => (
                      <div
                        key={rev.id}
                        className="rounded-xl border border-amber-200 bg-amber-50/40 p-3 text-xs"
                      >
                        <div className="font-bold text-slate-900">
                          v{rev.previousVersion} → v{rev.newVersion}
                        </div>
                        <p className="mt-1 text-slate-700">{rev.reason}</p>
                        <div className="mt-1 text-[11px] text-slate-500">
                          By {rev.requestedByName || "Admin"} ·{" "}
                          {new Date(rev.createdAt).toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Question Breakdown Modal */}
      {breakdownResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Question Breakdown — {breakdownResult.student?.firstName}{" "}
                  {breakdownResult.student?.lastName}
                </h3>
                <p className="text-xs text-slate-500">
                  Set {breakdownResult.paperSetCode || "MASTER"} · Score:{" "}
                  {breakdownResult.obtainedMarks} / {breakdownResult.maxMarks}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBreakdownResult(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Printed Q#</th>
                  <th className="px-3 py-2">Base Q#</th>
                  <th className="px-3 py-2">Type</th>
                  <th className="px-3 py-2">Student Ans</th>
                  <th className="px-3 py-2">Outcome</th>
                  <th className="px-3 py-2">Marks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(breakdownResult.questionEvaluations || []).map((qe) => (
                  <tr key={qe.id}>
                    <td className="px-3 py-2 font-bold">Q{qe.printedQuestionNumber}</td>
                    <td className="px-3 py-2 text-slate-500">Q{qe.baseQuestionNumber}</td>
                    <td className="px-3 py-2">{qe.questionType}</td>
                    <td className="px-3 py-2 font-mono">{qe.studentResponseRaw || "-"}</td>
                    <td className="px-3 py-2 font-semibold">{qe.outcome}</td>
                    <td className="px-3 py-2 font-bold">
                      {qe.marksAwarded} / {qe.maxMarks}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Result Revision Modal */}
      {revisionOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Initiate Result Revision</h3>
            <p className="text-xs text-slate-600">
              Published results are immutable. Initiating a revision creates a new version (preserving
              all previous published snapshots) and logs an audited revision record.
            </p>
            <textarea
              rows={3}
              value={revisionReason}
              onChange={(e) => setRevisionReason(e.target.value)}
              placeholder="Enter mandatory revision reason (e.g., Bonus marks granted for Q#12)..."
              className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                title="Cancel"
                aria-label="Cancel"
                onClick={() => setRevisionOpen(false)}
                className="uiverse-pill-btn uiverse-pill-sm border border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                <span className="uiverse-pill-icon"><X className="h-3.5 w-3.5" /></span>
                <span className="uiverse-pill-label">Cancel</span>
              </button>
              <button
                type="button"
                title="Create Revision"
                aria-label="Create Revision"
                disabled={!revisionReason.trim() || busyAction === "revision"}
                onClick={handleCreateRevision}
                className="uiverse-pill-btn uiverse-pill-sm bg-amber-600 text-white hover:bg-amber-700"
              >
                <span className="uiverse-pill-icon"><GitBranch className="h-3.5 w-3.5" /></span>
                <span className="uiverse-pill-label">
                  {busyAction === "revision" ? "Creating..." : "Create Revision"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
