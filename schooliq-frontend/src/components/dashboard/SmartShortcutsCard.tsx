"use client";

import React from "react";
import Link from "next/link";
import {
  Zap,
  Ticket,
  QrCode,
  ClipboardCheck,
  ScanLine,
  CreditCard,
  UserPlus,
  IndianRupee,
  ArrowUpRight,
} from "lucide-react";

export interface DashboardGatePassSummary {
  todayTotal: number;
  activeApproved: number;
  pendingAction: number;
  exitedToday: number;
  expiredToday: number;
  recentPasses: Array<{
    id: string;
    passNo: string;
    category: string;
    personName: string;
    classOrDepartment: string;
    purpose: string;
    gateName: string;
    requestTime: string;
    status: string;
  }>;
}

export interface DashboardAttendancePulse {
  students: {
    total: number;
    marked: number;
    present: number;
    absent: number;
    leave: number;
    percent: number | null;
  };
  staff: {
    total: number;
    marked: number;
    present: number;
    absent: number;
    leave: number;
    percent: number | null;
  };
  sections: {
    total: number;
    marked: number;
    unmarkedCount: number;
    unmarkedList: Array<{
      id: string;
      className: string;
      sectionName: string;
      studentCount: number;
    }>;
  };
}

export interface DashboardPendingApprovals {
  totalPending: number;
  studentLeaves: number;
  attendanceCorrections: number;
  gatePasses: number;
  followUpsDue: number;
}

export interface DashboardExamPulse {
  activeExamsCount: number;
  latestExamId: string | null;
  latestExamTitle: string | null;
  totalSheets: number;
  scannedPages: number;
  flaggedPages: number;
}

interface SmartShortcutsCardProps {
  gatePassSummary?: DashboardGatePassSummary;
  attendancePulse?: DashboardAttendancePulse;
  examPulse?: DashboardExamPulse;
  enabledModules: string[];
  canViewFinance?: boolean;
}

export const SmartShortcutsCard: React.FC<SmartShortcutsCardProps> = ({
  gatePassSummary,
  attendancePulse,
  examPulse,
  enabledModules,
  canViewFinance = true,
}) => {
  const hasExam = enabledModules.includes("examinations") || (examPulse?.activeExamsCount ?? 0) > 0;
  const hasFinance = canViewFinance && enabledModules.includes("finance");

  const shortcuts = [
    {
      id: "make-pass",
      title: "Make Gate Pass",
      subtitle:
        gatePassSummary && gatePassSummary.todayTotal > 0
          ? `${gatePassSummary.todayTotal} issued today`
          : "Issue OTP / QR exit",
      href: "/make-pass",
      icon: Ticket,
      tileClass:
        "bg-teal-50/90 hover:bg-teal-100/90 border-teal-200/70 dark:bg-teal-500/12 dark:hover:bg-teal-500/20 dark:border-teal-500/25",
      iconClass: "bg-teal-600 text-white dark:bg-teal-500",
    },
    {
      id: "guard-scan",
      title: "Guard QR Scan",
      subtitle:
        gatePassSummary && gatePassSummary.activeApproved > 0
          ? `${gatePassSummary.activeApproved} active passes`
          : "Verify gate exit QR",
      href: "/gatepass/guard-scan",
      icon: QrCode,
      tileClass:
        "bg-blue-50/90 hover:bg-blue-100/90 border-blue-200/70 dark:bg-blue-500/12 dark:hover:bg-blue-500/20 dark:border-blue-500/25",
      iconClass: "bg-blue-600 text-white dark:bg-blue-500",
    },
    {
      id: "attendance",
      title: "Attendance",
      subtitle:
        attendancePulse && attendancePulse.sections.total > 0
          ? `${attendancePulse.sections.marked}/${attendancePulse.sections.total} classes marked`
          : "Mark daily attendance",
      href: "/students/attendance",
      icon: ClipboardCheck,
      tileClass:
        "bg-emerald-50/90 hover:bg-emerald-100/90 border-emerald-200/70 dark:bg-emerald-500/12 dark:hover:bg-emerald-500/20 dark:border-emerald-500/25",
      iconClass: "bg-emerald-600 text-white dark:bg-emerald-500",
    },
    hasExam
      ? {
          id: "omr-scanner",
          title: "OMR Scanner",
          subtitle:
            examPulse && examPulse.totalSheets > 0
              ? `${examPulse.scannedPages}/${examPulse.totalSheets} scanned`
              : "Scan or upload OMR",
          href: "/examination/omr-scanner",
          icon: ScanLine,
          tileClass:
            "bg-indigo-50/90 hover:bg-indigo-100/90 border-indigo-200/70 dark:bg-indigo-500/12 dark:hover:bg-indigo-500/20 dark:border-indigo-500/25",
          iconClass: "bg-indigo-600 text-white dark:bg-indigo-500",
        }
      : {
          id: "id-cards",
          title: "ID Cards & QR",
          subtitle: "Print student ID cards",
          href: "/students/id-cards",
          icon: CreditCard,
          tileClass:
            "bg-indigo-50/90 hover:bg-indigo-100/90 border-indigo-200/70 dark:bg-indigo-500/12 dark:hover:bg-indigo-500/20 dark:border-indigo-500/25",
          iconClass: "bg-indigo-600 text-white dark:bg-indigo-500",
        },
    hasFinance
      ? {
          id: "collect-fee",
          title: "Collect Fee",
          subtitle: "Receipts & pending dues",
          href: "/finance/collection",
          icon: IndianRupee,
          tileClass:
            "bg-amber-50/90 hover:bg-amber-100/90 border-amber-200/70 dark:bg-amber-500/12 dark:hover:bg-amber-500/20 dark:border-amber-500/25",
          iconClass: "bg-amber-600 text-white dark:bg-amber-500",
        }
      : {
          id: "add-student",
          title: "Students List",
          subtitle: "Directory & enrollment",
          href: "/students",
          icon: UserPlus,
          tileClass:
            "bg-amber-50/90 hover:bg-amber-100/90 border-amber-200/70 dark:bg-amber-500/12 dark:hover:bg-amber-500/20 dark:border-amber-500/25",
          iconClass: "bg-amber-600 text-white dark:bg-amber-500",
        },
    {
      id: "kiosk",
      title: "QR Kiosk",
      subtitle: "Hardware / card check-in",
      href: "/attendance/kiosk",
      icon: CreditCard,
      tileClass:
        "bg-purple-50/90 hover:bg-purple-100/90 border-purple-200/70 dark:bg-purple-500/12 dark:hover:bg-purple-500/20 dark:border-purple-500/25",
      iconClass: "bg-purple-600 text-white dark:bg-purple-500",
    },
  ];

  return (
    <div className="relative flex flex-col justify-between rounded-2xl bg-white dark:bg-[#111B30] p-5 border border-slate-100 dark:border-[#253456] shadow-[0_4px_16px_rgba(15,23,42,0.03)] h-full">
      <div className="flex items-center justify-between gap-2 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <Zap className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              Daily Shortcuts
            </h3>
            <p className="text-[11px] font-medium text-slate-400">
              1-click live school operations
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 my-auto">
        {shortcuts.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.id}
              href={item.href}
              className={`group flex flex-col justify-between rounded-xl border p-3 transition-all duration-150 active:scale-[0.98] ${item.tileClass}`}
            >
              <div className="flex items-center justify-between gap-1.5 mb-2">
                <div
                  className={`flex h-7 w-7 items-center justify-center rounded-lg shadow-2xs ${item.iconClass}`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-colors" />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-tight truncate">
                  {item.title}
                </div>
                <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {item.subtitle}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
};
