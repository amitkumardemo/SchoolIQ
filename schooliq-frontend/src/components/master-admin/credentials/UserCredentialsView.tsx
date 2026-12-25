"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  KeyRound,
  Shield,
  Search,
  Plus,
  Copy,
  RotateCcw,
  Building2,
  Lock,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { getAppBaseUrl } from "@/lib/utils";
import { MASTER_ADMIN_NAVIGATION } from "@/data/navigation";

interface MasterDirectoryUser {
  membershipId: string;
  userId: string;
  fullName: string;
  email: string;
  emailVerified: boolean;
  role: string;
  designation?: string | null;
  scope: "INTERNAL_ORG" | "SCHOOL_ROLE";
  isActive: boolean;
  tenantId: string | null;
  tenantCode: string;
  tenantName: string;
  createdAt: string;
}

interface RolePreset {
  name: string;
  modules: string[];
  builtIn?: boolean;
}

const ROLE_PRESETS_STORAGE_KEY = "schooliq_master_role_presets_v1";

const DEFAULT_ROLE_PRESETS: RolePreset[] = [
  {
    name: "Super Admin",
    modules: MASTER_ADMIN_NAVIGATION.map((m) => m.id),
    builtIn: true,
  },
  {
    name: "Support Lead",
    modules: ["dashboard", "schools", "support"],
    builtIn: true,
  },
  {
    name: "Onboarding Executive",
    modules: ["dashboard", "schools", "allocation", "templates"],
    builtIn: true,
  },
  {
    name: "Sales Manager",
    modules: ["dashboard", "schools", "plans", "analytics"],
    builtIn: true,
  },
];

function loadSavedRolePresets(): RolePreset[] {
  if (typeof window === "undefined") return DEFAULT_ROLE_PRESETS;
  try {
    const raw = window.localStorage.getItem(ROLE_PRESETS_STORAGE_KEY);
    if (!raw) return DEFAULT_ROLE_PRESETS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_ROLE_PRESETS;
    return parsed;
  } catch {
    return DEFAULT_ROLE_PRESETS;
  }
}

