/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  Users,
  Search,
  Download,
  Plus,
  Mail,
  Phone,
  Calendar,
  CheckSquare,
  Square,
  Eye,
  GraduationCap,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { StaffNav } from "@/components/staff/StaffNav";
import { MOCK_EMPLOYEES, MOCK_DEPARTMENTS, MOCK_DESIGNATIONS } from "@/data/staff/mockData";

export const StaffDirectoryView: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDepartment, setSelectedDepartment] = useState("all");
  const [selectedDesignation, setSelectedDesignation] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [selectedEmployees, setSelectedEmployees] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  // Filter & Search Logic
  const filteredEmployees = useMemo(() => {
    return MOCK_EMPLOYEES.filter((emp) => {
      const matchesSearch =
        searchQuery === "" ||
        emp.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        emp.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        emp.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        emp.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (emp.teachingSubjects &&
          emp.teachingSubjects.some((s) => s.toLowerCase().includes(searchQuery.toLowerCase())));

      const matchesDept = selectedDepartment === "all" || emp.department === selectedDepartment;
      const matchesDesig = selectedDesignation === "all" || emp.designation === selectedDesignation;
      const matchesStatus = selectedStatus === "all" || emp.status === selectedStatus;

      return matchesSearch && matchesDept && matchesDesig && matchesStatus;
    }).sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [searchQuery, selectedDepartment, selectedDesignation, selectedStatus]);

  // Pagination slice
  const paginatedEmployees = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return filteredEmployees.slice(startIndex, startIndex + pageSize);
  }, [filteredEmployees, currentPage]);

  const totalPages = Math.ceil(filteredEmployees.length / pageSize);

  // Bulk Selection
  const toggleSelectAll = () => {
    if (selectedEmployees.length === paginatedEmployees.length) {
      setSelectedEmployees([]);
    } else {
      setSelectedEmployees(paginatedEmployees.map((e) => e.id));
    }
  };

  const toggleSelectEmployee = (id: string) => {
    setSelectedEmployees((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // CSV Export simulation
  const handleExportCsv = () => {
    const headers = ["Employee ID,Code,Name,Department,Designation,Type,Status,Joining Date,Phone,Email"];
    const rows = filteredEmployees.map(
      (e) =>
        `"${e.id}","${e.code}","${e.fullName}","${e.department}","${e.designation}","${e.employmentType}","${e.status}","${e.joiningDate}","${e.phone}","${e.email}"`
    );
    const csvContent = "data:text/csv;charset=utf-8," + [headers, ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `SchoolIQ_Staff_Directory_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <PageHeader
        title="Employee Directory"
        subtitle="Universal staff roster with single-identity records for teachers, administrative officers, and campus personnel."
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold shadow-2xs">
            <Users className="h-3.5 w-3.5" /> {filteredEmployees.length} Personnel Active
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <Button
              href="/staff/new"
              variant="primary"
              size="sm"
              iconOnly
              tooltip="Add New Staff"
              leftIcon={<Plus className="h-4 w-4" />}
            />
            <Button
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Export CSV"
              onClick={handleExportCsv}
              leftIcon={<Download className="h-4 w-4" />}
            />
          </div>
        }
      />

      {/* Staff Nav */}
      <StaffNav />

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {/* Omnibar Search */}
          <div className="md:col-span-2 relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search by name, ID (EMP-0101), subject, or email..."
              className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-electric-blue/20 focus:border-electric-blue"
            />
          </div>

          {/* Department Filter */}
          <div>
            <select
              value={selectedDepartment}
              onChange={(e) => {
                setSelectedDepartment(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full py-2 px-3 text-xs rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-electric-blue/20"
            >
              <option value="all">All Departments</option>
              {MOCK_DEPARTMENTS.map((dept) => (
                <option key={dept.id} value={dept.name}>
                  {dept.name}
                </option>
              ))}
            </select>
          </div>

          {/* Designation Filter */}
          <div>
            <select
              value={selectedDesignation}
              onChange={(e) => {
                setSelectedDesignation(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full py-2 px-3 text-xs rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-electric-blue/20"
            >
              <option value="all">All Designations</option>
              {MOCK_DESIGNATIONS.map((desig) => (
                <option key={desig.id} value={desig.title}>
                  {desig.title}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div>
            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full py-2 px-3 text-xs rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-electric-blue/20"
            >
              <option value="all">All Statuses</option>
              <option value="Active">Active</option>
              <option value="On Leave">On Leave</option>
              <option value="Probation">Probation</option>
              <option value="Notice Period">Notice Period</option>
              <option value="Inactive">Inactive</option>
              <option value="Resigned">Resigned</option>
            </select>
          </div>
        </div>

        {/* Selected Items Batch Floating Toolbar */}
        {selectedEmployees.length > 0 && (
          <div className="flex items-center justify-between p-2.5 rounded-lg bg-blue-50 border border-blue-200 animate-in fade-in duration-200">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-900">
              <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[11px] font-bold">
                {selectedEmployees.length}
              </span>
              <span>Employees Selected for Bulk Action</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleExportCsv}
                className="px-2.5 py-1 text-xs font-medium rounded-md bg-white border border-blue-200 text-blue-700 hover:bg-blue-100/50"
              >
                Export Selected
              </button>
              <button
                onClick={() => alert(`Broadcast SMS initiated to ${selectedEmployees.length} selected employees.`)}
                className="px-2.5 py-1 text-xs font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700"
              >
                Send Staff Notice
              </button>
              <button
                onClick={() => setSelectedEmployees([])}
                className="px-2 py-1 text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                Deselect
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Directory Table */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4 w-10">
                  <button onClick={toggleSelectAll} className="text-slate-400 hover:text-deep-navy">
                    {selectedEmployees.length === paginatedEmployees.length && paginatedEmployees.length > 0 ? (
                      <CheckSquare className="h-4 w-4 text-electric-blue" />
                    ) : (
                      <Square className="h-4 w-4" />
                    )}
                  </button>
                </th>
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Designation & Dept</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Joining Date</th>
                <th className="py-3 px-4">Workload / Class</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {paginatedEmployees.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    No employees matched your search query or filters.
                  </td>
                </tr>
              ) : (
                paginatedEmployees.map((emp) => {
                  const isSelected = selectedEmployees.includes(emp.id);

                  return (
                    <tr
                      key={emp.id}
                      className={`hover:bg-slate-50/70 transition-colors ${
                        isSelected ? "bg-blue-50/40" : ""
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="py-3 px-4">
                        <button
                          onClick={() => toggleSelectEmployee(emp.id)}
                          className="text-slate-400 hover:text-deep-navy"
                        >
                          {isSelected ? (
                            <CheckSquare className="h-4 w-4 text-electric-blue" />
                          ) : (
                            <Square className="h-4 w-4" />
                          )}
                        </button>
                      </td>

                      {/* Employee Identification */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={emp.avatarUrl}
                            alt={emp.fullName}
                            className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                          <div>
                            <Link
                              href={`/staff/${emp.id}`}
                              className="font-bold text-deep-navy hover:text-electric-blue text-xs flex items-center gap-1.5"
                            >
                              {emp.fullName}
                              {emp.category === "Teaching" && (
                                <span className="p-0.5 rounded bg-blue-50 text-blue-600" title="Teaching Faculty">
                                  <GraduationCap className="h-3 w-3" />
                                </span>
                              )}
                            </Link>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-[10px] font-bold text-slate-500 font-mono">
                                {emp.id}
                              </span>
                              <span className="text-[10px] text-slate-400 font-mono">
                                (Code: {emp.code})
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Designation & Department */}
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800">{emp.designation}</div>
                        <div className="text-[11px] text-slate-500">{emp.department}</div>
                      </td>

                      {/* Employment Type */}
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                          {emp.employmentType}
                        </span>
                      </td>

                      {/* Contact */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1 text-[11px] text-slate-700">
                          <Phone className="h-3 w-3 text-slate-400" />
                          <span>{emp.phone}</span>
                        </div>
                        <div className="flex items-center gap-1 text-[10px] text-slate-400 mt-0.5 truncate max-w-[150px]">
                          <Mail className="h-3 w-3 text-slate-400" />
                          <span>{emp.email}</span>
                        </div>
                      </td>

                      {/* Joining Date */}
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                        {emp.joiningDate}
                      </td>

                      {/* Workload / Class Teacher */}
                      <td className="py-3 px-4">
                        {emp.isClassTeacher && emp.assignedClassTeacherOf ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                            CT: {emp.assignedClassTeacherOf.class}-{emp.assignedClassTeacherOf.section}
                          </span>
                        ) : emp.weeklyTeachingHours ? (
                          <span className="text-[11px] text-slate-600 font-medium">
                            {emp.weeklyTeachingHours} hrs/wk ({emp.allocatedPeriods} periods)
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">Non-teaching</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4">
                        <StatusBadge
                          status={
                            emp.status === "Active"
                              ? "success"
                              : emp.status === "On Leave"
                              ? "warning"
                              : emp.status === "Probation"
                              ? "info"
                              : "neutral"
                          }
                          label={emp.status}
                        />
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            href={`/staff/${emp.id}`}
                            variant="outline"
                            size="sm"
                            className="h-7 px-2.5 text-[11px]"
                            leftIcon={<Eye className="h-3 w-3" />}
                          >
                            View
                          </Button>
                          <Button
                            href={`/staff/timetable?teacher=${emp.id}`}
                            variant="secondary"
                            size="sm"
                            className="h-7 px-2 text-[11px]"
                            title="View Timetable"
                          >
                            <Calendar className="h-3 w-3" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination footer */}
        <div className="p-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 bg-slate-50/50">
          <div>
            Showing <span className="font-semibold">{Math.min(filteredEmployees.length, (currentPage - 1) * pageSize + 1)}</span> to{" "}
            <span className="font-semibold">{Math.min(filteredEmployees.length, currentPage * pageSize)}</span> of{" "}
            <span className="font-semibold">{filteredEmployees.length}</span> staff members
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-2.5 py-1 rounded border border-slate-200 bg-white disabled:opacity-40 text-xs font-medium hover:bg-slate-50"
            >
              Previous
            </button>
            <span className="px-3 py-1 font-semibold text-deep-navy">
              {currentPage} / {Math.max(1, totalPages)}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages}
              className="px-2.5 py-1 rounded border border-slate-200 bg-white disabled:opacity-40 text-xs font-medium hover:bg-slate-50"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
