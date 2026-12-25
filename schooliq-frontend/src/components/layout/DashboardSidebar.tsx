"use client";

import React, { useState, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  Cpu,
  Crown,
  Headphones,
  LayoutDashboard,
  School,
  Search,
  X,
} from "lucide-react";
import { resolveLucideIcon } from "@/lib/iconMap";
import { SIDEBAR_NAVIGATION, MASTER_ADMIN_NAVIGATION } from "@/data/navigation";
import { NavigationGroup } from "@/types/dashboard";
import { cn } from "@/lib/utils";
import { getActiveAuthSession } from "@/services/masterAdminStore";
import { resolveMediaSrc } from "@/lib/studentMappers";
import { ModuleKey } from "@/types/masterAdmin";
import {
  GROUP_MODULE_REQUIREMENTS,
  isBirthdaySubmoduleAllowed,
  isGroupAllowedForRole,
  isPathAllowedForRole,
} from "@/lib/rbac";

const GROUP_MODULE_MAP: Record<string, ModuleKey[]> = {
  overview: [],
  admissions: ["admissions"],
  students: ["academics", "sis", "admissions"],
  "parent-portal": [],
  academics: ["academics", "sis", "timetable", "attendance"],
  attendance: ["academics", "attendance"],
  staff: ["staff"],
  "staff-hr": ["staff"],
  examination: ["examinations"],
  finance: ["finance"],
  transport: ["transport"],
  library: ["operations", "library"],
  communication: ["communication"],
  "ai-intelligence": ["ai-intelligence", "reports"],
  birthday: ["birthday"],
  operations: ["operations", "library"],
  reports: ["reports"],
  settings: [],
};

interface DashboardSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onToggle?: () => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

function findActiveGroupId(pathname: string): string | null {
  if (!pathname || pathname === "/") return null;
  if (
    pathname.startsWith("/attendance/settings") ||
    pathname.startsWith("/attendance/devices") ||
    pathname.startsWith("/academics/configuration") ||
    pathname.startsWith("/finance/settings") ||
    pathname.startsWith("/settings")
  ) {
    return "settings";
  }
  if (pathname === "/academics/attendance" || pathname.startsWith("/attendance")) {
    return "attendance";
  }
  if (pathname.startsWith("/admissions")) return "admissions";
  if (pathname.startsWith("/students")) return "students";
  if (pathname.startsWith("/portal")) return "parent-portal";
  if (pathname.startsWith("/academics")) return "academics";
  if (pathname.startsWith("/staff")) return "staff-hr";
  if (pathname.startsWith("/examination")) return "examination";
  if (pathname.startsWith("/finance")) return "finance";
  if (pathname.startsWith("/transport")) return "transport";
  if (pathname.startsWith("/communication")) return "communication";
  if (pathname.startsWith("/ai")) return "ai-intelligence";
  if (pathname.startsWith("/make-pass")) return "gatepass";
  if (pathname.startsWith("/gatepass")) return "gatepass";
  if (pathname.startsWith("/birthday")) return "birthday";
  if (pathname.startsWith("/operations")) return "operations";
  if (pathname.startsWith("/reports")) return "reports";
  if (pathname.startsWith("/settings")) return "settings";
  return null;
}

