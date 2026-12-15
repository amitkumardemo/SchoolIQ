"use client";

import React from "react";
import { Calendar, Users, CalendarDays } from "lucide-react";
import { UpcomingPTMItem } from "@/types/dashboard";

interface UpcomingPTMCardProps {
  ptms: UpcomingPTMItem[];
}

export const UpcomingPTMCard: React.FC<UpcomingPTMCardProps> = ({ ptms }) => {
  const hasPtms = ptms && ptms.length > 0;

  const getDateStyle = (index: number) => {
    switch (index) {
      case 0:
        return {
          bg: "bg-[#ECFDF5] dark:bg-emerald-500/15",
          text: "text-[#059669] dark:text-[#34D399]",
        };
      case 1:
        return {
          bg: "bg-[#EFF6FF] dark:bg-blue-500/15",
          text: "text-[#2563EB] dark:text-[#60A5FA]",
        };
      case 2:
        return {
          bg: "bg-[#F5F3FF] dark:bg-violet-500/15",
          text: "text-[#7C3AED] dark:text-[#C084FC]",
        };
      default:
        return {
          bg: "bg-slate-50 dark:bg-slate-800",
          text: "text-slate-700 dark:text-slate-200",
        };
    }
  };

  return (
    <div className="relative flex flex-col justify-between rounded-2xl bg-white dark:bg-[#111B30] p-5 border border-slate-100 dark:border-[#253456] shadow-[0_4px_16px_rgba(15,23,42,0.03)] h-full">
      {/* Header */}
      <div className="flex items-center justify-between pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-500/15 text-[#2563EB] dark:text-[#60A5FA]">
            <Calendar className="h-4 w-4" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            Upcoming PTM
          </h3>
        </div>

        {hasPtms && (
          <button className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline flex items-center gap-1">
            <span>View All</span>
            <span>&rarr;</span>
          </button>
        )}
      </div>

      {/* PTM Rows OR Proper Empty State */}
      {!hasPtms ? (
        <div className="flex flex-col items-center justify-center text-center p-6 my-auto min-h-[190px]">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 dark:bg-purple-500/15 text-purple-600 dark:text-purple-400 flex items-center justify-center mb-2.5 shadow-inner">
            <CalendarDays className="h-6 w-6" />
          </div>
          <p className="text-xs font-bold text-slate-800 dark:text-slate-100">No Upcoming PTM Scheduled</p>
          <p className="text-[11px] text-slate-400 max-w-xs mt-1 leading-normal">
            Parent-Teacher Meetings and academic review conferences scheduled from the Communication Module will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5 my-auto py-1">
          {ptms.slice(0, 3).map((ptm, index) => {
            const dateParts = ptm.date.split(" ");
            const dayNum = dateParts[0];
            const monthStr = dateParts[1];
            const dateStyle = getDateStyle(index);

            return (
              <div
                key={ptm.id}
                className="flex items-center gap-3.5 rounded-xl border border-slate-100 dark:border-[#253456] bg-slate-50/50 dark:bg-[#182542]/70 p-2.5 transition-colors hover:bg-slate-50 dark:hover:bg-[#182542]"
              >
                {/* Date Square */}
                <div
                  className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl ${dateStyle.bg} ${dateStyle.text} font-bold`}
                >
                  <span className="text-sm font-black leading-none">{dayNum}</span>
                  <span className="text-[10px] uppercase tracking-wider">{monthStr}</span>
                </div>

                {/* Details */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                      {ptm.title}
                    </span>
                    <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[9.5px] font-bold text-slate-600 dark:text-slate-300">
                      {ptm.className}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-3 text-[10.5px] text-slate-500 font-medium">
                    <span>{ptm.timeSlot}</span>
                    <span>&bull;</span>
                    <span className="flex items-center gap-1">
                      <Users className="h-3 w-3 text-slate-400" />
                      {ptm.bookedSlots} / {ptm.totalSlots} Slots
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
