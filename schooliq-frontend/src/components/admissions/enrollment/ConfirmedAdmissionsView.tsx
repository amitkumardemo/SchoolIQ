"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Search,
  GraduationCap,
  CheckCircle2,
  ShieldCheck,
  RefreshCw,
  AlertCircle,
  QrCode,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { DataTable, Column } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { AdmissionsNav } from "@/components/admissions/AdmissionsNav";
import { Application, ConfirmedAdmission } from "@/types/admissions";
import {
  apiEnrollStudentFromApplication,
  apiFetchApplications,
} from "@/services/admissionsApiService";

function mapApplicationToEnrollmentRow(app: Application): ConfirmedAdmission {
  const isEnrolled = app.status === "admitted" || Boolean(app.enrolledStudentId);
  return {
    id: app.id,
    applicationId: app.id,
    admissionNumber:
      app.enrolledStudent?.admissionNo || "Pending Enrollment",
    studentName: app.studentName,
    gender: app.gender,
    class: app.enrolledStudent?.section?.class?.name || app.appliedClass,
    section:
      app.enrolledStudent?.section?.name || app.assignedSectionName || "—",
    rollNo: app.enrolledStudent?.rollNo || null,
    studentPhotoUrl:
      app.enrolledStudent?.photoUrl || app.studentPhotoUrl || null,
    qrTokenIssued: isEnrolled,
    enrolledStudentId: app.enrolledStudentId || null,
    academicSession: app.academicYear,
    parentName: app.fatherName,
    parentContact: app.guardianMobile,
    parentEmail: app.email,
    admissionDate: app.enrolledAt
      ? String(app.enrolledAt).split("T")[0]
      : app.submissionDate,
    applicationRef: app.applicationNumber,
    feeReceiptNo: isEnrolled ? "Active in SIS" : "Awaiting Enroll",
    status: isEnrolled ? "Enrolled to SIS" : "Confirmed",
    isConvertedToStudent: isEnrolled,
  };
}

