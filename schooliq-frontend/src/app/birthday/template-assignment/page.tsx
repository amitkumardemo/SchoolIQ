import React from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { TemplateAssignmentView } from "@/components/birthday/TemplateAssignmentView";

export const metadata = { title: "Template Assignment — SchoolIQ" };

export default function TemplateAssignmentPage() {
  return (
    <DashboardLayout>
      <TemplateAssignmentView />
    </DashboardLayout>
  );
}
