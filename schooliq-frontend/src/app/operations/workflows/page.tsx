"use client";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageContainer } from "@/components/layout/PageContainer";
import { OperationsLibraryView } from "@/components/operations/OperationsLibraryView";

export default function OperationsWorkflowsPage() {
  return (
    <DashboardLayout>
      <PageContainer>
        <OperationsLibraryView defaultTab="library" />
      </PageContainer>
    </DashboardLayout>
  );
}
