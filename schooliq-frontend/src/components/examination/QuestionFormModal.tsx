"use client";

import React, { useState, useRef } from "react";
import {
  Plus,
  Trash2,
  Upload,
  CheckCircle2,
  Loader2,
  Sparkles,
  Image as ImageIcon,
  X,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import type {
  ExamSchoolContext,
  QuestionDifficulty,
  QuestionDto,
  QuestionOptionDto,
  QuestionType,
} from "@/types/examinations";
import {
  apiCreateQuestion,
  apiCreateQuestionVersion,
  apiUploadExamDiagram,
} from "@/services/examinationsApiService";

const QUESTION_TYPES: Array<{ value: QuestionType; label: string }> = [
  { value: "MCQ", label: "MCQ (Single Correct)" },
  { value: "MULTI_SELECT", label: "Multi-Select MCQ" },
  { value: "TRUE_FALSE", label: "True / False" },
  { value: "NUMERICAL", label: "Numerical Answer" },
  { value: "FILL_BLANK", label: "Fill in the Blank" },
  { value: "SHORT_ANSWER", label: "Short Answer" },
  { value: "LONG_ANSWER", label: "Long Answer" },
];

const DIFFICULTIES: Array<{ value: QuestionDifficulty; label: string }> = [
  { value: "EASY", label: "Easy" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HARD", label: "Hard" },
];

const MATH_CHIPS: Array<{ label: string; snippet: string }> = [
  { label: "a/b", snippet: "$\\frac{a}{b}$" },
  { label: "√x", snippet: "$\\sqrt{x}$" },
  { label: "x²", snippet: "$x^2$" },
  { label: "θ", snippet: "$\\theta$" },
  { label: "π", snippet: "$\\pi$" },
  { label: "°", snippet: "$^{\\circ}$" },
  { label: "≤", snippet: "$\\leq$" },
  { label: "≥", snippet: "$\\ge$" },
  { label: "Δ", snippet: "$\\Delta$" },
  { label: "∫", snippet: "$\\int_{a}^{b}$" },
  { label: "∑", snippet: "$\\sum_{i=1}^{n}$" },
  { label: "→", snippet: "$\\rightarrow$" },
];

interface OptionDraft {
  label: string;
  optionText: string;
  latexSource: string;
  isCorrect: boolean;
}

interface QuestionFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  context: ExamSchoolContext | null;
  defaultSubjectId?: string;
  defaultClassId?: string;
  baseQuestion?: QuestionDto | null;
  onSaved: (saved: QuestionDto, isNewVersion: boolean) => void;
}

const DEFAULT_OPTIONS: OptionDraft[] = [
  { label: "A", optionText: "", latexSource: "", isCorrect: true },
  { label: "B", optionText: "", latexSource: "", isCorrect: false },
  { label: "C", optionText: "", latexSource: "", isCorrect: false },
  { label: "D", optionText: "", latexSource: "", isCorrect: false },
];

export const QuestionFormModal: React.FC<QuestionFormModalProps> = ({
  isOpen,
  onClose,
  context,
  defaultSubjectId,
  defaultClassId,
  baseQuestion,
  onSaved,
}) => {
  const isVersioning = Boolean(baseQuestion);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        isVersioning && baseQuestion
          ? `Create New Version (v${baseQuestion.version + 1})`
          : "Create Question Bank Item"
      }
      description={
        isVersioning
          ? "Published papers stay pinned to earlier versions; editing spawns an immutable next version."
          : "Supports MCQ, Numerical, Math LaTeX snippets, and R2 diagrams."
      }
      size="xl"
    >
      {isOpen ? (
        <QuestionFormBody
          key={`${baseQuestion?.id || "new"}-${defaultSubjectId || ""}-${defaultClassId || ""}`}
          onClose={onClose}
          context={context}
          defaultSubjectId={defaultSubjectId}
          defaultClassId={defaultClassId}
          baseQuestion={baseQuestion}
          onSaved={onSaved}
        />
      ) : null}
    </Modal>
  );
};

type QuestionFormBodyProps = Omit<QuestionFormModalProps, "isOpen">;

