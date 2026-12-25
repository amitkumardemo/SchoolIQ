import React from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { BirthdayDashboardView } from "@/components/birthday/BirthdayDashboardView";

export const metadata = { title: "Birthday Dashboard — SchoolIQ" };

export default function BirthdayDashboardPage() {
  return (
    <DashboardLayout>
      <BirthdayDashboardView />
    </DashboardLayout>
  );
}
