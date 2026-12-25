"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  UserPlus,
  Users,
  ShieldCheck,
  Loader2,
  AlertCircle,
  CheckCircle2,
  UserCheck,
  UserX,
  RefreshCw,
  Copy,
  Link2,
  SlidersHorizontal,
  Sparkles,
  X,
  Eye,
  EyeOff,
} from "lucide-react";
import { getActiveAuthSession } from "@/services/masterAdminStore";
import {
  AVAILABLE_ASSIGNABLE_MODULES,
  getRoleLabel,
  getRolePolicy,
  normalizeRole,
} from "@/lib/rbac";
import { getAppBaseUrl } from "@/lib/utils";
import { useToast } from "@/components/ui/Toast";

interface SchoolUserRecord {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  role: string;
  designation: string | null;
  assignedScope?: {
    allowedModules?: string[];
    modules?: string[];
    [key: string]: unknown;
  } | null;
  isActive: boolean;
  createdAt: string;
}

const ASSIGNABLE_ROLES = [
  { value: "TEACHER", label: "Teacher / Faculty" },
  { value: "FEE_ACCOUNTANT", label: "Fee Cashier & Accountant" },
  { value: "VICE_PRINCIPAL", label: "Vice Principal" },
  { value: "TRANSPORT_MANAGER", label: "Transport Manager (Fleet Head)" },
  { value: "DRIVER", label: "Bus Driver" },
  { value: "LIBRARIAN", label: "Librarian" },
  { value: "GATE_OPERATOR", label: "Gate & Biometric Operator" },
  { value: "PRINCIPAL", label: "Principal" },
];

