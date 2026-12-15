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
} from "lucide-react";
import { getActiveAuthSession } from "@/services/masterAdminStore";
import { getRoleLabel, normalizeRole } from "@/lib/rbac";
import { getAppBaseUrl } from "@/lib/utils";

interface SchoolUserRecord {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  role: string;
  designation: string | null;
  isActive: boolean;
  createdAt: string;
}

const ASSIGNABLE_ROLES = [
  { value: "TEACHER", label: "Teacher / Faculty" },
  { value: "FEE_ACCOUNTANT", label: "Fee Cashier & Accountant" },
  { value: "VICE_PRINCIPAL", label: "Vice Principal" },
  { value: "TRANSPORT_MANAGER", label: "Transport Manager" },
  { value: "LIBRARIAN", label: "Librarian" },
  { value: "GATE_OPERATOR", label: "Gate & Biometric Operator" },
  { value: "PRINCIPAL", label: "Principal" },
];

export const SchoolUsersManagementView: React.FC = () => {
  const [users, setUsers] = useState<SchoolUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Form fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("TEACHER");
  const [designation, setDesignation] = useState("");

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
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.message || data.error || "Could not create user.");
        return;
      }

      setSuccessMsg(`Created account for ${data.user.name} (${getRoleLabel(data.user.role)}).`);
      setName("");
      setEmail("");
      setPassword("");
      setDesignation("");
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
        setErrorMsg(data.message || data.error || "Failed to update user status.");
        return;
      }
      setSuccessMsg(
        `${record.name} is now ${!record.isActive ? "Active" : "Deactivated"}.`
      );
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
        setErrorMsg(data.message || data.error || "Failed to update role.");
        return;
      }
      setSuccessMsg(`Updated ${record.name}'s role to ${getRoleLabel(newRole)}.`);
      await fetchUsers();
    } catch {
      setErrorMsg("Network error while updating user role.");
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
          onClick={() => void fetchUsers()}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer self-start"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh Directory</span>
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
            onClick={() => {
              const url = `${getAppBaseUrl()}/portal/${encodeURIComponent(schoolCode)}`;
              navigator.clipboard.writeText(url);
              setSuccessMsg("Copied customized school login link for Teachers & Staff.");
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-blue-200 text-xs font-bold text-blue-700 hover:bg-blue-50 cursor-pointer shrink-0 self-start sm:self-center"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Copy Staff Portal Link</span>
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
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00BFA6]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Assigned Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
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
              placeholder="e.g. PGT Mathematics"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00BFA6]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-xl bg-[#081B4B] hover:bg-[#0f2766] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Provisioning...</span>
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4 text-[#00BFA6]" />
                <span>Create School User</span>
              </>
            )}
          </button>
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
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 pl-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.membershipId} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3">
                        <p className="font-bold text-slate-900">{u.name}</p>
                        <p className="text-[11px] text-slate-500 font-mono">{u.email}</p>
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
                          onClick={() => void handleToggleActive(u)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${
                            u.isActive
                              ? "border-rose-200 text-rose-600 hover:bg-rose-50"
                              : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                          }`}
                        >
                          {u.isActive ? "Deactivate" : "Reactivate"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

