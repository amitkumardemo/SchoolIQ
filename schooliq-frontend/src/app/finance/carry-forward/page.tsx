"use client";

import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { CarryForwardView } from "@/components/finance/CarryForwardView";

export default function CarryForwardPage() {
  return (
    <DashboardLayout>
      <CarryForwardView />
    </DashboardLayout>
  );
}
