"use client";

import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { DemandBillView } from "@/components/finance/DemandBillView";

export default function DemandBillPage() {
  return (
    <DashboardLayout>
      <DemandBillView />
    </DashboardLayout>
  );
}
