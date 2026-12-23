/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FileText, Printer } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { StudentsNav } from "../StudentsNav";
import { useToast } from "@/components/ui/Toast";
import { resolveMediaSrc } from "@/lib/studentMappers";
import { getActiveAuthSession } from "@/services/masterAdminStore";

interface DbStudent {
  id: string;
  admissionNumber: string;
  name: string;
  className?: string;
  sectionName?: string;
  fatherName?: string;
  motherName?: string;
  dob?: string;
  dateOfBirth?: string;
  caste?: string;
  category?: string;
  photoUrl?: string;
  avatarUrl?: string;
  createdAt?: string;
  status?: string;
}

interface SchoolProfileInfo {
  name: string;
  tagline?: string;
  campusAddress?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  contactPhone?: string;
  contactEmail?: string;
  schoolWebsite?: string;
  affiliationBoard?: string;
  affiliationNo?: string;
  udiseNumber?: string;
  logoUrl?: string;
  crestUrl?: string;
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function formatDateInWords(isoOrDmy: string): string {
  if (!isoOrDmy) return "-";
  const d = new Date(isoOrDmy);
  if (Number.isNaN(d.getTime())) return isoOrDmy;
  const day = d.getDate();
  const suffix =
    day % 10 === 1 && day !== 11
      ? "st"
      : day % 10 === 2 && day !== 12
        ? "nd"
        : day % 10 === 3 && day !== 13
          ? "rd"
          : "th";
  return `${day}${suffix} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

function formatDmy(isoOrDmy: string): string {
  if (!isoOrDmy) return "-";
  const d = new Date(isoOrDmy);
  if (Number.isNaN(d.getTime())) return isoOrDmy;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}-${mm}-${d.getFullYear()}`;
}

export const StudentTransferView: React.FC = () => {
  const { toast } = useToast();
  const [students, setStudents] = useState<DbStudent[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [isBlankSample, setIsBlankSample] = useState(false);

  const [tcForm, setTcForm] = useState({
    tcNumber: `TC-${new Date().getFullYear()}-0001`,
    issueDate: formatDmy(new Date().toISOString()),
    dobFigure: "",
    dobWords: "",
    nationality: "Indian",
    casteCategory: "General",
    firstAdmission: "",
    lastClass: "",
    annualExamResult: "Pass",
    failedStatus: "No",
    subjectsStudied: "1. English  2. Hindi  3. Maths  4. Science  5. Social Studies",
    qualifiedForPromotion: "Yes",
    duesPaidUpTo: `${MONTHS[new Date().getMonth()]} ${new Date().getFullYear()}`,
    feeConcession: "No",
    reason: "Parent Relocation / Transfer",
  });

  const [schoolProfile, setSchoolProfile] = useState<SchoolProfileInfo>(() => {
    const t = getActiveAuthSession()?.tenant as Record<string, any> | undefined;
    return {
      name: t?.name || "SHREE RAM PUBLIC SCHOOL",
      tagline: t?.tagline || "",
      campusAddress: t?.campusAddress || "",
      city: t?.city || "",
      state: t?.state || "",
      postalCode: t?.postalCode || "",
      contactPhone: t?.contactPhone || "",
      contactEmail: t?.contactEmail || "",
      schoolWebsite: t?.schoolWebsite || "",
      affiliationBoard: t?.board || t?.affiliationBoard || "CBSE",
      affiliationNo: t?.affiliationNo || "",
      udiseNumber: t?.udiseNumber || "",
      logoUrl: t?.logoUrl || t?.crestUrl || t?.logo || "",
    };
  });

  const schoolName = schoolProfile.name || "SHREE RAM PUBLIC SCHOOL";
  const schoolAddress = [
    schoolProfile.campusAddress,
    schoolProfile.city,
    schoolProfile.state,
    schoolProfile.postalCode,
  ]
    .filter(Boolean)
    .join(", ");
  const schoolLogo = resolveMediaSrc(schoolProfile.logoUrl || schoolProfile.crestUrl);

  const populateForStudent = useCallback((stu: DbStudent, idx: number) => {
    const rawDob = stu.dateOfBirth || stu.dob || "";
    const cls = stu.className || "-";
    const admDate = stu.createdAt ? formatDateInWords(stu.createdAt) : "April 2026";
    setTcForm((prev) => ({
      ...prev,
      tcNumber: `TC-${new Date().getFullYear()}-${String(idx + 1).padStart(4, "0")}`,
      dobFigure: rawDob ? formatDmy(rawDob) : "",
      dobWords: rawDob ? formatDateInWords(rawDob) : "",
      casteCategory: stu.category || stu.caste || "General",
      firstAdmission: `${admDate} (${cls})`,
      lastClass: cls,
    }));
  }, []);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const [stuRes, profRes] = await Promise.all([
        fetch("/api/school/students", { cache: "no-store" }),
        fetch("/api/examinations/school-profile", { cache: "no-store" }).catch(() => null),
      ]);

      if (profRes && profRes.ok) {
        const profJson = await profRes.json().catch(() => ({}));
        const p = profJson?.profile;
        if (p) {
          setSchoolProfile({
            name: p.name || "SHREE RAM PUBLIC SCHOOL",
            tagline: p.tagline || "",
            campusAddress: p.campusAddress || "",
            city: p.city || "",
            state: p.state || "",
            postalCode: p.postalCode || "",
            contactPhone: p.contactPhone || "",
            contactEmail: p.contactEmail || "",
            schoolWebsite: p.schoolWebsite || "",
            affiliationBoard: p.affiliationBoard || "CBSE",
            affiliationNo: p.affiliationNo || "",
            udiseNumber: p.udiseNumber || "",
            logoUrl: p.logoUrl || p.crestUrl || "",
            crestUrl: p.crestUrl || "",
          });
        }
      }

      const json = stuRes.ok ? await stuRes.json().catch(() => ({})) : {};
      const rawList = Array.isArray(json?.students) ? json.students : [];
      const list: DbStudent[] = rawList.map((s: any) => {
        const guardians: Array<{ relation?: string; fullName?: string; name?: string }> =
          Array.isArray(s.guardians) ? s.guardians : [];
        const father =
          s.fatherName ||
          guardians.find((g) => (g.relation || "").toUpperCase() === "FATHER")?.fullName ||
          guardians[0]?.fullName ||
          "";
        const mother =
          s.motherName ||
          guardians.find((g) => (g.relation || "").toUpperCase() === "MOTHER")?.fullName ||
          "";
        return {
          id: s.id,
          admissionNumber: s.admissionNo || s.admissionNumber || "",
          name: s.fullName || s.name || `${s.firstName || ""} ${s.lastName || ""}`.trim(),
          className: s.currentClass || s.className || "",
          sectionName: s.currentSection || s.sectionName || "",
          fatherName: father,
          motherName: mother,
          dob: s.dateOfBirth || s.dob || "",
          dateOfBirth: s.dateOfBirth || s.dob || "",
          caste: s.caste || "",
          category: s.category || "",
          photoUrl: s.photoUrl || s.avatarUrl || "",
          avatarUrl: s.avatarUrl || "",
          createdAt: s.createdAt,
          status: s.status,
        };
      });
      setStudents(list);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].id);
        populateForStudent(list[0], 0);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedId, populateForStudent]);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  const activeStudent = students.find((s) => s.id === selectedId) || students[0];
  const studentPhoto = resolveMediaSrc(activeStudent?.photoUrl || activeStudent?.avatarUrl);

  const handleIssueTc = async () => {
    if (!activeStudent) return;
    setProcessing(true);
    try {
      const res = await fetch(`/api/school/students/${encodeURIComponent(activeStudent.id)}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "TRANSFERRED", reason: tcForm.reason }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({
        title: `Official Transfer Certificate issued for ${activeStudent.name}!`,
        variant: "success",
      });
      await loadStudents();
    } catch {
      toast({ title: "Could not process student transfer.", variant: "danger" });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-5 pb-12 text-xs">
      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 8mm;
          }
          body * {
            visibility: hidden !important;
          }
          .tc-print-sheet,
          .tc-print-sheet * {
            visibility: visible !important;
          }
          .tc-print-sheet {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            box-shadow: none !important;
            margin: 0 !important;
          }
        }
      `}</style>

      <div className="print:hidden space-y-4">
        <PageHeader
          title="Student Transfer & Certificate (TC) Hub"
          breadcrumbs={[
            { label: "Dashboard", href: "/" },
            { label: "Students", href: "/students" },
            { label: "Transfer & TC" },
          ]}
        />
        <StudentsNav />
      </div>

      {loading ? (
        <div className="py-12 flex justify-center">
          <OrbitLoader size="md" label="loading" />
        </div>
      ) : students.length === 0 ? (
        <Card className="p-8 text-center text-slate-500">
          No enrolled students found in the database for this school.
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Form Controls */}
          <Card className="lg:col-span-4 print:hidden">
            <CardContent className="p-4 space-y-2.5">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                TC Details &amp; Student Selection
              </h3>

              <div>
                <label className="block text-[10.5px] font-bold text-slate-500 mb-1">
                  Select Student
                </label>
                <select
                  value={selectedId}
                  onChange={(e) => {
                    const idx = students.findIndex((s) => s.id === e.target.value);
                    setSelectedId(e.target.value);
                    if (idx >= 0) populateForStudent(students[idx], idx);
                  }}
                  className="cursor-pointer w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 outline-none font-semibold"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.admissionNumber}) — {s.status || "ACTIVE"}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">TC No</label>
                  <input
                    type="text"
                    value={tcForm.tcNumber}
                    onChange={(e) => setTcForm({ ...tcForm, tcNumber: e.target.value })}
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-200 outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Issue Date</label>
                  <input
                    type="text"
                    value={tcForm.issueDate}
                    onChange={(e) => setTcForm({ ...tcForm, issueDate: e.target.value })}
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-200 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">DOB (Figure)</label>
                  <input
                    type="text"
                    value={tcForm.dobFigure}
                    onChange={(e) => setTcForm({ ...tcForm, dobFigure: e.target.value })}
                    placeholder="01-09-2015"
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-200 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">DOB (Words)</label>
                  <input
                    type="text"
                    value={tcForm.dobWords}
                    onChange={(e) => setTcForm({ ...tcForm, dobWords: e.target.value })}
                    placeholder="1st September 2015"
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-200 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Category (SC/ST/OBC)</label>
                  <input
                    type="text"
                    value={tcForm.casteCategory}
                    onChange={(e) => setTcForm({ ...tcForm, casteCategory: e.target.value })}
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-200 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Last Class</label>
                  <input
                    type="text"
                    value={tcForm.lastClass}
                    onChange={(e) => setTcForm({ ...tcForm, lastClass: e.target.value })}
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-200 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                  Date of First Admission &amp; Class
                </label>
                <input
                  type="text"
                  value={tcForm.firstAdmission}
                  onChange={(e) => setTcForm({ ...tcForm, firstAdmission: e.target.value })}
                  className="w-full h-8 px-2.5 rounded-lg border border-slate-200 outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                  Subjects Studied
                </label>
                <input
                  type="text"
                  value={tcForm.subjectsStudied}
                  onChange={(e) => setTcForm({ ...tcForm, subjectsStudied: e.target.value })}
                  className="w-full h-8 px-2.5 rounded-lg border border-slate-200 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Annual Result</label>
                  <input
                    type="text"
                    value={tcForm.annualExamResult}
                    onChange={(e) => setTcForm({ ...tcForm, annualExamResult: e.target.value })}
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-200 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Promoted?</label>
                  <input
                    type="text"
                    value={tcForm.qualifiedForPromotion}
                    onChange={(e) => setTcForm({ ...tcForm, qualifiedForPromotion: e.target.value })}
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-200 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Dues Paid Up To</label>
                  <input
                    type="text"
                    value={tcForm.duesPaidUpTo}
                    onChange={(e) => setTcForm({ ...tcForm, duesPaidUpTo: e.target.value })}
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-200 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Fee Concession</label>
                  <input
                    type="text"
                    value={tcForm.feeConcession}
                    onChange={(e) => setTcForm({ ...tcForm, feeConcession: e.target.value })}
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-200 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                  Reason for Transfer
                </label>
                <input
                  type="text"
                  value={tcForm.reason}
                  onChange={(e) => setTcForm({ ...tcForm, reason: e.target.value })}
                  className="w-full h-8 px-2.5 rounded-lg border border-slate-200 outline-none"
                />
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <Button
                  type="button"
                  isLoading={processing}
                  onClick={() => void handleIssueTc()}
                  className="cursor-pointer w-full bg-[#081B4B] hover:bg-[#0f2766] text-white font-bold"
                  leftIcon={<FileText className="h-3.5 w-3.5" />}
                >
                  Mark Transferred &amp; Issue TC
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsBlankSample(false);
                    setTimeout(() => window.print(), 80);
                  }}
                  className="cursor-pointer w-full"
                  leftIcon={<Printer className="h-3.5 w-3.5" />}
                >
                  Print Pre-filled TC (A4)
                </Button>
                <Button
                  type="button"
                  variant={isBlankSample ? "primary" : "outline"}
                  onClick={() => {
                    setIsBlankSample(true);
                    setTimeout(() => window.print(), 100);
                  }}
                  className="cursor-pointer w-full"
                  leftIcon={<Printer className="h-3.5 w-3.5" />}
                >
                  Download Blank TC Sample (Manual)
                </Button>
                {isBlankSample && (
                  <button
                    type="button"
                    onClick={() => setIsBlankSample(false)}
                    className="cursor-pointer text-[11px] font-semibold text-blue-600 hover:underline text-center"
                  >
                    Switch back to Pre-filled Student TC
                  </button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Right Official 14-Point CBSE Transfer Certificate */}
          {activeStudent && (
            <div className="lg:col-span-8">
              <div className="tc-print-sheet relative bg-white text-slate-900 border-2 border-slate-800 p-6 sm:p-8 shadow-md overflow-hidden">
                {/* Faint Watermark */}
                {schoolLogo && (
                  <img
                    src={schoolLogo}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none select-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 object-contain opacity-[0.06]"
                  />
                )}

                {/* Auto School Header (Logo next to School Details) */}
                <div className="relative z-10 flex items-center justify-center gap-4 border-b-2 border-slate-900 pb-3.5">
                  {schoolLogo && (
                    <img
                      src={schoolLogo}
                      alt={schoolName}
                      className="h-20 w-20 object-contain shrink-0"
                    />
                  )}
                  <div className="text-center">
                    <h2 className="text-lg sm:text-xl font-black uppercase tracking-wide text-[#081B4B]">
                      {schoolName}
                    </h2>
                    {schoolProfile.tagline && (
                      <p className="text-[10.5px] font-semibold text-slate-600">
                        {schoolProfile.tagline}
                      </p>
                    )}
                    {schoolAddress && (
                      <p className="text-[11px] text-slate-700 mt-0.5">{schoolAddress}</p>
                    )}
                    {(schoolProfile.contactPhone || schoolProfile.contactEmail || schoolProfile.schoolWebsite) && (
                      <p className="text-[10px] text-slate-600 mt-0.5">
                        {[
                          schoolProfile.contactPhone ? `Ph: ${schoolProfile.contactPhone}` : "",
                          schoolProfile.contactEmail ? `Email: ${schoolProfile.contactEmail}` : "",
                          schoolProfile.schoolWebsite ? `Web: ${schoolProfile.schoolWebsite}` : "",
                        ]
                          .filter(Boolean)
                          .join("  |  ")}
                      </p>
                    )}
                    <p className="text-[10.5px] font-bold text-slate-800 mt-0.5">
                      Affiliated to {schoolProfile.affiliationBoard || "CBSE"}
                      {schoolProfile.affiliationNo
                        ? `  |  Affiliation No: ${schoolProfile.affiliationNo}`
                        : ""}
                      {schoolProfile.udiseNumber
                        ? `  |  UDISE Code: ${schoolProfile.udiseNumber}`
                        : ""}
                    </p>
                  </div>
                </div>

                {/* Title Banner + Student Photo (Original CBSE TC Format) */}
                <div className="relative z-10 flex items-center justify-between gap-4 mt-4 mb-2">
                  <div className="w-20 shrink-0" />
                  <div className="bg-slate-900 text-white px-6 py-1.5 text-xs font-extrabold tracking-[0.22em] uppercase">
                    TRANSFER CERTIFICATE
                  </div>
                  <div className="w-20 shrink-0 flex justify-end">
                    <div className="h-24 w-20 border border-slate-700 bg-slate-50 flex items-center justify-center overflow-hidden">
                      {!isBlankSample && studentPhoto ? (
                        <img
                          src={studentPhoto}
                          alt={activeStudent.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="text-[9px] text-slate-400 text-center px-1">
                          Affix Student Photo
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* TC No, Admission No, Date */}
                <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold mb-4">
                  <div>
                    <span>TC No : </span>
                    <span className="inline-block min-w-[90px] border-b border-dotted border-slate-700 px-2 font-mono font-bold">
                      {isBlankSample ? "\u00A0" : tcForm.tcNumber}
                    </span>
                  </div>
                  <div>
                    <span>Admission No : </span>
                    <span className="inline-block min-w-[90px] border-b border-dotted border-slate-700 px-2 font-mono font-bold">
                      {isBlankSample ? "\u00A0" : activeStudent.admissionNumber}
                    </span>
                  </div>
                  <div>
                    <span>Date : </span>
                    <span className="inline-block min-w-[90px] border-b border-dotted border-slate-700 px-2 font-bold">
                      {isBlankSample ? "\u00A0" : tcForm.issueDate}
                    </span>
                  </div>
                </div>

                {/* 14 Official Points */}
                <div className="relative z-10 space-y-2.5 text-[12px] leading-relaxed">
                  {[
                    { no: "1.", label: "Name of the Pupil", val: activeStudent.name },
                    { no: "2.", label: "Mother's Name", val: activeStudent.motherName || "-" },
                    { no: "3.", label: "Father's / Guardian's Name", val: activeStudent.fatherName || "-" },
                  ].map((row) => (
                    <div key={row.no} className="flex items-baseline gap-2">
                      <span className="font-bold whitespace-nowrap">
                        {row.no} {row.label} :
                      </span>
                      <span className="flex-1 border-b border-dotted border-slate-500 px-2 font-semibold uppercase">
                        {isBlankSample ? "\u00A0" : row.val}
                      </span>
                    </div>
                  ))}

                  <div className="space-y-1">
                    <p className="font-bold">
                      4. Date of Birth (In Christian Era) according to Admission &amp; Withdrawal Register :
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pl-4">
                      <div className="flex items-baseline gap-2">
                        <span className="font-bold whitespace-nowrap">(in Figure) :</span>
                        <span className="flex-1 border-b border-dotted border-slate-500 px-2 font-semibold">
                          {isBlankSample ? "\u00A0" : tcForm.dobFigure || "-"}
                        </span>
                      </div>
                      <div className="flex items-baseline gap-2">
                        <span className="font-bold whitespace-nowrap">(In Words) :</span>
                        <span className="flex-1 border-b border-dotted border-slate-500 px-2 font-semibold">
                          {isBlankSample ? "\u00A0" : tcForm.dobWords || "-"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {[
                    { no: "5.", label: "Nationality", val: tcForm.nationality },
                    { no: "6.", label: "Whether the candidate belongs to Scheduled Caste or Scheduled Tribe or OBC", val: tcForm.casteCategory },
                    { no: "7.", label: "Date of first admission in the School with class", val: tcForm.firstAdmission },
                    { no: "8.", label: "Class in which the pupil just studied (in figure)", val: tcForm.lastClass },
                    { no: "9.", label: "School/Board Annual Examination last taken with result", val: tcForm.annualExamResult },
                    { no: "10.", label: "Whether failed, if so once/twice in the same class", val: tcForm.failedStatus },
                    { no: "11.", label: "Subject studied", val: tcForm.subjectsStudied },
                    { no: "12.", label: "Whether qualified for promotion to the higher class", val: tcForm.qualifiedForPromotion },
                    { no: "13.", label: "Month up to which the pupil has paid school dues", val: tcForm.duesPaidUpTo },
                    { no: "14.", label: "Any fee concession availed of, if so, the nature of such concession", val: tcForm.feeConcession },
                  ].map((row) => (
                    <div key={row.no} className="flex flex-wrap items-baseline gap-2">
                      <span className="font-bold">
                        {row.no} {row.label} :
                      </span>
                      <span className="flex-1 min-w-[140px] border-b border-dotted border-slate-500 px-2 font-semibold">
                        {isBlankSample ? "\u00A0" : row.val || "-"}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Official Footer Signatures */}
                <div className="relative z-10 mt-10 pt-4 border-t border-slate-300 grid grid-cols-3 gap-4 text-center text-[11px] font-bold text-slate-700">
                  <div>
                    <div className="h-8" />
                    <div className="border-t border-slate-500 pt-1">Signature of Class Teacher</div>
                  </div>
                  <div>
                    <div className="h-8" />
                    <div className="border-t border-slate-500 pt-1">Checked By (Office)</div>
                  </div>
                  <div>
                    <div className="h-8" />
                    <div className="border-t border-slate-500 pt-1">Principal Signature &amp; Seal</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