export const ConfirmedAdmissionsView: React.FC = () => {
  const toast = useToast();
  const [rows, setRows] = useState<ConfirmedAdmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [classFilter, setClassFilter] = useState("all");

  const [selectedForSIS, setSelectedForSIS] = useState<ConfirmedAdmission | null>(null);
  const [assignedRollNumber, setAssignedRollNumber] = useState("");
  const [assignedSection, setAssignedSection] = useState("A");
  const [enrolling, setEnrolling] = useState(false);

  const loadCandidates = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const res = await apiFetchApplications();
    if (!res.success) {
      setErrorMsg(res.error || "Unable to load approved & enrolled applications.");
      setLoading(false);
      return;
    }

    const candidates = res.data
      .filter((a) => a.status === "approved" || a.status === "admitted")
      .map(mapApplicationToEnrollmentRow);

    setRows(candidates);
    setLoading(false);
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void loadCandidates();
    });
    return () => cancelAnimationFrame(raf);
  }, [loadCandidates]);

  const filteredData = useMemo(() => {
    return rows.filter((item) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matches =
          item.studentName.toLowerCase().includes(q) ||
          item.admissionNumber.toLowerCase().includes(q) ||
          item.parentName.toLowerCase().includes(q) ||
          item.applicationRef.toLowerCase().includes(q);
        if (!matches) return false;
      }
      if (classFilter !== "all" && item.class !== classFilter) return false;
      return true;
    });
  }, [rows, searchQuery, classFilter]);

  const handleConvertStudent = async () => {
    if (!selectedForSIS) return;
    setEnrolling(true);
    const res = await apiEnrollStudentFromApplication(selectedForSIS.id, {
      sectionName: assignedSection,
      rollNo: assignedRollNumber.trim() || undefined,
    });
    setEnrolling(false);

    if (!res.success || !res.data) {
      toast.error("Enrollment Error", res.error || "Failed to enroll student.");
      return;
    }

    window.dispatchEvent(new CustomEvent("schooliq_students_updated"));
    window.dispatchEvent(new CustomEvent("schooliq_applications_updated"));
    toast.success(
      "Enrolled into Student Master (SIS)",
      `${selectedForSIS.studentName} enrolled with Admission No. ${res.data.student.admissionNo} in Section ${assignedSection}. Photo & guardians rotated automatically!`
    );
    setSelectedForSIS(null);
    setAssignedRollNumber("");
    void loadCandidates();
  };

  const columns: Column<ConfirmedAdmission>[] = [
    {
      key: "admissionNumber",
      header: "Admission No / App Ref",
      render: (row) => (
        <div>
          <span className="font-mono text-[11px] font-bold text-[#081B4B] block">
            {row.admissionNumber}
          </span>
          <span className="font-mono text-[10px] text-slate-400">
            {row.applicationRef}
          </span>
        </div>
      ),
    },
    {
      key: "studentName",
      header: "Student Photo & Parent",
      render: (row) => (
        <div className="flex items-center gap-2.5">
          {row.studentPhotoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={row.studentPhotoUrl}
              alt={row.studentName}
              className="h-9 w-9 rounded-full object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="h-9 w-9 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-xs font-bold shrink-0">
              {(row.studentName || "S")[0]}
            </div>
          )}
          <div>
            <p className="font-bold text-slate-900">{row.studentName}</p>
            <p className="text-[11px] text-slate-400">
              {row.parentName} ({row.parentContact})
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "class",
      header: "Class & Section",
      render: (row) => (
        <span className="rounded-lg bg-teal-50 px-2 py-0.5 text-xs font-bold text-[#00BFA6] border border-teal-200/50">
          {row.class} {row.section !== "—" ? `- Sec ${row.section}` : ""}
        </span>
      ),
    },
    {
      key: "status",
      header: "SIS & QR Status",
      render: (row) =>
        row.isConvertedToStudent ? (
          <div className="flex items-center gap-1.5">
            <StatusBadge variant="success">Enrolled SIS</StatusBadge>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
              <QrCode className="h-3 w-3" /> QR Ready
            </span>
          </div>
        ) : (
          <StatusBadge variant="warning">Approved — Ready</StatusBadge>
        ),
    },
    {
      key: "actions",
      header: "Action",
      render: (row) =>
        row.isConvertedToStudent ? (
          <Link href="/academics/students">
            <Button variant="outline" size="xs" icon={<ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />}>
              View Student SIS
            </Button>
          </Link>
        ) : (
          <Button
            variant="teal"
            size="xs"
            icon={<GraduationCap className="h-3.5 w-3.5" />}
            onClick={() => {
              setSelectedForSIS(row);
              setAssignedSection("A");
            }}
          >
            Enroll to SIS
          </Button>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Confirmed Admissions"
        subtitle="1-click promotion of approved applicants into permanent Students with rotated R2 Photo & QR Pass"
        breadcrumbs={[
          { label: "Admissions CRM", href: "/admissions/overview" },
          { label: "Confirmed Enrollments" },
        ]}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={loadCandidates}
            leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />}
          >
            Refresh
          </Button>
        }
      />

      <AdmissionsNav />

      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-center justify-between">
          <span className="flex items-center gap-2 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 text-rose-600" />
            {errorMsg}
          </span>
          <Button variant="outline" size="sm" onClick={loadCandidates}>
            Retry
          </Button>
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-2xs flex flex-col md:flex-row gap-3">
        <div className="flex-1">
          <Input
            placeholder="Search by student, admission no, APP ref, parent..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            leftIcon={<Search className="h-4 w-4" />}
          />
        </div>
        <Select value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
          <option value="all">All Classes</option>
          <option value="Nursery">Nursery</option>
          <option value="Class 1">Class 1</option>
          <option value="Class 5">Class 5</option>
          <option value="Class 8">Class 8</option>
          <option value="Class 10">Class 10</option>
        </Select>
      </div>

      <DataTable<ConfirmedAdmission>
        columns={columns}
        data={filteredData}
        rowKey={(row) => row.id}
        isLoading={loading}
        emptyState={
          <div className="py-10 text-center text-xs text-slate-400">
            No approved or enrolled applications yet. Approve an application in the Applications Desk first.
          </div>
        }
      />

      <Modal
        isOpen={Boolean(selectedForSIS)}
        onClose={() => setSelectedForSIS(null)}
        title="Enroll Applicant into Student Master (SIS)"
        size="sm"
      >
        {selectedForSIS && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
              {selectedForSIS.studentPhotoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={selectedForSIS.studentPhotoUrl}
                  alt={selectedForSIS.studentName}
                  className="h-12 w-12 rounded-full object-cover border border-white"
                />
              )}
              <div className="text-xs">
                <p className="font-bold text-slate-900">{selectedForSIS.studentName}</p>
                <p className="text-slate-500">
                  {selectedForSIS.class} • Ref: {selectedForSIS.applicationRef}
                </p>
              </div>
            </div>

            <Select
              label="Target Section *"
              value={assignedSection}
              onChange={(e) => setAssignedSection(e.target.value)}
            >
              <option value="A">Section A</option>
              <option value="B">Section B</option>
              <option value="C">Section C</option>
            </Select>

            <Input
              label="Roll Number (Optional)"
              value={assignedRollNumber}
              onChange={(e) => setAssignedRollNumber(e.target.value)}
              placeholder="Auto / manual roll number e.g. 101"
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setSelectedForSIS(null)}>
                Cancel
              </Button>
              <Button
                variant="teal"
                onClick={handleConvertStudent}
                disabled={enrolling}
                icon={<CheckCircle2 className="h-4 w-4" />}
              >
                {enrolling ? "Creating Student..." : "Confirm SIS Enrollment"}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
