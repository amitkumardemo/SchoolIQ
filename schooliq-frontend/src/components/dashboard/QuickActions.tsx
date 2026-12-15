"use client";

import React, { useState } from "react";
import {
  Zap,
  UserPlus,
  GraduationCap,
  ClipboardCheck,
  Calendar,
  X,
  Check,
} from "lucide-react";
import { QuickActionItem } from "@/types/dashboard";
import {
  addStudentToTenant,
  addEnquiryToTenant,
  recordAttendanceToTenant,
} from "@/services/tenantDataStore";
import { getActiveAuthSession } from "@/services/masterAdminStore";

interface QuickActionsProps {
  actions: QuickActionItem[];
}

export const QuickActions: React.FC<QuickActionsProps> = ({ actions }) => {
  const [activeModal, setActiveModal] = useState<QuickActionItem | null>(null);
  const [inputVal, setInputVal] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const getActionConfig = (actionKey: string) => {
    switch (actionKey) {
      case "new-enquiry":
        return {
          bg: "bg-[#E6F8F5] hover:bg-[#D5F3EE] dark:bg-teal-500/15 dark:hover:bg-teal-500/25 dark:border dark:border-teal-500/25",
          iconColor: "text-[#00BFA6] dark:text-[#2DD4BF]",
          icon: UserPlus,
          label: "Prospective Student / Lead Name",
          placeholder: "e.g. Aarav Sharma",
        };
      case "add-student":
        return {
          bg: "bg-[#EEF4FF] hover:bg-[#E0ECFF] dark:bg-blue-500/15 dark:hover:bg-blue-500/25 dark:border dark:border-blue-500/25",
          iconColor: "text-[#2563EB] dark:text-[#60A5FA]",
          icon: GraduationCap,
          label: "Full Student Name",
          placeholder: "e.g. Ananya Verma",
        };
      case "record-attendance":
        return {
          bg: "bg-[#F3E8FF] hover:bg-[#E9D5FF] dark:bg-purple-500/15 dark:hover:bg-purple-500/25 dark:border dark:border-purple-500/25",
          iconColor: "text-[#9333EA] dark:text-[#C084FC]",
          icon: ClipboardCheck,
          label: "Today's Attendance Rate (%)",
          placeholder: "e.g. 96",
        };
      case "schedule-ptm":
        return {
          bg: "bg-[#FEF3C7] hover:bg-[#FDE68A] dark:bg-amber-500/15 dark:hover:bg-amber-500/25 dark:border dark:border-amber-500/25",
          iconColor: "text-[#D97706] dark:text-[#FBBF24]",
          icon: Calendar,
          label: "PTM Meeting Title",
          placeholder: "e.g. Term 1 Progress Review",
        };
      default:
        return {
          bg: "bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 dark:border dark:border-slate-700/60",
          iconColor: "text-slate-600 dark:text-slate-300",
          icon: UserPlus,
          label: "Name / Detail",
          placeholder: "Enter details...",
        };
    }
  };

  const handleActionClick = (action: QuickActionItem) => {
    setActiveModal(action);
    setInputVal("");
    setSubmitted(false);
  };

  const handleClose = () => {
    setActiveModal(null);
    setInputVal("");
    setSubmitted(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeModal || !inputVal.trim()) return;

    const session = getActiveAuthSession();
    const tenantId =
      session?.tenant?.schoolCode || session?.tenant?.id || "SRPS";

    if (activeModal.actionKey === "add-student") {
      addStudentToTenant(tenantId, inputVal.trim());
    } else if (activeModal.actionKey === "new-enquiry") {
      addEnquiryToTenant(tenantId, inputVal.trim());
    } else if (activeModal.actionKey === "record-attendance") {
      const parsed = parseFloat(inputVal) || 95;
      recordAttendanceToTenant(tenantId, Math.min(100, Math.max(0, parsed)));
    }

    setSubmitted(true);
    setTimeout(() => {
      handleClose();
    }, 900);
  };

  return (
    <>
      <div className="relative flex flex-col justify-between rounded-2xl bg-white dark:bg-[#111B30] p-5 border border-slate-100 dark:border-[#253456] shadow-[0_4px_16px_rgba(15,23,42,0.03)] h-full">
        {/* Header */}
        <div className="flex items-center gap-2 pb-2">
          <Zap className="h-4.5 w-4.5 text-[#2563EB] dark:text-[#60A5FA]" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            Quick Actions
          </h3>
        </div>

        {/* 2x2 Grid of Actions */}
        <div className="grid grid-cols-2 gap-3.5 my-auto py-2">
          {actions.map((action) => {
            const config = getActionConfig(action.actionKey);
            const Icon = config.icon;

            return (
              <button
                key={action.id}
                onClick={() => handleActionClick(action)}
                className={`flex flex-col items-center justify-center p-4 rounded-2xl ${config.bg} transition-all duration-200 cursor-pointer min-h-[96px] group`}
              >
                <Icon
                  className={`h-6 w-6 ${config.iconColor} transition-transform group-hover:scale-110`}
                />
                <span className="mt-2 text-xs font-bold text-slate-800 dark:text-slate-100 text-center leading-tight">
                  {action.title}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Modal */}
      {activeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-slate-950/70 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#111B30] p-5 shadow-2xl border border-slate-100 dark:border-[#253456]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#253456]">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {activeModal.title}
              </h3>
              <button
                onClick={handleClose}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {submitted ? (
              <div className="py-6 text-center animate-in zoom-in-95">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                  <Check className="h-5 w-5 stroke-[3]" />
                </div>
                <h4 className="mt-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                  Recorded Successfully!
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Tenant dashboard updated in real-time.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-3 space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    {getActionConfig(activeModal.actionKey).label}
                  </label>
                  <input
                    type="text"
                    required
                    value={inputVal}
                    onChange={(e) => setInputVal(e.target.value)}
                    placeholder={getActionConfig(activeModal.actionKey).placeholder}
                    className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 px-3 py-2 text-xs focus:border-blue-500 focus:outline-hidden"
                    autoFocus
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-[#253456]">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="px-3 py-1.5 text-xs text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 text-xs font-bold text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg shadow-xs cursor-pointer transition-colors"
                  >
                    Save &amp; Update
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
};
