"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  UserPlus,
  Search,
  Download,
  FileSpreadsheet,
  Eye,
  QrCode,
  Copy,
  ExternalLink,
  Printer,
} from "lucide-react";
import QRCode from "qrcode";
import { QRCodeImage } from "@/components/common/QRCodeImage";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { DataTable, Column } from "@/components/ui/DataTable";
import { Pagination } from "@/components/ui/Pagination";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { AdmissionsNav } from "@/components/admissions/AdmissionsNav";
import { Enquiry, EnquiryStatus, EnquirySource } from "@/types/admissions";
import {
  apiFetchEnquiries,
  apiCreateEnquiry,
  apiFetchCounsellors,
  StaffCounsellor,
} from "@/services/admissionsApiService";

export const EnquiriesManagementView: React.FC = () => {
  const router = useRouter();
  const toast = useToast();

  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [counsellors, setCounsellors] = useState<StaffCounsellor[]>([]);
  const [apiError, setApiError] = useState<string | null>(null);

  React.useEffect(() => {
    let isMounted = true;
    const load = async () => {
      const [res, staffRes] = await Promise.all([
        apiFetchEnquiries(),
        apiFetchCounsellors(),
      ]);
      if (isMounted) {
        if (!res.success) {
          setApiError(res.error || "Unable to fetch enquiries from backend.");
        } else {
          setApiError(null);
        }
        setEnquiries(res.data);
        if (staffRes.success) {
          setCounsellors(staffRes.data);
        }
      }
    };
    void load();
    window.addEventListener("schooliq_enquiries_updated", load);
    window.addEventListener("schooliq_session_updated", load);
    return () => {
      isMounted = false;
      window.removeEventListener("schooliq_enquiries_updated", load);
      window.removeEventListener("schooliq_session_updated", load);
    };
  }, []);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [counsellorFilter, setCounsellorFilter] = useState<string>("all");
  const [classFilter, setClassFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");

  // Selection & bulk actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showNewModal, setShowNewModal] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrSource, setQrSource] = useState<"CAMPAIGN" | "GOOGLE_ADS" | "WEBSITE" | "WALK_IN">("CAMPAIGN");
  const [tenantInfo, setTenantInfo] = useState<{
    tenantId: string;
    schoolCode: string;
    schoolName: string;
  }>({
    tenantId: "",
    schoolCode: "",
    schoolName: "SchoolIQ",
  });
  const [showBulkAssignModal, setShowBulkAssignModal] = useState(false);

  React.useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const t = json?.tenant;
        const u = json?.user || json?.session || json;
        const tid = t?.id || u?.tenantId || "";
        const scode = t?.schoolCode || u?.schoolCode || "";
        const sname = t?.name || u?.tenantName || u?.schoolName || "School Admissions";
        if (tid || scode) {
          setTenantInfo({
            tenantId: tid,
            schoolCode: scode,
            schoolName: sname,
          });
        }
      })
      .catch(() => {});
  }, []);

  const schoolKey = tenantInfo.schoolCode || tenantInfo.tenantId;

  const publicEnquiryUrl = useMemo(() => {
    if (!schoolKey) return "";
    const configuredDomain =
      process.env.NEXT_PUBLIC_APP_URL || "https://schooliqcrm.srpskanhra.com";
    const origin =
      typeof window !== "undefined" &&
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1"
        ? window.location.origin
        : configuredDomain.replace(/\/$/, "");
    return `${origin}/enquiry/${encodeURIComponent(schoolKey)}?source=${qrSource}`;
  }, [schoolKey, qrSource]);

  const localPreviewUrl = useMemo(() => {
    if (!schoolKey) return "";
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/enquiry/${encodeURIComponent(schoolKey)}?source=${qrSource}`;
  }, [schoolKey, qrSource]);

  const handleCopyQrLink = async () => {
    if (!publicEnquiryUrl) return;
    await navigator.clipboard?.writeText(publicEnquiryUrl).catch(() => {});
    toast.success("Public Enquiry link copied!");
  };

  const handleDownloadQrPng = async () => {
    if (!publicEnquiryUrl) return;
    try {
      const url = await QRCode.toDataURL(publicEnquiryUrl, {
        width: 800,
        margin: 2,
        errorCorrectionLevel: "H",
      });
      const a = document.createElement("a");
      a.href = url;
      a.download = `admission-enquiry-qr-${qrSource.toLowerCase()}.png`;
      a.click();
    } catch {
      toast.error("Could not generate QR PNG.");
    }
  };
  const [selectedCounsellorForBulk, setSelectedCounsellorForBulk] = useState("");

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Sorting
  const [sortColumn, setSortColumn] = useState<string>("createdAt");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");

  // Add Enquiry form state inside quick modal
  const [newEnquiryForm, setNewEnquiryForm] = useState({
    studentName: "",
    dateOfBirth: "",
    gender: "Male" as "Male" | "Female" | "Other",
    parentName: "",
    relationship: "Father" as "Father" | "Mother" | "Guardian",
    mobileNumber: "",
    email: "",
    interestedClass: "Class 1",
    previousSchool: "",
    source: "Website" as EnquirySource,
    address: "",
    city: "",
    assignedCounsellor: "",
    notes: "",
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Filtered and sorted enquiries
  const filteredData = useMemo(() => {
    return enquiries.filter((item) => {
      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesSearch =
          item.studentName.toLowerCase().includes(q) ||
          item.parentName.toLowerCase().includes(q) ||
          item.enquiryNumber.toLowerCase().includes(q) ||
          item.mobileNumber.toLowerCase().includes(q) ||
          item.email.toLowerCase().includes(q);
        if (!matchesSearch) return false;
      }
      // Status filter
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      // Counsellor filter
      if (counsellorFilter !== "all" && item.assignedCounsellor !== counsellorFilter) return false;
      // Class filter
      if (classFilter !== "all" && item.interestedClass !== classFilter) return false;
      // Source filter
      if (sourceFilter !== "all" && item.source !== sourceFilter) return false;

      return true;
    });
  }, [enquiries, searchQuery, statusFilter, counsellorFilter, classFilter, sourceFilter]);

  // Sort data
  const sortedData = useMemo(() => {
    return [...filteredData].sort((a, b) => {
      let aVal = a[sortColumn as keyof Enquiry] ?? "";
      let bVal = b[sortColumn as keyof Enquiry] ?? "";
      if (typeof aVal === "string") aVal = aVal.toLowerCase();
      if (typeof bVal === "string") bVal = bVal.toLowerCase();

      if (aVal < bVal) return sortDirection === "asc" ? -1 : 1;
      if (aVal > bVal) return sortDirection === "asc" ? 1 : -1;
      return 0;
    });
  }, [filteredData, sortColumn, sortDirection]);

  // Paginated records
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

  const handleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedIds.length === paginatedData.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(paginatedData.map((d) => d.id));
    }
  };

  // Bulk actions
  const handleBulkMarkContacted = () => {
    setEnquiries((prev) =>
      prev.map((e) =>
        selectedIds.includes(e.id) ? { ...e, status: "contacted" as EnquiryStatus } : e
      )
    );
    toast.success(
      "Enquiries Updated",
      `${selectedIds.length} lead(s) marked as Contacted.`
    );
    setSelectedIds([]);
  };

  const handleBulkAssignCounsellor = () => {
    if (!selectedCounsellorForBulk) return;
    setEnquiries((prev) =>
      prev.map((e) =>
        selectedIds.includes(e.id)
          ? { ...e, assignedCounsellor: selectedCounsellorForBulk }
          : e
      )
    );
    toast.success(
      "Counsellor Assigned",
      `Assigned ${selectedIds.length} lead(s) to ${selectedCounsellorForBulk}.`
    );
    setSelectedIds([]);
    setShowBulkAssignModal(false);
  };

  const handleExportCSV = () => {
    const headers = [
      "Enquiry Number",
      "Student Name",
      "Parent Name",
      "Contact",
      "Email",
      "Class",
      "Source",
      "Counsellor",
      "Status",
    ];
    const rows = filteredData.map((e) => [
      e.enquiryNumber,
      e.studentName,
      e.parentName,
      e.mobileNumber,
      e.email,
      e.interestedClass,
      e.source,
      e.assignedCounsellor,
      e.status,
    ]);
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((r) => r.map((c) => `"${c}"`).join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `schooliq_enquiries_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Export Complete", `Exported ${filteredData.length} enquiries to CSV.`);
  };

  // Form Validation and submission for Add Enquiry
  const validateForm = () => {
    const errors: Record<string, string> = {};
    if (!newEnquiryForm.studentName.trim()) {
      errors.studentName = "Student name is required";
    }
    if (!newEnquiryForm.parentName.trim()) {
      errors.parentName = "Parent/Guardian name is required";
    }
    if (!newEnquiryForm.mobileNumber.trim()) {
      errors.mobileNumber = "Mobile number is required";
    } else if (!/^[0-9+ -]{10,14}$/.test(newEnquiryForm.mobileNumber.trim())) {
      errors.mobileNumber = "Valid 10-digit mobile number required";
    }
    if (newEnquiryForm.email.trim() && !/^\S+@\S+\.\S+$/.test(newEnquiryForm.email.trim())) {
      errors.email = "Invalid email address format";
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleCreateEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    const newId = `enq-${Math.floor(100 + Math.random() * 900)}`;
    const newEnqNumber = `ENQ-2026-${Math.floor(150 + Math.random() * 850)}`;

    const created: Enquiry = {
      id: newId,
      enquiryNumber: newEnqNumber,
      studentName: newEnquiryForm.studentName,
      dateOfBirth: newEnquiryForm.dateOfBirth || "2018-01-01",
      gender: newEnquiryForm.gender,
      parentName: newEnquiryForm.parentName,
      relationship: newEnquiryForm.relationship,
      mobileNumber: newEnquiryForm.mobileNumber,
      email: newEnquiryForm.email || `${newEnquiryForm.studentName.toLowerCase().replace(/\s/g, "")}@example.com`,
      interestedClass: newEnquiryForm.interestedClass,
      previousSchool: newEnquiryForm.previousSchool,
      source: newEnquiryForm.source,
      address: newEnquiryForm.address,
      city: newEnquiryForm.city,
      assignedCounsellor: newEnquiryForm.assignedCounsellor,
      status: "new",
      priority: "High",
      notes: newEnquiryForm.notes,
      createdAt: new Date().toISOString(),
      timeline: [
        {
          id: `t-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          title: "Enquiry Registered",
          description: "Logged via SchoolIQ Registrar Portal",
          performedBy: "Current User",
          type: "status_change",
        },
      ],
    };

    const res = await apiCreateEnquiry(created);
    if (!res.success || !res.data) {
      toast.error(
        "Database Save Failed",
        res.error || "Could not persist enquiry in PostgreSQL database."
      );
      return;
    }
    const finalItem = res.data;
    setEnquiries((prev) => [finalItem, ...prev.filter((item) => item.id !== finalItem.id)]);
    toast.success("Enquiry Logged", `Record ${finalItem.enquiryNumber} for ${finalItem.studentName} saved in DB.`);
    setShowNewModal(false);
    // Reset form
    setNewEnquiryForm({
      studentName: "",
      dateOfBirth: "",
      gender: "Male",
      parentName: "",
      relationship: "Father",
      mobileNumber: "",
      email: "",
      interestedClass: "Class 1",
      previousSchool: "",
      source: "Campus Walk-in",
      address: "",
      city: "",
      assignedCounsellor: counsellors[0]?.name || "",
      notes: "",
    });
  };

  // Table Columns
  const columns: Column<Enquiry>[] = [
    {
      key: "enquiryNumber",
      header: "Enquiry ID",
      sortable: true,
      render: (row) => (
        <span className="font-mono text-[11px] font-bold text-[#2563EB]">
          {row.enquiryNumber}
        </span>
      ),
    },
    {
      key: "studentName",
      header: "Student & Parent",
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-bold text-slate-900">{row.studentName}</p>
          <p className="text-[11px] text-slate-400">
            {row.parentName} ({row.relationship})
          </p>
        </div>
      ),
    },
    {
      key: "mobileNumber",
      header: "Contact",
      render: (row) => (
        <div>
          <p className="font-medium text-slate-700">{row.mobileNumber}</p>
          <p className="text-[10.5px] text-slate-400 truncate max-w-[140px]">
            {row.email}
          </p>
        </div>
      ),
    },
    {
      key: "interestedClass",
      header: "Class",
      sortable: true,
      render: (row) => (
        <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
          {row.interestedClass}
        </span>
      ),
    },
    {
      key: "source",
      header: "Source",
      sortable: true,
      render: (row) => <span className="text-slate-600">{row.source}</span>,
    },
    {
      key: "assignedCounsellor",
      header: "Counsellor",
      sortable: true,
      render: (row) => (
        <span className="font-medium text-slate-800">{row.assignedCounsellor}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      render: (row) => {
        const variantMap = {
          new: "info" as const,
          contacted: "teal" as const,
          follow_up: "warning" as const,
          converted: "success" as const,
          closed: "neutral" as const,
        };
        return (
          <StatusBadge variant={variantMap[row.status] || "neutral"} size="sm">
            {row.status.replace("_", " ")}
          </StatusBadge>
        );
      },
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Link href={`/admissions/enquiries/${row.id}`} title="Inspect Enquiry">
            <button className="p-1.5 rounded-lg text-slate-400 hover:text-[#2563EB] hover:bg-blue-50 transition-colors">
              <Eye className="h-4 w-4" />
            </button>
          </Link>
          <Link href={`/admissions/applications/new?enquiryId=${row.id}`} title="Convert to Application">
            <button className="p-1.5 rounded-lg text-slate-400 hover:text-[#00BFA6] hover:bg-teal-50 transition-colors">
              <FileSpreadsheet className="h-4 w-4" />
            </button>
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Enquiries"
        subtitle="Intake funnel, prospective student tracking, and counsellor assignments"
        breadcrumbs={[
          { label: "Admissions CRM", href: "/admissions/overview" },
          { label: "Enquiries" },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Admission Enquiry QR & Ad Link"
              icon={<QrCode className="h-4 w-4 text-indigo-600" />}
              onClick={() => setShowQrModal(true)}
            />
            <Button
              variant="outline"
              size="sm"
              iconOnly
              tooltip="Export CSV"
              icon={<Download className="h-4 w-4" />}
              onClick={handleExportCSV}
            />
            <Button
              variant="teal"
              size="sm"
              iconOnly
              tooltip="Add New Enquiry"
              icon={<UserPlus className="h-4 w-4" />}
              onClick={() => setShowNewModal(true)}
            />
          </div>
        }
      />

      {/* Module Navigation Subbar */}
      <AdmissionsNav />

      {apiError && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
          {apiError}
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white dark:bg-[#111B30] p-3.5 rounded-2xl border border-slate-200/80 dark:border-[#253456] shadow-2xs">
        {/* Search input */}
        <div className="relative w-full sm:max-w-md">
          <Input
            placeholder="Search student, parent, enquiry ID, or phone..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            prefixIcon={<Search className="h-4 w-4 text-slate-400" />}
          />
        </div>

        {/* Quick Dropdown Filters */}
        <div className="flex items-center flex-wrap gap-2 w-full sm:w-auto">
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="w-36"
          >
            <option value="all">All Statuses</option>
            <option value="new">New</option>
            <option value="contacted">Contacted</option>
            <option value="follow_up">Follow-up</option>
            <option value="converted">Converted</option>
            <option value="closed">Closed</option>
          </Select>

          <Select
            value={counsellorFilter}
            onChange={(e) => {
              setCounsellorFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="w-40"
          >
            <option value="all">All Counsellors</option>
            {counsellors.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </Select>

          <Select
            value={classFilter}
            onChange={(e) => {
              setClassFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="w-32"
          >
            <option value="all">All Classes</option>
            <option value="Nursery">Nursery</option>
            <option value="Class 1">Class 1</option>
            <option value="Class 2">Class 2</option>
            <option value="Class 3">Class 3</option>
            <option value="Class 5">Class 5</option>
            <option value="Class 6">Class 6</option>
            <option value="Class 8">Class 8</option>
            <option value="Class 10">Class 10</option>
          </Select>

          <Select
            value={sourceFilter}
            onChange={(e) => {
              setSourceFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="w-36"
          >
            <option value="all">All Sources</option>
            <option value="Website">Website</option>
            <option value="Campus Walk-in">Walk-in</option>
            <option value="Parent Referral">Referral</option>
            <option value="Social Media">Social Media</option>
            <option value="Google Ads">Google Ads</option>
            <option value="Education Fair">Education Fair</option>
          </Select>
        </div>
      </div>

      {/* Bulk Action Notification Bar when rows selected */}
      {selectedIds.length > 0 && (
        <div className="flex items-center justify-between p-3 rounded-2xl bg-[#081B4B] text-white animate-in fade-in duration-150">
          <div className="flex items-center gap-2 pl-2 text-xs font-semibold">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal-400 text-slate-950 font-bold text-[10px]">
              {selectedIds.length}
            </span>
            <span>Enquiries Selected</span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="xs"
              className="bg-white/10 text-white border-white/20 hover:bg-white/20"
              onClick={handleBulkMarkContacted}
            >
              Mark Contacted
            </Button>
            <Button
              variant="teal"
              size="xs"
              onClick={() => {
                setSelectedCounsellorForBulk(counsellors[0]?.name || "");
                setShowBulkAssignModal(true);
              }}
            >
              Assign Counsellor
            </Button>
            <Button
              variant="ghost"
              size="xs"
              className="text-slate-300 hover:text-white"
              onClick={() => setSelectedIds([])}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* Enquiries Data Table or Empty State */}
      {filteredData.length === 0 ? (
        <div className="p-12 text-center bg-white border border-slate-200/90 shadow-xs rounded-2xl">
          <div className="max-w-md mx-auto space-y-4">
            <div className="h-16 w-16 mx-auto rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center">
              <UserPlus className="h-8 w-8" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {enquiries.length === 0
                  ? "No Prospective Enquiries Yet"
                  : "No Enquiries Match Selected Filters"}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {enquiries.length === 0
                  ? "Capture your school's walk-in, phone, or online admission leads to begin nurturing prospective students."
                  : "Try clearing search terms or selecting 'All' across status and counsellor filters."}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {enquiries.length === 0 ? (
                <Button
                  variant="teal"
                  size="sm"
                  onClick={() => setShowNewModal(true)}
                  icon={<UserPlus className="h-4 w-4" />}
                >
                  Intake First Enquiry
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearchQuery("");
                    setStatusFilter("all");
                    setCounsellorFilter("all");
                    setClassFilter("all");
                    setSourceFilter("all");
                  }}
                >
                  Reset Filters
                </Button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <>
          <DataTable
            columns={columns}
            data={paginatedData}
            rowKey={(row) => row.id}
            sortColumn={sortColumn}
            sortDirection={sortDirection}
            onSort={handleSort}
            selectedIds={selectedIds}
            onSelectRow={handleSelectRow}
            onSelectAll={handleSelectAll}
            onRowClick={(row) => router.push(`/admissions/enquiries/${row.id}`)}
          />

          {/* Pagination Bar */}
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={sortedData.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setCurrentPage(1);
            }}
          />
        </>
      )}

      {/* Modal: Add New Enquiry */}
      <Modal
        isOpen={showNewModal}
        onClose={() => setShowNewModal(false)}
        title="Intake New Enquiry"
        description="Register a prospective student enquiry directly into the admissions pipeline."
        size="lg"
      >
        <form onSubmit={handleCreateEnquiry} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Input
              label="Student Full Name *"
              placeholder="e.g. Aarav Sharma"
              value={newEnquiryForm.studentName}
              onChange={(e) =>
                setNewEnquiryForm({ ...newEnquiryForm, studentName: e.target.value })
              }
              error={formErrors.studentName}
            />

            <Input
              label="Date of Birth"
              type="date"
              value={newEnquiryForm.dateOfBirth}
              onChange={(e) =>
                setNewEnquiryForm({ ...newEnquiryForm, dateOfBirth: e.target.value })
              }
            />

            <Select
              label="Gender"
              value={newEnquiryForm.gender}
              onChange={(e) =>
                setNewEnquiryForm({
                  ...newEnquiryForm,
                  gender: e.target.value as "Male" | "Female" | "Other",
                })
              }
            >
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </Select>

            <Select
              label="Interested Class *"
              value={newEnquiryForm.interestedClass}
              onChange={(e) =>
                setNewEnquiryForm({ ...newEnquiryForm, interestedClass: e.target.value })
              }
            >
              <option value="Nursery">Nursery</option>
              <option value="KG">KG</option>
              <option value="Class 1">Class 1</option>
              <option value="Class 2">Class 2</option>
              <option value="Class 3">Class 3</option>
              <option value="Class 4">Class 4</option>
              <option value="Class 5">Class 5</option>
              <option value="Class 6">Class 6</option>
              <option value="Class 7">Class 7</option>
              <option value="Class 8">Class 8</option>
              <option value="Class 9">Class 9</option>
              <option value="Class 10">Class 10</option>
              <option value="Class 11">Class 11</option>
            </Select>

            <Input
              label="Parent / Guardian Name *"
              placeholder="e.g. Rajesh Sharma"
              value={newEnquiryForm.parentName}
              onChange={(e) =>
                setNewEnquiryForm({ ...newEnquiryForm, parentName: e.target.value })
              }
              error={formErrors.parentName}
            />

            <Select
              label="Relationship"
              value={newEnquiryForm.relationship}
              onChange={(e) =>
                setNewEnquiryForm({
                  ...newEnquiryForm,
                  relationship: e.target.value as "Father" | "Mother" | "Guardian",
                })
              }
            >
              <option value="Father">Father</option>
              <option value="Mother">Mother</option>
              <option value="Guardian">Guardian</option>
            </Select>

            <Input
              label="Mobile Number *"
              placeholder="e.g. +91 98112 43210"
              value={newEnquiryForm.mobileNumber}
              onChange={(e) =>
                setNewEnquiryForm({ ...newEnquiryForm, mobileNumber: e.target.value })
              }
              error={formErrors.mobileNumber}
            />

            <Input
              label="Email Address"
              type="email"
              placeholder="e.g. rajesh@gmail.com"
              value={newEnquiryForm.email}
              onChange={(e) =>
                setNewEnquiryForm({ ...newEnquiryForm, email: e.target.value })
              }
              error={formErrors.email}
            />

            <Select
              label="Enquiry Source"
              value={newEnquiryForm.source}
              onChange={(e) =>
                setNewEnquiryForm({
                  ...newEnquiryForm,
                  source: e.target.value as EnquirySource,
                })
              }
            >
              <option value="Website">Website</option>
              <option value="Campus Walk-in">Campus Walk-in</option>
              <option value="Parent Referral">Parent Referral</option>
              <option value="Social Media">Social Media</option>
              <option value="Google Ads">Google Ads</option>
              <option value="Education Fair">Education Fair</option>
              <option value="Phone Enquiry">Phone Enquiry</option>
            </Select>

            <Select
              label="Assigned Counsellor"
              value={newEnquiryForm.assignedCounsellor}
              onChange={(e) =>
                setNewEnquiryForm({
                  ...newEnquiryForm,
                  assignedCounsellor: e.target.value,
                })
              }
            >
              <option value="">Unassigned</option>
              {counsellors.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>

          <Input
            label="Previous School (if applicable)"
            placeholder="e.g. St. Xavier's Junior School"
            value={newEnquiryForm.previousSchool}
            onChange={(e) =>
              setNewEnquiryForm({ ...newEnquiryForm, previousSchool: e.target.value })
            }
          />

          <Input
            label="Residential Address"
            placeholder="e.g. B-42, Sector 14, New Delhi"
            value={newEnquiryForm.address}
            onChange={(e) =>
              setNewEnquiryForm({ ...newEnquiryForm, address: e.target.value })
            }
          />

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Internal Counsellor Notes
            </label>
            <textarea
              rows={2}
              placeholder="Parent requested details about school transport and afternoon activities..."
              value={newEnquiryForm.notes}
              onChange={(e) =>
                setNewEnquiryForm({ ...newEnquiryForm, notes: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#00BFA6] focus:outline-hidden"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <Button
              variant="outline"
              type="button"
              onClick={() => setShowNewModal(false)}
            >
              Cancel
            </Button>
            <Button variant="teal" type="submit">
              Save & Intake Enquiry
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Bulk Assign Counsellor */}
      <Modal
        isOpen={showBulkAssignModal}
        onClose={() => setShowBulkAssignModal(false)}
        title="Assign Counsellor in Bulk"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            Select the admissions counsellor who will take responsibility for all{" "}
            <strong>{selectedIds.length}</strong> selected prospective student leads.
          </p>

          <Select
            label="Choose Counsellor"
            value={selectedCounsellorForBulk}
            onChange={(e) => setSelectedCounsellorForBulk(e.target.value)}
          >
            <option value="">Unassigned</option>
            {counsellors.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </Select>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <Button variant="outline" onClick={() => setShowBulkAssignModal(false)}>
              Cancel
            </Button>
            <Button variant="teal" onClick={handleBulkAssignCounsellor}>
              Confirm Reassignment
            </Button>
          </div>
        </div>
      </Modal>

      {/* Public Admission Enquiry QR & Campaign Link Modal */}
      <Modal
        isOpen={showQrModal}
        onClose={() => setShowQrModal(false)}
        title="Admission Enquiry QR & Ad Link"
        size="md"
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-500">
            Print this QR code on pamphlets, newspaper ads, banners, or share the link on WhatsApp /
            Instagram. Every submitted enquiry lands directly in your Enquiries list.
          </p>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
              Campaign / Ad Source Tag
            </label>
            <select
              value={qrSource}
              onChange={(e) =>
                setQrSource(
                  e.target.value as "CAMPAIGN" | "GOOGLE_ADS" | "WEBSITE" | "WALK_IN"
                )
              }
              className="cursor-pointer w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold outline-none"
            >
              <option value="CAMPAIGN">Print Poster / Pamphlet / Banner (CAMPAIGN)</option>
              <option value="GOOGLE_ADS">Online / Social Media Ads (GOOGLE_ADS)</option>
              <option value="WEBSITE">School Website (WEBSITE)</option>
              <option value="WALK_IN">Reception Desk QR (WALK_IN)</option>
            </select>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white p-5 flex flex-col items-center text-center space-y-2.5">
            <p className="text-sm font-extrabold text-slate-800">{tenantInfo.schoolName}</p>
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
              Scan to Submit Admission Enquiry
            </p>
            {publicEnquiryUrl ? (
              <QRCodeImage value={publicEnquiryUrl} size={184} />
            ) : (
              <div className="h-44 w-44 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400">
                Loading school QR...
              </div>
            )}
            <p className="text-[10px] text-slate-400 break-all max-w-full font-mono">
              {publicEnquiryUrl}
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
              tooltip="Open Public Form"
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