export const UserCredentialsView: React.FC = () => {
  const [users, setUsers] = useState<MasterDirectoryUser[]>([]);
  const [summary, setSummary] = useState({
    totalUsers: 0,
    internalCount: 0,
    schoolMembershipsCount: 0,
  });
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Inline Create Employee State (Internal Master Admin Team ONLY)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [rolePresets, setRolePresets] = useState<RolePreset[]>(DEFAULT_ROLE_PRESETS);
  const [newDesignation, setNewDesignation] = useState("Support Lead");
  const [newAllowedMasterModules, setNewAllowedMasterModules] = useState<string[]>([
    "dashboard",
    "schools",
    "support",
  ]);
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [customRoleName, setCustomRoleName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  // Reset Password Modal State
  const [resetTarget, setResetTarget] = useState<MasterDirectoryUser | null>(
    null
  );
  const [resetPwdValue, setResetPwdValue] = useState("");
  const [showResetPwd, setShowResetPwd] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setRolePresets(loadSavedRolePresets());
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const persistRolePresets = (next: RolePreset[]) => {
    setRolePresets(next);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(ROLE_PRESETS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
    }
  };

  const loadDirectory = useCallback(async () => {
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "25",
        scope: "INTERNAL_ORG",
      });
      if (searchQuery.trim()) {
        params.set("search", searchQuery.trim());
      }

      const usersRes = await fetch(`/api/master/users?${params.toString()}`, {
        cache: "no-store",
      });

      const data = await usersRes.json().catch(() => null);
      if (!usersRes.ok || !data?.success) {
        setErrorMsg(
          data?.message ||
            data?.error ||
            `Failed to load user directory (HTTP ${usersRes.status}).`
        );
        return;
      }

      setUsers(data.items || []);
      setTotal(Number(data.total || 0));
      setTotalPages(Math.max(1, Number(data.totalPages || 1)));
      if (data.summary) setSummary(data.summary);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Network error loading PostgreSQL user directory."
      );
    } finally {
      setLoading(false);
    }
  }, [page, searchQuery]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadDirectory();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadDirectory]);

  const handleCopyPortalLink = (u: MasterDirectoryUser) => {
    const portalPath =
      u.tenantCode && u.tenantCode !== "ANVAYROBO"
        ? `/portal/${encodeURIComponent(u.tenantCode)}`
        : "/master-admin/login";
    const text = `Institution: ${u.tenantName} (${u.tenantCode})\nName: ${u.fullName}\nRole: ${u.role}\nEmail: ${u.email}\nPortal: ${getAppBaseUrl()}${portalPath}`;
    navigator.clipboard.writeText(text);
    setCopiedId(u.membershipId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError("");

    if (!newName.trim() || !newEmail.trim() || newPassword.trim().length < 8) {
      setCreateError(
        "Full Name, Email, and Password (min 8 chars) are required."
      );
      return;
    }
    if (newAllowedMasterModules.length === 0) {
      setCreateError("Please assign at least one Master Admin module.");
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/master/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          email: newEmail.trim().toLowerCase(),
          password: newPassword.trim(),
          role: "PLATFORM_SUPER_ADMIN",
          designation: newDesignation.trim() || "Platform Employee",
          tenantId: null,
          allowedMasterModules: newAllowedMasterModules,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setCreateError(
          data?.message || data?.error || "Failed to create employee account."
        );
        return;
      }

      setIsCreateModalOpen(false);
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      setStatusBanner(
        `Employee "${data.user.email}" created with role "${newDesignation.trim() || "Platform Employee"}".`
      );
      await loadDirectory();
    } catch {
      setCreateError("Network error while creating employee account.");
    } finally {
      setCreating(false);
    }
  };

  const handleSaveReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget || resetPwdValue.trim().length < 8) return;
    setResetting(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/master/users/${encodeURIComponent(resetTarget.userId)}/reset-password`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ newPassword: resetPwdValue.trim() }),
        }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.message || data?.error || "Failed to reset password.");
        return;
      }
      setStatusBanner(
        `Password updated cleanly (bcrypt hashed in DB) for ${resetTarget.email}.`
      );
      setResetTarget(null);
      setResetPwdValue("");
    } catch {
      setErrorMsg("Network error while updating password.");
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-5 pb-16">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <Link
              href="/master-admin"
              className="text-xs font-bold text-blue-600 hover:text-blue-800 transition-colors"
            >
              &larr; Back to Master Console
            </Link>
            <span className="text-slate-300">/</span>
            <span className="text-xs font-semibold text-slate-500">
              PostgreSQL Identity Directory
            </span>
          </div>
          <h1 className="text-lg font-bold text-slate-900 mt-1 flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-blue-600" />
            <span>User &amp; Role Management</span>
          </h1>
          <p className="text-xs text-slate-500">
            Live paginated accounts in Neon PostgreSQL (password hashes are never exposed via API).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setLoading(true);
              void loadDirectory();
            }}
            className="text-xs h-8"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            size="sm"
            onClick={() => setIsCreateModalOpen(true)}
            className="text-xs h-8 bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-xs"
          >
            <Plus className="w-3.5 h-3.5 mr-1" />
            Create User Account
          </Button>
        </div>
      </div>

      {/* Live Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="p-4 border border-slate-200/80 bg-white flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold text-slate-400 uppercase">
              Total DB Users
            </div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">
              {summary.totalUsers}
            </div>
          </div>
          <Shield className="w-5 h-5 text-blue-600" />
        </Card>
        <Card className="p-4 border border-slate-200/80 bg-white flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold text-slate-400 uppercase">
              Internal Platform Admins
            </div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">
              {summary.internalCount}
            </div>
          </div>
          <Lock className="w-5 h-5 text-purple-600" />
        </Card>
        <Card className="p-4 border border-slate-200/80 bg-white flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold text-slate-400 uppercase">
              Platform Roles
            </div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">
              {rolePresets.length}
            </div>
          </div>
          <Building2 className="w-5 h-5 text-teal-600" />
        </Card>
      </div>

      {statusBanner && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{statusBanner}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setLoading(true);
              void loadDirectory();
            }}
            className="text-xs h-7 border-rose-300 text-rose-700"
          >
            Retry
          </Button>
        </div>
      )}

      {/* Inline Create Employee Card (No Popup Modal) */}
      {isCreateModalOpen && (
        <Card className="border border-blue-200 bg-white dark:bg-[#0F172A] rounded-2xl p-5 shadow-sm animate-in fade-in">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-blue-600" /> Add Platform Employee / Create Role
            </h3>
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(false)}
              className="no-btn-anim rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleCreateUser} className="space-y-4">
            {createError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                {createError}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Employee full name"
                  className="w-full px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl dark:bg-[#0B1120] dark:border-slate-700"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Login Email <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="employee@anvayrobo.com"
                  className="w-full px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl dark:bg-[#0B1120] dark:border-slate-700"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Password (min 8 chars) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full pl-3 pr-9 py-2 text-xs font-semibold border border-slate-200 rounded-xl dark:bg-[#0B1120] dark:border-slate-700"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="no-btn-anim absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-blue-600"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Platform Role
                </label>
                <select
                  value={newDesignation}
                  onChange={(e) => {
                    const selectedName = e.target.value;
                    setNewDesignation(selectedName);
                    const matched = rolePresets.find((r) => r.name === selectedName);
                    if (matched) {
                      setNewAllowedMasterModules([...matched.modules]);
                    }
                  }}
                  className="w-full px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-white dark:bg-[#0B1120] dark:border-slate-700"
                >
                  {rolePresets.map((r) => (
                    <option key={r.name} value={r.name}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/40 dark:bg-indigo-500/10 dark:border-indigo-500/30 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                    Roles:
                  </span>
                  {rolePresets.map((rp) => (
                    <div
                      key={rp.name}
                      className={`inline-flex items-center gap-1 rounded-full text-[11px] font-bold border transition ${
                        newDesignation === rp.name
                          ? "bg-blue-600 text-white border-blue-600"
                          : "bg-white text-slate-700 border-slate-200 hover:border-blue-300"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setNewDesignation(rp.name);
                          setNewAllowedMasterModules([...rp.modules]);
                        }}
                        className="no-btn-anim px-2.5 py-1"
                      >
                        {rp.name}
                      </button>
                      {!rp.builtIn && (
                        <button
                          type="button"
                          onClick={() => {
                            const updated = rolePresets.filter((x) => x.name !== rp.name);
                            persistRolePresets(updated);
                            if (newDesignation === rp.name && updated[0]) {
                              setNewDesignation(updated[0].name);
                              setNewAllowedMasterModules([...updated[0].modules]);
                            }
                          }}
                          className="no-btn-anim pr-2 opacity-75 hover:opacity-100"
                          aria-label={`Delete ${rp.name} role`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={customRoleName}
                    onChange={(e) => setCustomRoleName(e.target.value)}
                    placeholder="New role name..."
                    className="px-2.5 py-1 text-xs border border-slate-200 rounded-lg bg-white dark:bg-[#0B1120] dark:border-slate-700"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const name = customRoleName.trim();
                      if (!name) return;
                      const next = rolePresets.some(
                        (x) => x.name.toLowerCase() === name.toLowerCase()
                      )
                        ? rolePresets.map((x) =>
                            x.name.toLowerCase() === name.toLowerCase()
                              ? { ...x, name, modules: [...newAllowedMasterModules] }
                              : x
                          )
                        : [...rolePresets, { name, modules: [...newAllowedMasterModules] }];
                      persistRolePresets(next);
                      setNewDesignation(name);
                      setCustomRoleName("");
                    }}
                    className="no-btn-anim px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700"
                  >
                    + Create Role
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Allowed Modules ({newAllowedMasterModules.length}/{MASTER_ADMIN_NAVIGATION.length})
                  </label>
                  <div className="flex gap-2 text-[10px] font-bold">
                    <button
                      type="button"
                      onClick={() => setNewAllowedMasterModules(MASTER_ADMIN_NAVIGATION.map((m) => m.id))}
                      className="text-blue-600 hover:underline"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewAllowedMasterModules([])}
                      className="text-rose-500 hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                  {MASTER_ADMIN_NAVIGATION.map((mod) => {
                    const checked = newAllowedMasterModules.includes(mod.id);
                    return (
                      <label
                        key={mod.id}
                        className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-[11px] font-semibold cursor-pointer ${
                          checked
                            ? "bg-white border-blue-400 text-blue-900 shadow-2xs"
                            : "bg-white/60 border-slate-200 text-slate-600"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setNewAllowedMasterModules((prev) =>
                              prev.includes(mod.id)
                                ? prev.filter((id) => id !== mod.id)
                                : [...prev, mod.id]
                            )
                          }
                          className="h-3.5 w-3.5 accent-blue-600 shrink-0"
                        />
                        <span className="truncate">{mod.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsCreateModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={creating}
                className="bg-blue-600 text-white font-bold"
              >
                {creating ? "Creating..." : "Create Employee"}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Search */}
      <Card className="p-3 border border-slate-200/80 bg-white flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search platform team by name or email..."
            value={searchQuery}
            onChange={(e) => {
              setPage(1);
              setSearchQuery(e.target.value);
            }}
            className="w-full pl-9 pr-4 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
          />
        </div>
        <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-3 py-1.5 rounded-lg whitespace-nowrap">
          Master Admin Team Only
        </span>
      </Card>

      {/* Users Table */}
      <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-bold text-[10px]">
              <tr>
                <th className="py-3 px-4">User &amp; Email</th>
                <th className="py-3 px-4">Tenant Organization</th>
                <th className="py-3 px-4">Role Scope</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    Loading user directory from Neon DB...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    No user accounts found in database matching your filters.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr
                    key={u.membershipId}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{u.fullName}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {u.email}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800">
                        {u.tenantName}
                      </div>
                      <span className="font-mono text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded border border-blue-200/50">
                        {u.tenantCode}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {u.designation || u.role}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          u.isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {u.isActive ? "Active" : "Disabled"}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleCopyPortalLink(u)}
                          className="text-xs h-7 px-2"
                          title="Copy Portal Details"
                        >
                          <Copy className="w-3 h-3 mr-1" />
                          {copiedId === u.membershipId ? "Copied" : "Copy Info"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setResetTarget(u);
                            setResetPwdValue("");
                          }}
                          className="text-xs h-7 px-2 text-amber-700 border-amber-200 hover:bg-amber-50"
                        >
                          <RotateCcw className="w-3 h-3 mr-1" />
                          Reset Password
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
          <span>
            Page {page} of {totalPages} ({total} total memberships)
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="text-xs h-7.5"
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="text-xs h-7.5"
            >
              Next
            </Button>
          </div>
        </div>
      </div>

      {/* Reset Password Modal */}
      <Modal
        isOpen={!!resetTarget}
        onClose={() => setResetTarget(null)}
        title={`Reset Password (${resetTarget?.email || ""})`}
        size="sm"
      >
        <form onSubmit={handleSaveReset} className="p-6 space-y-4">
          <p className="text-xs text-slate-500">
            Enter a new password (min 8 characters). It will be bcrypt-hashed in PostgreSQL and logged in the Audit Stream.
          </p>
          <div className="relative">
            <input
              type={showResetPwd ? "text" : "password"}
              required
              minLength={8}
              placeholder="New temporary password"
              value={resetPwdValue}
              onChange={(e) => setResetPwdValue(e.target.value)}
              className="w-full pl-3 pr-9 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <button
              type="button"
              onClick={() => setShowResetPwd((p) => !p)}
              className="no-btn-anim absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-blue-600"
              aria-label={showResetPwd ? "Hide password" : "Show password"}
            >
              {showResetPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setResetTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={resetting || resetPwdValue.trim().length < 8}
              className="bg-amber-600 text-white font-bold"
            >
              {resetting ? "Updating..." : "Confirm Password Reset"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
