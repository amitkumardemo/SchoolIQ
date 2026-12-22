"use client";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageContainer } from "@/components/layout/PageContainer";
import { AiIntelligenceView } from "@/components/ai/AiIntelligenceView";

export default function AiCopilotPage() {
  return (
    <DashboardLayout>
      <PageContainer>
        <AiIntelligenceView />
      </PageContainer>
    </DashboardLayout>
  );
}
