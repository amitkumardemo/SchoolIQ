import React from "react";
import { AlertTriangle, CheckCircle2, ShieldCheck, XCircle } from "lucide-react";

export const dynamic = "force-dynamic";

interface VerifyResponse {
  status: "VALID" | "REVOKED" | "SUPERSEDED" | "INVALID" | "NOT_FOUND";
  valid: boolean;
  verificationId?: string;
  schoolName?: string;
  documentType?: string;
  academicSession?: string;
  versionNumber?: number;
  issueDate?: string;
  integrityHashPrefix?: string;
}

async function fetchVerification(code: string): Promise<VerifyResponse> {
  const base = process.env.BACKEND_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
  try {
    const res = await fetch(`${base.replace(/\/$/, "")}/api/report-card/verify/${encodeURIComponent(code)}`, {
      cache: "no-store",
    });
    if (!res.ok) return { status: "NOT_FOUND", valid: false };
    return (await res.json()) as VerifyResponse;
  } catch {
    return { status: "NOT_FOUND", valid: false };
  }
}

export default async function VerifyMarksheetPage({
  params,
}: {
  params: Promise<{ verificationId: string }>;
}) {
  const { verificationId } = await params;
  const result = await fetchVerification(verificationId);

  const isValid = result.status === "VALID";
  const isSuperseded = result.status === "SUPERSEDED";

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
        <div className="bg-gradient-to-r from-[#0B1E47] to-[#1D4ED8] px-6 py-5 text-white">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-8 w-8 text-sky-300" />
            <div>
              <h1 className="text-lg font-extrabold tracking-tight">
                Digital Marksheet Verification
              </h1>
              <p className="text-xs text-sky-100">
                AnvayRobo SchoolIQ Official Zero-PII Document Check
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-4 p-6">
          <div
            className={`flex items-center gap-3 rounded-2xl p-4 ${
              isValid
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : isSuperseded
                  ? "bg-amber-50 text-amber-800 border border-amber-200"
                  : "bg-rose-50 text-rose-800 border border-rose-200"
            }`}
          >
            {isValid ? (
              <CheckCircle2 className="h-8 w-8 shrink-0 text-emerald-600" />
            ) : isSuperseded ? (
              <AlertTriangle className="h-8 w-8 shrink-0 text-amber-600" />
            ) : (
              <XCircle className="h-8 w-8 shrink-0 text-rose-600" />
            )}
            <div>
              <p className="text-sm font-black uppercase">Status: {result.status}</p>
              <p className="text-xs font-medium">
                {isValid
                  ? "This report card is authentic and verified by the issuing school."
                  : isSuperseded
                    ? "A newer corrected version of this report card has been issued."
                    : "No valid issued record matches this verification ID."}
              </p>
            </div>
          </div>

          <div className="space-y-2 rounded-2xl border border-slate-100 bg-slate-50 p-4 text-xs">
            <div className="flex justify-between">
              <span className="font-semibold text-slate-500">Verification ID</span>
              <span className="font-mono font-bold text-slate-900">{verificationId}</span>
            </div>
            {result.schoolName && (
              <div className="flex justify-between">
                <span className="font-semibold text-slate-500">Issuing School</span>
                <span className="font-bold text-slate-900">{result.schoolName}</span>
              </div>
            )}
            {result.documentType && (
              <div className="flex justify-between">
                <span className="font-semibold text-slate-500">Document Type</span>
                <span className="font-bold text-slate-900">{result.documentType}</span>
              </div>
            )}
            {result.academicSession && (
              <div className="flex justify-between">
                <span className="font-semibold text-slate-500">Academic Session</span>
                <span className="font-bold text-slate-900">{result.academicSession}</span>
              </div>
            )}
            {result.versionNumber !== undefined && (
              <div className="flex justify-between">
                <span className="font-semibold text-slate-500">Version</span>
                <span className="font-bold text-slate-900">v{result.versionNumber}</span>
              </div>
            )}
            {result.issueDate && (
              <div className="flex justify-between">
                <span className="font-semibold text-slate-500">Issue Date</span>
                <span className="font-bold text-slate-900">
                  {new Date(result.issueDate).toLocaleDateString()}
                </span>
              </div>
            )}
            {result.integrityHashPrefix && (
              <div className="flex justify-between">
                <span className="font-semibold text-slate-500">SHA-256 Proof</span>
                <span className="font-mono font-bold text-emerald-700">
                  {result.integrityHashPrefix}...
                </span>
              </div>
            )}
          </div>

          <p className="text-center text-[10px] font-medium text-slate-400">
            For student privacy, marks and personal details are never exposed on the public verification portal.
          </p>
        </div>
      </div>
    </main>
  );
}
