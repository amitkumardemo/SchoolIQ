import React from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StaffBirthdaysView } from "@/components/birthday/StaffBirthdaysView";

export const metadata = { title: "Staff Birthdays — SchoolIQ" };

export default async function StaffBirthdaysPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const sp = await searchParams;
  const r = (sp?.range || "ALL").toUpperCase();

  return (
    <DashboardLayout>
      <StaffBirthdaysView initialRange={r} />
    </DashboardLayout>
  );
}
