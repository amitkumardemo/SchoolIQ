"use client";

import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { DiscountFeesView } from "@/components/finance/DiscountFeesView";

export default function DiscountFeesPage() {
  return (
    <DashboardLayout>
      <DiscountFeesView />
    </DashboardLayout>
  );
}
