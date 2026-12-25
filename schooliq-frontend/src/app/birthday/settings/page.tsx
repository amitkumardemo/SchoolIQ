import React from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { BirthdaySettingsView } from "@/components/birthday/BirthdaySettingsView";

export const metadata = { title: "Birthday Settings — SchoolIQ" };

export default function BirthdaySettingsPage() {
  return (
    <DashboardLayout>
      <BirthdaySettingsView />
    </DashboardLayout>
  );
}
