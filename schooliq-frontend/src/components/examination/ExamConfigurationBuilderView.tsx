"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BarChart2,
  Bold,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Eye,
  FileText,
  Home,
  Italic,
  List,
  Plus,
  QrCode,
  Rocket,
  Save,
  Settings,
  SlidersHorizontal,
  Trash2,
  Trophy,
  Underline,
  User,
} from "lucide-react";
import { getActiveAuthSession } from "@/services/masterAdminStore";
import { useToast } from "@/components/ui/Toast";

type AssessmentTile = {
  code: string;
  label: string;
  marks: number;
  termKey: "TERM_1" | "TERM_2" | "ANNUAL";
};

type SubjectRow = {
  id: string;
  name: string;
  maxMarks: number;
  passMarks: number;
  type: "SCHOLASTIC" | "THEORY_PRACTICAL" | "GRADE_ONLY";
};

type GradeRow = {
  id: string;
  grade: string;
  minPercent: number;
  maxPercent: number;
  gradePoint: number;
  isPass: boolean;
};

type AcademicSessionOption = {
  id: string;
  name: string;
  isCurrent?: boolean;
};

const DEFAULT_TILES: AssessmentTile[] = [
  { code: "FA1", label: "FA-1", marks: 20, termKey: "TERM_1" },
  { code: "FA2", label: "FA-2", marks: 20, termKey: "TERM_1" },
  { code: "FA3", label: "FA-3", marks: 20, termKey: "TERM_2" },
  { code: "FA4", label: "FA-4", marks: 20, termKey: "TERM_2" },
  { code: "SA1", label: "SA-1", marks: 80, termKey: "TERM_1" },
  { code: "SA2", label: "SA-2", marks: 80, termKey: "TERM_2" },
  { code: "ANNUAL", label: "Annual Exam", marks: 80, termKey: "ANNUAL" },
  { code: "UT1", label: "Unit Test", marks: 20, termKey: "TERM_1" },
];

const DEFAULT_SUBJECTS: SubjectRow[] = [
  { id: "sub-eng", name: "English", maxMarks: 100, passMarks: 33, type: "SCHOLASTIC" },
  { id: "sub-math", name: "Mathematics", maxMarks: 100, passMarks: 33, type: "SCHOLASTIC" },
  { id: "sub-hin", name: "Hindi", maxMarks: 100, passMarks: 33, type: "SCHOLASTIC" },
  { id: "sub-sci", name: "Science", maxMarks: 100, passMarks: 33, type: "SCHOLASTIC" },
  { id: "sub-sst", name: "Social Science", maxMarks: 100, passMarks: 33, type: "SCHOLASTIC" },
];

const DEFAULT_GRADES: GradeRow[] = [
  { id: "g-ap", grade: "A+", minPercent: 90, maxPercent: 100, gradePoint: 10, isPass: true },
  { id: "g-a", grade: "A", minPercent: 80, maxPercent: 89, gradePoint: 9, isPass: true },
  { id: "g-bp", grade: "B+", minPercent: 70, maxPercent: 79, gradePoint: 8, isPass: true },
  { id: "g-b", grade: "B", minPercent: 60, maxPercent: 69, gradePoint: 7, isPass: true },
  { id: "g-c", grade: "C", minPercent: 45, maxPercent: 59, gradePoint: 6, isPass: true },
  { id: "g-d", grade: "D", minPercent: 33, maxPercent: 44, gradePoint: 4, isPass: true },
  { id: "g-e", grade: "E", minPercent: 0, maxPercent: 32, gradePoint: 0, isPass: false },
];

const STEP_ITEMS = [
  { step: 1, label: "Basic Details" },
  { step: 2, label: "Assessment Pattern" },
  { step: 3, label: "Subjects & Marks" },
  { step: 4, label: "Grading System" },
  { step: 5, label: "Review & Save" },
];

function addDays(dateStr: string, offset: number): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  d.setDate(d.getDate() + offset);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

