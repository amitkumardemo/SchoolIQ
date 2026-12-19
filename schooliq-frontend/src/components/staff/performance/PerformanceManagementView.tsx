/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Star, Plus, Search, Trash2, Loader2, Award, TrendingUp } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { StaffNav } from "@/components/staff/StaffNav";
import { useToast } from "@/components/ui/Toast";
import { getActiveAuthSession } from "@/services/masterAdminStore";

interface PerformanceReviewRecord {
  id: string;
  membershipId: string;
  employeeId: string;
  employeeName: string;
  designation: string;
  department: string;
  avatarUrl?: string;
  cycle: string;
  reviewDate: string;
  teachingEffectivenessScore: number;
  curriculumCompletionScore: number;
  studentEngagementScore: number;
  punctualityScore: number;
  overallRating: number;
  goalsAchieved: string[];
  managerFeedback: string;
  recommendation: string;
  reviewerName: string;
  status: string;
}

interface StaffOption {
  membershipId: string;
  employeeId: string;
  name: string;
  designation: string;
}

const CYCLES = [
  "All Cycles",
  "Annual Academic Appraisal 2026-2027",
  "Mid-Term Evaluation 2026-2027",
  "Annual Academic Appraisal 2025-2026",
];

export const PerformanceManagementView: React.FC = () => {
  const { toast } = useToast();
  const sessionRole = String(getActiveAuthSession()?.user?.role || "").toUpperCase();
  const isTeacher = sessionRole === "TEACHER";
  const [reviews, setReviews] = useState<PerformanceReviewRecord[]>([]);
  const [staffList, setStaffList] = useState<StaffOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedCycle, setSelectedCycle] = useState("All Cycles");
  const [searchQuery, setSearchQuery] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [formData, setFormData] = useState({
    membershipId: "",
    cycle: "Annual Academic Appraisal 2026-2027",
    teachingEffectivenessScore: 5,
    curriculumCompletionScore: 5,
    studentEngagementScore: 5,
    punctualityScore: 5,
    goals: "",
    feedback: "",
    recommendation: "Annual Increment",
  });

  const loadPerformance = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/attendance/staff/performance", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      let loadedStaff: StaffOption[] = Array.isArray(json?.staff) ? json.staff : [];

      if (!res.ok || loadedStaff.length === 0) {
        const usersRes = await fetch("/api/school/users", { cache: "no-store" });
        const usersJson = await usersRes.json().catch(() => ({}));
        if (usersRes.ok && Array.isArray(usersJson?.users)) {
          loadedStaff = (
            usersJson.users as Array<{
              membershipId: string;
              name: string;
              email: string;
              role: string;
              designation?: string | null;
              isActive: boolean;
              assignedScope?: { employeeId?: string } | null;
            }>
          )
            .filter((u) => u.isActive)
            .map((u, idx) => ({
              membershipId: u.membershipId,
              employeeId:
                u.assignedScope?.employeeId || `EMP-${String(idx + 1).padStart(4, "0")}`,
              name: u.name || u.email,
              designation: u.designation || u.role,
            }));
        }
      }

      setStaffList(loadedStaff);
      setReviews(Array.isArray(json?.reviews) ? json.reviews : []);
      setFormData((prev) => ({
        ...prev,
        membershipId: prev.membershipId || loadedStaff[0]?.membershipId || "",
      }));
    } catch {
      toast({ title: "Could not load performance appraisals", variant: "danger" });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadPerformance();
  }, [loadPerformance]);

  const filteredReviews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reviews.filter((r) => {
      const matchesCycle = selectedCycle === "All Cycles" || r.cycle === selectedCycle;
      const matchesSearch =
        !q ||
        r.employeeId.toLowerCase().includes(q) ||
        r.employeeName.toLowerCase().includes(q) ||
        r.recommendation.toLowerCase().includes(q);
      return matchesCycle && matchesSearch;
    });
  }, [reviews, selectedCycle, searchQuery]);

  const stats = useMemo(() => {
    const avg =
      reviews.length > 0
        ? (
            reviews.reduce((s, r) => s + Number(r.overallRating || 0), 0) / reviews.length
          ).toFixed(1)
        : "0.0";
    const topPerformers = reviews.filter((r) => Number(r.overallRating || 0) >= 4.5).length;
    const incrementCount = reviews.filter((r) =>
      ["Annual Increment", "Promotion"].includes(r.recommendation)
    ).length;
    return { total: reviews.length, avg, topPerformers, incrementCount };
  }, [reviews]);

  const handleCreateReview = async () => {
    if (!formData.membershipId) {
      toast({ title: "Please select a staff member.", variant: "danger" });
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch("/api/attendance/staff/performance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed to save appraisal");
      toast({ title: "Performance appraisal saved!", variant: "success" });
      setIsModalOpen(false);
      setFormData((prev) => ({ ...prev, goals: "", feedback: "" }));
      await loadPerformance();
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not save appraisal",
        variant: "danger",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteReview = async (id: string) => {
    try {
      const res = await fetch(
        `/api/attendance/staff/performance/${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Appraisal deleted", variant: "info" });
      await loadPerformance();
    } catch {
      toast({ title: "Could not delete appraisal", variant: "danger" });
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title={isTeacher ? "My Performance Appraisals" : "Faculty Appraisals & Performance Management"}
        subtitle={
          isTeacher
            ? "View your competency ratings, Principal feedback, and annual appraisal history."
            : "Competency evaluations, curriculum delivery ratings, and increment recommendations."
        }
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
            <Star className="h-3.5 w-3.5" /> {stats.total} Appraisals Recorded
          </span>
        }
        actions={
          !isTeacher ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsModalOpen(true)}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              New Appraisal
            </Button>
          ) : undefined
        }
      />

      <StaffNav />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-bold uppercase text-slate-500">Total Appraisals</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{stats.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-bold uppercase text-slate-500">School Average Rating</p>
            <p className="text-2xl font-bold text-amber-600 mt-1 flex items-center gap-1">
              {stats.avg} <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-bold uppercase text-slate-500">Top Performers (4.5+)</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1 flex items-center gap-1.5">
              <Award className="h-5 w-5" /> {stats.topPerformers}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-bold uppercase text-slate-500">
              Increment / Promotion
            </p>
            <p className="text-2xl font-bold text-blue-600 mt-1 flex items-center gap-1.5">
              <TrendingUp className="h-5 w-5" /> {stats.incrementCount}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search staff or recommendation..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-3 py-2 text-xs"
          />
        </div>

        <select
          value={selectedCycle}
          onChange={(e) => setSelectedCycle(e.target.value)}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-medium"
        >
          {CYCLES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Appraisal Cards */}
      {isLoading ? (
        <Card className="p-10 text-center text-xs text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
          Loading appraisals from backend...
        </Card>
      ) : filteredReviews.length === 0 ? (
        <Card className="p-10 text-center text-xs text-slate-500">
          No performance appraisals found. Click &quot;New Appraisal&quot; to evaluate a faculty
          member.
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredReviews.map((rev) => (
            <Card key={rev.id} className="border-slate-200 dark:border-slate-800">
              <CardContent className="p-5 space-y-3 text-xs">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {rev.avatarUrl ? (
                      <img
                        src={rev.avatarUrl}
                        alt={rev.employeeName}
                        className="w-10 h-10 rounded-full object-cover border"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-blue-600/10 text-blue-700 flex items-center justify-center font-bold border border-blue-200">
                        {rev.employeeName.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <p className="font-bold text-sm text-slate-900 dark:text-white">
                        {rev.employeeName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {rev.employeeId} • {rev.designation}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 font-bold text-amber-700 dark:text-amber-400">
                      <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                      {rev.overallRating} / 5
                    </span>
                    {!isTeacher && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteReview(rev.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        title="Delete appraisal"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 p-2 text-center">
                    <p className="text-[10px] text-slate-500">Teaching</p>
                    <p className="font-bold">{rev.teachingEffectivenessScore}/5</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 p-2 text-center">
                    <p className="text-[10px] text-slate-500">Curriculum</p>
                    <p className="font-bold">{rev.curriculumCompletionScore}/5</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 p-2 text-center">
                    <p className="text-[10px] text-slate-500">Engagement</p>
                    <p className="font-bold">{rev.studentEngagementScore}/5</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 p-2 text-center">
                    <p className="text-[10px] text-slate-500">Punctuality</p>
                    <p className="font-bold">{rev.punctualityScore}/5</p>
                  </div>
                </div>

                {rev.managerFeedback && (
                  <p className="text-slate-600 dark:text-slate-300 bg-slate-50/60 dark:bg-slate-900/40 p-2.5 rounded-lg">
                    <strong className="text-slate-800 dark:text-slate-200">Feedback:</strong>{" "}
                    {rev.managerFeedback}
                  </p>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-700 dark:text-blue-400 font-bold text-[11px]">
                    {rev.recommendation}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {rev.cycle} • {rev.reviewDate}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* New Appraisal Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Create Faculty Appraisal"
      >
        <div className="space-y-4">
          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Staff Member *
              </label>
              <select
                value={formData.membershipId}
                onChange={(e) => setFormData({ ...formData, membershipId: e.target.value })}
                className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {staffList.map((s) => (
                  <option key={s.membershipId} value={s.membershipId}>
                    {s.name} ({s.employeeId} - {s.designation})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Appraisal Cycle
              </label>
              <select
                value={formData.cycle}
                onChange={(e) => setFormData({ ...formData, cycle: e.target.value })}
                className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {CYCLES.filter((c) => c !== "All Cycles").map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  Competency Star Ratings (Click 1–5 Stars)
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 font-bold text-amber-700 dark:text-amber-400">
                  <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                  Overall:{" "}
                  {(
                    (formData.teachingEffectivenessScore +
                      formData.curriculumCompletionScore +
                      formData.studentEngagementScore +
                      formData.punctualityScore) /
                    4
                  ).toFixed(1)}{" "}
                  / 5
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  { key: "teachingEffectivenessScore", label: "Teaching Effectiveness" },
                  { key: "curriculumCompletionScore", label: "Curriculum Completion" },
                  { key: "studentEngagementScore", label: "Student Engagement" },
                  { key: "punctualityScore", label: "Punctuality & Discipline" },
                ].map((f) => {
                  const val = formData[f.key as keyof typeof formData] as number;
                  return (
                    <div
                      key={f.key}
                      className="rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2.5"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-semibold text-slate-700 dark:text-slate-300 text-[11px]">
                          {f.label}
                        </span>
                        <span className="font-bold text-amber-600 text-[11px]">{val}/5</span>
                      </div>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() =>
                              setFormData({
                                ...formData,
                                [f.key]: star,
                              })
                            }
                            className="p-0.5 rounded hover:scale-110 transition-transform"
                            title={`Rate ${star} out of 5`}
                          >
                            <Star
                              className={`h-5 w-5 ${
                                star <= val
                                  ? "fill-amber-400 text-amber-500"
                                  : "text-slate-300 dark:text-slate-700"
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Recommendation
              </label>
              <select
                value={formData.recommendation}
                onChange={(e) => setFormData({ ...formData, recommendation: e.target.value })}
                className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="Annual Increment">Annual Increment</option>
                <option value="Promotion">Promotion</option>
                <option value="Confirmed">Confirmed</option>
                <option value="Performance Improvement Plan">
                  Performance Improvement Plan
                </option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Goals Achieved
              </label>
              <input
                type="text"
                value={formData.goals}
                onChange={(e) => setFormData({ ...formData, goals: e.target.value })}
                placeholder="e.g. 100% syllabus completed & robotics lab setup"
                className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Principal / Admin Feedback
              </label>
              <textarea
                rows={3}
                value={formData.feedback}
                onChange={(e) => setFormData({ ...formData, feedback: e.target.value })}
                placeholder="Evaluation remarks..."
                className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={isSaving}
              onClick={() => void handleCreateReview()}
            >
              Save Appraisal
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
