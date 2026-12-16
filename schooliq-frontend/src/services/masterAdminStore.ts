"use client";

import {
  SchoolTenant,
  ModuleKey,
  AuthSession,
  SubscriptionPlan,
} from "@/types/masterAdmin";

const STORAGE_KEYS = {
  SCHOOLS: "schooliq_master_schools_cache_v2",
  AUTH_SESSION: "schooliq_active_auth_session_v1",
};

export const getMasterSchools = (): SchoolTenant[] => {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SCHOOLS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const syncSchoolsFromDb = async (): Promise<SchoolTenant[]> => {
  if (typeof window === "undefined") return [];
  try {
    const res = await fetch("/api/master/schools", { cache: "no-store" });
    if (!res.ok) return getMasterSchools();
    const data = await res.json();
    if (data.success && Array.isArray(data.tenants)) {
      interface DbTenantResponse {
        id: string;
        schoolCode: string;
        name: string;
        legalName?: string;
        trustSocietyName?: string;
        affiliationBoard?: "CBSE" | "ICSE" | "IB" | "CAMBRIDGE" | "STATE_BOARD";
        affiliationNo?: string;
        udiseNumber?: string;
        schoolCategory?: string;
        schoolType?: string;
        mediumOfInstruction?: "English" | "Hindi" | "Bilingual";
        campusAddress?: string;
        landmark?: string;
        villageOrSector?: string;
        city?: string;
        district?: string;
        state?: string;
        postalCode?: string;
        latitude?: string;
        longitude?: string;
        totalClassrooms?: number;
        studentCapacity?: number;
        staffCapacity?: number;
        totalBusFleet?: number;
        principalName?: string;
        principalEmail?: string;
        principalPhone?: string;
        chairmanName?: string;
        chairmanContact?: string;
        chiefAccountantName?: string;
        chiefAccountantContact?: string;
        contactEmail: string;
        contactPhone?: string;
        schoolWebsite?: string;
        status?: string;
        plan?: SubscriptionPlan;
        planCode?: string;
        contractValueInr?: number;
        subscriptionStartDate?: string;
        subscriptionEndDate?: string;
        sessionStartMonth?: "April" | "June";
        regType?: string;
        dedicatedTableName?: string;
        createdAt: string;
        logoUrl?: string;
        crestUrl?: string;
        primaryColor?: string;
        secondaryColor?: string;
        tagline?: string;
        subdomain?: string;
        enabledModules?: string[];
        modules?: Array<{ isEnabled?: boolean; module?: { key?: string } }>;
        students?: unknown[];
        memberships?: Array<{
          user?: { id?: string; name?: string; email?: string };
        }>;
        academicSessions?: Array<{ name?: string }>;
        hardwareConfig?: {
          posiflowScannerEnabled?: boolean;
          realtimeFaceEnabled?: boolean;
          realtimeTerminalSerial?: string;
          rfidGateBoomBarrier?: boolean;
          gpsTrackingEnabled?: boolean;
        };
        bankAccount?: {
          accountName?: string;
          bankName?: string;
          accountNumberMasked?: string;
          ifscCode?: string;
          branch?: string;
          upiVpaMasked?: string;
        } | null;
      }

      const dbSchools: SchoolTenant[] = data.tenants.map(
        (t: DbTenantResponse) => {
          const mappedModules: ModuleKey[] = Array.isArray(t.enabledModules)
            ? (t.enabledModules as ModuleKey[])
            : (t.modules || [])
              .filter((m) => m.isEnabled !== false && m.module?.key)
              .map((m) => m.module!.key as ModuleKey);

          const mappedStatus: SchoolTenant["status"] =
            t.status === "ACTIVE"
              ? "Active"
              : t.status === "SUSPENDED"
                ? "Suspended"
                : "Trial";

          const mappedBoard =
            t.affiliationBoard === "CAMBRIDGE"
              ? "Cambridge"
              : t.affiliationBoard === "STATE_BOARD"
                ? "State Board"
                : t.affiliationBoard || "CBSE";

          const mappedPlan: SubscriptionPlan = (() => {
            const p = (t.planCode || t.plan || "").trim().toUpperCase();
            if (p.includes("ENTERPRISE")) return "Enterprise";
            if (p.includes("STARTER") || p.includes("BASIC")) return "Starter";
            if (p.includes("CUSTOM")) return "Custom";
            return "Standard";
          })();

          return {
            id: t.id,
            schoolCode: t.schoolCode,
            name: t.name,
            legalName: t.legalName || t.name,
            trustSocietyName: t.trustSocietyName || undefined,
            board: mappedBoard,
            affiliationNumber: t.affiliationNo || undefined,
            udiseNumber: t.udiseNumber || undefined,
            schoolCategory:
              (t.schoolCategory as SchoolTenant["schoolCategory"]) || "Co-Educational",
            schoolType: (t.schoolType as SchoolTenant["schoolType"]) || "Day School",
            mediumOfInstruction: t.mediumOfInstruction || "English",
            campusAddress: t.campusAddress || "",
            landmark: t.landmark || undefined,
            villageOrSector: t.villageOrSector || undefined,
            city: t.city || "",
            district: t.district || undefined,
            state: t.state || "",
            postalCode: t.postalCode || "",
            latitude: t.latitude || undefined,
            longitude: t.longitude || undefined,
            totalClassrooms: t.totalClassrooms ?? 0,
            studentCapacity: t.studentCapacity ?? 0,
            currentStudentCount: t.students?.length || 0,
            staffCapacity: t.staffCapacity ?? 0,
            currentStaffCount: t.memberships?.length || 0,
            totalBusFleet: t.totalBusFleet ?? 0,
            principalName:
              t.principalName || t.memberships?.[0]?.user?.name || "Principal",
            principalEmail:
              t.principalEmail || t.memberships?.[0]?.user?.email || t.contactEmail,
            principalPhone: t.principalPhone || t.contactPhone || "",
            chairmanName: t.chairmanName || undefined,
            chairmanContact: t.chairmanContact || undefined,
            chiefAccountantName: t.chiefAccountantName || undefined,
            chiefAccountantContact: t.chiefAccountantContact || undefined,
            contactEmail: t.contactEmail,
            contactPhone: t.contactPhone || "",
            schoolWebsite: t.schoolWebsite || undefined,
            status: mappedStatus,
            plan: mappedPlan,
            academicSession: t.academicSessions?.[0]?.name || "2026-2027",
            sessionStartMonth: t.sessionStartMonth || ("April" as const),
            regType: t.regType || undefined,
            subscriptionStartDate:
              t.subscriptionStartDate || t.createdAt.split("T")[0],
            subscriptionEndDate: t.subscriptionEndDate || "",
            contractValueInr: t.contractValueInr ?? 0,
            dedicatedTableName: t.dedicatedTableName || undefined,
            enabledModules: mappedModules,
            hardwareEntitlements: {
              posiflowScannerEnabled: Boolean(
                t.hardwareConfig?.posiflowScannerEnabled
              ),
              realtimeBiometricsEnabled: Boolean(
                t.hardwareConfig?.realtimeFaceEnabled
              ),
              realtimeTerminalSerial:
                t.hardwareConfig?.realtimeTerminalSerial || undefined,
              rfidGateBoomBarrier: Boolean(
                t.hardwareConfig?.rfidGateBoomBarrier
              ),
              gpsTrackingEnabled: Boolean(
                t.hardwareConfig?.gpsTrackingEnabled
              ),
            },
            bankDetails: t.bankAccount
              ? {
                  accountName: t.bankAccount.accountName || "",
                  bankName: t.bankAccount.bankName || "",
                  accountNumber: t.bankAccount.accountNumberMasked || "",
                  ifscCode: t.bankAccount.ifscCode || "",
                  branch: t.bankAccount.branch || "",
                  upiVpa: t.bankAccount.upiVpaMasked || undefined,
                }
              : undefined,
            branding: {
              logoUrl: t.logoUrl || undefined,
              crestUrl: t.crestUrl || undefined,
              primaryColor: t.primaryColor || "#051336",
              secondaryColor: t.secondaryColor || "#00BFA6",
              tagline: t.tagline || undefined,
              subdomain: t.subdomain || undefined,
            },
            adminUserId: t.memberships?.[0]?.user?.id,
            adminUsername: t.memberships?.[0]?.user?.email || t.contactEmail,
            adminPasswordPreview: "",
            createdAt: t.createdAt.split("T")[0],
          };
        }
      );

      localStorage.setItem(STORAGE_KEYS.SCHOOLS, JSON.stringify(dbSchools));
      window.dispatchEvent(new CustomEvent("schooliq_tenants_updated"));
      return dbSchools;
    }
  } catch (err) {
    console.warn("Could not sync schools from DB:", err);
  }
  return getMasterSchools();
};

export const updateSchoolModulesRemote = async (
  schoolId: string,
  modules: ModuleKey[]
): Promise<{ success: boolean; error?: string }> => {
  try {
    const res = await fetch(
      `/api/master/schools/${encodeURIComponent(schoolId)}/modules`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabledModules: modules }),
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      return {
        success: false,
        error:
          data?.message || data?.error || "Failed to update modules in database.",
      };
    }
    await syncSchoolsFromDb();
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "Network error while saving modules.",
    };
  }
};

