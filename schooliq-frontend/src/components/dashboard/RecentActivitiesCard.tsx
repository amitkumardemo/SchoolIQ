"use client";

import React from "react";
import Link from "next/link";
import {
  Clock,
  UserPlus,
  Coins,
  Calendar,
  CheckCircle2,
  Activity,
} from "lucide-react";
import { RecentActivityItem } from "@/types/dashboard";

interface RecentActivitiesCardProps {
  activities: RecentActivityItem[];
}

export const RecentActivitiesCard: React.FC<RecentActivitiesCardProps> = ({
  activities,
}) => {
  const hasActivities = activities && activities.length > 0;

  const getActivityStyle = (category: RecentActivityItem["category"]) => {
    switch (category) {
      case "enquiry":
        return {
          icon: UserPlus,
          bg: "bg-[#EFF6FF] dark:bg-blue-500/15",
          color: "text-[#2563EB] dark:text-[#60A5FA]",
        };
      case "fee":
        return {
          icon: Coins,
          bg: "bg-[#FEF3C7] dark:bg-amber-500/15",
          color: "text-[#D97706] dark:text-[#FBBF24]",
        };
      case "ptm":
        return {
          icon: Calendar,
          bg: "bg-[#F3E8FF] dark:bg-purple-500/15",
          color: "text-[#9333EA] dark:text-[#C084FC]",
        };
      case "attendance":
        return {
          icon: CheckCircle2,
          bg: "bg-[#ECFDF5] dark:bg-emerald-500/15",
          color: "text-[#059669] dark:text-[#34D399]",
        };
      default:
        return {
          icon: Clock,
          bg: "bg-slate-50 dark:bg-slate-800",
          color: "text-slate-600 dark:text-slate-300",
        };
    }
  };

  return (
    <div className="relative flex flex-col rounded-2xl bg-white dark:bg-[#111B30] p-5 border border-slate-100 dark:border-[#253456] shadow-[0_4px_16px_rgba(15,23,42,0.03)] h-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-500/15 text-[#2563EB] dark:text-[#60A5FA]">
            <Clock className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              Recent Activities
            </h3>
            <p className="text-[11px] font-medium text-slate-400">
              Latest school audit events
            </p>
          </div>
        </div>
      </div>

      {/* Activity Timeline Rows OR Proper Empty State */}
      {!hasActivities ? (
        <div className="flex flex-1 flex-col items-center justify-center text-center p-6 min-h-[190px]">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-500/15 text-teal-600 dark:text-teal-400 flex items-center justify-center mb-2.5 shadow-inner">
            <Activity className="h-6 w-6" />
          </div>
          <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
            No Recent School Activity
          </p>
          <p className="text-[11px] text-slate-400 max-w-xs mt-1 leading-normal">
            New enrollments, fee receipts, gate passes, and attendance updates will appear here in real time.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5 pt-3">
          {activities.slice(0, 6).map((activity) => {
            const style = getActivityStyle(activity.category);
            const Icon = style.icon;
            const content = (
              <>
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${style.bg} ${style.color} shadow-2xs`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                      {activity.title}
                    </p>
                    <span className="text-[10px] text-slate-400 shrink-0 font-semibold">
                      {activity.timeAgo || activity.timestamp}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-slate-500 dark:text-slate-400 font-medium leading-snug truncate mt-0.5">
                    {activity.description}
                  </p>
                </div>
              </>
            );

            return activity.href ? (
              <Link
                key={activity.id}
                href={activity.href}
                className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 -mx-2 hover:bg-slate-50 dark:hover:bg-[#16233E] transition-colors"
              >
                {content}
              </Link>
            ) : (
              <div
                key={activity.id}
                className="flex items-center gap-2.5 px-2 py-1.5 -mx-2"
              >
                {content}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
