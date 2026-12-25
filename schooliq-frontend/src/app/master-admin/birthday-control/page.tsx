import { Metadata } from "next";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { MasterBirthdayControlView } from "@/components/master-admin/MasterBirthdayControlView";

export const metadata: Metadata = {
  title: "Birthday Control Center | SchoolIQ Master Admin",
  description:
    "Multi-tenant Master Admin licensing, submodule permissions, placeholder birthday card vault, and cross-school delivery readiness.",
};

export default function MasterBirthdayControlPage() {
  return (
    <DashboardLayout>
      <MasterBirthdayControlView />
    </DashboardLayout>
  );
}
