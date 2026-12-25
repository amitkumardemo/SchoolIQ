"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Printer, ScanLine, Loader2, Pencil, Check, Upload } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { getActiveAuthSession } from "@/services/masterAdminStore";
import { resolveMediaSrc } from "@/lib/studentMappers";
import { getIdCardTemplateById } from "@/data/idCardCatalog";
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
  assignedScope?: {
    employeeId?: string;
    department?: string;
    phone?: string;
    dateOfBirth?: string;
    address?: string;
    avatarUrl?: string;
  } | null;
}

function compressImageFile(file: File, callback: (dataUrl: string) => void) {
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const size = 200;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = (img.height - minDim) / 2;
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
        callback(canvas.toDataURL("image/jpeg", 0.85));
      } else if (typeof reader.result === "string") {
        callback(reader.result);
      }
    };
    if (typeof reader.result === "string") {
      img.src = reader.result;
    }
  };
  reader.readAsDataURL(file);
}

export const StaffIdCardView: React.FC<{ employeeId: string }> = ({ employeeId }) => {
  const { toast } = useToast();
  const photoInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const [staff, setStaff] = useState<StaffIdCardEmployee | null>(null);
  const [template, setTemplate] = useState<IdCardTemplateKey>("teal-gold");
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Full admin edit states
  const [nameInput, setNameInput] = useState("");
  const [designationInput, setDesignationInput] = useState("");
  const [departmentInput, setDepartmentInput] = useState("");
  const [empIdInput, setEmpIdInput] = useState("");
  const [dobInput, setDobInput] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [addressInput, setAddressInput] = useState("");
  const [avatarInput, setAvatarInput] = useState("");
  const [schoolNameInput, setSchoolNameInput] = useState("");
  const [schoolLogoInput, setSchoolLogoInput] = useState<string | null>(null);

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
        const resolvedLogo =
          resolveMediaSrc(p.logoUrl) || resolveMediaSrc(p.crestUrl) || null;
        setSchool((prev) => {
          const next = {
            name: p.name || prev.name,
            logoUrl: resolvedLogo || prev.logoUrl,
            address: addr || prev.address,
            website: p.schoolWebsite || p.website || prev.website,
            phone: p.contactPhone || prev.phone,
          };
          setSchoolNameInput(next.name);
          setSchoolLogoInput(next.logoUrl);
          return next;
        });
        const cfg = p.systemSettings?.idCardTemplates;
        const tpl = cfg?.staff || p.systemSettings?.idCardTemplate;
        if (typeof tpl === "string" && tpl.trim()) {
          setTemplate(tpl);
        }
      })
      .catch(() => {});

    const loadStaff = async () => {
      setIsLoading(true);
      try {
        const res = await fetch("/api/school/users", { cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (active && res.ok && Array.isArray(json?.users)) {
          const users = json.users as BackendSchoolUser[];
          const target = employeeId.toLowerCase();
          const idx = users.findIndex((u, i) => {
            const genId = `emp-${String(i + 1).padStart(4, "0")}`;
            const scopeId = (u.assignedScope?.employeeId || "").toLowerCase();
            return (
              scopeId === target ||
              genId === target ||
              u.userId.toLowerCase() === target ||
              u.membershipId.toLowerCase() === target
            );
          });
          if (idx !== -1) {
            const u = users[idx];
            const scope = u.assignedScope || {};
            const loaded: StaffIdCardEmployee = {
              membershipId: u.membershipId,
              employeeId: scope.employeeId || `EMP-${String(idx + 1).padStart(4, "0")}`,
              fullName: u.name || "Staff Member",
              email: u.email,
              phone: scope.phone || "",
              dateOfBirth: scope.dateOfBirth || "",
              address: scope.address || "",
              role: u.role,
              designation: u.designation || u.role,
              department:
                scope.department || (u.role === "TEACHER" ? "Academics" : "Administration"),
              avatarUrl: scope.avatarUrl || "",
            };
            setStaff(loaded);
            setNameInput(loaded.fullName);
            setDesignationInput(loaded.designation);
            setDepartmentInput(loaded.department);
            setEmpIdInput(loaded.employeeId);
            setDobInput(loaded.dateOfBirth);
            setPhoneInput(loaded.phone);
            setAddressInput(loaded.address);
            setAvatarInput(loaded.avatarUrl);
          }
        }
      } catch {
        // Backend unavailable
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void loadStaff();
    return () => {
      active = false;
    };
  }, [employeeId]);

  const handleSaveDetails = async () => {
    if (!staff) return;
    setIsSaving(true);
    try {
      const res = await fetch(`/api/school/users/${encodeURIComponent(staff.membershipId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: nameInput.trim() || staff.fullName,
          designation: designationInput.trim() || staff.designation,
          assignedScope: {
            employeeId: empIdInput.trim() || staff.employeeId,
            department: departmentInput.trim() || staff.department,
            dateOfBirth: dobInput.trim(),
            phone: phoneInput.trim(),
            address: addressInput.trim(),
            avatarUrl: avatarInput,
          },
        }),
      });
      if (!res.ok) throw new Error("Failed to update details");

      setStaff((prev) =>
        prev
          ? {
              ...prev,
              fullName: nameInput.trim() || prev.fullName,
              designation: designationInput.trim() || prev.designation,
              department: departmentInput.trim() || prev.department,
              employeeId: empIdInput.trim() || prev.employeeId,
              dateOfBirth: dobInput.trim(),
              phone: phoneInput.trim(),
              address: addressInput.trim(),
              avatarUrl: avatarInput,
            }
          : prev
      );
      setSchool((prev) => ({
        ...prev,
        name: schoolNameInput.trim() || prev.name,
        logoUrl: schoolLogoInput,
      }));
      setIsEditing(false);
      toast({ title: "ID card details updated & saved!", variant: "success" });
    } catch {
      toast({ title: "Could not save details", variant: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <Card className="p-12 text-center">
        <div className="flex flex-col items-center justify-center gap-2 text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
          <span className="text-xs font-medium">Loading Staff ID Card...</span>
        </div>
      </Card>
    );
  }

  if (!staff) {
    return (
      <Card className="p-10 text-center space-y-3">
        <p className="text-xs text-slate-500">
          No staff record found for ID <span className="font-mono font-bold">{employeeId}</span>.
        </p>
        <div>
          <Button
            href="/staff/directory"
            variant="outline"
            size="sm"
            leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
          >
            Back to Staff Directory
          </Button>
        </div>
      </Card>
    );
  }

  const qrValue = `sqiqstaff.${staff.membershipId}`;

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-10">
      {/* Header (hidden when printing) */}
      <div className="print:hidden space-y-4">
        <PageHeader
          title={`Staff ID Card — ${staff.fullName}`}
          breadcrumbs={[
            { label: "Dashboard", href: "/" },
            { label: "Staff & HR", href: "/staff" },
            { label: "Staff Directory", href: "/staff/directory" },
            { label: staff.fullName, href: `/staff/${staff.employeeId}` },
            { label: "ID Card" },
          ]}
          actions={
            <div className="flex items-center gap-2">
              <Button
                href={`/staff/${staff.employeeId}`}
                variant="outline"
                size="sm"
                leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
              >
                Back to Profile
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsEditing((v) => !v)}
                leftIcon={<Pencil className="h-3.5 w-3.5" />}
              >
                {isEditing ? "Close Editor" : "Edit Card Details"}
              </Button>
              <Button
                href={`/attendance/kiosk?autoScan=${encodeURIComponent(qrValue)}`}
                variant="outline"
                size="sm"
                leftIcon={<ScanLine className="h-3.5 w-3.5" />}
              >
                Test in QR Kiosk
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => window.print()}
                leftIcon={<Printer className="h-3.5 w-3.5" />}
              >
                Print / Save PDF
              </Button>
            </div>
          }
        />

        {isEditing && (
          <Card className="p-5 border-blue-200/80 bg-blue-50/40 space-y-4">
            <div className="text-xs font-bold text-[#081B4B]">
              Admin Full ID Card Editor (Design stays locked)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <Input
                label="Full Name"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
              />
              <Input
                label="Exact Position / Designation"
                placeholder="e.g. Robotics & STEM Trainer"
                value={designationInput}
                onChange={(e) => setDesignationInput(e.target.value)}
              />
              <Input
                label="Department"
                placeholder="e.g. STEM & Robotics"
                value={departmentInput}
                onChange={(e) => setDepartmentInput(e.target.value)}
              />
              <Input
                label="Employee ID"
                value={empIdInput}
                onChange={(e) => setEmpIdInput(e.target.value)}
              />
              <Input
                label="Date of Birth"
                type="date"
                value={dobInput}
                onChange={(e) => setDobInput(e.target.value)}
              />
              <Input
                label="Phone Number"
                type="tel"
                placeholder="+91 98XXX XXXXX"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
              />
              <Input
                label="Address"
                placeholder="City, State"
                value={addressInput}
                onChange={(e) => setAddressInput(e.target.value)}
              />
              <Input
                label="School Name (Card Header)"
                value={schoolNameInput}
                onChange={(e) => setSchoolNameInput(e.target.value)}
              />
              <div className="flex flex-col justify-end">
                <span className="text-xs font-bold text-slate-600 mb-1">
                  Assigned Card Design
                </span>
                <div className="px-3 py-2 rounded-xl border border-blue-200 bg-blue-50/70 text-xs font-bold text-blue-900">
                  {getIdCardTemplateById(template).name} ({getIdCardTemplateById(template).orientation})
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-blue-200/60">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) compressImageFile(file, setAvatarInput);
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => photoInputRef.current?.click()}
                  leftIcon={<Upload className="h-3.5 w-3.5" />}
                >
                  Upload Employee Photo
                </Button>

                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) compressImageFile(file, (url) => setSchoolLogoInput(url));
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => logoInputRef.current?.click()}
                  leftIcon={<Upload className="h-3.5 w-3.5" />}
                >
                  Change School Logo
                </Button>
              </div>

              <Button
                variant="primary"
                size="sm"
                isLoading={isSaving}
                onClick={handleSaveDetails}
                leftIcon={<Check className="h-3.5 w-3.5" />}
              >
                Save All Changes
              </Button>
            </div>
          </Card>
        )}
      </div>

      {/* Printable Front & Back Card */}
      <div className="py-4 print:py-0">
        <StaffIdCardPair
          template={template}
          staff={{
            ...staff,
            fullName: isEditing ? nameInput || staff.fullName : staff.fullName,
            designation: isEditing ? designationInput || staff.designation : staff.designation,
            department: isEditing ? departmentInput || staff.department : staff.department,
            employeeId: isEditing ? empIdInput || staff.employeeId : staff.employeeId,
            dateOfBirth: isEditing ? dobInput : staff.dateOfBirth,
            phone: isEditing ? phoneInput : staff.phone,
            address: (isEditing ? addressInput : staff.address) || school.address || "—",
            avatarUrl: isEditing ? avatarInput : staff.avatarUrl,
          }}
          school={{
            ...school,
            name: isEditing ? schoolNameInput || school.name : school.name,
            logoUrl: isEditing ? schoolLogoInput : school.logoUrl,
          }}
        />
      </div>
    </div>
  );
};
