import React from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ExitHistoryView } from "@/components/gatepass/ExitHistoryView";

export default function GatePassExitHistoryPage() {
  return (
    <DashboardLayout>
      <ExitHistoryView />
    </DashboardLayout>
  );
}
