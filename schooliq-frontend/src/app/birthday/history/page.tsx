import React from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { DeliveryHistoryView } from "@/components/birthday/DeliveryHistoryView";

export const metadata = { title: "Delivery History — SchoolIQ" };

export default async function BirthdayHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; search?: string }>;
}) {
  const sp = await searchParams;
  return (
    <DashboardLayout>
      <DeliveryHistoryView
        initialStatus={(sp?.status || "ALL").toUpperCase()}
        initialSearch={sp?.search || ""}
      />
    </DashboardLayout>
  );
}
