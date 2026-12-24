/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FileText,
  UploadCloud,
  Eye,
  Download,
  Search,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Trash2,
  Loader2,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { StaffNav } from "@/components/staff/StaffNav";
import { Card, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";

interface StaffDocumentRecord {
  id: string;
  membershipId: string;
  employeeId: string;
  employeeName: string;
  designation: string;
  title: string;
  category: string;
  fileName: string;
  fileSize: string;
  mimeType?: string;
  fileDataUrl?: string;
  uploadDate: string;
  status: "Pending Verification" | "Verified" | "Rejected";
}

interface StaffOption {
  membershipId: string;
  employeeId: string;
  name: string;
  designation: string;
}

const CATEGORIES = [
  "Identity Proof",
  "Academic Transcript",
  "Employment Contract",
  "Medical Clearance",
  "Experience Certificate",
];

export const StaffDocumentsView: React.FC = () => {
  const { toast } = useToast();
  const [documents, setDocuments] = useState<StaffDocumentRecord[]>([]);
  const [staffList, setStaffList] = useState<StaffOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");

  // Preview Modal
  const [previewDoc, setPreviewDoc] = useState<StaffDocumentRecord | null>(null);

  // Upload Modal
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [uploadForm, setUploadForm] = useState({
    membershipId: "",
    title: "",
    category: "Identity Proof",
    fileName: "",
    fileSize: "",
    mimeType: "",
    fileDataUrl: "",
  });

  const loadDocuments = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/attendance/staff/documents", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      let loadedStaff: StaffOption[] = Array.isArray(json?.staff) ? json.staff : [];

      if (!res.ok || loadedStaff.length === 0) {
        const usersRes = await fetch("/api/school/users", { cache: "no-store" });
        const usersJson = await usersRes.json().catch(() => ({}));
        if (usersRes.ok && Array.isArray(usersJson?.users)) {
          loadedStaff = (
            usersJson.users as Array<{
              membershipId: string;
              name: string;
              email: string;
              role: string;
              designation?: string | null;
              isActive: boolean;
              assignedScope?: { employeeId?: string } | null;
            }>
          )
            .filter((u) => u.isActive)
            .map((u, idx) => ({
              membershipId: u.membershipId,
              employeeId:
                u.assignedScope?.employeeId || `EMP-${String(idx + 1).padStart(4, "0")}`,
              name: u.name || u.email,
              designation: u.designation || u.role,
            }));
        }
      }

      setStaffList(loadedStaff);
      setDocuments(Array.isArray(json?.documents) ? json.documents : []);
      setUploadForm((prev) => ({
        ...prev,
        membershipId: prev.membershipId || loadedStaff[0]?.membershipId || "",
      }));
    } catch {
      toast({ title: "Could not load staff documents", variant: "danger" });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter((doc) => {
      const matchesSearch =
        !q ||
        doc.title.toLowerCase().includes(q) ||
        doc.employeeId.toLowerCase().includes(q) ||
        doc.employeeName.toLowerCase().includes(q);
      const matchesCat = selectedCategory === "all" || doc.category === selectedCategory;
      const matchesStatus = selectedStatus === "all" || doc.status === selectedStatus;
      return matchesSearch && matchesCat && matchesStatus;
    });
  }, [documents, searchQuery, selectedCategory, selectedStatus]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast({ title: "File size must be under 2 MB.", variant: "danger" });
      return;
    }
    const sizeLabel =
      file.size >= 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;

    const reader = new FileReader();
    reader.onload = () => {
      setUploadForm((prev) => ({
        ...prev,
        fileName: file.name,
        fileSize: sizeLabel,
        mimeType: file.type || "application/octet-stream",
        fileDataUrl: typeof reader.result === "string" ? reader.result : "",
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleUploadSubmit = async () => {
    if (!uploadForm.membershipId || !uploadForm.title.trim()) {
      toast({ title: "Select staff member and enter Document Title.", variant: "danger" });
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch("/api/attendance/staff/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(uploadForm),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed to upload document");
      toast({ title: "Document uploaded to Staff Locker!", variant: "success" });
      setIsUploadOpen(false);
      setUploadForm((prev) => ({
        ...prev,
        title: "",
        fileName: "",
        fileSize: "",
        mimeType: "",
        fileDataUrl: "",
      }));
      await loadDocuments();
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not upload document",
        variant: "danger",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleStatusChange = async (
    id: string,
    status: "Verified" | "Rejected"
  ) => {
    try {
      const res = await fetch(
        `/api/attendance/staff/documents/${encodeURIComponent(id)}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        }
      );
      if (!res.ok) throw new Error("Failed");
      toast({ title: `Document marked as ${status}`, variant: "success" });
      await loadDocuments();
    } catch {
      toast({ title: "Could not update document status", variant: "danger" });
    }
  };

  const handleDeleteDoc = async (id: string) => {
    try {
      const res = await fetch(
        `/api/attendance/staff/documents/${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Document deleted", variant: "info" });
      await loadDocuments();
    } catch {
      toast({ title: "Could not delete document", variant: "danger" });
    }
  };

  const handleDownload = (doc: StaffDocumentRecord) => {
    if (!doc.fileDataUrl) {
      toast({ title: "No file attachment stored for this record.", variant: "warning" });
      return;
    }
    const a = document.createElement("a");
    a.href = doc.fileDataUrl;
    a.download = doc.fileName || `${doc.title}.pdf`;
    a.click();
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Faculty & Staff Document Repository"
        subtitle="Secure digital locker for verified KYC proofs, university transcripts, medical clearances, and contracts."
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold">
            <ShieldCheck className="h-3.5 w-3.5" /> {documents.length} Documents Stored
          </span>
        }
        actions={
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsUploadOpen(true)}
            leftIcon={<UploadCloud className="h-4 w-4" />}
          >
            Upload Document
          </Button>
        }
      />

      <StaffNav />

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search staff name, ID, or title..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-3 py-2 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
          >
            <option value="all">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
          >
            <option value="all">All Statuses</option>
            <option value="Pending Verification">Pending Verification</option>
            <option value="Verified">Verified</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>
      </div>

      {/* Documents Table */}
      <Card className="overflow-hidden border-slate-200 dark:border-slate-800">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Document Title</th>
                  <th className="py-3 px-4">Staff Member</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Uploaded</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">
                      <OrbitLoader size="sm" label="loading" />
                    </td>
                  </tr>
                ) : filteredDocs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      No documents uploaded yet. Click &quot;Upload Document&quot; to store staff KYC
                      or academic documents.
                    </td>
                  </tr>
                ) : (
                  filteredDocs.map((doc) => (
                    <tr key={doc.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/30">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center shrink-0">
                            <FileText className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="font-bold text-slate-900 dark:text-white">{doc.title}</p>
                            <p className="text-[10px] text-slate-500">
                              {doc.fileName} • {doc.fileSize}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {doc.employeeName}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {doc.employeeId} • {doc.designation}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-600 dark:text-slate-300">
                        {doc.category}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-500">{doc.uploadDate}</td>
                      <td className="py-3 px-4">
                        <StatusBadge
                          status={
                            doc.status === "Verified"
                              ? "success"
                              : doc.status === "Pending Verification"
                                ? "warning"
                                : "error"
                          }
                          label={doc.status}
                        />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            className="uiverse-pill-btn uiverse-pill-sm text-blue-600 hover:bg-blue-50"
                            title="Preview"
                            aria-label="Preview"
                          >
                            <span className="uiverse-pill-icon"><Eye className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Preview</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownload(doc)}
                            className="uiverse-pill-btn uiverse-pill-sm text-indigo-600 hover:bg-indigo-50"
                            title="Download"
                            aria-label="Download"
                          >
                            <span className="uiverse-pill-icon"><Download className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Download</span>
                          </button>
                          {doc.status !== "Verified" && (
                            <button
                              type="button"
                              onClick={() => void handleStatusChange(doc.id, "Verified")}
                              className="uiverse-pill-btn uiverse-pill-sm text-emerald-600 hover:bg-emerald-50"
                              title="Verify Document"
                              aria-label="Verify Document"
                            >
                              <span className="uiverse-pill-icon"><CheckCircle2 className="h-3.5 w-3.5" /></span>
                              <span className="uiverse-pill-label">Verify</span>
                            </button>
                          )}
                          {doc.status !== "Rejected" && (
                            <button
                              type="button"
                              onClick={() => void handleStatusChange(doc.id, "Rejected")}
                              className="uiverse-pill-btn uiverse-pill-sm text-amber-600 hover:bg-amber-50"
                              title="Reject Document"
                              aria-label="Reject Document"
                            >
                              <span className="uiverse-pill-icon"><XCircle className="h-3.5 w-3.5" /></span>
                              <span className="uiverse-pill-label">Reject</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleDeleteDoc(doc.id)}
                            className="uiverse-pill-btn uiverse-pill-sm text-rose-600 hover:bg-rose-50"
                            title="Delete"
                            aria-label="Delete"
                          >
                            <span className="uiverse-pill-icon"><Trash2 className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Upload Modal */}
      <Modal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        title="Upload Staff Document"
      >
        <div className="space-y-4">
          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Staff Member *
              </label>
              <select
                value={uploadForm.membershipId}
                onChange={(e) =>
                  setUploadForm({ ...uploadForm, membershipId: e.target.value })
                }
                className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {staffList.map((s) => (
                  <option key={s.membershipId} value={s.membershipId}>
                    {s.name} ({s.employeeId} - {s.designation})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Document Title *
              </label>
              <input
                type="text"
                value={uploadForm.title}
                onChange={(e) => setUploadForm({ ...uploadForm, title: e.target.value })}
                placeholder="e.g. Aadhaar Card / B.Ed Degree Certificate"
                className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Category *
              </label>
              <select
                value={uploadForm.category}
                onChange={(e) => setUploadForm({ ...uploadForm, category: e.target.value })}
                className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Attach File (PDF / Image, max 2 MB)
              </label>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                onChange={handleFileChange}
                className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              {uploadForm.fileName && (
                <p className="mt-1 text-[11px] text-emerald-600 font-medium">
                  Selected: {uploadForm.fileName} ({uploadForm.fileSize})
                </p>
              )}
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setIsUploadOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={isSaving}
              onClick={() => void handleUploadSubmit()}
            >
              Save Document
            </Button>
          </div>
        </div>
      </Modal>

      {/* Preview Modal */}
      <Modal
        isOpen={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.title || "Document Preview"}
        size="lg"
      >
        {previewDoc && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500">
              {previewDoc.employeeName} ({previewDoc.employeeId}) • {previewDoc.category}
            </p>
            {previewDoc.fileDataUrl ? (
              previewDoc.mimeType?.startsWith("image/") ? (
                <img
                  src={previewDoc.fileDataUrl}
                  alt={previewDoc.title}
                  className="max-h-96 mx-auto rounded-lg border"
                />
              ) : (
                <iframe
                  src={previewDoc.fileDataUrl}
                  title={previewDoc.title}
                  className="w-full h-96 rounded-lg border"
                />
              )
            ) : (
              <div className="py-12 text-center text-xs text-slate-500">
                No file preview available for this record.
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => handleDownload(previewDoc)}>
                Download
              </Button>
              <Button size="sm" onClick={() => setPreviewDoc(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
