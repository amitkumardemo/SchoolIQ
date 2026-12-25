import React from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StudentBirthdaysView } from "@/components/birthday/StudentBirthdaysView";

export const metadata = { title: "Student Birthdays — SchoolIQ" };

export default async function StudentBirthdaysPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const sp = await searchParams;
  const r = (sp?.range || "TODAY").toUpperCase();
  const validRange = (
    ["TODAY", "TOMORROW", "WEEK", "MONTH", "CUSTOM", "ALL"].includes(r)
      ? r
      : "TODAY"
  ) as "TODAY" | "TOMORROW" | "WEEK" | "MONTH" | "CUSTOM" | "ALL";

  return (
    <DashboardLayout>
      <StudentBirthdaysView initialRange={validRange} />
    </DashboardLayout>
  );
}
