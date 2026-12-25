import React from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { BirthdayCardStudioView } from "@/components/birthday/BirthdayCardStudioView";

export const metadata = { title: "Birthday Card Studio — SchoolIQ" };

export default function BirthdayCardStudioPage() {
  return (
    <DashboardLayout>
      <BirthdayCardStudioView />
    </DashboardLayout>
  );
}
