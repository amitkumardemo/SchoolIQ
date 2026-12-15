"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Database,
  Plus,
  Search,
  GitBranch,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  AlertCircle,
  BookOpen,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { ExaminationNav } from "./ExaminationNav";
import { QuestionFormModal } from "./QuestionFormModal";
import type {
  ExamSchoolContext,
  QuestionDifficulty,
  QuestionDto,
  QuestionType,
} from "@/types/examinations";
import {
  apiCreateSubject,
  apiFetchExamContext,
  apiFetchQuestions,
} from "@/services/examinationsApiService";

const DIFFICULTY_STYLES: Record<QuestionDifficulty, string> = {
  EASY: "bg-emerald-50 text-emerald-700 border-emerald-200",
  MEDIUM: "bg-amber-50 text-amber-700 border-amber-200",
  HARD: "bg-rose-50 text-rose-700 border-rose-200",
};

export const QuestionBankView: React.FC = () => {
  const toast = useToast();
  const [context, setContext] = useState<ExamSchoolContext | null>(null);
  const [questions, setQuestions] = useState<QuestionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState<QuestionType | "">("");
  const [difficultyFilter, setDifficultyFilter] = useState<QuestionDifficulty | "">("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const [showQuestionModal, setShowQuestionModal] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuestionDto | null>(null);

  const [showSubjectModal, setShowSubjectModal] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState("");
  const [newSubjectCode, setNewSubjectCode] = useState("");
  const [creatingSubject, setCreatingSubject] = useState(false);

  const loadContext = useCallback(async () => {
    const res = await apiFetchExamContext();
    if (res.success && res.data) {
      setContext(res.data);
    }
  }, []);

  const loadQuestions = useCallback(async () => {
    const res = await apiFetchQuestions({
      page,
      limit: 15,
      subjectId: subjectFilter || undefined,
      questionType: typeFilter || undefined,
      difficulty: difficultyFilter || undefined,
      search: searchQuery.trim() || undefined,
    });
    setLoading(false);

    if (!res.success || !res.data) {
      setErrorMsg(res.error || "Unable to load question bank");
      return;
    }

    setErrorMsg(null);
    setQuestions(res.data.questions || []);
    setTotalPages(res.data.totalPages || 1);
    setTotalCount(res.data.total || (res.data.questions || []).length);
  }, [page, subjectFilter, typeFilter, difficultyFilter, searchQuery]);

  useEffect(() => {
    let active = true;
    void apiFetchExamContext().then((res) => {
      if (active && res.success && res.data) {
        setContext(res.data);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    void apiFetchQuestions({
      page,
      limit: 15,
      subjectId: subjectFilter || undefined,
      questionType: typeFilter || undefined,
      difficulty: difficultyFilter || undefined,
      search: searchQuery.trim() || undefined,
    }).then((res) => {
      if (!active) return;
      setLoading(false);
      if (!res.success || !res.data) {
        setErrorMsg(res.error || "Unable to load question bank");
        return;
      }
      setErrorMsg(null);
      setQuestions(res.data.questions || []);
      setTotalPages(res.data.totalPages || 1);
      setTotalCount(res.data.total || (res.data.questions || []).length);
    });
    return () => {
      active = false;
    };
  }, [page, subjectFilter, typeFilter, difficultyFilter, searchQuery]);

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjectName.trim() || !newSubjectCode.trim()) {
      toast.error("Subject name and code are required");
      return;
    }
    setCreatingSubject(true);
    const res = await apiCreateSubject({
      name: newSubjectName.trim(),
      code: newSubjectCode.trim().toUpperCase(),
    });
    setCreatingSubject(false);
    if (!res.success || !res.data) {
      toast.error(res.error || "Failed to add subject");
      return;
    }
    toast.success(`Added subject ${res.data.name}`);
    setNewSubjectName("");
    setNewSubjectCode("");
    setShowSubjectModal(false);
    await loadContext();
  };

  return (
    <div className="space-y-4">
      <ExaminationNav />

      <PageHeader
        title="Question Bank"
        subtitle="Multi-tenant repository of versioned MCQ, numerical, diagram, and board-style questions."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              iconOnly
              tooltip="New Subject"
              onClick={() => setShowSubjectModal(true)}
              leftIcon={<BookOpen className="h-4 w-4" />}
            />
            <Button
              type="button"
              variant="primary"
              size="sm"
              iconOnly
              tooltip="Create Question"
              onClick={() => {
                setEditingQuestion(null);
                setShowQuestionModal(true);
              }}
              leftIcon={<Plus className="h-4 w-4" />}
            />
          </div>
        }
      />

      {/* Filter Bar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setPage(1);
                setSearchQuery(e.target.value);
              }}
              placeholder="Search question statement or explanation..."
              className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={subjectFilter}
              onChange={(e) => {
                setPage(1);
                setSubjectFilter(e.target.value);
              }}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
            >
              <option value="">All Subjects</option>
              {(context?.subjects || []).map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name} ({sub.code})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={typeFilter}
              onChange={(e) => {
                setPage(1);
                setTypeFilter(e.target.value as QuestionType | "");
              }}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
            >
              <option value="">All Types</option>
              <option value="MCQ">MCQ</option>
              <option value="MULTI_SELECT">Multi-Select</option>
              <option value="TRUE_FALSE">True / False</option>
              <option value="NUMERICAL">Numerical</option>
              <option value="FILL_BLANK">Fill Blank</option>
              <option value="SHORT_ANSWER">Short Answer</option>
              <option value="LONG_ANSWER">Long Answer</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={difficultyFilter}
              onChange={(e) => {
                setPage(1);
                setDifficultyFilter(e.target.value as QuestionDifficulty | "");
              }}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
            >
              <option value="">All Difficulties</option>
              <option value="EASY">Easy</option>
              <option value="MEDIUM">Medium</option>
              <option value="HARD">Hard</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Error State */}
      {errorMsg ? (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      {/* Question Cards */}
      {loading ? (
        <Card className="p-10 text-center text-xs text-slate-500">
          Loading question bank...
        </Card>
      ) : questions.length === 0 ? (
        <Card className="flex flex-col items-center justify-center p-12 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <Database className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">
            No questions match these filters
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            Create MCQ, numerical, diagram, or descriptive questions once and reuse them across multiple examination papers and paper sets.
          </p>
          <Button
            type="button"
            onClick={() => {
              setEditingQuestion(null);
              setShowQuestionModal(true);
            }}
            className="mt-4 bg-blue-600 text-xs text-white hover:bg-blue-700"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" /> Add First Question
          </Button>
        </Card>
      ) : (
        <div className="space-y-3">
          {questions.map((q) => (
            <Card key={q.id} className="p-4 transition-shadow hover:shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white">
                      {q.questionType}
                    </span>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${DIFFICULTY_STYLES[q.difficulty]}`}
                    >
                      {q.difficulty}
                    </span>
                    {q.subject ? (
                      <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                        {q.subject.name}
                      </span>
                    ) : null}
                    {q.class ? (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                        {q.class.name}
                      </span>
                    ) : null}
                    <span className="inline-flex items-center gap-1 rounded-md bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-700">
                      <GitBranch className="h-2.5 w-2.5" /> v{q.version}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                      {Number(q.marks)} {Number(q.marks) === 1 ? "Mark" : "Marks"}
                      {Number(q.negativeMarks) > 0 ? ` (-${Number(q.negativeMarks)})` : ""}
                    </span>
                    {q.diagramUrl ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        <ImageIcon className="h-2.5 w-2.5" /> Diagram
                      </span>
                    ) : null}
                  </div>

                  <p className="text-sm font-medium text-slate-900">{q.prompt}</p>

                  {q.latexSource ? (
                    <div className="rounded-md bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-700">
                      {q.latexSource}
                    </div>
                  ) : null}

                  {q.options && q.options.length > 0 ? (
                    <div className="grid grid-cols-1 gap-1.5 pt-1 sm:grid-cols-2">
                      {q.options.map((opt) => (
                        <div
                          key={opt.id || opt.label}
                          className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs ${opt.isCorrect
                            ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                            : "border-slate-200 bg-white text-slate-700"
                            }`}
                        >
                          <span className="truncate">
                            <strong className="mr-1.5">{opt.label})</strong>
                            {opt.optionText}
                          </span>
                          {opt.isCorrect ? (
                            <CheckCircle2 className="ml-1.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingQuestion(q);
                      setShowQuestionModal(true);
                    }}
                    className="text-xs"
                  >
                    <GitBranch className="mr-1.5 h-3.5 w-3.5" />
                    New Version
                  </Button>
                </div>
              </div>
            </Card>
          ))}

          {/* Pagination */}
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
            <span>
              Showing page <strong>{page}</strong> of <strong>{totalPages}</strong> ({totalCount} total items)
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="text-xs"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="text-xs"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      )}

      <QuestionFormModal
        isOpen={showQuestionModal}
        onClose={() => setShowQuestionModal(false)}
        context={context}
        defaultSubjectId={subjectFilter || undefined}
        baseQuestion={editingQuestion}
        onSaved={() => {
          void loadQuestions();
        }}
      />

      <Modal
        isOpen={showSubjectModal}
        onClose={() => setShowSubjectModal(false)}
        title="Add Examination Subject"
        description="Subjects are tenant-isolated to your school."
        size="sm"
      >
        <form onSubmit={handleCreateSubject} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Subject Name *
            </label>
            <input
              type="text"
              value={newSubjectName}
              onChange={(e) => setNewSubjectName(e.target.value)}
              placeholder="e.g., Mathematics"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Subject Code *
            </label>
            <input
              type="text"
              value={newSubjectCode}
              onChange={(e) => setNewSubjectCode(e.target.value)}
              placeholder="e.g., MATH10"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs uppercase focus:border-blue-500 focus:outline-none"
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowSubjectModal(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={creatingSubject}
              className="bg-blue-600 text-white hover:bg-blue-700"
            >
              {creatingSubject ? "Adding..." : "Save Subject"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
