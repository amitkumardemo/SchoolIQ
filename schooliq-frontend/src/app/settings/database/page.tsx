"use client";

import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/ui/PageHeader";
import { DedicatedNeonDbCard } from "@/components/settings/DedicatedNeonDbCard";

export default function DedicatedDatabasePage() {
  return (
    <DashboardLayout>
      <PageContainer>
        <div className="space-y-5 pb-12">
          <PageHeader
            title="Database & Storage"
            breadcrumbs={[
              { label: "Dashboard", href: "/" },
              { label: "Settings", href: "/settings" },
              { label: "Database & Storage" },
            ]}
          />
          <DedicatedNeonDbCard />
        </div>
      </PageContainer>
    </DashboardLayout>
  );
}
