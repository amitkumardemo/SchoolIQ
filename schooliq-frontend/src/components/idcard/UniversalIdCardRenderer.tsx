/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState } from "react";
import {
  Globe,
  GraduationCap,
  MapPin,
  Phone,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { QRCodeImage } from "@/components/common/QRCodeImage";
import {
  DEFAULT_ID_CARD_FIELDS,
  type IdCardFieldToggles,
  type IdCardLayoutFamily,
  type IdCardPhotoShape,
  type IdCardTemplateSpec,
} from "@/data/idCardCatalog";

export interface UniversalIdCardSchool {
  name: string;
  logoUrl?: string | null;
  address?: string;
  phone?: string;
  website?: string;
  board?: string;
  session?: string;
}

export interface UniversalIdCardPerson {
  kind: "student" | "staff";
  idCode: string; // Admission No. or Employee ID
  fullName: string;
  subtitle: string; // Class-Section or Designation
  secondaryLabel?: string; // Department or House/Roll
  fatherName?: string;
  dob?: string;
  bloodGroup?: string;
  phone?: string;
  email?: string;
  address?: string;
  photoUrl?: string | null;
  qrValue: string;
  roleBadge?: string; // STUDENT / FACULTY / STAFF
  validThru?: string;
}

interface UniversalIdCardRendererProps {
  template: IdCardTemplateSpec;
  school: UniversalIdCardSchool;
  person: UniversalIdCardPerson;
  fields?: Partial<IdCardFieldToggles>;
  mode?: "both" | "front" | "back";
  scale?: number;
  compact?: boolean;
  precomputedQrDataUrl?: string;
}

function photoShapeClass(shape: IdCardPhotoShape): string {
  switch (shape) {
    case "circle":
      return "rounded-full";
    case "arch":
      return "rounded-t-full rounded-b-xl";
    case "squircle":
      return "rounded-[26px]";
    case "frame-sharp":
      return "rounded-sm";
    case "rounded":
    default:
      return "rounded-xl";
  }
}

function renderFrontBackdrop(
  layout: IdCardLayoutFamily,
  isLandscape: boolean,
  primary: string,
  secondary: string,
  accent: string
) {
  const vb = isLandscape ? "0 0 340 214" : "0 0 214 340";

  if (isLandscape) {
    switch (layout) {
      case "curved-wave":
        return (
          <svg viewBox={vb} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
            <path d="M0,0 L340,0 L340,56 Q220,92 0,52 Z" fill={primary} />
            <path d="M0,52 Q180,86 340,46 L340,58 Q180,98 0,60 Z" fill={accent} />
            <path d="M0,192 Q180,174 340,198 L340,214 L0,214 Z" fill={secondary} />
          </svg>
        );
      case "geometric-hex":
        return (
          <svg viewBox={vb} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
            <polygon points="0,0 130,0 95,214 0,214" fill={secondary} />
            <polygon points="95,0 135,0 100,214 82,214" fill={accent} opacity="0.9" />
            <polygon points="270,0 340,0 340,56" fill={primary} opacity="0.22" />
            <polygon points="265,214 340,165 340,214" fill={primary} opacity="0.3" />
          </svg>
        );
      case "split-vertical":
        return (
          <svg viewBox={vb} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
            <rect x="0" y="0" width="112" height="214" fill={primary} />
            <rect x="112" y="0" width="6" height="214" fill={accent} />
            <rect x="118" y="0" width="222" height="40" fill={secondary} opacity="0.06" />
          </svg>
        );
      case "swiss-grid":
        return (
          <svg viewBox={vb} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
            <rect x="0" y="0" width="340" height="8" fill={primary} />
            <rect x="0" y="8" width="10" height="206" fill={accent} />
            <line x1="22" y1="54" x2="320" y2="54" stroke={primary} strokeWidth="1" opacity="0.25" />
            <rect x="290" y="198" width="50" height="16" fill={primary} />
          </svg>
        );
      case "heritage-frame":
        return (
          <svg viewBox={vb} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
            <rect x="6" y="6" width="328" height="202" rx="6" fill="none" stroke={primary} strokeWidth="2.5" />
            <rect x="11" y="11" width="318" height="192" rx="4" fill="none" stroke={accent} strokeWidth="1.2" />
            <rect x="11" y="11" width="318" height="42" fill={primary} />
          </svg>
        );
      case "corporate-stripe":
        return (
          <svg viewBox={vb} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
            <rect x="0" y="0" width="340" height="52" fill={primary} />
            <rect x="0" y="52" width="340" height="5" fill={accent} />
            <rect x="0" y="200" width="340" height="14" fill={secondary} />
          </svg>
        );
      case "corner-fold":
        return (
          <svg viewBox={vb} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
            <polygon points="0,0 140,0 0,88" fill={primary} />
            <polygon points="140,0 164,0 0,104 0,88" fill={accent} />
            <polygon points="340,145 340,214 235,214" fill={primary} />
            <polygon points="340,132 340,145 235,214 214,214" fill={accent} />
          </svg>
        );
      case "glass-mesh":
        return (
          <svg viewBox={vb} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
            <circle cx="30" cy="20" r="88" fill={primary} opacity="0.16" />
            <circle cx="320" cy="190" r="95" fill={accent} opacity="0.22" />
            <rect x="0" y="0" width="340" height="48" fill={primary} opacity="0.92" />
            <rect x="0" y="48" width="340" height="4" fill={accent} />
          </svg>
        );
      case "lanyard-badge":
        return (
          <svg viewBox={vb} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
            <rect x="0" y="0" width="340" height="50" fill={primary} />
            <rect x="148" y="6" width="44" height="7" rx="3.5" fill="#FFFFFF" opacity="0.85" />
            <rect x="0" y="50" width="340" height="4" fill={accent} />
            <rect x="0" y="196" width="340" height="18" fill={primary} opacity="0.08" />
          </svg>
        );
      case "arch-crest":
        return (
          <svg viewBox={vb} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
            <rect x="0" y="0" width="340" height="54" fill={primary} />
            <circle cx="52" cy="54" r="32" fill={accent} opacity="0.25" />
            <rect x="0" y="196" width="340" height="18" fill={secondary} />
          </svg>
        );
      case "rounded-notch":
        return (
          <svg viewBox={vb} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
            <rect x="0" y="0" width="340" height="58" rx="18" fill={primary} />
            <rect x="0" y="48" width="340" height="10" fill={accent} opacity="0.85" />
            <rect x="0" y="198" width="340" height="16" fill={primary} />
          </svg>
        );
      case "diagonal-ribbon":
      default:
        return (
          <svg viewBox={vb} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
            <polygon points="0,0 26,0 26,154 0,174" fill={primary} />
            <polygon points="0,176 26,156 26,192 0,214" fill={accent} />
            <polygon points="295,0 340,0 340,42" fill={accent} />
            <polygon points="270,214 340,180 340,214" fill={primary} />
          </svg>
        );
    }
  }

  // Portrait Backdrops (214 x 340)
  switch (layout) {
    case "curved-wave":
      return (
        <svg viewBox={vb} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
          <path d="M0,0 L214,0 L214,96 Q107,138 0,94 Z" fill={primary} />
          <path d="M0,92 Q107,136 214,94 L214,104 Q107,146 0,102 Z" fill={accent} />
          <path d="M0,310 Q107,290 214,312 L214,340 L0,340 Z" fill={secondary} />
        </svg>
      );
    case "geometric-hex":
      return (
        <svg viewBox={vb} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
          <polygon points="0,0 214,0 214,88 107,124 0,88" fill={primary} />
          <polygon points="0,88 107,124 214,88 214,96 107,132 0,96" fill={accent} />
          <polygon points="0,312 107,296 214,312 214,340 0,340" fill={secondary} />
        </svg>
      );
    case "split-vertical":
      return (
        <svg viewBox={vb} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
          <rect x="0" y="0" width="44" height="340" fill={primary} />
          <rect x="44" y="0" width="5" height="340" fill={accent} />
          <rect x="49" y="0" width="165" height="62" fill={secondary} opacity="0.06" />
        </svg>
      );
    case "swiss-grid":
      return (
        <svg viewBox={vb} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
          <rect x="0" y="0" width="214" height="10" fill={primary} />
          <rect x="0" y="10" width="12" height="330" fill={accent} />
          <line x1="20" y1="68" x2="200" y2="68" stroke={primary} strokeWidth="1" opacity="0.28" />
          <rect x="0" y="324" width="214" height="16" fill={primary} />
        </svg>
      );
    case "arch-crest":
      return (
        <svg viewBox={vb} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
          <path d="M0,0 L214,0 L214,116 Q107,74 0,116 Z" fill={primary} />
          <path d="M0,116 Q107,74 214,116 L214,122 Q107,80 0,122 Z" fill={accent} />
          <rect x="0" y="320" width="214" height="20" fill={secondary} />
        </svg>
      );
    case "corner-fold":
      return (
        <svg viewBox={vb} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
          <polygon points="0,0 214,0 214,66 0,118" fill={primary} />
          <polygon points="0,118 214,66 214,76 0,128" fill={accent} />
          <polygon points="120,340 214,296 214,340" fill={primary} />
          <polygon points="104,340 214,286 214,296 120,340" fill={accent} />
        </svg>
      );
    case "glass-mesh":
      return (
        <svg viewBox={vb} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
          <circle cx="195" cy="30" r="95" fill={accent} opacity="0.26" />
          <circle cx="18" cy="300" r="90" fill={primary} opacity="0.16" />
          <rect x="0" y="0" width="214" height="84" fill={primary} opacity="0.92" />
          <rect x="0" y="84" width="214" height="4" fill={accent} />
        </svg>
      );
    case "corporate-stripe":
      return (
        <svg viewBox={vb} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
          <rect x="0" y="0" width="214" height="72" fill={primary} />
          <rect x="0" y="72" width="214" height="6" fill={accent} />
          <rect x="0" y="318" width="214" height="22" fill={secondary} />
        </svg>
      );
    case "lanyard-badge":
      return (
        <svg viewBox={vb} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
          <rect x="0" y="0" width="214" height="80" fill={primary} />
          <rect x="83" y="8" width="48" height="8" rx="4" fill="#FFFFFF" opacity="0.88" />
          <rect x="0" y="80" width="214" height="5" fill={accent} />
          <rect x="0" y="318" width="214" height="22" fill={primary} opacity="0.1" />
        </svg>
      );
    case "heritage-frame":
      return (
        <svg viewBox={vb} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
          <rect x="6" y="6" width="202" height="328" rx="6" fill="none" stroke={primary} strokeWidth="2.5" />
          <rect x="11" y="11" width="192" height="318" rx="4" fill="none" stroke={accent} strokeWidth="1.2" />
          <rect x="11" y="11" width="192" height="62" fill={primary} />
        </svg>
      );
    case "rounded-notch":
      return (
        <svg viewBox={vb} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
          <rect x="0" y="0" width="214" height="90" rx="22" fill={primary} />
          <rect x="28" y="76" width="158" height="10" rx="5" fill={accent} />
          <rect x="0" y="318" width="214" height="22" fill={primary} />
        </svg>
      );
    case "diagonal-ribbon":
    default:
      return (
        <svg viewBox={vb} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
          <polygon points="0,0 30,0 30,214 0,237" fill={primary} />
          <polygon points="0,240 30,215 30,264 0,289" fill={accent} />
          <polygon points="196,0 214,0 214,24 196,38" fill={accent} />
          <polygon points="172,340 214,316 214,340" fill={primary} />
          {[10, 18, 26].map((cx) =>
            [316, 324, 332].map((cy) => (
              <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.2" fill={primary} />
            ))
          )}
        </svg>
      );
  }
}

export const UniversalIdCardRenderer: React.FC<UniversalIdCardRendererProps> = ({
  template,
  school,
  person,
  fields,
  mode = "both",
  scale = 1,
  compact = false,
  precomputedQrDataUrl,
}) => {
  const [logoFailed, setLogoFailed] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);

  const opts: IdCardFieldToggles = {
    ...DEFAULT_ID_CARD_FIELDS,
    ...(fields || {}),
  };

  const isLandscape = template.orientation === "landscape";
  const cardW = isLandscape ? 340 : 230;
  const cardH = isLandscape ? 214 : 365;
  const isDiagonal = template.layout === "diagonal-ribbon";
  const isSplit = template.layout === "split-vertical";
  const hasDarkTop =
    !isDiagonal && !isSplit && template.layout !== "swiss-grid";

  const roleText =
    person.roleBadge || (person.kind === "staff" ? "FACULTY" : "STUDENT");

  const renderLogo = (size = "h-7 w-7", onDark = false) =>
    school.logoUrl && !logoFailed ? (
      <img
        src={school.logoUrl}
        alt={school.name}
        onError={() => setLogoFailed(true)}
        className={`${size} object-contain shrink-0 rounded-md bg-white/95 p-0.5`}
      />
    ) : (
      <ShieldCheck
        className={`${size} shrink-0`}
        style={{ color: onDark ? template.accent : template.primary }}
      />
    );

  const renderPhoto = (wClass: string, hClass: string) => (
    <div
      className={`${wClass} ${hClass} ${photoShapeClass(template.photoShape)} overflow-hidden bg-slate-100 flex items-center justify-center shrink-0 shadow-xs`}
      style={{ border: `2.5px solid ${template.accent}` }}
    >
      {person.photoUrl && !photoFailed ? (
        <img
          src={person.photoUrl}
          alt={person.fullName}
          onError={() => setPhotoFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : person.kind === "staff" ? (
        <GraduationCap className="h-9 w-9" style={{ color: template.primary }} />
      ) : (
        <UserRound className="h-9 w-9" style={{ color: template.primary }} />
      )}
    </div>
  );

  const renderQr = (size: number) =>
    precomputedQrDataUrl ? (
      <img
        src={precomputedQrDataUrl}
        alt="QR"
        style={{ width: size, height: size }}
        className="object-contain bg-white rounded-md p-1"
      />
    ) : (
      <div className="bg-white rounded-md p-1 inline-flex">
        <QRCodeImage value={person.qrValue} size={size} />
      </div>
    );

  const frontCard = (
    <div
      className="relative rounded-xl border border-slate-200/90 shadow-md overflow-hidden select-none shrink-0 print:shadow-none"
      style={{
        width: cardW,
        height: cardH,
        backgroundColor: template.surface,
        color: template.textPrimary,
      }}
    >
      {renderFrontBackdrop(
        template.layout,
        isLandscape,
        template.primary,
        template.secondary,
        template.accent
      )}

      {/* Vertical role strip for diagonal ribbon portrait */}
      {isDiagonal && !isLandscape && (
        <div
          className="absolute left-[3px] top-[102px] w-[24px] flex items-center justify-center pointer-events-none z-10"
          style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
        >
          <span className="text-[8px] font-extrabold tracking-[0.22em] text-white uppercase">
            {roleText}
          </span>
        </div>
      )}

      {isLandscape ? (
        /* LANDSCAPE FRONT */
        <div className="relative z-10 h-full flex flex-col justify-between">
          {/* Header */}
          <div
            className="flex items-center justify-between px-3.5 pt-2.5 pb-1.5"
            style={{
              paddingLeft: isDiagonal ? 38 : isSplit ? 124 : 14,
              color: hasDarkTop ? template.headerText : template.textPrimary,
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              {renderLogo("h-7 w-7", hasDarkTop)}
              <div className="min-w-0">
                <div className="text-[10px] font-black uppercase leading-tight truncate">
                  {school.name}
                </div>
                {school.board && (
                  <div className="text-[7px] font-semibold opacity-80 truncate">
                    {school.board} {school.session ? `• ${school.session}` : ""}
                  </div>
                )}
              </div>
            </div>
            <span
              className="text-[7.5px] font-extrabold uppercase px-2 py-0.5 rounded-full shrink-0"
              style={{
                backgroundColor: template.accent,
                color: "#0F172A",
              }}
            >
              {roleText}
            </span>
          </div>

          {/* Body */}
          <div
            className="flex-1 flex items-center gap-3 px-3.5 py-1.5"
            style={{ paddingLeft: isDiagonal ? 40 : 16 }}
          >
            {renderPhoto("w-[76px]", "h-[88px]")}
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="text-[12px] font-black uppercase leading-tight truncate">
                {person.fullName}
              </div>
              <div
                className="text-[8.5px] font-bold uppercase tracking-wide truncate"
                style={{ color: template.isDark ? template.accent : template.primary }}
              >
                {person.subtitle}
              </div>
              <div className="pt-1 space-y-0.5 text-[7.5px]" style={{ color: template.textMuted }}>
                <div className="flex justify-between gap-2">
                  <span className="font-bold">ID:</span>
                  <span className="font-semibold truncate" style={{ color: template.textPrimary }}>
                    {person.idCode}
                  </span>
                </div>
                {opts.showFatherName && person.fatherName && (
                  <div className="flex justify-between gap-2">
                    <span className="font-bold">Father:</span>
                    <span className="font-semibold truncate" style={{ color: template.textPrimary }}>
                      {person.fatherName}
                    </span>
                  </div>
                )}
                {opts.showDob && person.dob && (
                  <div className="flex justify-between gap-2">
                    <span className="font-bold">DOB:</span>
                    <span className="font-semibold truncate" style={{ color: template.textPrimary }}>
                      {person.dob}
                    </span>
                  </div>
                )}
                {opts.showBloodGroup && person.bloodGroup && (
                  <div className="flex justify-between gap-2">
                    <span className="font-bold">Blood:</span>
                    <span className="font-bold text-rose-600">{person.bloodGroup}</span>
                  </div>
                )}
                {opts.showPhone && person.phone && (
                  <div className="flex justify-between gap-2">
                    <span className="font-bold">Ph:</span>
                    <span className="font-semibold truncate" style={{ color: template.textPrimary }}>
                      {person.phone}
                    </span>
                  </div>
                )}
              </div>
            </div>
            {!compact && opts.showQr && <div className="shrink-0">{renderQr(46)}</div>}
          </div>

          {/* Footer */}
          <div className="px-3.5 pb-1.5 pt-0.5 flex items-center justify-between text-[7px] font-bold">
            <span className="opacity-85 truncate" style={{ color: template.headerText === "#FFFFFF" && (template.layout === "corporate-stripe" || template.layout === "curved-wave" || template.layout === "rounded-notch") ? "#FFFFFF" : template.textMuted }}>
              {school.website || school.phone || school.address}
            </span>
            {opts.showValidThru && (
              <span style={{ color: template.accent }}>
                {person.validThru || "VALID: 2026-27"}
              </span>
            )}
          </div>
        </div>
      ) : (
        /* PORTRAIT FRONT */
        <div
          className="relative z-10 h-full flex flex-col justify-between pt-3 pb-2.5 px-3"
          style={{ paddingLeft: isDiagonal ? 38 : isSplit ? 54 : 14 }}
        >
          {/* Header */}
          <div
            className="flex flex-col items-center text-center gap-1"
            style={{
              color: hasDarkTop ? template.headerText : template.textPrimary,
            }}
          >
            <div className="flex items-center justify-center gap-1.5">
              {renderLogo("h-7 w-7", hasDarkTop)}
              <span className="text-[9.5px] font-black uppercase leading-tight line-clamp-2 max-w-[135px]">
                {school.name}
              </span>
            </div>
            {school.board && !compact && (
              <span className="text-[6.5px] font-bold uppercase tracking-wider opacity-85">
                {school.board}
              </span>
            )}
          </div>

          {/* Photo + Identity */}
          <div className="flex flex-col items-center text-center my-auto gap-1.5">
            {renderPhoto("w-[104px]", "h-[116px]")}
            {!isDiagonal && (
              <span
                className="text-[7px] font-extrabold uppercase tracking-widest px-2.5 py-0.5 rounded-full -mt-2 z-10 shadow-xs"
                style={{ backgroundColor: template.accent, color: "#0F172A" }}
              >
                {roleText}
              </span>
            )}
            <div className="w-full px-1">
              <div className="text-[12.5px] font-black uppercase leading-tight line-clamp-1">
                {person.fullName}
              </div>
              <div
                className="text-[8.5px] font-bold uppercase tracking-wide mt-0.5 truncate"
                style={{ color: template.isDark ? template.accent : template.primary }}
              >
                {person.subtitle}
              </div>
              {person.secondaryLabel && (
                <div className="text-[7.5px] font-semibold" style={{ color: template.textMuted }}>
                  {person.secondaryLabel}
                </div>
              )}
            </div>

            {!compact && (
              <div className="w-full mt-1 px-1 space-y-0.5 text-[7.5px] text-left" style={{ color: template.textMuted }}>
                <div className="flex justify-between gap-2 border-b border-slate-200/40 pb-0.5">
                  <span className="font-bold">ID No.</span>
                  <span className="font-bold truncate" style={{ color: template.textPrimary }}>
                    {person.idCode}
                  </span>
                </div>
                {opts.showFatherName && person.fatherName && (
                  <div className="flex justify-between gap-2 border-b border-slate-200/40 pb-0.5">
                    <span className="font-bold">Father</span>
                    <span className="font-semibold truncate" style={{ color: template.textPrimary }}>
                      {person.fatherName}
                    </span>
                  </div>
                )}
                {opts.showDob && person.dob && (
                  <div className="flex justify-between gap-2 border-b border-slate-200/40 pb-0.5">
                    <span className="font-bold">DOB</span>
                    <span className="font-semibold truncate" style={{ color: template.textPrimary }}>
                      {person.dob}
                    </span>
                  </div>
                )}
                {opts.showBloodGroup && person.bloodGroup && (
                  <div className="flex justify-between gap-2 border-b border-slate-200/40 pb-0.5">
                    <span className="font-bold">Blood</span>
                    <span className="font-bold text-rose-600">{person.bloodGroup}</span>
                  </div>
                )}
                {opts.showPhone && person.phone && (
                  <div className="flex justify-between gap-2">
                    <span className="font-bold">Phone</span>
                    <span className="font-semibold truncate" style={{ color: template.textPrimary }}>
                      {person.phone}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Bottom Strip */}
          <div className="flex items-center justify-between text-[7px] font-bold pt-1">
            {opts.showSignature ? (
              <span className="opacity-80" style={{ color: template.isDark || template.layout === "corporate-stripe" || template.layout === "curved-wave" ? "#FFFFFF" : template.textMuted }}>
                Principal Sign.
              </span>
            ) : (
              <span />
            )}
            {opts.showValidThru && (
              <span style={{ color: template.accent }}>
                {person.validThru || "2026-27"}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );

  const backCard = (
    <div
      className="relative rounded-xl border border-slate-200/90 shadow-md overflow-hidden select-none shrink-0 print:shadow-none flex flex-col justify-between p-3.5"
      style={{
        width: cardW,
        height: cardH,
        backgroundColor: template.surface,
        color: template.textPrimary,
      }}
    >
      {/* Top & bottom accent bar */}
      <div
        className="absolute top-0 left-0 right-0 h-2"
        style={{ backgroundColor: template.primary }}
      />
      <div
        className="absolute top-2 left-0 right-0 h-1"
        style={{ backgroundColor: template.accent }}
      />
      <div
        className="absolute bottom-0 left-0 right-0 h-2"
        style={{ backgroundColor: template.secondary }}
      />

      <div className="pt-2 flex items-center justify-center gap-2">
        {renderLogo("h-6 w-6", false)}
        <span
          className="text-[9px] font-black uppercase tracking-tight line-clamp-1"
          style={{ color: template.isDark ? template.accent : template.primary }}
        >
          {school.name}
        </span>
      </div>

      <div className={`flex ${isLandscape ? "flex-row items-center gap-3" : "flex-col items-center gap-2"} my-auto`}>
        {opts.showQr && <div className="shrink-0 shadow-xs rounded-md border border-slate-200">{renderQr(isLandscape ? 64 : 84)}</div>}
        <div className={`text-[7.5px] space-y-1 ${isLandscape ? "text-left" : "text-center"}`} style={{ color: template.textMuted }}>
          <div className="font-extrabold uppercase tracking-wide" style={{ color: template.textPrimary }}>
            Instructions
          </div>
          <p className="leading-snug">
            1. Always wear this ID card inside the school campus.
            <br />
            2. Scan the QR code for attendance &amp; gate verification.
            <br />
            3. If found, please return to the school office.
          </p>
        </div>
      </div>

      <div className="space-y-1 text-[7px] border-t border-slate-200/60 pt-2 pb-1" style={{ color: template.textMuted }}>
        {opts.showAddress && school.address && (
          <div className="flex items-start gap-1">
            <MapPin className="h-3 w-3 shrink-0 mt-0.5" style={{ color: template.accent }} />
            <span className="line-clamp-2">{school.address}</span>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          {school.phone && (
            <span className="inline-flex items-center gap-1 truncate">
              <Phone className="h-2.5 w-2.5 shrink-0" style={{ color: template.accent }} />
              {school.phone}
            </span>
          )}
          {school.website && (
            <span className="inline-flex items-center gap-1 truncate">
              <Globe className="h-2.5 w-2.5 shrink-0" style={{ color: template.accent }} />
              {school.website}
            </span>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div
      className="no-dark-surface inline-flex flex-col sm:flex-row items-center justify-center gap-5 print:flex-row print:gap-3 print:break-inside-avoid"
      style={scale !== 1 ? { transform: `scale(${scale})`, transformOrigin: "top center" } : undefined}
    >
      {(mode === "both" || mode === "front") && frontCard}
      {(mode === "both" || mode === "back") && backCard}
    </div>
  );
};
