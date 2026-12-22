import { Metadata } from "next";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ModuleGuidebookView } from "@/components/support/ModuleGuidebookView";

export const metadata: Metadata = {
  title: "School SOP Guidebook | SchoolIQ by ANVAYROBO",
  description:
    "Step-by-step Standard Operating Procedures and module manual for school staff.",
};

export default function SchoolGuidebookPage() {
  return (
    <DashboardLayout>
      <ModuleGuidebookView />
    </DashboardLayout>
  );
}
