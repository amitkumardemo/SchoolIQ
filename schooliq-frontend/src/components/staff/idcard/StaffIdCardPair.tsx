"use client";

import React from "react";
import {
  getIdCardTemplateById,
  type IdCardFieldToggles,
  type IdCardTemplateSpec,
} from "@/data/idCardCatalog";
import { UniversalIdCardRenderer } from "@/components/idcard/UniversalIdCardRenderer";

export type IdCardTemplateKey = string;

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
  templateSpec?: IdCardTemplateSpec;
  fields?: Partial<IdCardFieldToggles>;
}

export const StaffIdCardPair: React.FC<StaffIdCardPairProps> = ({
  staff,
  school,
  template = "teal-gold",
  templateSpec,
  fields,
}) => {
  const resolvedTemplate = templateSpec || getIdCardTemplateById(template);
  return (
    <UniversalIdCardRenderer
      template={resolvedTemplate}
      school={{
        name: school.name,
        logoUrl: school.logoUrl,
        address: school.address,
        website: school.website,
        phone: school.phone,
      }}
      person={{
        kind: "staff",
        idCode: staff.employeeId,
        fullName: staff.fullName,
        subtitle: staff.designation || staff.role,
        secondaryLabel: staff.department,
        dob: staff.dateOfBirth !== "—" ? staff.dateOfBirth : undefined,
        phone: staff.phone !== "—" ? staff.phone : undefined,
        email: staff.email,
        address: staff.address || undefined,
        photoUrl: staff.avatarUrl || null,
        qrValue: `sqiqstaff.${staff.membershipId}`,
        roleBadge: staff.role === "TEACHER" ? "FACULTY" : "EMPLOYEE",
      }}
      fields={fields}
      mode="both"
    />
  );
};
