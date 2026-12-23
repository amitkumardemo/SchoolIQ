"use client";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageContainer } from "@/components/layout/PageContainer";
import { GatePassListView } from "@/components/gatepass/GatePassListView";

export default function VisitorsPage() {
  return (
    <DashboardLayout>
      <PageContainer>
        <GatePassListView tab="visitors" title="Visitors" />
      </PageContainer>
    </DashboardLayout>
  );
}
