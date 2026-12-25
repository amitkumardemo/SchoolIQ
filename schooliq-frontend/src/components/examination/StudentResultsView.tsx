"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Award, Calendar, CheckCircle2, Download, Eye, FileText, RefreshCw, X } from "lucide-react";
import { ExaminationNav } from "./ExaminationNav";
import { AnimatedDownloadButton } from "@/components/ui/AnimatedDownloadButton";
import {
  apiGetStudentPublishedResultDetail,
  apiListStudentPublishedResults,
  getMarksheetPdfDownloadUrl,
} from "@/services/examinationsApiService";
import type { StudentPublishedResultDto } from "@/types/examinations";

export const StudentResultsView: React.FC = () => {
  const [results, setResults] = useState<StudentPublishedResultDto[]>([]);
  const [selectedDetail, setSelectedDetail] = useState<StudentPublishedResultDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadResults = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const res = await apiListStudentPublishedResults();
    if (res.success && res.data) {
      setResults(res.data);
    } else {
      setErrorMsg(res.error || "Unable to fetch published examination results.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (active) {
        void loadResults();
      }
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [loadResults]);

  const handleOpenDetail = async (id: string) => {
    const res = await apiGetStudentPublishedResultDetail(id);
    if (res.success && res.data) {
      setSelectedDetail(res.data);
    } else {
      setErrorMsg(res.error || "Unable to load result breakdown.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/70 p-5 md:p-7">
      <div className="mx-auto max-w-6xl space-y-5">
        <ExaminationNav />

        <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#111B30] p-4 shadow-xs">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-blue-600 dark:text-sky-400" />
            <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">Exam Results</h1>
          </div>
          <button
            type="button"
            title="Refresh Results"
            aria-label="Refresh Results"
            onClick={loadResults}
            disabled={loading}
            className="uiverse-pill-btn uiverse-pill-sm border border-slate-300 dark:border-[#253456] bg-white dark:bg-[#0B1222] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#182542]"
          >
            <span className="uiverse-pill-icon">
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </span>
            <span className="uiverse-pill-label">Refresh</span>
          </button>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
            {errorMsg}
          </div>
        )}

        {!loading && results.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <FileText className="mx-auto h-8 w-8 text-slate-300" />
            <h2 className="mt-3 text-sm font-bold text-slate-800">No Published Results Yet</h2>
            <p className="mt-1 text-xs text-slate-500">
              Only results officially approved and published for your student profile appear here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {results.map((r) => (
              <div
                key={r.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                        {r.exam.subject.name} ({r.exam.subject.code})
                      </span>
                      <h2 className="mt-1.5 text-base font-bold text-slate-900">{r.exam.title}</h2>
                      <p className="text-xs text-slate-500">
                        {r.exam.class.name} · {r.exam.academicSession.name}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        r.isPassed
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {r.isPassed ? "PASSED" : "FAIL"}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2.5 rounded-xl bg-slate-50 p-3">
                    <div>
                      <div className="text-[10px] uppercase text-slate-500">Marks</div>
                      <div className="text-sm font-bold text-slate-900">
                        {r.obtainedMarks} / {r.maxMarks}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-slate-500">Percentage</div>
                      <div className="text-sm font-bold text-slate-900">{r.percentage}%</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-slate-500">Grade</div>
                      <div className="text-sm font-bold text-slate-900">{r.grade || "-"}</div>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-600">
                    <span className="font-semibold text-emerald-700">
                      Correct: {r.correctCount}
                    </span>
                    <span className="font-semibold text-rose-700">
                      Incorrect: {r.incorrectCount}
                    </span>
                    <span>Unanswered: {r.unansweredCount}</span>
                    {r.partialCount > 0 && <span>Partial: {r.partialCount}</span>}
                  </div>

                  {Array.isArray(r.sectionScores) && r.sectionScores.length > 0 && (
                    <div className="mt-3 space-y-1 border-t border-slate-100 pt-2.5">
                      <div className="text-[11px] font-bold text-slate-700">
                        Section-wise Performance
                      </div>
                      {r.sectionScores.map((sec) => (
                        <div
                          key={sec.sectionId}
                          className="flex justify-between text-[11px] text-slate-600"
                        >
                          <span>
                            Sec {sec.code}: {sec.title}
                          </span>
                          <span className="font-semibold text-slate-900">
                            {sec.obtainedMarks} / {sec.maxMarks}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                    <Calendar className="h-3.5 w-3.5" />
                    Published:{" "}
                    {r.publishedAt ? new Date(r.publishedAt).toLocaleDateString() : "Released"}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      title="View Details"
                      aria-label="View Details"
                      onClick={() => handleOpenDetail(r.id)}
                      className="uiverse-pill-btn uiverse-pill-sm border border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                    >
                      <span className="uiverse-pill-icon"><Eye className="h-3.5 w-3.5" /></span>
                      <span className="uiverse-pill-label">View Details</span>
                    </button>
                    <AnimatedDownloadButton
                      label="Marksheet"
                      doneLabel="Open"
                      onClick={() => window.open(getMarksheetPdfDownloadUrl(r.id), "_blank", "noopener,noreferrer")}
                      title="Download Marksheet PDF"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Student-safe Detail Modal (never shows AnswerKey or explanations) */}
      {selectedDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{selectedDetail.exam.title}</h3>
                <p className="text-xs text-slate-500">
                  Score: {selectedDetail.obtainedMarks} / {selectedDetail.maxMarks} (
                  {selectedDetail.percentage}%)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Q#</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Your Response</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Marks</th>
                    <th className="px-3 py-2">Teacher Feedback</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(selectedDetail.questionEvaluations || []).map((q) => (
                    <tr key={q.id}>
                      <td className="px-3 py-2 font-bold">Q{q.printedQuestionNumber}</td>
                      <td className="px-3 py-2">{q.questionType}</td>
                      <td className="px-3 py-2 font-mono">{q.studentResponseRaw || "-"}</td>
                      <td className="px-3 py-2">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          {q.outcome === "CORRECT" && (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          )}
                          {q.outcome}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-bold">
                        {q.marksAwarded} / {q.maxMarks}
                      </td>
                      <td className="px-3 py-2 text-slate-600">{q.feedback || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

