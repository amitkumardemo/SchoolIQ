import React from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { AutoWishSchedulerView } from "@/components/birthday/AutoWishSchedulerView";

export const metadata = { title: "Auto Wish Scheduler — SchoolIQ" };

export default function BirthdaySchedulerPage() {
  return (
    <DashboardLayout>
      <AutoWishSchedulerView />
    </DashboardLayout>
  );
}
