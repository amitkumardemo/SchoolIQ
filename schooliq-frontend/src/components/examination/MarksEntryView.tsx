"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Home,
  PenTool,
  Save,
  Sparkles,
} from "lucide-react";
import { useToast } from "@/components/ui/Toast";

type Option = { id: string; name: string; code?: string };

type StudentMarkRow = {
  studentId: string;
  studentName: string;
  admissionNo: string;
  rollNo: string;
  theoryObtained: string;
  practicalObtained: string;
  obtainedMarks: string;
  markStatus: "PRESENT" | "ABSENT" | "MEDICAL_LEAVE" | "EXEMPTED" | "WITHHELD";
  remark: string;
  saved?: boolean;
};

export const MarksEntryView: React.FC = () => {
  const { success, error } = useToast();
  const [cycles, setCycles] = useState<Option[]>([]);
  const [classes, setClasses] = useState<Option[]>([]);
  const [subjects, setSubjects] = useState<Option[]>([]);

  const [examCycleId, setExamCycleId] = useState("");
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [maxMarks, setMaxMarks] = useState(100);
  const [passingMarks, setPassingMarks] = useState(33);
  const [splitMode, setSplitMode] = useState(false);

  const [rows, setRows] = useState<StudentMarkRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [autoSaveState, setAutoSaveState] = useState<string>("");

  // 1.5s debounced auto-save when any mark row is modified
  useEffect(() => {
    if (!examCycleId || !classId || !subjectId) return;
    const dirty = rows.filter((r) => r.saved === false);
    if (dirty.length === 0) return;

    const timer = setTimeout(async () => {
      setAutoSaveState("Auto-saving...");
      try {
        const res = await fetch("/api/report-card/marks/bulk", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            entries: dirty.map((r) => ({
              examCycleId,
              studentId: r.studentId,
              classId,
              subjectId,
              assessmentKind: splitMode ? "THEORY_PRACTICAL" : "SCHOLASTIC",
              maxMarks: Number(maxMarks),
              passingMarks: Number(passingMarks),
              theoryObtained: splitMode && r.theoryObtained !== "" ? Number(r.theoryObtained) : null,
              practicalObtained: splitMode && r.practicalObtained !== "" ? Number(r.practicalObtained) : null,
              obtainedMarks: !splitMode && r.markStatus === "PRESENT" && r.obtainedMarks !== "" ? Number(r.obtainedMarks) : null,
              markStatus: r.markStatus,
              teacherRemark: r.remark || null,
              isAutoSave: true,
            })),
          }),
        });
        if (res.ok) {
          setRows((prev) => prev.map((x) => ({ ...x, saved: true })));
          setAutoSaveState("Auto-saved");
        }
      } catch {
        setAutoSaveState("");
      }
    }, 1500);

    return () => clearTimeout(timer);
  }, [rows, examCycleId, classId, subjectId, splitMode, maxMarks, passingMarks]);

  useEffect(() => {
    Promise.all([
      fetch("/api/report-card/exam-cycles", { credentials: "include" }).then((r) => (r.ok ? r.json() : [])),
      fetch("/api/examinations/context", { credentials: "include" }).then((r) => (r.ok ? r.json() : {})),
    ])
      .then(([cycleList, ctx]) => {
        if (Array.isArray(cycleList)) {
          setCycles(cycleList);
          if (cycleList[0]?.id) setExamCycleId(cycleList[0].id);
        }
        const ctxObj = (ctx || {}) as { classes?: Option[]; subjects?: Option[] };
        const cls = Array.isArray(ctxObj.classes) ? ctxObj.classes : [];
        const subs = Array.isArray(ctxObj.subjects) ? ctxObj.subjects : [];
        setClasses(cls);
        setSubjects(subs);
        if (cls[0]?.id) setClassId(cls[0].id);
        if (subs[0]?.id) setSubjectId(subs[0].id);
      })
      .catch(() => null);
  }, []);

  const loadRoster = async () => {
    if (!classId) return;
    setLoading(true);
    try {
      const [stuRes, markRes] = await Promise.all([
        fetch(`/api/report-card/fee-clearance?classId=${encodeURIComponent(classId)}`, {
          credentials: "include",
        }),
        examCycleId && subjectId
          ? fetch(
              `/api/report-card/marks?examCycleId=${encodeURIComponent(examCycleId)}&classId=${encodeURIComponent(classId)}&subjectId=${encodeURIComponent(subjectId)}`,
              { credentials: "include" }
            )
          : Promise.resolve(null),
      ]);

      const stuJson = stuRes.ok ? await stuRes.json() : { students: [] };
      const marksList = markRes && markRes.ok ? await markRes.json() : [];
      const markMap = new Map<string, Record<string, unknown>>();
      if (Array.isArray(marksList)) {
        for (const m of marksList) markMap.set(m.studentId, m);
      }

      const roster: StudentMarkRow[] = (stuJson.students || []).map(
        (s: { studentId: string; studentName: string; admissionNo: string; rollNumber?: string }) => {
          const ex = markMap.get(s.studentId);
          return {
            studentId: s.studentId,
            studentName: s.studentName,
            admissionNo: s.admissionNo,
            rollNo: s.rollNumber || "—",
            theoryObtained: ex?.theoryObtained != null ? String(ex.theoryObtained) : "",
            practicalObtained: ex?.practicalObtained != null ? String(ex.practicalObtained) : "",
            obtainedMarks: ex?.obtainedMarks != null ? String(ex.obtainedMarks) : "",
            markStatus: (ex?.markStatus as StudentMarkRow["markStatus"]) || "PRESENT",
            remark: (ex?.teacherRemark as string) || "",
            saved: Boolean(ex),
          };
        }
      );
      setRows(roster);
    } catch {
      error("Could not load student roster.");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAll = async () => {
    if (!examCycleId || !classId || !subjectId) {
      error("Select Exam Cycle, Class, and Subject first.");
      return;
    }
    if (rows.length === 0) return;

    setSaving(true);
    try {
      const entries = rows.map((r) => ({
        examCycleId,
        studentId: r.studentId,
        classId,
        subjectId,
        assessmentKind: splitMode ? "THEORY_PRACTICAL" : "SCHOLASTIC",
        maxMarks: Number(maxMarks),
        passingMarks: Number(passingMarks),
        theoryObtained: splitMode && r.theoryObtained !== "" ? Number(r.theoryObtained) : null,
        practicalObtained:
          splitMode && r.practicalObtained !== "" ? Number(r.practicalObtained) : null,
        obtainedMarks:
          !splitMode && r.markStatus === "PRESENT" && r.obtainedMarks !== ""
            ? Number(r.obtainedMarks)
            : null,
        markStatus: r.markStatus,
        teacherRemark: r.remark || null,
        isAutoSave: false,
      }));

      const res = await fetch("/api/report-card/marks/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ entries }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || "Failed to save marks.");
      }
      const data = await res.json();
      setRows((prev) => prev.map((x) => ({ ...x, saved: true })));
      success(
        `Saved ${data.savedCount} marks${data.errorCount ? ` (${data.errorCount} errors)` : ""} — Report Cards synced live!`
      );
    } catch (err) {
      error(err instanceof Error ? err.message : "Failed to save marks.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-lg">
            <PenTool className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">
              Marks Entry &amp; Live Sync
            </h1>
            <p className="text-xs font-medium text-slate-500">
              Fast marks grid synced in real time with Report Cards &amp; Mirror Report
            </p>
          </div>
        </div>
        <nav className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          <Link href="/" className="hover:text-blue-600"><Home className="h-3.5 w-3.5" /></Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          <span>Examination</span>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          <span className="text-blue-700">Marks Entry</span>
        </nav>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-[#243456] dark:bg-[#111B30] md:grid-cols-6">
        <select value={examCycleId} onChange={(e) => setExamCycleId(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-[#2A3B5F] dark:bg-[#0D1628]">
          {cycles.length === 0 ? <option value="">Create Exam Cycle first</option> : cycles.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select value={classId} onChange={(e) => setClassId(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-[#2A3B5F] dark:bg-[#0D1628]">
          {classes.length === 0 ? <option value="">Select Class</option> : classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-[#2A3B5F] dark:bg-[#0D1628]">
          {subjects.length === 0 ? <option value="">Select Subject</option> : subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <input type="number" value={maxMarks} onChange={(e) => setMaxMarks(Number(e.target.value))} placeholder="Max" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-[#2A3B5F] dark:bg-[#0D1628]" />
        <input type="number" value={passingMarks} onChange={(e) => setPassingMarks(Number(e.target.value))} placeholder="Pass" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-[#2A3B5F] dark:bg-[#0D1628]" />
        <button type="button" onClick={loadRoster} className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700">
          {loading ? "Loading..." : "Load Students"}
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
            <input type="checkbox" checked={splitMode} onChange={(e) => setSplitMode(e.target.checked)} className="h-4 w-4 accent-blue-600" />
            Theory + Practical Split Mode
          </label>
          {autoSaveState && (
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
              {autoSaveState}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={() => {
              const header = "admissionNo,studentName,markStatus,obtainedMarks,remark";
              const lines = rows.map(
                (r) => `${r.admissionNo},"${r.studentName}",${r.markStatus},${r.obtainedMarks},"${r.remark}"`
              );
              const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv" });
              const a = document.createElement("a");
              a.href = URL.createObjectURL(blob);
              a.download = "marks-template.csv";
              a.click();
            }}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Export CSV
          </button>
          <label className="cursor-pointer rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100">
            Import CSV
            <input
              type="file"
              accept=".csv"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const text = await file.text();
                const lines = text.split(/\r?\n/).slice(1).filter(Boolean);
                const map = new Map<string, { status: string; marks: string; remark: string }>();
                for (const line of lines) {
                  const cols = line.split(",");
                  const adm = (cols[0] || "").trim().replace(/"/g, "");
                  if (!adm) continue;
                  map.set(adm, {
                    status: (cols[2] || "PRESENT").trim().toUpperCase(),
                    marks: (cols[3] || "").trim(),
                    remark: (cols[4] || "").trim().replace(/"/g, ""),
                  });
                }
                setRows((prev) =>
                  prev.map((r) => {
                    const hit = map.get(r.admissionNo);
                    if (!hit) return r;
                    return {
                      ...r,
                      markStatus: (["PRESENT", "ABSENT", "MEDICAL_LEAVE", "EXEMPTED", "WITHHELD"].includes(hit.status)
                        ? hit.status
                        : "PRESENT") as StudentMarkRow["markStatus"],
                      obtainedMarks: hit.marks,
                      remark: hit.remark,
                      saved: false,
                    };
                  })
                );
                success(`Imported ${map.size} rows from CSV. Click Save All to sync.`);
              }}
            />
          </label>
          <button type="button" disabled={saving || rows.length === 0} onClick={handleSaveAll} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow hover:bg-emerald-700 disabled:opacity-60">
            <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save All Marks & Sync"}
          </button>
        </div>
      </div>

      {/* Spreadsheet Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0B1E47] text-[10px] font-bold uppercase text-white">
              <tr>
                <th className="px-4 py-3">Roll</th>
                <th className="px-3 py-3">Student Name</th>
                <th className="px-3 py-3">Status</th>
                {splitMode ? (
                  <>
                    <th className="px-3 py-3 text-center">Theory</th>
                    <th className="px-3 py-3 text-center">Practical</th>
                  </>
                ) : (
                  <th className="px-3 py-3 text-center">Obtained / {maxMarks}</th>
                )}
                <th className="px-3 py-3">Remark</th>
                <th className="px-4 py-3 text-right">Sync</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#243456]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={splitMode ? 7 : 6} className="px-4 py-10 text-center text-slate-400">
                    <Sparkles className="mx-auto mb-2 h-6 w-6 text-blue-400" />
                    Select Exam Cycle, Class, and Subject, then click &ldquo;Load Students&rdquo;.
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => {
                  const val = Number(r.obtainedMarks || 0);
                  const invalid = r.markStatus === "PRESENT" && val > maxMarks;
                  return (
                    <tr key={r.studentId} className={invalid ? "bg-rose-50/70" : ""}>
                      <td className="px-4 py-2 font-bold text-slate-500">{r.rollNo}</td>
                      <td className="px-3 py-2">
                        <div className="font-bold text-slate-800 dark:text-slate-100">{r.studentName}</div>
                        <div className="text-[10px] text-slate-400">Adm: {r.admissionNo}</div>
                      </td>
                      <td className="px-3 py-2">
                        <select
                          value={r.markStatus}
                          onChange={(e) =>
                            setRows((p) =>
                              p.map((x, i) =>
                                i === idx ? { ...x, markStatus: e.target.value as StudentMarkRow["markStatus"], saved: false } : x
                              )
                            )
                          }
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold dark:border-[#2A3B5F] dark:bg-[#0D1628]"
                        >
                          <option value="PRESENT">Present</option>
                          <option value="ABSENT">AB (Absent)</option>
                          <option value="MEDICAL_LEAVE">ML (Medical)</option>
                          <option value="EXEMPTED">EX (Exempt)</option>
                          <option value="WITHHELD">Withheld</option>
                        </select>
                      </td>
                      {splitMode ? (
                        <>
                          <td className="px-3 py-2 text-center">
                            <input
                              type="number"
                              disabled={r.markStatus !== "PRESENT"}
                              value={r.theoryObtained}
                              onChange={(e) => setRows((p) => p.map((x, i) => (i === idx ? { ...x, theoryObtained: e.target.value, saved: false } : x)))}
                              className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-center font-bold outline-none focus:border-blue-500 disabled:opacity-40"
                            />
                          </td>
                          <td className="px-3 py-2 text-center">
                            <input
                              type="number"
                              disabled={r.markStatus !== "PRESENT"}
                              value={r.practicalObtained}
                              onChange={(e) => setRows((p) => p.map((x, i) => (i === idx ? { ...x, practicalObtained: e.target.value, saved: false } : x)))}
                              className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-center font-bold outline-none focus:border-blue-500 disabled:opacity-40"
                            />
                          </td>
                        </>
                      ) : (
                        <td className="px-3 py-2 text-center">
                          <input
                            type="number"
                            disabled={r.markStatus !== "PRESENT"}
                            value={r.obtainedMarks}
                            onChange={(e) => setRows((p) => p.map((x, i) => (i === idx ? { ...x, obtainedMarks: e.target.value, saved: false } : x)))}
                            className={`w-20 rounded-lg border px-2 py-1 text-center font-bold outline-none focus:border-blue-500 disabled:opacity-40 ${invalid ? "border-rose-500 text-rose-600" : "border-slate-200"}`}
                          />
                        </td>
                      )}
                      <td className="px-3 py-2">
                        <input
                          value={r.remark}
                          onChange={(e) => setRows((p) => p.map((x, i) => (i === idx ? { ...x, remark: e.target.value, saved: false } : x)))}
                          placeholder="Optional note..."
                          className="w-full rounded-lg border border-slate-200 px-2 py-1 text-[11px] outline-none dark:border-[#2A3B5F] dark:bg-[#0D1628]"
                        />
                      </td>
                      <td className="px-4 py-2 text-right">
                        {invalid ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600"><AlertCircle className="h-3.5 w-3.5" /> &gt; Max</span>
                        ) : r.saved ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600"><CheckCircle2 className="h-3.5 w-3.5" /> Synced</span>
                        ) : (
                          <span className="text-[10px] font-semibold text-amber-500">Draft</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
