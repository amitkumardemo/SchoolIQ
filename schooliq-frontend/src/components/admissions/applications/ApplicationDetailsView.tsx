"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  FileCheck2,
  FileText,
  GraduationCap,
  AlertCircle,
  ExternalLink,
  XCircle,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { launchFireworks } from "@/lib/celebrationFireworks";
import { Application, ApplicationStatus } from "@/types/admissions";
import {
  apiEnrollStudentFromApplication,
  apiFetchApplicationById,
  apiUpdateApplicationStatus,
} from "@/services/admissionsApiService";

export const ApplicationDetailsView: React.FC = () => {
  const params = useParams();
  const router = useRouter();
  const toast = useToast();

  const appId = Array.isArray(params?.id) ? params.id[0] : params?.id || "";

  const [application, setApplication] = useState<Application | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [sectionName, setSectionName] = useState("A");
  const [availableSections, setAvailableSections] = useState<string[]>([]);
  const [rollNo, setRollNo] = useState("");
  const [actionBusy, setActionBusy] = useState(false);

  const loadApp = useCallback(async () => {
    if (!appId) return;
    setLoading(true);
    setErrorMsg(null);
    const res = await apiFetchApplicationById(appId);
    if (!res.success || !res.data) {
      setErrorMsg(res.error || "Application record not found.");
      setLoading(false);
      return;
    }
    setApplication(res.data);
    setLoading(false);
  }, [appId]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void loadApp();
    });
    return () => cancelAnimationFrame(raf);
  }, [loadApp]);

  useEffect(() => {
    if (!application?.appliedClass) return;
    fetch("/api/academics/erp/bootstrap", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const classes: Array<{ name: string; sections?: Array<{ name: string }> }> = Array.isArray(
          json?.classes
        )
          ? json.classes
          : [];
        const matched = classes.find(
          (c) => c.name.trim().toLowerCase() === application.appliedClass.trim().toLowerCase()
        );
        const classSecs = matched?.sections?.map((s) => s.name).filter(Boolean) || [];
        const allSecs = Array.from(
          new Set(classes.flatMap((c) => (c.sections || []).map((s) => s.name)).filter(Boolean))
        );
        const list = classSecs.length > 0 ? classSecs : allSecs.length > 0 ? allSecs : ["A", "B", "C"];
        setAvailableSections(list);
        setSectionName(list[0]);
      })
      .catch(() => {});
  }, [application?.appliedClass]);

  const handleApprove = async () => {
    if (!application) return;
    setActionBusy(true);
    const res = await apiUpdateApplicationStatus(application.id, "APPROVED");
    setActionBusy(false);
    if (!res.success) {
      toast.error("Approval Failed", res.error || "Could not approve application.");
      return;
    }
    toast.success("Application Approved", "Applicant is now ready for Student SIS Enrollment.");
    void loadApp();
  };

  const handleConfirmRejection = async () => {
    if (!application || !rejectionReason.trim()) {
      toast.error("Reason Required", "Please specify a reason for rejection.");
      return;
    }
    setActionBusy(true);
    const res = await apiUpdateApplicationStatus(
      application.id,
      "REJECTED",
      rejectionReason.trim()
    );
    setActionBusy(false);
    if (!res.success) {
      toast.error("Rejection Failed", res.error || "Could not reject application.");
      return;
    }
    toast.warning("Application Rejected", rejectionReason);
    setShowRejectModal(false);
    void loadApp();
  };

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!application) return;
    setActionBusy(true);
    const res = await apiEnrollStudentFromApplication(application.id, {
      sectionName,
      rollNo: rollNo.trim() || undefined,
    });
    setActionBusy(false);
    if (!res.success || !res.data) {
      toast.error("Enrollment Failed", res.error || "Could not enroll student.");
      return;
    }
    window.dispatchEvent(new CustomEvent("schooliq_students_updated"));
    window.dispatchEvent(new CustomEvent("schooliq_applications_updated"));
    launchFireworks();
    toast.success(
      "Enrolled into Student Master (SIS)",
      `${res.data.student.admissionNo} created with exact admission photo & guardians!`
    );
    setShowEnrollModal(false);
    void loadApp();
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-20 rounded-2xl bg-white animate-pulse" />
        <div className="h-72 rounded-2xl bg-white animate-pulse" />
      </div>
    );
  }

  if (errorMsg || !application) {
    return (
      <div className="space-y-6">
        <PageHeader title="Application Details" subtitle="Admission record review." />
        <Card className="p-10 text-center space-y-3">
          <AlertCircle className="h-8 w-8 text-rose-500 mx-auto" />
          <p className="text-xs text-slate-600">{errorMsg || "Application not found."}</p>
          <Link href="/admissions/applications">
            <Button variant="outline" size="sm">Back to Applications</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const getStageIndex = (st: ApplicationStatus) => {
    if (st === "submitted") return 0;
    if (st === "under_review") return 1;
    if (st === "documents_pending") return 2;
    if (st === "approved") return 3;
    if (st === "admitted") return 4;
    return -1;
  };

  const stages: { stage: ApplicationStatus; label: string }[] = [
    { stage: "submitted", label: "Submitted" },
    { stage: "under_review", label: "Under Review" },
    { stage: "documents_pending", label: "Docs Verification" },
    { stage: "approved", label: "Approved" },
    { stage: "admitted", label: "Enrolled SIS" },
  ];
  const activeStageIdx = getStageIndex(application.status);

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          <div className="flex items-center gap-3">
            <span>{application.studentName}</span>
            <span className="font-mono text-sm font-normal text-slate-400">
              ({application.applicationNumber})
            </span>
          </div>
        }
        subtitle={`Applied for ${application.appliedClass} • Submitted ${application.submissionDate}`}
        breadcrumbs={[
          { label: "Admissions CRM", href: "/admissions/overview" },
          { label: "Applications", href: "/admissions/applications" },
          { label: application.applicationNumber },
        ]}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <Link href="/admissions/applications">
              <Button variant="outline" size="sm" icon={<ArrowLeft className="h-4 w-4" />}>
                Back
              </Button>
            </Link>
            {application.status !== "admitted" && application.status !== "rejected" && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowRejectModal(true)}
                  disabled={actionBusy}
                  icon={<XCircle className="h-4 w-4 text-rose-500" />}
                >
                  Reject
                </Button>
                {application.status !== "approved" && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleApprove}
                    disabled={actionBusy}
                    icon={<CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                  >
                    Approve Application
                  </Button>
                )}
                <Button
                  variant="teal"
                  size="sm"
                  onClick={() => setShowEnrollModal(true)}
                  disabled={actionBusy}
                  icon={<GraduationCap className="h-4 w-4" />}
                >
                  Enroll into Student SIS
                </Button>
              </>
            )}
            {application.enrolledStudent && (
              <Button
                variant="teal"
                size="sm"
                onClick={() => router.push("/academics/students")}
                icon={<ExternalLink className="h-4 w-4" />}
              >
                View in Students ({application.enrolledStudent.admissionNo})
              </Button>
            )}
          </div>
        }
      />

      {/* Stage Stepper */}
      <Card className="p-4">
        <div className="flex items-center justify-between gap-2 overflow-x-auto">
          {stages.map((st, idx) => {
            const done = idx <= activeStageIdx;
            return (
              <div
                key={st.stage}
                className={`flex-1 min-w-[110px] rounded-xl px-3 py-2 text-center text-xs font-bold border ${
                  done
                    ? "bg-teal-50 border-teal-200 text-teal-800"
                    : "bg-slate-50 border-slate-100 text-slate-400"
                }`}
              >
                {idx + 1}. {st.label}
              </div>
            );
          })}
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-bold text-slate-900">
                Student Profile &amp; Photo (Single Source of Truth)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                {application.studentPhotoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={application.studentPhotoUrl}
                    alt={application.studentName}
                    className="h-20 w-20 rounded-2xl object-cover border border-slate-200 shadow-xs"
                  />
                ) : (
                  <div className="h-20 w-20 rounded-2xl bg-slate-100 flex items-center justify-center text-xs text-slate-400">
                    No Photo
                  </div>
                )}
                <div className="space-y-1 text-xs">
                  <p className="text-base font-bold text-slate-900">{application.studentName}</p>
                  <p className="text-slate-500">
                    {application.appliedClass} • DOB: {application.dateOfBirth} • {application.gender}
                  </p>
                  <StatusBadge variant={application.status === "admitted" ? "success" : "info"}>
                    {application.status.replace("_", " ")}
                  </StatusBadge>
                </div>
              </div>

              <div className="divide-y divide-slate-100 text-xs pt-2">
                <div className="py-2 flex justify-between">
                  <span className="text-slate-400">Father</span>
                  <span className="font-semibold text-slate-800">
                    {application.fatherName} ({application.guardianMobile})
                  </span>
                </div>
                <div className="py-2 flex justify-between">
                  <span className="text-slate-400">Mother</span>
                  <span className="font-semibold text-slate-800">{application.motherName || "—"}</span>
                </div>
                <div className="py-2 flex justify-between">
                  <span className="text-slate-400">Blood Group / Category</span>
                  <span className="font-semibold text-slate-800">
                    {application.bloodGroup || "—"} • {application.category}
                  </span>
                </div>
                <div className="py-2 flex justify-between">
                  <span className="text-slate-400">Address</span>
                  <span className="font-semibold text-slate-800 text-right">
                    {application.residentialAddress}, {application.city}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-7">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-[#00BFA6]" />
                Uploaded Verification Documents ({application.documents.length})
              </CardTitle>
              <Link href="/admissions/document-verification">
                <Button variant="outline" size="xs">Open Verification Desk →</Button>
              </Link>
            </CardHeader>
            <CardContent>
              {application.documents.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  No documents were uploaded with this application yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {application.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <FileText className="h-5 w-5 text-blue-600 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">{doc.label}</p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {doc.fileName || "Uploaded File"} • {doc.uploadDate || "—"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <StatusBadge
                          variant={
                            doc.status === "verified"
                              ? "success"
                              : doc.status === "rejected"
                                ? "danger"
                                : "warning"
                          }
                        >
                          {doc.status}
                        </StatusBadge>
                        {doc.previewUrl && (
                          <a
                            href={doc.previewUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-bold text-blue-600 hover:underline"
                          >
                            View
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Reject Modal */}
      <Modal
        isOpen={showRejectModal}
        onClose={() => setShowRejectModal(false)}
        title="Reject Admission Application"
        size="sm"
      >
        <div className="space-y-4">
          <Input
            label="Rejection Reason *"
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            placeholder="Reason for rejecting this application..."
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowRejectModal(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleConfirmRejection} disabled={actionBusy}>
              Confirm Reject
            </Button>
          </div>
        </div>
      </Modal>

      {/* Enroll Modal */}
      <Modal
        isOpen={showEnrollModal}
        onClose={() => setShowEnrollModal(false)}
        title={`Enroll Student: ${application.studentName}`}
        size="sm"
      >
        <form onSubmit={handleEnroll} className="space-y-4">
          <p className="text-xs text-slate-500">
            Converts {application.applicationNumber} into an active Student Master record for{" "}
            <strong>{application.appliedClass}</strong> with exact uploaded R2 photo, guardians, and QR pass.
          </p>
          <Select
            label="Assign Section *"
            value={sectionName}
            onChange={(e) => setSectionName(e.target.value)}
          >
            {(availableSections.length > 0 ? availableSections : ["A", "B", "C"]).map((sec) => (
              <option key={sec} value={sec}>
                {sec}
              </option>
            ))}
          </Select>
          <Input
            label="Roll Number (Optional)"
            value={rollNo}
            onChange={(e) => setRollNo(e.target.value)}
            placeholder="e.g. 101"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setShowEnrollModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="teal" disabled={actionBusy}>
              {actionBusy ? "Enrolling..." : "Confirm & Enroll to SIS"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
