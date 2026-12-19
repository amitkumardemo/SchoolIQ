"use client";

import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { FeesConfigureView } from "@/components/finance/FeesConfigureView";

export default function FeesConfigurePage() {
  return (
    <DashboardLayout>
      <FeesConfigureView />
    </DashboardLayout>
  );
}
