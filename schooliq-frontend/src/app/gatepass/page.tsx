"use client";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageContainer } from "@/components/layout/PageContainer";
import { GatePassListView } from "@/components/gatepass/GatePassListView";

export default function GatePassPage() {
  return (
    <DashboardLayout>
      <PageContainer>
        <GatePassListView tab="all" title="Gate passes" />
      </PageContainer>
    </DashboardLayout>
  );
}
