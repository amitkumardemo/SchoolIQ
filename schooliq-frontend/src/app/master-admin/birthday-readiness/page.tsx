import { Metadata } from "next";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { BirthdayReadinessView } from "@/components/master-admin/BirthdayReadinessView";

export const metadata: Metadata = {
  title: "Birthday Readiness | SchoolIQ Master Admin",
  description:
    "Cross-school readiness dashboard for Birthday Automation WhatsApp & APITXT DLT credentials.",
};

export default function MasterBirthdayReadinessPage() {
  return (
    <DashboardLayout>
      <BirthdayReadinessView />
    </DashboardLayout>
  );
}
