/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Printer,
  Search,
  Loader2,
  CheckSquare,
  Square,
  Pencil,
  Palette,
} from "lucide-react";
import QRCode from "qrcode";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { StudentsNav } from "@/components/students/StudentsNav";
import { useToast } from "@/components/ui/Toast";
import { resolveMediaSrc, resolveStudentPhotoSrc } from "@/lib/studentMappers";
import {
  DEFAULT_ID_CARD_FIELDS,
  ID_CARD_TEMPLATES,
  resolveSchoolIdCardConfig,
  type IdCardFieldToggles,
  type IdCardTemplateSpec,
} from "@/data/idCardCatalog";
import { UniversalIdCardRenderer } from "@/components/idcard/UniversalIdCardRenderer";

interface BackendStudent {
  id: string;
  admissionNo: string;
  name: string;
  className: string;
  sectionName: string;
  dateOfBirth?: string;
  photoUrl?: string | null;
  guardianMobile?: string;
  guardianPhone?: string;
  fatherName?: string;
  address?: string;
  residentialAddress?: string;
  status: string;
}

interface SchoolProfile {
  name?: string;
  logoUrl?: string;
  address?: string;
  campusAddress?: string;
  city?: string;
  state?: string;
  phone?: string;
  contactPhone?: string;
  website?: string;
  schoolWebsite?: string;
  affiliationBoard?: string;
  systemSettings?: Record<string, unknown> | null;
}

interface CardDesignConfig {
  schoolName: string;
  logoUrl: string;
  accentColor: string;
  navyColor: string;
  badgeText: string;
  website: string;
  phone: string;
  slogan: string;
  instructions: string;
}

const DESIGN_STORAGE_KEY = "schooliq_student_id_card_design";

const DEFAULT_DESIGN: CardDesignConfig = {
  schoolName: "",
  logoUrl: "",
  accentColor: "#F9B515",
  navyColor: "#172C4A",
  badgeText: "STUDENT",
  website: "",
  phone: "",
  slogan: "Together We Create Future Ready Schools",
  instructions:
    "Wear this card everyday inside campus.\nScan this QR code for daily attendance.\nIf found, return to school office.",
};

