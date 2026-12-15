"use client";

import React from "react";
import {
  FileCheck2,
  Database,
  Sparkles,
  QrCode,
  ScanLine,
  Award,
  Users,
  Upload,
} from "lucide-react";
import { getActiveAuthSession } from "@/services/masterAdminStore";
import {
  ModuleIconNav,
  ModuleIconNavItem,
} from "@/components/ui/ModuleIconNav";

const NAV_ITEMS: ModuleIconNavItem[] = [
  { label: "Examinations", href: "/examination/examinations", icon: FileCheck2 },
  { label: "Paper Designer Studio", href: "/examination/paper-designer", icon: Sparkles },
  { label: "OMR Sheet Generator", href: "/examination/omr-generator", icon: QrCode },
  { label: "OMR Scanner", href: "/examination/omr-scanner", icon: ScanLine },
  { label: "Published Results", href: "/examination/results", icon: Award },
  { label: "Teacher Duties", href: "/examination/omr-duties", icon: Users },
  { label: "Teacher Upload", href: "/examination/omr-upload", icon: Upload },
  { label: "Question Bank", href: "/examination/question-bank", icon: Database },
];

export const ExaminationNav: React.FC = () => {
  const session = typeof window !== "undefined" ? getActiveAuthSession() : null;
  const isTeacher = String(session?.user?.role || "").toUpperCase() === "TEACHER";
  const visibleItems = isTeacher
    ? NAV_ITEMS.filter(
        (item) =>
          item.href === "/examination/omr-upload" ||
          item.href === "/examination/omr-scanner"
      )
    : NAV_ITEMS;

  return (
    <ModuleIconNav
      items={visibleItems}
      ariaLabel="Examination modules"
      basePath="/examination"
      isItemActive={(item, pathname) =>
        pathname === item.href ||
        (item.href === "/examination/paper-designer" &&
          pathname === "/examination/ai-question-paper")
      }
      className="mb-4"
    />
  );
};
