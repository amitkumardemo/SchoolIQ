"use client";

import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { AssignFeesView } from "@/components/finance/AssignFeesView";

export default function AssignFeesPage() {
  return (
    <DashboardLayout>
      <AssignFeesView />
    </DashboardLayout>
  );
}
