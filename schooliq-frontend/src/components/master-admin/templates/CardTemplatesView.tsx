"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Building2,
  Check,
  IdCard,
  Loader2,
  Palette,
  RotateCcw,
  Search,
  SlidersHorizontal,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";
import {
  DEFAULT_ID_CARD_FIELDS,
  ID_CARD_CATEGORIES,
  ID_CARD_TEMPLATES,
  getIdCardTemplateById,
  type IdCardCategory,
  type IdCardFieldToggles,
  type IdCardOrientation,
  type IdCardTemplateSpec,
  type SchoolIdCardConfig,
} from "@/data/idCardCatalog";
import {
  UniversalIdCardRenderer,
  type UniversalIdCardPerson,
  type UniversalIdCardSchool,
} from "@/components/idcard/UniversalIdCardRenderer";

interface MasterSchoolItem {
  id: string;
  schoolCode: string;
  name: string;
  city?: string;
  state?: string;
  contactPhone?: string;
  schoolWebsite?: string;
  board?: string;
  logoUrl?: string | null;
  systemSettings?: {
    idCardTemplate?: string;
    idCardTemplates?: SchoolIdCardConfig;
  } | null;
}

const SAMPLE_STUDENT: UniversalIdCardPerson = {
  kind: "student",
  idCode: "2026-1042",
  fullName: "Aarav Sharma",
  subtitle: "Class VIII • Section A",
  secondaryLabel: "Roll No. 14",
  fatherName: "Rajesh Sharma",
  dob: "12 Aug 2012",
  bloodGroup: "O+",
  phone: "+91 98765 43210",
  address: "Sector 14, Main Campus Road",
  qrValue: "SCHOOLIQ-STU-1042",
  roleBadge: "STUDENT",
  validThru: "VALID: 2026-27",
};

const SAMPLE_STAFF: UniversalIdCardPerson = {
  kind: "staff",
  idCode: "EMP-1001",
  fullName: "Dr. Priya Verma",
  subtitle: "Senior Mathematics Faculty",
  secondaryLabel: "Academics Department",
  dob: "04 May 1988",
  bloodGroup: "B+",
  phone: "+91 98765 11223",
  address: "Faculty Enclave, Block B",
  qrValue: "SCHOOLIQ-STAFF-1001",
  roleBadge: "FACULTY",
  validThru: "VALID: 2026-27",
};

const FIELD_LABELS: Array<{ key: keyof IdCardFieldToggles; label: string }> = [
  { key: "showQr", label: "QR Code" },
  { key: "showFatherName", label: "Father Name" },
  { key: "showDob", label: "Date of Birth" },
  { key: "showBloodGroup", label: "Blood Group" },
  { key: "showPhone", label: "Phone" },
  { key: "showAddress", label: "Address" },
  { key: "showSignature", label: "Signature" },
  { key: "showValidThru", label: "Validity" },
];

