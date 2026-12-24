"use client";

import React from "react";
import { StudentBulkIdCardsView } from "./StudentBulkIdCardsView";

interface StudentIdCardPageClientProps {
  studentId: string;
}

export const StudentIdCardPageClient: React.FC<
  StudentIdCardPageClientProps
> = ({ studentId }) => {
  return <StudentBulkIdCardsView focusStudentId={studentId} />;
};
