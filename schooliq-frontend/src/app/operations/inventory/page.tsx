"use client";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageContainer } from "@/components/layout/PageContainer";
import { OperationsLibraryView } from "@/components/operations/OperationsLibraryView";

export default function InventoryPage() {
  return (
    <DashboardLayout>
      <PageContainer>
        <OperationsLibraryView defaultTab="inventory" />
      </PageContainer>
    </DashboardLayout>
  );
}