export const DashboardSidebar: React.FC<DashboardSidebarProps> = ({
  isOpen,
  onClose,
  onToggle,
  isMobileOpen = false,
  onCloseMobile,
}) => {
  const pathname = usePathname();
  const [searchQuery, setSearchQuery] = useState("");

  // Single-active-group accordion: only the active/selected module stays expanded
  const activeRouteGroupId = useMemo(() => findActiveGroupId(pathname), [pathname]);
  const [openGroupId, setOpenGroupId] = useState<string | null>(() =>
    findActiveGroupId(pathname)
  );
  const activeGroupRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const raf = requestAnimationFrame(() => {
      setOpenGroupId(activeRouteGroupId);
    });
    return () => cancelAnimationFrame(raf);
  }, [activeRouteGroupId]);

  React.useEffect(() => {
    if (!activeRouteGroupId) return;
    const t = setTimeout(() => {
      activeGroupRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }, 120);
    return () => clearTimeout(t);
  }, [activeRouteGroupId]);

  // Manage open/closed state for Master Admin dropdown items (all closed by default)
  const [openMasterSubItems, setOpenMasterSubItems] = useState<
    Record<string, boolean>
  >({});

  const [activeSession, setActiveSession] = useState<ReturnType<typeof getActiveAuthSession> | null>(null);
  const [openTicketsBadge, setOpenTicketsBadge] = useState<number>(0);
  const [currentSearch, setCurrentSearch] = useState("");

  const isMasterAdminRoute = pathname.startsWith("/master-admin");

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const raf = requestAnimationFrame(() => {
      setCurrentSearch(window.location.search || "");
    });
    return () => cancelAnimationFrame(raf);
  }, [pathname]);

  React.useEffect(() => {
    const raf = requestAnimationFrame(() => {
      setActiveSession(getActiveAuthSession());
    });
    const handleUpdate = () => {
      setActiveSession(getActiveAuthSession());
    };
    window.addEventListener("schooliq_session_updated", handleUpdate);
    window.addEventListener("schooliq_tenants_updated", handleUpdate);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("schooliq_session_updated", handleUpdate);
      window.removeEventListener("schooliq_tenants_updated", handleUpdate);
    };
  }, []);

  React.useEffect(() => {
    if (!isMasterAdminRoute) return;
    let active = true;
    fetch("/api/master/tickets?status=OPEN", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.success) {
          setOpenTicketsBadge(Number(data.openCount || 0));
        }
      })
      .catch(() => {
        // leave badge empty on error
      });
    return () => {
      active = false;
    };
  }, [isMasterAdminRoute]);

  const schoolEnabledModules = useMemo(
    () => activeSession?.tenant?.enabledModules || [],
    [activeSession]
  );
  const hiddenSidebarGroups = useMemo(
    () => activeSession?.tenant?.systemSettings?.menuVisibility?.hiddenGroups || [],
    [activeSession]
  );
  const activeRole = activeSession?.user?.role;
  const customAllowedModules = activeSession?.user?.assignedScope?.allowedModules;

  const isGroupAllowedForTenant = React.useCallback(
    (groupId: string) => {
      if (!isGroupAllowedForRole(activeRole, groupId, customAllowedModules)) {
        return false;
      }
      if (
        groupId !== "settings" &&
        groupId !== "overview" &&
        hiddenSidebarGroups.includes(groupId)
      ) {
        return false;
      }
      if (activeSession?.userType === "MASTER_ADMIN" && schoolEnabledModules.length === 0) {
        return true;
      }
      const required = GROUP_MODULE_REQUIREMENTS[groupId] || GROUP_MODULE_MAP[groupId];
      if (!required || required.length === 0) return true;
      return required.some((mod) => schoolEnabledModules.includes(mod as ModuleKey));
    },
    [activeRole, activeSession?.userType, schoolEnabledModules, hiddenSidebarGroups, customAllowedModules]
  );

  const toggleMasterSubItem = (id: string, currentlyOpen?: boolean) => {
    setOpenMasterSubItems((prev) => {
      const isOpenNow =
        currentlyOpen !== undefined ? currentlyOpen : Boolean(prev[id]);
      return isOpenNow ? {} : { [id]: true };
    });
  };

  // Toggle group open/close (single-accordion: opening one closes all others)
  const toggleGroup = (groupId: string, currentlyOpen?: boolean) => {
    setOpenGroupId((prev) => {
      const isOpenNow = currentlyOpen !== undefined ? currentlyOpen : prev === groupId;
      return isOpenNow ? null : groupId;
    });
  };

  // Vibrant, bold colorful icon palette for sidebar items
  const VIBRANT_ICON_COLORS = [
    "text-sky-400",
    "text-teal-400",
    "text-emerald-400",
    "text-amber-400",
    "text-violet-400",
    "text-cyan-400",
    "text-rose-400",
    "text-indigo-400",
  ];

  const getIconVibrantColor = (name: string) => {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = (hash * 31 + name.charCodeAt(i)) | 0;
    }
    return VIBRANT_ICON_COLORS[Math.abs(hash) % VIBRANT_ICON_COLORS.length];
  };

  // Safe icon component resolver (supports colored icon badges & bold colorful icons)
  const renderIcon = (
    iconName: string,
    isCutoutActive: boolean,
    iconColorClass?: string
  ) => {
    const IconComponent = resolveLucideIcon(iconName, Circle);
    if (iconColorClass && !isCutoutActive) {
      return (
        <span
          className={cn(
            "inline-flex h-6 w-6 items-center justify-center rounded-lg shrink-0 transition-transform group-hover:scale-110",
            iconColorClass
          )}
        >
          <IconComponent className="h-3.5 w-3.5 shrink-0" strokeWidth={2.4} />
        </span>
      );
    }
    return (
      <IconComponent
        strokeWidth={2.35}
        className={cn(
          "h-4.5 w-4.5 shrink-0 transition-transform duration-150 group-hover:scale-110",
          isCutoutActive
            ? "text-[#083B7E] dark:text-[#2DD4BF]"
            : cn(getIconVibrantColor(iconName), "group-hover:text-white")
        )}
      />
    );
  };

  // Filter items by role & module permissions and search bar
  const filteredGroups = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const tenantModules =
      activeSession?.userType === "MASTER_ADMIN" ? undefined : schoolEnabledModules;

    return SIDEBAR_NAVIGATION.map((group) => {
      const matchingItems = group.items.filter((item) => {
        if (!isPathAllowedForRole(activeRole, activeSession?.userType, item.href, tenantModules, customAllowedModules)) {
          return false;
        }
        if (query && !item.label.toLowerCase().includes(query)) return false;
        return true;
      });
      return {
        ...group,
        items: matchingItems,
      };
    }).filter((group) => group.items.length > 0);
  }, [searchQuery, activeRole, activeSession?.userType, schoolEnabledModules, customAllowedModules]);

  // Master Admin filtered navigation items (respects per-employee allowedMasterModules)
  const filteredMasterItems = useMemo(() => {
    const scopeObj = activeSession?.user?.assignedScope as
      | { allowedMasterModules?: string[] }
      | null
      | undefined;
    const allowedIds = Array.isArray(scopeObj?.allowedMasterModules) && scopeObj.allowedMasterModules.length > 0
      ? scopeObj.allowedMasterModules
      : null;

    const base = allowedIds
      ? MASTER_ADMIN_NAVIGATION.filter((item) => allowedIds.includes(item.id))
      : MASTER_ADMIN_NAVIGATION;

    if (!searchQuery.trim()) return base;
    const query = searchQuery.toLowerCase();
    return base.filter((item) =>
      item.label.toLowerCase().includes(query)
    );
  }, [searchQuery, activeSession?.user?.assignedScope]);

  const handleLinkClick = () => {
    if (onCloseMobile) {
      onCloseMobile();
    }
  };

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-slate-950/70 backdrop-blur-xs lg:hidden animate-in fade-in duration-200"
          aria-hidden="true"
        />
      )}

      {/* Main Sidebar Aside */}
      <aside
        suppressHydrationWarning
        className={cn(
          "fixed top-0 bottom-0 left-0 z-40 flex flex-col",
          "bg-[#051336] dark:bg-[#030917] text-white shadow-2xl lg:shadow-none pb-24 lg:pb-0",
          "transition-all duration-300 ease-in-out select-none",
          // Desktop: expanded (w-64) or collapsed mini icon rail (w-[68px])
          isOpen ? "w-full sm:w-80 lg:w-64" : "w-full sm:w-80 lg:w-[68px]",
          // Mobile drawer slides offscreen when closed; desktop stays docked
          isMobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* Top Header: Logo + Collapse/Expand Button */}
        <div
          className={cn(
            "flex items-center border-b border-white/[0.06]",
            isOpen ? "justify-between px-5 pt-5 pb-3" : "justify-between px-5 pt-5 pb-3 lg:flex-col lg:gap-2 lg:px-2 lg:pt-3.5 lg:pb-3"
          )}
        >
          <Link href="/" onClick={handleLinkClick} className={cn("block", !isOpen && "lg:hidden")}>
            <Image
              src="/schooliq-logo-white.png"
              alt="SchoolIQ"
              width={175}
              height={36}
              className="object-contain"
              priority
            />
          </Link>

          {!isOpen && (
            <Link
              href="/"
              title="SchoolIQ Home"
              className="hidden lg:flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 border border-white/15 text-teal-300 font-black text-xs shadow-xs hover:bg-white/15 transition-colors overflow-hidden"
            >
              {activeSession?.tenant?.branding?.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={
                    resolveMediaSrc(activeSession.tenant.branding.logoUrl) ||
                    activeSession.tenant.branding.logoUrl
                  }
                  alt={activeSession.tenant.name}
                  className="h-7 w-7 rounded-lg object-contain bg-white p-0.5"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src="/schooliq-icon.png"
                  alt="SchoolIQ"
                  className="h-7 w-7 rounded-lg object-contain"
                />
              )}
            </Link>
          )}

          {/* Close button for Mobile and Collapse/Expand button for Desktop */}
          <button
            suppressHydrationWarning
            onClick={() => {
              if (typeof window !== "undefined" && window.innerWidth < 1024) {
                if (onCloseMobile) onCloseMobile();
                onClose();
              } else if (onToggle) {
                onToggle();
              } else {
                onClose();
              }
            }}
            title={isOpen ? "Collapse sidebar to icons" : "Expand sidebar"}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            {isOpen ? (
              <ChevronLeft className="h-4.5 w-4.5 hidden lg:block" />
            ) : (
              <ChevronRight className="h-4.5 w-4.5 hidden lg:block" />
            )}
            <X className="h-4.5 w-4.5 lg:hidden" />
          </button>
        </div>

        {/* Quick Filter Search in Sidebar */}
        <div className={cn("px-4 pt-3 pb-1", !isOpen && "lg:px-2 lg:flex lg:justify-center")}>
          {!isOpen && (
            <button
              type="button"
              onClick={() => onToggle?.()}
              title="Expand sidebar to search"
              className="hidden lg:flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] hover:text-white border border-white/[0.08] cursor-pointer transition-colors"
            >
              <Search className="h-4 w-4" />
            </button>
          )}
          <div
            className={cn(
              "flex items-center gap-2 rounded-xl bg-white/[0.06] px-3 py-1.5 text-xs text-slate-300 border border-white/[0.08] focus-within:border-teal-400/50 transition-all",
              !isOpen && "lg:hidden"
            )}
          >
            <Search className="h-3.5 w-3.5 text-white/85 shrink-0" />
            <input
              type="text"
              placeholder="Search features..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-transparent text-xs text-white placeholder:text-white/75 focus:outline-hidden"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Navigation Groups (Accordion Dropdowns) */}
        <div
          className={cn(
            "navy-scrollbar flex-1 overflow-y-auto overflow-x-hidden min-h-0 pt-3 pb-8 space-y-3",
            isOpen ? "pl-3.5 pr-0" : "pl-3.5 pr-0 lg:pl-2.5 lg:pr-0 lg:space-y-2"
          )}
        >
          {isMasterAdminRoute ? (
            /* =========================================================================
               MASTER ADMIN CONSOLE SIDEBAR (EXACT 10 APPROVED PRIMARY NAVIGATION ITEMS)
               ========================================================================= */
            <div className="space-y-1.5">
              {/* Master Admin Header Pill */}
              <div className={cn("mb-2.5 pr-3.5", !isOpen && "lg:hidden")}>
                <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-gradient-to-r from-blue-900/60 to-indigo-950/80 border border-blue-400/30 text-xs font-bold text-amber-300 shadow-xs">
                  <span className="flex items-center gap-1.5">
                    <Crown className="h-3.5 w-3.5 text-amber-400" />
                    Master Admin Console
                  </span>
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                </div>
              </div>

              {/* The 10 Primary Navigation Items */}
              <div className="space-y-1">
                {filteredMasterItems.map((item) => {
                  const hasSubItems = !!(item.subItems && item.subItems.length > 0);
                  const isSubOpen = Boolean(openMasterSubItems[item.id]);
                  const isActive =
                    item.href === "/master-admin"
                      ? pathname === "/master-admin"
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);
                  const isCutoutActive = isActive && !hasSubItems;

                  return (
                    <div key={item.id} className="space-y-0.5">
                      {!isOpen && (
                        <Link
                          href={item.href}
                          title={item.label}
                          onClick={handleLinkClick}
                          className={cn(
                            "hidden lg:flex mx-auto h-10 w-10 items-center justify-center rounded-xl transition-all",
                            isActive
                              ? "bg-white text-[#083B7E] shadow-md"
                              : "text-[#7B91B0] hover:bg-white/10 hover:text-white"
                          )}
                        >
                          {renderIcon(item.iconName, isActive)}
                        </Link>
                      )}
                      <div
                        onClick={() => {
                          if (hasSubItems) {
                            toggleMasterSubItem(item.id, isSubOpen);
                          }
                        }}
                        className={cn(
                          "group flex items-center justify-between pl-3.5 py-2.5 text-xs transition-all duration-150 select-none cursor-pointer",
                          !isOpen && "lg:hidden",
                          isCutoutActive
                            ? "sidebar-active-cutout pr-4 my-1.5"
                            : isActive
                              ? "mr-3.5 pr-3 rounded-xl bg-white/[0.10] text-white font-bold"
                              : "mr-3.5 pr-3 rounded-xl text-[#94A3B8] font-medium hover:bg-white/[0.08] hover:text-white"
                        )}
                      >
                        <Link
                          href={item.href}
                          onClick={(e) => {
                            if (hasSubItems) {
                              e.stopPropagation();
                              toggleMasterSubItem(item.id, isSubOpen);
                            } else {
                              setOpenMasterSubItems({});
                              handleLinkClick();
                            }
                          }}
                          className="flex items-center gap-2.5 truncate flex-1"
                        >
                          {renderIcon(item.iconName, isCutoutActive)}
                          <span className="truncate">{item.label}</span>
                        </Link>

                        <div className="flex items-center gap-1.5 shrink-0 ml-1">
                          {item.id === "support" && openTicketsBadge > 0 && (
                            <span className="px-1.5 py-0.2 rounded-full bg-red-500/90 text-[10px] font-bold text-white shadow-2xs">
                              {openTicketsBadge}
                            </span>
                          )}
                          {hasSubItems && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleMasterSubItem(item.id, isSubOpen);
                              }}
                              className="p-0.5 hover:text-white text-slate-400 transition-colors"
                            >
                              {isSubOpen ? (
                                <ChevronDown className="h-3.5 w-3.5 text-teal-300" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Dropdown Sub-Items (All Modules from Screenshot) */}
                      {hasSubItems && isSubOpen && (
                        <div
                          className={cn(
                            "pl-3.5 pr-0 py-1 space-y-0.5 border-l border-white/10 ml-4 animate-in slide-in-from-top-1 duration-150",
                            !isOpen && "lg:hidden"
                          )}
                        >
                          {item.subItems!.map((sub) => {
                            const hasModuleQuery = currentSearch.includes("module=");
                            const isSubActive = sub.href.includes("?module=")
                              ? currentSearch.includes(sub.href.split("?")[1])
                              : sub.href === "/master-admin/modules"
                                ? pathname === "/master-admin/modules" && !hasModuleQuery
                                : pathname === sub.href ||
                                  (sub.href === "/master-admin/schools/register" &&
                                    pathname === "/master-admin/register");

                            return (
                              <Link
                                key={sub.label}
                                href={sub.href}
                                onClick={() => {
                                  if (sub.href.includes("?module=")) {
                                    setCurrentSearch(`?${sub.href.split("?")[1]}`);
                                  } else {
                                    setCurrentSearch("");
                                  }
                                  handleLinkClick();
                                }}
                                className={cn(
                                  "flex items-center gap-2.5 pl-3 py-1.5 text-[11.5px] transition-all select-none",
                                  isSubActive
                                    ? "sidebar-active-cutout pr-4 my-1.5"
                                    : "mr-3.5 pr-2.5 rounded-lg font-medium text-slate-300/85 hover:text-white hover:bg-white/[0.06]"
                                )}
                              >
                                {renderIcon(
                                  sub.label.includes("Catalog")
                                    ? "LayoutGrid"
                                    : sub.label.includes("Admissions")
                                      ? "UserPlus"
                                      : sub.label.includes("Academics")
                                        ? "BookOpen"
                                        : sub.label.includes("Staff")
                                          ? "Briefcase"
                                          : sub.label.includes("Examination")
                                            ? "FileCheck2"
                                            : sub.label.includes("Finance")
                                              ? "IndianRupee"
                                              : sub.label.includes("Transport")
                                                ? "Bus"
                                                : sub.label.includes("Communication")
                                                  ? "MessageSquare"
                                                  : sub.label.includes("AI")
                                                    ? "Wand2"
                                                    : sub.label.includes("Gate")
                                                      ? "Ticket"
                                                      : sub.label.includes("Reports")
                                                        ? "BarChart3"
                                                        : sub.label.includes("Settings")
                                                          ? "Settings"
                                                          : sub.label.includes("Register")
                                                            ? "PlusCircle"
                                                            : sub.label.includes("Directory")
                                                              ? "Building2"
                                                              : "Layers",
                                  isSubActive
                                )}
                                <span className="truncate">{sub.label}</span>
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Bottom Multi-School ERP Card (Approved Design from Screenshot) */}
              <div className={cn("pt-3 pr-3.5", !isOpen && "lg:hidden")}>
                <div className="p-3.5 rounded-2xl bg-gradient-to-br from-indigo-950/70 via-blue-950/60 to-slate-900/90 border border-indigo-500/20 shadow-lg relative overflow-hidden">
                  <div className="flex items-center gap-2.5 mb-2">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-cyan-400 via-indigo-500 to-purple-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/30 shrink-0">
                      <Cpu className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-[11px] font-black tracking-wide text-white leading-tight">ANVAYROBO</p>
                      <p className="text-[9.5px] font-medium text-slate-400 leading-tight">Multi-School ERP Platform</p>
                    </div>
                  </div>
                  <div className="space-y-1 text-[10px] text-slate-300 font-medium">
                    <div className="flex items-center gap-1.5 text-teal-300">
                      <Check className="w-3 h-3 text-teal-400 shrink-0" />
                      <span>One Platform, Multiple Schools</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-300">
                      <Check className="w-3 h-3 text-cyan-400 shrink-0" />
                      <span>Modular & Scalable</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-300">
                      <Check className="w-3 h-3 text-indigo-400 shrink-0" />
                      <span>Secure & Role Based Access</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Switch to School ERP View */}
              <div className={cn("pt-1 pr-3.5", !isOpen && "lg:px-0 lg:flex lg:justify-center")}>
                <Link
                  href="/"
                  title="Open School ERP View"
                  onClick={handleLinkClick}
                  className={cn(
                    "flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-slate-300 hover:text-white text-[11px] font-semibold transition-colors border border-white/5",
                    !isOpen && "lg:h-10 lg:w-10 lg:p-0 lg:justify-center"
                  )}
                >
                  <span className="flex items-center gap-2">
                    <School className="h-3.5 w-3.5 text-teal-400 shrink-0" />
                    <span className={cn(!isOpen && "lg:hidden")}>Open School ERP View</span>
                  </span>
                  <ArrowUpRight className={cn("h-3 w-3 text-slate-400", !isOpen && "lg:hidden")} />
                </Link>
              </div>
            </div>
          ) : (
            /* =========================================================================
               SCHOOL ERP WORKSPACE SIDEBAR (TENANT MODULES ONLY — NO MASTER ADMIN)
               ========================================================================= */
            <>
              {/* Active School Dashboard Link */}
              <div>
                <div className="space-y-2">
                  <Link
                    href="/"
                    title="School Dashboard"
                    onClick={handleLinkClick}
                    className={cn(
                      "group flex items-center gap-3 pl-3.5 py-2.5 text-xs transition-all duration-150",
                      pathname === "/"
                        ? isOpen
                          ? "sidebar-active-cutout pr-4 my-1.5"
                          : "sidebar-active-cutout my-1.5 lg:my-0.5 lg:w-full lg:h-10 lg:pl-0 lg:pr-2 lg:justify-center"
                        : isOpen
                          ? "mr-3.5 pr-3.5 rounded-xl font-bold text-white hover:bg-white/10 hover:text-white"
                          : "mr-3.5 pr-3.5 rounded-xl font-bold text-white hover:bg-white/10 hover:text-white lg:mr-0 lg:mx-auto lg:h-10 lg:w-10 lg:p-0 lg:justify-center"
                    )}
                  >
                    <LayoutDashboard
                      className={cn(
                        "h-4.5 w-4.5 shrink-0",
                        pathname === "/"
                          ? "text-[#083B7E] dark:text-[#2DD4BF]"
                          : "text-[#7B91B0] group-hover:text-white"
                      )}
                    />
                    <span className={cn(!isOpen && "lg:hidden")}>School Dashboard</span>
                  </Link>
                </div>
              </div>

              {/* School ERP Modular Groups (Filtered dynamically by School's Assigned Modules) */}
              {filteredGroups
                .filter(
                  (group) =>
                    group.id !== "overview" &&
                    group.id !== "master-admin" &&
                    isGroupAllowedForTenant(group.id)
                )
                .map((group: NavigationGroup) => {
                  const visibleItems =
                    group.id === "birthday"
                      ? group.items.filter((item) =>
                          isBirthdaySubmoduleAllowed(
                            item.href,
                            (activeSession?.tenant?.systemSettings as Record<string, unknown> | null) ||
                              null
                          )
                        )
                      : group.items;
                  if (visibleItems.length === 0) return null;

                  const hasActiveChild =
                    (group.id === "attendance" &&
                      (pathname.startsWith("/attendance") ||
                        pathname === "/academics/attendance") &&
                      !pathname.startsWith("/attendance/settings") &&
                      !pathname.startsWith("/attendance/devices")) ||
                    (group.id === "settings" &&
                      (pathname.startsWith("/settings") ||
                        pathname.startsWith("/attendance/settings") ||
                        pathname.startsWith("/attendance/devices") ||
                        pathname.startsWith("/academics/configuration") ||
                        pathname.startsWith("/finance/settings"))) ||
                    visibleItems.some(
                      (item) =>
                        pathname === item.href ||
                        (item.href === "/admissions/overview" && pathname === "/admissions") ||
                        (item.href === "/attendance" && pathname === "/academics/attendance")
                    );
                  const isGroupOpen = searchQuery
                    ? true
                    : openGroupId === group.id;

                  return (
                    <div
                      key={group.id}
                      ref={hasActiveChild ? activeGroupRef : undefined}
                      className="space-y-1"
                    >
                      {!isOpen && (
                        <div className="hidden lg:block border-t border-white/10 mx-2 my-1.5" />
                      )}
                      <div className={cn("pr-3.5", !isOpen && "lg:hidden")}>
                        <button
                          suppressHydrationWarning
                          onClick={() => toggleGroup(group.id, isGroupOpen)}
                          className={cn(
                            "flex w-full items-center justify-between px-3 py-1.5 rounded-lg text-xs font-extrabold tracking-wider uppercase transition-colors cursor-pointer select-none",
                            hasActiveChild
                              ? "text-[#F59E0B] bg-amber-500/15 border border-amber-400/30 shadow-xs"
                              : "text-white hover:text-amber-300 hover:bg-white/[0.06]"
                          )}
                        >
                          <span className="truncate">{group.title}</span>
                          <ChevronDown
                            className={cn(
                              "h-3.5 w-3.5 transition-transform duration-200 shrink-0 ml-1",
                              isGroupOpen
                                ? "rotate-180 text-[#F59E0B]"
                                : hasActiveChild
                                  ? "rotate-0 text-[#F59E0B]"
                                  : "rotate-0 text-white/85"
                            )}
                          />
                        </button>
                      </div>

                      {(isGroupOpen || !isOpen) && (
                        <div
                          className={cn(
                            "animate-in fade-in duration-150",
                            isOpen && isGroupOpen
                              ? "my-1.5 rounded-l-xl border border-r-0 border-white/15 border-l-2 border-l-[#14B8A6]/80 bg-gradient-to-r from-[#0F52BA]/25 via-[#06B6D4]/20 to-[#14B8A6]/25 divide-y divide-white/[0.12] p-0"
                              : "space-y-0.5 pt-0.5 pl-1",
                            !isOpen && !isGroupOpen && "hidden lg:block",
                            !isOpen && "lg:my-0 lg:border-0 lg:bg-none lg:divide-y-0 lg:p-0 lg:pl-0 lg:space-y-1"
                          )}
                        >
                          {visibleItems.map((item) => {
                            const isActive =
                              pathname === item.href ||
                              (item.href === "/admissions/overview" && pathname === "/admissions") ||
                              (item.href === "/attendance" && pathname === "/academics/attendance");

                            return (
                              <Link
                                key={item.href}
                                href={item.href}
                                title={item.label}
                                onClick={handleLinkClick}
                                className={cn(
                                  "group flex items-center gap-3 pl-3.5 py-2 text-[13px] font-semibold transition-all duration-150",
                                  isActive
                                    ? isOpen
                                      ? "sidebar-active-cutout pr-4 my-0"
                                      : "sidebar-active-cutout my-1.5 lg:my-0.5 lg:w-full lg:h-10 lg:pl-0 lg:pr-2 lg:justify-center"
                                    : isOpen
                                      ? "pr-3 font-medium text-white hover:bg-white/[0.10] hover:text-white"
                                      : "mr-3.5 pr-3 rounded-xl font-medium text-white hover:bg-white/[0.08] hover:text-white lg:mr-0 lg:mx-auto lg:h-10 lg:w-10 lg:p-0 lg:justify-center"
                                )}
                              >
                                {renderIcon(item.iconName, isActive, item.iconColorClass)}
                                <span className={cn("truncate", !isOpen && "lg:hidden")}>
                                  {item.label}
                                </span>
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}

              {/* School SOP Guidebook & Help Desk Links (Always available to every school member) */}
              <div className={cn("pt-3 mt-2 border-t border-white/10 space-y-1", !isOpen && "lg:pt-2")}>
                <Link
                  href="/support/guidebook"
                  title="School SOP Guidebook"
                  onClick={handleLinkClick}
                  className={cn(
                    "group flex items-center gap-3 pl-3.5 py-2 text-[13px] font-semibold transition-all duration-150",
                    pathname === "/support/guidebook"
                      ? isOpen
                        ? "sidebar-active-cutout pr-4 my-1.5"
                        : "sidebar-active-cutout my-1.5 lg:my-0.5 lg:w-full lg:h-10 lg:pl-0 lg:pr-2 lg:justify-center"
                      : isOpen
                        ? "mr-3.5 pr-3 rounded-xl font-medium text-white hover:bg-white/[0.08] hover:text-white"
                        : "mr-3.5 pr-3 rounded-xl font-medium text-white hover:bg-white/[0.08] hover:text-white lg:mr-0 lg:mx-auto lg:h-10 lg:w-10 lg:p-0 lg:justify-center"
                  )}
                >
                  {renderIcon("BookOpen", pathname === "/support/guidebook")}
                  <span className={cn("truncate", !isOpen && "lg:hidden")}>
                    School SOP Guidebook
                  </span>
                </Link>
                <Link
                  href="/support"
                  title="Help & Support Chat"
                  onClick={handleLinkClick}
                  className={cn(
                    "group flex items-center gap-3 pl-3.5 py-2.5 text-xs transition-all duration-150",
                    pathname === "/support"
                      ? isOpen
                        ? "sidebar-active-cutout pr-4 my-1.5"
                        : "sidebar-active-cutout my-1.5 lg:my-0.5 lg:w-full lg:h-10 lg:pl-0 lg:pr-2 lg:justify-center"
                      : isOpen
                        ? "mr-3.5 pr-3 rounded-xl font-semibold text-white hover:bg-white/[0.08] hover:text-white"
                        : "mr-3.5 pr-3 rounded-xl font-semibold text-white hover:bg-white/[0.08] hover:text-white lg:mr-0 lg:mx-auto lg:h-10 lg:w-10 lg:p-0 lg:justify-center"
                  )}
                >
                  <Headphones
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      pathname === "/support"
                        ? "text-[#083B7E] dark:text-[#2DD4BF]"
                        : "text-cyan-400 group-hover:text-white"
                    )}
                  />
                  <span className={cn("truncate", !isOpen && "lg:hidden")}>
                    Help &amp; Support Chat
                  </span>
                </Link>
              </div>
            </>
          )}
        </div>
      </aside>
    </>
  );
};
