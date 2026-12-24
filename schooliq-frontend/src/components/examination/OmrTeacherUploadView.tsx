"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  CheckCircle2,
  FileUp,
  Loader2,
  ShieldCheck,
  ArrowRight,
  Users,
  RefreshCw,
} from "lucide-react";
import { OmrCameraCaptureModal } from "./OmrCameraCaptureModal";
import { apiUploadOmrScan } from "@/services/examinationsApiService";
import { getActiveAuthSession } from "@/services/masterAdminStore";
import { normalizeRole } from "@/lib/rbac";

interface DutyItem {
  id: string;
  examId: string;
  examTitle?: string | null;
  classId: string;
  className: string;
  status: string;
  uploadedCount: number;
  totalStudents?: number;
  uploadedStudents?: number;
}

export default function OmrTeacherUploadView() {
  const [isTeacher, setIsTeacher] = useState(true);
  const [duties, setDuties] = useState<DutyItem[]>([]);
  const [selectedDutyId, setSelectedDutyId] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadMyDuties = useCallback(async () => {
    try {
      const role = normalizeRole(getActiveAuthSession()?.user?.role);
      const resp = await fetch("/api/examinations/omr-duties/my", {
        cache: "no-store",
      });
      const json = await resp.json();
      setIsTeacher(role === "TEACHER");
      if (resp.ok && json?.success && Array.isArray(json.duties)) {
        setDuties(json.duties);
        setSelectedDutyId((prev) =>
          prev && json.duties.some((d: DutyItem) => d.id === prev)
            ? prev
            : json.duties[0]?.id || ""
        );
      }
    } catch {
      setErrorMsg("Unable to load assigned classes.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const role = normalizeRole(getActiveAuthSession()?.user?.role);
    fetch("/api/examinations/omr-duties/my", { cache: "no-store" })
      .then((resp) => resp.json().then((json) => ({ ok: resp.ok, json })))
      .then(({ ok, json }) => {
        if (!active) return;
        setIsTeacher(role === "TEACHER");
        if (ok && json?.success && Array.isArray(json.duties)) {
          setDuties(json.duties);
          setSelectedDutyId((prev) =>
            prev && json.duties.some((d: DutyItem) => d.id === prev)
              ? prev
              : json.duties[0]?.id || ""
          );
        }
      })
      .catch(() => {
        if (active) setErrorMsg("Unable to load assigned classes.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedDuty = duties.find((d) => d.id === selectedDutyId) || null;

  const handleUpload = async (file: File) => {
    if (!selectedDuty) {
      setErrorMsg("Please select your assigned class first.");
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);
    setUploading(true);
    const res = await apiUploadOmrScan({
      examId: selectedDuty.examId,
      classId: selectedDuty.classId,
      dutyId: selectedDuty.id,
      file,
      allowDuplicate: true,
    });
    setUploading(false);
    if (!res.success) {
      setErrorMsg(res.error || "Upload failed. Please try again.");
      return;
    }
    setSuccessMsg(
      `${selectedDuty.className} ke OMR sheets Centralized Class Hub mein bhej diye gaye! Processing complete hote hi count update ho jayega.`
    );
    await loadMyDuties();
    setTimeout(() => {
      void loadMyDuties();
    }, 2500);
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
      </div>
    );
  }

  const uploadedVal = selectedDuty?.uploadedStudents ?? selectedDuty?.uploadedCount ?? 0;
  const totalVal = selectedDuty?.totalStudents ?? 0;

  return (
    <div className="mx-auto max-w-lg space-y-5 p-4 pb-16">
      <div className="rounded-2xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#111B30] p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-blue-700 dark:text-sky-400">
            <ShieldCheck className="h-5 w-5" />
            <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Teacher OMR Upload
            </h1>
          </div>
          <button
            type="button"
            onClick={() => void loadMyDuties()}
            title="Refresh Assigned Classes"
            aria-label="Refresh Assigned Classes"
            className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 dark:border-[#253456] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#182542]"
          >
            <span className="uiverse-pill-icon"><RefreshCw className="h-3.5 w-3.5" /></span>
            <span className="uiverse-pill-label">Refresh</span>
          </button>
        </div>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          Apni assigned duty select karein aur phone camera ya PDF se OMR sheets upload karein — mixed class/exam sheets QR se automatically apne sahi Exam aur Answer Key par route ho jayengi.
        </p>
      </div>

      {duties.length === 0 ? (
        <div className="rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/15 p-5 text-center text-sm text-amber-800 dark:text-amber-300 space-y-3">
          <p>Abhi aapko koi exam class assign nahi hui hai. School Admin se contact karein.</p>
          {!isTeacher && (
            <Link
              href="/examination/omr-scanner"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
            >
              Open Centralized Class Hub <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4 rounded-2xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#111B30] p-5 shadow-sm">
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Assigned Class &amp; Exam
            </label>
            <select
              value={selectedDutyId}
              onChange={(e) => setSelectedDutyId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3.5 py-3 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            >
              {duties.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.className}
                  {d.examTitle ? ` — ${d.examTitle}` : ""}
                </option>
              ))}
            </select>
          </div>

          {selectedDuty && (
            <div className="flex items-center justify-between rounded-xl border border-blue-100 dark:border-blue-500/25 bg-blue-50/60 dark:bg-blue-500/10 px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2 font-semibold text-blue-900 dark:text-sky-300">
                <Users className="h-4 w-4 text-blue-600 dark:text-sky-400" />
                <span>
                  {totalVal > 0
                    ? `${uploadedVal} / ${totalVal} Students Uploaded`
                    : `${uploadedVal} OMR(s) Uploaded`}
                </span>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  selectedDuty.status === "EVALUATED"
                    ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300"
                    : selectedDuty.status === "UPLOADED"
                    ? "bg-blue-100 dark:bg-blue-500/25 text-blue-800 dark:text-sky-300"
                    : "bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300"
                }`}
              >
                {selectedDuty.status}
              </span>
            </div>
          )}

          <button
            type="button"
            disabled={uploading}
            onClick={() => setShowCamera(true)}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-blue-600 px-5 py-4 text-base font-bold text-white shadow-sm hover:bg-blue-700 active:scale-[0.99] disabled:opacity-50"
          >
            {uploading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Camera className="h-5 w-5" />
            )}
            Scan with Camera
          </button>

          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl border-2 border-slate-300 dark:border-[#253456] bg-slate-50 dark:bg-[#182542] px-5 py-4 text-base font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1E2E52] active:scale-[0.99] disabled:opacity-50"
          >
            <FileUp className="h-5 w-5 text-blue-600 dark:text-sky-400" />
            Upload PDF / Photo
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,image/png,image/jpeg"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleUpload(f);
              e.target.value = "";
            }}
          />

          {errorMsg && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-500/15 p-3.5 text-sm font-medium text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-500/15 p-4 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{successMsg}</span>
            </div>
          )}
        </div>
      )}

      {!isTeacher && (
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#111B30] p-4 shadow-sm">
          <div>
            <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
              Admin OMR Command Hub
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Class-wise uploads, schools, boys/girls stats aur on-demand results dekhein.
            </p>
          </div>
          <Link
            href="/examination/omr-scanner"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700"
          >
            Class Hub <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      <OmrCameraCaptureModal
        open={showCamera}
        onClose={() => setShowCamera(false)}
        onCaptureFile={(file) => void handleUpload(file)}
      />
    </div>
  );
}
