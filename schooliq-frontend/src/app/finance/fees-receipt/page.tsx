"use client";

import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { FeesReceiptConsoleView } from "@/components/finance/FeesReceiptConsoleView";

export default function FeesReceiptPage() {
  return (
    <DashboardLayout>
      <FeesReceiptConsoleView />
    </DashboardLayout>
  );
}
