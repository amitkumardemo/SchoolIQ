"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatedDownloadButton } from "@/components/ui/AnimatedDownloadButton";
import {
  Award,
  CheckCircle2,
  FileDown,
  Image as ImageIcon,
  Loader2,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import {
  apiFetchExamBranding,
  apiUpdateExamBranding,
  type ExamBrandingDto,
} from "@/services/examinationsApiService";

export default function ExamBrandingSettingsView() {
  const [branding, setBranding] = useState<ExamBrandingDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [downloadingSample, setDownloadingSample] = useState(false);
  const [uploadingOlympiad, setUploadingOlympiad] = useState(false);
  const [uploadingSignature, setUploadingSignature] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [olympiadLogoUrl, setOlympiadLogoUrl] = useState<string | null>(null);
  const [coordinatorSignatureUrl, setCoordinatorSignatureUrl] = useState<string | null>(null);
  const [coordinatorName, setCoordinatorName] = useState("Exam Co-ordinator");
  const [coordinatorDesignation, setCoordinatorDesignation] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const res = await apiFetchExamBranding();
      if (!active) return;
      if (res.success && res.data) {
        setBranding(res.data);
        setOlympiadLogoUrl(res.data.olympiadLogoUrl);
        setCoordinatorSignatureUrl(res.data.coordinatorSignatureUrl);
        setCoordinatorName(res.data.coordinatorName || "Exam Co-ordinator");
        setCoordinatorDesignation(res.data.coordinatorDesignation || res.data.schoolName || "");
      } else {
        setError(res.error || "Failed to load exam branding settings.");
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const uploadImage = async (
    file: File,
    folder: string,
    setBusy: (v: boolean) => void,
    onSuccess: (url: string) => void
  ) => {
    setError(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", folder);
      if (branding?.schoolCode) {
        formData.append("schoolCode", branding.schoolCode);
      }
      const resp = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const json = await resp.json();
      if (!resp.ok || !json?.success || !json?.url) {
        throw new Error(json?.error || "Upload failed");
      }
      onSuccess(json.url);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to upload image.");
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSaving(true);
    const res = await apiUpdateExamBranding({
      olympiadLogoUrl,
      coordinatorSignatureUrl,
      coordinatorName,
      coordinatorDesignation,
      resultCardTemplate: "OLYMPIAD_CLASSIC",
    });
    setSaving(false);
    if (res.success && res.data) {
      setBranding(res.data);
      setSuccessMsg("Exam branding saved! All OMR Result Cards will now use these assets.");
    } else {
      setError(res.error || "Failed to save exam branding.");
    }
  };

  const handleDownloadSamplePdf = async () => {
    setError(null);
    setDownloadingSample(true);
    try {
      const resp = await fetch("/api/examinations/branding/test-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!resp.ok) {
        throw new Error(`Failed to generate sample PDF (HTTP ${resp.status})`);
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Sample_Result_Card_${branding?.schoolCode || "SCHOOL"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to download sample PDF.");
    } finally {
      setDownloadingSample(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Exam Branding
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <AnimatedDownloadButton
            label="Sample PDF"
            doneLabel="Open"
            disabled={downloadingSample}
            onClick={handleDownloadSamplePdf}
            title="Preview Sample PDF"
          />
          <Link
            href="/examination/omr-scanner"
            className="inline-flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200"
          >
            Back to OMR Scanner
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* School Info (Read-only from Tenant Settings) */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white">
            {branding?.schoolLogoUrl ? (
              <img
                src={branding.schoolLogoUrl}
                alt="School Logo"
                className="h-full w-full object-contain p-1"
              />
            ) : (
              <ImageIcon className="h-6 w-6 text-slate-400" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                {branding?.schoolName || "School Name"}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800">
                <ShieldCheck className="h-3 w-3" />
                Auto-fetched from School Profile
              </span>
            </div>
            <p className="text-sm text-slate-600">
              {branding?.schoolAddress || "School address not set"}
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        <div className="grid gap-6 md:grid-cols-2">
          {/* Olympiad Logo */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <Award className="h-5 w-5 text-amber-500" />
              <h3 className="font-semibold text-slate-900">Olympiad / Exam Logo</h3>
            </div>
            <p className="mb-4 text-xs text-slate-500">
              Appears on the top-right of the Official OMR Result Card. If not uploaded, a
              classic Gold Olympiad badge is rendered automatically.
            </p>
            <div className="mb-4 flex h-32 items-center justify-center rounded-lg border-2 border-dashed border-slate-200 bg-slate-50">
              {olympiadLogoUrl ? (
                <img
                  src={olympiadLogoUrl}
                  alt="Olympiad Logo"
                  className="max-h-28 max-w-full object-contain p-2"
                />
              ) : (
                <span className="text-xs text-slate-400">Using default Gold Olympiad badge</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-700">
                {uploadingOlympiad ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                Upload Logo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      uploadImage(file, "exam-branding", setUploadingOlympiad, setOlympiadLogoUrl);
                    }
                  }}
                />
              </label>
              {olympiadLogoUrl && (
                <button
                  type="button"
                  title="Remove Olympiad Logo"
                  aria-label="Remove Olympiad Logo"
                  onClick={() => setOlympiadLogoUrl(null)}
                  className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 text-red-600 hover:bg-red-50"
                >
                  <span className="uiverse-pill-icon"><Trash2 className="h-3.5 w-3.5" /></span>
                  <span className="uiverse-pill-label">Remove</span>
                </button>
              )}
            </div>
          </div>

          {/* Coordinator Signature */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <ImageIcon className="h-5 w-5 text-blue-600" />
              <h3 className="font-semibold text-slate-900">Exam Co-ordinator Signature</h3>
            </div>
            <p className="mb-4 text-xs text-slate-500">
              Appears above the Co-ordinator name &amp; designation at the bottom-right of the
              Result Card. Use a transparent PNG for best results.
            </p>
            <div className="mb-4 flex h-32 items-center justify-center rounded-lg border-2 border-dashed border-slate-200 bg-slate-50">
              {coordinatorSignatureUrl ? (
                <img
                  src={coordinatorSignatureUrl}
                  alt="Coordinator Signature"
                  className="max-h-24 max-w-full object-contain p-2"
                />
              ) : (
                <span className="text-xs text-slate-400">No signature uploaded</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-700">
                {uploadingSignature ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                Upload Signature
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      uploadImage(
                        file,
                        "exam-branding",
                        setUploadingSignature,
                        setCoordinatorSignatureUrl
                      );
                    }
                  }}
                />
              </label>
              {coordinatorSignatureUrl && (
                <button
                  type="button"
                  title="Remove Signature"
                  aria-label="Remove Signature"
                  onClick={() => setCoordinatorSignatureUrl(null)}
                  className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 text-red-600 hover:bg-red-50"
                >
                  <span className="uiverse-pill-icon"><Trash2 className="h-3.5 w-3.5" /></span>
                  <span className="uiverse-pill-label">Remove</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Coordinator Name & Designation */}
        <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Co-ordinator Name / Title
            </label>
            <input
              type="text"
              value={coordinatorName}
              onChange={(e) => setCoordinatorName(e.target.value)}
              placeholder="Exam Co-ordinator"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Designation / School Subtitle
            </label>
            <input
              type="text"
              value={coordinatorDesignation}
              onChange={(e) => setCoordinatorDesignation(e.target.value)}
              placeholder={branding?.schoolName || "School Name"}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            title="Save Exam Branding"
            aria-label="Save Exam Branding"
            disabled={saving}
            className="uiverse-pill-btn bg-blue-600 text-white shadow-sm hover:bg-blue-700"
          >
            <span className="uiverse-pill-icon">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            </span>
            <span className="uiverse-pill-label">Save Branding</span>
          </button>
        </div>
      </form>
    </div>
  );
}

