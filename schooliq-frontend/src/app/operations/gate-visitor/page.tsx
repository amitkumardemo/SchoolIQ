"use client";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageContainer } from "@/components/layout/PageContainer";
import { GatePassView } from "@/components/operations/GatePassView";

export default function GateVisitorPage() {
  return (
    <DashboardLayout>
      <PageContainer>
        <GatePassView />
      </PageContainer>
    </DashboardLayout>
  );
}
