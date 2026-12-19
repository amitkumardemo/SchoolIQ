import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { CardTemplatesView } from "@/components/master-admin/templates/CardTemplatesView";

export const metadata = {
  title: "ID & Admit Templates | ANVAYROBO Master Console",
  description: "Manage and assign reusable ID card & admit card templates to schools.",
};

export default function MasterAdminTemplatesPage() {
  return (
    <DashboardLayout>
      <CardTemplatesView />
    </DashboardLayout>
  );
}
