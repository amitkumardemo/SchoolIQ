import React, { Suspense } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import SchoolProfileSettingsView from "@/components/settings/SchoolProfileSettingsView";

export const metadata = {
  title: "School Profile & Branding — SchoolIQ",
  description: "Manage school name, logo, address, and contact details.",
};

export default function SchoolProfileSettingsPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={null}>
        <SchoolProfileSettingsView />
      </Suspense>
    </DashboardLayout>
  );
}

