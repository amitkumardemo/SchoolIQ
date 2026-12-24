"use client";

import React, { useEffect, useState } from "react";
import { Building2, Plus, Edit2, MapPin, Search, Users, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import { Department, StaffCategory } from "@/types/staff";
import {
  getCustomDepartments,
  saveCustomDepartments,
} from "@/lib/staffCatalogStore";

interface BackendSchoolUser {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  role: string;
  designation?: string | null;
  isActive: boolean;
  assignedScope?: {
    employeeId?: string;
    department?: string;
  } | null;
}

export const DepartmentManagementView: React.FC = () => {
  const { toast } = useToast();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [staffMembers, setStaffMembers] = useState<
    Array<{ id: string; name: string; code: string }>
  >([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);

  const [formData, setFormData] = useState<{
    code: string;
    name: string;
    category: StaffCategory;
    headOfDepartmentName: string;
    location: string;
    description: string;
  }>({
    code: "",
    name: "",
    category: "Teaching",
    headOfDepartmentName: "",
    location: "",
    description: "",
  });

  useEffect(() => {
    let active = true;
    const loadFromBackend = async () => {
      setIsLoading(true);
      try {
        const res = await fetch("/api/school/users", { cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (active && res.ok && Array.isArray(json?.users)) {
          const users = (json.users as BackendSchoolUser[]).filter((u) => u.isActive);
          setStaffMembers(
            users.map((u, idx) => ({
              id: u.membershipId,
              name: u.name || u.email,
              code: u.assignedScope?.employeeId || `EMP-${String(idx + 1).padStart(4, "0")}`,
            }))
          );

          const deptMap = new Map<
            string,
            { total: number; teaching: number; nonTeaching: number; head?: string }
          >();
          users.forEach((u) => {
            const deptName =
              u.assignedScope?.department ||
              (u.role === "TEACHER" ? "Academics" : "Administration");
            const prev = deptMap.get(deptName) || {
              total: 0,
              teaching: 0,
              nonTeaching: 0,
              head: u.name,
            };
            prev.total += 1;
            if (u.role === "TEACHER") prev.teaching += 1;
            else prev.nonTeaching += 1;
            deptMap.set(deptName, prev);
          });

          const derived: Department[] = Array.from(deptMap.entries()).map(([name, counts], i) => ({
            id: `dept-${i + 1}`,
            code: name
              .replace(/[^A-Za-z\s]/g, "")
              .split(/\s+/)
              .map((w) => w.charAt(0))
              .join("")
              .slice(0, 4)
              .toUpperCase() || "DEPT",
            name,
            category: counts.teaching >= counts.nonTeaching ? "Teaching" : "Administrative",
            headOfDepartmentName: counts.head || "Unassigned",
            totalEmployees: counts.total,
            teachingStaffCount: counts.teaching,
            nonTeachingStaffCount: counts.nonTeaching,
            location: "Main Campus",
            description: `${name} faculty & operational wing`,
            status: "Active",
          }));

          const customList = getCustomDepartments();
          const merged = [...derived];
          for (const c of customList) {
            if (!merged.some((d) => d.name.toLowerCase() === c.name.toLowerCase())) {
              merged.unshift(c);
            }
          }
          setDepartments(merged);
        }
      } catch {
        // Backend unreachable
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void loadFromBackend();
    return () => {
      active = false;
    };
  }, []);

  const filteredDepartments = departments.filter(
    (d) =>
      d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.headOfDepartmentName?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleOpenCreate = () => {
    setEditingDept(null);
    setFormData({
      code: "",
      name: "",
      category: "Teaching",
      headOfDepartmentName: staffMembers[0]?.name || "",
      location: "",
      description: "",
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (dept: Department) => {
    setEditingDept(dept);
    setFormData({
      code: dept.code,
      name: dept.name,
      category: dept.category,
      headOfDepartmentName: dept.headOfDepartmentName || staffMembers[0]?.name || "",
      location: dept.location,
      description: dept.description,
    });
    setIsModalOpen(true);
  };

  const handleSave = () => {
    if (!formData.name.trim() || !formData.code.trim()) {
      toast({ title: "Please enter Department Code and Name.", variant: "danger" });
      return;
    }

    if (editingDept) {
      setDepartments((prev) => {
        const next = prev.map((d) =>
          d.id === editingDept.id
            ? {
                ...d,
                code: formData.code.trim().toUpperCase(),
                name: formData.name.trim(),
                category: formData.category,
                headOfDepartmentName: formData.headOfDepartmentName,
                location: formData.location.trim() || "Academic Wing",
                description: formData.description.trim() || d.description,
              }
            : d
        );
        saveCustomDepartments(next);
        return next;
      });
      toast({ title: "Department updated!", variant: "success" });
    } else {
      const newDept: Department = {
        id: `dept-${Date.now()}`,
        code: formData.code.trim().toUpperCase(),
        name: formData.name.trim(),
        category: formData.category,
        headOfDepartmentName: formData.headOfDepartmentName || "Unassigned",
        totalEmployees: 0,
        teachingStaffCount: 0,
        nonTeachingStaffCount: 0,
        location: formData.location.trim() || "Academic Wing",
        description: formData.description.trim() || "SchoolIQ functional department",
        status: "Active",
      };
      setDepartments((prev) => {
        const next = [newDept, ...prev];
        saveCustomDepartments(next);
        return next;
      });
      toast({ title: "Department created!", variant: "success" });
    }

    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Department & Faculty Wings"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Staff & HR", href: "/staff" },
          { label: "Departments" },
        ]}
        badge={
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-[#2563EB] text-xs font-semibold">
            <Building2 className="h-3.5 w-3.5" /> {departments.length} Departments
          </span>
        }
        actions={
          <Button
            variant="primary"
            size="sm"
            onClick={handleOpenCreate}
            leftIcon={<Plus className="h-3.5 w-3.5" />}
          >
            Create Department
          </Button>
        }
      />

      {/* Search Bar */}
      <Card className="border-slate-200/80 dark:border-slate-800">
        <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="w-full sm:max-w-md">
            <Input
              leftIcon={<Search className="h-3.5 w-3.5" />}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search departments by name, code (SCI, STEM) or HOD..."
            />
          </div>
          <div className="text-xs text-slate-500">
            Showing <strong className="text-[#081B4B] dark:text-white">{filteredDepartments.length}</strong>{" "}
            of {departments.length} departments
          </div>
        </CardContent>
      </Card>

      {/* Department Grid */}
      {isLoading ? (
        <Card className="p-12 text-center">
          <div className="inline-flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" />
            Loading departments...
          </div>
        </Card>
      ) : filteredDepartments.length === 0 ? (
        <Card className="p-12 text-center space-y-3">
          <p className="text-xs text-slate-500">No departments found.</p>
          <div>
            <Button
              variant="primary"
              size="sm"
              onClick={handleOpenCreate}
              leftIcon={<Plus className="h-3.5 w-3.5" />}
            >
              Create First Department
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredDepartments.map((dept) => (
            <Card
              key={dept.id}
              className="border-slate-200/80 dark:border-slate-800 hover:border-blue-300 transition-all flex flex-col justify-between"
            >
              <div>
                <CardHeader className="pb-3 flex flex-row items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-blue-50 text-[#2563EB] font-mono text-[10px] font-bold border border-blue-200/70">
                        {dept.code}
                      </span>
                      <StatusBadge status="success" label={dept.status} />
                    </div>
                    <CardTitle className="text-sm font-bold text-[#081B4B] dark:text-white pt-1">
                      {dept.name}
                    </CardTitle>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(dept)}
                    className="uiverse-pill-btn uiverse-pill-sm text-slate-500 hover:text-[#2563EB] hover:bg-blue-50"
                    title="Edit Department"
                    aria-label="Edit Department"
                  >
                    <span className="uiverse-pill-icon"><Edit2 className="h-3.5 w-3.5" /></span>
                    <span className="uiverse-pill-label">Edit</span>
                  </button>
                </CardHeader>

                <CardContent className="space-y-3 text-xs pt-0">
                  <p className="text-slate-500 dark:text-slate-400 line-clamp-2">
                    {dept.description}
                  </p>

                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800 space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-slate-400">HOD / Lead</span>
                      <span className="font-semibold text-[#081B4B] dark:text-white">
                        {dept.headOfDepartmentName || "Unassigned"}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 flex items-center gap-1">
                        <MapPin className="h-3 w-3" /> Location
                      </span>
                      <span className="text-slate-700 dark:text-slate-300">{dept.location}</span>
                    </div>
                  </div>
                </CardContent>
              </div>

              <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1 font-semibold text-[#081B4B] dark:text-slate-200">
                  <Users className="h-3.5 w-3.5 text-[#2563EB]" /> {dept.totalEmployees} Staff
                </span>
                <span>
                  {dept.teachingStaffCount} Teaching · {dept.nonTeachingStaffCount} Admin
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Portal Modal (never clipped behind Topbar) */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingDept ? "Edit Department" : "Create New Department"}
        description="Configure department code, cadre category, head of department, and campus location."
        size="lg"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleSave}>
              {editingDept ? "Save Changes" : "Create Department"}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Code *"
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
              placeholder="e.g. ROB"
              className="uppercase font-mono font-bold"
            />
            <Input
              label="Department Name *"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g. Department of Robotics & AI"
              containerClassName="sm:col-span-2"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Cadre Category"
              value={formData.category}
              onChange={(e) =>
                setFormData({ ...formData, category: e.target.value as StaffCategory })
              }
              options={[
                { value: "Teaching", label: "Teaching Faculty" },
                { value: "Administrative", label: "Administrative" },
                { value: "Non-Teaching", label: "Non-Teaching" },
                { value: "Support", label: "Support & Logistics" },
              ]}
            />
            <Select
              label="Head of Department (HOD)"
              value={formData.headOfDepartmentName}
              onChange={(e) =>
                setFormData({ ...formData, headOfDepartmentName: e.target.value })
              }
              options={
                staffMembers.length > 0
                  ? staffMembers.map((emp) => ({
                      value: emp.name,
                      label: `${emp.name} (${emp.code})`,
                    }))
                  : [{ value: "", label: "No active staff yet" }]
              }
            />
          </div>

          <Input
            label="Campus Location"
            value={formData.location}
            onChange={(e) => setFormData({ ...formData, location: e.target.value })}
            placeholder="e.g. Innovation Block C, 3rd Floor"
          />

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Scope &amp; Description
            </label>
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Brief summary of syllabus coverage, laboratories, and objectives..."
              className="w-full rounded-xl border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-hidden focus:border-[#2563EB] focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
};
