import React from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Bell, CheckCircle2, ChevronRight, Home } from "lucide-react";

export const metadata = { title: "Examination Notifications & Automation | SchoolIQ" };

const EVENT_RULES = [
  { event: "Exam Created", channel: "ERP In-App", audience: "Teachers & Principal", active: true },
  { event: "Timetable Published", channel: "WhatsApp + In-App", audience: "Parents & Students", active: true },
  { event: "Admit Card Published", channel: "WhatsApp PDF", audience: "Fee-Cleared Students", active: true },
  { event: "Fee Reminder Sent", channel: "WhatsApp + SMS", audience: "Pending Fee Parents", active: true },
  { event: "Marks Submitted / Rejected", channel: "ERP In-App + Email", audience: "Subject Teacher & Principal", active: true },
  { event: "Report Card Approved & Published", channel: "Parent Portal + WhatsApp", audience: "Parents", active: true },
  { event: "Payment Received -> Auto Admit Card", channel: "Razorpay Webhook + WhatsApp", audience: "Per-School Vault Ready", active: true },
];

export default function ExamNotificationsPage() {
  return (
    <DashboardLayout>
      <div className="space-y-5 pb-10">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg">
              <Bell className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">
                Notifications &amp; Automation Rules
              </h1>
              <p className="text-xs font-medium text-slate-500">
                Examination lifecycle alerts powered by your configured WhatsApp &amp; DLT SMS Vault
              </p>
            </div>
          </div>
          <nav className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Link href="/" className="hover:text-blue-600"><Home className="h-3.5 w-3.5" /></Link>
            <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
            <span>Examination</span>
            <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
            <span className="text-blue-700">Notifications</span>
          </nav>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0B1E47] text-[10px] font-bold uppercase text-white">
              <tr>
                <th className="px-5 py-3">Event Trigger</th>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3">Audience</th>
                <th className="px-5 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#243456]">
              {EVENT_RULES.map((rule) => (
                <tr key={rule.event}>
                  <td className="px-5 py-3 font-bold">{rule.event}</td>
                  <td className="px-4 py-3 font-semibold text-slate-600 dark:text-slate-300">{rule.channel}</td>
                  <td className="px-4 py-3">{rule.audience}</td>
                  <td className="px-5 py-3 text-right">
                    {rule.active ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" /> Active
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-700">
                        Deferred
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
}