export const CardTemplatesView: React.FC = () => {
  const { toast } = useToast();
  const [schools, setSchools] = useState<MasterSchoolItem[]>([]);
  const [selectedSchoolId, setSelectedSchoolId] = useState("");
  const [assignTarget, setAssignTarget] = useState<"student" | "staff">("student");

  const [studentTplId, setStudentTplId] = useState("teal-gold");
  const [staffTplId, setStaffTplId] = useState("navy-gold");
  const [allowedTemplateIds, setAllowedTemplateIds] = useState<string[]>([
    "teal-gold",
    "navy-gold",
  ]);
  const [primaryOverride, setPrimaryOverride] = useState("");
  const [accentOverride, setAccentOverride] = useState("");
  const [fields, setFields] = useState<IdCardFieldToggles>(DEFAULT_ID_CARD_FIELDS);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<IdCardCategory | "ALL">("ALL");
  const [orientationFilter, setOrientationFilter] = useState<IdCardOrientation | "ALL">("ALL");
  const [zoom, setZoom] = useState(1);

  const [isLoading, setIsLoading] = useState(true);
  const [isAssigning, setIsAssigning] = useState(false);

  const hydrateFromSchool = (school?: MasterSchoolItem | null) => {
    const legacy = school?.systemSettings?.idCardTemplate;
    const cfg = school?.systemSettings?.idCardTemplates;
    const stuId = cfg?.student || legacy || "teal-gold";
    const stfId = cfg?.staff || legacy || "navy-gold";
    setStudentTplId(stuId);
    setStaffTplId(stfId);
    setAllowedTemplateIds(
      Array.isArray(cfg?.allowedTemplates) && cfg.allowedTemplates.length > 0
        ? cfg.allowedTemplates
        : Array.from(new Set([stuId, stfId]))
    );
    setPrimaryOverride(cfg?.primaryOverride || "");
    setAccentOverride(cfg?.accentOverride || "");
    setFields({ ...DEFAULT_ID_CARD_FIELDS, ...(cfg?.fields || {}) });
  };

  const toggleAllowedTemplate = (id: string) => {
    setAllowedTemplateIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  useEffect(() => {
    let active = true;
    const loadSchools = async () => {
      setIsLoading(true);
      try {
        const res = await fetch("/api/master/schools", { cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        const list = (json?.schools || json?.tenants || json?.items || []) as MasterSchoolItem[];
        if (active && Array.isArray(list)) {
          setSchools(list);
          if (list.length > 0) {
            setSelectedSchoolId(list[0].id);
            hydrateFromSchool(list[0]);
          }
        }
      } catch {
        toast({ title: "Unable to load schools", variant: "danger" });
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void loadSchools();
    return () => {
      active = false;
    };
  }, [toast]);

  const activeSchool = schools.find((s) => s.id === selectedSchoolId) || null;
  const activeTemplateId = assignTarget === "student" ? studentTplId : staffTplId;

  const setActiveTemplateId = (id: string) => {
    if (assignTarget === "student") setStudentTplId(id);
    else setStaffTplId(id);
  };

  const baseActiveTemplate = getIdCardTemplateById(activeTemplateId);
  const previewTemplate: IdCardTemplateSpec = useMemo(
    () => ({
      ...baseActiveTemplate,
      primary: primaryOverride || baseActiveTemplate.primary,
      accent: accentOverride || baseActiveTemplate.accent,
    }),
    [baseActiveTemplate, primaryOverride, accentOverride]
  );

  const previewSchool: UniversalIdCardSchool = useMemo(
    () => ({
      name: activeSchool?.name || "School Identity Card",
      logoUrl: activeSchool?.logoUrl || null,
      address: [activeSchool?.city, activeSchool?.state].filter(Boolean).join(", ") || "Main Campus",
      phone: activeSchool?.contactPhone || "+91 98765 00000",
      website: activeSchool?.schoolWebsite || "www.schooliq.in",
      board: activeSchool?.board || "CBSE Affiliated",
      session: "2026-27",
    }),
    [activeSchool]
  );

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ID_CARD_TEMPLATES.filter((t) => {
      if (categoryFilter !== "ALL" && t.category !== categoryFilter) return false;
      if (orientationFilter !== "ALL" && t.orientation !== orientationFilter) return false;
      if (
        q &&
        !t.name.toLowerCase().includes(q) &&
        !t.category.toLowerCase().includes(q) &&
        !t.layout.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [search, categoryFilter, orientationFilter]);

  const handleAssignTemplate = async () => {
    if (!selectedSchoolId) return;
    setIsAssigning(true);
    try {
      const mergedAllowed = Array.from(
        new Set([studentTplId, staffTplId, ...allowedTemplateIds])
      );
      const payload: SchoolIdCardConfig = {
        student: studentTplId,
        staff: staffTplId,
        allowedTemplates: mergedAllowed,
        primaryOverride: primaryOverride || undefined,
        accentOverride: accentOverride || undefined,
        fields,
      };
      const res = await fetch(`/api/master/schools/${encodeURIComponent(selectedSchoolId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemSettings: {
            idCardTemplate: studentTplId,
            idCardTemplates: payload,
          },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed to assign template");

      setSchools((prev) =>
        prev.map((s) =>
          s.id === selectedSchoolId
            ? {
                ...s,
                systemSettings: {
                  ...s.systemSettings,
                  idCardTemplate: studentTplId,
                  idCardTemplates: payload,
                },
              }
            : s
        )
      );
      toast({
        title: `ID Card Studio settings saved for ${activeSchool?.name || "school"}`,
        variant: "success",
      });
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : "Failed to save assignment",
        variant: "danger",
      });
    } finally {
      setIsAssigning(false);
    }
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-16">
      <PageHeader
        title="ID Card Design Studio"
        breadcrumbs={[
          { label: "Master Admin", href: "/master-admin" },
          { label: "ID Card Studio" },
        ]}
        badge={
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-[#2563EB] text-xs font-semibold">
            <IdCard className="h-3.5 w-3.5" /> {ID_CARD_TEMPLATES.length} Designs • {allowedTemplateIds.length} Allowed
          </span>
        }
      />

      {/* Top School & Target Bar */}
      <Card className="border-slate-200/80 dark:border-slate-800">
        <CardContent className="p-4 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3">
            <Select
              label="Target School Tenant"
              value={selectedSchoolId}
              onChange={(e) => {
                const id = e.target.value;
                setSelectedSchoolId(id);
                hydrateFromSchool(schools.find((s) => s.id === id));
              }}
              disabled={isLoading || schools.length === 0}
              options={schools.map((s) => ({
                value: s.id,
                label: `${s.name} (${s.schoolCode})`,
              }))}
            />

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                Assign Design For
              </label>
              <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 p-1 bg-slate-50 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setAssignTarget("student")}
                  className={cn(
                    "no-btn-anim px-4 py-1.5 rounded-lg text-xs font-bold transition",
                    assignTarget === "student"
                      ? "bg-[#2563EB] text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-300 hover:bg-white/70"
                  )}
                >
                  Student ID ({getIdCardTemplateById(studentTplId).name.split(" ")[0]})
                </button>
                <button
                  type="button"
                  onClick={() => setAssignTarget("staff")}
                  className={cn(
                    "no-btn-anim px-4 py-1.5 rounded-lg text-xs font-bold transition",
                    assignTarget === "staff"
                      ? "bg-[#2563EB] text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-300 hover:bg-white/70"
                  )}
                >
                  Staff ID ({getIdCardTemplateById(staffTplId).name.split(" ")[0]})
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {activeSchool && (
              <div className="hidden xl:flex items-center gap-1.5 text-xs text-slate-500">
                <Building2 className="h-3.5 w-3.5 text-blue-600" />
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {activeSchool.schoolCode}
                </span>
              </div>
            )}
            <Button
              type="button"
              onClick={() => void handleAssignTemplate()}
              disabled={isAssigning || !selectedSchoolId}
              className="bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold px-5 h-9"
            >
              {isAssigning ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
              ) : (
                <Check className="h-4 w-4 mr-1.5" />
              )}
              Save &amp; Assign to School
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Live Preview + Quick Customize */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Card className="xl:col-span-8 border-slate-200/80 dark:border-slate-800">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>Live Preview: {previewTemplate.name}</span>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                  {previewTemplate.orientation}
                </span>
              </div>
              <div className="text-[11px] text-slate-500">
                {previewTemplate.category} • Auto-filled with {previewSchool.name} data
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.1).toFixed(2)))}
                className="no-btn-anim p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
                aria-label="Zoom out"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <span className="text-xs font-bold w-11 text-center">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.2, +(z + 0.1).toFixed(2)))}
                className="no-btn-anim p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
                aria-label="Zoom in"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <div className="p-6 min-h-[390px] bg-slate-50/70 dark:bg-slate-900/50 flex items-start justify-center overflow-auto">
            <UniversalIdCardRenderer
              template={previewTemplate}
              school={previewSchool}
              person={assignTarget === "student" ? SAMPLE_STUDENT : SAMPLE_STAFF}
              fields={fields}
              mode="both"
              scale={zoom}
            />
          </div>
        </Card>

        <Card className="xl:col-span-4 border-slate-200/80 dark:border-slate-800">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <SlidersHorizontal className="h-4 w-4 text-blue-600" />
            Customize Card
          </div>
          <CardContent className="p-4 space-y-4">
            {/* Color Override */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Palette className="h-3.5 w-3.5 text-indigo-600" /> Brand Color Override
                </span>
                {(primaryOverride || accentOverride) && (
                  <button
                    type="button"
                    onClick={() => {
                      setPrimaryOverride("");
                      setAccentOverride("");
                    }}
                    className="no-btn-anim inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:underline"
                  >
                    <RotateCcw className="h-3 w-3" /> Reset
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white dark:bg-slate-900 text-xs font-semibold">
                  <span>Primary</span>
                  <input
                    type="color"
                    value={primaryOverride || baseActiveTemplate.primary}
                    onChange={(e) => setPrimaryOverride(e.target.value)}
                    className="h-6 w-8 rounded cursor-pointer border-0 bg-transparent"
                  />
                </label>
                <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white dark:bg-slate-900 text-xs font-semibold">
                  <span>Accent</span>
                  <input
                    type="color"
                    value={accentOverride || baseActiveTemplate.accent}
                    onChange={(e) => setAccentOverride(e.target.value)}
                    className="h-6 w-8 rounded cursor-pointer border-0 bg-transparent"
                  />
                </label>
              </div>
            </div>

            {/* Field Toggles */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Visible Fields
              </div>
              <div className="grid grid-cols-2 gap-2">
                {FIELD_LABELS.map((f) => (
                  <label
                    key={f.key}
                    className={cn(
                      "flex items-center gap-2 px-2.5 py-2 rounded-xl border text-[11px] font-semibold cursor-pointer transition",
                      fields[f.key]
                        ? "border-blue-300 bg-blue-50/60 text-blue-900"
                        : "border-slate-200 bg-white text-slate-500"
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={fields[f.key]}
                      onChange={() =>
                        setFields((prev) => ({ ...prev, [f.key]: !prev[f.key] }))
                      }
                      className="h-3.5 w-3.5 accent-blue-600"
                    />
                    <span className="truncate">{f.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="border-slate-200/80 dark:border-slate-800">
        <CardContent className="p-3.5 space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5 items-center justify-between">
            <div className="relative flex-1 w-full">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search 54 designs by name, category, or style..."
                className="w-full pl-9 pr-3 py-1.5 text-xs font-medium border border-slate-200 rounded-xl dark:bg-slate-900 dark:border-slate-700"
              />
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-900">
              {(["ALL", "portrait", "landscape"] as const).map((ori) => (
                <button
                  key={ori}
                  type="button"
                  onClick={() => setOrientationFilter(ori)}
                  className={cn(
                    "no-btn-anim px-3 py-1 rounded-lg text-[11px] font-bold capitalize transition",
                    orientationFilter === ori
                      ? "bg-white dark:bg-slate-800 text-blue-700 shadow-2xs"
                      : "text-slate-500"
                  )}
                >
                  {ori === "ALL" ? "All Orientations" : ori}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter("ALL")}
              className={cn(
                "no-btn-anim px-3 py-1 rounded-full text-[11px] font-bold border transition",
                categoryFilter === "ALL"
                  ? "bg-[#2563EB] text-white border-[#2563EB]"
                  : "bg-white text-slate-600 border-slate-200 hover:border-blue-300"
              )}
            >
              All ({ID_CARD_TEMPLATES.length})
            </button>
            {ID_CARD_CATEGORIES.map((cat) => {
              const count = ID_CARD_TEMPLATES.filter((t) => t.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={cn(
                    "no-btn-anim px-3 py-1 rounded-full text-[11px] font-bold border transition",
                    categoryFilter === cat
                      ? "bg-[#2563EB] text-white border-[#2563EB]"
                      : "bg-white text-slate-600 border-slate-200 hover:border-blue-300"
                  )}
                >
                  {cat} ({count})
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* 54-Design Live Gallery */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredTemplates.map((tpl) => {
          const isSelected = tpl.id === activeTemplateId;
          const isAssignedStudent = tpl.id === studentTplId;
          const isAssignedStaff = tpl.id === staffTplId;
          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() => setActiveTemplateId(tpl.id)}
              className={cn(
                "no-btn-anim group text-left rounded-2xl border-2 p-3 transition-all bg-white dark:bg-[#0F172A] flex flex-col gap-2.5",
                isSelected
                  ? "border-[#2563EB] ring-4 ring-blue-500/10 shadow-md"
                  : "border-slate-200/80 dark:border-slate-800 hover:border-blue-300 hover:shadow-sm"
              )}
            >
              {/* Live scaled mini preview */}
              <div className="w-full h-[185px] rounded-xl bg-slate-50 dark:bg-slate-900/60 flex items-center justify-center overflow-hidden relative">
                <div
                  style={{
                    transform: tpl.orientation === "landscape" ? "scale(0.62)" : "scale(0.46)",
                    transformOrigin: "center center",
                  }}
                >
                  <UniversalIdCardRenderer
                    template={tpl}
                    school={previewSchool}
                    person={assignTarget === "student" ? SAMPLE_STUDENT : SAMPLE_STAFF}
                    fields={fields}
                    mode="front"
                    compact
                  />
                </div>
                <span className="absolute top-2 left-2 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-white/90 text-slate-700 border border-slate-200">
                  {tpl.orientation === "landscape" ? "Landscape" : "Portrait"}
                </span>
                {(isAssignedStudent || isAssignedStaff) && (
                  <span className="absolute top-2 right-2 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                    {isAssignedStudent && isAssignedStaff
                      ? "Stu + Staff"
                      : isAssignedStudent
                      ? "Student"
                      : "Staff"}
                  </span>
                )}
              </div>

              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                    {tpl.name}
                  </div>
                  <div className="text-[10px] font-semibold text-slate-500 truncate">
                    {tpl.category}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0 pt-0.5">
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-white shadow-xs"
                    style={{ backgroundColor: tpl.primary }}
                  />
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-white shadow-xs"
                    style={{ backgroundColor: tpl.accent }}
                  />
                </div>
              </div>

              <label
                onClick={(e) => e.stopPropagation()}
                className={cn(
                  "flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[10px] font-bold cursor-pointer transition",
                  allowedTemplateIds.includes(tpl.id) || isAssignedStudent || isAssignedStaff
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : "bg-slate-50 border-slate-200 text-slate-600 hover:border-blue-300"
                )}
              >
                <span>Allow for this School</span>
                <input
                  type="checkbox"
                  checked={allowedTemplateIds.includes(tpl.id) || isAssignedStudent || isAssignedStaff}
                  disabled={isAssignedStudent || isAssignedStaff}
                  onChange={() => toggleAllowedTemplate(tpl.id)}
                  className="h-3.5 w-3.5 accent-emerald-600"
                />
              </label>
            </button>
          );
        })}
      </div>
    </div>
  );
};
