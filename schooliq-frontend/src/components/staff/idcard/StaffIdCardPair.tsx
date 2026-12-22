/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState } from "react";
import {
  BadgeCheck,
  Cake,
  Globe,
  GraduationCap,
  MapPin,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { QRCodeImage } from "@/components/common/QRCodeImage";

export type IdCardTemplateKey = "teal-gold" | "navy-gold";

export interface StaffIdCardEmployee {
  membershipId: string;
  employeeId: string;
  fullName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  address: string;
  role: string;
  designation: string;
  department: string;
  avatarUrl: string;
}

export interface StaffIdCardSchoolBrand {
  name: string;
  logoUrl: string | null;
  address: string;
  website: string;
  phone: string;
}

interface StaffIdCardPairProps {
  staff: StaffIdCardEmployee;
  school: StaffIdCardSchoolBrand;
  template?: IdCardTemplateKey;
}

export const StaffIdCardPair: React.FC<StaffIdCardPairProps> = ({
  staff,
  school,
  template = "teal-gold",
}) => {
  const [logoFailedFront, setLogoFailedFront] = useState(false);
  const [logoFailedBack, setLogoFailedBack] = useState(false);
  const qrValue = `sqiqstaff.${staff.membershipId}`;

  const primary = template === "navy-gold" ? "#172C4A" : "#114B4F";
  const accent = template === "navy-gold" ? "#F9B515" : "#E5A45C";

  return (
    <div className="no-dark-surface flex flex-col sm:flex-row items-center justify-center gap-6 print:flex-row print:gap-4 print:break-inside-avoid">
      {/* FRONT CARD */}
      <div className="relative w-[250px] h-[425px] bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden select-none shrink-0 print:shadow-none">
        <svg
          viewBox="0 0 200 340"
          className="absolute inset-0 w-full h-full pointer-events-none"
          preserveAspectRatio="none"
        >
          {/* Left primary ribbon */}
          <polygon points="0,0 30,0 30,214 0,237" fill={primary} />
          {/* Left accent wedge */}
          <polygon points="0,240 30,215 30,264 0,289" fill={accent} />
          {/* Top-right accent corner */}
          <polygon points="184,0 200,0 200,22 184,36" fill={accent} />
          {/* Bottom-right accent & primary corner */}
          <polygon points="164,340 200,340 200,316 184,327" fill={accent} />
          <polygon points="182,340 200,340 200,326" fill={primary} />
          {/* Left vertical accent line */}
          <line x1="15" y1="36" x2="15" y2="62" stroke={accent} strokeWidth="2.2" />
          {/* Bottom-left 3x3 dot matrix */}
          {[10, 18, 26].map((cx) =>
            [316, 324, 332].map((cy) => (
              <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.2" fill={primary} />
            ))
          )}
        </svg>

        {/* Left vertical EMPLOYEE label */}
        <div
          className="absolute left-[3px] top-[98px] w-[24px] flex items-center justify-center pointer-events-none"
          style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
        >
          <span className="text-[8.5px] font-bold tracking-[0.22em] text-white uppercase">
            {staff.role === "TEACHER" ? "FACULTY" : "EMPLOYEE"}
          </span>
        </div>

        {/* Front Content */}
        <div className="relative z-10 pl-[44px] pr-4 pt-3.5 pb-3 h-full flex flex-col">
          {/* Top School Logo + Name */}
          <div className="h-10 flex items-center justify-center gap-2">
            {school.logoUrl && !logoFailedFront ? (
              <img
                src={school.logoUrl}
                alt={school.name}
                onError={() => setLogoFailedFront(true)}
                className="h-8 w-8 object-contain shrink-0"
              />
            ) : (
              <ShieldCheck className="h-5 w-5 shrink-0" style={{ color: primary }} />
            )}
            <span
              className="text-[10px] font-extrabold tracking-tight uppercase leading-tight line-clamp-2"
              style={{ color: primary }}
            >
              {school.name}
            </span>
          </div>

          {/* Rounded Portrait Photo with crisp frame */}
          <div
            className="mt-2.5 mx-auto w-[132px] h-[146px] rounded-xl overflow-hidden bg-slate-50 shadow-xs flex items-center justify-center"
            style={{ border: `1.5px solid ${primary}` }}
          >
            {staff.avatarUrl ? (
              <img
                src={staff.avatarUrl}
                alt={staff.fullName}
                className="w-full h-full object-cover"
              />
            ) : staff.role === "TEACHER" ? (
              <GraduationCap className="h-12 w-12" style={{ color: primary }} />
            ) : (
              <span className="text-3xl font-extrabold" style={{ color: primary }}>
                {staff.fullName.charAt(0).toUpperCase()}
              </span>
            )}
          </div>

          {/* Identity */}
          <div className="mt-2.5">
            <div
              className="text-[14.5px] font-extrabold leading-tight truncate"
              style={{ color: primary }}
            >
              {staff.fullName}
            </div>
            <div className="w-9 h-[2.5px] mt-1 mb-1 rounded-full" style={{ backgroundColor: accent }} />
            <div className="text-[10px] font-bold leading-tight truncate" style={{ color: primary }}>
              {staff.designation}
            </div>
            <div className="text-[8.5px] font-semibold text-slate-500 uppercase tracking-wider truncate">
              {staff.department}
            </div>
          </div>

          {/* Front Detail Rows: ID, DOB, Phone, Address */}
          <div className="mt-3.5 space-y-2 text-[9px]" style={{ color: primary }}>
            <FrontDetailRow
              color={primary}
              icon={<BadgeCheck className="h-2.5 w-2.5 text-white" />}
              label="ID"
              value={staff.employeeId}
              mono
            />
            <FrontDetailRow
              color={primary}
              icon={<Cake className="h-2.5 w-2.5 text-white" />}
              label="DOB"
              value={staff.dateOfBirth || "—"}
            />
            <FrontDetailRow
              color={primary}
              icon={<Phone className="h-2.5 w-2.5 text-white" />}
              label="Phone"
              value={staff.phone || "—"}
            />
            <FrontDetailRow
              color={primary}
              icon={<MapPin className="h-2.5 w-2.5 text-white" />}
              label="Address"
              value={staff.address || "—"}
            />
          </div>
        </div>
      </div>

      {/* BACK CARD */}
      <div className="relative w-[250px] h-[425px] bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden select-none shrink-0 print:shadow-none">
        <svg
          viewBox="0 0 200 340"
          className="absolute inset-0 w-full h-full pointer-events-none"
          preserveAspectRatio="none"
        >
          {/* Upper accent (orange/gold) angled header */}
          <polygon points="0,0 200,0 200,98 0,136" fill={accent} />
          {/* Diagonal primary stripe below */}
          <polygon points="0,136 200,98 200,111 0,149" fill={primary} />
          {/* Right-side 3x3 dot matrix */}
          {[178, 185, 192].map((cx) =>
            [252, 260, 268].map((cy) => (
              <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.2" fill={primary} />
            ))
          )}
          {/* Bottom primary & accent footer */}
          <polygon points="0,340 0,300 144,300 172,328 200,340" fill={primary} />
          <polygon points="158,300 200,300 200,340 182,327" fill={accent} />
        </svg>

        {/* Back Content */}
        <div className="relative z-10 px-4 pt-4 pb-2 h-full flex flex-col justify-between">
          {/* Upper Header: School Logo + Name on Orange/Gold background */}
          <div className="h-11 flex items-center justify-center gap-2">
            {school.logoUrl && !logoFailedBack ? (
              <img
                src={school.logoUrl}
                alt={school.name}
                onError={() => setLogoFailedBack(true)}
                className="h-8 w-8 object-contain shrink-0"
              />
            ) : (
              <ShieldCheck className="h-5 w-5 shrink-0" style={{ color: primary }} />
            )}
            <span
              className="text-[10.5px] font-extrabold uppercase tracking-wide leading-tight line-clamp-2 max-w-[165px]"
              style={{ color: primary }}
            >
              {school.name}
            </span>
          </div>

          {/* QR Code overlapping diagonal stripe */}
          <div className="flex flex-col items-center -mt-1">
            <div
              className="p-1.5 rounded-lg bg-white shadow-sm"
              style={{ border: `2px solid ${accent}` }}
            >
              <QRCodeImage value={qrValue} size={94} />
            </div>
          </div>

          {/* Left-aligned Instructions */}
          <div className="w-full text-left mt-1.5">
            <div className="text-[9.5px] font-extrabold" style={{ color: primary }}>
              Instructions:
            </div>
            <ul className="mt-0.5 space-y-0.5 text-[8.5px] font-medium text-slate-700 leading-snug list-disc pl-3.5">
              <li>Wear this card Everyday.</li>
              <li>Scan this QR code for Attendance.</li>
              <li>Wear it inside the School Campus.</li>
            </ul>
          </div>

          {/* Divider line */}
          <div className="relative w-full h-px bg-slate-300 my-1.5 flex items-center justify-center">
            <div className="w-10 h-[2px] rounded-full" style={{ backgroundColor: primary }} />
          </div>

          {/* School Address, Website, Phone */}
          <div className="w-full space-y-1.5 text-left text-[8.5px] pr-4" style={{ color: primary }}>
            <BackSchoolRow
              color={primary}
              icon={<MapPin className="h-2.5 w-2.5 text-white" />}
              label="Address"
              value={school.address || "Main Campus"}
            />
            <BackSchoolRow
              color={primary}
              icon={<Globe className="h-2.5 w-2.5 text-white" />}
              label="Website"
              value={school.website || "www.anvayrobo.com"}
            />
            <BackSchoolRow
              color={primary}
              icon={<Phone className="h-2.5 w-2.5 text-white" />}
              label="Phone"
              value={school.phone || "—"}
            />
          </div>

          {/* Footer Slogan */}
          <div className="h-[38px] flex flex-col justify-center pl-1 mt-1">
            <div className="text-[8px] font-bold tracking-wider text-slate-200 uppercase leading-tight">
              TOGETHER
            </div>
            <div className="text-[8.5px] font-extrabold tracking-wide text-white uppercase leading-tight">
              WE CREATE <span style={{ color: accent }}>FUTURE</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const FrontDetailRow: React.FC<{
  color: string;
  icon: React.ReactNode;
  label: string;
  value: string;
  mono?: boolean;
}> = ({ color, icon, label, value, mono }) => (
  <div className="flex items-start gap-1.5">
    <span
      className="w-4 h-4 rounded-[3px] flex items-center justify-center shrink-0 mt-0.5"
      style={{ backgroundColor: color }}
    >
      {icon}
    </span>
    <span className="font-bold w-[42px] shrink-0" style={{ color }}>
      {label}
    </span>
    <span className="font-bold mr-0.5" style={{ color }}>
      :
    </span>
    <span
      className={`text-slate-800 leading-tight line-clamp-2 break-all ${
        mono ? "font-mono font-bold" : "font-semibold"
      }`}
    >
      {value}
    </span>
  </div>
);

const BackSchoolRow: React.FC<{
  color: string;
  icon: React.ReactNode;
  label: string;
  value: string;
}> = ({ color, icon, label, value }) => (
  <div className="flex items-start gap-1.5">
    <span
      className="w-4 h-4 rounded-[4px] flex items-center justify-center shrink-0 mt-0.5"
      style={{ backgroundColor: color }}
    >
      {icon}
    </span>
    <span className="font-bold w-[40px] shrink-0" style={{ color }}>
      {label}
    </span>
    <span className="font-bold mr-0.5" style={{ color }}>
      :
    </span>
    <span className="text-slate-800 font-medium leading-tight line-clamp-2 break-words">
      {value}
    </span>
  </div>
);
