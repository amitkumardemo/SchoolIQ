import { Suspense } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { BulkStaffIdCardsView } from "@/components/staff/idcard/BulkStaffIdCardsView";

export const metadata = {
  title: "Bulk Staff ID Cards — SchoolIQ",
  description: "Bulk printable staff identity cards with smart QR attendance codes.",
};

export default function BulkStaffIdCardsPage() {
  return (
    <DashboardLayout>
      <Suspense
        fallback={
          <div className="flex h-64 items-center justify-center text-xs text-slate-400">
            Loading bulk ID cards...
          </div>
        }
      >
        <BulkStaffIdCardsView />
      </Suspense>
    </DashboardLayout>
  );
}
