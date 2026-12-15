"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  GraduationCap,
  Users,
  Download,
  Filter,
} from "lucide-react";
import { MOCK_PROMOTION_CANDIDATES } from "@/data/students/mockData";
import { PromotionCandidate } from "@/types/students";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DataTable, Column } from "@/components/ui/DataTable";
import { StudentsNav } from "../StudentsNav";

export const StudentPromotionView: React.FC = () => {
  const [sourceSession, setSourceSession] = useState("2026-2027");
  const [targetSession, setTargetSession] = useState("2027-2028");
  const [sourceClass, setSourceClass] = useState("Class 4");
  const [targetClass, setTargetClass] = useState("Class 5");

  const [candidates, setCandidates] = useState<PromotionCandidate[]>(
    MOCK_PROMOTION_CANDIDATES
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [promotedSuccess, setPromotedSuccess] = useState(false);

  // Bulk Promote Selected Students
  const handleBulkPromote = () => {
    if (selectedIds.length === 0) return;
    setCandidates((prev) =>
      prev.map((c) =>
        selectedIds.includes(c.studentId)
          ? { ...c, eligible: true, targetClass }
          : c
      )
    );
    setPromotedSuccess(true);
    setTimeout(() => setPromotedSuccess(false), 4000);
  };

  const handleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedIds.length === candidates.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(candidates.map((c) => c.studentId));
    }
  };

  const columns: Column<PromotionCandidate>[] = [
    {
      key: "studentName",
      header: "Student Identity",
      render: (item) => (
        <div>
          <Link
            href={`/academics/students/${item.studentId}`}
            className="font-semibold text-slate-900 hover:text-blue-600 text-xs transition-colors"
          >
            {item.studentName || item.fullName}
          </Link>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="font-mono text-[11px] text-slate-500">
              {item.admissionNumber}
            </span>
            <span className="text-slate-300">•</span>
            <span className="text-[11px] text-slate-500">
              Roll #{item.currentRollNumber}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: "currentClass",
      header: "Current Placement",
      render: (item) => (
        <span className="text-xs font-medium text-slate-800">
          {item.currentClass} - {item.currentSection}
        </span>
      ),
    },
    {
      key: "currentAttendancePercentage",
      header: "Attendance",
      render: (item) => {
        const att = item.currentAttendancePercentage ?? item.attendancePercentage ?? 90;
        return (
          <span
            className={`text-xs font-semibold ${att >= 75 ? "text-emerald-700" : "text-rose-700"
              }`}
          >
            {att}%
          </span>
        );
      },
    },
    {
      key: "academicGrade",
      header: "Final Term Grade",
      render: (item) => (
        <span className="text-xs font-bold text-blue-700">
          {item.academicGrade}
        </span>
      ),
    },
    {
      key: "eligible",
      header: "Promotion Eligibility",
      render: (item) => (
        <div>
          <StatusBadge
            variant={item.eligible ? "success" : "warning"}
          >
            {item.eligible ? "Eligible" : "Under Review"}
          </StatusBadge>
          {item.remarks && (
            <p className="text-[10px] text-slate-500 mt-0.5 truncate max-w-[150px]">
              {item.remarks}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "targetClass",
      header: "Assigned Next Class",
      render: (item) => (
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded-md border border-teal-200">
            {item.targetClass} - {item.targetSection}
          </span>
          <span className="text-[11px] font-mono text-slate-500">
            #{item.targetRollNumber}
          </span>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Student Promotion Workflow"
        subtitle="Advance enrolled cohorts into the next academic session while strictly preserving permanent identity records."
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Academics", href: "/academics" },
          { label: "Students", href: "/academics/students" },
          { label: "Promotion Workflow" },
        ]}
      />

      {/* Subnav */}
      <StudentsNav />

      {/* Permanent Identity Guarantee Box */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-[#081B4B] to-[#0E357E] text-white flex items-start justify-between gap-4 shadow-sm">
        <div className="flex items-start gap-3.5">
          <div className="h-10 w-10 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center shrink-0 border border-white/20">
            <ShieldCheck className="h-5 w-5 text-teal-300" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-white">
              Permanent Identity Record Guarantee
            </h3>
            <p className="text-xs text-slate-200 mt-0.5">
              Promotion advances the student&apos;s active placement (Session, Class, Section, Roll No) while preserving their invariant Permanent Admission Number (`ADM-XXXX`). Prior sessions are automatically archived into historical academic records.
            </p>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            iconOnly
            tooltip="Export Promotion Roll"
            className="bg-white/10 text-white border-white/20 hover:bg-white/20 hover:text-white"
            leftIcon={<Download className="h-4 w-4" />}
          />
        </div>
      </div>

      {promotedSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-xl flex items-center gap-3 text-emerald-900 text-xs animate-in fade-in duration-200">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
          <div>
            <span className="font-bold block">
              Promotion Batch Executed Successfully!
            </span>
            <span>
              {selectedIds.length} students have been advanced to {targetClass}{" "}
              ({targetSession}). Permanent student records updated.
            </span>
          </div>
        </div>
      )}

      {/* Promotion Parameters Selector Panel */}
      <Card className="p-5 bg-white border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Filter className="h-4 w-4 text-[#2563EB]" />
          <h3 className="font-bold text-sm text-slate-900">
            Promotion Parameters & Target Batch Configuration
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Select
            label="Current Session"
            value={sourceSession}
            onChange={(e) => setSourceSession(e.target.value)}
          >
            <option value="2026-2027">2026-2027 (Current Active)</option>
          </Select>

          <Select
            label="Current Class"
            value={sourceClass}
            onChange={(e) => setSourceClass(e.target.value)}
          >
            <option value="Class 4">Class 4</option>
            <option value="Class 5">Class 5</option>
            <option value="Class 6">Class 6</option>
            <option value="Class 7">Class 7</option>
            <option value="Class 8">Class 8</option>
            <option value="Class 9">Class 9</option>
            <option value="Class 10">Class 10</option>
            <option value="Class 11">Class 11</option>
          </Select>

          <Select
            label="Target Session"
            value={targetSession}
            onChange={(e) => setTargetSession(e.target.value)}
          >
            <option value="2027-2028">2027-2028 (Upcoming Session)</option>
          </Select>

          <Select
            label="Target Class"
            value={targetClass}
            onChange={(e) => setTargetClass(e.target.value)}
          >
            <option value="Class 5">Class 5</option>
            <option value="Class 6">Class 6</option>
            <option value="Class 7">Class 7</option>
            <option value="Class 8">Class 8</option>
            <option value="Class 9">Class 9</option>
            <option value="Class 10">Class 10</option>
            <option value="Class 11">Class 11</option>
            <option value="Class 12">Class 12</option>
          </Select>
        </div>
      </Card>

      {/* Cohort Stats Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <Card className="p-4 bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Total Candidates
              </p>
              <h4 className="text-2xl font-bold text-slate-900 mt-1">
                {candidates.length}
              </h4>
            </div>
            <div className="h-10 w-10 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center">
              <Users className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4 bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Eligible for Promotion
              </p>
              <h4 className="text-2xl font-bold text-emerald-600 mt-1">
                {candidates.filter((c) => c.eligible).length}
              </h4>
            </div>
            <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <GraduationCap className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4 bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Review / Hold Required
              </p>
              <h4 className="text-2xl font-bold text-amber-600 mt-1">
                {candidates.filter((c) => !c.eligible).length}
              </h4>
            </div>
            <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>
        </Card>
      </div>

      {/* Bulk Action Controls */}
      {selectedIds.length > 0 && (
        <div className="flex items-center justify-between bg-blue-50 border border-blue-200 rounded-xl px-4 py-2.5 text-xs text-blue-900">
          <span className="font-semibold">
            {selectedIds.length} promotion candidates selected
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              onClick={handleBulkPromote}
              leftIcon={<ArrowUpRight className="h-4 w-4" />}
            >
              Promote Selected to {targetClass}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedIds([])}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* Candidates Data Table */}
      <DataTable
        columns={columns}
        data={candidates}
        rowKey={(item) => item.studentId}
        selectedIds={selectedIds}
        onSelectRow={handleSelectRow}
        onSelectAll={handleSelectAll}
      />
    </div>
  );
};
