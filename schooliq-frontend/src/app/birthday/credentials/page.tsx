import React from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { BirthdayCredentialsView } from "@/components/birthday/BirthdayCredentialsView";

export const metadata = { title: "Birthday Credentials Vault — SchoolIQ" };

export default function BirthdayCredentialsPage() {
  return (
    <DashboardLayout>
      <BirthdayCredentialsView />
    </DashboardLayout>
  );
}
