"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import {
  parseTabularStudentsText,
  readSpreadsheetFileToTabularText,
} from "@/lib/studentSpreadsheetParser";
import {
  apiBulkImportSchoolStudents,
  apiFetchStudentRegistrationMeta,
  type BulkImportStudentsResponse,
} from "@/services/admissionsApiService";

export const BulkImportTriggerButton: React.FC<{ onClick: () => void }> = ({
  onClick,
}) => (
  <Button
    variant="outline"
    size="sm"
    iconOnly
    tooltip="Import Excel / CSV"
    onClick={onClick}
    leftIcon={<Upload className="h-4 w-4" />}
  />
);

interface BulkStudentImportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const BulkStudentImportModal: React.FC<BulkStudentImportModalProps> = ({
  isOpen,
  onClose,
}) => {
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [inputMode, setInputMode] = useState<"upload" | "paste">("upload");
  const [fileName, setFileName] = useState<string>("");
  const [rawText, setRawText] = useState<string>("");

  const [defaultClassName, setDefaultClassName] = useState("");
  const [defaultSectionName, setDefaultSectionName] = useState("A");
  const [sourceLabel, setSourceLabel] = useState("School Bulk Enrollment");

  const [classSuggestions, setClassSuggestions] = useState<string[]>([]);
  const [metaLoaded, setMetaLoaded] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [importResult, setImportResult] =
    useState<BulkImportStudentsResponse | null>(null);

  useEffect(() => {
    if (!isOpen || metaLoaded) return;
    let active = true;
    void apiFetchStudentRegistrationMeta().then((metaRes) => {
      if (!active) return;
      if (metaRes.success && metaRes.data) {
        setClassSuggestions(metaRes.data.suggestions?.classes || []);
      }
      setMetaLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [isOpen, metaLoaded]);

  const loadingMeta = isOpen && !metaLoaded;
  const parsed = useMemo(() => parseTabularStudentsText(rawText), [rawText]);

  const validationStats = useMemo(() => {
    let readyCount = 0;
    let missingCount = 0;
    for (const row of parsed.rows) {
      const hasName = Boolean((row.studentName || "").trim());
      const hasClass = Boolean((row.className || defaultClassName).trim());
      if (hasName && hasClass) readyCount += 1;
      else missingCount += 1;
    }
    return {
      total: parsed.rows.length,
      readyCount,
      missingCount,
      overLimit: parsed.rows.length > 500,
    };
  }, [parsed.rows, defaultClassName]);

  const handleDownloadSampleCsv = () => {
    const sample = [
      "Student Name,Class,Section,Roll No,Admission No,Father Name,Guardian Mobile,Email,Gender,DOB",
      "Aarav Sharma,Class 8,A,101,,Rajesh Sharma,9876500001,rajesh@example.com,Male,2013-08-15",
      "Diya Patel,Class 8,A,102,,Nilesh Patel,9876500002,nilesh@example.com,Female,2013-11-04",
      "Rohan Verma,Class 7,B,204,ADM-2026-0204,Suresh Verma,9876500003,,Male,14/05/2014",
    ].join("\n");
    const blob = new Blob([sample], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "schooliq_enrolled_students_template.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setImportResult(null);

    try {
      const text = await readSpreadsheetFileToTabularText(file);
      setRawText(text);
    } catch (err: unknown) {
      setRawText("");
      toast.error(
        err instanceof Error ? err.message : "Failed to read uploaded spreadsheet file."
      );
    }
  };

  const handleReset = () => {
    setFileName("");
    setRawText("");
    setImportResult(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsed.rows.length === 0) {
      toast.warning("Upload an .xlsx/.csv file or paste student rows first.");
      return;
    }
    if (parsed.rows.length > 500) {
      toast.error("Maximum 500 students allowed per batch. Split into smaller sheets.");
      return;
    }
    if (validationStats.readyCount === 0) {
      toast.error(
        "No valid rows found. Ensure Student Name and Class (or Default Class) are filled."
      );
      return;
    }

    setSubmitting(true);
    const res = await apiBulkImportSchoolStudents({
      rows: parsed.rows,
      defaultClassName: defaultClassName.trim() || undefined,
      defaultSectionName: defaultSectionName.trim() || "A",
      sourceLabel: sourceLabel.trim() || "School Bulk Enrollment",
    });
    setSubmitting(false);

    if (!res.success) {
      toast.error(res.error || "Bulk student import failed.");
      return;
    }

    setImportResult(res);
    toast.success(`Enrolled ${res.importedCount} student(s) into School Directory.`);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Bulk Import Enrolled School Students (Excel / CSV)"
      description="Add admitted students directly into your School Student Directory. For external/Expo Olympiad participants, use Examinations → OMR Sheet Generator → Upload Expo Candidates."
      size="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-100 bg-blue-50/60 px-3 py-2.5">
          <div className="flex items-center gap-2 text-blue-900">
            <FileSpreadsheet className="h-4 w-4 shrink-0 text-blue-600" />
            <span>
              <strong>School Directory Only:</strong> Supports <strong>.xlsx Excel</strong>,{" "}
              <strong>.csv</strong>, or pasted rows (Student Name, Class, Section, Roll No, Father Name, Mobile).
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDownloadSampleCsv}
            leftIcon={<Download className="h-3.5 w-3.5" />}
          >
            Download Sample CSV
          </Button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => setInputMode("upload")}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                inputMode === "upload"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Upload Excel / CSV File
            </button>
            <button
              type="button"
              onClick={() => setInputMode("paste")}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                inputMode === "paste"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Paste Excel / CSV Text
            </button>
          </div>
          {rawText ? (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 font-semibold text-rose-600 hover:underline"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear Sheet
            </button>
          ) : null}
        </div>

        {inputMode === "upload" ? (
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center transition hover:border-blue-400 hover:bg-blue-50/30">
            <Upload className="mb-2 h-6 w-6 text-blue-600" />
            <span className="font-semibold text-slate-800">
              {fileName || "Click to choose an .xlsx Excel or .csv student enrollment sheet"}
            </span>
            <span className="mt-0.5 text-[11px] text-slate-500">
              Up to 500 regular students per batch · Admission Nos. &amp; QR tokens issued automatically
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.csv,.tsv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
          </label>
        ) : (
          <textarea
            value={rawText}
            onChange={(e) => {
              setImportResult(null);
              setRawText(e.target.value);
            }}
            rows={5}
            placeholder={
              "Paste rows directly from Excel / Google Sheets (header row required):\nStudent Name\tClass\tSection\tRoll No\tFather Name\tMobile\nAarav Sharma\tClass 8\tA\t101\tRajesh Sharma\t9876500001"
            }
            className="w-full rounded-xl border border-slate-200 p-3 font-mono text-[11px] outline-none focus:border-blue-400"
          />
        )}

        <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 md:grid-cols-3">
          <div>
            <label className="mb-1 flex items-center justify-between font-semibold text-slate-700">
              <span>Default Class (fallback)</span>
              {loadingMeta ? <Loader2 className="h-3 w-3 animate-spin text-slate-400" /> : null}
            </label>
            <input
              type="text"
              list="bulk-import-class-suggestions"
              value={defaultClassName}
              onChange={(e) => setDefaultClassName(e.target.value)}
              placeholder="e.g., Class 8"
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-400"
            />
            <datalist id="bulk-import-class-suggestions">
              {classSuggestions.map((cls) => (
                <option key={cls} value={cls} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Default Section</label>
            <input
              type="text"
              value={defaultSectionName}
              onChange={(e) => setDefaultSectionName(e.target.value)}
              placeholder="A"
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-400"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Enrollment Batch Tag</label>
            <input
              type="text"
              value={sourceLabel}
              onChange={(e) => setSourceLabel(e.target.value)}
              placeholder="School Bulk Enrollment"
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-400"
            />
          </div>
        </div>

        {parsed.rows.length > 0 && !importResult ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-slate-800">
                Preview: {validationStats.total} row(s) detected ·{" "}
                <span className="text-emerald-700">{validationStats.readyCount} ready</span>
                {validationStats.missingCount > 0 ? (
                  <span className="ml-1.5 text-amber-700">
                    · {validationStats.missingCount} missing Name/Class (will skip)
                  </span>
                ) : null}
              </span>
              {validationStats.overLimit ? (
                <span className="font-semibold text-rose-600">
                  Exceeds 500-row batch limit
                </span>
              ) : null}
            </div>
            <div className="max-h-52 overflow-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-[11px]">
                <thead className="sticky top-0 bg-slate-100 text-slate-700">
                  <tr>
                    <th className="px-2.5 py-1.5">#</th>
                    <th className="px-2.5 py-1.5">Student Name</th>
                    <th className="px-2.5 py-1.5">Class &amp; Sec</th>
                    <th className="px-2.5 py-1.5">Roll / Adm No</th>
                    <th className="px-2.5 py-1.5">Guardian / Mobile</th>
                    <th className="px-2.5 py-1.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parsed.rows.slice(0, 50).map((r, idx) => {
                    const resolvedClass = (r.className || defaultClassName).trim();
                    const resolvedSec = (r.sectionName || defaultSectionName || "A").trim();
                    const isReady = Boolean((r.studentName || "").trim() && resolvedClass);
                    return (
                      <tr key={idx} className={isReady ? "" : "bg-amber-50/70"}>
                        <td className="px-2.5 py-1.5 text-slate-400">{idx + 1}</td>
                        <td className="px-2.5 py-1.5 font-medium text-slate-900">
                          {r.studentName || <span className="text-rose-600">(Missing)</span>}
                        </td>
                        <td className="px-2.5 py-1.5">
                          {resolvedClass ? (
                            `${resolvedClass} - ${resolvedSec}`
                          ) : (
                            <span className="text-rose-600">(Set Class / Default)</span>
                          )}
                        </td>
                        <td className="px-2.5 py-1.5 text-slate-600">
                          {r.rollNo || "-"} / {r.admissionNo || "Auto"}
                        </td>
                        <td className="px-2.5 py-1.5 text-slate-600">
                          {r.fatherName || "Parent"} · {r.guardianMobile || "-"}
                        </td>
                        <td className="px-2.5 py-1.5">
                          {isReady ? (
                            <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-700">
                              <CheckCircle2 className="h-3 w-3" /> Ready
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-800">
                              <AlertCircle className="h-3 w-3" /> Incomplete
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {parsed.rows.length > 50 ? (
              <p className="text-[11px] text-slate-500">
                Showing first 50 of {parsed.rows.length} rows. All valid rows will be imported.
              </p>
            ) : null}
          </div>
        ) : null}

        {importResult ? (
          <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
            <div className="flex items-center gap-2 font-bold text-emerald-900">
              <Sparkles className="h-4 w-4 text-emerald-600" />
              <span>
                Enrolled {importResult.importedCount} student(s) cleanly into School Directory
                {importResult.skippedCount > 0 ? ` · ${importResult.skippedCount} skipped` : ""}
              </span>
            </div>

            {importResult.errors.length > 0 ? (
              <div className="max-h-36 overflow-auto rounded-lg border border-amber-200 bg-white p-2">
                <p className="mb-1 font-semibold text-amber-800">
                  Skipped Rows ({importResult.errors.length}):
                </p>
                <ul className="space-y-1 text-[11px] text-slate-700">
                  {importResult.errors.map((err, i) => (
                    <li key={i}>
                      <strong>Row {err.rowNumber}</strong> ({err.studentName}): {err.reason}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <Button type="button" variant="outline" onClick={onClose}>
            {importResult ? "Close" : "Cancel"}
          </Button>
          {!importResult ? (
            <Button
              type="submit"
              disabled={
                submitting ||
                validationStats.readyCount === 0 ||
                validationStats.overLimit
              }
              className="bg-blue-600 text-white hover:bg-blue-700"
              leftIcon={
                submitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )
              }
            >
              {submitting
                ? "Importing Students..."
                : `Enroll ${validationStats.readyCount} Student(s)`}
            </Button>
          ) : (
            <Button type="button" variant="outline" onClick={handleReset}>
              Import Another Batch
            </Button>
          )}
        </div>
      </form>
    </Modal>
  );
};
