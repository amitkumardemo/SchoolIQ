import React from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { MakePassModuleView } from "@/components/gatepass/MakePassModuleView";

export default function NewGatePassPage() {
  return (
    <DashboardLayout>
      <MakePassModuleView />
    </DashboardLayout>
  );
}
