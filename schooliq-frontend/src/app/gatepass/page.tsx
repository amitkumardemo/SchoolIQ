import React from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { GatePassListView } from "@/components/gatepass/GatePassListView";

export default function GatePassPage() {
  return (
    <DashboardLayout>
      <GatePassListView />
    </DashboardLayout>
  );
}