const QuestionFormBody: React.FC<QuestionFormBodyProps> = ({
  onClose,
  context,
  defaultSubjectId,
  defaultClassId,
  baseQuestion,
  onSaved,
}) => {
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isVersioning = Boolean(baseQuestion);

  const [subjectId, setSubjectId] = useState(
    baseQuestion?.subjectId || defaultSubjectId || context?.subjects?.[0]?.id || ""
  );
  const [classId, setClassId] = useState(
    baseQuestion?.classId || defaultClassId || ""
  );
  const [questionType, setQuestionType] = useState<QuestionType>(
    baseQuestion?.questionType || "MCQ"
  );
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>(
    baseQuestion?.difficulty || "MEDIUM"
  );
  const [prompt, setPrompt] = useState(baseQuestion?.prompt || "");
  const [latexSource, setLatexSource] = useState(baseQuestion?.latexSource || "");
  const [diagramUrl, setDiagramUrl] = useState(baseQuestion?.diagramUrl || "");
  const [marks, setMarks] = useState(String(baseQuestion?.marks ?? 1));
  const [negativeMarks, setNegativeMarks] = useState(
    String(baseQuestion?.negativeMarks ?? 0)
  );
  const [explanation, setExplanation] = useState(baseQuestion?.explanation || "");
  const [tagsRaw, setTagsRaw] = useState((baseQuestion?.tags || []).join(", "));
  const [options, setOptions] = useState<OptionDraft[]>(() => {
    if (baseQuestion?.options && baseQuestion.options.length > 0) {
      return baseQuestion.options.map((o: QuestionOptionDto, idx: number) => ({
        label: o.label || String.fromCharCode(65 + idx),
        optionText: o.optionText || "",
        latexSource: o.latexSource || "",
        isCorrect: Boolean(o.isCorrect),
      }));
    }
    return DEFAULT_OPTIONS.map((o) => ({ ...o }));
  });
  const [uploadingDiagram, setUploadingDiagram] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const needsOptions =
    questionType === "MCQ" ||
    questionType === "MULTI_SELECT" ||
    questionType === "TRUE_FALSE";

  const handleQuestionTypeChange = (next: QuestionType) => {
    setQuestionType(next);
    if (next === "TRUE_FALSE") {
      setOptions([
        { label: "A", optionText: "True", latexSource: "", isCorrect: true },
        { label: "B", optionText: "False", latexSource: "", isCorrect: false },
      ]);
    } else if (
      (next === "MCQ" || next === "MULTI_SELECT") &&
      options.length < 4
    ) {
      setOptions(DEFAULT_OPTIONS.map((o) => ({ ...o })));
    }
  };

  const handleOptionChange = (
    idx: number,
    patch: Partial<OptionDraft>
  ) => {
    setOptions((prev) =>
      prev.map((opt, i) => {
        if (i !== idx) {
          if (patch.isCorrect && (questionType === "MCQ" || questionType === "TRUE_FALSE")) {
            return { ...opt, isCorrect: false };
          }
          return opt;
        }
        return { ...opt, ...patch };
      })
    );
  };

  const addOption = () => {
    if (options.length >= 6) return;
    const nextLabel = String.fromCharCode(65 + options.length);
    setOptions((prev) => [
      ...prev,
      { label: nextLabel, optionText: "", latexSource: "", isCorrect: false },
    ]);
  };

  const removeOption = (idx: number) => {
    if (options.length <= 2) return;
    setOptions((prev) =>
      prev
        .filter((_, i) => i !== idx)
        .map((opt, newIdx) => ({
          ...opt,
          label: String.fromCharCode(65 + newIdx),
        }))
    );
  };

  const handleDiagramUpload = async (file: File) => {
    setUploadingDiagram(true);
    const res = await apiUploadExamDiagram(file);
    setUploadingDiagram(false);
    if (!res.success || !res.url) {
      toast.error(res.error || "Failed to upload diagram");
      return;
    }
    setDiagramUrl(res.url);
    toast.success("Diagram uploaded to secure R2 storage");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectId) {
      toast.error("Please select a subject");
      return;
    }
    if (!prompt.trim()) {
      toast.error("Question statement cannot be empty");
      return;
    }

    const numericMarks = Number(marks);
    const numericNeg = Number(negativeMarks || 0);
    if (!Number.isFinite(numericMarks) || numericMarks <= 0) {
      toast.error("Marks must be a positive number");
      return;
    }
    if (!Number.isFinite(numericNeg) || numericNeg < 0) {
      toast.error("Negative marks cannot be negative");
      return;
    }

    if (needsOptions) {
      const cleaned = options.map((o) => ({ ...o, optionText: o.optionText.trim() }));
      if (cleaned.some((o) => !o.optionText)) {
        toast.error("All option texts must be filled");
        return;
      }
      if (!cleaned.some((o) => o.isCorrect)) {
        toast.error("Mark at least one option as correct");
        return;
      }
    }

    const payload: Record<string, unknown> = {
      subjectId,
      classId: classId || undefined,
      questionType,
      difficulty,
      prompt: prompt.trim(),
      latexSource: latexSource.trim() || undefined,
      diagramUrl: diagramUrl.trim() || undefined,
      marks: numericMarks,
      negativeMarks: numericNeg,
      explanation: explanation.trim() || undefined,
      tags: tagsRaw
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      options: needsOptions
        ? options.map((o) => ({
            label: o.label,
            optionText: o.optionText.trim(),
            latexSource: o.latexSource.trim() || undefined,
            isCorrect: o.isCorrect,
          }))
        : [],
    };

    setSubmitting(true);
    const res =
      isVersioning && baseQuestion
        ? await apiCreateQuestionVersion(baseQuestion.id, payload)
        : await apiCreateQuestion(payload);
    setSubmitting(false);

    if (!res.success || !res.data) {
      toast.error(res.error || "Failed to save question");
      return;
    }

    toast.success(
      isVersioning
        ? `Created immutable Question Version v${res.data.version}`
        : "Question added to Question Bank"
    );
    onSaved(res.data, isVersioning);
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Subject *
            </label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              required
            >
              <option value="">Select Subject</option>
              {(context?.subjects || []).map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name} ({sub.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Class (Optional)
            </label>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
            >
              <option value="">All Classes</option>
              {(context?.classes || []).map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Question Type *
            </label>
            <select
              value={questionType}
              onChange={(e) => handleQuestionTypeChange(e.target.value as QuestionType)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
            >
              {QUESTION_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Prompt + Math Chips */}
        <div>
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-700">
              Question Prompt *
            </label>
            <div className="flex flex-wrap items-center gap-1">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                <Sparkles className="h-3 w-3 text-blue-500" />
                Math:
              </span>
              {MATH_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => setPrompt((prev) => `${prev}${prev ? " " : ""}${chip.snippet}`)}
                  className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                  title={`Insert ${chip.snippet}`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={3}
            placeholder="e.g., Find the value of $\\sin 30^{\\circ} + \\cos 60^{\\circ}$."
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
            required
          />
        </div>

        {/* Optional LaTeX Formula Line & Diagram Upload */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Dedicated Math / LaTeX Line (Optional)
            </label>
            <input
              type="text"
              value={latexSource}
              onChange={(e) => setLatexSource(e.target.value)}
              placeholder="e.g., \\int_{0}^{\\pi/2} \\sin(x) \\, dx"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Diagram / Figure (Cloudflare R2)
            </label>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    void handleDiagramUpload(file);
                  }
                  e.target.value = "";
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingDiagram}
                className="text-xs"
              >
                {uploadingDiagram ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="mr-1.5 h-3.5 w-3.5" />
                )}
                {uploadingDiagram ? "Uploading..." : diagramUrl ? "Replace Diagram" : "Upload Diagram"}
              </Button>
              {diagramUrl ? (
                <div className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-emerald-700">
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>Attached</span>
                  <button
                    type="button"
                    onClick={() => setDiagramUrl("")}
                    className="text-slate-400 hover:text-rose-600"
                    title="Remove diagram"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {/* Marks / Negative / Difficulty / Tags */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Marks *
            </label>
            <input
              type="number"
              min="0.5"
              step="0.5"
              value={marks}
              onChange={(e) => setMarks(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Negative Marks
            </label>
            <input
              type="number"
              min="0"
              step="0.25"
              value={negativeMarks}
              onChange={(e) => setNegativeMarks(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Difficulty
            </label>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as QuestionDifficulty)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
            >
              {DIFFICULTIES.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Tags (comma separated)
            </label>
            <input
              type="text"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder="algebra, cbse-2026"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Dynamic Options */}
        {needsOptions ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                Options & Correct Answer Key
              </span>
              {questionType !== "TRUE_FALSE" && options.length < 6 ? (
                <button
                  type="button"
                  title="Add Option"
                  aria-label="Add Option"
                  onClick={addOption}
                  className="uiverse-pill-btn uiverse-pill-sm border border-blue-200 bg-white text-blue-700 hover:bg-blue-50"
                >
                  <span className="uiverse-pill-icon"><Plus className="h-3.5 w-3.5" /></span>
                  <span className="uiverse-pill-label">Add Option</span>
                </button>
              ) : null}
            </div>
            <div className="space-y-2">
              {options.map((opt, idx) => (
                <div
                  key={opt.label}
                  className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white p-2 sm:flex-nowrap"
                >
                  <button
                    type="button"
                    onClick={() =>
                      handleOptionChange(idx, {
                        isCorrect:
                          questionType === "MULTI_SELECT" ? !opt.isCorrect : true,
                      })
                    }
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition-colors ${
                      opt.isCorrect
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-slate-300 bg-slate-50 text-slate-600 hover:border-emerald-400"
                    }`}
                    title={
                      opt.isCorrect ? "Marked as correct" : "Mark as correct"
                    }
                  >
                    {opt.label}
                  </button>
                  <input
                    type="text"
                    value={opt.optionText}
                    onChange={(e) =>
                      handleOptionChange(idx, { optionText: e.target.value })
                    }
                    placeholder={`Option ${opt.label} text...`}
                    className="min-w-0 flex-1 rounded border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                    required
                  />
                  {opt.isCorrect ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" /> Correct
                    </span>
                  ) : null}
                  {questionType !== "TRUE_FALSE" && options.length > 2 ? (
                    <button
                      type="button"
                      onClick={() => removeOption(idx)}
                      className="uiverse-pill-btn uiverse-pill-sm text-rose-500 hover:bg-rose-50 hover:text-rose-600"
                      title="Remove option"
                      aria-label="Remove option"
                    >
                      <span className="uiverse-pill-icon"><Trash2 className="h-3.5 w-3.5" /></span>
                      <span className="uiverse-pill-label">Remove</span>
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Teacher Marking Solution / Explanation (Confidential)
          </label>
          <textarea
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            rows={2}
            placeholder="Never included in student papers; visible only in Teacher Key / Analytics."
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
          <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting} className="bg-blue-600 text-white hover:bg-blue-700">
            {submitting ? (
              <>
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                Saving...
              </>
            ) : isVersioning ? (
              "Save as New Version"
            ) : (
              "Add Question"
            )}
          </Button>
        </div>
      </form>
  );
};

