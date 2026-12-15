"use client";

import React, { useState, useRef } from "react";
import {
  Sparkles,
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  Plus,
  Search,
  X,
  FileText,
  Eye,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardContent } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { AcademicsNav } from "@/components/academics/AcademicsNav";
import { MOCK_LESSON_PLANS, MOCK_SUBJECTS } from "@/data/academics/mockData";
import { LessonPlan } from "@/types/academics";

export const LessonPlanningView: React.FC = () => {
  const [lessonPlans, setLessonPlans] = useState<LessonPlan[]>(MOCK_LESSON_PLANS);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [classFilter, setClassFilter] = useState<string>("ALL");
  const nextIdRef = useRef(100);

  // Review modal
  const [selectedPlanForReview, setSelectedPlanForReview] = useState<LessonPlan | null>(null);
  const [reviewRemarks, setReviewRemarks] = useState("");

  // Create Plan modal
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [formClass, setFormClass] = useState("Class 10");
  const [formSection, setFormSection] = useState("A");
  const [formSubject, setFormSubject] = useState("Mathematics");
  const [formChapterNumber, setFormChapterNumber] = useState("5");
  const [formChapterTitle, setFormChapterTitle] = useState("");
  const [formTopic, setFormTopic] = useState("");
  const [formScheduledDate, setFormScheduledDate] = useState("2026-11-10");
  const [formPedagogy, setFormPedagogy] = useState("Experiential STEM Demo & Problem Solving");
  const [formObjectiveInput, setFormObjectiveInput] = useState("");
  const [formObjectives, setFormObjectives] = useState<string[]>([]);
  const [formTeachingAids, setFormTeachingAids] = useState("Smart Board, 3D Grapher");

  // Filtering
  const filteredPlans = lessonPlans.filter((plan) => {
    const matchesSearch =
      plan.topic.toLowerCase().includes(searchTerm.toLowerCase()) ||
      plan.chapterTitle.toLowerCase().includes(searchTerm.toLowerCase()) ||
      plan.teacherName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      plan.subject.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "ALL" || plan.status === statusFilter;
    const matchesClass = classFilter === "ALL" || plan.class === classFilter;
    return matchesSearch && matchesStatus && matchesClass;
  });

  // Stats
  const totalCount = lessonPlans.length;
  const approvedCount = lessonPlans.filter((p) => p.status === "Approved").length;
  const pendingCount = lessonPlans.filter((p) => p.status === "Pending Review").length;
  const revisionCount = lessonPlans.filter((p) => p.status === "Revision Requested").length;

  const handleAddObjective = () => {
    if (formObjectiveInput.trim()) {
      setFormObjectives((prev) => [...prev, formObjectiveInput.trim()]);
      setFormObjectiveInput("");
    }
  };

  const handleRemoveObjective = (idx: number) => {
    setFormObjectives((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCreatePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTopic || !formChapterTitle) return;

    const newPlan: LessonPlan = {
      id: `lp-${++nextIdRef.current}`,
      teacherId: "EMP-0101",
      teacherName: "Dr. Rajesh Sharma",
      teacherAvatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=250",
      class: formClass,
      section: formSection,
      subject: formSubject,
      chapterNumber: parseInt(formChapterNumber) || 1,
      chapterTitle: formChapterTitle,
      topic: formTopic,
      learningObjectives:
        formObjectives.length > 0
          ? formObjectives
          : ["Master fundamental conceptual principles", "Solve numerical exercises"],
      pedagogyMethod: formPedagogy,
      teachingAids: formTeachingAids.split(",").map((s) => s.trim()),
      scheduledDate: formScheduledDate,
      completionPercentage: 0,
      status: "Pending Review",
    };

    setLessonPlans((prev) => [newPlan, ...prev]);
    setIsCreateModalOpen(false);
    // Reset form
    setFormTopic("");
    setFormChapterTitle("");
    setFormObjectives([]);
  };

  const handleApprovePlan = () => {
    if (!selectedPlanForReview) return;
    setLessonPlans((prev) =>
      prev.map((p) =>
        p.id === selectedPlanForReview.id
          ? {
              ...p,
              status: "Approved",
              reviewedBy: "Dr. Arvind Swaminathan (Principal)",
              reviewRemarks: reviewRemarks || "Approved. Lesson alignment conforms to CBSE syllabus.",
            }
          : p
      )
    );
    setSelectedPlanForReview(null);
    setReviewRemarks("");
  };

  const handleRequestRevision = () => {
    if (!selectedPlanForReview) return;
    setLessonPlans((prev) =>
      prev.map((p) =>
        p.id === selectedPlanForReview.id
          ? {
              ...p,
              status: "Revision Requested",
              reviewedBy: "Dr. Arvind Swaminathan (Principal)",
              reviewRemarks:
                reviewRemarks || "Please include Bloom's taxonomy HOTS questions and STEM aids.",
            }
          : p
      )
    );
    setSelectedPlanForReview(null);
    setReviewRemarks("");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Lesson Plans"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              iconOnly
              tooltip="Create Lesson Plan"
              onClick={() => setIsCreateModalOpen(true)}
              leftIcon={<Plus className="h-4 w-4" />}
            />
          </div>
        }
      />

      {/* Sub Navigation */}
      <AcademicsNav />

      {/* KPI Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="border-slate-200">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Total Lesson Plans
              </p>
              <p className="text-2xl font-black text-slate-900 mt-0.5">{totalCount}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600">
              <FileText className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Approved Plans
              </p>
              <p className="text-2xl font-black text-emerald-600 mt-0.5">{approvedCount}</p>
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
                Pending Review
              </p>
              <p className="text-2xl font-black text-amber-600 mt-0.5">{pendingCount}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600">
              <Clock className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Revisions Needed
              </p>
              <p className="text-2xl font-black text-rose-600 mt-0.5">{revisionCount}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600">
              <AlertCircle className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <Card className="border-slate-200 bg-white">
        <CardContent className="p-4 flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="relative w-full md:w-96">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search topic, chapter, subject, or teacher..."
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
              <option value="Approved">Approved</option>
              <option value="Pending Review">Pending Review</option>
              <option value="Revision Requested">Revision Requested</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Lesson Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredPlans.map((plan) => (
          <Card
            key={plan.id}
            className="border-slate-200 hover:border-slate-300 hover:shadow-xs transition-all flex flex-col justify-between"
          >
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {plan.teacherAvatar ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={plan.teacherAvatar}
                      alt={plan.teacherName}
                      className="w-10 h-10 rounded-full object-cover border border-slate-200"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs">
                      {plan.teacherName.charAt(0)}
                    </div>
                  )}
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">{plan.teacherName}</h4>
                    <p className="text-[11px] text-slate-500 font-medium">
                      {plan.class} - Sec {plan.section} • {plan.subject}
                    </p>
                  </div>
                </div>

                <StatusBadge
                  status={
                    plan.status === "Approved"
                      ? "success"
                      : plan.status === "Pending Review"
                      ? "warning"
                      : "danger"
                  }
                >
                  {plan.status}
                </StatusBadge>
              </div>

              <div className="mt-3">
                <div className="inline-block text-[10px] font-extrabold text-blue-600 bg-blue-50 px-2 py-0.5 rounded uppercase tracking-wider mb-1">
                  Ch. {plan.chapterNumber}: {plan.chapterTitle}
                </div>
                <h3 className="text-sm font-bold text-slate-900 leading-snug">{plan.topic}</h3>
              </div>
            </CardHeader>

            <CardContent className="space-y-3 pt-0 flex-1 flex flex-col justify-between">
              <div>
                {/* Learning Objectives Preview */}
                <div className="bg-slate-50/80 rounded-lg p-3 border border-slate-100 space-y-1.5 mb-3">
                  <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                    Competency Objectives ({plan.learningObjectives.length})
                  </p>
                  <ul className="space-y-1">
                    {plan.learningObjectives.slice(0, 2).map((obj, i) => (
                      <li
                        key={i}
                        className="text-xs text-slate-700 font-medium flex items-start gap-1.5 leading-tight"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0 mt-1.5" />
                        <span>{obj}</span>
                      </li>
                    ))}
                    {plan.learningObjectives.length > 2 && (
                      <li className="text-[11px] text-blue-600 font-semibold pl-3">
                        +{plan.learningObjectives.length - 2} more learning outcomes...
                      </li>
                    )}
                  </ul>
                </div>

                {/* Pedagogy & Teaching Aids */}
                <div className="text-xs text-slate-600 space-y-1">
                  <p>
                    <strong className="text-slate-800">Pedagogy:</strong> {plan.pedagogyMethod}
                  </p>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {plan.teachingAids.map((aid, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[10px] font-semibold border border-slate-200"
                      >
                        {aid}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between mt-3">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  <span>Scheduled: {plan.scheduledDate}</span>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-xs font-bold"
                    onClick={() => {
                      setSelectedPlanForReview(plan);
                      setReviewRemarks(plan.reviewRemarks || "");
                    }}
                  >
                    <Eye className="h-3.5 w-3.5 mr-1 text-slate-500" />
                    {plan.status === "Approved" ? "View Details" : "Review Plan"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* PLAN REVIEW / APPROVAL MODAL */}
      <Modal
        isOpen={!!selectedPlanForReview}
        onClose={() => setSelectedPlanForReview(null)}
        title={
          selectedPlanForReview
            ? `Review Lesson Plan: ${selectedPlanForReview.topic}`
            : "Review Plan"
        }
      >
        {selectedPlanForReview && (
          <div className="space-y-4">
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-900">
                  {selectedPlanForReview.teacherName}
                </p>
                <p className="text-[11px] text-slate-500">
                  {selectedPlanForReview.class} - Sec {selectedPlanForReview.section} (
                  {selectedPlanForReview.subject})
                </p>
              </div>
              <StatusBadge
                status={
                  selectedPlanForReview.status === "Approved"
                    ? "success"
                    : selectedPlanForReview.status === "Pending Review"
                    ? "warning"
                    : "danger"
                }
              >
                {selectedPlanForReview.status}
              </StatusBadge>
            </div>

            <div>
              <h5 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Learning Objectives
              </h5>
              <ul className="space-y-1.5 bg-white p-3 rounded-lg border border-slate-200">
                {selectedPlanForReview.learningObjectives.map((obj, i) => (
                  <li key={i} className="text-xs text-slate-800 flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{obj}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h5 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Pedagogical Strategy & Aids
              </h5>
              <div className="p-3 bg-white rounded-lg border border-slate-200 text-xs text-slate-700 space-y-1">
                <p>
                  <strong>Method:</strong> {selectedPlanForReview.pedagogyMethod}
                </p>
                <p>
                  <strong>Aids:</strong> {selectedPlanForReview.teachingAids.join(", ")}
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Supervisory Remarks (Principal / HOD)
              </label>
              <textarea
                value={reviewRemarks}
                onChange={(e) => setReviewRemarks(e.target.value)}
                placeholder="Enter feedback, pedagogical approval comments, or revision requirements..."
                className="w-full h-20 p-2.5 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedPlanForReview(null)}
              >
                Close
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-amber-700 border-amber-300 hover:bg-amber-50"
                onClick={handleRequestRevision}
              >
                Request Revision
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleApprovePlan}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4 mr-1.5" /> Approve Plan
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* CREATE LESSON PLAN MODAL */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Draft Competency-Based Lesson Plan"
      >
        <form onSubmit={handleCreatePlan} className="space-y-4">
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

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Ch. No.</label>
              <Input
                type="number"
                value={formChapterNumber}
                onChange={(e) => setFormChapterNumber(e.target.value)}
                required
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Chapter Title</label>
              <Input
                value={formChapterTitle}
                onChange={(e) => setFormChapterTitle(e.target.value)}
                placeholder="e.g. Electromagnetic Induction"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Topic / Unit</label>
            <Input
              value={formTopic}
              onChange={(e) => setFormTopic(e.target.value)}
              placeholder="e.g. Faraday's Law & Lenz's Rule with 3D Simulation"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Add Specific Learning Outcomes (Bloom&apos;s Taxonomy)
            </label>
            <div className="flex gap-2 mb-2">
              <Input
                value={formObjectiveInput}
                onChange={(e) => setFormObjectiveInput(e.target.value)}
                placeholder="e.g. Apply right hand rule to induced current"
                className="text-xs"
              />
              <Button type="button" variant="outline" size="sm" onClick={handleAddObjective}>
                Add
              </Button>
            </div>
            {formObjectives.length > 0 && (
              <div className="space-y-1 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                {formObjectives.map((obj, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between text-xs text-slate-800 bg-white px-2 py-1 rounded border border-slate-100"
                  >
                    <span>{obj}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveObjective(i)}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Scheduled Date</label>
              <Input
                type="date"
                value={formScheduledDate}
                onChange={(e) => setFormScheduledDate(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Teaching Aids / Tools
              </label>
              <Input
                value={formTeachingAids}
                onChange={(e) => setFormTeachingAids(e.target.value)}
                placeholder="Comma separated"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Pedagogy Strategy</label>
            <Input
              value={formPedagogy}
              onChange={(e) => setFormPedagogy(e.target.value)}
              placeholder="e.g. Experiential STEM Lab Demo"
              required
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
              <Sparkles className="h-4 w-4 mr-1.5" /> Submit for HOD Review
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

