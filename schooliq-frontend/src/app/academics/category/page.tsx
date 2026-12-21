import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { CategoriesConsoleView } from "@/components/academics/CategoriesConsoleView";

export const metadata = { title: "Category — Academics | SchoolIQ" };

export default function AcademicsCategoryPage() {
  return (
    <DashboardLayout>
      <CategoriesConsoleView />
    </DashboardLayout>
  );
}
