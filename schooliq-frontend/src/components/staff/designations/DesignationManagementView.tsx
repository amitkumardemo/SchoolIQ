"use client";

import React, { useEffect, useState } from "react";
import { Award, Plus, Edit2, Search, Users, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { Designation, StaffCategory } from "@/types/staff";
import {
  getCustomDesignations,
  getDesignationSalaries,
  saveCustomDesignations,
  setDesignationSalary,
} from "@/lib/staffCatalogStore";

interface BackendSchoolUser {
  membershipId: string;
  name: string;
  role: string;
  designation?: string | null;
  isActive: boolean;
  assignedScope?: {
    department?: string;
  } | null;
}

export const DesignationManagementView: React.FC = () => {
  const { toast } = useToast();
  const [designations, setDesignations] = useState<Designation[]>([]);
  const [departmentsList, setDepartmentsList] = useState<string[]>([]);
  const [salaryMap, setSalaryMap] = useState<Record<string, number>>(() =>
    getDesignationSalaries()
  );
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDesig, setEditingDesig] = useState<Designation | null>(null);

  const [formData, setFormData] = useState<{
    code: string;
    title: string;
    departmentName: string;
    category: StaffCategory;
    gradeLevel: string;
    reportsToDesignation: string;
    vacancies: string;
    defaultSalary: string;
    description: string;
  }>({
    code: "",
    title: "",
    departmentName: "Academics",
    category: "Teaching",
    gradeLevel: "Grade 1 (Senior Faculty)",
    reportsToDesignation: "Principal",
    vacancies: "1",
    defaultSalary: "35000",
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
          const deptSet = new Set<string>();
          const desigMap = new Map<
            string,
            { count: number; dept: string; isTeaching: boolean }
          >();

          users.forEach((u) => {
            const dept =
              u.assignedScope?.department ||
              (u.role === "TEACHER" ? "Academics" : "Administration");
            deptSet.add(dept);
            const title = (u.designation || u.role || "Staff").trim();
            const prev = desigMap.get(title) || {
              count: 0,
              dept,
              isTeaching: u.role === "TEACHER",
            };
            prev.count += 1;
            desigMap.set(title, prev);
          });

          setDepartmentsList(Array.from(deptSet).sort());
          const derived: Designation[] = Array.from(desigMap.entries()).map(([title, info], i) => ({
            id: `desig-${i + 1}`,
            code: title
              .replace(/[^A-Za-z\s]/g, "")
              .split(/\s+/)
              .map((w) => w.charAt(0))
              .join("")
              .slice(0, 5)
              .toUpperCase() || "ROLE",
            title,
            departmentId: `dept-${i + 1}`,
            departmentName: info.dept,
            category: info.isTeaching ? "Teaching" : "Administrative",
            gradeLevel: info.isTeaching ? "Faculty Cadre" : "Executive / Admin",
            reportsToDesignation: "Principal & Head of School",
            employeeCount: info.count,
            vacancies: 0,
            description: `${title} position under ${info.dept}`,
          }));

          const customList = getCustomDesignations();
          const merged = [...derived];
          for (const c of customList) {
            if (!merged.some((d) => d.title.toLowerCase() === c.title.toLowerCase())) {
              merged.unshift(c);
            }
          }
          setDesignations(merged);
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

  const filteredDesignations = designations.filter(
    (d) =>
      d.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.departmentName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleOpenCreate = () => {
    setEditingDesig(null);
    setFormData({
      code: "",
      title: "",
      departmentName: departmentsList[0] || "Academics",
      category: "Teaching",
      gradeLevel: "Faculty Cadre",
      reportsToDesignation: "Principal & Head of School",
      vacancies: "1",
      defaultSalary: "35000",
      description: "",
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (desig: Designation) => {
    setEditingDesig(desig);
    setFormData({
      code: desig.code,
      title: desig.title,
      departmentName: desig.departmentName,
      category: desig.category,
      gradeLevel: desig.gradeLevel,
      reportsToDesignation: desig.reportsToDesignation,
      vacancies: String(desig.vacancies),
      defaultSalary: String(salaryMap[desig.title] || 30000),
      description: desig.description,
    });
    setIsModalOpen(true);
  };

  const handleSave = () => {
    if (!formData.title.trim() || !formData.code.trim()) {
      toast({ title: "Please provide Title and Code.", variant: "danger" });
      return;
    }

    const parsedSalary = Math.max(0, Number(formData.defaultSalary) || 0);
    setDesignationSalary(formData.title.trim(), parsedSalary);
    setSalaryMap((prev) => ({ ...prev, [formData.title.trim()]: parsedSalary }));

    if (editingDesig) {
      setDesignations((prev) => {
        const next = prev.map((d) =>
          d.id === editingDesig.id
            ? {
              ...d,
              code: formData.code.trim().toUpperCase(),
              title: formData.title.trim(),
              departmentName: formData.departmentName,
              category: formData.category,
              gradeLevel: formData.gradeLevel,
              reportsToDesignation: formData.reportsToDesignation,
              vacancies: parseInt(formData.vacancies, 10) || 0,
              description: formData.description.trim() || d.description,
            }
            : d
        );
        saveCustomDesignations(next);
        return next;
      });
      toast({ title: "Designation updated!", variant: "success" });
    } else {
      const newDesig: Designation = {
        id: `desig-${Date.now()}`,
        code: formData.code.trim().toUpperCase(),
        title: formData.title.trim(),
        departmentId: `dept-${Date.now()}`,
        departmentName: formData.departmentName,
        category: formData.category,
        gradeLevel: formData.gradeLevel,
        reportsToDesignation: formData.reportsToDesignation,
        employeeCount: 0,
        vacancies: parseInt(formData.vacancies, 10) || 1,
        description: formData.description.trim() || "SchoolIQ faculty/staff designation",
      };
      setDesignations((prev) => {
        const next = [newDesig, ...prev];
        saveCustomDesignations(next);
        return next;
      });
      toast({ title: "Designation created!", variant: "success" });
    }

    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Designation & Cadre Hierarchy"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Staff & HR", href: "/staff" },
          { label: "Designations" },
        ]}
        badge={
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-[#2563EB] text-xs font-semibold">
            <Award className="h-3.5 w-3.5" /> {designations.length} Active Ranks
          </span>
        }
        actions={
          <Button
            variant="primary"
            size="sm"
            onClick={handleOpenCreate}
            leftIcon={<Plus className="h-3.5 w-3.5" />}
          >
            Add Designation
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
              placeholder="Search designations by title, code, or department..."
            />
          </div>
          <div className="text-xs text-slate-500">
            Showing <strong className="text-[#081B4B] dark:text-white">{filteredDesignations.length}</strong>{" "}
            of {designations.length} designations
          </div>
        </CardContent>
      </Card>

      {/* Designations Grid */}
      {isLoading ? (
        <Card className="p-12 text-center">
          <div className="inline-flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" />
            Loading designations...
          </div>
        </Card>
      ) : filteredDesignations.length === 0 ? (
        <Card className="p-12 text-center space-y-3">
          <p className="text-xs text-slate-500">No designations found.</p>
          <div>
            <Button
              variant="primary"
              size="sm"
              onClick={handleOpenCreate}
              leftIcon={<Plus className="h-3.5 w-3.5" />}
            >
              Add First Designation
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredDesignations.map((desig) => (
            <Card
              key={desig.id}
              className="border-slate-200/80 dark:border-slate-800 hover:border-blue-300 transition-all flex flex-col justify-between"
            >
              <div>
                <CardHeader className="pb-3 flex flex-row items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-blue-50 text-[#2563EB] font-mono text-[10px] font-bold border border-blue-200/70">
                        {desig.code}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-semibold">
                        {desig.gradeLevel}
                      </span>
                    </div>
                    <CardTitle className="text-sm font-bold text-[#081B4B] dark:text-white pt-1">
                      {desig.title}
                    </CardTitle>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(desig)}
                    className="uiverse-pill-btn uiverse-pill-sm text-slate-500 hover:text-[#2563EB] hover:bg-blue-50"
                    title="Edit Designation"
                    aria-label="Edit Designation"
                  >
                    <span className="uiverse-pill-icon"><Edit2 className="h-3.5 w-3.5" /></span>
                    <span className="uiverse-pill-label">Edit</span>
                  </button>
                </CardHeader>

                <CardContent className="space-y-3 text-xs pt-0">
                  <p className="text-slate-500 dark:text-slate-400 line-clamp-2">
                    {desig.description}
                  </p>

                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800 space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Department</span>
                      <span className="font-semibold text-[#081B4B] dark:text-white">
                        {desig.departmentName}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Reports To</span>
                      <span className="text-slate-700 dark:text-slate-300">
                        {desig.reportsToDesignation}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </div>

              <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1 font-semibold text-[#081B4B] dark:text-slate-200">
                  <Users className="h-3.5 w-3.5 text-[#2563EB]" /> {desig.employeeCount} Assigned
                </span>
                <span className="font-bold text-emerald-700 dark:text-emerald-400">
                  ₹{(salaryMap[desig.title] || 30000).toLocaleString("en-IN")}/mo
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Portal Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingDesig ? "Edit Designation" : "Add New Designation"}
        description="Define faculty or administrative rank, department association, and reporting hierarchy."
        size="lg"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleSave}>
              {editingDesig ? "Save Changes" : "Create Designation"}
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
              placeholder="e.g. STEM-TR"
              className="uppercase font-mono font-bold"
            />
            <Input
              label="Designation Title *"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="e.g. Robotics & STEM Trainer"
              containerClassName="sm:col-span-2"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Department"
              value={formData.departmentName}
              onChange={(e) => setFormData({ ...formData, departmentName: e.target.value })}
            />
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Grade Level"
              value={formData.gradeLevel}
              onChange={(e) => setFormData({ ...formData, gradeLevel: e.target.value })}
            />
            <Input
              label="Fixed Monthly Salary (₹)"
              type="number"
              value={formData.defaultSalary}
              onChange={(e) => setFormData({ ...formData, defaultSalary: e.target.value })}
              placeholder="e.g. 35000"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Open Vacancies"
              type="number"
              value={formData.vacancies}
              onChange={(e) => setFormData({ ...formData, vacancies: e.target.value })}
            />
            <Input
              label="Reports To"
              value={formData.reportsToDesignation}
              onChange={(e) => setFormData({ ...formData, reportsToDesignation: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Role Responsibilities
            </label>
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Key duties, academic expectations, and administrative authority..."
              className="w-full rounded-xl border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-hidden focus:border-[#2563EB] focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
};
