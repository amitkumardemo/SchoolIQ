"use client";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageContainer } from "@/components/layout/PageContainer";
import { GatePassListView } from "@/components/gatepass/GatePassListView";

export default function PendingGatePassPage() {
  return (
    <DashboardLayout>
      <PageContainer>
        <GatePassListView tab="pending" title="Pending requests" />
      </PageContainer>
    </DashboardLayout>
  );
}
