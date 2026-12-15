"use client";

import React, { useState } from "react";
import {
  Award,
  Plus,
  Edit2,
  Search,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { StaffNav } from "@/components/staff/StaffNav";
import { MOCK_DESIGNATIONS, MOCK_DEPARTMENTS } from "@/data/staff/mockData";
import { Designation } from "@/types/staff";

export const DesignationManagementView: React.FC = () => {
  const [designations, setDesignations] = useState<Designation[]>(MOCK_DESIGNATIONS);
  const [searchQuery, setSearchQuery] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDesig, setEditingDesig] = useState<Designation | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    code: "",
    title: "",
    departmentName: "Department of Science",
    category: "Teaching" as const,
    gradeLevel: "Grade 1 (Senior Faculty)",
    reportsToDesignation: "Vice Principal (Academics)",
    vacancies: "2",
    description: "",
  });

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
      departmentName: "Department of Science",
      category: "Teaching",
      gradeLevel: "Grade 1 (Senior Faculty)",
      reportsToDesignation: "Vice Principal (Academics)",
      vacancies: "1",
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
      category: desig.category as "Teaching",
      gradeLevel: desig.gradeLevel,
      reportsToDesignation: desig.reportsToDesignation,
      vacancies: desig.vacancies.toString(),
      description: desig.description,
    });
    setIsModalOpen(true);
  };

  const handleSave = () => {
    if (!formData.title || !formData.code) {
      alert("Please provide Title and Code.");
      return;
    }

    if (editingDesig) {
      setDesignations((prev) =>
        prev.map((d) =>
          d.id === editingDesig.id
            ? {
                ...d,
                code: formData.code.toUpperCase(),
                title: formData.title,
                departmentName: formData.departmentName,
                category: formData.category,
                gradeLevel: formData.gradeLevel,
                reportsToDesignation: formData.reportsToDesignation,
                vacancies: parseInt(formData.vacancies, 10) || 0,
                description: formData.description,
              }
            : d
        )
      );
    } else {
      const newDesig: Designation = {
        id: `desig-${Date.now()}`,
        code: formData.code.toUpperCase(),
        title: formData.title,
        departmentId: "dept-sci",
        departmentName: formData.departmentName,
        category: formData.category,
        gradeLevel: formData.gradeLevel,
        reportsToDesignation: formData.reportsToDesignation,
        employeeCount: 0,
        vacancies: parseInt(formData.vacancies, 10) || 0,
        description: formData.description || "SchoolIQ designated post",
      };
      setDesignations((prev) => [newDesig, ...prev]);
    }

    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Designation & Cadre Hierarchy"
        subtitle="Standardize academic ranks, pay scale levels, reporting relationships, and open vacancy allocations."
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold">
            <Award className="h-3.5 w-3.5" /> {designations.length} Active Ranks
          </span>
        }
        actions={
          <Button
            variant="primary"
            size="sm"
            iconOnly
            tooltip="Add Designation"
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
            placeholder="Search designations (PGT, TGT, PRT, Senior Accountant)..."
            className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </div>
        <div className="text-xs text-slate-500 font-medium">
          Showing <strong>{filteredDesignations.length}</strong> of {designations.length} designations
        </div>
      </div>

      {/* Designation Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredDesignations.map((desig) => (
          <Card
            key={desig.id}
            className="shadow-2xs border-slate-200 hover:border-indigo-200 hover:shadow-xs transition-all flex flex-col justify-between"
          >
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center font-bold text-xs font-mono">
                    {desig.code}
                  </div>
                  <div>
                    <CardTitle className="text-sm font-bold text-deep-navy">{desig.title}</CardTitle>
                    <span className="text-[11px] text-slate-400 font-medium">{desig.departmentName}</span>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700">
                  {desig.gradeLevel}
                </span>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 text-xs">
              <p className="text-slate-600 line-clamp-2 leading-relaxed">{desig.description}</p>

              {/* Hierarchy */}
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] flex items-center justify-between">
                <span className="text-slate-400 font-medium">Reports To:</span>
                <span className="font-semibold text-slate-800">{desig.reportsToDesignation}</span>
              </div>

              {/* Employee Count & Vacancies */}
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-lg bg-blue-50/70 border border-blue-100 flex items-center justify-between">
                  <span className="text-slate-600 font-medium">Employees:</span>
                  <span className="font-bold text-blue-900 text-sm">{desig.employeeCount}</span>
                </div>
                <div className="p-2.5 rounded-lg bg-amber-50/70 border border-amber-100 flex items-center justify-between">
                  <span className="text-slate-600 font-medium">Vacancies:</span>
                  <span className="font-bold text-amber-900 text-sm">{desig.vacancies}</span>
                </div>
              </div>

              {/* Actions Footer */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <Button
                  href={`/staff/directory?designation=${encodeURIComponent(desig.title)}`}
                  variant="outline"
                  size="sm"
                  className="h-7 text-[11px]"
                >
                  View Staff ({desig.employeeCount})
                </Button>
                <button
                  onClick={() => handleOpenEdit(desig)}
                  className="p-1.5 text-slate-400 hover:text-deep-navy rounded hover:bg-slate-100"
                  title="Edit Designation"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-deep-navy text-base">
                {editingDesig ? "Edit Designation" : "Add New Designation"}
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
                    placeholder="e.g. PGT-CHEM"
                    className="w-full p-2 rounded-lg border border-slate-200 uppercase font-mono font-bold"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Designation Title *</label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="e.g. Post Graduate Teacher (Chemistry)"
                    className="w-full p-2 rounded-lg border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Associated Department</label>
                  <select
                    value={formData.departmentName}
                    onChange={(e) => setFormData({ ...formData, departmentName: e.target.value })}
                    className="w-full p-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {MOCK_DEPARTMENTS.map((dept) => (
                      <option key={dept.id} value={dept.name}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Grade Level</label>
                  <input
                    type="text"
                    value={formData.gradeLevel}
                    onChange={(e) => setFormData({ ...formData, gradeLevel: e.target.value })}
                    placeholder="e.g. Grade 1 (Senior Faculty)"
                    className="w-full p-2 rounded-lg border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Reports To Designation</label>
                  <input
                    type="text"
                    value={formData.reportsToDesignation}
                    onChange={(e) => setFormData({ ...formData, reportsToDesignation: e.target.value })}
                    className="w-full p-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Open Vacancies</label>
                  <input
                    type="number"
                    value={formData.vacancies}
                    onChange={(e) => setFormData({ ...formData, vacancies: e.target.value })}
                    className="w-full p-2 rounded-lg border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Responsibilities & Role Profile</label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Responsibilities, qualification prerequisites, and evaluation metrics..."
                  className="w-full p-2 rounded-lg border border-slate-200"
                />
              </div>
            </div>

            <div className="pt-3 border-t flex items-center justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setIsModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleSave}>
                {editingDesig ? "Save Changes" : "Create Designation"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
