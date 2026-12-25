import React from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { MessageCustomizationView } from "@/components/birthday/MessageCustomizationView";

export const metadata = { title: "Message Customization — SchoolIQ" };

export default function BirthdayMessagesPage() {
  return (
    <DashboardLayout>
      <MessageCustomizationView />
    </DashboardLayout>
  );
}
