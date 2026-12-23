"use client";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageContainer } from "@/components/layout/PageContainer";
import { NewGatePassWizardView } from "@/components/gatepass/NewGatePassWizardView";

export default function NewGatePassPage() {
  return (
    <DashboardLayout>
      <PageContainer>
        <NewGatePassWizardView />
      </PageContainer>
    </DashboardLayout>
  );
}
