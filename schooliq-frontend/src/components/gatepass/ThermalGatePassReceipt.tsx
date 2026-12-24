/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, Printer } from "lucide-react";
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
  qrToken?: string;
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
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(pass.qrToken || pass.passNo || "GATEPASS", {
      width: 320,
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
  }, [pass.qrToken, pass.passNo]);

  const logoSrc = resolveMediaSrc(school.logoUrl);

  const loadImage = (src: string): Promise<HTMLImageElement | null> =>
    new Promise((resolve) => {
      if (!src) return resolve(null);
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });

  const wrapLines = (
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number,
  ): string[] => {
    const words = text.trim().split(/\s+/);
    const lines: string[] = [];
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    return lines;
  };

  const handleDownloadThermalPng = async () => {
    setDownloading(true);
    try {
      // 72mm printable width at 203 DPI thermal standard = 576px
      const W = 576;
      const PAD_X = 28;
      const CONTENT_W = W - PAD_X * 2;
      const CENTER_X = W / 2;

      const [logoImg, qrImg] = await Promise.all([
        logoSrc ? loadImage(logoSrc) : Promise.resolve(null),
        qrDataUrl ? loadImage(qrDataUrl) : Promise.resolve(null),
      ]);

      const measureCanvas = document.createElement("canvas");
      const mCtx = measureCanvas.getContext("2d");
      if (!mCtx) return;

      const taglineLines = school.tagline
        ? (() => {
            mCtx.font = "600 18px sans-serif";
            return wrapLines(mCtx, school.tagline, CONTENT_W);
          })()
        : [];
      const addressLines = school.address
        ? (() => {
            mCtx.font = "600 16px sans-serif";
            return wrapLines(mCtx, school.address.toUpperCase(), CONTENT_W);
          })()
        : [];
      const schoolNameLines = (() => {
        mCtx.font = "800 26px sans-serif";
        return wrapLines(mCtx, school.name, CONTENT_W);
      })();

      // Calculate exact height dynamically
      let totalH = 28;
      if (logoImg) totalH += 88 + 12;
      totalH += schoolNameLines.length * 32;
      if (taglineLines.length) totalH += 6 + taglineLines.length * 23;
      if (addressLines.length) totalH += 6 + addressLines.length * 21;
      if (school.affiliationBoard) totalH += 6 + 22;
      totalH += 44; // GATE PASS title + spacing
      totalH += 18; // solid divider + top pad
      totalH += 32; // personName
      if (pass.className || pass.admissionNo) totalH += 24;
      totalH += 22; // passType + passValidity
      if (pass.authorizedPersonName) totalH += 22;
      if (qrImg) totalH += 18 + 290 + 18;
      totalH += 20; // dashed divider + top pad
      totalH += 22; // GATE PASS ID label
      totalH += 30; // passNo
      totalH += 26; // footer note
      totalH += 28; // bottom margin

      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = totalH;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Crisp white background
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, W, totalH);
      ctx.fillStyle = "#000000";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";

      let y = 28;

      if (logoImg) {
        const size = 88;
        ctx.save();
        ctx.filter = "grayscale(100%) contrast(125%)";
        ctx.drawImage(logoImg, CENTER_X - size / 2, y, size, size);
        ctx.restore();
        y += size + 12;
      }

      ctx.font = "800 26px sans-serif";
      for (const line of schoolNameLines) {
        ctx.fillText(line, CENTER_X, y);
        y += 32;
      }

      if (taglineLines.length) {
        y += 6;
        ctx.font = "600 18px sans-serif";
        for (const line of taglineLines) {
          ctx.fillText(line, CENTER_X, y);
          y += 23;
        }
      }

      if (addressLines.length) {
        y += 6;
        ctx.font = "600 16px sans-serif";
        for (const line of addressLines) {
          ctx.fillText(line, CENTER_X, y);
          y += 21;
        }
      }

      if (school.affiliationBoard) {
        y += 6;
        ctx.font = "500 16px sans-serif";
        ctx.fillText(`Affiliated to ${school.affiliationBoard}`, CENTER_X, y);
        y += 22;
      }

      y += 14;
      ctx.font = "900 24px sans-serif";
      ctx.fillText("G A T E   P A S S", CENTER_X, y);
      y += 30;

      // Solid divider
      ctx.strokeStyle = "#000000";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(PAD_X, y);
      ctx.lineTo(W - PAD_X, y);
      ctx.stroke();
      y += 18;

      ctx.font = "800 25px sans-serif";
      ctx.fillText(pass.personName.toUpperCase(), CENTER_X, y);
      y += 32;

      if (pass.className || pass.admissionNo) {
        ctx.font = "600 18px sans-serif";
        const sub = [
          pass.className,
          pass.admissionNo ? `Adm: ${pass.admissionNo}` : "",
        ]
          .filter(Boolean)
          .join(" · ");
        ctx.fillText(sub, CENTER_X, y);
        y += 24;
      }

      ctx.font = "500 17px sans-serif";
      ctx.fillText(`${pass.passType} · ${pass.passValidity}`, CENTER_X, y);
      y += 22;

      if (pass.authorizedPersonName) {
        const withText = `With: ${pass.authorizedPersonName}${
          pass.accompanyingPerson ? ` (${pass.accompanyingPerson})` : ""
        }`;
        ctx.fillText(withText, CENTER_X, y);
        y += 22;
      }

      if (qrImg) {
        y += 18;
        const qrSize = 290;
        ctx.drawImage(qrImg, CENTER_X - qrSize / 2, y, qrSize, qrSize);
        y += qrSize + 18;
      }

      // Dashed divider
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(PAD_X, y);
      ctx.lineTo(W - PAD_X, y);
      ctx.stroke();
      ctx.restore();
      y += 20;

      ctx.font = "700 16px sans-serif";
      ctx.fillText("G A T E   P A S S   I D", CENTER_X, y);
      y += 22;

      ctx.font = "900 22px sans-serif";
      ctx.fillText(pass.passNo, CENTER_X, y);
      y += 30;

      ctx.font = "500 17px sans-serif";
      ctx.fillText("Please present this pass at the school gate.", CENTER_X, y);

      const link = document.createElement("a");
      link.download = `gate-pass-${pass.passNo || "receipt"}-80mm.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } finally {
      setDownloading(false);
    }
  };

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
        <div className="flex flex-wrap items-center justify-center gap-2.5 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="cursor-pointer inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm"
          >
            <Printer className="h-4 w-4" />
            <span>Print 80mm Thermal Gate Pass</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadThermalPng}
            disabled={downloading}
            className="cursor-pointer inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold shadow-sm disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            <span>{downloading ? "Generating..." : "Download 80mm Receipt (PNG)"}</span>
          </button>
        </div>
      )}
    </div>
  );
};
