import React from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { GuardQrScanView } from "@/components/gatepass/GuardQrScanView";

export default function GuardQrScanPage() {
  return (
    <DashboardLayout>
      <GuardQrScanView />
    </DashboardLayout>
  );
}
