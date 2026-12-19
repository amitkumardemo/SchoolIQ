import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StaffIdCardView } from "@/components/staff/idcard/StaffIdCardView";

export const metadata = {
  title: "Staff ID Card — SchoolIQ",
  description: "Printable staff identity card with QR attendance code.",
};

export default async function StaffIdCardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <DashboardLayout>
      <StaffIdCardView employeeId={id} />
    </DashboardLayout>
  );
}
