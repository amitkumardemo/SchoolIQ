"use client";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageContainer } from "@/components/layout/PageContainer";
import { GatePassListView } from "@/components/gatepass/GatePassListView";

export default function StaffMovementPage() {
  return (
    <DashboardLayout>
      <PageContainer>
        <GatePassListView tab="staff" title="Staff movement" />
      </PageContainer>
    </DashboardLayout>
  );
}