export const SchoolUsersManagementView: React.FC = () => {
  const { toast } = useToast();
  const [users, setUsers] = useState<SchoolUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Form fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState("TEACHER");
  const [designation, setDesignation] = useState("");
  const [selectedModules, setSelectedModules] = useState<string[]>(
    () => getRolePolicy("TEACHER").allowedGroups
  );

  // Module Editor Modal State
  const [editingModulesUser, setEditingModulesUser] = useState<SchoolUserRecord | null>(null);
  const [modalModules, setModalModules] = useState<string[]>([]);
  const [savingModules, setSavingModules] = useState(false);

  const [actorRole, setActorRole] = useState<string>("TEACHER");
  const [schoolCode, setSchoolCode] = useState<string>("");

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/school/users", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.message || data.error || "Failed to load school users.");
        setUsers([]);
        return;
      }
      setUsers(data.users || []);
    } catch {
      setErrorMsg("Unable to reach school user directory.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const syncSession = () => {
      const s = getActiveAuthSession();
      setActorRole(normalizeRole(s?.user?.role));
      setSchoolCode(s?.tenant?.schoolCode || "");
    };
    const t = setTimeout(() => {
      syncSession();
      void fetchUsers();
    }, 0);
    window.addEventListener("schooliq_session_updated", syncSession);
    return () => {
      clearTimeout(t);
      window.removeEventListener("schooliq_session_updated", syncSession);
    };
  }, [fetchUsers]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/school/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          role,
          designation: designation.trim() || undefined,
          allowedModules: selectedModules,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        const msg = data.message || data.error || "Could not create user.";
        setErrorMsg(msg);
        toast({ title: msg, variant: "danger" });
        return;
      }

      const okMsg = `Created account for ${data.user.name} (${getRoleLabel(data.user.role)}).`;
      setSuccessMsg(okMsg);
      toast({ title: okMsg, variant: "success" });
      setName("");
      setEmail("");
      setPassword("");
      setDesignation("");
      setSelectedModules(getRolePolicy(role).allowedGroups);
      await fetchUsers();
    } catch {
      setErrorMsg("Network error while creating staff account.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (record: SchoolUserRecord) => {
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const res = await fetch(`/api/school/users/${encodeURIComponent(record.membershipId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !record.isActive }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        const msg = data.message || data.error || "Failed to update user status.";
        setErrorMsg(msg);
        toast({ title: msg, variant: "danger" });
        return;
      }
      const okMsg = `${record.name} is now ${!record.isActive ? "Active" : "Deactivated"}.`;
      setSuccessMsg(okMsg);
      toast({ title: okMsg, variant: "success" });
      await fetchUsers();
    } catch {
      setErrorMsg("Network error while updating user status.");
    }
  };

  const handleRoleChange = async (record: SchoolUserRecord, newRole: string) => {
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const res = await fetch(`/api/school/users/${encodeURIComponent(record.membershipId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: newRole }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        const msg = data.message || data.error || "Failed to update role.";
        setErrorMsg(msg);
        toast({ title: msg, variant: "danger" });
        return;
      }
      const okMsg = `Updated ${record.name}'s role to ${getRoleLabel(newRole)}.`;
      setSuccessMsg(okMsg);
      toast({ title: okMsg, variant: "success" });
      await fetchUsers();
    } catch {
      setErrorMsg("Network error while updating user role.");
    }
  };

  const handleRoleSelectChange = (newRole: string) => {
    setRole(newRole);
    setSelectedModules(getRolePolicy(newRole).allowedGroups);
  };

  const toggleCreateModule = (moduleId: string) => {
    setSelectedModules((prev) =>
      prev.includes(moduleId)
        ? prev.filter((id) => id !== moduleId)
        : [...prev, moduleId]
    );
  };

  const openModulesModal = (record: SchoolUserRecord) => {
    const existingAllowed = record.assignedScope?.allowedModules;
    const initial =
      Array.isArray(existingAllowed) && existingAllowed.length > 0
        ? existingAllowed
        : getRolePolicy(record.role).allowedGroups;
    setModalModules(initial);
    setEditingModulesUser(record);
  };

  const handleSaveUserModules = async () => {
    if (!editingModulesUser) return;
    setSavingModules(true);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const res = await fetch(
        `/api/school/users/${encodeURIComponent(editingModulesUser.membershipId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            assignedScope: { allowedModules: modalModules },
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        const msg = data.message || data.error || "Failed to update module access.";
        setErrorMsg(msg);
        toast({ title: msg, variant: "danger" });
        return;
      }
      const okMsg = `Updated module permissions for ${editingModulesUser.name} (${modalModules.length} modules).`;
      setSuccessMsg(okMsg);
      toast({ title: okMsg, variant: "success" });
      setEditingModulesUser(null);
      await fetchUsers();
    } catch {
      setErrorMsg("Network error while saving module permissions.");
    } finally {
      setSavingModules(false);
    }
  };

  const availableRoles = ASSIGNABLE_ROLES.filter(
    (r) => actorRole === "PRINCIPAL" || r.value !== "PRINCIPAL"
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-[#00BFA6]" />
            <span>User Management{schoolCode ? ` (${schoolCode})` : ""}</span>
          </h1>
        </div>
        <button
          type="button"
          title="Refresh Directory"
          aria-label="Refresh Directory"
          onClick={() => void fetchUsers()}
          className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 self-start"
        >
          <span className="uiverse-pill-icon"><RefreshCw className="h-3.5 w-3.5" /></span>
          <span className="uiverse-pill-label">Refresh Directory</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {schoolCode && (
        <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5">
            <Link2 className="h-4 w-4 text-blue-600 shrink-0 mt-0.5 sm:mt-0" />
            <div className="text-xs">
              <p className="font-bold text-slate-900">
                Dedicated Customized Login Link for Teachers &amp; Staff
              </p>
              <p className="font-mono text-[11px] text-blue-700 break-all">
                {`${getAppBaseUrl()}/portal/${encodeURIComponent(schoolCode)}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            title="Copy Staff Portal Link"
            aria-label="Copy Staff Portal Link"
            onClick={() => {
              const url = `${getAppBaseUrl()}/portal/${encodeURIComponent(schoolCode)}`;
              navigator.clipboard.writeText(url);
              const msg = "Copied customized school login link for Teachers & Staff.";
              setSuccessMsg(msg);
              toast({ title: msg, variant: "success" });
            }}
            className="uiverse-pill-btn uiverse-pill-sm bg-white border border-blue-200 text-blue-700 hover:bg-blue-50 shrink-0 self-start sm:self-center"
          >
            <span className="uiverse-pill-icon"><Copy className="h-3.5 w-3.5" /></span>
            <span className="uiverse-pill-label">Copy Portal Link</span>
          </button>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Create Staff Account Form */}
        <form
          onSubmit={handleCreateUser}
          className="lg:col-span-4 rounded-2xl bg-white border border-slate-200/80 p-5 shadow-2xs space-y-4 self-start"
        >
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
            <UserPlus className="h-4.5 w-4.5 text-[#2563EB]" />
            <h2 className="text-sm font-bold text-slate-900">Create Staff Login</h2>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Priya Sharma"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00BFA6]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Work Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. priya.math@school.edu.in"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00BFA6]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Initial Password (min 8 chars)
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full pl-3 pr-9 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00BFA6]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Assigned Role</label>
            <select
              value={role}
              onChange={(e) => handleRoleSelectChange(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00BFA6]"
            >
              {availableRoles.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Designation (Optional)
            </label>
            <input
              type="text"
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              placeholder="e.g. PGT Mathematics / Senior Bus Driver"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00BFA6]"
            />
          </div>

          {/* Role-Suggested & Admin-Customizable Modules */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[#00BFA6]" />
                <span className="text-[11px] font-bold text-slate-800">
                  Module Access ({selectedModules.length})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedModules(getRolePolicy(role).allowedGroups)}
                  className="text-[10.5px] font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  Suggested
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedModules(AVAILABLE_ASSIGNABLE_MODULES.map((m) => m.id))
                  }
                  className="text-[10.5px] font-semibold text-slate-600 hover:underline cursor-pointer"
                >
                  All
                </button>
              </div>
            </div>
            <p className="text-[10.5px] text-slate-500 leading-snug">
              Role ke hisab se modules auto-suggested hain — Admin koi bhi module add ya remove kar sakta hai.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-1">
              {AVAILABLE_ASSIGNABLE_MODULES.map((mod) => {
                const isSuggested = getRolePolicy(role).allowedGroups.includes(mod.id);
                const isChecked = selectedModules.includes(mod.id);
                return (
                  <label
                    key={mod.id}
                    className={`flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg border text-[11px] cursor-pointer transition-colors ${
                      isChecked
                        ? "bg-white border-[#00BFA6]/60 text-slate-900 font-semibold shadow-2xs"
                        : "bg-slate-100/50 border-slate-200/70 text-slate-500 hover:bg-white"
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleCreateModule(mod.id)}
                        className="rounded border-slate-300 text-[#00BFA6] focus:ring-[#00BFA6]"
                      />
                      <span className="truncate">{mod.label}</span>
                    </span>
                    {isSuggested && (
                      <span className="shrink-0 px-1 py-0.2 rounded bg-teal-50 text-teal-700 text-[9px] font-bold">
                        Rec
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              title="Create School User"
              aria-label="Create School User"
              disabled={submitting}
              className="uiverse-pill-btn bg-[#081B4B] hover:bg-[#0f2766] text-white"
            >
              <span className="uiverse-pill-icon">
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserPlus className="h-4 w-4 text-[#00BFA6]" />
                )}
              </span>
              <span className="uiverse-pill-label">
                {submitting ? "Provisioning..." : "Create User"}
              </span>
            </button>
          </div>
        </form>

        {/* Staff Directory Table */}
        <div className="lg:col-span-8 rounded-2xl bg-white border border-slate-200/80 p-5 shadow-2xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
            <div className="flex items-center gap-2">
              <Users className="h-4.5 w-4.5 text-[#00BFA6]" />
              <h2 className="text-sm font-bold text-slate-900">
                Authorized School Users ({users.length})
              </h2>
            </div>
          </div>

          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-[#00BFA6]" />
              <span>Loading tenant users from database...</span>
            </div>
          ) : users.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              No staff accounts found for this school tenant yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 pr-3">Name &amp; Email</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-3">Modules</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 pl-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => {
                    const customMods = u.assignedScope?.allowedModules;
                    const activeMods =
                      Array.isArray(customMods) && customMods.length > 0
                        ? customMods
                        : getRolePolicy(u.role).allowedGroups;
                    const isCustom = Array.isArray(customMods) && customMods.length > 0;
                    return (
                    <tr key={u.membershipId} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3">
                        <p className="font-bold text-slate-900">{u.name}</p>
                        <div className="flex items-center gap-1.5">
                          <p className="text-[11px] text-slate-500 font-mono">{u.email}</p>
                          <button
                            type="button"
                            title="Copy email"
                            onClick={() => {
                              navigator.clipboard.writeText(u.email);
                              toast({ title: `Copied ${u.email}`, variant: "success" });
                            }}
                            className="p-0.5 rounded text-slate-400 hover:text-blue-600 cursor-pointer"
                          >
                            <Copy className="h-3 w-3" />
                          </button>
                        </div>
                        {u.designation && (
                          <p className="text-[10.5px] text-slate-400">{u.designation}</p>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={u.role}
                          onChange={(e) => void handleRoleChange(u, e.target.value)}
                          disabled={actorRole !== "PRINCIPAL" && u.role === "PRINCIPAL"}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-700"
                        >
                          {ASSIGNABLE_ROLES.map((r) => (
                            <option
                              key={r.value}
                              value={r.value}
                              disabled={actorRole !== "PRINCIPAL" && r.value === "PRINCIPAL"}
                            >
                              {r.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          title={`Configure ${activeMods.length} Modules`}
                          aria-label={`Configure ${activeMods.length} Modules`}
                          onClick={() => openModulesModal(u)}
                          className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-200 text-slate-700"
                        >
                          <span className="uiverse-pill-icon"><SlidersHorizontal className="h-3.5 w-3.5 text-blue-600" /></span>
                          <span className="uiverse-pill-label">
                            {activeMods.length} Modules{isCustom ? " (Custom)" : ""}
                          </span>
                        </button>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                            u.isActive
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-slate-100 text-slate-500 border border-slate-200"
                          }`}
                        >
                          {u.isActive ? (
                            <UserCheck className="h-3 w-3" />
                          ) : (
                            <UserX className="h-3 w-3" />
                          )}
                          {u.isActive ? "Active" : "Disabled"}
                        </span>
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <button
                          type="button"
                          title={u.isActive ? "Deactivate User" : "Reactivate User"}
                          aria-label={u.isActive ? "Deactivate User" : "Reactivate User"}
                          onClick={() => void handleToggleActive(u)}
                          className={`uiverse-pill-btn uiverse-pill-sm border ${
                            u.isActive
                              ? "border-rose-200 text-rose-600 hover:bg-rose-50"
                              : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                          }`}
                        >
                          <span className="uiverse-pill-icon">
                            {u.isActive ? <UserX className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
                          </span>
                          <span className="uiverse-pill-label">
                            {u.isActive ? "Deactivate" : "Reactivate"}
                          </span>
                        </button>
                      </td>
                    </tr>
                  );})}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Edit User Modules Modal */}
      {editingModulesUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Assign Modules — {editingModulesUser.name}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Role: {getRoleLabel(editingModulesUser.role)} • Admin koi bhi module enable/disable kar sakta hai
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingModulesUser(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">
                  Selected: {modalModules.length} / {AVAILABLE_ASSIGNABLE_MODULES.length}
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setModalModules(getRolePolicy(editingModulesUser.role).allowedGroups)
                    }
                    className="text-blue-600 font-semibold hover:underline cursor-pointer"
                  >
                    Reset to Suggested
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setModalModules(AVAILABLE_ASSIGNABLE_MODULES.map((m) => m.id))
                    }
                    className="text-slate-600 font-semibold hover:underline cursor-pointer"
                  >
                    Select All
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
                {AVAILABLE_ASSIGNABLE_MODULES.map((mod) => {
                  const isSuggested = getRolePolicy(
                    editingModulesUser.role
                  ).allowedGroups.includes(mod.id);
                  const isChecked = modalModules.includes(mod.id);
                  return (
                    <label
                      key={mod.id}
                      className={`flex items-start gap-2 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                        isChecked
                          ? "bg-teal-50/40 border-[#00BFA6] text-slate-900"
                          : "bg-slate-50/50 border-slate-200 text-slate-500 hover:bg-white"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() =>
                          setModalModules((prev) =>
                            prev.includes(mod.id)
                              ? prev.filter((id) => id !== mod.id)
                              : [...prev, mod.id]
                          )
                        }
                        className="mt-0.5 rounded border-slate-300 text-[#00BFA6] focus:ring-[#00BFA6]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold truncate">{mod.label}</span>
                          {isSuggested && (
                            <span className="shrink-0 px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 text-[9px] font-bold">
                              Suggested
                            </span>
                          )}
                        </div>
                        <p className="text-[10.5px] text-slate-500 truncate">{mod.description}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-100 bg-slate-50/60">
              <button
                type="button"
                title="Cancel"
                aria-label="Cancel"
                onClick={() => setEditingModulesUser(null)}
                className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              >
                <span className="uiverse-pill-icon"><X className="h-3.5 w-3.5" /></span>
                <span className="uiverse-pill-label">Cancel</span>
              </button>
              <button
                type="button"
                title="Save Module Access"
                aria-label="Save Module Access"
                disabled={savingModules || modalModules.length === 0}
                onClick={() => void handleSaveUserModules()}
                className="uiverse-pill-btn uiverse-pill-sm bg-[#081B4B] hover:bg-[#0f2766] text-white"
              >
                <span className="uiverse-pill-icon">
                  {savingModules ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                </span>
                <span className="uiverse-pill-label">Save Access</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

