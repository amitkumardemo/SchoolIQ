/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState } from "react";
import {
  Users,
  GraduationCap,
  Briefcase,
  Mail,
  Phone,
  Calendar,
  CalendarDays,
  Clock,
  Award,
  FileText,
  TrendingUp,
  Printer,
  ShieldCheck,
  Download,
  BookOpen,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { StaffNav } from "@/components/staff/StaffNav";
import {
  MOCK_EMPLOYEES,
  MOCK_ATTENDANCE_TODAY,
  MOCK_TIMETABLE_SLOTS,
  MOCK_STAFF_DOCUMENTS,
  MOCK_PERFORMANCE_REVIEWS,
  MOCK_ACTIVITY_LOGS,
  MOCK_LEAVE_REQUESTS,
} from "@/data/staff/mockData";
import { Employee } from "@/types/staff";

interface EmployeeProfileViewProps {
  employeeId: string;
}

export const EmployeeProfileView: React.FC<EmployeeProfileViewProps> = ({ employeeId }) => {
  const employee: Employee | undefined =
    MOCK_EMPLOYEES.find(
      (e) => e.id.toLowerCase() === employeeId.toLowerCase() || e.code === employeeId
    ) || MOCK_EMPLOYEES[0];

  const [activeTab, setActiveTab] = useState<
    | "overview"
    | "personal"
    | "employment"
    | "qualifications"
    | "attendance"
    | "leaves"
    | "workload"
    | "documents"
    | "performance"
    | "activity"
  >("overview");

  if (!employee) {
    return (
      <div className="space-y-6">
        <StaffNav />
        <Card className="p-10 text-center text-xs text-slate-500">
          No employee profile found in the backend database for this school yet.
        </Card>
      </div>
    );
  }

  // Filtered sub-data for this employee
  const timetable = MOCK_TIMETABLE_SLOTS[employee.id] || [];
  const documents = MOCK_STAFF_DOCUMENTS.filter((d) => d.employeeId === employee.id);
  const reviews = MOCK_PERFORMANCE_REVIEWS.filter((r) => r.employeeId === employee.id);
  const activityLogs = MOCK_ACTIVITY_LOGS.filter((a) => a.employeeId === employee.id);
  const leaves = MOCK_LEAVE_REQUESTS.filter((l) => l.employeeId === employee.id);

  const tabs = [
    { id: "overview", label: "Overview", icon: Users },
    { id: "personal", label: "Personal Info", icon: Award },
    { id: "employment", label: "Employment Details", icon: Briefcase },
    { id: "qualifications", label: "Qualifications", icon: GraduationCap },
    { id: "attendance", label: "Attendance Record", icon: Calendar },
    { id: "leaves", label: "Leave History", icon: Clock },
    { id: "workload", label: "Workload & Timetable", icon: CalendarDays },
    { id: "documents", label: "Documents", icon: FileText },
    { id: "performance", label: "Performance", icon: TrendingUp },
    { id: "activity", label: "Activity Log", icon: ShieldCheck },
  ];

  return (
    <div className="space-y-6">
      {/* Breadcrumb Navigation */}
      <PageHeader
        title={`${employee.fullName} — Professional Faculty Profile`}
        subtitle="Universal single-identity dossier linking academic duties, biometric attendance, and HR compliance."
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Staff & HR", href: "/staff" },
          { label: "Staff Directory", href: "/staff/directory" },
          { label: employee.fullName },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              href={`/academics/students/new`}
              variant="outline"
              size="sm"
              leftIcon={<Printer className="h-4 w-4" />}
            >
              Print ID Card
            </Button>
            <Button
              href={`/staff/timetable?teacher=${employee.id}`}
              variant="secondary"
              size="sm"
              leftIcon={<CalendarDays className="h-4 w-4" />}
            >
              Faculty Schedule
            </Button>
            <Button
              variant="primary"
              size="sm"
              iconOnly
              tooltip="Export Dossier"
              onClick={() => alert(`Full employee dossier export initiated for ${employee.fullName}`)}
              leftIcon={<Download className="h-4 w-4" />}
            />
          </div>
        }
      />

      <StaffNav />

      {/* Top Profile Hero Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        {/* Banner Gradient */}
        <div className="h-28 bg-linear-to-r from-deep-navy via-slate-900 to-electric-blue relative px-6">
          <div className="absolute right-6 top-4 flex items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-white/20 text-white backdrop-blur-xs border border-white/30">
              {employee.category} Cadre
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-teal-500/30 text-teal-200 backdrop-blur-xs border border-teal-300/40">
              {employee.status}
            </span>
          </div>
        </div>

        {/* Profile Details Bar */}
        <div className="px-6 pb-6 pt-0 relative flex flex-col md:flex-row items-start md:items-end justify-between gap-4 -mt-12">
          {/* Avatar & Title */}
          <div className="flex items-end gap-5">
            <div className="relative">
              <img
                src={employee.avatarUrl}
                alt={employee.fullName}
                className="w-24 h-24 rounded-2xl object-cover border-4 border-white shadow-md bg-white"
              />
              <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white" title="Active on Biometric Terminal" />
            </div>

            <div className="space-y-1 mb-1">
              <div className="flex items-center gap-3">
                <h2 className="text-xl font-bold text-deep-navy">{employee.fullName}</h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200">
                  {employee.id}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <span className="font-semibold text-slate-800">{employee.designation}</span>
                <span className="text-slate-300">•</span>
                <span className="text-slate-500">{employee.department}</span>
                <span className="text-slate-300">•</span>
                <span className="text-slate-500">Joined {employee.joiningDate}</span>
              </div>
            </div>
          </div>

          {/* Contact Fast-Pills */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
              <Mail className="h-3.5 w-3.5 text-slate-400" />
              <span>{employee.email}</span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
              <Phone className="h-3.5 w-3.5 text-slate-400" />
              <span>{employee.phone}</span>
            </div>
          </div>
        </div>

        {/* Profile Tabs Navigation Strip */}
        <div className="flex items-center gap-1 overflow-x-auto px-6 border-t border-slate-200 bg-slate-50/60 scrollbar-none">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`flex items-center gap-2 py-3 px-3.5 text-xs font-semibold border-b-2 transition-all whitespace-nowrap ${
                  isActive
                    ? "border-electric-blue text-electric-blue font-bold bg-white"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Panes */}
      <div className="space-y-6">
        {/* TAB 1: OVERVIEW */}
        {activeTab === "overview" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-in fade-in duration-200">
            {/* Quick Metrics (Col 1-2) */}
            <div className="md:col-span-2 space-y-6">
              {/* 4 Mini Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
                  <div className="text-[11px] font-semibold text-slate-400 uppercase">Attendance</div>
                  <div className="text-xl font-bold text-emerald-600 mt-1">98.2%</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">Biometric verified</div>
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
                  <div className="text-[11px] font-semibold text-slate-400 uppercase">Workload</div>
                  <div className="text-xl font-bold text-indigo-700 mt-1">
                    {employee.weeklyTeachingHours || 24} hrs/wk
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">Optimal capacity</div>
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
                  <div className="text-[11px] font-semibold text-slate-400 uppercase">Leave Balance</div>
                  <div className="text-xl font-bold text-amber-600 mt-1">
                    {employee.leaveBalances.reduce((acc, l) => acc + l.available, 0)} Days
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">Available quota</div>
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
                  <div className="text-[11px] font-semibold text-slate-400 uppercase">Experience</div>
                  <div className="text-xl font-bold text-deep-navy mt-1">
                    {employee.totalExperienceYears} Years
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">Senior Cadre</div>
                </div>
              </div>

              {/* Class Teacher & Subjects */}
              <Card className="shadow-2xs border-slate-200">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-bold text-deep-navy">Academic Responsibilities</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  {employee.isClassTeacher && employee.assignedClassTeacherOf && (
                    <div className="p-3.5 rounded-xl bg-purple-50/80 border border-purple-200 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-purple-100 text-purple-700">
                          <BookOpen className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="font-bold text-purple-900">
                            Class Teacher of {employee.assignedClassTeacherOf.class} - Section {employee.assignedClassTeacherOf.section}
                          </div>
                          <div className="text-[11px] text-purple-700 mt-0.5">
                            Primary mentor for attendance verification, student parent-teacher interactions & report cards.
                          </div>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-white text-purple-800 border border-purple-200">
                        Session 2026-27
                      </span>
                    </div>
                  )}

                  <div>
                    <div className="font-semibold text-slate-700 mb-2">Teaching Specialization Subjects:</div>
                    <div className="flex flex-wrap gap-2">
                      {employee.teachingSubjects?.map((sub) => (
                        <span
                          key={sub}
                          className="px-3 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-blue-800 border border-blue-200"
                        >
                          {sub}
                        </span>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Today's Schedule Preview */}
              <Card className="shadow-2xs border-slate-200">
                <CardHeader className="flex flex-row items-center justify-between pb-3">
                  <CardTitle className="text-sm font-bold text-deep-navy">Today&apos;s Faculty Schedule (Monday)</CardTitle>
                  <button
                    onClick={() => setActiveTab("workload")}
                    className="text-xs text-electric-blue font-semibold hover:underline"
                  >
                    View Full Week
                  </button>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 text-xs">
                    {timetable.slice(0, 4).map((slot) => (
                      <div
                        key={slot.id}
                        className={`p-2.5 rounded-lg border flex items-center justify-between ${
                          slot.isFreePeriod
                            ? "bg-slate-50 border-dashed border-slate-300 text-slate-500"
                            : "bg-white border-slate-200 text-slate-800"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono font-bold text-slate-400">P{slot.periodNumber}</span>
                          <span className="text-slate-500 font-mono text-[11px]">{slot.startTime} - {slot.endTime}</span>
                          <span className="font-bold text-deep-navy">
                            {slot.isFreePeriod ? "Free Period" : `${slot.class}-${slot.section}: ${slot.subject}`}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500">{slot.room || slot.notes}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Quick Dossier Sidebar (Col 3) */}
            <div className="space-y-6">
              <Card className="shadow-2xs border-slate-200">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-bold text-deep-navy">Faculty Dossier Snapshot</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-400">Employee ID:</span>
                    <span className="font-mono font-bold text-deep-navy">{employee.id}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-400">Biometric Device:</span>
                    <span className="font-mono text-slate-700">{employee.biometricId || "BIO-101"}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-400">Blood Group:</span>
                    <span className="font-semibold text-slate-800">{employee.bloodGroup}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-400">Date of Birth:</span>
                    <span className="text-slate-700">{employee.dateOfBirth}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-400">Reporting Manager:</span>
                    <span className="font-medium text-slate-800 text-right">{employee.reportingManagerName || "Principal Office"}</span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="text-slate-400">Work Location:</span>
                    <span className="font-medium text-slate-800 text-right">{employee.workLocation}</span>
                  </div>
                </CardContent>
              </Card>

              {/* Emergency Contact */}
              <Card className="shadow-2xs border-slate-200 bg-amber-50/40">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-bold text-amber-900 uppercase tracking-wider">
                    Emergency Contact
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs space-y-1">
                  <div className="font-bold text-slate-800">{employee.emergencyContact.name}</div>
                  <div className="text-slate-600">Relationship: {employee.emergencyContact.relationship}</div>
                  <div className="font-mono text-slate-700 pt-1 font-bold">{employee.emergencyContact.phone}</div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* TAB 2: PERSONAL INFORMATION */}
        {activeTab === "personal" && (
          <Card className="shadow-2xs border-slate-200 animate-in fade-in duration-200">
            <CardHeader>
              <CardTitle className="text-base font-bold text-deep-navy">Personal Identification & Residential Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <span className="text-slate-400 block mb-1">Full Legal Name</span>
                  <span className="font-bold text-slate-800 text-sm">{employee.fullName}</span>
                </div>
                <div>
                  <span className="text-slate-400 block mb-1">Gender</span>
                  <span className="font-semibold text-slate-800">{employee.gender}</span>
                </div>
                <div>
                  <span className="text-slate-400 block mb-1">Date of Birth</span>
                  <span className="font-semibold text-slate-800">{employee.dateOfBirth}</span>
                </div>
                <div>
                  <span className="text-slate-400 block mb-1">Blood Group</span>
                  <span className="font-semibold text-slate-800">{employee.bloodGroup}</span>
                </div>
                <div>
                  <span className="text-slate-400 block mb-1">Aadhaar (UIDAI)</span>
                  <span className="font-mono font-bold text-slate-800">{employee.aadhaarNumber || "7845 2319 8901"}</span>
                </div>
                <div>
                  <span className="text-slate-400 block mb-1">PAN Card</span>
                  <span className="font-mono font-bold text-slate-800">{employee.panNumber || "ABCPS1234F"}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-200">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="font-bold text-deep-navy mb-2">Residential Address</div>
                  <p className="text-slate-700 leading-relaxed">{employee.residentialAddress.street}</p>
                  <p className="text-slate-600 font-semibold">
                    {employee.residentialAddress.city}, {employee.residentialAddress.state} — {employee.residentialAddress.pincode}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="font-bold text-deep-navy mb-2">Permanent Address</div>
                  <p className="text-slate-700 leading-relaxed">{employee.permanentAddress.street}</p>
                  <p className="text-slate-600 font-semibold">
                    {employee.permanentAddress.city}, {employee.permanentAddress.state} — {employee.permanentAddress.pincode}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* TAB 3: EMPLOYMENT DETAILS */}
        {activeTab === "employment" && (
          <Card className="shadow-2xs border-slate-200 animate-in fade-in duration-200">
            <CardHeader>
              <CardTitle className="text-base font-bold text-deep-navy">Cadre, Tenure & Administrative Alignment</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <span className="text-slate-400 block mb-1">Department</span>
                  <span className="font-bold text-slate-800">{employee.department}</span>
                </div>
                <div>
                  <span className="text-slate-400 block mb-1">Designation</span>
                  <span className="font-bold text-slate-800">{employee.designation}</span>
                </div>
                <div>
                  <span className="text-slate-400 block mb-1">Employment Type</span>
                  <span className="font-semibold text-slate-800">{employee.employmentType}</span>
                </div>
                <div>
                  <span className="text-slate-400 block mb-1">Joining Date</span>
                  <span className="font-mono text-slate-800">{employee.joiningDate}</span>
                </div>
                <div>
                  <span className="text-slate-400 block mb-1">Confirmation Date</span>
                  <span className="font-mono text-slate-800">{employee.confirmationDate || "2019-04-01"}</span>
                </div>
                <div>
                  <span className="text-slate-400 block mb-1">Reporting Officer</span>
                  <span className="font-semibold text-slate-800">{employee.reportingManagerName || "Principal Office"}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* TAB 4: QUALIFICATIONS & EXPERIENCE */}
        {activeTab === "qualifications" && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <Card className="shadow-2xs border-slate-200">
              <CardHeader>
                <CardTitle className="text-base font-bold text-deep-navy">Academic & Professional Degrees</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 text-xs">
                  {employee.qualifications.map((q) => (
                    <div key={q.id} className="p-3 rounded-lg border border-slate-200 flex items-center justify-between">
                      <div>
                        <div className="font-bold text-deep-navy text-sm">{q.degree}</div>
                        <div className="text-slate-600 mt-0.5">{q.institution} • {q.specialization}</div>
                      </div>
                      <div className="text-right">
                        <span className="font-mono font-bold text-slate-700">{q.passingYear}</span>
                        <div className="text-[11px] text-emerald-600 font-semibold">{q.percentageOrCgpa}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-2xs border-slate-200">
              <CardHeader>
                <CardTitle className="text-base font-bold text-deep-navy">Previous Institutional Tenures</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 text-xs">
                  {employee.workExperience.map((exp) => (
                    <div key={exp.id} className="p-3.5 rounded-lg border border-slate-200">
                      <div className="flex items-center justify-between">
                        <div className="font-bold text-slate-800 text-sm">{exp.institution}</div>
                        <span className="text-slate-500 font-mono">{exp.startDate} to {exp.endDate} ({exp.totalYears} yrs)</span>
                      </div>
                      <div className="text-electric-blue font-semibold mt-1">{exp.designation}</div>
                      <p className="text-slate-600 mt-1">{exp.responsibilities}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* TAB 5: ATTENDANCE */}
        {activeTab === "attendance" && (
          <Card className="shadow-2xs border-slate-200 animate-in fade-in duration-200">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold text-deep-navy">Biometric Punch History & Compliance</CardTitle>
                <p className="text-xs text-slate-500">Device terminal synchronizations for Session 2026-2027</p>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                Compliance: 98.2%
              </span>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-xs">
                {MOCK_ATTENDANCE_TODAY.map((att) => (
                  <div key={att.id} className="p-3 rounded-lg border border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold text-slate-700">{att.date}</span>
                      <StatusBadge status={att.status === "Present" ? "success" : "warning"} label={att.status} />
                    </div>
                    <div className="flex items-center gap-6 text-slate-600">
                      <span>In: <strong className="text-slate-800">{att.checkIn || "—"}</strong></span>
                      <span>Out: <strong className="text-slate-800">{att.checkOut || "—"}</strong></span>
                      <span>Hours: <strong className="text-slate-800">{att.workHours ? `${att.workHours}h` : "—"}</strong></span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* TAB 6: LEAVE HISTORY */}
        {activeTab === "leaves" && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Balance cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {employee.leaveBalances.map((lb) => (
                <div key={lb.leaveType} className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
                  <div className="text-xs font-semibold text-slate-500">{lb.leaveType}</div>
                  <div className="text-2xl font-bold text-deep-navy mt-1">{lb.available} Left</div>
                  <div className="text-[11px] text-slate-400 mt-1">Used: {lb.used} / {lb.totalQuota}</div>
                </div>
              ))}
            </div>

            <Card className="shadow-2xs border-slate-200">
              <CardHeader>
                <CardTitle className="text-base font-bold text-deep-navy">Past Leave Applications</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 text-xs">
                  {leaves.length === 0 ? (
                    <div className="text-slate-400 py-6 text-center">No leave applications on record.</div>
                  ) : (
                    leaves.map((l) => (
                      <div key={l.id} className="p-3.5 rounded-lg border border-slate-200">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-800">{l.leaveType} ({l.totalDays} days)</span>
                          <StatusBadge status={l.status === "Approved" ? "success" : l.status === "Pending" ? "warning" : "error"} label={l.status} />
                        </div>
                        <div className="text-slate-500 text-[11px] mt-1">
                          Dates: {l.startDate} to {l.endDate} • Applied on {l.appliedOn}
                        </div>
                        <p className="text-slate-600 mt-2 italic">&quot;{l.reason}&quot;</p>
                        {l.reviewRemarks && (
                          <div className="mt-2 text-[11px] text-slate-500 p-2 bg-slate-50 rounded border">
                            Reviewer: <strong>{l.reviewedBy}</strong> — &quot;{l.reviewRemarks}&quot;
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* TAB 7: WORKLOAD & TIMETABLE */}
        {activeTab === "workload" && (
          <Card className="shadow-2xs border-slate-200 animate-in fade-in duration-200">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold text-deep-navy">Weekly Faculty Schedule Matrix</CardTitle>
                <p className="text-xs text-slate-500">Mon - Sat period allocations</p>
              </div>
              <Button href={`/staff/timetable?teacher=${employee.id}`} variant="primary" size="sm">
                Open Timetable Editor
              </Button>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                      <th className="py-2.5 px-3">Day</th>
                      <th className="py-2.5 px-3">Period</th>
                      <th className="py-2.5 px-3">Time</th>
                      <th className="py-2.5 px-3">Class & Section</th>
                      <th className="py-2.5 px-3">Subject</th>
                      <th className="py-2.5 px-3">Room</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {timetable.map((t) => (
                      <tr key={t.id} className={t.isFreePeriod ? "bg-slate-50/50 text-slate-400" : ""}>
                        <td className="py-2 px-3 font-semibold text-deep-navy">{t.day}</td>
                        <td className="py-2 px-3 font-mono">P{t.periodNumber}</td>
                        <td className="py-2 px-3 text-slate-500">{t.startTime} - {t.endTime}</td>
                        <td className="py-2 px-3 font-bold text-slate-800">{t.isFreePeriod ? "—" : `${t.class}-${t.section}`}</td>
                        <td className="py-2 px-3">{t.isFreePeriod ? "Free / Lesson Planning" : t.subject}</td>
                        <td className="py-2 px-3 text-slate-500">{t.room || t.notes || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* TAB 8: DOCUMENTS */}
        {activeTab === "documents" && (
          <Card className="shadow-2xs border-slate-200 animate-in fade-in duration-200">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold text-deep-navy">Verified Employee Documents</CardTitle>
                <p className="text-xs text-slate-500">KYC, academic degrees & service agreements</p>
              </div>
              <Button href="/staff/documents" variant="outline" size="sm">
                Upload New Document
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 text-xs">
                {documents.map((doc) => (
                  <div key={doc.id} className="p-3 rounded-lg border border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <FileText className="h-5 w-5 text-electric-blue" />
                      <div>
                        <div className="font-bold text-slate-800">{doc.title}</div>
                        <div className="text-[11px] text-slate-400">{doc.category} • {doc.fileSize}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusBadge status={doc.status === "Verified" ? "success" : "warning"} label={doc.status} />
                      <button
                        onClick={() => alert(`Simulated preview for ${doc.fileName}`)}
                        className="text-electric-blue hover:underline font-semibold"
                      >
                        Preview
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* TAB 9: PERFORMANCE HISTORY */}
        {activeTab === "performance" && (
          <Card className="shadow-2xs border-slate-200 animate-in fade-in duration-200">
            <CardHeader>
              <CardTitle className="text-base font-bold text-deep-navy">Annual Appraisals & Peer Evaluations</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4 text-xs">
                {reviews.map((rev) => (
                  <div key={rev.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-bold text-deep-navy text-sm">{rev.cycle}</span>
                        <div className="text-[11px] text-slate-500">Reviewed on {rev.reviewDate} by {rev.reviewerName} ({rev.reviewerDesignation})</div>
                      </div>
                      <div className="text-right">
                        <span className="text-lg font-bold text-emerald-600">{rev.overallRating} / 5.0</span>
                        <div className="text-[10px] text-slate-400">Recommendation: {rev.recommendation}</div>
                      </div>
                    </div>
                    <p className="text-slate-700 bg-white p-3 rounded border border-slate-200 leading-relaxed italic">
                      &quot;{rev.managerFeedback}&quot;
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* TAB 10: ACTIVITY LOG */}
        {activeTab === "activity" && (
          <Card className="shadow-2xs border-slate-200 animate-in fade-in duration-200">
            <CardHeader>
              <CardTitle className="text-base font-bold text-deep-navy">Audit Trail & System Chronology</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 text-xs">
                {activityLogs.map((log) => (
                  <div key={log.id} className="p-3 rounded-lg border border-slate-200 flex items-start gap-3">
                    <div className="w-2 h-2 rounded-full bg-electric-blue mt-1.5 shrink-0" />
                    <div>
                      <div className="font-bold text-deep-navy">{log.action}</div>
                      <div className="text-slate-600 mt-0.5">{log.details}</div>
                      <div className="text-[10px] text-slate-400 font-mono mt-1">
                        {log.timestamp} • Performed by {log.performedBy}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};
