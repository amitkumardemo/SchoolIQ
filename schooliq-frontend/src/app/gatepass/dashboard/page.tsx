"use client";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageContainer } from "@/components/layout/PageContainer";
import { GatePassDashboardView } from "@/components/gatepass/GatePassDashboardView";

export default function GatePassDashboardPage() {
  return (
    <DashboardLayout>
      <PageContainer>
        <GatePassDashboardView />
      </PageContainer>
    </DashboardLayout>
  );
}