export const updateSchoolProfileRemote = async (
  schoolId: string,
  payload: {
    status?: SchoolTenant["status"];
    name?: string;
    city?: string;
    state?: string;
    logoUrl?: string;
    primaryColor?: string;
    secondaryColor?: string;
    tagline?: string;
    subdomain?: string;
  }
): Promise<{ success: boolean; error?: string }> => {
  try {
    const res = await fetch(
      `/api/master/schools/${encodeURIComponent(schoolId)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      return {
        success: false,
        error:
          data?.message || data?.error || "Failed to update school in database.",
      };
    }
    await syncSchoolsFromDb();
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "Network error while updating school.",
    };
  }
};

export const getActiveAuthSession = (): AuthSession => {
  if (typeof window === "undefined") {
    return {
      isAuthenticated: false,
      userType: "GUEST",
    };
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEYS.AUTH_SESSION);
    if (raw) {
      const parsed = JSON.parse(raw) as AuthSession;
      if (parsed?.isAuthenticated && parsed.userType !== "GUEST") {
        return parsed;
      }
    }
  } catch {
    // ignore malformed storage
  }

  return {
    isAuthenticated: false,
    userType: "GUEST",
  };
};

export const setActiveSchoolTenant = (school: SchoolTenant) => {
  if (typeof window === "undefined") return;
  const currentSession = getActiveAuthSession();
  if (
    !currentSession.isAuthenticated ||
    currentSession.userType !== "MASTER_ADMIN"
  ) {
    return;
  }
  const updated: AuthSession = {
    ...currentSession,
    tenant: school,
  };
  localStorage.setItem(STORAGE_KEYS.AUTH_SESSION, JSON.stringify(updated));
  window.dispatchEvent(
    new CustomEvent("schooliq_session_updated", { detail: updated })
  );
};

export const setActiveAuthSession = (session: AuthSession) => {
  if (typeof window === "undefined") return;
  try {
    const sanitized: AuthSession = {
      isAuthenticated: session.isAuthenticated,
      userType: session.userType,
      tenant: session.tenant,
      user: session.user,
    };
    localStorage.setItem(STORAGE_KEYS.AUTH_SESSION, JSON.stringify(sanitized));
    window.dispatchEvent(
      new CustomEvent("schooliq_session_updated", { detail: sanitized })
    );
  } catch (e) {
    console.warn("Session save error:", e);
  }
};

export const syncAuthSessionFromServer =
  async (): Promise<AuthSession | null> => {
    if (typeof window === "undefined") return null;
    try {
      const res = await fetch("/api/auth/me", {
        method: "GET",
        cache: "no-store",
      });

      if (!res.ok) {
        localStorage.removeItem(STORAGE_KEYS.AUTH_SESSION);
        window.dispatchEvent(
          new CustomEvent("schooliq_session_updated", {
            detail: { isAuthenticated: false, userType: "GUEST" },
          })
        );
        return null;
      }

      const data = await res.json();
      if (!data?.success || !data.user) {
        return null;
      }

      const synced: AuthSession = {
        isAuthenticated: true,
        userType: data.userType,
        user: data.user,
        tenant: data.tenant
          ? {
            id: data.tenant.id,
            schoolCode: data.tenant.schoolCode,
            name: data.tenant.name,
            board: data.tenant.affiliationBoard || "CBSE",
            schoolCategory: "Co-Educational",
            schoolType: "Day School",
            mediumOfInstruction: "English",
            campusAddress: "",
            city: data.tenant.city || "",
            state: data.tenant.state || "",
            postalCode: "",
            totalClassrooms: 0,
            studentCapacity: 0,
            currentStudentCount: 0,
            staffCapacity: 0,
            currentStaffCount: 0,
            principalName: data.user.name,
            principalEmail: data.user.email,
            principalPhone: "",
            contactEmail: data.user.email,
            contactPhone: "",
            status: "Active",
            plan: "Standard",
            academicSession: data.academicSession || "2026-2027",
            sessionStartMonth: data.tenant.sessionStartMonth || "April",
            subscriptionStartDate: "",
            subscriptionEndDate: "",
            enabledModules: (data.tenant.enabledModules || []) as ModuleKey[],
            hardwareEntitlements: {
              posiflowScannerEnabled: false,
              realtimeBiometricsEnabled: false,
              rfidGateBoomBarrier: false,
              gpsTrackingEnabled: false,
            },
            branding: {
              logoUrl: data.tenant.logoUrl || undefined,
              crestUrl: data.tenant.crestUrl || undefined,
              primaryColor: data.tenant.primaryColor || "#081B4B",
              secondaryColor: data.tenant.secondaryColor || "#00BFA6",
              tagline: data.tenant.tagline || undefined,
            },
            systemSettings: data.tenant.systemSettings || null,
            adminUsername: data.user.email,
            adminPasswordPreview: "",
            createdAt: "",
          }
          : undefined,
      };

      setActiveAuthSession(synced);
      return synced;
    } catch {
      return null;
    }
  };

export const logoutAuthSession = async () => {
  if (typeof window !== "undefined") {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore network error on client cleanup
    }
    localStorage.removeItem(STORAGE_KEYS.AUTH_SESSION);
    window.dispatchEvent(
      new CustomEvent("schooliq_session_updated", {
        detail: { isAuthenticated: false, userType: "GUEST" },
      })
    );
  }
};
