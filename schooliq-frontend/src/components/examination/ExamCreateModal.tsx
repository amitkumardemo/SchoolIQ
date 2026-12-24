"use client";

import React, { useState } from "react";
import { Plus, Loader2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import type { ExamDetailDto, ExamSchoolContext, ExamType } from "@/types/examinations";
import {
  apiCreateExam,
  apiCreateSubject,
  apiEnsureExamClass,
} from "@/services/examinationsApiService";

interface ExamCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  context: ExamSchoolContext | null;
  onContextRefresh: () => Promise<void>;
  onCreated: (exam: ExamDetailDto) => void;
}

export const ExamCreateModal: React.FC<ExamCreateModalProps> = ({
  isOpen,
  onClose,
  context,
  onContextRefresh,
  onCreated,
}) => {
  const toast = useToast();
  const [submitting, setSubmitting] = useState(false);

  const [title, setTitle] = useState("");
  const [paperCode, setPaperCode] = useState("");
  const [examType, setExamType] = useState<ExamType>("MID_TERM");
  const [academicSessionId, setAcademicSessionId] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [examDate, setExamDate] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("180");
  const [maxMarks, setMaxMarks] = useState("80");
  const [passingMarks, setPassingMarks] = useState("27");
  const [negativeMarkingEnabled, setNegativeMarkingEnabled] = useState(false);
  const [defaultNegativeMarks, setDefaultNegativeMarks] = useState("0");
  const [instructions, setInstructions] = useState(
    "All questions are compulsory unless marked optional.\nRead each question carefully before answering.\nMarks are indicated against each question."
  );

  // Inline quick creators if tenant hasn't created Class or Subject yet
  const [showNewClassBox, setShowNewClassBox] = useState(false);
  const [newClassName, setNewClassName] = useState("");
  const [newSectionName, setNewSectionName] = useState("A");
  const [savingQuickClass, setSavingQuickClass] = useState(false);

  const [showNewSubjectBox, setShowNewSubjectBox] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState("");
  const [newSubjectCode, setNewSubjectCode] = useState("");
  const [savingQuickSubject, setSavingQuickSubject] = useState(false);

  const effectiveSessionId =
    academicSessionId || context?.academicSessions?.[0]?.id || "";
  const effectiveClassId = classId || context?.classes?.[0]?.id || "";
  const effectiveSubjectId = subjectId || context?.subjects?.[0]?.id || "";

  const selectedClass = context?.classes?.find((c) => c.id === effectiveClassId);
  const availableSections = selectedClass?.sections || [];

  const handleQuickAddClass = async () => {
    if (!newClassName.trim()) {
      toast.warning("Class Name Required", "Enter a class name such as Class 9 or Grade 10.");
      return;
    }
    setSavingQuickClass(true);
    const res = await apiEnsureExamClass({
      className: newClassName.trim(),
      sectionName: newSectionName.trim() || "A",
      academicSessionId: effectiveSessionId || undefined,
    });
    setSavingQuickClass(false);
    if (!res.success || !res.data) {
      toast.error("Failed", res.error || "Could not create class.");
      return;
    }
    await onContextRefresh();
    setAcademicSessionId(res.data.academicSession.id);
    setClassId(res.data.class.id);
    setSectionId(res.data.section.id);
    setNewClassName("");
    setShowNewClassBox(false);
    toast.success("Class Ready", `${res.data.class.name} added to school.`);
  };

  const handleQuickAddSubject = async () => {
    if (!newSubjectName.trim() || !newSubjectCode.trim()) {
      toast.warning("Subject Required", "Provide both Subject Name and Code.");
      return;
    }
    setSavingQuickSubject(true);
    const res = await apiCreateSubject({
      name: newSubjectName.trim(),
      code: newSubjectCode.trim().toUpperCase(),
    });
    setSavingQuickSubject(false);
    if (!res.success || !res.data) {
      toast.error("Failed", res.error || "Could not create subject.");
      return;
    }
    await onContextRefresh();
    setSubjectId(res.data.id);
    setNewSubjectName("");
    setNewSubjectCode("");
    setShowNewSubjectBox(false);
    toast.success("Subject Created", `${res.data.name} (${res.data.code}) added.`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.warning("Missing Title", "Examination name is required.");
      return;
    }
    if (!effectiveSessionId || !effectiveClassId || !effectiveSubjectId) {
      toast.warning("Missing Selection", "Select Academic Session, Class, and Subject.");
      return;
    }
    const maxNum = Number(maxMarks);
    const passNum = Number(passingMarks);
    const durNum = Number(durationMinutes);
    if (!Number.isFinite(maxNum) || maxNum <= 0) {
      toast.warning("Invalid Marks", "Maximum marks must be greater than 0.");
      return;
    }
    if (!Number.isFinite(passNum) || passNum < 0 || passNum > maxNum) {
      toast.warning("Invalid Passing Marks", "Passing marks must be between 0 and Maximum Marks.");
      return;
    }
    if (!Number.isFinite(durNum) || durNum <= 0) {
      toast.warning("Invalid Duration", "Duration must be a positive number of minutes.");
      return;
    }

    setSubmitting(true);
    const res = await apiCreateExam({
      title: title.trim(),
      paperCode: paperCode.trim() || undefined,
      examType,
      academicSessionId: effectiveSessionId,
      classId: effectiveClassId,
      sectionId: sectionId || undefined,
      subjectId: effectiveSubjectId,
      examDate: examDate || undefined,
      durationMinutes: durNum,
      maxMarks: maxNum,
      passingMarks: passNum,
      negativeMarkingEnabled,
      defaultNegativeMarks: negativeMarkingEnabled ? Number(defaultNegativeMarks) || 0 : 0,
      instructions: instructions.trim() || undefined,
      sections: [
        { code: "A", title: "Section A - Multiple Choice Questions", orderIndex: 1 },
        { code: "B", title: "Section B - Short Answer Questions", orderIndex: 2 },
      ],
    });
    setSubmitting(false);

    if (!res.success || !res.data) {
      toast.error("Exam Creation Failed", res.error || "Unable to create examination.");
      return;
    }

    toast.success("Examination Created", `${res.data.title} ready in Paper Designer.`);
    onCreated(res.data);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create New Examination" size="lg">
      <form onSubmit={handleSubmit} className="space-y-4 py-2 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className="block font-bold text-slate-700 mb-1">
              Examination Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Annual Examination 2026-27"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-slate-300 text-slate-900 font-semibold focus:outline-hidden focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Academic Session <span className="text-rose-500">*</span>
            </label>
            <select
              value={effectiveSessionId}
              onChange={(e) => setAcademicSessionId(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 font-medium"
            >
              <option value="">Select Session</option>
              {context?.academicSessions?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} {s.isCurrent ? "(Current)" : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Exam Type &amp; Code</label>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={examType}
                onChange={(e) => setExamType(e.target.value as ExamType)}
                className="h-9 px-2 rounded-lg border border-slate-300 bg-white text-slate-800"
              >
                <option value="UNIT_TEST">Unit Test</option>
                <option value="MID_TERM">Mid Term</option>
                <option value="FINAL">Annual / Final</option>
                <option value="PRACTICE">Practice Test</option>
                <option value="MOCK">Mock Exam</option>
                <option value="ENTRANCE">Entrance</option>
              </select>
              <input
                type="text"
                placeholder="Code e.g. 822(HH)"
                value={paperCode}
                onChange={(e) => setPaperCode(e.target.value)}
                className="h-9 px-2.5 rounded-lg border border-slate-300 text-slate-800"
              />
            </div>
          </div>

          {/* Class + Quick Add */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-bold text-slate-700">
                Class / Grade <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                title="New Class"
                aria-label="New Class"
                onClick={() => setShowNewClassBox((p) => !p)}
                className="uiverse-pill-btn uiverse-pill-sm bg-blue-50 text-blue-700 hover:bg-blue-100"
              >
                <span className="uiverse-pill-icon"><Plus className="h-3.5 w-3.5" /></span>
                <span className="uiverse-pill-label">New Class</span>
              </button>
            </div>
            <select
              value={effectiveClassId}
              onChange={(e) => {
                setClassId(e.target.value);
                setSectionId("");
              }}
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 font-medium"
            >
              <option value="">Select Class</option>
              {context?.classes?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Section (Optional / All Sections)
            </label>
            <select
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-slate-800"
            >
              <option value="">All Sections of Class</option>
              {availableSections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  Section {sec.name}
                </option>
              ))}
            </select>
          </div>

          {showNewClassBox && (
            <div className="sm:col-span-2 p-2.5 rounded-xl bg-blue-50/70 border border-blue-200 flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder="Class Name (e.g. Class 10)"
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                className="flex-1 min-w-[140px] h-8 px-2.5 rounded-lg border border-blue-200 bg-white"
              />
              <input
                type="text"
                placeholder="Section (e.g. A)"
                value={newSectionName}
                onChange={(e) => setNewSectionName(e.target.value)}
                className="w-24 h-8 px-2.5 rounded-lg border border-blue-200 bg-white"
              />
              <Button
                type="button"
                size="sm"
                variant="primary"
                disabled={savingQuickClass}
                onClick={() => void handleQuickAddClass()}
              >
                {savingQuickClass ? "Adding..." : "Save Class"}
              </Button>
            </div>
          )}

          {/* Subject + Quick Add */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-bold text-slate-700">
                Subject <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                title="New Subject"
                aria-label="New Subject"
                onClick={() => setShowNewSubjectBox((p) => !p)}
                className="uiverse-pill-btn uiverse-pill-sm bg-blue-50 text-blue-700 hover:bg-blue-100"
              >
                <span className="uiverse-pill-icon"><Plus className="h-3.5 w-3.5" /></span>
                <span className="uiverse-pill-label">New Subject</span>
              </button>
            </div>
            <select
              value={effectiveSubjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 font-medium"
            >
              <option value="">Select Subject</option>
              {context?.subjects?.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name} ({sub.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Exam Date</label>
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-slate-800"
            />
          </div>

          {showNewSubjectBox && (
            <div className="sm:col-span-2 p-2.5 rounded-xl bg-teal-50/70 border border-teal-200 flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder="Subject Name (e.g. Mathematics)"
                value={newSubjectName}
                onChange={(e) => setNewSubjectName(e.target.value)}
                className="flex-1 min-w-[160px] h-8 px-2.5 rounded-lg border border-teal-200 bg-white"
              />
              <input
                type="text"
                placeholder="Code (e.g. MATH-10)"
                value={newSubjectCode}
                onChange={(e) => setNewSubjectCode(e.target.value)}
                className="w-32 h-8 px-2.5 rounded-lg border border-teal-200 bg-white font-mono uppercase"
              />
              <Button
                type="button"
                size="sm"
                variant="teal"
                disabled={savingQuickSubject}
                onClick={() => void handleQuickAddSubject()}
              >
                {savingQuickSubject ? "Adding..." : "Save Subject"}
              </Button>
            </div>
          )}

          <div className="sm:col-span-2 grid grid-cols-3 gap-2.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Duration (Mins)</label>
              <input
                type="number"
                min={5}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 font-semibold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Maximum Marks</label>
              <input
                type="number"
                min={1}
                step="0.5"
                value={maxMarks}
                onChange={(e) => setMaxMarks(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 font-semibold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Passing Marks</label>
              <input
                type="number"
                min={0}
                step="0.5"
                value={passingMarks}
                onChange={(e) => setPassingMarks(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 font-semibold"
              />
            </div>
          </div>

          <div className="sm:col-span-2 flex flex-wrap items-center gap-4 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
            <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={negativeMarkingEnabled}
                onChange={(e) => setNegativeMarkingEnabled(e.target.checked)}
                className="rounded text-blue-600"
              />
              <span>Enable Negative Marking</span>
            </label>
            {negativeMarkingEnabled && (
              <div className="flex items-center gap-2">
                <span className="text-slate-600">Default Penalty per Wrong Answer:</span>
                <input
                  type="number"
                  min={0}
                  step="0.25"
                  value={defaultNegativeMarks}
                  onChange={(e) => setDefaultNegativeMarks(e.target.value)}
                  className="w-20 h-8 px-2 rounded-lg border border-slate-300 bg-white font-semibold"
                />
              </div>
            )}
          </div>

          <div className="sm:col-span-2">
            <label className="block font-bold text-slate-700 mb-1">
              General Examination Instructions (1 per line)
            </label>
            <textarea
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="w-full p-2.5 rounded-lg border border-slate-300 text-slate-800 leading-relaxed focus:outline-hidden focus:border-blue-500"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={submitting}
            leftIcon={submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : undefined}
          >
            {submitting ? "Creating..." : "Create Exam & Open Designer"}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