export const ExamConfigurationBuilderView: React.FC = () => {
  const { success: showSuccess, error: showError } = useToast();
  const [activeStep, setActiveStep] = useState(1);
  const [previewSide, setPreviewSide] = useState<"FRONT" | "BACK">("FRONT");
  const [savingMode, setSavingMode] = useState<"DRAFT" | "ACTIVE" | null>(null);
  const [statusLabel, setStatusLabel] = useState("Ready to Save");

  const sectionRefs = useRef<Record<number, HTMLDivElement | null>>({});

  // School branding from active session (zero hardcoded school identity)
  const [schoolName, setSchoolName] = useState("Your School");
  const [schoolAddress, setSchoolAddress] = useState("Official Examination Wing");
  const [schoolLogo, setSchoolLogo] = useState<string | null>(null);
  const [sessions, setSessions] = useState<AcademicSessionOption[]>([]);

  // Step 1: Basic Details
  const [academicSessionId, setAcademicSessionId] = useState("");
  const [academicSessionLabel, setAcademicSessionLabel] = useState("2026 - 27");
  const [examName, setExamName] = useState("FA-1");
  const [examCode, setExamCode] = useState("FA1-26");
  const [examCategory, setExamCategory] = useState("Formative Assessment");
  const [applicableClasses, setApplicableClasses] = useState("Class 1 – 12");
  const [sectionsLabel, setSectionsLabel] = useState("A, B, C");
  const [startDate, setStartDate] = useState("2027-01-15");
  const [endDate, setEndDate] = useState("2027-01-20");
  const [examDuration, setExamDuration] = useState("2 Hours");
  const [instructions, setInstructions] = useState(
    "All students must bring their admit card and stationery. Reach the examination hall 15 minutes before reporting time."
  );

  // Step 2: Assessment Pattern
  const [tiles, setTiles] = useState<AssessmentTile[]>(DEFAULT_TILES);
  const [selectedTileCode, setSelectedTileCode] = useState("FA1");
  const [showCustomExamInput, setShowCustomExamInput] = useState(false);
  const [customExamLabel, setCustomExamLabel] = useState("");
  const [customExamMarks, setCustomExamMarks] = useState(25);

  // Step 3: Subjects & Marks
  const [subjects, setSubjects] = useState<SubjectRow[]>(DEFAULT_SUBJECTS);

  // Step 4: Grading System
  const [enableGrading, setEnableGrading] = useState(true);
  const [boardPreset, setBoardPreset] = useState("CBSE");
  const [grades, setGrades] = useState<GradeRow[]>(DEFAULT_GRADES);

  // Step 5: Advanced Settings
  const [graceMarksEnabled, setGraceMarksEnabled] = useState(true);
  const [allowRevaluation, setAllowRevaluation] = useState(true);
  const [attendanceRequired, setAttendanceRequired] = useState(true);
  const [enableRank, setEnableRank] = useState(true);
  const [resultCalcType, setResultCalcType] = useState("Best of All");
  const [roundingMethod, setRoundingMethod] = useState<"ROUND_HALF_UP" | "CEIL" | "FLOOR" | "NONE">("ROUND_HALF_UP");

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const s = getActiveAuthSession();
      if (s?.tenant?.name) setSchoolName(s.tenant.name);
      const logoUrl = (s?.tenant as { branding?: { logoUrl?: string } } | undefined)?.branding?.logoUrl;
      if (logoUrl) setSchoolLogo(logoUrl);
      if (s?.tenant?.city) {
        setSchoolAddress(
          [s.tenant.city, s.tenant.state].filter(Boolean).join(", ") || "Official Examination Wing"
        );
      }
    });

    // Load real academic sessions from existing examinations context API
    fetch("/api/examinations/context", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const list: AcademicSessionOption[] = Array.isArray(data?.sessions)
          ? data.sessions
          : Array.isArray(data?.academicSessions)
            ? data.academicSessions
            : [];
        if (list.length > 0) {
          setSessions(list);
          const current = list.find((x) => x.isCurrent) || list[0];
          setAcademicSessionId(current.id);
          setAcademicSessionLabel(current.name);
        }
      })
      .catch(() => {
        // Keep UI usable even if session endpoint is offline
      });
    return () => cancelAnimationFrame(raf);
  }, []);

  const totalMarks = useMemo(
    () =>
      subjects.reduce(
        (sum, s) => (s.type === "GRADE_ONLY" ? sum : sum + (Number(s.maxMarks) || 0)),
        0
      ),
    [subjects]
  );

  const selectedTile = tiles.find((t) => t.code === selectedTileCode) || tiles[0];

  const handleStepClick = (step: number) => {
    setActiveStep(step);
    const el = sectionRefs.current[step];
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const handleSelectTile = (tile: AssessmentTile) => {
    setSelectedTileCode(tile.code);
    setExamName(tile.label);
    const yearSuffix = new Date().getFullYear().toString().slice(-2);
    setExamCode(`${tile.code}-${yearSuffix}`);
    setActiveStep(2);
  };

  const handleAddCustomExamType = () => {
    const label = customExamLabel.trim();
    if (!label) return;
    const code = label.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 8) || `EX${tiles.length + 1}`;
    const newTile: AssessmentTile = {
      code,
      label,
      marks: Math.max(1, Number(customExamMarks) || 20),
      termKey: "TERM_1",
    };
    setTiles((prev) => [...prev, newTile]);
    handleSelectTile(newTile);
    setCustomExamLabel("");
    setShowCustomExamInput(false);
  };

  const handleAddSubject = () => {
    setSubjects((prev) => [
      ...prev,
      {
        id: `sub-${Date.now()}`,
        name: "New Subject",
        maxMarks: 100,
        passMarks: 33,
        type: "SCHOLASTIC",
      },
    ]);
  };

  const handleAddGrade = () => {
    setGrades((prev) => [
      ...prev,
      {
        id: `g-${Date.now()}`,
        grade: "C+",
        minPercent: 50,
        maxPercent: 59,
        gradePoint: 5,
        isPass: true,
      },
    ]);
  };

  const handlePresetChange = async (preset: string) => {
    setBoardPreset(preset);
    if (preset === "CUSTOM") return;
    try {
      const res = await fetch("/api/report-card/presets/grading", {
        credentials: "include",
      });
      if (!res.ok) return;
      const presets = await res.json();
      const list = presets?.[preset];
      if (Array.isArray(list) && list.length > 0) {
        setGrades(
          list.map((g: { grade: string; minPercent: number; maxPercent: number; gradePoint?: number; isPass?: boolean }, i: number) => ({
            id: `preset-${preset}-${i}`,
            grade: g.grade,
            minPercent: Number(g.minPercent),
            maxPercent: Number(g.maxPercent),
            gradePoint: Number(g.gradePoint ?? 0),
            isPass: Boolean(g.isPass),
          }))
        );
      }
    } catch {
      // ignore
    }
  };

  const handleSave = async (mode: "DRAFT" | "ACTIVE") => {
    if (!academicSessionId) {
      showError("Please select an active Academic Session first.");
      return;
    }
    setSavingMode(mode);
    try {
      let gradingSchemeId: string | null = null;
      if (enableGrading && grades.length > 0) {
        const gsRes = await fetch("/api/report-card/grading-schemes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            academicSessionId,
            name: `${examName} ${boardPreset} Grading`,
            boardPreset,
            passingPercent: 33,
            roundingMode: roundingMethod,
            graceMarksMax: graceMarksEnabled ? 5 : 0,
            isDefault: mode === "ACTIVE",
            slabs: grades.map((g, idx) => ({
              grade: g.grade,
              minPercent: Number(g.minPercent),
              maxPercent: Number(g.maxPercent),
              gradePoint: Number(g.gradePoint),
              isPass: g.isPass,
              orderIndex: idx + 1,
            })),
          }),
        });
        if (gsRes.ok) {
          const gsData = await gsRes.json();
          gradingSchemeId = gsData?.id || null;
        }
      }

      const patRes = await fetch("/api/report-card/patterns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          academicSessionId,
          gradingSchemeId,
          name: `${examName} (${academicSessionLabel})`,
          code: examCode || `EX-${Date.now()}`,
          boardPreset,
          description: instructions,
          termStructure: [
            {
              key: selectedTile.termKey,
              label: examCategory,
              weightPercent: 100,
              assessments: [selectedTile],
              resultCalcType,
              allowRevaluation,
              attendanceRequired,
              enableRank,
            },
          ],
          rules: subjects.map((s, idx) => ({
            assessmentCode: selectedTile.code,
            assessmentLabel: s.name,
            termKey: selectedTile.termKey,
            subjectKind: s.type,
            maxMarks: Number(s.maxMarks),
            passingMarks: Number(s.passMarks),
            weightPercent: 100,
            orderIndex: idx + 1,
          })),
        }),
      });

      if (!patRes.ok) {
        const err = await patRes.json().catch(() => ({}));
        throw new Error(err?.message || "Failed to save assessment pattern.");
      }

      const createdPattern = await patRes.json();

      if (mode === "ACTIVE" && createdPattern?.id) {
        await fetch(`/api/report-card/patterns/${createdPattern.id}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ status: "ACTIVE" }),
        });

        await fetch("/api/report-card/exam-cycles", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            academicSessionId,
            patternId: createdPattern.id,
            code: examCode || selectedTile.code,
            name: examName,
            category: selectedTile.termKey,
            termKey: selectedTile.termKey,
            startDate,
            endDate,
            weightPercent: 100,
            instructions,
          }),
        }).catch(() => null);
      }

      setStatusLabel(mode === "ACTIVE" ? "Active & Saved" : "Saved as Draft");
      showSuccess(
        mode === "ACTIVE"
          ? `Configuration activated for ${examName}!`
          : `Draft saved for ${examName}.`
      );
    } catch (err) {
      showError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSavingMode(null);
    }
  };

  return (
    <div className="min-h-screen space-y-5 pb-10">
      {/* Page Header & Breadcrumb */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-lg shadow-blue-600/20">
            <Settings className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
              Exam Configuration – Dynamic Builder
            </h1>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Configure your school&apos;s examination policy, grading and assessment pattern
            </p>
          </div>
        </div>

        <nav className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
          <Link href="/" className="hover:text-blue-600 flex items-center gap-1">
            <Home className="h-3.5 w-3.5" />
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          <Link href="/examination/examinations" className="hover:text-blue-600">
            Examination
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          <span className="text-blue-700 dark:text-blue-400">Exam Configuration</span>
        </nav>
      </div>

      {/* 5-Step Progress Stepper */}
      <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-4 shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
        <div className="flex items-center justify-between gap-2 overflow-x-auto">
          {STEP_ITEMS.map((item, index) => {
            const isActive = activeStep === item.step;
            const isDone = activeStep > item.step;
            return (
              <React.Fragment key={item.step}>
                <button
                  type="button"
                  onClick={() => handleStepClick(item.step)}
                  className="no-btn-anim flex min-w-[115px] flex-col items-center gap-1.5 text-center transition"
                >
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition ${
                      isActive
                        ? "bg-blue-600 text-white shadow-md shadow-blue-600/30 ring-4 ring-blue-100 dark:ring-blue-500/20"
                        : isDone
                          ? "bg-emerald-500 text-white"
                          : "border border-slate-300 bg-white text-slate-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {isDone ? <Check className="h-3.5 w-3.5" /> : item.step}
                  </span>
                  <span
                    className={`whitespace-nowrap text-[11px] font-bold ${
                      isActive
                        ? "text-blue-700 dark:text-blue-400"
                        : "text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
                {index < STEP_ITEMS.length - 1 && (
                  <div
                    className={`h-[2px] flex-1 min-w-[20px] rounded-full ${
                      activeStep > item.step
                        ? "bg-blue-600"
                        : "bg-slate-200 dark:bg-slate-700"
                    }`}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Main 2-Column Builder + Sticky Live Preview */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
        {/* LEFT COLUMN (7/12) */}
        <div className="space-y-5 xl:col-span-7">
          {/* CARD 1: BASIC DETAILS */}
          <div
            ref={(el) => {
              sectionRefs.current[1] = el;
            }}
            className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-[#243456] dark:bg-[#111B30]"
          >
            <div className="flex items-center gap-2 bg-gradient-to-r from-[#0B5ED7] to-[#1E3A8A] px-5 py-3 text-white">
              <FileText className="h-4 w-4" />
              <h2 className="text-sm font-bold tracking-tight">1. Basic Details</h2>
            </div>

            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  Academic Session <span className="text-rose-500">*</span>
                </label>
                <select
                  value={academicSessionId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setAcademicSessionId(id);
                    const found = sessions.find((s) => s.id === id);
                    if (found) setAcademicSessionLabel(found.name);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 focus:bg-white dark:border-[#2A3B5F] dark:bg-[#0D1628] dark:text-slate-100"
                >
                  {sessions.length === 0 ? (
                    <option value="">2026 - 27</option>
                  ) : (
                    sessions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  Exam Name <span className="text-rose-500">*</span>
                </label>
                <input
                  value={examName}
                  onChange={(e) => setExamName(e.target.value)}
                  placeholder="FA-1"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 focus:bg-white dark:border-[#2A3B5F] dark:bg-[#0D1628] dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  Exam Code
                </label>
                <input
                  value={examCode}
                  onChange={(e) => setExamCode(e.target.value.toUpperCase())}
                  placeholder="FA1-26"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 focus:bg-white dark:border-[#2A3B5F] dark:bg-[#0D1628] dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  Exam Category <span className="text-rose-500">*</span>
                </label>
                <select
                  value={examCategory}
                  onChange={(e) => setExamCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 focus:bg-white dark:border-[#2A3B5F] dark:bg-[#0D1628] dark:text-slate-100"
                >
                  <option>Formative Assessment</option>
                  <option>Summative Assessment</option>
                  <option>Unit Test</option>
                  <option>Half Yearly</option>
                  <option>Annual Examination</option>
                  <option>Pre-Board</option>
                  <option>Practical Examination</option>
                  <option>Custom</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  Applicable Classes <span className="text-rose-500">*</span>
                </label>
                <select
                  value={applicableClasses}
                  onChange={(e) => setApplicableClasses(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 focus:bg-white dark:border-[#2A3B5F] dark:bg-[#0D1628] dark:text-slate-100"
                >
                  <option>Nursery – 12</option>
                  <option>Class 1 – 12</option>
                  <option>Class 1 – 5 (Primary)</option>
                  <option>Class 6 – 8 (Middle)</option>
                  <option>Class 9 – 12 (Senior)</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  Sections <span className="text-rose-500">*</span>
                </label>
                <input
                  value={sectionsLabel}
                  onChange={(e) => setSectionsLabel(e.target.value)}
                  placeholder="A, B, C"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 focus:bg-white dark:border-[#2A3B5F] dark:bg-[#0D1628] dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  Exam Start Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 focus:bg-white dark:border-[#2A3B5F] dark:bg-[#0D1628] dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  Exam End Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 focus:bg-white dark:border-[#2A3B5F] dark:bg-[#0D1628] dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  Exam Duration
                </label>
                <div className="relative">
                  <Clock className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <select
                    value={examDuration}
                    onChange={(e) => setExamDuration(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-8 pr-3 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 focus:bg-white dark:border-[#2A3B5F] dark:bg-[#0D1628] dark:text-slate-100"
                  >
                    <option>1 Hour</option>
                    <option>1.5 Hours</option>
                    <option>2 Hours</option>
                    <option>3 Hours</option>
                  </select>
                </div>
              </div>

              <div className="sm:col-span-3">
                <label className="mb-1.5 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  Instructions for Students
                </label>
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50/60 dark:border-[#2A3B5F] dark:bg-[#0D1628]">
                  <div className="flex items-center gap-3 border-b border-slate-200 px-3 py-1.5 text-slate-500 dark:border-[#2A3B5F]">
                    <Bold className="h-3.5 w-3.5" />
                    <Italic className="h-3.5 w-3.5" />
                    <Underline className="h-3.5 w-3.5" />
                    <List className="h-3.5 w-3.5" />
                    <span className="ml-auto text-[10px] font-semibold text-slate-400">
                      Shown on Admit Card Back
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    className="w-full resize-none bg-transparent px-3 py-2 text-xs font-medium text-slate-700 outline-none dark:text-slate-200"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* ROW 2: ASSESSMENT PATTERN & SUBJECTS/MARKS */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* CARD 2: ASSESSMENT PATTERN */}
            <div
              ref={(el) => {
                sectionRefs.current[2] = el;
              }}
              className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-[#243456] dark:bg-[#111B30]"
            >
              <div className="flex items-center gap-2 bg-gradient-to-r from-[#0B5ED7] to-[#1E3A8A] px-4 py-3 text-white">
                <BarChart2 className="h-4 w-4" />
                <h2 className="text-sm font-bold tracking-tight">2. Assessment Pattern</h2>
              </div>

              <div className="p-4 space-y-3">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
                  {tiles.map((tile) => {
                    const selected = tile.code === selectedTileCode;
                    return (
                      <button
                        key={tile.code}
                        type="button"
                        onClick={() => handleSelectTile(tile)}
                        className={`no-btn-anim relative flex flex-col items-start rounded-xl border p-2.5 text-left transition ${
                          selected
                            ? "border-blue-600 bg-blue-50/80 text-blue-900 shadow-sm dark:bg-blue-500/15 dark:text-blue-200"
                            : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 dark:border-[#2A3B5F] dark:bg-[#0D1628] dark:text-slate-200"
                        }`}
                      >
                        {selected && (
                          <Check className="absolute right-2 top-2 h-3.5 w-3.5 text-blue-600" />
                        )}
                        <span className="text-xs font-extrabold">{tile.label}</span>
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                          {tile.marks} Marks
                        </span>
                      </button>
                    );
                  })}
                </div>

                {showCustomExamInput ? (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      value={customExamLabel}
                      onChange={(e) => setCustomExamLabel(e.target.value)}
                      placeholder="e.g. Pre-Board"
                      className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-blue-500 dark:border-[#2A3B5F] dark:bg-[#0D1628]"
                    />
                    <input
                      type="number"
                      value={customExamMarks}
                      onChange={(e) => setCustomExamMarks(Number(e.target.value))}
                      className="w-16 rounded-lg border border-slate-200 px-2 py-1.5 text-xs outline-none focus:border-blue-500 dark:border-[#2A3B5F] dark:bg-[#0D1628]"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomExamType}
                      className="rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-blue-700"
                    >
                      Add
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      Custom Pattern
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowCustomExamInput(true)}
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-bold text-blue-700 hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Custom Exam Type
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* CARD 3: SUBJECTS & MARKS */}
            <div
              ref={(el) => {
                sectionRefs.current[3] = el;
              }}
              className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-[#243456] dark:bg-[#111B30]"
            >
              <div className="flex items-center gap-2 bg-gradient-to-r from-[#0B5ED7] to-[#1E3A8A] px-4 py-3 text-white">
                <BookOpen className="h-4 w-4" />
                <h2 className="text-sm font-bold tracking-tight">3. Subjects &amp; Marks</h2>
              </div>

              <div className="p-3">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:border-[#243456]">
                        <th className="py-2 pr-2">Subject</th>
                        <th className="py-2 px-1 text-center">Max</th>
                        <th className="py-2 px-1 text-center">Pass</th>
                        <th className="py-2 px-1">Type</th>
                        <th className="py-2 pl-1 text-right"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#243456]">
                      {subjects.map((sub) => (
                        <tr key={sub.id}>
                          <td className="py-1.5 pr-1">
                            <input
                              value={sub.name}
                              onChange={(e) =>
                                setSubjects((prev) =>
                                  prev.map((x) =>
                                    x.id === sub.id ? { ...x, name: e.target.value } : x
                                  )
                                )
                              }
                              className="w-full rounded-md bg-transparent px-1 py-0.5 text-xs font-semibold text-slate-800 outline-none focus:bg-slate-50 dark:text-slate-100 dark:focus:bg-[#0D1628]"
                            />
                          </td>
                          <td className="py-1.5 px-1">
                            <input
                              type="number"
                              value={sub.maxMarks}
                              onChange={(e) =>
                                setSubjects((prev) =>
                                  prev.map((x) =>
                                    x.id === sub.id
                                      ? { ...x, maxMarks: Number(e.target.value) }
                                      : x
                                  )
                                )
                              }
                              className="w-12 rounded-md border border-slate-200 px-1 py-0.5 text-center text-xs font-bold outline-none focus:border-blue-500 dark:border-[#2A3B5F] dark:bg-[#0D1628]"
                            />
                          </td>
                          <td className="py-1.5 px-1">
                            <input
                              type="number"
                              value={sub.passMarks}
                              onChange={(e) =>
                                setSubjects((prev) =>
                                  prev.map((x) =>
                                    x.id === sub.id
                                      ? { ...x, passMarks: Number(e.target.value) }
                                      : x
                                  )
                                )
                              }
                              className="w-12 rounded-md border border-slate-200 px-1 py-0.5 text-center text-xs font-bold outline-none focus:border-blue-500 dark:border-[#2A3B5F] dark:bg-[#0D1628]"
                            />
                          </td>
                          <td className="py-1.5 px-1">
                            <select
                              value={sub.type}
                              onChange={(e) =>
                                setSubjects((prev) =>
                                  prev.map((x) =>
                                    x.id === sub.id
                                      ? { ...x, type: e.target.value as SubjectRow["type"] }
                                      : x
                                  )
                                )
                              }
                              className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold outline-none dark:border-[#2A3B5F] dark:bg-[#0D1628]"
                            >
                              <option value="SCHOLASTIC">Theory</option>
                              <option value="THEORY_PRACTICAL">Th + Pr</option>
                              <option value="GRADE_ONLY">Grade</option>
                            </select>
                          </td>
                          <td className="py-1.5 pl-1 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setSubjects((prev) => prev.filter((x) => x.id !== sub.id))
                              }
                              className="no-btn-anim rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/15"
                              aria-label="Remove subject"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-3 flex justify-center">
                  <button
                    type="button"
                    onClick={handleAddSubject}
                    className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-[11px] font-bold text-blue-700 hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Subject
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* ROW 3: GRADING SYSTEM & ADVANCED SETTINGS */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* CARD 4: GRADING SYSTEM */}
            <div
              ref={(el) => {
                sectionRefs.current[4] = el;
              }}
              className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-[#243456] dark:bg-[#111B30]"
            >
              <div className="flex items-center justify-between bg-gradient-to-r from-[#0B5ED7] to-[#1E3A8A] px-4 py-3 text-white">
                <div className="flex items-center gap-2">
                  <Trophy className="h-4 w-4" />
                  <h2 className="text-sm font-bold tracking-tight">4. Grading System</h2>
                </div>
                <label className="flex cursor-pointer items-center gap-1.5 text-[10px] font-bold">
                  <span>Enable Grading</span>
                  <input
                    type="checkbox"
                    checked={enableGrading}
                    onChange={(e) => setEnableGrading(e.target.checked)}
                    className="h-3.5 w-3.5 accent-emerald-400"
                  />
                </label>
              </div>

              <div className={`p-3 space-y-2.5 ${!enableGrading ? "opacity-50 pointer-events-none" : ""}`}>
                <div className="flex items-center gap-1.5">
                  {(["CBSE", "HBSE", "ICSE", "CUSTOM"] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handlePresetChange(p)}
                      className={`no-btn-anim rounded-full px-2.5 py-0.5 text-[10px] font-bold border transition ${
                        boardPreset === p
                          ? "bg-blue-600 text-white border-blue-600"
                          : "bg-slate-50 text-slate-600 border-slate-200 hover:border-blue-300 dark:bg-[#0D1628] dark:text-slate-300 dark:border-[#2A3B5F]"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>

                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[10px] font-bold uppercase text-slate-400 dark:border-[#243456]">
                      <th className="py-1.5">Grade</th>
                      <th className="py-1.5">Percentage Range</th>
                      <th className="py-1.5 text-center">Points</th>
                      <th className="py-1.5"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#243456]">
                    {grades.slice(0, 5).map((g) => (
                      <tr key={g.id}>
                        <td className="py-1 font-extrabold text-slate-800 dark:text-slate-100">
                          {g.grade}
                        </td>
                        <td className="py-1 font-semibold text-slate-600 dark:text-slate-300">
                          {g.minPercent} – {g.maxPercent}
                        </td>
                        <td className="py-1 text-center font-bold text-slate-800 dark:text-slate-100">
                          {g.gradePoint}
                        </td>
                        <td className="py-1 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setGrades((prev) => prev.filter((x) => x.id !== g.id))
                            }
                            className="no-btn-anim text-rose-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={handleAddGrade}
                    className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Grade
                  </button>
                </div>
              </div>
            </div>

            {/* CARD 5: ADVANCED SETTINGS */}
            <div
              ref={(el) => {
                sectionRefs.current[5] = el;
              }}
              className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-[#243456] dark:bg-[#111B30]"
            >
              <div className="flex items-center gap-2 bg-gradient-to-r from-[#0B5ED7] to-[#1E3A8A] px-4 py-3 text-white">
                <SlidersHorizontal className="h-4 w-4" />
                <h2 className="text-sm font-bold tracking-tight">5. Advanced Settings</h2>
              </div>

              <div className="space-y-4 p-4">
                <div className="grid grid-cols-2 gap-3 text-xs font-bold text-slate-700 dark:text-slate-200">
                  {[
                    { label: "Grace Marks", checked: graceMarksEnabled, set: setGraceMarksEnabled },
                    { label: "Allow Revaluation", checked: allowRevaluation, set: setAllowRevaluation },
                    { label: "Attendance Required", checked: attendanceRequired, set: setAttendanceRequired },
                    { label: "Enable Rank", checked: enableRank, set: setEnableRank },
                  ].map((item) => (
                    <label key={item.label} className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 dark:border-[#243456] dark:bg-[#0D1628]">
                      <span className="text-[11px]">{item.label}</span>
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={(e) => item.set(e.target.checked)}
                        className="h-4 w-4 accent-blue-600"
                      />
                    </label>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[10px] font-bold text-slate-500">
                      Result Calculation Type
                    </label>
                    <select
                      value={resultCalcType}
                      onChange={(e) => setResultCalcType(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-xs font-semibold outline-none dark:border-[#2A3B5F] dark:bg-[#0D1628]"
                    >
                      <option>Best of All</option>
                      <option>Weighted Average</option>
                      <option>Sum of Terms</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-bold text-slate-500">
                      Rounding Method
                    </label>
                    <select
                      value={roundingMethod}
                      onChange={(e) =>
                        setRoundingMethod(
                          e.target.value as "ROUND_HALF_UP" | "CEIL" | "FLOOR" | "NONE"
                        )
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-xs font-semibold outline-none dark:border-[#2A3B5F] dark:bg-[#0D1628]"
                    >
                      <option value="ROUND_HALF_UP">Nearest Integer</option>
                      <option value="CEIL">Ceiling (Round Up)</option>
                      <option value="FLOOR">Floor (Round Down)</option>
                      <option value="NONE">Exact Decimal</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (5/12) — STICKY LIVE PREVIEW & SUMMARY */}
        <div className="space-y-5 xl:sticky xl:top-4 xl:col-span-5">
          {/* LIVE ADMIT CARD PREVIEW */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md dark:border-[#243456] dark:bg-[#111B30]">
            <div className="flex items-center justify-between bg-[#0B1E47] px-4 py-2.5 text-white">
              <div className="flex items-center gap-2 text-xs font-bold">
                <Eye className="h-4 w-4 text-sky-300" />
                Live Preview
              </div>
              <div className="flex rounded-lg bg-white/10 p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setPreviewSide("FRONT")}
                  className={`no-btn-anim rounded-md px-3 py-1 transition ${
                    previewSide === "FRONT"
                      ? "bg-blue-600 text-white shadow"
                      : "text-slate-200 hover:text-white"
                  }`}
                >
                  Front
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewSide("BACK")}
                  className={`no-btn-anim rounded-md px-3 py-1 transition ${
                    previewSide === "BACK"
                      ? "bg-blue-600 text-white shadow"
                      : "text-slate-200 hover:text-white"
                  }`}
                >
                  Back
                </button>
              </div>
            </div>

            <div className="bg-slate-100/80 p-3 dark:bg-[#0B1324]">
              <div className="relative overflow-hidden rounded-xl border-2 border-[#0B1E47] bg-white p-4 text-slate-900 shadow-lg">
                {/* Decorative corner ribbons */}
                <div className="pointer-events-none absolute -left-8 -top-8 h-16 w-28 -rotate-45 bg-[#0B1E47]" />
                <div className="pointer-events-none absolute -right-8 -top-8 h-16 w-28 rotate-45 bg-[#0B1E47]" />
                <div className="pointer-events-none absolute -bottom-8 -left-8 h-16 w-28 rotate-45 bg-[#D4AF37]/80" />
                <div className="pointer-events-none absolute -bottom-8 -right-8 h-16 w-28 -rotate-45 bg-[#0B1E47]" />

                {previewSide === "FRONT" ? (
                  <div className="relative z-10 space-y-3">
                    {/* School Header */}
                    <div className="flex items-center justify-center gap-3 border-b border-slate-200 pb-2.5 text-center">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-amber-400 bg-white shadow-sm">
                        {schoolLogo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={schoolLogo}
                            alt={schoolName}
                            className="h-9 w-9 object-contain"
                          />
                        ) : (
                          <span className="text-xs font-extrabold text-[#0B1E47]">
                            {schoolName.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div>
                        <h3 className="text-sm font-black uppercase tracking-wide text-[#0B1E47]">
                          {schoolName}
                        </h3>
                        <p className="text-[10px] font-semibold text-slate-500">
                          {schoolAddress} &bull; Session {academicSessionLabel}
                        </p>
                      </div>
                    </div>

                    {/* Exam Title Ribbon */}
                    <div className="mx-auto w-fit rounded-full bg-gradient-to-r from-[#0B1E47] via-[#1D4ED8] to-[#0B1E47] px-5 py-1 text-[11px] font-extrabold text-white shadow">
                      {examName} Examination – Admit Card
                    </div>

                    {/* Student Info + Photo + QR */}
                    <div className="grid grid-cols-12 gap-2 text-[10px]">
                      <div className="col-span-8 space-y-1 font-semibold">
                        <div className="flex">
                          <span className="w-24 text-slate-500">Student Name</span>
                          <span>: Sample Student</span>
                        </div>
                        <div className="flex">
                          <span className="w-24 text-slate-500">Admission No.</span>
                          <span>: {examCode}-001</span>
                        </div>
                        <div className="flex">
                          <span className="w-24 text-slate-500">Class / Sec</span>
                          <span>: {applicableClasses}</span>
                        </div>
                        <div className="flex">
                          <span className="w-24 text-slate-500">Exam Duration</span>
                          <span>: {examDuration}</span>
                        </div>
                        <div className="flex">
                          <span className="w-24 text-slate-500">Schedule</span>
                          <span>
                            : {addDays(startDate, 0)} to {addDays(endDate, 0)}
                          </span>
                        </div>
                      </div>
                      <div className="col-span-4 flex flex-col items-center gap-1.5">
                        <div className="flex h-16 w-14 items-center justify-center rounded-md border border-slate-300 bg-slate-100 text-slate-400">
                          <User className="h-8 w-8" />
                        </div>
                        <div className="flex h-9 w-9 items-center justify-center rounded border border-slate-300 bg-white p-0.5 text-[#0B1E47]">
                          <QrCode className="h-7 w-7" />
                        </div>
                      </div>
                    </div>

                    {/* Schedule Table */}
                    <div className="overflow-hidden rounded-lg border border-slate-300">
                      <div className="bg-[#0B1E47] px-2 py-1 text-center text-[10px] font-bold text-white">
                        Examination Schedule
                      </div>
                      <table className="w-full text-[10px]">
                        <thead className="bg-slate-100 font-bold text-slate-700">
                          <tr>
                            <th className="px-2 py-1 text-left">Subject</th>
                            <th className="px-2 py-1 text-center">Date</th>
                            <th className="px-2 py-1 text-center">Max</th>
                            <th className="px-2 py-1 text-center">Room</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 font-medium">
                          {subjects.slice(0, 4).map((s, idx) => (
                            <tr key={s.id}>
                              <td className="px-2 py-1 font-semibold">{s.name}</td>
                              <td className="px-2 py-1 text-center">
                                {addDays(startDate, idx)}
                              </td>
                              <td className="px-2 py-1 text-center">{s.maxMarks}</td>
                              <td className="px-2 py-1 text-center">Room {101 + idx}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Signatures */}
                    <div className="flex items-end justify-between px-2 pt-4 text-[9px] font-bold text-slate-600">
                      <div className="text-center">
                        <div className="mb-1 h-px w-20 bg-slate-400" />
                        Class Teacher
                      </div>
                      <span className="italic text-[#0B1E47]">Best Wishes!</span>
                      <div className="text-center">
                        <div className="mb-1 h-px w-20 bg-slate-400" />
                        Principal
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="relative z-10 min-h-[245px] space-y-3 py-3 text-xs">
                    <h4 className="border-b border-slate-200 pb-2 text-center text-sm font-extrabold uppercase text-[#0B1E47]">
                      Important Examination Instructions
                    </h4>
                    <p className="whitespace-pre-line text-[11px] leading-relaxed text-slate-700">
                      {instructions}
                    </p>
                    <ul className="list-disc space-y-1 pl-4 text-[10px] font-medium text-slate-600">
                      <li>Verify student photo, roll number, and subject timetable prior to exam day.</li>
                      <li>Electronic gadgets, calculators, and smartwatches are strictly prohibited.</li>
                      <li>Scan the QR code on the front page for official document verification.</li>
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* CONFIGURATION SUMMARY */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
            <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2.5 dark:border-[#243456]">
              <CheckCircle2 className="h-5 w-5 text-emerald-500" />
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Configuration Summary
              </h3>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="font-medium text-slate-500">Exam Name:</span>
                <span className="font-extrabold text-slate-800 dark:text-slate-100">{examName}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-medium text-slate-500">Classes:</span>
                <span className="font-bold text-slate-800 dark:text-slate-100">{applicableClasses}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-medium text-slate-500">Subjects:</span>
                <span className="font-bold text-slate-800 dark:text-slate-100">{subjects.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-medium text-slate-500">Total Marks:</span>
                <span className="font-extrabold text-blue-700 dark:text-blue-400">{totalMarks}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-medium text-slate-500">Grading:</span>
                <span className="font-bold text-slate-800 dark:text-slate-100">
                  {enableGrading ? `${boardPreset} (${grades.slice(0, 3).map((g) => g.grade).join(", ")}...)` : "Disabled"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-medium text-slate-500">Status:</span>
                <span className="font-extrabold text-emerald-600">{statusLabel}</span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={savingMode !== null}
                onClick={() => handleSave("DRAFT")}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-[#2A3B5F] dark:bg-[#0D1628] dark:text-slate-200"
              >
                <Save className="h-3.5 w-3.5" />
                {savingMode === "DRAFT" ? "Saving..." : "Save Draft"}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2.5 text-[11px] font-bold text-white shadow-sm hover:bg-blue-700"
              >
                <FileText className="h-3.5 w-3.5" /> Preview PDF
              </button>
              <button
                type="button"
                disabled={savingMode !== null}
                onClick={() => handleSave("ACTIVE")}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-[11px] font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
              >
                <Rocket className="h-3.5 w-3.5" />
                {savingMode === "ACTIVE" ? "Saving..." : "Activate Config"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
