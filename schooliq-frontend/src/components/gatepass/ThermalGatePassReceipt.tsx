/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Printer } from "lucide-react";
import { resolveMediaSrc } from "@/lib/studentMappers";

export interface ThermalPassData {
  passNo: string;
  personName: string;
  className?: string;
  admissionNo?: string;
  passType: string;
  passValidity: string;
  accompanyingPerson?: string;
  authorizedPersonName?: string;
  requestedExitAt?: string;
  reason?: string;
}

export interface ThermalSchoolMeta {
  name: string;
  tagline?: string;
  address?: string;
  affiliationBoard?: string;
  logoUrl?: string;
}

interface ThermalGatePassReceiptProps {
  pass: ThermalPassData;
  school: ThermalSchoolMeta;
  showPrintButton?: boolean;
}

export const ThermalGatePassReceipt: React.FC<ThermalGatePassReceiptProps> = ({
  pass,
  school,
  showPrintButton = true,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState("");

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(pass.passNo || "GATEPASS", {
      width: 220,
      margin: 1,
      color: { dark: "#000000", light: "#FFFFFF" },
      errorCorrectionLevel: "M",
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pass.passNo]);

  const logoSrc = resolveMediaSrc(school.logoUrl);

  return (
    <div className="space-y-4">
      <style jsx global>{`
        @media print {
          @page {
            size: 72mm auto;
            margin: 0mm;
          }
          body * {
            visibility: hidden !important;
          }
          .thermal-gatepass-print-root,
          .thermal-gatepass-print-root * {
            visibility: visible !important;
          }
          .thermal-gatepass-print-root {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 72mm !important;
            margin: 0 !important;
            padding: 3mm 3mm 6mm 3mm !important;
            background: #ffffff !important;
            color: #000000 !important;
            box-shadow: none !important;
            border: none !important;
          }
        }
      `}</style>

      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed max-w-md mx-auto text-center print:hidden">
        Select <strong>POS80</strong> with <strong>72mm</strong> paper width for the{" "}
        <strong>80mm</strong> roll (KP307-UEWB). Set margins to <strong>None</strong>, scale to{" "}
        <strong>100%</strong>, and turn off &ldquo;Headers and footers&rdquo;. Choose a paper
        length that fits the entire pass on one page.
      </p>

      {/* 72mm Printable Receipt (fits 80mm thermal roll with 4mm side safety) */}
      <div className="thermal-gatepass-print-root mx-auto w-[72mm] bg-white text-black border border-slate-300 shadow-sm p-3 text-center font-sans">
        {logoSrc && (
          <div className="flex justify-center mb-1.5">
            <img
              src={logoSrc}
              alt={school.name}
              className="h-11 w-11 object-contain grayscale contrast-125"
            />
          </div>
        )}

        <div className="text-[13px] font-extrabold tracking-tight leading-tight text-black">
          {school.name}
        </div>
        {school.tagline && (
          <div className="text-[9.5px] font-semibold text-black mt-0.5">{school.tagline}</div>
        )}
        {school.address && (
          <div className="text-[8.5px] font-semibold uppercase leading-snug text-black mt-0.5">
            {school.address}
          </div>
        )}
        {school.affiliationBoard && (
          <div className="text-[8.5px] font-medium text-black mt-0.5">
            Affiliated to {school.affiliationBoard}
          </div>
        )}

        <div className="text-[13px] font-black tracking-[0.18em] uppercase text-black mt-2 mb-1.5">
          GATE PASS
        </div>

        <div className="border-t border-black pt-2 pb-1">
          <div className="text-[13px] font-extrabold uppercase tracking-wide text-black">
            {pass.personName}
          </div>
          {(pass.className || pass.admissionNo) && (
            <div className="text-[9.5px] font-semibold text-black mt-0.5">
              {[pass.className, pass.admissionNo ? `Adm: ${pass.admissionNo}` : ""]
                .filter(Boolean)
                .join(" · ")}
            </div>
          )}
          <div className="text-[9px] text-black mt-0.5">
            {pass.passType} · {pass.passValidity}
          </div>
          {pass.authorizedPersonName && (
            <div className="text-[9px] text-black mt-0.5">
              With: {pass.authorizedPersonName}
              {pass.accompanyingPerson ? ` (${pass.accompanyingPerson})` : ""}
            </div>
          )}
        </div>

        {qrDataUrl && (
          <div className="flex justify-center my-2">
            <img src={qrDataUrl} alt={pass.passNo} className="w-[38mm] h-[38mm] object-contain" />
          </div>
        )}

        <div className="border-t border-dashed border-black pt-2 mt-1">
          <div className="text-[8.5px] font-bold tracking-widest uppercase text-black">
            GATE PASS ID
          </div>
          <div className="text-[11.5px] font-black tracking-wider text-black mt-0.5">
            {pass.passNo}
          </div>
          <div className="text-[9px] font-medium text-black mt-1">
            Please present this pass at the school gate.
          </div>
        </div>
      </div>

      {showPrintButton && (
        <div className="flex justify-center print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="cursor-pointer inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm"
          >
            <Printer className="h-4 w-4" />
            <span>Print 80mm Thermal Gate Pass</span>
          </button>
        </div>
      )}
    </div>
  );
};
