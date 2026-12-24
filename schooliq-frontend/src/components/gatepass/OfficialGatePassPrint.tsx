/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Printer, CheckCircle2, ShieldCheck, Lock } from "lucide-react";
import { resolveMediaSrc } from "@/lib/studentMappers";

export interface OfficialPassPrintData {
  id: string;
  passNo: string;
  category: "STUDENT" | "STAFF" | "VISITOR";
  personName: string;
  personCode?: string;
  classOrDepartment?: string;
  fatherName?: string;
  photoUrl?: string;
  maskedMobile?: string;
  purpose: string;
  reason: string;
  requestDate: string;
  requestTime: string;
  approvedByName?: string;
  driverName?: string;
  busLabel?: string;
  status: string;
  qrToken?: string;
}

export interface OfficialSchoolPrintMeta {
  name: string;
  tagline?: string;
  address?: string;
  affiliationBoard?: string;
  affiliationNo?: string;
  logoUrl?: string;
  phone?: string;
}

interface OfficialGatePassPrintProps {
  pass: OfficialPassPrintData;
  school: OfficialSchoolPrintMeta;
  compact?: boolean;
}

export const OfficialGatePassPrint: React.FC<OfficialGatePassPrintProps> = ({
  pass,
  school,
  compact = false,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState("");
  const isApprovedOrDone =
    pass.status === "APPROVED" ||
    pass.status === "EXIT_COMPLETED" ||
    Boolean(pass.qrToken);

  // QR contains ONLY the signed opaque pass token (never sensitive PII)
  const qrPayload = pass.qrToken || pass.passNo;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrPayload, {
      width: 240,
      margin: 1,
      color: { dark: "#0B2545", light: "#FFFFFF" },
      errorCorrectionLevel: "M",
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [qrPayload]);

  const logoSrc = resolveMediaSrc(school.logoUrl);
  const photoSrc = resolveMediaSrc(pass.photoUrl);

  return (
    <div className="space-y-3">
      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 12mm;
          }
          body * {
            visibility: hidden !important;
          }
          .official-gatepass-print-root,
          .official-gatepass-print-root * {
            visibility: visible !important;
          }
          .official-gatepass-print-root {
            position: fixed !important;
            left: 50% !important;
            top: 12mm !important;
            transform: translateX(-50%) !important;
            width: 140mm !important;
            margin: 0 !important;
            background: #ffffff !important;
            color: #0f172a !important;
            box-shadow: none !important;
          }
        }
      `}</style>

      <div
        className={`official-gatepass-print-root bg-white text-slate-900 border-2 border-[#0D3B66] rounded-2xl overflow-hidden shadow-sm mx-auto ${
          compact ? "max-w-[340px]" : "max-w-[460px]"
        }`}
      >
        {/* Top School Header */}
        <div className="bg-gradient-to-r from-[#0B2B5B] via-[#0E4D7A] to-[#0D7377] text-white px-4 py-3 text-center">
          <div className="flex items-center justify-center gap-2.5">
            {logoSrc && (
              <img
                src={logoSrc}
                alt={school.name}
                className="h-11 w-11 rounded-full bg-white p-0.5 object-contain shrink-0"
              />
            )}
            <div className="text-left">
              <h3 className="text-sm font-extrabold tracking-tight leading-tight">
                {school.name}
              </h3>
              {school.tagline && (
                <p className="text-[10px] text-teal-100 leading-tight">{school.tagline}</p>
              )}
            </div>
          </div>
          {school.address && (
            <p className="text-[9.5px] text-slate-100 mt-1.5 leading-snug">
              {school.address}
            </p>
          )}
          <p className="text-[9.5px] font-semibold text-teal-200 mt-0.5">
            Affiliated to {school.affiliationBoard || "CBSE, New Delhi"}
            {school.affiliationNo ? ` · Aff. No: ${school.affiliationNo}` : ""}
          </p>
        </div>

        {/* Heading + Pass ID */}
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-center">
          <div className="text-xs font-black tracking-[0.16em] uppercase text-[#0B2B5B]">
            {pass.category === "STAFF" ? "STAFF GATE PASS" : "STUDENT GATE PASS"}
          </div>
          <div className="mt-1 inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#0B2B5B] text-white text-[11px] font-bold tracking-wider">
            <span>Pass ID: {pass.passNo}</span>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 space-y-3 text-xs">
          <div className="flex items-start gap-3">
            <div className="h-20 w-16 rounded-xl border border-slate-200 bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center text-[10px] font-bold text-slate-400">
              {photoSrc ? (
                <img
                  src={photoSrc}
                  alt={pass.personName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>PHOTO</span>
              )}
            </div>
            <div className="flex-1 space-y-1 text-[11px]">
              <div className="font-extrabold text-sm text-[#0B2B5B]">
                {pass.personName}
              </div>
              <div className="text-slate-700">
                <span className="font-semibold">
                  {pass.category === "STAFF" ? "Staff ID:" : "Adm. No.:"}
                </span>{" "}
                {pass.personCode || "—"}
              </div>
              <div className="text-slate-700">
                <span className="font-semibold">
                  {pass.category === "STAFF" ? "Department:" : "Class:"}
                </span>{" "}
                {pass.classOrDepartment || "—"}
              </div>
              {pass.fatherName && pass.category === "STUDENT" && (
                <div className="text-slate-700">
                  <span className="font-semibold">Father:</span> {pass.fatherName}
                </div>
              )}
              {pass.maskedMobile && (
                <div className="text-slate-600">
                  <span className="font-semibold">Mobile:</span> {pass.maskedMobile}
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 space-y-1 text-[11px]">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 font-semibold">Purpose:</span>
              <span className="font-bold text-slate-900">{pass.purpose}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 font-semibold">Date &amp; Time:</span>
              <span className="font-bold text-slate-900">
                {pass.requestDate} · {pass.requestTime}
              </span>
            </div>
            {pass.approvedByName && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 font-semibold">Approved By:</span>
                <span className="font-bold text-slate-900">{pass.approvedByName}</span>
              </div>
            )}
            {(pass.driverName || pass.busLabel) && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 font-semibold">Driver:</span>
                <span className="font-bold text-slate-900">
                  {pass.busLabel || pass.driverName}
                </span>
              </div>
            )}
            <div className="pt-1 border-t border-slate-200 text-slate-700">
              <span className="font-semibold text-slate-500">Reason:</span> {pass.reason}
            </div>
          </div>

          {/* QR Code */}
          <div className="flex flex-col items-center pt-1">
            {isApprovedOrDone ? (
              qrDataUrl && (
                <img
                  src={qrDataUrl}
                  alt={pass.passNo}
                  className="h-28 w-28 object-contain border border-slate-200 rounded-lg p-1 bg-white"
                />
              )
            ) : (
              <div className="h-28 w-28 rounded-lg border border-dashed border-amber-400 bg-amber-50 flex flex-col items-center justify-center text-center p-2 text-amber-800">
                <Lock className="h-5 w-5 mb-1" />
                <span className="text-[10px] font-bold">
                  QR Locked Until Approved
                </span>
              </div>
            )}

            <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              {isApprovedOrDone ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>
                    {pass.status === "EXIT_COMPLETED"
                      ? "Exit Completed"
                      : "Valid for Exit · Thank you!"}
                  </span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-3.5 w-3.5 text-amber-600" />
                  <span className="text-amber-700">Status: {pass.status.replace(/_/g, " ")}</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {!compact && (
        <div className="flex justify-center gap-2 print:hidden">
          <button
            type="button"
            title={
              isApprovedOrDone
                ? "Print / Save PDF (A4 Gate Pass)"
                : "Approval Required Before Printing"
            }
            aria-label="Print A4 Gate Pass"
            disabled={!isApprovedOrDone}
            onClick={() => window.print()}
            className="uiverse-pill-btn bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
          >
            <span className="uiverse-pill-icon"><Printer className="h-4 w-4" /></span>
            <span className="uiverse-pill-label">
              {isApprovedOrDone
                ? "Print A4 Pass"
                : "Approval Required"}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
