"use client";

import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PaymentRevertView } from "@/components/finance/PaymentRevertView";

export default function PaymentRevertPage() {
  return (
    <DashboardLayout>
      <PaymentRevertView />
    </DashboardLayout>
  );
}
