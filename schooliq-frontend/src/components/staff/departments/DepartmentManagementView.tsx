/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState } from "react";
import {
  Building2,
  Plus,
  Edit2,
  MapPin,
  Search,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { StaffNav } from "@/components/staff/StaffNav";
import { MOCK_DEPARTMENTS, MOCK_EMPLOYEES } from "@/data/staff/mockData";
import { Department, StaffCategory } from "@/types/staff";

export const DepartmentManagementView: React.FC = () => {
  const [departments, setDepartments] = useState<Department[]>(MOCK_DEPARTMENTS);
  const [searchQuery, setSearchQuery] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);

  // Form State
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
      headOfDepartmentName: "Dr. Rajesh Sharma",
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
      headOfDepartmentName: dept.headOfDepartmentName || "",
      location: dept.location,
      description: dept.description,
    });
    setIsModalOpen(true);
  };

  const handleSave = () => {
    if (!formData.name || !formData.code) {
      alert("Please enter Department Name and Code.");
      return;
    }

    if (editingDept) {
      setDepartments((prev) =>
        prev.map((d) =>
          d.id === editingDept.id
            ? {
                ...d,
                code: formData.code.toUpperCase(),
                name: formData.name,
                category: formData.category,
                headOfDepartmentName: formData.headOfDepartmentName,
                location: formData.location,
                description: formData.description,
              }
            : d
        )
      );
    } else {
      const newDept: Department = {
        id: `dept-${Date.now()}`,
        code: formData.code.toUpperCase(),
        name: formData.name,
        category: formData.category,
        headOfDepartmentName: formData.headOfDepartmentName,
        totalEmployees: 1,
        teachingStaffCount: formData.category === "Teaching" ? 1 : 0,
        nonTeachingStaffCount: formData.category !== "Teaching" ? 1 : 0,
        location: formData.location || "Academic Wing",
        description: formData.description || "SchoolIQ functional department",
        status: "Active",
      };
      setDepartments((prev) => [newDept, ...prev]);
    }

    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Department & Faculty Wings"
        subtitle="Organize school hierarchy across academic disciplines, operational wings, and administrative branches."
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold">
            <Building2 className="h-3.5 w-3.5" /> {departments.length} Operational Departments
          </span>
        }
        actions={
          <Button
            variant="primary"
            size="sm"
            iconOnly
            tooltip="Create Department"
            onClick={handleOpenCreate}
            leftIcon={<Plus className="h-4 w-4" />}
          />
        }
      />

      <StaffNav />

      {/* Search Bar */}
      <div className="flex items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search departments by name, code (SCI, MATH) or HOD..."
            className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </div>
        <div className="text-xs text-slate-500 font-medium">
          Showing <strong>{filteredDepartments.length}</strong> of {departments.length} departments
        </div>
      </div>

      {/* Department Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredDepartments.map((dept) => (
          <Card
            key={dept.id}
            className="shadow-2xs border-slate-200 hover:border-blue-200 hover:shadow-xs transition-all flex flex-col justify-between"
          >
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-200 text-electric-blue flex items-center justify-center font-bold text-xs font-mono">
                    {dept.code}
                  </div>
                  <div>
                    <CardTitle className="text-sm font-bold text-deep-navy">{dept.name}</CardTitle>
                    <span className="text-[11px] text-slate-400 font-medium">{dept.category} Wing</span>
                  </div>
                </div>
                <StatusBadge status={dept.status === "Active" ? "success" : "neutral"} label={dept.status} />
              </div>
            </CardHeader>

            <CardContent className="space-y-4 text-xs">
              <p className="text-slate-600 line-clamp-2 leading-relaxed">{dept.description}</p>

              {/* HOD info */}
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div>
                  <div className="text-[10px] uppercase font-bold text-slate-400">Head of Department (HOD)</div>
                  <div className="font-bold text-slate-800 text-xs mt-0.5">
                    {dept.headOfDepartmentName || "Not Assigned"}
                  </div>
                </div>
                {dept.headOfDepartmentAvatar && (
                  <img
                    src={dept.headOfDepartmentAvatar}
                    alt={dept.headOfDepartmentName || "HOD"}
                    className="w-8 h-8 rounded-full object-cover border border-slate-200"
                  />
                )}
              </div>

              {/* Counts & Location */}
              <div className="grid grid-cols-2 gap-2 text-slate-600">
                <div className="p-2 rounded bg-blue-50/60 border border-blue-100 flex items-center justify-between">
                  <span className="text-[11px]">Staff:</span>
                  <span className="font-bold text-blue-900">{dept.totalEmployees}</span>
                </div>
                <div className="p-2 rounded bg-indigo-50/60 border border-indigo-100 flex items-center justify-between">
                  <span className="text-[11px]">Faculty:</span>
                  <span className="font-bold text-indigo-900">{dept.teachingStaffCount}</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{dept.location}</span>
              </div>

              {/* Actions footer */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <Button
                  href={`/staff/directory?department=${encodeURIComponent(dept.name)}`}
                  variant="outline"
                  size="sm"
                  className="h-7 text-[11px]"
                >
                  View Staff ({dept.totalEmployees})
                </Button>
                <button
                  onClick={() => handleOpenEdit(dept)}
                  className="p-1.5 text-slate-400 hover:text-deep-navy rounded hover:bg-slate-100"
                  title="Edit Department"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Create / Edit Department Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-deep-navy text-base">
                {editingDept ? "Edit Department" : "Create New Department"}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Code *</label>
                  <input
                    type="text"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    placeholder="e.g. ROB"
                    className="w-full p-2 rounded-lg border border-slate-200 uppercase font-mono font-bold"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Department Name *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Department of Robotics & AI"
                    className="w-full p-2 rounded-lg border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Cadre Category</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value as StaffCategory })}
                    className="w-full p-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="Teaching">Teaching Faculty</option>
                    <option value="Administrative">Administrative</option>
                    <option value="Non-Teaching">Non-Teaching</option>
                    <option value="Support">Support & Logistics</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Head of Department (HOD)</label>
                  <select
                    value={formData.headOfDepartmentName}
                    onChange={(e) => setFormData({ ...formData, headOfDepartmentName: e.target.value })}
                    className="w-full p-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {MOCK_EMPLOYEES.map((emp) => (
                      <option key={emp.id} value={emp.fullName}>
                        {emp.fullName} ({emp.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Campus Location</label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder="e.g. Innovation Block C, 3rd Floor"
                  className="w-full p-2 rounded-lg border border-slate-200"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Scope & Description</label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Brief summary of syllabus coverage, laboratories, and objectives..."
                  className="w-full p-2 rounded-lg border border-slate-200"
                />
              </div>
            </div>

            <div className="pt-3 border-t flex items-center justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setIsModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleSave}>
                {editingDept ? "Save Changes" : "Create Department"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
