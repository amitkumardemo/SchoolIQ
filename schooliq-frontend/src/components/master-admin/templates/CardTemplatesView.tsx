"use client";

import React, { useEffect, useState } from "react";
import { Check, IdCard, Loader2, Building2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import {
  StaffIdCardPair,
  type IdCardTemplateKey,
} from "@/components/staff/idcard/StaffIdCardPair";
import { cn } from "@/lib/utils";

interface MasterSchoolItem {
  id: string;
  schoolCode: string;
  name: string;
  city?: string;
  state?: string;
  contactPhone?: string;
  schoolWebsite?: string;
  logoUrl?: string | null;
  systemSettings?: {
    idCardTemplate?: IdCardTemplateKey;
  } | null;
}

const TEMPLATES: Array<{
  key: IdCardTemplateKey;
  name: string;
  badge: string;
  description: string;
  colors: [string, string];
}> = [
  {
    key: "teal-gold",
    name: "Teal & Gold Executive ID / Admit Template",
    badge: "Recommended",
    description:
      "Deep Teal (#114B4F) & Warm Gold (#E5A45C) portrait layout with QR attendance pass, campus instructions, and school footer.",
    colors: ["#114B4F", "#E5A45C"],
  },
  {
    key: "navy-gold",
    name: "Navy & Gold Classic ID / Admit Template",
    badge: "Classic",
    description:
      "Executive Navy (#172C4A) & Bright Gold (#F9B515) geometric design with QR attendance pass and school details.",
    colors: ["#172C4A", "#F9B515"],
  },
];

export const CardTemplatesView: React.FC = () => {
  const { toast } = useToast();
  const [schools, setSchools] = useState<MasterSchoolItem[]>([]);
  const [selectedSchoolId, setSelectedSchoolId] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState<IdCardTemplateKey>("teal-gold");
  const [isLoading, setIsLoading] = useState(true);
  const [isAssigning, setIsAssigning] = useState(false);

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
            const currentTpl = list[0].systemSettings?.idCardTemplate;
            if (currentTpl === "teal-gold" || currentTpl === "navy-gold") {
              setSelectedTemplate(currentTpl);
            }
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

  const handleAssignTemplate = async () => {
    if (!selectedSchoolId) return;
    setIsAssigning(true);
    try {
      const res = await fetch(`/api/master/schools/${encodeURIComponent(selectedSchoolId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemSettings: { idCardTemplate: selectedTemplate },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed to assign template");

      setSchools((prev) =>
        prev.map((s) =>
          s.id === selectedSchoolId
            ? { ...s, systemSettings: { ...s.systemSettings, idCardTemplate: selectedTemplate } }
            : s
        )
      );
      toast({
        title: `Template assigned to ${activeSchool?.name || "school"}!`,
        variant: "success",
      });
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : "Failed to assign template",
        variant: "danger",
      });
    } finally {
      setIsAssigning(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      <PageHeader
        title="ID & Admit Card Templates"
        breadcrumbs={[
          { label: "Master Admin", href: "/master-admin" },
          { label: "ID & Admit Templates" },
        ]}
        badge={
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-[#2563EB] text-xs font-semibold">
            <IdCard className="h-3.5 w-3.5" /> {TEMPLATES.length} Saved Templates
          </span>
        }
      />

      {/* School Assignment Bar */}
      <Card className="border-slate-200/80 dark:border-slate-800">
        <CardContent className="p-4 sm:p-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Target School to Assign Template"
              value={selectedSchoolId}
              onChange={(e) => {
                const id = e.target.value;
                setSelectedSchoolId(id);
                const found = schools.find((s) => s.id === id);
                const tpl = found?.systemSettings?.idCardTemplate;
                if (tpl === "teal-gold" || tpl === "navy-gold") {
                  setSelectedTemplate(tpl);
                }
              }}
              options={
                schools.length > 0
                  ? schools.map((s) => ({
                      value: s.id,
                      label: `${s.name} (${s.schoolCode})`,
                    }))
                  : [{ value: "", label: isLoading ? "Loading schools..." : "No schools found" }]
              }
            />

            <div className="flex items-end gap-2">
              <Button
                variant="primary"
                size="sm"
                isLoading={isAssigning}
                disabled={!selectedSchoolId}
                onClick={handleAssignTemplate}
                leftIcon={<Check className="h-3.5 w-3.5" />}
              >
                Assign Selected Template to School
              </Button>
            </div>
          </div>

          {activeSchool && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Building2 className="h-4 w-4 text-slate-400" />
              <span>
                Current:{" "}
                <strong className="text-[#081B4B] dark:text-white">
                  {activeSchool.systemSettings?.idCardTemplate === "navy-gold"
                    ? "Navy & Gold Classic"
                    : "Teal & Gold Executive"}
                </strong>
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Template Selector Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {TEMPLATES.map((tpl) => {
          const isSelected = selectedTemplate === tpl.key;
          return (
            <button
              key={tpl.key}
              type="button"
              onClick={() => setSelectedTemplate(tpl.key)}
              className={cn(
                "text-left p-4 rounded-2xl border transition-all cursor-pointer bg-white dark:bg-[#111A2E]",
                isSelected
                  ? "border-[#2563EB] ring-2 ring-blue-500/20 shadow-sm"
                  : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="w-4 h-4 rounded-full border border-white shadow-2xs"
                    style={{ backgroundColor: tpl.colors[0] }}
                  />
                  <span
                    className="w-4 h-4 rounded-full border border-white shadow-2xs -ml-2"
                    style={{ backgroundColor: tpl.colors[1] }}
                  />
                  <span className="text-xs sm:text-sm font-bold text-[#081B4B] dark:text-white">
                    {tpl.name}
                  </span>
                </div>
                <span
                  className={cn(
                    "px-2 py-0.5 rounded-full text-[10px] font-bold",
                    isSelected
                      ? "bg-[#2563EB] text-white"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  )}
                >
                  {isSelected ? "Selected" : tpl.badge}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                {tpl.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Live Preview */}
      <Card className="border-slate-200/80 dark:border-slate-800">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-bold text-[#081B4B] dark:text-white">
            Live Template Preview ({selectedTemplate === "teal-gold" ? "Teal & Gold Executive" : "Navy & Gold Classic"})
          </CardTitle>
        </CardHeader>
        <CardContent className="py-6 bg-slate-50/60 dark:bg-slate-900/40 rounded-b-2xl">
          {isLoading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" /> Loading preview...
            </div>
          ) : (
            <StaffIdCardPair
              template={selectedTemplate}
              staff={{
                membershipId: "sample-id-001",
                employeeId: "1001",
                fullName: "Krishna Kumar",
                email: "krishna@schooliq.edu",
                phone: "8340202627",
                dateOfBirth: "07/09/2004",
                address: "Champaran (BH)",
                role: "TEACHER",
                designation: "Robotics & STEM Trainer",
                department: "STEM & Robotics",
                avatarUrl: "",
              }}
              school={{
                name: activeSchool?.name || "SHREE RAM PUBLIC SCHOOL",
                logoUrl: activeSchool?.logoUrl || null,
                address:
                  [activeSchool?.city, activeSchool?.state].filter(Boolean).join(", ") ||
                  "Kanhra-Badhra Charkhi Dadri (HR)",
                website: activeSchool?.schoolWebsite || "srpskanhra.com",
                phone: activeSchool?.contactPhone || "+91 8099991081-84",
              }}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
};
