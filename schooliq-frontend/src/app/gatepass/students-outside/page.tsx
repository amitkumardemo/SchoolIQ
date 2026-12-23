"use client";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageContainer } from "@/components/layout/PageContainer";
import { GatePassListView } from "@/components/gatepass/GatePassListView";

export default function StudentsOutsidePage() {
  return (
    <DashboardLayout>
      <PageContainer>
        <GatePassListView tab="outside" title="Students outside" />
      </PageContainer>
    </DashboardLayout>
  );
}