export const StudentBulkIdCardsView: React.FC<{
  focusStudentId?: string;
}> = ({ focusStudentId }) => {
  const { toast } = useToast();
  const [students, setStudents] = useState<BackendStudent[]>([]);
  const [school, setSchool] = useState<SchoolProfile>({});
  const [studioTemplate, setStudioTemplate] = useState<IdCardTemplateSpec>(ID_CARD_TEMPLATES[0]);
  const [allowedTemplates, setAllowedTemplates] = useState<IdCardTemplateSpec[]>([
    ID_CARD_TEMPLATES[0],
  ]);
  const [studioFields, setStudioFields] = useState<IdCardFieldToggles>(DEFAULT_ID_CARD_FIELDS);
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const [design, setDesign] = useState<CardDesignConfig>(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(DESIGN_STORAGE_KEY);
        if (raw) return { ...DEFAULT_DESIGN, ...JSON.parse(raw) };
      } catch {
        // ignore
      }
    }
    return DEFAULT_DESIGN;
  });

  // Modals
  const [isDesignOpen, setIsDesignOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<BackendStudent | null>(null);

  useEffect(() => {
    const cleanName = (firstName?: string, lastName?: string, fullName?: string) => {
      const f = (firstName || "").trim();
      const l = (lastName || "").trim();
      if (f) {
        return l && l !== "-" ? `${f} ${l}` : f;
      }
      return (fullName || "Student").replace(/\s+-\s*$/, "").trim();
    };

    const studentsUrl = focusStudentId
      ? `/api/school/students/${encodeURIComponent(focusStudentId)}`
      : "/api/school/students";

    Promise.all([
      fetch(studentsUrl, { cache: "no-store" }).then((r) => (r.ok ? r.json() : {})),
      fetch("/api/examinations/school-profile", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : {}
      ),
    ])
      .then(async ([stuRaw, profRaw]) => {
        let list: BackendStudent[] = [];
        if (focusStudentId) {
          const stuRecord = (stuRaw || {}) as Record<string, unknown>;
          const single = (stuRecord.student || stuRecord.data || stuRaw) as {
            id?: string;
            admissionNo?: string;
            firstName?: string;
            lastName?: string;
            name?: string;
            photoUrl?: string | null;
            dateOfBirth?: string;
            status?: string;
            residentialAddress?: string;
            address?: string;
            section?: { name?: string; class?: { name?: string } };
            className?: string;
            sectionName?: string;
            guardians?: Array<{ phone?: string; fullName?: string; isPrimary?: boolean }>;
            guardianMobile?: string;
            guardianPhone?: string;
          } | null;
          if (single?.id) {
            const primaryG =
              single.guardians?.find((g) => g.isPrimary) || single.guardians?.[0];
            list = [
              {
                id: single.id,
                admissionNo: single.admissionNo || "",
                name: cleanName(single.firstName, single.lastName, single.name),
                className: single.section?.class?.name || single.className || "",
                sectionName: single.section?.name || single.sectionName || "A",
                dateOfBirth: single.dateOfBirth,
                photoUrl: resolveStudentPhotoSrc(single.photoUrl) || null,
                guardianMobile:
                  primaryG?.phone || single.guardianMobile || single.guardianPhone || "",
                guardianPhone:
                  primaryG?.phone || single.guardianPhone || single.guardianMobile || "",
                fatherName: primaryG?.fullName || "",
                address: single.residentialAddress || single.address || "",
                residentialAddress: single.residentialAddress || single.address || "",
                status: single.status || "ACTIVE",
              },
            ];
          }
        } else {
          const stuJson = (stuRaw || {}) as { students?: BackendStudent[] };
          list = Array.isArray(stuJson?.students)
            ? stuJson.students
                .filter((s: BackendStudent) => s.status === "ACTIVE")
                .map((s) => ({
                  ...s,
                  name: cleanName(undefined, undefined, s.name),
                  photoUrl: resolveStudentPhotoSrc(s.photoUrl) || null,
                }))
            : [];
        }

        setStudents(list);
        setSelectedIds(new Set(list.map((s) => s.id)));
        const profJson = (profRaw || {}) as { profile?: SchoolProfile; school?: SchoolProfile };
        const resolvedSchool = profJson.profile || profJson.school;
        if (resolvedSchool) {
          setSchool({
            ...resolvedSchool,
            address:
              resolvedSchool.address ||
              [resolvedSchool.campusAddress, resolvedSchool.city, resolvedSchool.state]
                .filter(Boolean)
                .join(", "),
            phone: resolvedSchool.phone || resolvedSchool.contactPhone,
            website: resolvedSchool.website || resolvedSchool.schoolWebsite,
            logoUrl: resolveMediaSrc(resolvedSchool.logoUrl) || resolvedSchool.logoUrl,
          });
          const resolvedCfg = resolveSchoolIdCardConfig(
            resolvedSchool.systemSettings,
            "student"
          );
          setStudioTemplate(resolvedCfg.template);
          setAllowedTemplates(resolvedCfg.allowedTemplates);
          setStudioFields(resolvedCfg.fields);
        }
        const qrEntries: Record<string, string> = {};
        for (const s of list) {
          try {
            qrEntries[s.id] = await QRCode.toDataURL(`sqiqstudent.${s.id}`, {
              width: 140,
              margin: 1,
            });
          } catch {
            // ignore
          }
        }
        setQrMap(qrEntries);
      })
      .finally(() => setIsLoading(false));
  }, [focusStudentId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.admissionNo.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q)
    );
  }, [students, search]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSaveDesign = () => {
    try {
      localStorage.setItem(DESIGN_STORAGE_KEY, JSON.stringify(design));
    } catch {
      // ignore
    }
    toast({ title: "Student ID Card design updated!", variant: "success" });
    setIsDesignOpen(false);
  };

  const handleSaveStudentEdit = async () => {
    if (!editingStudent) return;
    setStudents((prev) =>
      prev.map((s) => (s.id === editingStudent.id ? editingStudent : s))
    );
    try {
      await fetch(`/api/school/students/${encodeURIComponent(editingStudent.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editingStudent.name,
          admissionNo: editingStudent.admissionNo,
          dateOfBirth: editingStudent.dateOfBirth,
          photoUrl: editingStudent.photoUrl,
          guardianMobile: editingStudent.guardianMobile,
          address: editingStudent.address,
        }),
      });
    } catch {
      // keep local update if backend not restarted yet
    }
    toast({ title: `Updated ID Card for ${editingStudent.name}`, variant: "success" });
    setEditingStudent(null);
  };

  const handleImageUpload = (
    file: File | undefined,
    onDone: (dataUrl: string) => void
  ) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") onDone(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const effectiveSchoolName = design.schoolName || school.name || "SchoolIQ Academy";
  const effectiveLogo = resolveMediaSrc(design.logoUrl || school.logoUrl || "") || "";
  const effectiveWebsite = design.website || school.website || "www.schooliq.edu";
  const effectivePhone = design.phone || school.phone || "+91 90000 00000";
  const instructionLines = design.instructions
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const printable = filtered.filter((s) => selectedIds.has(s.id));

  return (
    <div className="space-y-6 pb-12">
      <div className="print:hidden space-y-4">
        <PageHeader
          title={
            focusStudentId && students[0]
              ? `ID Card — ${students[0].name}`
              : "Student ID Cards & Attendance QR"
          }
          breadcrumbs={[
            { label: "Dashboard", href: "/" },
            { label: "Students", href: "/academics/students" },
            { label: focusStudentId ? "ID Card" : "ID Cards" },
          ]}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {focusStudentId ? (
                <>
                  <Link
                    href="/academics/students"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> Back to Students
                  </Link>
                  <Link
                    href="/students/id-cards"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    All ID Cards
                  </Link>
                </>
              ) : null}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsDesignOpen(true)}
                leftIcon={<Palette className="h-4 w-4" />}
              >
                Edit Card Design
              </Button>
              <Button
                size="sm"
                disabled={printable.length === 0}
                onClick={() => window.print()}
                leftIcon={<Printer className="h-4 w-4" />}
              >
                {focusStudentId ? "Print ID Card" : `Bulk Print (${printable.length})`}
              </Button>
            </div>
          }
        />

        <StudentsNav />

        {!focusStudentId ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student by name, admission no, class..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-xs"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {allowedTemplates.length === 1 ? (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 px-3 py-1.5 text-xs font-bold text-blue-900 dark:text-blue-200">
                  <Palette className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                  <span>{studioTemplate.name}</span>
                  <span className="text-[10px] font-semibold uppercase opacity-75">
                    ({studioTemplate.orientation})
                  </span>
                </span>
              ) : null}

              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setSelectedIds(
                    selectedIds.size === filtered.length
                      ? new Set()
                      : new Set(filtered.map((s) => s.id))
                  )
                }
              >
                {selectedIds.size === filtered.length ? "Deselect All" : "Select All"}
              </Button>
            </div>
          </div>
        ) : null}

        {/* Visual Assigned Design Picker (ONLY Master Admin allowed templates) */}
        {allowedTemplates.length > 1 && (
          <div className="rounded-2xl border border-blue-200/80 dark:border-blue-900 bg-blue-50/40 dark:bg-slate-900/60 p-3 space-y-2 print:hidden">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-blue-900 dark:text-blue-200">
                <Palette className="h-3.5 w-3.5 text-blue-600" />
                Assigned ID Card Designs ({allowedTemplates.length})
              </span>
              <span className="text-[11px] font-semibold text-slate-500">
                Active: <strong className="text-blue-700">{studioTemplate.name}</strong>
              </span>
            </div>
            <div className="flex items-stretch gap-3 overflow-x-auto pb-1">
              {allowedTemplates.map((tpl) => {
                const isActive = tpl.id === studioTemplate.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setStudioTemplate(tpl);
                      toast({ title: `Switched to ${tpl.name}`, variant: "success" });
                    }}
                    className={`no-btn-anim shrink-0 w-[160px] rounded-xl border-2 p-2 bg-white dark:bg-slate-950 text-left transition ${
                      isActive
                        ? "border-blue-600 ring-2 ring-blue-500/20 shadow-sm"
                        : "border-slate-200 dark:border-slate-800 hover:border-blue-300"
                    }`}
                  >
                    <div className="w-full h-[96px] rounded-lg bg-slate-50 dark:bg-slate-900 flex items-center justify-center overflow-hidden">
                      <div
                        style={{
                          transform: tpl.orientation === "landscape" ? "scale(0.38)" : "scale(0.24)",
                          transformOrigin: "center center",
                        }}
                      >
                        <UniversalIdCardRenderer
                          template={tpl}
                          school={{
                            name: effectiveSchoolName,
                            logoUrl: effectiveLogo || null,
                          }}
                          person={{
                            kind: "student",
                            idCode: filtered[0]?.admissionNo || "2026-001",
                            fullName: filtered[0]?.name || "Student",
                            subtitle: filtered[0]?.className || "Class",
                            qrValue: "PREVIEW",
                            roleBadge: design.badgeText || "STUDENT",
                          }}
                          fields={studioFields}
                          mode="front"
                          compact
                        />
                      </div>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-1">
                      <span className="text-[10px] font-extrabold text-slate-900 dark:text-white truncate">
                        {tpl.name}
                      </span>
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0 border border-white"
                        style={{ backgroundColor: tpl.primary }}
                      />
                    </div>
                    <div className="text-[9px] font-semibold text-slate-500 uppercase">
                      {tpl.orientation}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {isLoading ? (
        <Card className="p-12 text-center text-xs text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
          Generating student QR ID cards...
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="p-10 text-center text-xs text-slate-500">
          No active students found. Enroll students from <strong>/students/new</strong> first.
        </Card>
      ) : (
        <div
          className={
            focusStudentId
              ? "mx-auto max-w-xl print:max-w-none"
              : "grid grid-cols-1 xl:grid-cols-2 gap-6 print:grid-cols-1 print:gap-4"
          }
        >
          {filtered.map((stu) => {
            const isSelected = selectedIds.has(stu.id);
            return (
              <div
                key={stu.id}
                className={`rounded-2xl border p-4 bg-white dark:bg-slate-900 space-y-3 ${
                  isSelected ? "border-blue-300" : "border-slate-200 opacity-60 print:hidden"
                }`}
              >
                <div className="flex items-center justify-between print:hidden">
                  <button
                    type="button"
                    onClick={() => toggleSelect(stu.id)}
                    className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200"
                  >
                    {isSelected ? (
                      <CheckSquare className="h-4 w-4 text-blue-600" />
                    ) : (
                      <Square className="h-4 w-4 text-slate-400" />
                    )}
                    {stu.name} ({stu.admissionNo})
                  </button>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-500">
                      {stu.className} - {stu.sectionName}
                    </span>
                    <button
                      type="button"
                      title="Edit Card"
                      aria-label="Edit Card"
                      onClick={() => setEditingStudent({ ...stu })}
                      className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <span className="uiverse-pill-icon"><Pencil className="h-3.5 w-3.5" /></span>
                      <span className="uiverse-pill-label">Edit Card</span>
                    </button>
                  </div>
                </div>

                {/* Front & Back Cards using Assigned Master Admin Studio Template */}
                <div className="flex items-center justify-center py-1 overflow-x-auto">
                  <UniversalIdCardRenderer
                    template={studioTemplate}
                    school={{
                      name: effectiveSchoolName,
                      logoUrl: effectiveLogo || null,
                      address: school.address || "",
                      phone: effectivePhone,
                      website: effectiveWebsite,
                      board: school.affiliationBoard || "",
                    }}
                    person={{
                      kind: "student",
                      idCode: stu.admissionNo || stu.id,
                      fullName: stu.name,
                      subtitle: `${stu.className}${stu.sectionName ? ` - ${stu.sectionName}` : ""}`,
                      fatherName: stu.fatherName || undefined,
                      dob: stu.dateOfBirth ? String(stu.dateOfBirth).slice(0, 10) : undefined,
                      phone: stu.guardianMobile || stu.guardianPhone || undefined,
                      address: stu.residentialAddress || stu.address || undefined,
                      photoUrl: stu.photoUrl || null,
                      qrValue: `sqiqstudent.${stu.id}`,
                      roleBadge: design.badgeText || "STUDENT",
                    }}
                    fields={studioFields}
                    mode="both"
                    scale={studioTemplate.orientation === "landscape" ? 0.78 : 0.92}
                    precomputedQrDataUrl={qrMap[stu.id]}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Customize Card Design Modal */}
      <Modal
        isOpen={isDesignOpen}
        onClose={() => setIsDesignOpen(false)}
        title="Customize Student ID Card Design"
      >
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">School Name</label>
              <input
                type="text"
                value={design.schoolName}
                onChange={(e) => setDesign({ ...design, schoolName: e.target.value })}
                placeholder={school.name || "School Name"}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Vertical Badge Label</label>
              <input
                type="text"
                value={design.badgeText}
                onChange={(e) => setDesign({ ...design, badgeText: e.target.value })}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Header / Accent Color</label>
              <input
                type="color"
                value={design.accentColor}
                onChange={(e) => setDesign({ ...design, accentColor: e.target.value })}
                className="w-full h-9 rounded-lg border border-slate-200 cursor-pointer"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Navy Ribbon &amp; Text Color</label>
              <input
                type="color"
                value={design.navyColor}
                onChange={(e) => setDesign({ ...design, navyColor: e.target.value })}
                className="w-full h-9 rounded-lg border border-slate-200 cursor-pointer"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1">Upload School Logo</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) =>
                handleImageUpload(e.target.files?.[0], (url) =>
                  setDesign((prev) => ({ ...prev, logoUrl: url }))
                )
              }
              className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">School Website</label>
              <input
                type="text"
                value={design.website}
                onChange={(e) => setDesign({ ...design, website: e.target.value })}
                placeholder={school.website || "www.schooliq.edu"}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">School Phone</label>
              <input
                type="text"
                value={design.phone}
                onChange={(e) => setDesign({ ...design, phone: e.target.value })}
                placeholder={school.phone || "+91 90000 00000"}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1">Instructions (one per line)</label>
            <textarea
              rows={3}
              value={design.instructions}
              onChange={(e) => setDesign({ ...design, instructions: e.target.value })}
              className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Footer Slogan</label>
            <input
              type="text"
              value={design.slogan}
              onChange={(e) => setDesign({ ...design, slogan: e.target.value })}
              className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setDesign(DEFAULT_DESIGN);
                localStorage.removeItem(DESIGN_STORAGE_KEY);
              }}
            >
              Reset Default
            </Button>
            <Button size="sm" onClick={handleSaveDesign}>
              Save Design
            </Button>
          </div>
        </div>
      </Modal>

      {/* Edit Individual Student Card Modal */}
      <Modal
        isOpen={Boolean(editingStudent)}
        onClose={() => setEditingStudent(null)}
        title={`Edit ID Card — ${editingStudent?.name || ""}`}
      >
        {editingStudent && (
          <div className="space-y-3 text-xs">
            <div className="flex items-center gap-4 rounded-xl border border-slate-200 dark:border-slate-800 p-3 bg-slate-50/50 dark:bg-slate-900/40">
              <div className="h-16 w-16 rounded-xl overflow-hidden border border-slate-300 bg-white shrink-0 flex items-center justify-center">
                {editingStudent.photoUrl ? (
                  <img
                    src={editingStudent.photoUrl}
                    alt={editingStudent.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-lg font-bold text-slate-400">
                    {editingStudent.name.slice(0, 1).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="flex-1">
                <label className="block font-semibold mb-1">Change Student Photo</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    handleImageUpload(e.target.files?.[0], (url) =>
                      setEditingStudent((prev) => (prev ? { ...prev, photoUrl: url } : null))
                    )
                  }
                  className="w-full p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Student Name</label>
                <input
                  type="text"
                  value={editingStudent.name}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, name: e.target.value })
                  }
                  className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Admission No.</label>
                <input
                  type="text"
                  value={editingStudent.admissionNo}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, admissionNo: e.target.value })
                  }
                  className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Class</label>
                <input
                  type="text"
                  value={editingStudent.className}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, className: e.target.value })
                  }
                  className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Section</label>
                <input
                  type="text"
                  value={editingStudent.sectionName}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, sectionName: e.target.value })
                  }
                  className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">DOB</label>
                <input
                  type="date"
                  value={editingStudent.dateOfBirth ? String(editingStudent.dateOfBirth).slice(0, 10) : ""}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, dateOfBirth: e.target.value })
                  }
                  className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Parent Phone</label>
                <input
                  type="text"
                  value={editingStudent.guardianMobile || ""}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, guardianMobile: e.target.value })
                  }
                  className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">Address</label>
              <input
                type="text"
                value={editingStudent.address || ""}
                onChange={(e) =>
                  setEditingStudent({ ...editingStudent, address: e.target.value })
                }
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" size="sm" onClick={() => setEditingStudent(null)}>
                Cancel
              </Button>
              <Button size="sm" onClick={handleSaveStudentEdit}>
                Apply Changes
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
