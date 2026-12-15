"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  GraduationCap,
  Mail,
  Plus,
  RefreshCw,
  Search,
  UserCheck,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { AcademicsNav } from "@/components/academics/AcademicsNav";
import { useToast } from "@/components/ui/Toast";

interface TeacherItem {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  role: string;
  designation: string;
  classTeacherOf: string[];
  subjectAllocations: Array<{
    id: string;
    subjectName: string;
    subjectCode: string;
    classSection: string;
  }>;
}

export const TeachersFacultyView: React.FC = () => {
  const { toast } = useToast();
  const [teachers, setTeachers] = useState<TeacherItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    designation: "TGT / Subject Teacher",
  });

  const loadTeachers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/academics/teachers", { cache: "no-store" });
      const json = await res.json();
      if (json?.success) setTeachers(json.teachers || []);
    } catch {
      toast({ title: "Unable to load teachers from database", variant: "danger" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadTeachers();
    }, 0);
    return () => clearTimeout(t);
  }, [loadTeachers]);

  const handleCreateTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/school/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password.trim(),
          role: "TEACHER",
          designation: form.designation.trim() || "Subject Teacher",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Failed to add teacher");
      }
      toast({ title: `Teacher "${form.name.trim()}" created`, variant: "success" });
      setIsModalOpen(false);
      setForm({ name: "", email: "", password: "", designation: "TGT / Subject Teacher" });
      await loadTeachers();
    } catch (err: unknown) {
      toast({ title: err instanceof Error ? err.message : "Error", variant: "danger" });
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = teachers.filter((t) => {
    const q = searchQuery.trim().toLowerCase();
    return (
      !q ||
      t.name.toLowerCase().includes(q) ||
      t.email.toLowerCase().includes(q) ||
      t.designation.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teachers"
        subtitle="Manage school teachers, view Class Teacher assignments, and inspect subject timetable allocations."
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold">
            <GraduationCap className="h-3.5 w-3.5" /> {teachers.length} Active Faculty
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" iconOnly tooltip="Refresh" onClick={loadTeachers} leftIcon={<RefreshCw className="w-4 h-4" />} />
            <Button variant="primary" size="sm" iconOnly tooltip="Add Teacher" onClick={() => setIsModalOpen(true)} leftIcon={<Plus className="w-4 h-4" />} />
          </div>
        }
      />

      <AcademicsNav />

      <Card>
        <CardHeader className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-sm font-bold">Faculty Roster (Live DB)</CardTitle>
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search teacher name or email..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 w-64"
              />
            </div>
            <Link
              href="/academics/classes"
              className="text-xs font-bold text-blue-600 hover:underline"
            >
              Assign Class Teachers →
            </Link>
          </div>
        </CardHeader>

        <CardContent className="p-0 overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-400">Loading faculty...</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center space-y-2 text-xs text-slate-500">
              <p>No teachers created yet. Add your first teacher so you can assign them to Classes and Timetable periods.</p>
              <Button variant="primary" size="sm" onClick={() => setIsModalOpen(true)} leftIcon={<Plus className="w-4 h-4" />}>
                Add First Teacher
              </Button>
            </div>
          ) : (
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="p-3">Teacher</th>
                  <th className="p-3">Role / Designation</th>
                  <th className="p-3">Class Teacher Of</th>
                  <th className="p-3">Subject Allocations</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((t) => (
                  <tr key={t.membershipId}>
                    <td className="p-3">
                      <div className="font-bold text-slate-900">{t.name}</div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1">
                        <Mail className="w-3 h-3" /> {t.email}
                      </div>
                    </td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold text-[10px]">
                        {t.role}
                      </span>
                      <div className="text-[11px] text-slate-500 mt-0.5">{t.designation}</div>
                    </td>
                    <td className="p-3">
                      {t.classTeacherOf.length === 0 ? (
                        <span className="text-slate-400">Not assigned</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {t.classTeacherOf.map((sec) => (
                            <span
                              key={sec}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold text-[10px]"
                            >
                              <UserCheck className="w-3 h-3" /> {sec}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="p-3">
                      {t.subjectAllocations.length === 0 ? (
                        <span className="text-slate-400">No periods assigned</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {t.subjectAllocations.map((a) => (
                            <span
                              key={a.id}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-semibold text-[10px]"
                            >
                              <BookOpen className="w-3 h-3" /> {a.subjectCode} ({a.classSection})
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleCreateTeacher} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-slate-900 text-base">Add New Teacher</h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="text-slate-400 cursor-pointer">
                ✕
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Full Name *"
                className="w-full p-2.5 rounded-lg border border-slate-200"
              />
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="Login Email *"
                className="w-full p-2.5 rounded-lg border border-slate-200"
              />
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Login Password (min 6 chars) *"
                className="w-full p-2.5 rounded-lg border border-slate-200"
              />
              <input
                type="text"
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                placeholder="Designation (e.g. PGT Mathematics)"
                className="w-full p-2.5 rounded-lg border border-slate-200"
              />
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={submitting}>
                {submitting ? "Creating..." : "Create Teacher Account"}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
