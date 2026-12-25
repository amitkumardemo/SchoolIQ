import { Metadata } from "next";
import { SchoolLoginView } from "@/components/auth/SchoolLoginView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "School Portal | SchoolIQ by AnvayRobo IT Solutions Private Limited",
  description:
    "Dedicated multi-tenant school workspace login for Principals, Administrators, Teachers, and Staff.",
};

interface PortalPageProps {
  params: Promise<{ schoolCode: string }>;
}

export default async function DedicatedSchoolPortalPage({
  params,
}: PortalPageProps) {
  const { schoolCode } = await params;
  const decodedCode = decodeURIComponent(schoolCode || "").trim().toUpperCase();

  return <SchoolLoginView initialSchoolCode={decodedCode} />;
}

