"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Bell,
  CheckCheck,
  Clock,
  ExternalLink,
  FileCheck2,
  ScanLine,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { getActiveAuthSession } from "@/services/masterAdminStore";

interface NotificationItem {
  id: string;
  rawAction: string;
  title: string;
  desc: string;
  time: string;
  timestamp?: string;
  actorName?: string;
  resource?: string;
  href?: string;
  details?: Record<string, unknown> | null;
  unread: boolean;
}

const HIDDEN_DETAIL_KEYS = new Set([
  "filesha256",
  "scanjobid",
  "examid",
  "userid",
  "tenantid",
  "idempotencykey",
  "omrsheetid",
  "previoussheetid",
  "studentexamid",
]);

function getSeenStorageKey(): string {
  const session = getActiveAuthSession();
  const userId = session?.user?.id || session?.user?.email || "anon";
  const scope = session?.tenant?.id || session?.userType || "school";
  return `schooliq_seen_notifications_${scope}_${userId}`;
}

function loadSeenSet(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(getSeenStorageKey());
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function saveSeenIds(ids: Set<string>) {
  if (typeof window === "undefined") return;
  try {
    const trimmed = Array.from(ids).slice(-200);
    window.localStorage.setItem(getSeenStorageKey(), JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
}

function formatReadableTitle(raw: string): string {
  const clean = String(raw || "")
    .replace(/[_-]+/g, " ")
    .trim()
    .toLowerCase();
  if (!clean) return "Activity Update";
  return clean.replace(/\b([a-z])/g, (m) => m.toUpperCase()).replace(/\bOmr\b/g, "OMR").replace(/\bCrm\b/g, "CRM").replace(/\bOtp\b/g, "OTP");
}

function formatDetailLabel(key: string): string {
  const k = key.toLowerCase();
  if (k === "filename") return "Uploaded File";
  if (k === "filesizebytes") return "File Size";
  if (k === "mimetype") return "Format";
  if (k === "updatedkeys") return "Updated Sections";
  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/[_-]+/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase())
    .trim();
}

function formatDetailValue(key: string, val: unknown): string {
  const k = key.toLowerCase();
  if (k === "filesizebytes") {
    const bytes = Number(val);
    if (Number.isFinite(bytes)) {
      if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
      if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
      return `${bytes} B`;
    }
  }
  if (k === "mimetype") {
    const s = String(val).toLowerCase();
    if (s.includes("jpeg") || s.includes("jpg")) return "JPEG Image";
    if (s.includes("png")) return "PNG Image";
    if (s.includes("pdf")) return "PDF Document";
  }
  if (Array.isArray(val)) {
    return val.map((v) => String(v)).join(", ");
  }
  if (typeof val === "object" && val !== null) {
    return JSON.stringify(val);
  }
  return String(val);
}

function getCategoryMeta(rawAction: string, resource?: string) {
  const act = rawAction.toUpperCase();
  const res = (resource || "").toLowerCase();
  if (act.includes("OMR") || res.includes("omr")) {
    return {
      icon: ScanLine,
      badge: "Examination · OMR",
      boxCls: "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300",
      pillCls: "bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300",
    };
  }
  if (act.includes("EXAM") || act.includes("EVALUATION") || act.includes("RESULT")) {
    return {
      icon: FileCheck2,
      badge: "Examinations",
      boxCls: "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
      pillCls: "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300",
    };
  }
  if (act.includes("STUDENT") || act.includes("ENQUIRY") || act.includes("APPLICATION")) {
    return {
      icon: Users,
      badge: "Students & Admissions",
      boxCls: "bg-teal-50 dark:bg-teal-500/15 text-teal-600 dark:text-teal-300",
      pillCls: "bg-teal-100 dark:bg-teal-500/20 text-teal-700 dark:text-teal-300",
    };
  }
  if (act.includes("SETTINGS")) {
    return {
      icon: Settings,
      badge: "System Settings",
      boxCls: "bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300",
      pillCls: "bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300",
    };
  }
  return {
    icon: Activity,
    badge: "Account Activity",
    boxCls: "bg-blue-50 dark:bg-sky-500/15 text-blue-600 dark:text-sky-300",
    pillCls: "bg-blue-100 dark:bg-sky-500/20 text-blue-700 dark:text-sky-300",
  };
}

export const NotificationDropdown: React.FC = () => {
  const pathname = usePathname();
  const router = useRouter();
  const isMasterAdminRoute = pathname.startsWith("/master-admin");

  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedNotification, setSelectedNotification] =
    useState<NotificationItem | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const buildNotificationsFromPayload = useCallback(
    (data: {
      items?: Array<{
        id: string;
        action: string;
        resource?: string;
        schoolName?: string;
        actorName?: string;
        details?: Record<string, unknown> | null;
        createdAt: string;
      }>;
      recentActivities?: Array<{
        id: string;
        action?: string;
        title: string;
        description: string;
        timeAgo: string;
        timestamp?: string;
        actorName?: string;
        resource?: string;
        href?: string;
        details?: Record<string, unknown> | null;
      }>;
    }): NotificationItem[] => {
      const seenSet = loadSeenSet();
      if (isMasterAdminRoute && Array.isArray(data.items)) {
        return data.items.map((item) => ({
          id: item.id,
          rawAction: item.action,
          title: formatReadableTitle(item.action),
          desc: `${item.schoolName || "Platform"} · ${item.actorName || "Admin"}`,
          time: new Date(item.createdAt).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          }),
          timestamp: item.createdAt,
          actorName: item.actorName || "Admin",
          resource: item.resource || "AuditLog",
          href: "/master-admin/audit",
          details:
            item.details && typeof item.details === "object"
              ? item.details
              : null,
          unread: !seenSet.has(item.id),
        }));
      }
      if (Array.isArray(data.recentActivities)) {
        const activeSession = getActiveAuthSession();
        const currentRole = String(activeSession?.user?.role || "").toUpperCase();
        const currentName = String(activeSession?.user?.name || "").trim().toLowerCase();
        const currentUserId = String(activeSession?.user?.id || "");
        const currentEmail = String(activeSession?.user?.email || "").trim().toLowerCase();
        const filteredActivities =
          (currentRole === "TEACHER" || currentRole === "PARENT" || currentRole === "STUDENT") &&
          currentName
            ? data.recentActivities.filter((act) => {
                const detObj =
                  act.details && typeof act.details === "object"
                    ? (act.details as Record<string, unknown>)
                    : null;
                const isHolidayBroadcast =
                  act.action === "SCHOOL_HOLIDAY_DECLARED" ||
                  act.resource === "AttendanceHoliday" ||
                  Boolean(detObj?.broadcastToStaff) ||
                  Boolean(detObj?.broadcastToParents);
                if (isHolidayBroadcast) return true;
                if (currentRole === "PARENT" || currentRole === "STUDENT") {
                  return (
                    act.action === "PARENT_SCHOOL_NOTICE" ||
                    act.action === "STUDENT_FEE_DUE" ||
                    act.action === "STUDENT_FEE_PAID"
                  );
                }
                if (act.action === "FACULTY_APPRAISAL_PUBLISHED") {
                  const tUid = String(detObj?.targetUserId || "");
                  const tEmail = String(detObj?.targetEmail || "").trim().toLowerCase();
                  return (
                    (currentUserId && tUid === currentUserId) ||
                    (currentEmail && tEmail === currentEmail)
                  );
                }
                return (
                  String(act.actorName || "").trim().toLowerCase() === currentName
                );
              })
            : data.recentActivities;
        return filteredActivities.map((act) => {
          const det =
            act.details && typeof act.details === "object"
              ? (act.details as Record<string, unknown>)
              : null;
          let targetHref = act.href || "/";
          let title = formatReadableTitle(act.title);
          let desc = act.description;

          if (
            act.action === "SCHOOL_HOLIDAY_DECLARED" ||
            act.resource === "AttendanceHoliday"
          ) {
            const holidayName =
              typeof det?.name === "string" && det.name
                ? det.name
                : "School Holiday";
            const holidayDate =
              typeof det?.date === "string" && det.date ? det.date : "";
            title = `School Holiday: ${holidayName}`;
            desc = `${holidayDate ? `${holidayDate} • ` : ""}Paid Holiday (No Salary Deduction)`;
            targetHref =
              currentRole === "PARENT" || currentRole === "STUDENT"
                ? "/portal/messages"
                : currentRole === "TEACHER"
                ? "/staff/my-salary"
                : "/staff/payroll";
          } else if (act.action === "PARENT_SCHOOL_NOTICE") {
            title = typeof det?.title === "string" ? det.title : "School Notice";
            desc = typeof det?.message === "string" ? det.message : act.description;
            targetHref = "/portal/messages";
          } else if (act.action === "STUDENT_FEE_DUE" || act.action === "STUDENT_FEE_PAID") {
            const sName = typeof det?.studentName === "string" ? det.studentName : "Student";
            const amt = det?.amount ?? 0;
            title =
              act.action === "STUDENT_FEE_PAID"
                ? `Fee Paid: ₹${amt} (${sName})`
                : `Fee Due Reminder: ₹${amt} (${sName})`;
            desc = typeof det?.month === "string" ? `Month: ${det.month}` : act.description;
            targetHref =
              currentRole === "PARENT" || currentRole === "STUDENT"
                ? "/portal/fees"
                : "/students/fees";
          } else if (act.action === "FACULTY_APPRAISAL_PUBLISHED") {
            const rating = det?.overallRating ?? "";
            const rec = typeof det?.recommendation === "string" ? det.recommendation : "";
            const cycle = typeof det?.cycle === "string" ? det.cycle : "";
            title = `New Performance Appraisal (${rating}/5)`;
            desc = `${rec}${cycle ? ` • ${cycle}` : ""}`;
            targetHref = "/staff/performance";
          } else if (det && targetHref.startsWith("/examination/omr-scanner")) {
            const params = new URLSearchParams();
            if (typeof det.examId === "string" && det.examId) params.set("examId", det.examId);
            if (typeof det.classId === "string" && det.classId) params.set("classId", det.classId);
            if (typeof det.scanJobId === "string" && det.scanJobId) params.set("scanJobId", det.scanJobId);
            const qs = params.toString();
            if (qs) targetHref = `/examination/omr-scanner?${qs}`;
          }
          return {
            id: act.id,
            rawAction: act.action || act.title,
            title,
            desc,
            time: act.timeAgo,
            timestamp: act.timestamp,
            actorName: act.actorName,
            resource: act.resource,
            href: targetHref,
            details: det,
            unread: !seenSet.has(act.id),
          };
        });
      }
      return [];
    },
    [isMasterAdminRoute]
  );

  useEffect(() => {
    const session = getActiveAuthSession();
    if (!session.isAuthenticated) return;

    let active = true;
    const endpoint = isMasterAdminRoute
      ? "/api/master/audit-logs?limit=15"
      : "/api/school/dashboard/overview";

    const loadOnce = () => {
      fetch(endpoint, { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!active || !data?.success) return;
          setNotifications(buildNotificationsFromPayload(data));
          setLoading(false);
        })
        .catch(() => {
          if (active) setLoading(false);
        });
    };

    loadOnce();
    const poll = setInterval(loadOnce, 30000);
    return () => {
      active = false;
      clearInterval(poll);
    };
  }, [isMasterAdminRoute, buildNotificationsFromPayload]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const markIdsRead = (ids: string[]) => {
    if (ids.length === 0) return;
    const seen = loadSeenSet();
    for (const id of ids) seen.add(id);
    saveSeenIds(seen);
    const idSet = new Set(ids);
    setNotifications((prev) =>
      prev.map((n) => (idSet.has(n.id) ? { ...n, unread: false } : n))
    );
  };

  const markAllRead = () => {
    markIdsRead(notifications.map((n) => n.id));
  };

  const handleOpenNotification = (item: NotificationItem) => {
    markIdsRead([item.id]);
    setIsOpen(false);
    setSelectedNotification({ ...item, unread: false });
  };

  const detailEntries = selectedNotification?.details
    ? Object.entries(selectedNotification.details).filter(([key, val]) => {
        if (HIDDEN_DETAIL_KEYS.has(key.toLowerCase())) return false;
        return val !== null && val !== undefined && String(val).trim() !== "";
      })
    : [];

  const selectedMeta = selectedNotification
    ? getCategoryMeta(selectedNotification.rawAction, selectedNotification.resource)
    : null;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="View notifications"
        aria-expanded={isOpen}
        className="relative flex h-8.5 w-8.5 sm:h-9 sm:w-9 items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-slate-900 shadow-xs">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-96 rounded-2xl bg-white dark:bg-[#111B30] p-3 shadow-2xl border border-slate-200/80 dark:border-[#253456] z-50 animate-in fade-in zoom-in-95 duration-150">
          <div className="flex items-center justify-between px-2 py-1.5 border-b border-slate-100 dark:border-[#253456] pb-2.5">
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                Notifications
              </h4>
              {unreadCount > 0 && (
                <span className="rounded-full bg-red-100 dark:bg-red-500/20 px-2 py-0.5 text-[10px] font-bold text-red-600 dark:text-red-300">
                  {unreadCount} new
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-sky-400 hover:underline cursor-pointer"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100 dark:divide-[#253456] my-1 max-h-[60vh] sm:max-h-80 overflow-y-auto">
            {loading ? (
              <div className="py-6 text-center text-xs text-slate-400">
                Loading alerts...
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No recent notifications yet.
              </div>
            ) : (
              notifications.map((item) => {
                const meta = getCategoryMeta(item.rawAction, item.resource);
                const IconComp = isMasterAdminRoute ? ShieldCheck : meta.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleOpenNotification(item)}
                    className={cn(
                      "w-full text-left p-2.5 flex items-start gap-3 rounded-xl transition-colors hover:bg-slate-50 dark:hover:bg-[#182542] cursor-pointer",
                      item.unread && "bg-red-50/40 dark:bg-red-500/10"
                    )}
                  >
                    <div
                      className={cn(
                        "relative mt-0.5 flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-xl",
                        meta.boxCls
                      )}
                    >
                      <IconComp className="h-4 w-4" />
                      {item.unread ? (
                        <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-red-600 ring-2 ring-white dark:ring-[#111B30]" />
                      ) : null}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          {item.title}
                        </p>
                        <span className="text-[10px] text-slate-400 shrink-0">
                          {item.time}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5 truncate">
                        {item.desc}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Centered, Responsive Notification Detail Modal */}
      {selectedNotification && selectedMeta ? (
        <Modal
          isOpen={Boolean(selectedNotification)}
          onClose={() => setSelectedNotification(null)}
          size="md"
          title={selectedNotification.title}
          description="Real-time school activity notification details"
        >
          <div className="space-y-4">
            {/* Attractive Identity Card */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200/80 dark:border-[#253456] bg-gradient-to-br from-slate-50 to-blue-50/60 dark:from-[#0B1222] dark:to-[#152444] p-4">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={cn(
                    "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-2xs",
                    selectedMeta.boxCls
                  )}
                >
                  <selectedMeta.icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold",
                      selectedMeta.pillCls
                    )}
                  >
                    {selectedMeta.badge}
                  </span>
                  <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                    <UserCheck className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-sky-400" />
                    <span className="truncate">
                      {selectedNotification.actorName || "System"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-xl bg-white/80 dark:bg-[#111B30] border border-slate-200/70 dark:border-[#253456] px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                {selectedNotification.time}
              </div>
            </div>

            {/* Clean Info Tiles */}
            {detailEntries.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {detailEntries.map(([key, val]) => (
                  <div
                    key={key}
                    className="rounded-xl border border-slate-200/80 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3.5 py-2.5"
                  >
                    <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                      {formatDetailLabel(key)}
                    </div>
                    <div className="mt-0.5 text-xs font-bold text-slate-900 dark:text-slate-100 break-words">
                      {formatDetailValue(key, val)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-[#253456] bg-slate-50/50 dark:bg-[#0B1222] p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                {selectedNotification.desc}
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 border-t border-slate-100 dark:border-[#253456] pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full sm:w-auto justify-center"
                onClick={() => setSelectedNotification(null)}
              >
                Close
              </Button>
              {selectedNotification.href && selectedNotification.href !== "/" ? (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  className="w-full sm:w-auto justify-center"
                  onClick={() => {
                    const target = selectedNotification.href!;
                    setSelectedNotification(null);
                    router.push(target);
                  }}
                  leftIcon={<ExternalLink className="h-3.5 w-3.5" />}
                >
                  Open Module
                </Button>
              ) : null}
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
};
