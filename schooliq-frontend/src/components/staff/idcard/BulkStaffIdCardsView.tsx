"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Printer, Loader2, Users } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { getActiveAuthSession } from "@/services/masterAdminStore";
import { resolveMediaSrc } from "@/lib/studentMappers";
import {
  StaffIdCardPair,
  type IdCardTemplateKey,
  type StaffIdCardEmployee,
  type StaffIdCardSchoolBrand,
} from "./StaffIdCardPair";

interface BackendSchoolUser {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  role: string;
  designation?: string | null;
  isActive: boolean;
  assignedScope?: {
    employeeId?: string;
    department?: string;
    phone?: string;
    dateOfBirth?: string;
    address?: string;
    avatarUrl?: string;
  } | null;
}

export const BulkStaffIdCardsView: React.FC = () => {
  const searchParams = useSearchParams();
  const idsParam = searchParams.get("ids") || "";
  const [staffList, setStaffList] = useState<StaffIdCardEmployee[]>([]);
  const [template, setTemplate] = useState<IdCardTemplateKey>("teal-gold");
  const [isLoading, setIsLoading] = useState(true);

  const [school, setSchool] = useState<StaffIdCardSchoolBrand>(() => {
    const sessionTenant = getActiveAuthSession()?.tenant;
    return {
      name: sessionTenant?.name || "ANVAYROBO SchoolIQ",
      logoUrl:
        resolveMediaSrc(sessionTenant?.branding?.logoUrl) ||
        resolveMediaSrc(sessionTenant?.branding?.crestUrl) ||
        null,
      address: [sessionTenant?.city, sessionTenant?.state].filter(Boolean).join(", "),
      website: "www.anvayrobo.com",
      phone: sessionTenant?.contactPhone || "",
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
          website: p.schoolWebsite || p.website || prev.website,
          phone: p.contactPhone || prev.phone,
        }));
        const cfg = p.systemSettings?.idCardTemplates;
        const tpl = cfg?.staff || p.systemSettings?.idCardTemplate;
        if (typeof tpl === "string" && tpl.trim()) {
          setTemplate(tpl);
        }
      })
      .catch(() => {});

    const loadAll = async () => {
      setIsLoading(true);
      try {
        const res = await fetch("/api/school/users", { cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (active && res.ok && Array.isArray(json?.users)) {
          const users = (json.users as BackendSchoolUser[]).filter((u) => u.isActive);
          const mapped: StaffIdCardEmployee[] = users.map((u, idx) => {
            const scope = u.assignedScope || {};
            return {
              membershipId: u.membershipId,
              employeeId: scope.employeeId || `EMP-${String(idx + 1).padStart(4, "0")}`,
              fullName: u.name || "Staff Member",
              email: u.email,
              phone: scope.phone || "—",
              dateOfBirth: scope.dateOfBirth || "—",
              address: scope.address || "",
              role: u.role,
              designation: u.designation || u.role,
              department:
                scope.department || (u.role === "TEACHER" ? "Academics" : "Administration"),
              avatarUrl: scope.avatarUrl || "",
            };
          });
          setStaffList(mapped);
        }
      } catch {
        // Backend unavailable
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void loadAll();
    return () => {
      active = false;
    };
  }, []);

  const filteredList = useMemo(() => {
    const filterIds = idsParam
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (filterIds.length === 0) return staffList;
    return staffList.filter(
      (s) =>
        filterIds.includes(s.employeeId.toLowerCase()) ||
        filterIds.includes(s.membershipId.toLowerCase())
    );
  }, [staffList, idsParam]);

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      <div className="print:hidden">
        <PageHeader
          title="Bulk Staff ID Cards"
          breadcrumbs={[
            { label: "Dashboard", href: "/" },
            { label: "Staff & HR", href: "/staff" },
            { label: "Staff Directory", href: "/staff/directory" },
            { label: "Bulk ID Cards" },
          ]}
          badge={
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-[#2563EB] text-xs font-semibold">
              <Users className="h-3.5 w-3.5" /> {filteredList.length} Cards Ready
            </span>
          }
          actions={
            <div className="flex items-center gap-2">
              <Button
                href="/staff/directory"
                variant="outline"
                size="sm"
                leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
              >
                Back to Directory
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={filteredList.length === 0}
                onClick={() => window.print()}
                leftIcon={<Printer className="h-3.5 w-3.5" />}
              >
                Print All ({filteredList.length})
              </Button>
            </div>
          }
        />
      </div>

      {isLoading ? (
        <Card className="p-12 text-center">
          <div className="flex flex-col items-center justify-center gap-2 text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
            <span className="text-xs font-medium">Generating Staff ID Cards...</span>
          </div>
        </Card>
      ) : filteredList.length === 0 ? (
        <Card className="p-10 text-center text-xs text-slate-500">
          No active staff records found to print ID cards.
        </Card>
      ) : (
        <div className="space-y-8 print:space-y-6">
          {filteredList.map((staff) => (
            <div
              key={staff.membershipId}
              className="p-5 rounded-2xl border border-slate-200/80 bg-slate-50/50 print:p-0 print:border-none print:bg-transparent print:break-inside-avoid"
            >
              <StaffIdCardPair
                template={template}
                staff={{
                  ...staff,
                  address: staff.address || school.address || "—",
                }}
                school={school}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
