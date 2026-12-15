/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState } from "react";
import {
  Star,
  Plus,
  Search,
  Download,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { StaffNav } from "@/components/staff/StaffNav";
import { MOCK_PERFORMANCE_REVIEWS, MOCK_EMPLOYEES } from "@/data/staff/mockData";
import { PerformanceReview } from "@/types/staff";

export const PerformanceManagementView: React.FC = () => {
  const [reviews, setReviews] = useState<PerformanceReview[]>(MOCK_PERFORMANCE_REVIEWS);
  const [selectedCycle, setSelectedCycle] = useState("Annual Academic Appraisal 2025-2026");
  const [searchQuery, setSearchQuery] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);

  // New Appraisal Form
  const [formData, setFormData] = useState<{
    employeeId: string;
    cycle: string;
    teachingEffectiveness: number;
    curriculumCompletion: number;
    studentEngagement: number;
    punctuality: number;
    goals: string;
    feedback: string;
    recommendation: "Promotion" | "Annual Increment" | "Confirmed" | "Performance Improvement Plan";
  }>({
    employeeId: "EMP-0101",
    cycle: "Mid-Term Evaluation 2026-2027",
    teachingEffectiveness: 5,
    curriculumCompletion: 5,
    studentEngagement: 5,
    punctuality: 5,
    goals: "Completed 100% CBSE syllabus ahead of mid-term examinations.",
    feedback: "Exemplary commitment to student conceptual mastery and lab innovation.",
    recommendation: "Annual Increment",
  });

  const filteredReviews = reviews.filter((r) => {
    const emp = MOCK_EMPLOYEES.find((e) => e.id === r.employeeId);
    const empName = emp ? emp.fullName.toLowerCase() : "";
    return (
      r.employeeId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      empName.includes(searchQuery.toLowerCase()) ||
      r.recommendation.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  const handleCreateReview = () => {
    const avg = Number(
      (
        (formData.teachingEffectiveness +
          formData.curriculumCompletion +
          formData.studentEngagement +
          formData.punctuality) /
        4
      ).toFixed(1)
    );

    const newRev: PerformanceReview = {
      id: `perf-${Date.now()}`,
      employeeId: formData.employeeId,
      cycle: formData.cycle,
      reviewDate: "2026-11-04",
      teachingEffectivenessScore: formData.teachingEffectiveness,
      curriculumCompletionScore: formData.curriculumCompletion,
      studentEngagementScore: formData.studentEngagement,
      punctualityScore: formData.punctuality,
      overallRating: avg,
      goalsAchieved: [formData.goals],
      managerFeedback: formData.feedback,
      recommendation: formData.recommendation,
      reviewerName: "Dr. Arvind Swaminathan",
      reviewerDesignation: "Principal",
      status: "Completed",
    };

    setReviews([newRev, ...reviews]);
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title="Faculty Appraisals & Performance Management"
        subtitle="Competency evaluations, student feedback indices, curriculum delivery ratings, and increment recommendations."
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
            <Star className="h-3.5 w-3.5" /> Demo Appraisal Data
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              iconOnly
              tooltip="Start New Evaluation"
              onClick={() => setIsModalOpen(true)}
              leftIcon={<Plus className="h-4 w-4" />}
            />
            <Button
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Export Report"
              onClick={() => alert("Performance appraisal ledger exported.")}
              leftIcon={<Download className="h-4 w-4" />}
            />
          </div>
        }
      />

      <StaffNav />

      {/* 4 Performance KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">Evaluations Completed</div>
          <div className="text-2xl font-bold text-deep-navy mt-1">94%</div>
          <div className="text-[11px] text-emerald-600 font-semibold mt-0.5">88 of 94 teachers evaluated</div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">School Faculty Rating</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1 flex items-center gap-1">
            4.84 <Star className="h-4 w-4 fill-emerald-500 text-emerald-500" />
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Scale: 1.0 to 5.0</div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">Promotion Recommended</div>
          <div className="text-2xl font-bold text-indigo-700 mt-1">12 Faculty</div>
          <div className="text-[11px] text-indigo-600 font-medium mt-0.5">Senior Cadre upgrades</div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">Mentorship / PIP Required</div>
          <div className="text-2xl font-bold text-amber-600 mt-1">2 Faculty</div>
          <div className="text-[11px] text-amber-700 mt-0.5">Pedagogical training planned</div>
        </div>
      </div>

      {/* Cycle Selector & Search */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <select
            value={selectedCycle}
            onChange={(e) => setSelectedCycle(e.target.value)}
            className="py-1.5 px-3 text-xs rounded-lg border border-slate-200 bg-white font-bold text-deep-navy"
          >
            <option value="Annual Academic Appraisal 2025-2026">Annual Academic Appraisal 2025-2026</option>
            <option value="Mid-Term Evaluation 2026-2027">Mid-Term Evaluation 2026-2027</option>
          </select>

          <div className="relative">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by teacher name or ID..."
              className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 w-56"
            />
          </div>
        </div>

        <div className="text-xs text-slate-500">
          Showing <strong>{filteredReviews.length}</strong> evaluations
        </div>
      </div>

      {/* Performance Evaluations Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b text-slate-500 font-semibold uppercase text-[11px]">
                <th className="py-3 px-4">Faculty Member</th>
                <th className="py-3 px-4 text-center">Teaching</th>
                <th className="py-3 px-4 text-center">Curriculum</th>
                <th className="py-3 px-4 text-center">Engagement</th>
                <th className="py-3 px-4 text-center">Punctuality</th>
                <th className="py-3 px-4 text-center">Overall</th>
                <th className="py-3 px-4">Recommendation</th>
                <th className="py-3 px-4">Principal Feedback</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredReviews.map((rev) => {
                const emp = MOCK_EMPLOYEES.find((e) => e.id === rev.employeeId);

                return (
                  <tr key={rev.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={emp?.avatarUrl}
                          alt={emp?.fullName}
                          className="w-8 h-8 rounded-full object-cover border border-slate-200"
                        />
                        <div>
                          <div className="font-bold text-deep-navy">{emp?.fullName || rev.employeeId}</div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {rev.employeeId} ({emp?.designation})
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4 text-center font-bold text-slate-700">
                      {rev.teachingEffectivenessScore} / 5
                    </td>

                    <td className="py-3 px-4 text-center font-bold text-slate-700">
                      {rev.curriculumCompletionScore} / 5
                    </td>

                    <td className="py-3 px-4 text-center font-bold text-slate-700">
                      {rev.studentEngagementScore} / 5
                    </td>

                    <td className="py-3 px-4 text-center font-bold text-slate-700">
                      {rev.punctualityScore} / 5
                    </td>

                    <td className="py-3 px-4 text-center">
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 flex items-center justify-center gap-1 mx-auto w-16">
                        {rev.overallRating} ★
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          rev.recommendation === "Promotion"
                            ? "bg-purple-100 text-purple-800"
                            : rev.recommendation === "Annual Increment"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {rev.recommendation}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-slate-600 italic max-w-xs truncate">
                      &quot;{rev.managerFeedback}&quot;
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Start Evaluation Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-deep-navy text-base">Record Faculty Performance Appraisal</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400">✕</button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Select Faculty *</label>
                <select
                  value={formData.employeeId}
                  onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-slate-200 bg-white"
                >
                  {MOCK_EMPLOYEES.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.fullName} ({e.id} — {e.designation})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Teaching Quality (1-5)</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={formData.teachingEffectiveness}
                    onChange={(e) => setFormData({ ...formData, teachingEffectiveness: Number(e.target.value) })}
                    className="w-full p-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Curriculum Completion (1-5)</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={formData.curriculumCompletion}
                    onChange={(e) => setFormData({ ...formData, curriculumCompletion: Number(e.target.value) })}
                    className="w-full p-2 rounded-lg border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Goals & Achievements</label>
                <textarea
                  rows={2}
                  value={formData.goals}
                  onChange={(e) => setFormData({ ...formData, goals: e.target.value })}
                  className="w-full p-2 rounded-lg border border-slate-200"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Manager Appraisal Feedback</label>
                <textarea
                  rows={2}
                  value={formData.feedback}
                  onChange={(e) => setFormData({ ...formData, feedback: e.target.value })}
                  className="w-full p-2 rounded-lg border border-slate-200"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Final Recommendation</label>
                <select
                  value={formData.recommendation}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      recommendation: e.target.value as
                        | "Promotion"
                        | "Annual Increment"
                        | "Confirmed"
                        | "Performance Improvement Plan",
                    })
                  }
                  className="w-full p-2.5 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="Promotion">Promotion to Next Cadre</option>
                  <option value="Annual Increment">Annual Salary Increment</option>
                  <option value="Confirmed">Confirmed Post-Probation</option>
                  <option value="Performance Improvement Plan">Performance Improvement Plan (PIP)</option>
                </select>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setIsModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleCreateReview}>
                Save Evaluation
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
