import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { DevicesMovementView } from "@/components/attendance/devices/DevicesMovementView";

export const metadata = {
  title: "Devices, Campus Movement & QR Security — SchoolIQ",
  description: "Hardware adapters, gate entry/exit tracking, revocable student QR passes, and automated jobs.",
};

export default function DevicesMovementPage() {
  return (
    <DashboardLayout>
      <DevicesMovementView />
    </DashboardLayout>
  );
}
