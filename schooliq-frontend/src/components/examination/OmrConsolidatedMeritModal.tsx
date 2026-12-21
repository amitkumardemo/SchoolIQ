"use client";

import React, { useMemo, useState } from "react";
import {
  Award,
  CheckCircle2,
  Download,
  Loader2,
  Medal,
  Search,
  Trophy,
  Users,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { AnimatedDownloadButton } from "@/components/ui/AnimatedDownloadButton";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import {
  apiComputeConsolidatedMerit,
  type ConsolidatedMeritResponseDto,
} from "@/services/examinationsApiService";

interface ExamOptionItem {
  id: string;
  title: string;
  status: string;
  className?: string | null;
}

interface OmrConsolidatedMeritModalProps {
  isOpen: boolean;
  onClose: () => void;
  exams: ExamOptionItem[];
  defaultExamId?: string;
  onPublished?: () => void;
}

export const OmrConsolidatedMeritModal: React.FC<OmrConsolidatedMeritModalProps> = ({
  isOpen,
  onClose,
  exams,
  defaultExamId,
  onPublished,
}) => {
  const toast = useToast();
  const [selectedExamIds, setSelectedExamIds] = useState<string[]>(() => {
    const publishedIds = exams
      .filter((e) => ["PUBLISHED", "COMPLETED"].includes(e.status))
      .map((e) => e.id);
    if (publishedIds.length > 0) return publishedIds;
    return defaultExamId ? [defaultExamId] : exams.map((e) => e.id);
  });
  const [loading, setLoading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [meritData, setMeritData] = useState<ConsolidatedMeritResponseDto | null>(null);
  const [activeTab, setActiveTab] = useState<"top3" | "leaderboard">("top3");
  const [classFilter, setClassFilter] = useState("ALL");
  const [schoolFilter, setSchoolFilter] = useState("ALL");
  const [genderFilter, setGenderFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const toggleExamId = (id: string) => {
    setSelectedExamIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCalculate = async (publish = false) => {
    if (selectedExamIds.length === 0) {
      toast.warning("Select at least one examination to calculate results.");
      return;
    }
    if (publish) setPublishing(true);
    else setLoading(true);

    const res = await apiComputeConsolidatedMerit({
      examIds: selectedExamIds,
      publish,
    });

    setLoading(false);
    setPublishing(false);

    if (!res.success || !res.data) {
      toast.error(res.error || "Failed to compute consolidated merit results.");
      return;
    }

    setMeritData(res.data);
    if (publish) {
      toast.success(
        `Published ${res.data.publishedCount} consolidated student result(s) across ${res.data.examCount} exam(s)!`
      );
      onPublished?.();
    } else {
      toast.success(
        `Evaluated ${res.data.totalStudents} student(s) across ${res.data.classSummaries.length} class(es)!`
      );
    }
  };

  const filteredStudents = useMemo(() => {
    const list = meritData?.students || [];
    const q = searchQuery.trim().toLowerCase();
    return list.filter((s) => {
      if (classFilter !== "ALL" && s.className !== classFilter) return false;
      if (schoolFilter !== "ALL" && s.schoolName !== schoolFilter) return false;
      if (genderFilter !== "ALL" && s.gender !== genderFilter) return false;
      if (!q) return true;
      return (
        s.studentName.toLowerCase().includes(q) ||
        s.admissionNo.toLowerCase().includes(q) ||
        s.rollNo.toLowerCase().includes(q) ||
        s.schoolName.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q)
      );
    });
  }, [meritData, classFilter, schoolFilter, genderFilter, searchQuery]);

  const handleExportCsv = () => {
    if (!meritData || filteredStudents.length === 0) return;
    const headers = [
      "Overall Rank",
      "Class Rank",
      "Student Name",
      "Class",
      "Section",
      "School",
      "Gender",
      "Roll No",
      "Admission No",
      "Exam",
      "Paper Set",
      "Correct",
      "Incorrect",
      "Blank",
      "Obtained Marks",
      "Max Marks",
      "Percentage",
      "Result",
    ];
    const lines = [headers.join(",")];
    for (const s of filteredStudents) {
      lines.push(
        [
          s.overallRank,
          s.classRank,
          s.studentName,
          s.className,
          s.sectionName,
          s.schoolName,
          s.gender,
          s.rollNo,
          s.admissionNo,
          s.examTitle,
          s.paperSetCode,
          s.correctCount,
          s.incorrectCount,
          s.unansweredCount,
          s.obtainedMarks,
          s.maxMarks,
          `${s.percentage}%`,
          s.isPassed ? "PASS" : "NEEDS_WORK",
        ]
          .map((v) => `"${String(v ?? "").replaceAll('"', '""')}"`)
          .join(",")
      );
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `consolidated_merit_${meritData.totalStudents}_students.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const podiumColors = [
    {
      ring: "border-amber-400 dark:border-amber-500/60 bg-gradient-to-br from-amber-50 to-yellow-100/80 dark:from-amber-500/20 dark:to-yellow-500/10",
      badge: "bg-amber-500 text-white",
      label: "1st Place · Gold",
    },
    {
      ring: "border-slate-300 dark:border-slate-500/60 bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-600/20 dark:to-slate-500/10",
      badge: "bg-slate-600 text-white",
      label: "2nd Place · Silver",
    },
    {
      ring: "border-orange-300 dark:border-orange-500/50 bg-gradient-to-br from-orange-50 to-amber-50/70 dark:from-orange-500/15 dark:to-amber-500/10",
      badge: "bg-orange-600 text-white",
      label: "3rd Place · Bronze",
    },
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      title="Consolidated Result & Top-3 Merit Hub"
      description="Combine all class-level exams to compute Class-Wise Top 3 winners and Final Overall Top 3 winners across all uploaded OMR sheets."
    >
      <div className="space-y-4">
        {/* Multi-Exam Selector */}
        <div className="rounded-xl border border-slate-200 dark:border-[#253456] bg-slate-50/80 dark:bg-[#0B1222] p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
              Select Examinations ({selectedExamIds.length} / {exams.length})
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedExamIds(exams.map((e) => e.id))}
                className="text-[11px] font-semibold text-blue-600 dark:text-sky-400 hover:underline cursor-pointer"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={() => setSelectedExamIds([])}
                className="text-[11px] font-semibold text-slate-500 hover:underline cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
            {exams.map((ex) => {
              const checked = selectedExamIds.includes(ex.id);
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => toggleExamId(ex.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                    checked
                      ? "border-blue-500 bg-blue-50 dark:bg-blue-500/20 text-blue-800 dark:text-sky-200"
                      : "border-slate-200 dark:border-[#253456] bg-white dark:bg-[#111B30] text-slate-600 dark:text-slate-300"
                  }`}
                >
                  <CheckCircle2
                    className={`h-3 w-3 ${checked ? "text-blue-600 dark:text-sky-400" : "opacity-30"}`}
                  />
                  <span className="truncate max-w-[210px]">{ex.title}</span>
                  {ex.className ? (
                    <span className="rounded bg-slate-200/70 dark:bg-[#1B2B4A] px-1 text-[10px]">
                      {ex.className}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Each student is graded strictly against their own Exam&apos;s Answer Key &amp; Paper Set.
            </span>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={loading || publishing || selectedExamIds.length === 0}
              onClick={() => void handleCalculate(false)}
              leftIcon={
                loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trophy className="h-3.5 w-3.5" />
              }
            >
              {loading ? "Calculating Merit..." : "Calculate Consolidated Top 3"}
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 text-xs text-slate-500 dark:text-slate-400 gap-2">
            <Loader2 className="h-6 w-6 animate-spin text-blue-600 dark:text-sky-400" />
            Evaluating processed OMR sheets across selected classes &amp; computing rankings...
          </div>
        ) : meritData ? (
          <>
            {/* Overview Metrics */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              <div className="rounded-xl border border-slate-200 dark:border-[#253456] bg-slate-50 dark:bg-[#182542] p-2.5">
                <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">Total Graded</div>
                <div className="text-lg font-extrabold text-slate-900 dark:text-slate-100">{meritData.totalStudents}</div>
              </div>
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 p-2.5">
                <div className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">Passed</div>
                <div className="text-lg font-extrabold text-emerald-800 dark:text-emerald-200">{meritData.passedCount}</div>
              </div>
              <div className="rounded-xl border border-blue-200 dark:border-sky-500/30 bg-blue-50 dark:bg-sky-500/15 p-2.5">
                <div className="text-[10px] font-bold uppercase text-blue-700 dark:text-sky-300">Overall Avg</div>
                <div className="text-lg font-extrabold text-blue-800 dark:text-sky-200">{meritData.avgPct}%</div>
              </div>
              <div className="rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50 dark:bg-indigo-500/15 p-2.5">
                <div className="text-[10px] font-bold uppercase text-indigo-700 dark:text-indigo-300">Classes</div>
                <div className="text-lg font-extrabold text-indigo-800 dark:text-indigo-200">
                  {meritData.classSummaries.length}
                </div>
              </div>
              <div className="rounded-xl border border-pink-200 dark:border-pink-500/30 bg-pink-50 dark:bg-pink-500/15 p-2.5">
                <div className="text-[10px] font-bold uppercase text-pink-700 dark:text-pink-300">Boys / Girls</div>
                <div className="text-sm font-extrabold text-pink-800 dark:text-pink-200 pt-1">
                  {meritData.boysCount}B / {meritData.girlsCount}G
                </div>
              </div>
            </div>

            {/* Tabs + Publish Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-[#253456] pb-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTab("top3")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                    activeTab === "top3"
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 dark:bg-[#182542] text-slate-700 dark:text-slate-300"
                  }`}
                >
                  <Trophy className="h-3.5 w-3.5" />
                  Final Top 3 &amp; Class Top 3
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("leaderboard")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                    activeTab === "leaderboard"
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 dark:bg-[#182542] text-slate-700 dark:text-slate-300"
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  Full Leaderboard ({meritData.totalStudents})
                </button>
              </div>

              <div className="flex items-center gap-2">
                <AnimatedDownloadButton
                  label="Export CSV"
                  doneLabel="Saved"
                  onClick={handleExportCsv}
                  disabled={filteredStudents.length === 0}
                  title="Export Consolidated Merit CSV"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  disabled={publishing || meritData.totalStudents === 0}
                  onClick={() => void handleCalculate(true)}
                  leftIcon={
                    publishing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Award className="h-3.5 w-3.5" />
                    )
                  }
                >
                  {publishing
                    ? "Publishing All..."
                    : meritData.published
                    ? `Re-Publish (${meritData.publishedCount})`
                    : "Publish All Results"}
                </Button>
              </div>
            </div>

            {activeTab === "top3" ? (
              <div className="space-y-5 max-h-[52vh] overflow-y-auto pr-1">
                {/* 1. Final Overall Top 3 Grand Winners */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                    <Trophy className="h-4 w-4" />
                    Final Overall Top 3 Winners (Across All {meritData.totalStudents} Students)
                  </div>
                  {meritData.overallTop3.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 dark:border-[#253456] p-6 text-center text-xs text-slate-500">
                      No processed OMR results found in the selected exams yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                      {meritData.overallTop3.map((winner, idx) => {
                        const style = podiumColors[idx] || podiumColors[2];
                        return (
                          <div
                            key={winner.pageId}
                            className={`rounded-2xl border p-3.5 shadow-xs space-y-2 ${style.ring}`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${style.badge}`}>
                                #{winner.overallRank} · {style.label}
                              </span>
                              <span className="rounded bg-white/80 dark:bg-[#0B1222] px-2 py-0.5 text-[11px] font-extrabold text-slate-800 dark:text-slate-100">
                                {winner.percentage}%
                              </span>
                            </div>
                            <div>
                              <div className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                                {winner.studentName}
                              </div>
                              <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                                {winner.className} ({winner.sectionName}) · Roll {winner.rollNo}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {winner.schoolName}
                              </div>
                            </div>
                            <div className="flex items-center justify-between border-t border-black/10 dark:border-white/10 pt-2 text-[11px]">
                              <span className="font-bold text-slate-800 dark:text-slate-200">
                                {winner.obtainedMarks} / {winner.maxMarks} Marks
                              </span>
                              <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                                ✓{winner.correctCount} · ✗{winner.incorrectCount}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 2. Class-Wise Top 3 Grid */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-blue-700 dark:text-sky-300">
                    <Medal className="h-4 w-4" />
                    Class-Wise Top 3 ({meritData.classSummaries.length} Classes)
                  </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                    {meritData.classSummaries.map((cls) => (
                      <div
                        key={cls.className}
                        className="rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#253456] pb-1.5">
                          <div>
                            <div className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                              {cls.className}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">
                              {cls.totalStudents} Students · Avg {cls.avgPct}%
                            </div>
                          </div>
                          <span className="rounded-full bg-blue-50 dark:bg-blue-500/15 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:text-sky-300">
                            Top {cls.classTop3.length}
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {cls.classTop3.map((st, idx) => (
                            <div
                              key={st.pageId}
                              className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-[#111B30] px-2.5 py-1.5 text-[11px]"
                            >
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 dark:text-slate-100 truncate">
                                  <span className="mr-1 text-amber-600 dark:text-amber-400">
                                    #{st.classRank || idx + 1}
                                  </span>
                                  {st.studentName}
                                </div>
                                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                  {st.schoolName} · Roll {st.rollNo}
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="font-extrabold text-slate-900 dark:text-slate-100">
                                  {st.percentage}%
                                </div>
                                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                  {st.obtainedMarks}/{st.maxMarks}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Name, Roll, School..."
                      className="h-9 w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] pl-8 pr-2 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <Select
                    value={classFilter}
                    onChange={(e) => setClassFilter(e.target.value)}
                    options={[
                      { value: "ALL", label: "All Classes" },
                      ...meritData.classSummaries.map((c) => ({
                        value: c.className,
                        label: c.className,
                      })),
                    ]}
                  />
                  <Select
                    value={schoolFilter}
                    onChange={(e) => setSchoolFilter(e.target.value)}
                    options={[
                      { value: "ALL", label: "All Schools" },
                      ...meritData.schools.map((sc) => ({ value: sc, label: sc })),
                    ]}
                  />
                  <Select
                    value={genderFilter}
                    onChange={(e) => setGenderFilter(e.target.value)}
                    options={[
                      { value: "ALL", label: "Boys & Girls" },
                      { value: "BOY", label: "Boys Only" },
                      { value: "GIRL", label: "Girls Only" },
                    ]}
                  />
                </div>

                <div className="max-h-[42vh] overflow-auto rounded-xl border border-slate-200 dark:border-[#253456]">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-slate-50 dark:bg-[#182542] text-[10px] font-bold uppercase text-slate-500 dark:text-slate-300">
                      <tr>
                        <th className="p-2.5">Overall</th>
                        <th className="p-2.5">Class Rank</th>
                        <th className="p-2.5">Student</th>
                        <th className="p-2.5">Class</th>
                        <th className="p-2.5">School</th>
                        <th className="p-2.5">Score</th>
                        <th className="p-2.5">Accuracy</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#253456]">
                      {filteredStudents.slice(0, 500).map((st) => (
                        <tr key={st.pageId} className="hover:bg-slate-50 dark:hover:bg-[#182542]/60">
                          <td className="p-2.5 font-extrabold text-amber-700 dark:text-amber-300">
                            #{st.overallRank}
                          </td>
                          <td className="p-2.5 font-bold text-blue-700 dark:text-sky-300">
                            #{st.classRank}
                          </td>
                          <td className="p-2.5">
                            <div className="font-bold text-slate-900 dark:text-slate-100">
                              {st.studentName}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">
                              Roll {st.rollNo} · {st.admissionNo} · {st.gender}
                            </div>
                          </td>
                          <td className="p-2.5 text-slate-700 dark:text-slate-300">
                            {st.className} ({st.sectionName})
                          </td>
                          <td className="p-2.5 text-slate-600 dark:text-slate-400 truncate max-w-[160px]">
                            {st.schoolName}
                          </td>
                          <td className="p-2.5 font-bold text-slate-900 dark:text-slate-100">
                            {st.obtainedMarks} / {st.maxMarks} ({st.percentage}%)
                          </td>
                          <td className="p-2.5 text-[11px]">
                            <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                              ✓{st.correctCount}
                            </span>{" "}
                            <span className="text-rose-600 dark:text-rose-400">
                              ✗{st.incorrectCount}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        ) : null}
      </div>
    </Modal>
  );
};
