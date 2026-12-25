import { Metadata } from "next";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { SchoolDetailPageView } from "@/components/master-admin/schools/SchoolDetailPageView";

export const metadata: Metadata = {
  title: "Manage School | ANVAYROBO Master Console",
  description: "Full-page tenant management for modules, branding, credentials, and subscription.",
};

export default async function MasterAdminSchoolDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <DashboardLayout>
      <SchoolDetailPageView schoolId={decodeURIComponent(id)} />
    </DashboardLayout>
  );
}
