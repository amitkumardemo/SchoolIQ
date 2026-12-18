"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Plus,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";

interface SchoolUserItem {
  id: string;
  userId: string;
  role: string;
  isActive: boolean;
  user: {
    id: string;
    name: string;
    email: string;
    isActive: boolean;
  };
}

const TEACHER_MODULES = [
  { key: "attendance", label: "Attendance" },
  { key: "omr_upload", label: "OMR Upload" },
  { key: "academics", label: "Class & Students" },
];

export default function TeachersAccessPage() {
  const { toast } = useToast();
  const [users, setUsers] = useState<SchoolUserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [moduleMap, setModuleMap] = useState<Record<string, string[]>>({});

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/school/users", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && Array.isArray(json.items || json.users || json)) {
        const list = (json.items || json.users || json) as SchoolUserItem[];
        setUsers(list);
      }
    } catch {
      toast({ title: "Unable to load teachers", variant: "danger" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadUsers();
  }, []);

  const handleAddTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !password.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/school/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password: password.trim(),
          role: "TEACHER",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || "Failed to add teacher");
      toast({ title: "Teacher added successfully", variant: "success" });
      setName("");
      setEmail("");
      setPassword("");
      setShowAdd(false);
      await loadUsers();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : "Failed to add teacher",
        variant: "danger",
      });
    } finally {
      setSaving(false);
    }
  };

  const toggleUserActive = async (item: SchoolUserItem) => {
    try {
      const res = await fetch(`/api/school/users/${encodeURIComponent(item.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      if (!res.ok) throw new Error("Update failed");
      setUsers((prev) =>
        prev.map((u) => (u.id === item.id ? { ...u, isActive: !u.isActive } : u))
      );
      toast({ title: "Teacher access updated", variant: "success" });
    } catch {
      toast({ title: "Failed to update teacher", variant: "danger" });
    }
  };

  const toggleModule = (userId: string, modKey: string) => {
    setModuleMap((prev) => {
      const current = prev[userId] || ["attendance", "omr_upload"];
      const next = current.includes(modKey)
        ? current.filter((m) => m !== modKey)
        : [...current, modKey];
      return { ...prev, [userId]: next };
    });
    toast({ title: "Module permission updated", variant: "success" });
  };

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <PageHeader
          title="Teachers & Module Access Control"
          subtitle="Add school teachers, assign classes, and control module permissions."
          actions={
            <Button
              variant="primary"
              size="sm"
              onClick={() => setShowAdd((v) => !v)}
              leftIcon={<UserPlus className="h-4 w-4" />}
            >
              Add Teacher
            </Button>
          }
        />

        {showAdd && (
          <Card className="p-4">
            <form onSubmit={handleAddTeacher} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Teacher Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Rajesh Sharma"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Email (Login ID)
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="teacher@school.com"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={saving}
                leftIcon={saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              >
                {saving ? "Creating..." : "Create Teacher"}
              </Button>
            </form>
          </Card>
        )}

        {loading ? (
          <Card className="p-8 text-center text-xs text-slate-500">
            Loading school teachers...
          </Card>
        ) : users.length === 0 ? (
          <Card className="p-8 text-center space-y-2">
            <Users className="h-8 w-8 text-slate-300 mx-auto" />
            <p className="text-xs font-semibold text-slate-600">
              No teachers added yet. Click Add Teacher above.
            </p>
          </Card>
        ) : (
          <div className="space-y-2.5">
            {users.map((item) => {
              const activeMods = moduleMap[item.id] || ["attendance", "omr_upload"];
              return (
                <Card key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {item.user?.name || "Teacher"}
                      </span>
                      <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                        {item.role}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">{item.user?.email}</div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {TEACHER_MODULES.map((mod) => {
                      const enabled = activeMods.includes(mod.key);
                      return (
                        <button
                          key={mod.key}
                          type="button"
                          onClick={() => toggleModule(item.id, mod.key)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                            enabled
                              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                              : "bg-slate-50 border-slate-200 text-slate-400"
                          }`}
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          {mod.label}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => void toggleUserActive(item)}
                      className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-[11px] font-bold cursor-pointer ${
                        item.isActive
                          ? "bg-indigo-600 text-white"
                          : "bg-rose-100 text-rose-700"
                      }`}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {item.isActive ? "Active" : "Disabled"}
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
