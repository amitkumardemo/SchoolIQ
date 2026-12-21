import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { DisabledStudentsView } from "@/components/students/DisabledStudentsView";

export const metadata = {
  title: "Trash — Disabled Students | SchoolIQ",
  description: "Restore or permanently remove disabled students.",
};

export default function SettingsTrashPage() {
  return (
    <DashboardLayout>
      <DisabledStudentsView inSettings />
    </DashboardLayout>
  );
}
