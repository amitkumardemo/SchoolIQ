"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  IdCard,
  ArrowUpRight,
  FileText,
  Phone,
  Mail,
  MapPin,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Plus,
  HeartPulse,
  KeyRound,
  EyeOff,
  RefreshCw,
} from "lucide-react";
import { Student } from "@/types/students";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Card } from "@/components/ui/Card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";

interface StudentProfileViewProps {
  student: Student;
}

export const StudentProfileView: React.FC<StudentProfileViewProps> = ({
  student,
}) => {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("overview");
  const [avatarFailed, setAvatarFailed] = useState(false);

  // Portal Credentials Modal State
  const [showCredsModal, setShowCredsModal] = useState(false);
  const [credEmail, setCredEmail] = useState("");
  const [credPassword, setCredPassword] = useState("");
  const [showCredPass, setShowCredPass] = useState(false);
  const [sendCredEmail, setSendCredEmail] = useState(true);
  const [savingCreds, setSavingCreds] = useState(false);

  const openCredentialsModal = async () => {
    setShowCredsModal(true);
    setCredPassword("");
    try {
      const res = await fetch(
        `/api/school/students/${encodeURIComponent(student.id)}/credentials`,
        { cache: "no-store" }
      );
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      setCredEmail(json?.email || student.guardians?.[0]?.email || "");
    } catch {
      setCredEmail(student.guardians?.[0]?.email || "");
    }
  };

  const handleSaveCredentials = async () => {
    if (!credEmail.trim() || !credEmail.includes("@")) {
      toast({ title: "Please enter a valid Parent/Student login email.", variant: "warning" });
      return;
    }
    setSavingCreds(true);
    try {
      const res = await fetch(
        `/api/school/students/${encodeURIComponent(student.id)}/credentials`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: credEmail.trim(),
            password: credPassword.trim() || undefined,
            sendEmail: sendCredEmail,
          }),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed to update credentials");
      toast({
        title: json?.emailSent
          ? `Updated login for ${credEmail} and sent email.`
          : `Portal login saved for ${credEmail}.`,
        variant: "success",
      });
      setShowCredsModal(false);
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not update credentials.",
        variant: "danger",
      });
    } finally {
      setSavingCreds(false);
    }
  };

  // Document Preview Modal State
  const [previewDoc, setPreviewDoc] = useState<{
    name: string;
    type: string;
  } | null>(null);

  // Upload Document Modal State
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [newDocName, setNewDocName] = useState("");
  const [newDocType, setNewDocType] = useState("Academic");

  const primaryGuardian =
    student.guardians.find((g) => g.isPrimaryContact) || student.guardians[0];

  const profileTabs = [
    { id: "overview", label: "Overview" },
    { id: "personal", label: "Personal Information" },
    { id: "guardians", label: `Parents & Guardians (${student.guardians.length})` },
    { id: "academic", label: "Academic Records" },
    { id: "attendance", label: "Attendance" },
    { id: "fees", label: "Fee History" },
    { id: "documents", label: `Documents (${student.documents.length})` },
    { id: "activity", label: "Activity History" },
  ];

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Action Row */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link
            href="/academics/students"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Link href="/academics/students" className="hover:underline">
                Students
              </Link>
              <span>/</span>
              <span className="font-mono text-slate-700">
                {student.admissionNumber}
              </span>
            </div>
            <h1 className="text-xl font-bold text-slate-900 mt-0.5">
              {student.fullName}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <Button
            onClick={() => void openCredentialsModal()}
            variant="outline"
            size="sm"
            leftIcon={<KeyRound className="h-4 w-4 text-blue-600" />}
          >
            Portal Credentials
          </Button>

          <Button
            href="/students/id-cards"
            variant="outline"
            size="sm"
            leftIcon={<IdCard className="h-4 w-4 text-[#2563EB]" />}
          >
            Print ID Card
          </Button>

          <Button
            href="/students/promote"
            variant="outline"
            size="sm"
            leftIcon={<ArrowUpRight className="h-4 w-4 text-emerald-600" />}
          >
            Promote
          </Button>

          <Button
            href="/academics/students/transfer"
            variant="outline"
            size="sm"
            leftIcon={<FileText className="h-4 w-4 text-amber-600" />}
          >
            Issue TC
          </Button>
        </div>
      </div>

      {/* Main Student Header Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#081B4B] via-[#0D2A6B] to-[#0084FF] text-white p-6 shadow-md">
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          {/* Avatar and Primary Identity */}
          <div className="flex items-center gap-4">
            <div className="h-20 w-20 rounded-2xl bg-gradient-to-tr from-[#00D4B2] to-[#0084FF] p-[3px] shadow-lg shrink-0">
              <div className="h-full w-full rounded-2xl bg-[#051336] flex items-center justify-center font-bold text-2xl text-white overflow-hidden">
                {student.avatarUrl && !avatarFailed ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={student.avatarUrl}
                    alt={student.fullName}
                    onError={() => setAvatarFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <>
                    {student.firstName[0]}
                    {student.lastName[0]}
                  </>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-2xl font-bold text-white tracking-tight">
                  {student.fullName}
                </h2>
                <StatusBadge
                  variant={
                    student.status === "Active"
                      ? "success"
                      : student.status === "Transferred"
                        ? "neutral"
                        : "warning"
                  }
                >
                  {student.status}
                </StatusBadge>
              </div>

              {/* Permanent Invariant ID Callout */}
              <div className="flex items-center gap-3 text-xs text-slate-200 flex-wrap">
                <span className="font-mono bg-white/10 px-2.5 py-0.5 rounded-md font-bold text-teal-300 border border-white/15">
                  Permanent ID: {student.admissionNumber}
                </span>
                <span>•</span>
                <span className="font-semibold text-white">
                  {student.currentClass} - Section {student.currentSection}
                </span>
                <span>•</span>
                <span>Roll No: #{student.currentRollNumber}</span>
                <span>•</span>
                <span className="text-teal-200">{student.house}</span>
              </div>

              <p className="text-xs text-slate-300 pt-0.5">
                Class Teacher: {student.classTeacher} | Academic Session:{" "}
                <span className="font-semibold text-white">
                  {student.currentSession}
                </span>
              </p>
            </div>
          </div>

          {/* Quick Guardian & Contact Badges */}
          <div className="flex flex-col sm:flex-row md:flex-col gap-2 shrink-0 text-xs text-slate-200 bg-white/10 backdrop-blur-md p-3.5 rounded-xl border border-white/15">
            <div className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 text-teal-300" />
              <span>
                {primaryGuardian?.mobile}{" "}
                <span className="text-slate-300">
                  ({primaryGuardian?.relationship})
                </span>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 text-blue-300" />
              <span>{primaryGuardian?.email}</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 text-amber-300" />
              <span className="truncate max-w-[200px]">
                {student.address.city}, {student.address.state}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <Tabs value={activeTab} onValueChange={setActiveTab} variant="pills">
        <TabsList className="flex-wrap bg-white/80 p-1.5 border border-slate-200/80 rounded-2xl shadow-xs">
          {profileTabs.map((tab) => (
            <TabsTrigger key={tab.id} value={tab.id}>
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {/* TAB CONTENT PANELS */}
      <div className="space-y-6">
        {/* 1. OVERVIEW TAB */}
        {activeTab === "overview" && (
          <div className="space-y-6 animate-in fade-in duration-150">
            {/* Quick KPI Strip */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card className="p-4 bg-white border border-slate-200/80 shadow-xs">
                <p className="text-xs font-medium text-slate-500">
                  Overall Attendance
                </p>
                <div className="flex items-baseline gap-2 mt-1">
                  <h4 className="text-2xl font-bold text-slate-900">
                    {student.attendance.overallPercentage}%
                  </h4>
                  <span className="text-xs text-emerald-600 font-semibold">
                    {student.attendance.attendedDays}/
                    {student.attendance.totalWorkingDays} days
                  </span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-1.5 mt-2.5 overflow-hidden">
                  <div
                    className="bg-emerald-500 h-1.5 rounded-full"
                    style={{
                      width: `${student.attendance.overallPercentage}%`,
                    }}
                  />
                </div>
              </Card>

              <Card className="p-4 bg-white border border-slate-200/80 shadow-xs">
                <p className="text-xs font-medium text-slate-500">
                  Fee Balance Status
                </p>
                <div className="flex items-baseline gap-2 mt-1">
                  <h4
                    className={`text-2xl font-bold ${student.fees.totalPending === 0
                      ? "text-emerald-600"
                      : "text-rose-600"
                      }`}
                  >
                    ₹{student.fees.totalPending.toLocaleString("en-IN")}
                  </h4>
                  <span className="text-xs text-slate-500">due</span>
                </div>
                <p className="text-xs text-slate-500 mt-2">
                  Total Paid: ₹
                  {student.fees.totalPaid.toLocaleString("en-IN")}
                </p>
              </Card>

              <Card className="p-4 bg-white border border-slate-200/80 shadow-xs">
                <p className="text-xs font-medium text-slate-500">
                  Enrolled Subjects
                </p>
                <div className="flex items-baseline gap-2 mt-1">
                  <h4 className="text-2xl font-bold text-slate-900">
                    {student.subjectAllocations.length}
                  </h4>
                  <span className="text-xs text-blue-600 font-semibold">
                    CBSE Core
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-2">
                  Curriculum Active
                </p>
              </Card>

              <Card className="p-4 bg-white border border-slate-200/80 shadow-xs">
                <p className="text-xs font-medium text-slate-500">
                  Admission Date
                </p>
                <div className="flex items-baseline gap-2 mt-1">
                  <h4 className="text-xl font-bold text-slate-900">
                    {student.admissionDate}
                  </h4>
                </div>
                <p className="text-xs text-slate-500 mt-2">
                  Permanent ID registered
                </p>
              </Card>
            </div>

            {/* Subject Allocation Grid */}
            <Card className="p-5 bg-white border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-bold text-sm text-slate-900">
                    Current Term Subjects & Faculty
                  </h3>
                  <p className="text-xs text-slate-500">
                    Active curriculum allocation for {student.currentClass} (
                    {student.currentSession})
                  </p>
                </div>
                <span className="text-xs font-semibold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200">
                  Section {student.currentSection}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {student.subjectAllocations.map((sub) => (
                  <div
                    key={sub.subjectCode}
                    className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/50 flex items-center justify-between hover:bg-white hover:border-blue-200 transition-all"
                  >
                    <div>
                      <span className="font-bold text-xs text-slate-900 block">
                        {sub.subjectName}
                      </span>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {sub.facultyName}
                      </p>
                      <span className="text-[10px] text-slate-400">
                        {sub.periodsPerWeek} periods/wk • {sub.subjectCode}
                      </span>
                    </div>
                    <span className="h-7 w-7 rounded-lg bg-blue-100 text-[#2563EB] flex items-center justify-center font-bold text-xs shrink-0">
                      {sub.currentTermGrade}
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            {/* Recent Milestones Preview */}
            <Card className="p-5 bg-white border border-slate-200/80 shadow-xs">
              <h3 className="font-bold text-sm text-slate-900 mb-3">
                Recent Milestones & Activity
              </h3>
              <div className="space-y-3">
                {student.activityTimeline.slice(0, 3).map((act) => (
                  <div
                    key={act.id}
                    className="flex items-start gap-3 p-3 rounded-xl bg-slate-50/60 border border-slate-200/60 text-xs"
                  >
                    <div className="h-2 w-2 rounded-full bg-blue-600 mt-1.5 shrink-0" />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900">
                          {act.title}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {act.timestamp}
                        </span>
                      </div>
                      <p className="text-slate-600 mt-0.5">{act.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}

        {/* 2. PERSONAL INFORMATION TAB */}
        {activeTab === "personal" && (
          <div className="space-y-6 animate-in fade-in duration-150">
            <Card className="p-6 bg-white border border-slate-200/80 shadow-xs space-y-6">
              <div>
                <h3 className="font-bold text-sm text-slate-900 border-b border-slate-100 pb-2">
                  Official Demographic Records
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4 text-xs">
                  <div>
                    <span className="text-slate-500 block">First Name</span>
                    <span className="font-semibold text-slate-800">
                      {student.firstName}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Last Name</span>
                    <span className="font-semibold text-slate-800">
                      {student.lastName}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Date of Birth</span>
                    <span className="font-semibold text-slate-800">
                      {student.dateOfBirth}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Gender</span>
                    <span className="font-semibold text-slate-800">
                      {student.gender}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Blood Group</span>
                    <span className="font-semibold text-slate-800">
                      {student.bloodGroup}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Social Category</span>
                    <span className="font-semibold text-slate-800">
                      {student.socialCategory}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Nationality</span>
                    <span className="font-semibold text-slate-800">
                      {student.nationality}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Mother Tongue</span>
                    <span className="font-semibold text-slate-800">
                      {student.motherTongue}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Aadhaar Card No.</span>
                    <span className="font-mono font-semibold text-slate-800">
                      {student.aadhaarNumber || "Verified"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Religion</span>
                    <span className="font-semibold text-slate-800">
                      {student.religion || "Not Specified"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Medical Information */}
              <div>
                <h3 className="font-bold text-sm text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
                  <HeartPulse className="h-4 w-4 text-rose-500" />
                  Medical & Health Profile
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4 text-xs">
                  <div className="p-3.5 bg-rose-50/60 border border-rose-200/80 rounded-xl">
                    <span className="font-semibold text-rose-900 block">
                      Known Allergies & Conditions:
                    </span>
                    <p className="text-rose-800 mt-1">
                      {student.medicalAllergies || "None reported."}
                    </p>
                  </div>
                  <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl">
                    <span className="font-semibold text-slate-800 block">
                      Emergency Contact:
                    </span>
                    <p className="text-slate-700 mt-1">
                      {student.emergencyContactName} (
                      {student.emergencyContactRelation}) —{" "}
                      <span className="font-semibold">
                        {student.emergencyContactNumber}
                      </span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Addresses */}
              <div>
                <h3 className="font-bold text-sm text-slate-900 border-b border-slate-100 pb-2">
                  Residential & Permanent Address
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4 text-xs">
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1">
                    <span className="font-bold text-slate-800 block text-xs">
                      Current Residential Address
                    </span>
                    <p className="text-slate-600">
                      {student.address.residentialAddress}
                    </p>
                    <p className="text-slate-600">
                      {student.address.city}, {student.address.state} -{" "}
                      {student.address.pincode}
                    </p>
                    <p className="text-slate-400">{student.address.country}</p>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1">
                    <span className="font-bold text-slate-800 block text-xs">
                      Permanent Legal Address
                    </span>
                    <p className="text-slate-600">
                      {student.address.permanentAddress}
                    </p>
                    <p className="text-slate-600">
                      {student.address.city}, {student.address.state} -{" "}
                      {student.address.pincode}
                    </p>
                    <p className="text-slate-400">{student.address.country}</p>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        )}

        {/* 3. PARENTS & GUARDIANS TAB */}
        {activeTab === "guardians" && (
          <div className="space-y-6 animate-in fade-in duration-150">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {student.guardians.map((g) => (
                <Card
                  key={g.id}
                  className="p-5 bg-white border border-slate-200/80 shadow-xs space-y-4"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-base text-slate-900">
                          {g.name}
                        </h4>
                        {g.isPrimaryContact && (
                          <span className="text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">
                            Primary
                          </span>
                        )}
                        {g.isEmergencyContact && (
                          <span className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
                            Emergency SOS
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Relationship:{" "}
                        <span className="font-semibold text-slate-700">
                          {g.relationship}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs border-t border-slate-100 pt-3">
                    <div className="flex items-center gap-2 text-slate-700">
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      <span className="font-semibold">{g.mobile}</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-700">
                      <Mail className="h-3.5 w-3.5 text-slate-400" />
                      <span>{g.email}</span>
                    </div>
                    <div className="text-slate-600 pt-1">
                      <span className="text-slate-400">Occupation:</span>{" "}
                      <span className="font-medium text-slate-800">
                        {g.occupation}
                      </span>
                      {g.organization && (
                        <span> at {g.organization}</span>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* 4. ACADEMIC RECORDS TAB */}
        {activeTab === "academic" && (
          <div className="space-y-6 animate-in fade-in duration-150">
            {/* Invariant Permanent Record Notice */}
            <div className="p-4 rounded-xl bg-gradient-to-r from-blue-50 to-teal-50 border border-blue-200/80 flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-[#2563EB] shrink-0 mt-0.5" />
              <div className="text-xs">
                <span className="font-bold text-blue-900 block">
                  SchoolIQ Permanent Identity Architecture
                </span>
                <p className="text-blue-800 mt-0.5">
                  The student&apos;s Admission Number (
                  <span className="font-mono font-bold text-blue-950">
                    {student.admissionNumber}
                  </span>
                  ) and primary master record remain invariant across class
                  promotions, section adjustments, and academic sessions.
                </p>
              </div>
            </div>

            {/* Current Academic Placement */}
            <Card className="p-5 bg-white border border-slate-200/80 shadow-xs">
              <h3 className="font-bold text-sm text-slate-900 mb-3">
                Current Active Session Allocation ({student.currentSession})
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/60">
                  <span className="text-slate-400 block">Class & Section</span>
                  <span className="font-bold text-slate-900 text-sm">
                    {student.currentClass} - {student.currentSection}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/60">
                  <span className="text-slate-400 block">Roll Number</span>
                  <span className="font-bold text-slate-900 text-sm">
                    #{student.currentRollNumber}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/60">
                  <span className="text-slate-400 block">Class Teacher</span>
                  <span className="font-bold text-slate-900 text-sm">
                    {student.classTeacher}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/60">
                  <span className="text-slate-400 block">Attendance YTD</span>
                  <span className="font-bold text-emerald-600 text-sm">
                    {student.attendance.overallPercentage}%
                  </span>
                </div>
              </div>
            </Card>

            {/* Historical Academic Progression Table */}
            <Card className="p-5 bg-white border border-slate-200/80 shadow-xs">
              <h3 className="font-bold text-sm text-slate-900 mb-3">
                Session Progression History
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Session</th>
                      <th className="py-2.5 px-3">Class & Section</th>
                      <th className="py-2.5 px-3">Roll No</th>
                      <th className="py-2.5 px-3">Class Teacher</th>
                      <th className="py-2.5 px-3">Attendance</th>
                      <th className="py-2.5 px-3">Grade</th>
                      <th className="py-2.5 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {student.academicHistory.map((rec) => (
                      <tr key={rec.session} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-3 font-semibold text-slate-900">
                          {rec.session}
                        </td>
                        <td className="py-2.5 px-3">
                          {rec.class} - {rec.section}
                        </td>
                        <td className="py-2.5 px-3 font-mono">#{rec.rollNumber}</td>
                        <td className="py-2.5 px-3">{rec.classTeacher}</td>
                        <td className="py-2.5 px-3">
                          <span className="font-semibold text-emerald-700">
                            {rec.attendancePercentage}%
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-bold text-blue-600">
                          {rec.finalGrade || "In Progress"}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${rec.status === "Promoted"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-blue-100 text-blue-800"
                              }`}
                          >
                            {rec.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {/* 5. ATTENDANCE TAB */}
        {activeTab === "attendance" && (
          <div className="space-y-6 animate-in fade-in duration-150">
            {/* Attendance Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Card className="p-4 bg-white border border-slate-200/80 shadow-xs">
                <span className="text-xs text-slate-500">Working Days</span>
                <h4 className="text-2xl font-bold text-slate-900 mt-1">
                  {student.attendance.totalWorkingDays}
                </h4>
              </Card>
              <Card className="p-4 bg-white border border-slate-200/80 shadow-xs">
                <span className="text-xs text-slate-500">Days Present</span>
                <h4 className="text-2xl font-bold text-emerald-600 mt-1">
                  {student.attendance.attendedDays}
                </h4>
              </Card>
              <Card className="p-4 bg-white border border-slate-200/80 shadow-xs">
                <span className="text-xs text-slate-500">Days Absent</span>
                <h4 className="text-2xl font-bold text-rose-600 mt-1">
                  {student.attendance.totalWorkingDays - student.attendance.attendedDays}
                </h4>
              </Card>
              <Card className="p-4 bg-white border border-slate-200/80 shadow-xs">
                <span className="text-xs text-slate-500">Attendance Rate</span>
                <h4 className="text-2xl font-bold text-teal-600 mt-1">
                  {student.attendance.overallPercentage}%
                </h4>
              </Card>
            </div>

            {/* Monthly Attendance Breakdown */}
            <Card className="p-5 bg-white border border-slate-200/80 shadow-xs">
              <h3 className="font-bold text-sm text-slate-900 mb-3">
                Monthly Breakdown (Session {student.currentSession})
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Month</th>
                      <th className="py-2.5 px-3">Total Days</th>
                      <th className="py-2.5 px-3">Present</th>
                      <th className="py-2.5 px-3">Absent</th>
                      <th className="py-2.5 px-3">Leave</th>
                      <th className="py-2.5 px-3">Late Arrival</th>
                      <th className="py-2.5 px-3">Percentage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {student.attendance.monthlyBreakdown.map((m) => (
                      <tr key={m.month} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-3 font-semibold text-slate-900">
                          {m.month}
                        </td>
                        <td className="py-2.5 px-3">{m.totalDays}</td>
                        <td className="py-2.5 px-3 text-emerald-600 font-medium">
                          {m.presentDays}
                        </td>
                        <td className="py-2.5 px-3 text-rose-600 font-medium">
                          {m.absentDays}
                        </td>
                        <td className="py-2.5 px-3 text-amber-600">{m.leaveDays}</td>
                        <td className="py-2.5 px-3 text-slate-500">{m.lateDays}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${m.percentage >= 90
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-amber-50 text-amber-700 border border-amber-200"
                              }`}
                          >
                            {m.percentage}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            {/* Recent Daily Attendance Trail */}
            <Card className="p-5 bg-white border border-slate-200/80 shadow-xs">
              <h3 className="font-bold text-sm text-slate-900 mb-3">
                Recent Daily Check-in Log
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {student.attendance.recentDailyRecords.map((day) => (
                  <div
                    key={day.date}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 text-xs flex flex-col justify-between"
                  >
                    <span className="text-[11px] font-mono text-slate-500">
                      {day.date}
                    </span>
                    <div className="mt-2 flex items-center justify-between">
                      <span
                        className={`font-semibold ${day.status === "Present"
                          ? "text-emerald-700"
                          : day.status === "Absent"
                            ? "text-rose-700"
                            : "text-amber-700"
                          }`}
                      >
                        {day.status}
                      </span>
                      {day.remark && (
                        <span className="text-[10px] text-slate-400 truncate max-w-[80px]">
                          {day.remark}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}

        {/* 6. FEE HISTORY TAB */}
        {activeTab === "fees" && (
          <div className="space-y-6 animate-in fade-in duration-150">
            {/* Fee Balance Banner */}
            <div className="p-5 rounded-2xl bg-slate-900 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold">
                  Fee Clearance Status
                </span>
                <div className="flex items-baseline gap-3 mt-1">
                  <h3
                    className={`text-2xl font-bold ${student.fees.totalPending === 0
                      ? "text-emerald-400"
                      : "text-rose-400"
                      }`}
                  >
                    ₹{student.fees.totalPending.toLocaleString("en-IN")}
                  </h3>
                  <span className="text-xs text-slate-300">
                    pending balance
                  </span>
                </div>
              </div>

              <div className="text-right text-xs text-slate-300 space-y-1">
                <p>
                  Total Invoiced: ₹
                  {student.fees.totalAnnualFee.toLocaleString("en-IN")}
                </p>
                <p>
                  Total Cleared: ₹
                  {student.fees.totalPaid.toLocaleString("en-IN")}
                </p>
              </div>
            </div>

            {/* Invoices List */}
            <Card className="p-5 bg-white border border-slate-200/80 shadow-xs">
              <h3 className="font-bold text-sm text-slate-900 mb-3">
                Term Invoices & Payment Ledger
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Term</th>
                      <th className="py-2.5 px-3">Invoice #</th>
                      <th className="py-2.5 px-3">Total Amount</th>
                      <th className="py-2.5 px-3">Paid Amount</th>
                      <th className="py-2.5 px-3">Due Date</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {student.fees.feeRecords.map((fee) => (
                      <tr key={fee.id} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-3 font-semibold text-slate-900">
                          {fee.term}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-500">
                          {fee.invoiceNumber}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-800">
                          ₹{fee.amount.toLocaleString("en-IN")}
                        </td>
                        <td className="py-2.5 px-3 text-emerald-600 font-semibold">
                          ₹{fee.paidAmount.toLocaleString("en-IN")}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500">
                          {fee.dueDate}
                        </td>
                        <td className="py-2.5 px-3">
                          <StatusBadge
                            variant={
                              fee.status === "Paid"
                                ? "success"
                                : fee.status === "Partial"
                                  ? "warning"
                                  : "danger"
                            }
                          >
                            {fee.status}
                          </StatusBadge>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {fee.receiptNumber ? (
                            <button
                              onClick={() =>
                                alert(
                                  `Receipt ${fee.receiptNumber}\nStudent: ${student.fullName}\nAmount: ₹${fee.paidAmount}\nStatus: Official School Receipt Generated.`
                                )
                              }
                              className="text-[#2563EB] hover:underline font-semibold cursor-pointer"
                            >
                              {fee.receiptNumber}
                            </button>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {/* 7. DOCUMENTS TAB */}
        {activeTab === "documents" && (
          <div className="space-y-6 animate-in fade-in duration-150">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-slate-900">
                  Student Document Repository
                </h3>
                <p className="text-xs text-slate-500">
                  Verified legal documents, certificates, and school records.
                </p>
              </div>

              <Button
                variant="primary"
                size="sm"
                onClick={() => setShowUploadModal(true)}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Upload Document
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {student.documents.map((doc) => (
                <Card
                  key={doc.id}
                  className="p-4 bg-white border border-slate-200/80 shadow-xs flex flex-col justify-between space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="font-bold text-xs text-slate-900 block">
                        {doc.fileName}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {doc.documentType} • {doc.fileSize}
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${doc.verified
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                        }`}
                    >
                      {doc.verified ? "Verified" : "Pending"}
                    </span>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-400 text-[11px]">
                      Uploaded: {doc.uploadDate}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewDoc({
                            name: doc.fileName,
                            type: doc.documentType,
                          })
                        }
                        className="uiverse-pill-btn uiverse-pill-sm text-blue-600 hover:bg-blue-50"
                        title="Preview Document"
                        aria-label="Preview Document"
                      >
                        <span className="uiverse-pill-icon"><Eye className="h-3.5 w-3.5" /></span>
                        <span className="uiverse-pill-label">Preview</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          alert(`Downloading document: ${doc.fileName}`)
                        }
                        className="uiverse-pill-btn uiverse-pill-sm text-teal-600 hover:bg-teal-50"
                        title="Download Document"
                        aria-label="Download Document"
                      >
                        <span className="uiverse-pill-icon"><Download className="h-3.5 w-3.5" /></span>
                        <span className="uiverse-pill-label">Download</span>
                      </button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* 8. ACTIVITY HISTORY TAB */}
        {activeTab === "activity" && (
          <div className="space-y-6 animate-in fade-in duration-150">
            <Card className="p-6 bg-white border border-slate-200/80 shadow-xs">
              <h3 className="font-bold text-sm text-slate-900 mb-4">
                Comprehensive Student Audit Trail & Activity Log
              </h3>

              <div className="space-y-4">
                {student.activityTimeline.map((act) => (
                  <div
                    key={act.id}
                    className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 text-xs"
                  >
                    <div className="h-8 w-8 rounded-lg bg-blue-100 text-[#2563EB] flex items-center justify-center shrink-0">
                      <Clock className="h-4 w-4" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">
                          {act.title}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {act.timestamp}
                        </span>
                      </div>
                      <p className="text-slate-600 mt-1">{act.description}</p>
                      <div className="flex items-center gap-2 mt-2 text-[10px] text-slate-400">
                        <span className="bg-white px-2 py-0.5 rounded-md border border-slate-200">
                          Actor: {act.actor}
                        </span>
                        <span className="bg-white px-2 py-0.5 rounded-md border border-slate-200">
                          Category: {act.category}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}
      </div>

      {/* Document Preview Modal */}
      {previewDoc && (
        <Modal
          isOpen={!!previewDoc}
          onClose={() => setPreviewDoc(null)}
          title={`Document Preview: ${previewDoc.name}`}
        >
          <div className="space-y-4 py-2">
            <div className="h-64 rounded-xl bg-slate-100 border border-slate-200 flex flex-col items-center justify-center text-slate-500">
              <FileText className="h-12 w-12 text-slate-400 mb-2" />
              <p className="text-xs font-semibold">{previewDoc.name}</p>
              <p className="text-[11px] text-slate-400">
                Official Document Repository Record ({previewDoc.type})
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPreviewDoc(null)}
              >
                Close Preview
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Portal Credentials Modal */}
      <Modal
        isOpen={showCredsModal}
        onClose={() => setShowCredsModal(false)}
        title={`Parent & Student Portal Credentials — ${student.fullName}`}
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Portal Login ID (Email) *</label>
            <input
              type="email"
              value={credEmail}
              onChange={(e) => setCredEmail(e.target.value)}
              placeholder="parent@gmail.com"
              className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">
              New Password (leave blank to keep current)
            </label>
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <input
                  type={showCredPass ? "text" : "password"}
                  value={credPassword}
                  onChange={(e) => setCredPassword(e.target.value)}
                  placeholder="Enter new password or generate"
                  className="w-full p-2.5 pr-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <button
                  type="button"
                  onClick={() => setShowCredPass(!showCredPass)}
                  className="absolute right-2.5 top-2.5 text-slate-400"
                >
                  {showCredPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCredPassword(`Parent@${Math.floor(1000 + Math.random() * 9000)}`);
                  setShowCredPass(true);
                }}
                className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-slate-700 dark:text-slate-200"
                title="Generate Password"
                aria-label="Generate Password"
              >
                <span className="uiverse-pill-icon"><RefreshCw className="h-4 w-4" /></span>
                <span className="uiverse-pill-label">Generate</span>
              </button>
            </div>
          </div>
          <label className="flex items-center gap-2 font-semibold text-emerald-700 pt-1">
            <input
              type="checkbox"
              checked={sendCredEmail}
              onChange={(e) => setSendCredEmail(e.target.checked)}
            />
            Send updated credentials email to Parent
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setShowCredsModal(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              isLoading={savingCreds}
              onClick={() => void handleSaveCredentials()}
            >
              Save Credentials
            </Button>
          </div>
        </div>
      </Modal>

      {/* Upload Document Modal */}
      {showUploadModal && (
        <Modal
          isOpen={showUploadModal}
          onClose={() => setShowUploadModal(false)}
          title="Upload Student Document"
        >
          <div className="space-y-4 py-2">
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Document Title
                </label>
                <input
                  type="text"
                  placeholder="e.g. Immunization Record, Previous Marksheet"
                  value={newDocName}
                  onChange={(e) => setNewDocName(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Document Category
                </label>
                <select
                  value={newDocType}
                  onChange={(e) => setNewDocType(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:outline-hidden focus:border-blue-500"
                >
                  <option value="Academic">Academic</option>
                  <option value="Identity">Identity</option>
                  <option value="Medical">Medical</option>
                  <option value="Disciplinary">Disciplinary</option>
                  <option value="Legal">Legal</option>
                </select>
              </div>

              <div className="p-6 border-2 border-dashed border-slate-300 rounded-xl text-center bg-slate-50/50">
                <FileText className="h-8 w-8 text-slate-400 mx-auto mb-2" />
                <p className="text-xs font-medium text-slate-700">
                  Drag and drop files here, or browse
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  PDF, PNG, JPG up to 10MB
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowUploadModal(false)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  alert(
                    `Document "${newDocName || "New Document"}" uploaded and submitted for administrative verification.`
                  );
                  setShowUploadModal(false);
                }}
              >
                Save & Upload
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
