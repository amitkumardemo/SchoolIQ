"use client";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageContainer } from "@/components/layout/PageContainer";
import { CommunicationHubView } from "@/components/communication/CommunicationHubView";

export default function ParentCommunicationPage() {
  return (
    <DashboardLayout>
      <PageContainer>
        <CommunicationHubView defaultTab="notices" />
      </PageContainer>
    </DashboardLayout>
  );
}
