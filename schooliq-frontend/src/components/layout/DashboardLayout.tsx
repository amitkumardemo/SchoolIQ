"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ShieldAlert, Building2, ExternalLink } from "lucide-react";
import { DashboardSidebar } from "./DashboardSidebar";
import { DashboardTopbar } from "./DashboardTopbar";
import { MobileBottomNav } from "./MobileBottomNav";
import { DynamicTabBranding } from "./DynamicTabBranding";
import { GooeyLoader } from "@/components/ui/GooeyLoader";
import { cn } from "@/lib/utils";
import {
  getActiveAuthSession,
  getMasterSchools,
  syncAuthSessionFromServer,
} from "@/services/masterAdminStore";
import { AuthSession, SchoolTenant } from "@/types/masterAdmin";
import { getRoleLabel, isPathAllowedForRole } from "@/lib/rbac";

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({ children }) => {
  const router = useRouter();
  const pathname = usePathname();
  // Desktop sidebar open state (default: open)
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  // Mobile drawer open state
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  // Verified role access state
  const [isAuthorized, setIsAuthorized] = useState(true);
  const [verifiedRole, setVerifiedRole] = useState<string | null>(null);
  const [activeSession, setActiveSession] = useState<AuthSession | null>(null);
  const [targetSchool, setTargetSchool] = useState<SchoolTenant | null>(null);
  const [isRouteLoading, setIsRouteLoading] = useState(false);
  const prevPathRef = useRef<string | null>(null);

  useEffect(() => {
    if (prevPathRef.current === null) {
      prevPathRef.current = pathname;
      return;
    }
    if (prevPathRef.current !== pathname) {
      prevPathRef.current = pathname;
      setIsRouteLoading(true);
      const t = setTimeout(() => setIsRouteLoading(false), 500);
      return () => clearTimeout(t);
    }
  }, [pathname]);

  // Authoritatively verify session cookie with backend /api/auth/me on mount
  useEffect(() => {
    let active = true;
    const verify = async () => {
      const session = await syncAuthSessionFromServer();
      if (!active) return;
      if (!session || !session.isAuthenticated) {
        const isMaster = pathname.startsWith("/master-admin");
        router.replace(isMaster ? "/master-admin/login" : "/");
        return;
      }
      setActiveSession(session);
      const schools = getMasterSchools();
      setTargetSchool(session.tenant || schools[0] || null);
      const role = session.user?.role || null;
      const enabledModules = session.tenant?.enabledModules || null;
      const customAllowedModules = session.user?.assignedScope?.allowedModules || null;
      setVerifiedRole(role);
      setIsAuthorized(
        isPathAllowedForRole(
          role,
          session.userType,
          pathname,
          enabledModules,
          customAllowedModules,
          (session.tenant?.systemSettings as Record<string, unknown> | null) || null
        )
      );
    };
    void verify();
    const onSessionUpdate = () => {
      if (!active) return;
      const latest = getActiveAuthSession();
      if (latest?.isAuthenticated) {
        setActiveSession(latest);
        setTargetSchool(latest.tenant || null);
      }
    };
    window.addEventListener("schooliq_session_updated", onSessionUpdate);
    return () => {
      active = false;
      window.removeEventListener("schooliq_session_updated", onSessionUpdate);
    };
  }, [pathname, router]);

  // Combined toggle handler
  const handleToggleSidebar = () => {
    // If mobile screen, toggle mobile drawer
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setIsMobileOpen((prev) => !prev);
    } else {
      // Desktop: toggle desktop sidebar open/closed
      setIsSidebarOpen((prev) => !prev);
    }
  };

  const handleCloseSidebar = () => {
    setIsSidebarOpen(false);
    setIsMobileOpen(false);
  };

  const handleCloseMobile = () => {
    setIsMobileOpen(false);
  };

  return (
    <div className="min-h-screen bg-[var(--app-canvas)] flex font-sans antialiased text-[var(--app-text)]">
      <DynamicTabBranding
        schoolCode={
          activeSession?.userType === "SCHOOL_USER"
            ? activeSession.tenant?.schoolCode
            : undefined
        }
        schoolName={
          activeSession?.userType === "SCHOOL_USER"
            ? activeSession.tenant?.name
            : undefined
        }
        logoUrl={
          activeSession?.userType === "SCHOOL_USER"
            ? activeSession.tenant?.branding?.logoUrl
            : undefined
        }
        crestUrl={
          activeSession?.userType === "SCHOOL_USER"
            ? activeSession.tenant?.branding?.crestUrl
            : undefined
        }
        primaryColor={
          activeSession?.userType === "SCHOOL_USER"
            ? activeSession.tenant?.branding?.primaryColor
            : undefined
        }
      />

      {/* Left Sidebar */}
      <div className="print:hidden">
        <DashboardSidebar
          isOpen={isSidebarOpen}
          onClose={handleCloseSidebar}
          onToggle={handleToggleSidebar}
          isMobileOpen={isMobileOpen}
          onCloseMobile={handleCloseMobile}
        />
      </div>

      {/* Main Content Area */}
      <div
        className={cn(
          "flex flex-col flex-1 min-w-0 min-h-screen pt-16 overflow-x-clip transition-all duration-300 ease-in-out print:pt-0 print:pl-0",
          // Adapts padding based on desktop sidebar expanded (256px) vs mini icon rail (68px)
          isSidebarOpen ? "lg:pl-64" : "lg:pl-[68px]"
        )}
      >
        {/* Fixed App-Style Topbar with working Hamburger toggle */}
        <div className="print:hidden">
          <DashboardTopbar
            onToggleSidebar={handleToggleSidebar}
            isSidebarOpen={isSidebarOpen}
          />
        </div>

        {/* Dashboard Main View */}
        <main className="light-scrollbar flex-1 p-4 pb-20 sm:p-5 md:pb-6 lg:p-6 max-w-[1600px] w-full mx-auto print:p-0 print:max-w-none">
          {!pathname.startsWith("/master-admin") &&
            activeSession?.userType === "MASTER_ADMIN" &&
            isAuthorized && (
              <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-amber-950 shadow-2xs print:hidden">
                <div className="flex items-start sm:items-center gap-2.5">
                  <Building2 className="h-4 w-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
                  <p className="leading-relaxed">
                    <strong>Platform Super Admin Preview:</strong> School data is strictly tenant-isolated. Sign in through a School Portal to create or manage live records for a specific school.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href="/master-admin/credentials"
                    className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-white px-3 py-1.5 font-semibold text-amber-900 hover:bg-amber-100/70 transition-colors"
                  >
                    School Logins
                  </Link>
                  {targetSchool?.schoolCode && (
                    <Link
                      href={`/portal/${encodeURIComponent(targetSchool.schoolCode)}`}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#081B4B] px-3 py-1.5 font-semibold text-white hover:bg-[#0f2766] transition-colors"
                    >
                      <span>Open {targetSchool.schoolCode} Portal</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                </div>
              </div>
            )}
          {isRouteLoading && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/75 dark:bg-[#0B1222]/80 backdrop-blur-xs">
              <GooeyLoader size="md" label="Loading..." />
            </div>
          )}
          {isAuthorized ? (
            <div key={pathname} className="mac-page-enter">
              {children}
            </div>
          ) : (
            <div className="max-w-lg mx-auto mt-14 rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 p-7 text-center shadow-sm space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Access Restricted</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Your current role ({getRoleLabel(verifiedRole)}) does not have permission to view{" "}
                <span className="font-mono text-slate-700 dark:text-slate-300">{pathname}</span>.
              </p>
              <div className="pt-2">
                <Link
                  href="/"
                  className="inline-flex items-center justify-center rounded-xl bg-[#081B4B] px-4 py-2 text-xs font-bold text-white hover:bg-[#0f2766]"
                >
                  Return to My Workspace
                </Link>
              </div>
            </div>
          )}
        </main>
      </div>
      <div className="print:hidden">
        <MobileBottomNav onOpenMenu={handleToggleSidebar} />
      </div>
    </div>
  );
};
