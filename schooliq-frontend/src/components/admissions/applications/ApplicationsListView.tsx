"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Eye,
  FileCheck2,
  AlertCircle,
  RefreshCw,
  QrCode,
  Copy,
  Download,
  Printer,
  ExternalLink,
  FileDown,
} from "lucide-react";
import QRCode from "qrcode";
import { QRCodeImage } from "@/components/common/QRCodeImage";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { openPrintableBlankAdmissionForm } from "@/lib/printBlankAdmissionForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { DataTable, Column } from "@/components/ui/DataTable";
import { Pagination } from "@/components/ui/Pagination";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { AdmissionsNav } from "@/components/admissions/AdmissionsNav";
import { Application, ApplicationStatus } from "@/types/admissions";
import { apiFetchApplications } from "@/services/admissionsApiService";

export const ApplicationsListView: React.FC = () => {
  const router = useRouter();
  const toast = useToast();
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showQrModal, setShowQrModal] = useState(false);
  const [tenantInfo, setTenantInfo] = useState<{
    tenantId: string;
    schoolCode: string;
    schoolName: string;
  }>({
    tenantId: "",
    schoolCode: "",
    schoolName: "SchoolIQ",
  });

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const t = json?.tenant;
        const u = json?.user || json?.session || json;
        const tid = t?.id || u?.tenantId || "";
        const scode = t?.schoolCode || u?.schoolCode || "";
        const sname = t?.name || u?.tenantName || u?.schoolName || "School Admissions";
        if (tid || scode) {
          setTenantInfo({ tenantId: tid, schoolCode: scode, schoolName: sname });
        }
      })
      .catch(() => {});
  }, []);

  const schoolKey = tenantInfo.schoolCode || tenantInfo.tenantId;
  const publicAdmissionUrl = useMemo(() => {
    if (!schoolKey) return "";
    const configuredDomain =
      process.env.NEXT_PUBLIC_APP_URL || "https://schooliqcrm.srpskanhra.com";
    const origin =
      typeof window !== "undefined" &&
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1"
        ? window.location.origin
        : configuredDomain.replace(/\/$/, "");
    return `${origin}/admission/${encodeURIComponent(schoolKey)}`;
  }, [schoolKey]);

  const localPreviewUrl = useMemo(() => {
    if (!schoolKey) return "";
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/admission/${encodeURIComponent(schoolKey)}`;
  }, [schoolKey]);

  const handleCopyQrLink = async () => {
    if (!publicAdmissionUrl) return;
    await navigator.clipboard?.writeText(publicAdmissionUrl).catch(() => {});
    toast.success("Online Admission link copied!");
  };

  const handleDownloadQrPng = async () => {
    if (!publicAdmissionUrl) return;
    try {
      const url = await QRCode.toDataURL(publicAdmissionUrl, {
        width: 800,
        margin: 2,
        errorCorrectionLevel: "H",
      });
      const a = document.createElement("a");
      a.href = url;
      a.download = "online-admission-qr.png";
      a.click();
    } catch {
      toast.error("Could not generate QR PNG.");
    }
  };

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [classFilter, setClassFilter] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortColumn, setSortColumn] = useState<string>("submissionDate");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const res = await apiFetchApplications();
    if (!res.success) {
      setErrorMsg(res.error || "Failed to load admission applications.");
    } else {
      setApplications(res.data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void loadApplications();
    });
    const handler = () => void loadApplications();
    window.addEventListener("schooliq_applications_updated", handler);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("schooliq_applications_updated", handler);
    };
  }, [loadApplications]);

  const filteredData = useMemo(() => {
    return applications.filter((app) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matches =
          app.studentName.toLowerCase().includes(q) ||
          app.applicationNumber.toLowerCase().includes(q) ||
          app.fatherName.toLowerCase().includes(q) ||
          app.guardianMobile.includes(q);
        if (!matches) return false;
      }
      if (statusFilter !== "all" && app.status !== statusFilter) return false;
      if (classFilter !== "all" && app.appliedClass !== classFilter) return false;
      return true;
    });
  }, [applications, searchQuery, statusFilter, classFilter]);

  const sortedData = useMemo(() => {
    return [...filteredData].sort((a, b) => {
      let aVal = a[sortColumn as keyof Application] ?? "";
      let bVal = b[sortColumn as keyof Application] ?? "";
      if (typeof aVal === "string") aVal = aVal.toLowerCase();
      if (typeof bVal === "string") bVal = bVal.toLowerCase();
      if (aVal < bVal) return sortDirection === "asc" ? -1 : 1;
      if (aVal > bVal) return sortDirection === "asc" ? 1 : -1;
      return 0;
    });
  }, [filteredData, sortColumn, sortDirection]);

  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [sortedData, currentPage, pageSize]);

  const totalPages = Math.ceil(sortedData.length / pageSize) || 1;

  const handleSort = (key: string) => {
    if (sortColumn === key) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortColumn(key);
      setSortDirection("asc");
    }
  };

  const getStatusBadgeVariant = (status: ApplicationStatus) => {
    switch (status) {
      case "draft":
        return "neutral";
      case "submitted":
        return "info";
      case "under_review":
        return "warning";
      case "documents_pending":
        return "danger";
      case "approved":
        return "teal";
      case "admitted":
        return "success";
      case "rejected":
        return "neutral";
    }
  };

  const columns: Column<Application>[] = [
    {
      key: "applicationNumber",
      header: "App No",
      sortable: true,
      render: (row) => (
        <span className="font-mono text-[11px] font-bold text-[#2563EB]">
          {row.applicationNumber}
        </span>
      ),
    },
    {
      key: "studentName",
      header: "Applicant & Photo",
      sortable: true,
      render: (row) => (
        <div className="flex items-center gap-2.5">
          {row.studentPhotoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={row.studentPhotoUrl}
              alt={row.studentName}
              className="h-8 w-8 rounded-full object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="h-8 w-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-[11px] font-bold shrink-0">
              {(row.studentName || "S")[0]}
            </div>
          )}
          <div>
            <p className="font-bold text-slate-900">{row.studentName}</p>
            <p className="text-[11px] text-slate-400">
              {row.gender} • DOB: {row.dateOfBirth}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "appliedClass",
      header: "Applied Class",
      sortable: true,
      render: (row) => (
        <span className="font-semibold text-slate-800">{row.appliedClass}</span>
      ),
    },
    {
      key: "fatherName",
      header: "Parent Contact",
      render: (row) => (
        <div>
          <p className="text-slate-700 font-medium">{row.fatherName}</p>
          <p className="text-[11px] font-mono text-slate-400">{row.guardianMobile}</p>
        </div>
      ),
    },
    {
      key: "documents",
      header: "Docs",
      render: (row) => {
        const verified = row.documents.filter((d) => d.status === "verified").length;
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
            <FileCheck2 className="h-3.5 w-3.5 text-[#00BFA6]" />
            {verified}/{row.documents.length}
          </span>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      render: (row) => (
        <StatusBadge variant={getStatusBadgeVariant(row.status)}>
          {row.status.replace("_", " ")}
        </StatusBadge>
      ),
    },
    {
      key: "actions",
      header: "Action",
      render: (row) => (
        <Link href={`/admissions/applications/${row.id}`}>
          <Button variant="outline" size="xs" icon={<Eye className="h-3 w-3" />}>
            Review
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Applications"
        subtitle="Review submitted forms, uploaded photos & documents, and verify applicants"
        breadcrumbs={[
          { label: "Admissions CRM", href: "/admissions/overview" },
          { label: "Applications" },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Download / Print Sample Admission Form"
              icon={<FileDown className="h-4 w-4 text-emerald-600" />}
              onClick={() =>
                openPrintableBlankAdmissionForm({
                  name: tenantInfo.schoolName,
                })
              }
            />
            <Button
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Online Admission QR & Link"
              icon={<QrCode className="h-4 w-4 text-indigo-600" />}
              onClick={() => setShowQrModal(true)}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={loadApplications}
              leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />}
            >
              Refresh
            </Button>
            <Button
              variant="teal"
              size="sm"
              href="/admissions/applications/new"
              iconOnly
              tooltip="New Application"
              icon={<Plus className="h-4 w-4" />}
            />
          </div>
        }
      />

      <AdmissionsNav />

      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-center justify-between">
          <span className="flex items-center gap-2 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 text-rose-600" />
            {errorMsg}
          </span>
          <Button variant="outline" size="sm" onClick={loadApplications}>
            Retry
          </Button>
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-2xs flex flex-col md:flex-row gap-3">
        <div className="flex-1">
          <Input
            placeholder="Search by applicant name, APP No, parent name, mobile..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            leftIcon={<Search className="h-4 w-4" />}
          />
        </div>
        <div className="flex items-center gap-3">
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="all">All Statuses</option>
            <option value="submitted">Submitted</option>
            <option value="under_review">Under Review</option>
            <option value="documents_pending">Docs Pending</option>
            <option value="approved">Approved</option>
            <option value="admitted">Enrolled</option>
            <option value="rejected">Rejected</option>
          </Select>

          <Select
            value={classFilter}
            onChange={(e) => {
              setClassFilter(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="all">All Classes</option>
            <option value="Nursery">Nursery</option>
            <option value="Class 1">Class 1</option>
            <option value="Class 5">Class 5</option>
            <option value="Class 8">Class 8</option>
            <option value="Class 9">Class 9</option>
            <option value="Class 10">Class 10</option>
          </Select>
        </div>
      </div>

      <DataTable<Application>
        columns={columns}
        data={paginatedData}
        rowKey={(row) => row.id}
        isLoading={loading}
        onRowClick={(row) => router.push(`/admissions/applications/${row.id}`)}
        sortColumn={sortColumn}
        sortDirection={sortDirection}
        onSort={handleSort}
        emptyState={
          <div className="py-10 text-center text-xs text-slate-400">
            No applications submitted yet. Click &ldquo;New Application&rdquo; or convert an enquiry lead.
          </div>
        }
      />

      {sortedData.length > 0 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          totalItems={sortedData.length}
          onPageChange={setCurrentPage}
          onPageSizeChange={(sz) => {
            setPageSize(sz);
            setCurrentPage(1);
          }}
        />
      )}

      {/* Online Admission QR & Link Modal */}
      <Modal
        isOpen={showQrModal}
        onClose={() => setShowQrModal(false)}
        title="Online Admission Form QR & Link"
        size="md"
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-500">
            Share this QR code or link so parents can submit full online admission applications
            directly into your Applications list.
          </p>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white p-5 flex flex-col items-center text-center space-y-2.5">
            <p className="text-sm font-extrabold text-slate-800">{tenantInfo.schoolName}</p>
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
              Scan to Apply for Online Admission
            </p>
            {publicAdmissionUrl ? (
              <QRCodeImage value={publicAdmissionUrl} size={184} />
            ) : (
              <div className="h-44 w-44 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400">
                Loading school QR...
              </div>
            )}
            <p className="text-[10px] text-slate-400 break-all max-w-full font-mono">
              {publicAdmissionUrl}
            </p>
          </div>

          <div className="flex items-center justify-center gap-3">
            <Button
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Copy Link"
              icon={<Copy className="h-4 w-4" />}
              onClick={() => void handleCopyQrLink()}
            />
            <Button
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Download QR PNG"
              icon={<Download className="h-4 w-4" />}
              onClick={() => void handleDownloadQrPng()}
            />
            <Button
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Print QR"
              icon={<Printer className="h-4 w-4" />}
              onClick={() => window.print()}
            />
            <Button
              variant="teal"
              size="sm"
              iconOnly
              tooltip="Open Online Admission Form"
              icon={<ExternalLink className="h-4 w-4" />}
              onClick={() => {
                if (localPreviewUrl) window.open(localPreviewUrl, "_blank");
              }}
            />
          </div>
        </div>
      </Modal>
    </div>
  );
};
