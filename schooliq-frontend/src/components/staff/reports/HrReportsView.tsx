"use client";

import React, { useState } from "react";
import {
  FileSpreadsheet,
  Download,
  Printer,
  Users,
  Building2,
  Clock,
  TrendingUp,
  Calendar,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { StaffNav } from "@/components/staff/StaffNav";
import {
  MOCK_EMPLOYEES,
  MOCK_DEPARTMENTS,
  MOCK_MONTHLY_ATTENDANCE_TREND,
  MOCK_STAFF_JOINING_TREND,
} from "@/data/staff/mockData";

export const HrReportsView: React.FC = () => {
  const [activeReport, setActiveReport] = useState<
    "workforce" | "department" | "attendance" | "leave" | "attrition"
  >("workforce");

  const handleExportReport = () => {
    alert(`Exporting ${activeReport.toUpperCase()} report as Excel/CSV.`);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title="Human Resources Intelligence & Compliance Reports"
        subtitle="CBSE affiliation audits, teacher qualification ratios, payroll demographics, and leave utilization analytics."
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold">
            <FileSpreadsheet className="h-3.5 w-3.5" /> CBSE Compliance Certified
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Print Report"
              onClick={handlePrint}
              leftIcon={<Printer className="h-4 w-4" />}
            />
            <Button
              variant="primary"
              size="sm"
              iconOnly
              tooltip="Export CSV Ledger"
              onClick={handleExportReport}
              leftIcon={<Download className="h-4 w-4" />}
            />
          </div>
        }
      />

      <StaffNav />

      {/* Report Selection Tabs Bar */}
      <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-200 pb-2 scrollbar-none text-xs">
        {[
          { id: "workforce", label: "Workforce Demographics", icon: Users },
          { id: "department", label: "Department-wise Staffing", icon: Building2 },
          { id: "attendance", label: "Attendance & Punctuality", icon: Clock },
          { id: "leave", label: "Leave Liabilities & Quota", icon: Calendar },
          { id: "attrition", label: "Hiring & Retention Analysis", icon: TrendingUp },
        ].map((rep) => {
          const Icon = rep.icon;
          const isActive = activeReport === rep.id;

          return (
            <button
              key={rep.id}
              onClick={() => setActiveReport(rep.id as typeof activeReport)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-semibold transition-all whitespace-nowrap ${
                isActive
                  ? "bg-deep-navy text-white shadow-xs font-bold"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{rep.label}</span>
            </button>
          );
        })}
      </div>

      {/* REPORT 1: WORKFORCE DEMOGRAPHICS */}
      {activeReport === "workforce" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
              <span className="text-xs text-slate-500 font-medium">Total Staff Strength</span>
              <div className="text-2xl font-bold text-deep-navy mt-1">{MOCK_EMPLOYEES.length * 12}</div>
              <span className="text-[11px] text-slate-400">142 Sanctioned posts</span>
            </div>
            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
              <span className="text-xs text-slate-500 font-medium">B.Ed / CTET Qualified</span>
              <div className="text-2xl font-bold text-emerald-600 mt-1">100%</div>
              <span className="text-[11px] text-emerald-700 font-semibold">CBSE Norm Compliant</span>
            </div>
            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
              <span className="text-xs text-slate-500 font-medium">Postgraduate / Ph.D. Faculty</span>
              <div className="text-2xl font-bold text-indigo-700 mt-1">68.4%</div>
              <span className="text-[11px] text-indigo-600 font-medium">67 Senior Teachers</span>
            </div>
            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
              <span className="text-xs text-slate-500 font-medium">Student-Teacher Ratio (STR)</span>
              <div className="text-2xl font-bold text-deep-navy mt-1">19 : 1</div>
              <span className="text-[11px] text-emerald-600 font-semibold">Exceeds 30:1 CBSE Norm</span>
            </div>
          </div>

          <Card className="shadow-2xs border-slate-200">
            <CardHeader>
              <CardTitle className="text-base font-bold text-deep-navy">Workforce Ledger & Qualification Distribution</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b text-slate-500 font-semibold uppercase text-[11px]">
                      <th className="py-3 px-4">Faculty Member</th>
                      <th className="py-3 px-4">Cadre & Department</th>
                      <th className="py-3 px-4">Highest Qualification</th>
                      <th className="py-3 px-4">Total Experience</th>
                      <th className="py-3 px-4">Aadhaar (UIDAI)</th>
                      <th className="py-3 px-4">Employment Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {MOCK_EMPLOYEES.map((e) => (
                      <tr key={e.id} className="hover:bg-slate-50/60">
                        <td className="py-3 px-4 font-bold text-deep-navy">
                          {e.fullName}
                          <div className="text-[10px] text-slate-400 font-mono font-normal">{e.id}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-800">{e.designation}</div>
                          <div className="text-[11px] text-slate-500">{e.department}</div>
                        </td>
                        <td className="py-3 px-4 font-semibold text-indigo-900">{e.highestQualification}</td>
                        <td className="py-3 px-4 text-slate-700">{e.totalExperienceYears} Years</td>
                        <td className="py-3 px-4 font-mono text-slate-600">{e.aadhaarNumber || "Verified"}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">
                            {e.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* REPORT 2: DEPARTMENT-WISE STAFFING */}
      {activeReport === "department" && (
        <Card className="shadow-2xs border-slate-200">
          <CardHeader>
            <CardTitle className="text-base font-bold text-deep-navy">Department Capacity & Staffing Audit</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b text-slate-500 font-semibold uppercase text-[11px]">
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Head of Department</th>
                    <th className="py-3 px-4 text-center">Total Staff</th>
                    <th className="py-3 px-4 text-center">Teaching</th>
                    <th className="py-3 px-4 text-center">Non-Teaching</th>
                    <th className="py-3 px-4">Campus Wing</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {MOCK_DEPARTMENTS.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 font-bold text-deep-navy">
                        {d.name}
                        <div className="text-[10px] text-slate-400 font-mono font-normal">Code: {d.code}</div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800">{d.headOfDepartmentName}</td>
                      <td className="py-3 px-4 text-center font-bold text-slate-900">{d.totalEmployees}</td>
                      <td className="py-3 px-4 text-center font-bold text-blue-600">{d.teachingStaffCount}</td>
                      <td className="py-3 px-4 text-center text-slate-600">{d.nonTeachingStaffCount}</td>
                      <td className="py-3 px-4 text-slate-600">{d.location}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">
                          {d.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* REPORT 3: ATTENDANCE & PUNCTUALITY */}
      {activeReport === "attendance" && (
        <Card className="shadow-2xs border-slate-200">
          <CardHeader>
            <CardTitle className="text-base font-bold text-deep-navy">Faculty Punctuality & Monthly Compliance Trends</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b text-slate-500 font-semibold uppercase text-[11px]">
                    <th className="py-3 px-4">Month</th>
                    <th className="py-3 px-4 text-center">Overall Compliance</th>
                    <th className="py-3 px-4 text-center">Teaching Faculty</th>
                    <th className="py-3 px-4 text-center">Non-Teaching Staff</th>
                    <th className="py-3 px-4">Audit Rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {MOCK_MONTHLY_ATTENDANCE_TREND.map((m) => (
                    <tr key={m.month} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 font-bold text-deep-navy">{m.month} 2026</td>
                      <td className="py-3 px-4 text-center font-bold text-slate-900">{m.attendance}%</td>
                      <td className="py-3 px-4 text-center font-bold text-blue-600">{m.teaching}%</td>
                      <td className="py-3 px-4 text-center text-slate-600">{m.nonTeaching}%</td>
                      <td className="py-3 px-4">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800">
                          Exemplary Punctuality
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* REPORT 4: LEAVE UTILIZATION */}
      {activeReport === "leave" && (
        <Card className="shadow-2xs border-slate-200">
          <CardHeader>
            <CardTitle className="text-base font-bold text-deep-navy">Annual Leave Quota Consumption Ledger</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b text-slate-500 font-semibold uppercase text-[11px]">
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4 text-center">Casual Leave (CL)</th>
                    <th className="py-3 px-4 text-center">Sick Leave (SL)</th>
                    <th className="py-3 px-4 text-center">Earned Leave (EL)</th>
                    <th className="py-3 px-4 text-center">Total Remaining</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {MOCK_EMPLOYEES.map((e) => {
                    const cl = e.leaveBalances.find((l) => l.leaveType === "Casual Leave");
                    const sl = e.leaveBalances.find((l) => l.leaveType === "Sick Leave");
                    const el = e.leaveBalances.find((l) => l.leaveType === "Earned Leave");
                    const totalAvail = e.leaveBalances.reduce((acc, l) => acc + l.available, 0);

                    return (
                      <tr key={e.id} className="hover:bg-slate-50/60">
                        <td className="py-3 px-4 font-bold text-deep-navy">
                          {e.fullName}
                          <div className="text-[10px] text-slate-400 font-mono font-normal">{e.id}</div>
                        </td>
                        <td className="py-3 px-4 text-center">
                          {cl?.available || 0} / {cl?.totalQuota || 12}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {sl?.available || 0} / {sl?.totalQuota || 10}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {el?.available || 0} / {el?.totalQuota || 15}
                        </td>
                        <td className="py-3 px-4 text-center font-bold text-emerald-700">
                          {totalAvail} Days Available
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* REPORT 5: HIRING & ATTRITION */}
      {activeReport === "attrition" && (
        <Card className="shadow-2xs border-slate-200">
          <CardHeader>
            <CardTitle className="text-base font-bold text-deep-navy">Historical Faculty Growth & Retention Metrics</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b text-slate-500 font-semibold uppercase text-[11px]">
                    <th className="py-3 px-4">Academic Year</th>
                    <th className="py-3 px-4 text-center">New Onboardings</th>
                    <th className="py-3 px-4 text-center">Voluntary Exits</th>
                    <th className="py-3 px-4 text-center">Annual Retention Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {MOCK_STAFF_JOINING_TREND.map((j) => (
                    <tr key={j.year} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 font-bold text-deep-navy">Session {j.year}</td>
                      <td className="py-3 px-4 text-center font-bold text-blue-600">+{j.count} Staff</td>
                      <td className="py-3 px-4 text-center text-slate-500">1 - 2 Staff</td>
                      <td className="py-3 px-4 text-center font-bold text-emerald-700">94.8%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
