import React from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { MakePassModuleView } from "@/components/gatepass/MakePassModuleView";

export default function MakePassPage() {
  return (
    <DashboardLayout>
      <MakePassModuleView />
    </DashboardLayout>
  );
}
