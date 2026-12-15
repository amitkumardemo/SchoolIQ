"use client";

import React, { useState, useRef } from "react";
import {
  BookMarked,
  Calendar,
  CheckCircle2,
  Clock,
  Plus,
  Search,
  Paperclip,
  Users,
  Award,
  Check,
  X,
  Send,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { AcademicsNav } from "@/components/academics/AcademicsNav";
import {
  MOCK_HOMEWORK_ASSIGNMENTS,
  MOCK_STUDENT_SUBMISSIONS,
  MOCK_SUBJECTS,
} from "@/data/academics/mockData";
import { HomeworkAssignment, StudentSubmission } from "@/types/academics";

export const HomeworkAssignmentsView: React.FC = () => {
  const [assignments, setAssignments] = useState<HomeworkAssignment[]>(MOCK_HOMEWORK_ASSIGNMENTS);
  const [submissions, setSubmissions] = useState<StudentSubmission[]>(MOCK_STUDENT_SUBMISSIONS);
  const nextIdRef = useRef(100);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [classFilter, setClassFilter] = useState<string>("ALL");

  // Submissions drawer modal
  const [selectedAssignmentForSubmissions, setSelectedAssignmentForSubmissions] =
    useState<HomeworkAssignment | null>(null);

  // Quick grading state
  const [gradingSubmission, setGradingSubmission] = useState<StudentSubmission | null>(null);
  const [gradeMarks, setGradeMarks] = useState<string>("");
  const [gradeFeedback, setGradeFeedback] = useState<string>("");

  // Create modal state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [formTitle, setFormTitle] = useState("");
  const [formClass, setFormClass] = useState("Class 10");
  const [formSection, setFormSection] = useState("A");
  const [formSubject, setFormSubject] = useState("Mathematics");
  const [formDueDate, setFormDueDate] = useState("2026-11-09");
  const [formMaxMarks, setFormMaxMarks] = useState("25");
  const [formDescription, setFormDescription] = useState("");
  const [formAttachment, setFormAttachment] = useState("NCERT_Problem_Set.pdf");

  // Filtered assignments
  const filteredAssignments = assignments.filter((hw) => {
    const matchesSearch =
      hw.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      hw.subject.toLowerCase().includes(searchTerm.toLowerCase()) ||
      hw.teacherName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "ALL" || hw.status === statusFilter;
    const matchesClass = classFilter === "ALL" || hw.class === classFilter;
    return matchesSearch && matchesStatus && matchesClass;
  });

  // KPI Calculations
  const totalActive = assignments.filter((a) => a.status === "Active" || a.status === "Due Soon").length;
  const totalSubmissionsCount = assignments.reduce((acc, a) => acc + a.totalSubmissions, 0);
  const totalEvaluatedCount = assignments.reduce((acc, a) => acc + a.evaluatedSubmissions, 0);
  const overallEvaluationRate =
    totalSubmissionsCount > 0 ? Math.round((totalEvaluatedCount / totalSubmissionsCount) * 100) : 0;

  const handleCreateAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle || !formDescription) return;

    const newHw: HomeworkAssignment = {
      id: `hw-${++nextIdRef.current}`,
      title: formTitle,
      class: formClass,
      section: formSection,
      subject: formSubject,
      assignedDate: "2026-11-04",
      dueDate: formDueDate,
      teacherId: "EMP-0102",
      teacherName: "Mrs. Meenakshi Sundaram",
      teacherAvatar: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=250",
      maxMarks: parseInt(formMaxMarks) || 25,
      description: formDescription,
      attachmentFileName: formAttachment,
      attachmentFileSize: "1.4 MB",
      totalSubmissions: 0,
      evaluatedSubmissions: 0,
      totalStudents: 40,
      status: "Active",
    };

    setAssignments((prev) => [newHw, ...prev]);
    setIsCreateModalOpen(false);
    setFormTitle("");
    setFormDescription("");
  };

  const handleSaveGrade = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradingSubmission) return;

    const awarded = parseFloat(gradeMarks) || 0;
    setSubmissions((prev) =>
      prev.map((sub) =>
        sub.id === gradingSubmission.id
          ? {
              ...sub,
              status: "Graded",
              marksAwarded: awarded,
              feedback: gradeFeedback || "Good work.",
            }
          : sub
      )
    );

    // Update assignment evaluation count if needed
    if (selectedAssignmentForSubmissions) {
      setAssignments((prev) =>
        prev.map((hw) =>
          hw.id === selectedAssignmentForSubmissions.id
            ? { ...hw, evaluatedSubmissions: Math.min(hw.totalSubmissions, hw.evaluatedSubmissions + 1) }
            : hw
        )
      );
    }

    setGradingSubmission(null);
    setGradeMarks("");
    setGradeFeedback("");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Homework"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              iconOnly
              tooltip="Create Assignment"
              onClick={() => setIsCreateModalOpen(true)}
              leftIcon={<Plus className="h-4 w-4" />}
            />
          </div>
        }
      />

      {/* Sub Navigation */}
      <AcademicsNav />

      {/* KPI Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="border-slate-200">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Active Assignments
              </p>
              <p className="text-2xl font-black text-slate-900 mt-0.5">{totalActive}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600">
              <BookMarked className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Total Submissions
              </p>
              <p className="text-2xl font-black text-emerald-600 mt-0.5">{totalSubmissionsCount}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Evaluated Submissions
              </p>
              <p className="text-2xl font-black text-blue-600 mt-0.5">{totalEvaluatedCount}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600">
              <Award className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Grading Turnaround
              </p>
              <p className="text-2xl font-black text-purple-600 mt-0.5">{overallEvaluationRate}%</p>
            </div>
            <div className="p-2.5 rounded-xl bg-purple-50 text-purple-600">
              <Clock className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters and Search Bar */}
      <Card className="border-slate-200 bg-white">
        <CardContent className="p-4 flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="relative w-full md:w-96">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search assignment title, subject, or teacher..."
              className="pl-9 h-9 text-xs"
            />
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto justify-end">
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="h-9 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">All Classes</option>
              <option value="Class 10">Class 10</option>
              <option value="Class 11">Class 11</option>
              <option value="Class 12">Class 12</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Due Soon">Due Soon</option>
              <option value="Closed">Closed</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Assignment Cards List */}
      <div className="space-y-4">
        {filteredAssignments.map((hw) => {
          const submissionPercentage = Math.round((hw.totalSubmissions / hw.totalStudents) * 100);
          const evaluationPercentage =
            hw.totalSubmissions > 0
              ? Math.round((hw.evaluatedSubmissions / hw.totalSubmissions) * 100)
              : 0;

          return (
            <Card
              key={hw.id}
              className="border-slate-200 hover:border-slate-300 hover:shadow-xs transition-all"
            >
              <CardContent className="p-5">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[11px] font-bold border border-blue-200">
                        {hw.class} - Sec {hw.section}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold border border-slate-200">
                        {hw.subject}
                      </span>
                      <StatusBadge
                        status={
                          hw.status === "Active"
                            ? "success"
                            : hw.status === "Due Soon"
                            ? "warning"
                            : "default"
                        }
                      >
                        {hw.status}
                      </StatusBadge>
                    </div>

                    <h3 className="text-base font-bold text-slate-900 leading-snug">{hw.title}</h3>
                    <p className="text-xs text-slate-600 line-clamp-2">{hw.description}</p>

                    <div className="flex items-center gap-4 text-xs text-slate-500 pt-1 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        <span>Assigned: {hw.assignedDate}</span>
                      </div>
                      <div className="flex items-center gap-1.5 font-semibold text-rose-600">
                        <Clock className="h-3.5 w-3.5 text-rose-500" />
                        <span>Due: {hw.dueDate}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Award className="h-3.5 w-3.5 text-blue-500" />
                        <span>Max Marks: {hw.maxMarks}</span>
                      </div>
                      {hw.attachmentFileName && (
                        <div className="flex items-center gap-1 text-blue-600 font-semibold bg-blue-50/80 px-2 py-0.5 rounded">
                          <Paperclip className="h-3.5 w-3.5" />
                          <span>
                            {hw.attachmentFileName} ({hw.attachmentFileSize})
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Submission Progress & Actions */}
                  <div className="w-full md:w-72 shrink-0 bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-3">
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-semibold text-slate-600">Submissions</span>
                        <span className="font-bold text-slate-900">
                          {hw.totalSubmissions} / {hw.totalStudents} ({submissionPercentage}%)
                        </span>
                      </div>
                      <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                        <div
                          className="bg-emerald-500 h-2 rounded-full transition-all"
                          style={{ width: `${submissionPercentage}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-semibold text-slate-600">Evaluated</span>
                        <span className="font-bold text-blue-600">
                          {hw.evaluatedSubmissions} / {hw.totalSubmissions} ({evaluationPercentage}%)
                        </span>
                      </div>
                      <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                        <div
                          className="bg-blue-600 h-2 rounded-full transition-all"
                          style={{ width: `${evaluationPercentage}%` }}
                        />
                      </div>
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full text-xs font-bold text-slate-700 hover:text-blue-600 bg-white"
                      onClick={() => setSelectedAssignmentForSubmissions(hw)}
                    >
                      <Users className="h-3.5 w-3.5 mr-1.5" /> View Submissions & Grade
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* SUBMISSIONS & GRADING MODAL / DRAWER */}
      <Modal
        isOpen={!!selectedAssignmentForSubmissions}
        onClose={() => setSelectedAssignmentForSubmissions(null)}
        title={
          selectedAssignmentForSubmissions
            ? `Submissions: ${selectedAssignmentForSubmissions.title}`
            : "Submissions"
        }
      >
        {selectedAssignmentForSubmissions && (
          <div className="space-y-4">
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 flex items-center justify-between text-xs">
              <div>
                <span className="font-bold text-slate-900">
                  {selectedAssignmentForSubmissions.class} - Sec{" "}
                  {selectedAssignmentForSubmissions.section}
                </span>{" "}
                • {selectedAssignmentForSubmissions.subject}
              </div>
              <div className="font-semibold text-slate-600">
                Max Marks:{" "}
                <span className="font-bold text-slate-900">
                  {selectedAssignmentForSubmissions.maxMarks}
                </span>
              </div>
            </div>

            {/* Submissions List */}
            <div className="space-y-2 max-h-[360px] overflow-y-auto">
              {submissions.map((sub) => (
                <div
                  key={sub.id}
                  className="p-3 rounded-lg border border-slate-200 bg-white hover:border-blue-300 transition-colors flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs shrink-0">
                      {sub.rollNumber}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900">{sub.studentName}</h4>
                      <p className="text-[11px] text-slate-500">
                        Submitted: {sub.submissionDate} • {sub.fileAttachment}
                      </p>
                      {sub.feedback && (
                        <p className="text-[11px] text-slate-600 italic mt-0.5">
                          &ldquo;{sub.feedback}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {sub.status === "Graded" ? (
                      <div className="text-right">
                        <span className="text-sm font-extrabold text-emerald-600">
                          {sub.marksAwarded} / {selectedAssignmentForSubmissions.maxMarks}
                        </span>
                        <p className="text-[10px] font-bold text-slate-400 uppercase">Graded</p>
                      </div>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-xs font-bold text-blue-600 border-blue-200 hover:bg-blue-50"
                        onClick={() => {
                          setGradingSubmission(sub);
                          setGradeMarks(sub.marksAwarded?.toString() || "");
                          setGradeFeedback(sub.feedback || "");
                        }}
                      >
                        Grade Now
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Quick Grading Dialog if active */}
            {gradingSubmission && (
              <form
                onSubmit={handleSaveGrade}
                className="p-4 rounded-xl bg-blue-50/50 border border-blue-200 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h5 className="text-xs font-bold text-slate-900">
                    Grading: {gradingSubmission.studentName} (Roll #{gradingSubmission.rollNumber})
                  </h5>
                  <button
                    type="button"
                    onClick={() => setGradingSubmission(null)}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Marks (Out of {selectedAssignmentForSubmissions.maxMarks})
                    </label>
                    <Input
                      type="number"
                      step="0.5"
                      value={gradeMarks}
                      onChange={(e) => setGradeMarks(e.target.value)}
                      placeholder="e.g. 24"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Teacher Feedback
                    </label>
                    <Input
                      value={gradeFeedback}
                      onChange={(e) => setGradeFeedback(e.target.value)}
                      placeholder="e.g. Excellent step-by-step working."
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setGradingSubmission(null)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" size="sm">
                    <Check className="h-3.5 w-3.5 mr-1" /> Submit Grade
                  </Button>
                </div>
              </form>
            )}

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedAssignmentForSubmissions(null)}
              >
                Close Submissions
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* CREATE ASSIGNMENT MODAL */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Create Homework Assignment"
      >
        <form onSubmit={handleCreateAssignment} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Class</label>
              <select
                value={formClass}
                onChange={(e) => setFormClass(e.target.value)}
                className="w-full h-9 px-2.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              >
                <option value="Class 10">Class 10</option>
                <option value="Class 11">Class 11</option>
                <option value="Class 12">Class 12</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Section</label>
              <select
                value={formSection}
                onChange={(e) => setFormSection(e.target.value)}
                className="w-full h-9 px-2.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              >
                <option value="A">Section A</option>
                <option value="B">Section B</option>
                <option value="C">Section C</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Subject</label>
              <select
                value={formSubject}
                onChange={(e) => setFormSubject(e.target.value)}
                className="w-full h-9 px-2.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              >
                {MOCK_SUBJECTS.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Assignment Title</label>
            <Input
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="e.g. Chapter 4 — Arithmetic Progressions HOTS Problem Set"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Instructions & Problem Description
            </label>
            <textarea
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              placeholder="Detailed guidelines, textbook page numbers, and presentation guidelines..."
              className="w-full h-20 p-2.5 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500 resize-none"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Due Date</label>
              <Input
                type="date"
                value={formDueDate}
                onChange={(e) => setFormDueDate(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Maximum Marks</label>
              <Input
                type="number"
                value={formMaxMarks}
                onChange={(e) => setFormMaxMarks(e.target.value)}
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Attachment File (Worksheet / Reference PDF)
            </label>
            <Input
              value={formAttachment}
              onChange={(e) => setFormAttachment(e.target.value)}
              placeholder="e.g. Calculus_Numerical_Worksheet_Unit2.pdf"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsCreateModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              <Send className="h-4 w-4 mr-1.5" /> Publish Assignment
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

