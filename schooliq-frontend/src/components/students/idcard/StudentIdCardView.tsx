"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Printer, ShieldCheck, ScanLine } from "lucide-react";
import { Student } from "@/types/students";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { QRCodeImage } from "@/components/common/QRCodeImage";
import { getActiveAuthSession } from "@/services/masterAdminStore";
import { resolveMediaSrc } from "@/lib/studentMappers";

interface StudentIdCardViewProps {
  student: Student;
}

interface SchoolBrandInfo {
  name: string;
  logoUrl: string | null;
  address: string;
  phone: string;
  board: string;
}

export const StudentIdCardView: React.FC<StudentIdCardViewProps> = ({
  student,
}) => {
  const [photoFailed, setPhotoFailed] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [school, setSchool] = useState<SchoolBrandInfo>(() => {
    const sessionTenant = getActiveAuthSession()?.tenant;
    return {
      name: sessionTenant?.name || "School Identity Card",
      logoUrl:
        resolveMediaSrc(sessionTenant?.branding?.logoUrl) ||
        resolveMediaSrc(sessionTenant?.branding?.crestUrl) ||
        null,
      address: [sessionTenant?.city, sessionTenant?.state].filter(Boolean).join(", "),
      phone: sessionTenant?.contactPhone || "",
      board: sessionTenant?.board || "",
    };
  });

  useEffect(() => {
    let active = true;
    fetch("/api/examinations/school-profile", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active || !json?.success || !json.profile) return;
        const p = json.profile;
        const addr = [p.campusAddress, p.city, p.state].filter(Boolean).join(", ");
        setSchool((prev) => ({
          name: p.name || prev.name,
          logoUrl: resolveMediaSrc(p.logoUrl) || resolveMediaSrc(p.crestUrl) || prev.logoUrl,
          address: addr || prev.address,
          phone: p.contactPhone || prev.phone,
          board: p.affiliationBoard || prev.board,
        }));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const primaryGuardian =
    student.guardians.find((g) => g.isPrimaryContact) || student.guardians[0];

  const handlePrint = () => {
    window.print();
  };

  const qrValue = (student.admissionNumber || student.id || "").trim();

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Top Header (Hidden when printing) */}
      <div className="print:hidden space-y-4">
        <PageHeader
          title={`ID Card — ${student.fullName}`}
          breadcrumbs={[
            { label: "Dashboard", href: "/" },
            { label: "Students", href: "/academics/students" },
            { label: student.fullName, href: `/academics/students/${student.id}` },
            { label: "ID Card" },
          ]}
          actions={
            <div className="flex items-center gap-2">
              <Button
                href={`/academics/students/${student.id}`}
                variant="outline"
                size="sm"
                leftIcon={<ArrowLeft className="h-4 w-4" />}
              >
                Back to Profile
              </Button>
              <Link
                href={`/attendance/kiosk?autoScan=${encodeURIComponent(qrValue)}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-50 text-teal-700 hover:bg-teal-100 border border-teal-200 text-xs font-bold transition-colors shadow-2xs"
              >
                <ScanLine className="h-4 w-4 text-[#00BFA6]" />
                <span>Test Scan at Kiosk</span>
              </Link>
              <Button
                variant="primary"
                size="sm"
                onClick={handlePrint}
                leftIcon={<Printer className="h-4 w-4" />}
              >
                Print ID Card
              </Button>
            </div>
          }
        />

        <div className="p-3 bg-blue-50/80 border border-blue-200/80 rounded-xl flex items-center justify-between text-xs text-blue-900 shadow-2xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              QR Code encodes Admission No <strong className="font-mono">{qrValue}</strong> for instant Posiflow attendance scanning.
            </span>
          </div>
          <span className="hidden sm:inline font-mono text-[11px] bg-white px-2 py-0.5 rounded border border-blue-200 text-blue-800">
            Adm: {qrValue}
          </span>
        </div>
      </div>

      {/* Two-Sided Printable Cards Display (always keep physical PVC card colors) */}
      <div className="no-dark-surface grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-8 items-center justify-center py-4 print:py-0">
        {/* CARD FRONT */}
        <div className="flex flex-col items-center">
          <span className="print:hidden text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
            Front Side
          </span>

          <div className="w-[320px] h-[490px] rounded-2xl bg-[#081B4B] text-white shadow-2xl print:shadow-none overflow-hidden flex flex-col justify-between border border-slate-700/60 relative">
            {/* Top School Branding Header */}
            <div className="bg-gradient-to-r from-[#051336] via-[#0B2564] to-[#0084FF] px-4 py-3 border-b border-white/10 flex items-center gap-2.5">
              {school.logoUrl && !logoFailed && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={school.logoUrl}
                  alt={school.name}
                  onError={() => setLogoFailed(true)}
                  className="h-9 w-9 rounded-lg bg-white object-contain p-0.5 shrink-0"
                />
              )}
              <div className="min-w-0 flex-1 text-center">
                <div className="text-xs font-black tracking-wide text-white uppercase truncate">
                  {school.name}
                </div>
                <p className="text-[9.5px] text-teal-200 uppercase tracking-wider mt-0.5">
                  {school.board ? `${school.board} • ` : ""}Session {student.currentSession}
                </p>
              </div>
            </div>

            {/* Middle Section: Photo & Identity */}
            <div className="px-5 py-2.5 text-center flex flex-col items-center flex-1 justify-center space-y-2.5">
              <div className="h-24 w-22 rounded-xl bg-gradient-to-tr from-teal-400 to-blue-500 p-[2px] shadow-lg">
                <div className="h-full w-full rounded-xl bg-slate-900 flex flex-col items-center justify-center font-bold text-lg text-teal-200 overflow-hidden">
                  {student.avatarUrl && !photoFailed ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={resolveMediaSrc(student.avatarUrl) || student.avatarUrl}
                      alt={student.fullName}
                      onError={() => setPhotoFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <>
                      <span>
                        {student.firstName[0] || "S"}
                        {student.lastName[0] || ""}
                      </span>
                      <span className="text-[8px] font-normal text-slate-400 mt-0.5">
                        STUDENT
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div>
                <h3 className="font-bold text-base text-white tracking-wide uppercase">
                  {student.fullName}
                </h3>
                <span className="inline-block mt-0.5 px-2.5 py-0.5 rounded-full bg-teal-400/20 text-teal-300 font-mono text-[11px] font-bold border border-teal-400/30">
                  {qrValue}
                </span>
              </div>

              <div className="w-full bg-white/[0.06] rounded-xl p-2.5 text-xs text-left grid grid-cols-2 gap-y-1.5 gap-x-2 border border-white/10">
                <div>
                  <span className="text-[10px] text-slate-400 block">Class:</span>
                  <span className="font-semibold text-white">
                    {student.currentClass} - {student.currentSection}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Roll No:</span>
                  <span className="font-semibold text-white">
                    #{student.currentRollNumber || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Blood Group:</span>
                  <span className="font-bold text-rose-400">
                    {student.bloodGroup || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Contact:</span>
                  <span className="font-semibold text-teal-300 truncate block font-mono">
                    {primaryGuardian?.mobile || "—"}
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom Bar: Scannable Admission No QR */}
            <div className="bg-[#051336] px-4 py-2 text-center border-t border-white/10 flex items-center justify-between text-xs">
              <div className="text-left">
                <span className="text-[8.5px] text-slate-400 uppercase tracking-wider block">
                  Emergency Contact
                </span>
                <span className="font-mono text-[11px] text-white font-bold">
                  {student.emergencyContactNumber || primaryGuardian?.mobile || school.phone || "—"}
                </span>
                <span className="text-[8px] text-teal-400 block font-mono mt-0.5">
                  Adm: {qrValue}
                </span>
              </div>
              <div className="p-1.5 bg-white rounded-lg shadow-sm">
                <QRCodeImage
                  value={qrValue}
                  size={54}
                  darkColor="#081B4B"
                  lightColor="#FFFFFF"
                  alt={`QR Code for ${qrValue}`}
                />
              </div>
            </div>
          </div>
        </div>

        {/* CARD BACK */}
        <div className="flex flex-col items-center">
          <span className="print:hidden text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
            Back Side
          </span>

          <div className="w-[320px] h-[490px] rounded-2xl bg-white text-slate-900 shadow-2xl print:shadow-none overflow-hidden flex flex-col justify-between border border-slate-300 relative">
            <div className="bg-slate-100 px-4 py-2 border-b border-slate-200 text-center">
              <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider truncate block">
                {school.name}
              </span>
            </div>

            <div className="px-5 py-3 text-xs space-y-2.5 flex-1">
              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500 block">
                    Attendance QR Code
                  </span>
                  <p className="font-mono font-bold text-slate-900 text-xs mt-0.5 truncate">
                    {qrValue}
                  </p>
                  <p className="text-[8.5px] text-teal-700 font-semibold mt-0.5">
                    Scan at Gate for Attendance
                  </p>
                </div>
                <div className="p-1.5 bg-white border border-slate-300 rounded-lg shadow-2xs shrink-0">
                  <QRCodeImage
                    value={qrValue}
                    size={68}
                    darkColor="#081B4B"
                    lightColor="#FFFFFF"
                    alt={`High-res QR for ${qrValue}`}
                  />
                </div>
              </div>

              <div>
                <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 block">
                  Father / Guardian
                </span>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {primaryGuardian?.name || "—"}
                </p>
                <p className="text-[11px] text-slate-600 font-mono">
                  {primaryGuardian?.mobile || "—"}
                </p>
              </div>

              <div>
                <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 block">
                  Residential Address
                </span>
                <p className="text-slate-700 leading-snug mt-0.5 text-[10.5px]">
                  {[
                    student.address.residentialAddress,
                    student.address.city,
                    student.address.state,
                    student.address.pincode,
                  ]
                    .filter(Boolean)
                    .join(", ") || "—"}
                </p>
              </div>

              <div className="pt-1.5 border-t border-slate-100 space-y-0.5">
                <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block">
                  Instructions
                </span>
                <p className="text-[8.5px] text-slate-500 leading-tight">
                  1. This card is property of {school.name}.
                </p>
                <p className="text-[8.5px] text-slate-500 leading-tight">
                  2. If found, please return to {school.address || "the school office"}
                  {school.phone ? ` (${school.phone})` : ""}.
                </p>
              </div>

              <div className="pt-2 flex items-end justify-between border-t border-slate-200">
                <div className="text-[8.5px] text-slate-400">
                  Session: {student.currentSession}
                </div>
                <div className="text-center">
                  <div className="h-5" />
                  <span className="text-[8px] font-bold uppercase tracking-wider text-slate-600 block border-t border-slate-400 pt-0.5">
                    Authorized Signatory
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-[#081B4B] px-4 py-1.5 text-center text-white text-[9.5px] truncate">
              <span>{school.name}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
