"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Printer, ShieldCheck, ScanLine } from "lucide-react";
import { Student } from "@/types/students";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { getActiveAuthSession } from "@/services/masterAdminStore";
import { resolveMediaSrc } from "@/lib/studentMappers";
import {
  DEFAULT_ID_CARD_FIELDS,
  ID_CARD_TEMPLATES,
  resolveSchoolIdCardConfig,
  type IdCardFieldToggles,
  type IdCardTemplateSpec,
} from "@/data/idCardCatalog";
import { UniversalIdCardRenderer } from "@/components/idcard/UniversalIdCardRenderer";

interface StudentIdCardViewProps {
  student: Student;
}

interface SchoolBrandInfo {
  name: string;
  logoUrl: string | null;
  address: string;
  phone: string;
  website: string;
  board: string;
}

export const StudentIdCardView: React.FC<StudentIdCardViewProps> = ({
  student,
}) => {
  const [template, setTemplate] = useState<IdCardTemplateSpec>(ID_CARD_TEMPLATES[0]);
  const [fields, setFields] = useState<IdCardFieldToggles>(DEFAULT_ID_CARD_FIELDS);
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
      website: "",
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
          website: p.schoolWebsite || p.website || prev.website,
          board: p.affiliationBoard || prev.board,
        }));
        const resolved = resolveSchoolIdCardConfig(p.systemSettings, "student");
        setTemplate(resolved.template);
        setFields(resolved.fields);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const primaryGuardian =
    student.guardians.find((g) => g.isPrimaryContact) || student.guardians[0];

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
                onClick={() => window.print()}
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
              Active Studio Design: <strong>{template.name}</strong> ({template.orientation}) • QR encodes Admission No <strong className="font-mono">{qrValue}</strong>.
            </span>
          </div>
          <span className="hidden sm:inline font-mono text-[11px] bg-white px-2 py-0.5 rounded border border-blue-200 text-blue-800">
            Adm: {qrValue}
          </span>
        </div>
      </div>

      {/* Live Front + Back Card using Assigned Master Admin Studio Template */}
      <div className="flex justify-center py-6 print:py-0">
        <UniversalIdCardRenderer
          template={template}
          school={{
            name: school.name,
            logoUrl: school.logoUrl,
            address: school.address,
            phone: school.phone,
            website: school.website,
            board: school.board,
            session: student.currentSession,
          }}
          person={{
            kind: "student",
            idCode: qrValue,
            fullName: student.fullName,
            subtitle: `Class ${student.currentClass} • Sec ${student.currentSection}`,
            secondaryLabel: student.currentRollNumber ? `Roll No. ${student.currentRollNumber}` : undefined,
            fatherName: student.fatherName || primaryGuardian?.name || undefined,
            dob: student.dateOfBirth || undefined,
            bloodGroup: student.bloodGroup || undefined,
            phone: primaryGuardian?.mobile || student.emergencyContactNumber || undefined,
            photoUrl: resolveMediaSrc(student.avatarUrl) || null,
            qrValue,
            roleBadge: "STUDENT",
            validThru: student.currentSession ? `VALID: ${student.currentSession}` : undefined,
          }}
          fields={fields}
          mode="both"
        />
      </div>
    </div>
  );
};
