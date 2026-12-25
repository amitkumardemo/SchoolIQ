"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  FileUp,
  Layers,
  Loader2,
  RefreshCw,
  Search,
  SkipForward,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { StudentsNav } from "@/components/students/StudentsNav";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import {
  normalizePreviewGenderBucket,
  parseTabularStudentsText,
  readSpreadsheetFileToTabularText,
  type ParsedStudentRow,
} from "@/lib/studentSpreadsheetParser";
import { SpreadsheetImportInsights } from "@/components/students/SpreadsheetImportInsights";
import {
  apiBulkImportSchoolStudents,
  apiFetchStudentRegistrationMeta,
  type BulkImportStudentsResponse,
} from "@/services/admissionsApiService";

const BATCH_SIZE = 250;

export const BulkExcelUploadView: React.FC = () => {
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [inputMode, setInputMode] = useState<"upload" | "paste">("upload");
  const [isDragging, setIsDragging] = useState(false);
  const [fileName, setFileName] = useState("");
  const [rawText, setRawText] = useState("");

  const [defaultClassName, setDefaultClassName] = useState("");
  const [defaultSectionName, setDefaultSectionName] = useState("A");
  const [sourceLabel, setSourceLabel] = useState("Excel Bulk Upload");
  const [updateExisting, setUpdateExisting] = useState(false);
  const [columnOverrides, setColumnOverrides] = useState<
    Record<number, keyof ParsedStudentRow | "IGNORE" | "">
  >({});

  const [classSuggestions, setClassSuggestions] = useState<string[]>([]);
  const [searchFilter, setSearchFilter] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState<{
    currentBatch: number;
    totalBatches: number;
    processedRows: number;
    totalRows: number;
  } | null>(null);

  const [finalResult, setFinalResult] = useState<{
    importedCount: number;
    updatedCount: number;
    skippedCount: number;
    errors: BulkImportStudentsResponse["errors"];
    syncedClasses: Array<{ className: string; sectionName: string }>;
  } | null>(null);

  useEffect(() => {
    let active = true;
    void apiFetchStudentRegistrationMeta().then((metaRes) => {
      if (!active) return;
      if (metaRes.success && metaRes.data) {
        setClassSuggestions(metaRes.data.suggestions?.classes || []);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const parsed = useMemo(
    () => parseTabularStudentsText(rawText, columnOverrides),
    [rawText, columnOverrides]
  );

  const diagnostics = useMemo(() => {
    let readyCount = 0;
    let missingCount = 0;
    let boys = 0;
    let girls = 0;

    const classSectionMap = new Map<
      string,
      { className: string; total: number; sections: Map<string, number> }
    >();

    for (const row of parsed.rows) {
      const hasName = Boolean((row.studentName || "").trim());
      const resolvedClass = (row.className || defaultClassName).trim() || "";
      const resolvedSec = (row.sectionName || defaultSectionName).trim() || "A";

      if (hasName && resolvedClass) {
        readyCount += 1;
        const cKey = resolvedClass.toLowerCase();
        const existing = classSectionMap.get(cKey) || {
          className: resolvedClass,
          total: 0,
          sections: new Map<string, number>(),
        };
        existing.total += 1;
        existing.sections.set(resolvedSec, (existing.sections.get(resolvedSec) || 0) + 1);
        classSectionMap.set(cKey, existing);
      } else {
        missingCount += 1;
      }

      const g = normalizePreviewGenderBucket(row.gender);
      if (g === "BOY") boys += 1;
      else if (g === "GIRL") girls += 1;
    }

    const classSummary = Array.from(classSectionMap.values()).map((c) => ({
      className: c.className,
      total: c.total,
      sections: Array.from(c.sections.entries()).map(([name, count]) => ({
        name,
        count,
      })),
    }));

    return {
      total: parsed.rows.length,
      readyCount,
      missingCount,
      boys,
      girls,
      classSummary,
    };
  }, [parsed.rows, defaultClassName, defaultSectionName]);

  const filteredPreviewRows = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    const list = parsed.rows.map((r, idx) => ({ ...r, _rowIdx: idx + 1 }));
    if (!q) return list.slice(0, 60);
    return list
      .filter((r) =>
        [
          r.admissionNo,
          r.rollNo,
          r.studentName,
          r.className,
          r.sectionName,
          r.fatherName,
          r.guardianMobile,
          r.houseName,
          r.address,
        ]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q))
      )
      .slice(0, 60);
  }, [parsed.rows, searchFilter]);

  const loadFile = async (file: File) => {
    setFileName(file.name);
    setFinalResult(null);
    setColumnOverrides({});
    try {
      const text = await readSpreadsheetFileToTabularText(file);
      setRawText(text);
      toast.success(`Loaded "${file.name}" successfully`);
    } catch (err: unknown) {
      setRawText("");
      toast.error(
        err instanceof Error ? err.message : "Failed to read Excel / CSV file."
      );
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void loadFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void loadFile(file);
  };

  const handleReset = () => {
    setFileName("");
    setRawText("");
    setColumnOverrides({});
    setFinalResult(null);
    setProgress(null);
    setSearchFilter("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDownloadSample = () => {
    const csv = [
      "Adm No,Roll No,First Name,Last Name,Class,Section,Email,Mobile,Gender,DOB,Caste,Category,Religion,Blood Group,Admission Date,Weight,Height,House,Route List,Pickup Point,Address,Father Name,Mother Name,Discount Amt,RTE Status",
      "547,547,HIMANSHI,,3rd,MARS,,9813080767,Female,2018-08-11,BC-B,OBC,Hindu,O+,2024-04-01,20.00,115.00,Arawali,69,58,KANHRA,SANDEEP KUMAR,RITU BALA,0.00,Non-RTE",
      "548,548,LAKSHYA,,3rd,MARS,,9728506092,Male,2018-06-10,GEN,GENERAL,Hindu,,2024-04-01,31.00,131.00,Himalaya,68,57,RAMBASS,VIKRAM,MADHU,11000.00,Non-RTE",
      "551,551,JIYA,,3rd,VENUS,monujanghuo@gmail.com,8814990282,Female,2018-03-12,GEN,GENERAL,Hindu,,2024-04-01,20.00,125.00,Arawali,,,KADMA,NAVEEN KUMAR,MONIKA,0.00,Non-RTE",
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "schooliq_bulk_students_template.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadErrorsCsv = () => {
    if (!finalResult || finalResult.errors.length === 0) return;
    const escape = (v: string | number | undefined) =>
      `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = [
      "Row Number,Admission No,Student Name,Reason",
      ...finalResult.errors.map((e) =>
        [escape(e.rowNumber), escape(e.admissionNo), escape(e.studentName), escape(e.reason)].join(",")
      ),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "bulk_upload_skipped_rows.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleUploadAll = async () => {
    if (parsed.rows.length === 0) {
      toast.warning("Pehle Excel (.xlsx) ya CSV file select karein.");
      return;
    }
    if (diagnostics.readyCount === 0) {
      toast.error(
        "Koi valid row nahi mili — ensure Student Name aur Class (ya Default Class) bhare hon."
      );
      return;
    }

    setSubmitting(true);
    setFinalResult(null);

    const totalRows = parsed.rows.length;
    const totalBatches = Math.ceil(totalRows / BATCH_SIZE);

    let totalImported = 0;
    let totalUpdated = 0;
    let totalSkipped = 0;
    const allErrors: BulkImportStudentsResponse["errors"] = [];
    const syncedMap = new Map<string, { className: string; sectionName: string }>();

    for (let b = 0; b < totalBatches; b += 1) {
      const start = b * BATCH_SIZE;
      const chunk = parsed.rows.slice(start, start + BATCH_SIZE);
      setProgress({
        currentBatch: b + 1,
        totalBatches,
        processedRows: start,
        totalRows,
      });

      const res = await apiBulkImportSchoolStudents({
        rows: chunk,
        defaultClassName: defaultClassName.trim() || undefined,
        defaultSectionName: defaultSectionName.trim() || "A",
        updateExisting,
        sourceLabel: sourceLabel.trim() || "Excel Bulk Upload",
      });

      if (!res.success) {
        setSubmitting(false);
        setProgress(null);
        toast.error(
          res.error || `Batch ${b + 1}/${totalBatches} failed during upload.`
        );
        return;
      }

      totalImported += res.importedCount || 0;
      totalUpdated += res.updatedCount || 0;
      totalSkipped += res.skippedCount || 0;

      if (Array.isArray(res.errors)) {
        for (const err of res.errors) {
          allErrors.push({
            ...err,
            rowNumber: start + err.rowNumber,
          });
        }
      }
      if (Array.isArray(res.syncedClasses)) {
        for (const sc of res.syncedClasses) {
          syncedMap.set(`${sc.className}::${sc.sectionName}`, {
            className: sc.className,
            sectionName: sc.sectionName,
          });
        }
      }
    }

    setProgress({
      currentBatch: totalBatches,
      totalBatches,
      processedRows: totalRows,
      totalRows,
    });

    setFinalResult({
      importedCount: totalImported,
      updatedCount: totalUpdated,
      skippedCount: totalSkipped,
      errors: allErrors,
      syncedClasses: Array.from(syncedMap.values()),
    });

    setSubmitting(false);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("schooliq_academics_updated"));
      window.dispatchEvent(new Event("schooliq_students_updated"));
    }

    toast.success(
      `Uploaded ${totalImported} new${totalUpdated ? ` + ${totalUpdated} updated` : ""} student(s)!`
    );
  };

  const progressPercent = progress
    ? Math.round((progress.processedRows / Math.max(1, progress.totalRows)) * 100)
    : 0;

  return (
    <div className="space-y-5 pb-12">
      <PageHeader
        title="Bulk Excel Upload"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Students", href: "/students" },
          { label: "Bulk Excel Upload" },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadSample}
              leftIcon={<Download className="h-4 w-4" />}
            >
              Sample CSV
            </Button>
            <Button
              href="/students"
              variant="outline"
              size="sm"
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              Directory
            </Button>
          </div>
        }
      />

      <StudentsNav />

      {/* Top Info + Mode Switcher */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200/80 dark:border-teal-500/30 bg-teal-50/70 dark:bg-teal-500/10 p-3.5 text-xs">
            <div className="flex items-start gap-2.5">
              <Sparkles className="h-4 w-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
              <div className="text-slate-700 dark:text-slate-200 leading-relaxed">
                <strong className="text-slate-900 dark:text-white">
                  1-Click School ERP Excel Import:
                </strong>{" "}
                Active Students List (`.xlsx` / `.csv`) direct upload karein —{" "}
                <span className="font-semibold">
                  Adm No, Roll No, First/Last Name, Class (`3 rd`→`3rd`), Section (`MARS/VENUS/JUPITER/SCIENCE...`), DOB, Caste, Category, Religion, Blood Group, Weight, Height, House, Route/Pickup, Address, Father/Mother Details &amp; Discount
                </span>{" "}
                sab auto-detect ho kar backend me save ho jayega. Agar class/section pehle se nahi bani hai to automatic create ho jayegi.
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                title="Upload Excel (.xlsx / .csv)"
                aria-label="Upload Excel (.xlsx / .csv)"
                onClick={() => setInputMode("upload")}
                className={`uiverse-pill-btn uiverse-pill-sm text-xs cursor-pointer ${
                  inputMode === "upload"
                    ? "bg-teal-600 text-white"
                    : "bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-[#253456] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <span className="uiverse-pill-icon">
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                </span>
                <span className="uiverse-pill-label">Upload Excel</span>
              </button>
              <button
                type="button"
                title="Paste From Excel"
                aria-label="Paste From Excel"
                onClick={() => setInputMode("paste")}
                className={`uiverse-pill-btn uiverse-pill-sm text-xs cursor-pointer ${
                  inputMode === "paste"
                    ? "bg-teal-600 text-white"
                    : "bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-[#253456] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <span className="uiverse-pill-icon">
                  <ClipboardPaste className="h-3.5 w-3.5" />
                </span>
                <span className="uiverse-pill-label">Paste From Excel</span>
              </button>
            </div>
          </div>

          {/* Upload Dropzone OR Paste Area */}
          {inputMode === "upload" ? (
            <div className="space-y-3">
              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-all ${
                  isDragging
                    ? "border-teal-500 bg-teal-50/70 dark:bg-teal-500/15 scale-[1.005]"
                    : "border-slate-300 dark:border-[#2A3B61] bg-slate-50/70 dark:bg-[#0B1222] hover:border-teal-500 hover:bg-teal-50/30 dark:hover:bg-teal-500/10"
                }`}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-100 dark:bg-teal-500/20 text-teal-700 dark:text-teal-300 mb-3">
                  <FileUp className="h-6 w-6" />
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {fileName
                    ? `Selected: ${fileName}`
                    : "Click ya Drag & Drop karein Excel (.xlsx) / CSV file yahan"}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Multiple classes/sections ek hi sheet me ho sakte hain (up to 1,500+ rows auto-chunked in batches of {BATCH_SIZE})
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xlsm,.csv,.tsv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              {rawText && (
                <div className="flex items-center justify-between text-xs px-1">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                    {parsed.rows.length} student row(s) detected across {diagnostics.classSummary.length || 1} class(es)
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleReset}
                    leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                  >
                    Clear Sheet
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  Copy rows directly from Excel/Google Sheets (with headers) and paste below:
                </span>
                {rawText && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleReset}
                    leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                  >
                    Clear
                  </Button>
                )}
              </div>
              <textarea
                rows={7}
                value={rawText}
                onChange={(e) => {
                  setRawText(e.target.value);
                  setFinalResult(null);
                }}
                placeholder={"Adm No\tRoll No\tFirst Name\tLast Name\tClass\tSection\tMobile\tGender\tDOB\n547\t547\tHIMANSHI\t\t3 rd\tMARS\t9813080767\tFemale\t8/11/2018"}
                className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] p-3 font-mono text-xs text-slate-800 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
          )}

          {/* Options Row: Fallback Class, Section, Duplicate Behavior */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Default Class (if blank in sheet)
              </label>
              <input
                type="text"
                list="bulk-upload-class-suggestions"
                value={defaultClassName}
                onChange={(e) => setDefaultClassName(e.target.value)}
                placeholder="Auto from Excel Class column"
                className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
              <datalist id="bulk-upload-class-suggestions">
                {classSuggestions.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Default Section (if blank)
              </label>
              <input
                type="text"
                value={defaultSectionName}
                onChange={(e) => setDefaultSectionName(e.target.value)}
                placeholder="A"
                className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Existing Admission No Mode
              </label>
              <div className="inline-flex items-center gap-1.5 text-[11px]">
                <button
                  type="button"
                  title="Skip Existing Students"
                  aria-label="Skip Existing Students"
                  onClick={() => setUpdateExisting(false)}
                  className={`uiverse-pill-btn uiverse-pill-sm text-[11px] cursor-pointer ${
                    !updateExisting
                      ? "bg-slate-900 dark:bg-[#192748] text-white"
                      : "bg-slate-100 dark:bg-[#0B1222] border border-slate-200 dark:border-[#253456] text-slate-600 dark:text-slate-300"
                  }`}
                >
                  <span className="uiverse-pill-icon">
                    <SkipForward className="h-3.5 w-3.5" />
                  </span>
                  <span className="uiverse-pill-label">Skip Existing</span>
                </button>
                <button
                  type="button"
                  title="Update Existing Students"
                  aria-label="Update Existing Students"
                  onClick={() => setUpdateExisting(true)}
                  className={`uiverse-pill-btn uiverse-pill-sm text-[11px] cursor-pointer ${
                    updateExisting
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 dark:bg-[#0B1222] border border-slate-200 dark:border-[#253456] text-slate-600 dark:text-slate-300"
                  }`}
                >
                  <span className="uiverse-pill-icon">
                    <RefreshCw className="h-3.5 w-3.5" />
                  </span>
                  <span className="uiverse-pill-label">Update Existing</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Import Tag / Batch Label
              </label>
              <input
                type="text"
                value={sourceLabel}
                onChange={(e) => setSourceLabel(e.target.value)}
                placeholder="Excel Bulk Upload"
                className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Diagnostics, Column Mapper & Preview */}
      {parsed.rows.length > 0 && (
        <div className="space-y-4">
          {/* Quick Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400">
                  <FileSpreadsheet className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                    {diagnostics.total}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-400">
                    Total Rows Parsed
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-lg font-extrabold text-emerald-700 dark:text-emerald-400">
                    {diagnostics.readyCount}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-400">
                    Ready to Import
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 dark:bg-teal-500/15 text-teal-600 dark:text-teal-400">
                  <Layers className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                    {diagnostics.classSummary.length}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-400">
                    Classes Detected
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                    {diagnostics.boys} B / {diagnostics.girls} G
                  </div>
                  <div className="text-[11px] font-semibold text-slate-400">
                    Gender Split
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Class & Section Breakdown Bar */}
          {diagnostics.classSummary.length > 0 && (
            <Card>
              <CardContent className="p-4 space-y-2">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Class &amp; Section Breakdown (Auto-Create / Auto-Sync):
                </div>
                <div className="flex flex-wrap gap-2">
                  {diagnostics.classSummary.map((c) => (
                    <div
                      key={c.className}
                      className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#253456] bg-slate-50 dark:bg-[#0B1222] px-3 py-1.5 text-xs"
                    >
                      <span className="font-extrabold text-slate-900 dark:text-white">
                        {c.className}
                      </span>
                      <span className="rounded-md bg-teal-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {c.total}
                      </span>
                      <span className="text-slate-400">•</span>
                      {c.sections.map((s) => (
                        <span
                          key={s.name}
                          className="rounded-md bg-white dark:bg-[#131F38] border border-slate-200 dark:border-[#2A3B61] px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 dark:text-slate-200"
                        >
                          {s.name}: {s.count}
                        </span>
                      ))}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Column Mapper */}
          <SpreadsheetImportInsights
            headers={parsed.headers}
            mappedFields={parsed.mappedFields}
            rows={parsed.rows}
            defaultExternalSchoolName=""
            onOverrideColumn={(colIdx, field) =>
              setColumnOverrides((prev) => ({ ...prev, [colIdx]: field }))
            }
          />

          {/* Live Preview Table */}
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Student Preview Table
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Showing up to 60 rows from {parsed.rows.length} total parsed students
                  </p>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchFilter}
                    onChange={(e) => setSearchFilter(e.target.value)}
                    placeholder="Filter name, adm no, class..."
                    className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] pl-8 pr-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="max-h-80 overflow-auto rounded-xl border border-slate-200 dark:border-[#253456]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 bg-slate-100 dark:bg-[#131F38] text-[10.5px] font-bold uppercase text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="px-3 py-2">#</th>
                      <th className="px-3 py-2">Adm / Roll</th>
                      <th className="px-3 py-2">Student Name</th>
                      <th className="px-3 py-2">Class &amp; Sec</th>
                      <th className="px-3 py-2">Gender</th>
                      <th className="px-3 py-2">DOB</th>
                      <th className="px-3 py-2">Father / Mother</th>
                      <th className="px-3 py-2">Mobile</th>
                      <th className="px-3 py-2">House / Route</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredPreviewRows.map((row) => {
                      const cls = (row.className || defaultClassName).trim();
                      const sec = (row.sectionName || defaultSectionName).trim() || "A";
                      const valid = Boolean((row.studentName || "").trim() && cls);
                      return (
                        <tr
                          key={row._rowIdx}
                          className="hover:bg-slate-50/80 dark:hover:bg-[#16233E]/60"
                        >
                          <td className="px-3 py-2 font-mono text-[10.5px] text-slate-400">
                            {row._rowIdx}
                          </td>
                          <td className="px-3 py-2 font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                            {row.admissionNo || "Auto"}
                            {row.rollNo && row.rollNo !== row.admissionNo
                              ? ` / R:${row.rollNo}`
                              : ""}
                          </td>
                          <td className="px-3 py-2 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                            {row.studentName || "—"}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <span className="font-semibold text-blue-700 dark:text-sky-300">
                              {cls || "Missing"}
                            </span>{" "}
                            <span className="text-slate-400">({sec})</span>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-slate-600 dark:text-slate-300">
                            {row.gender || "—"}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap font-mono text-[11px] text-slate-600 dark:text-slate-300">
                            {row.dateOfBirth || "—"}
                          </td>
                          <td className="px-3 py-2 max-w-[180px] truncate text-slate-600 dark:text-slate-300">
                            {row.fatherName || "—"}
                            {row.motherName ? ` / ${row.motherName}` : ""}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap font-mono text-[11px] text-slate-600 dark:text-slate-300">
                            {row.guardianMobile || "—"}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-slate-500 dark:text-slate-400">
                            {row.houseName || "—"}
                            {row.routeList ? ` · R${row.routeList}` : ""}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {valid ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                                Ready
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 dark:bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-300">
                                Missing Info
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Submit Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Mode:{" "}
                  <strong className="text-slate-800 dark:text-slate-100">
                    {updateExisting
                      ? "Create new & Update matching Admission Nos"
                      : "Create new only (skip duplicates)"}
                  </strong>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleReset}
                    disabled={submitting}
                    leftIcon={<RefreshCw className="h-4 w-4" />}
                  >
                    Reset
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    onClick={handleUploadAll}
                    disabled={submitting || diagnostics.readyCount === 0}
                    leftIcon={
                      submitting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Upload className="h-4 w-4" />
                      )
                    }
                  >
                    {submitting
                      ? `Uploading Batch ${progress?.currentBatch}/${progress?.totalBatches}...`
                      : `Upload ${diagnostics.readyCount} Students`}
                  </Button>
                </div>
              </div>

              {/* Live Batch Progress Bar */}
              {submitting && progress && (
                <div className="space-y-1.5 pt-2">
                  <div className="flex items-center justify-between text-xs font-bold text-teal-700 dark:text-teal-300">
                    <span>
                      Uploading batch {progress.currentBatch} of {progress.totalBatches}...
                    </span>
                    <span>{progressPercent}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-linear-to-r from-teal-500 to-blue-600 transition-all duration-300"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Upload Result Summary */}
      {finalResult && (
        <Card className="border-emerald-200 dark:border-emerald-500/30">
          <CardContent className="p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Bulk Excel Upload Complete
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Imported: <strong>{finalResult.importedCount}</strong> · Updated:{" "}
                    <strong>{finalResult.updatedCount}</strong> · Skipped:{" "}
                    <strong>{finalResult.skippedCount}</strong>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {finalResult.errors.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleDownloadErrorsCsv}
                    leftIcon={<Download className="h-4 w-4" />}
                  >
                    Skipped CSV ({finalResult.errors.length})
                  </Button>
                )}
                <Button
                  href="/students"
                  variant="primary"
                  size="sm"
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  View Students
                </Button>
              </div>
            </div>

            {finalResult.errors.length > 0 && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10 p-3 text-xs space-y-1 max-h-48 overflow-auto">
                <div className="flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-300">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  Skipped / Warning Rows ({finalResult.errors.length}):
                </div>
                {finalResult.errors.slice(0, 30).map((err, idx) => (
                  <div
                    key={`${err.rowNumber}-${idx}`}
                    className="text-amber-900 dark:text-amber-200"
                  >
                    Row {err.rowNumber} ({err.admissionNo ? `#${err.admissionNo} ` : ""}
                    {err.studentName}): {err.reason}
                  </div>
                ))}
                {finalResult.errors.length > 30 && (
                  <div className="font-semibold text-amber-700 dark:text-amber-300 pt-1">
                    ...and {finalResult.errors.length - 30} more (download Skipped CSV above)
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};
