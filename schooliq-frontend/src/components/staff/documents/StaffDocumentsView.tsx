"use client";

import React, { useState } from "react";
import {
  FileText,
  UploadCloud,
  Eye,
  Download,
  Search,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { StaffNav } from "@/components/staff/StaffNav";
import { MOCK_STAFF_DOCUMENTS, MOCK_EMPLOYEES } from "@/data/staff/mockData";
import { StaffDocument, DocumentCategory } from "@/types/staff";

export const StaffDocumentsView: React.FC = () => {
  const [documents, setDocuments] = useState<StaffDocument[]>(MOCK_STAFF_DOCUMENTS);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");

  // Preview Modal
  const [previewDoc, setPreviewDoc] = useState<StaffDocument | null>(null);

  // Upload Modal
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadForm, setUploadForm] = useState({
    employeeId: "EMP-0101",
    title: "",
    category: "Identity Proof" as DocumentCategory,
    fileName: "",
  });

  const filteredDocs = documents.filter((doc) => {
    const emp = MOCK_EMPLOYEES.find((e) => e.id === doc.employeeId);
    const empName = emp ? emp.fullName.toLowerCase() : "";
    const matchesSearch =
      doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.employeeId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      empName.includes(searchQuery.toLowerCase());
    const matchesCat = selectedCategory === "all" || doc.category === selectedCategory;
    const matchesStatus = selectedStatus === "all" || doc.status === selectedStatus;

    return matchesSearch && matchesCat && matchesStatus;
  });

  const handleUploadSubmit = () => {
    if (!uploadForm.title) {
      alert("Please provide a Document Title.");
      return;
    }

    const newDoc: StaffDocument = {
      id: `doc-${Date.now()}`,
      employeeId: uploadForm.employeeId,
      title: uploadForm.title,
      category: uploadForm.category,
      fileName: uploadForm.fileName || `${uploadForm.title.replace(/\s+/g, "_")}.pdf`,
      fileSize: "1.4 MB",
      uploadDate: "2026-11-04",
      status: "Pending Verification",
    };

    setDocuments([newDoc, ...documents]);
    setIsUploadOpen(false);
    setUploadForm({
      employeeId: "EMP-0101",
      title: "",
      category: "Identity Proof",
      fileName: "",
    });
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Faculty & Staff Document Repository"
        subtitle="Secure encrypted digital locker for verified KYC proofs, university transcripts, medical clearances, and employment contracts."
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold">
            <ShieldCheck className="h-3.5 w-3.5" /> 256-Bit Encrypted Storage
          </span>
        }
        actions={
          <Button
            variant="primary"
            size="sm"
            iconOnly
            tooltip="Upload Document"
            onClick={() => setIsUploadOpen(true)}
            leftIcon={<UploadCloud className="h-4 w-4" />}
          />
        }
      />

      <StaffNav />

      {/* Missing Compliance Alert Banner */}
      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <AlertCircle className="h-5 w-5 text-amber-600 shrink-0" />
          <div>
            <strong>CBSE Mandate Audit Notice:</strong> 2 newly inducted probation teachers have pending Police Verification certificates.
          </div>
        </div>
        <button
          onClick={() => setSelectedCategory("Police Verification")}
          className="text-xs font-bold text-amber-800 underline hover:text-amber-950 whitespace-nowrap"
        >
          View Pending Documents
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="relative">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title, faculty name or ID..."
              className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 w-60"
            />
          </div>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="py-1.5 px-3 text-xs rounded-lg border border-slate-200 bg-white"
          >
            <option value="all">All Document Categories</option>
            <option value="Identity Proof">Identity Proof</option>
            <option value="Academic Qualification">Academic Qualification</option>
            <option value="Experience Certificate">Experience Certificate</option>
            <option value="Employment Contract">Employment Contract</option>
            <option value="Medical Fitness">Medical Fitness</option>
            <option value="Police Verification">Police Verification</option>
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="py-1.5 px-3 text-xs rounded-lg border border-slate-200 bg-white"
          >
            <option value="all">All Statuses</option>
            <option value="Verified">Verified</option>
            <option value="Pending Verification">Pending Verification</option>
            <option value="Expired">Expired</option>
          </select>
        </div>

        <div className="text-xs text-slate-500 font-medium">
          Showing <strong>{filteredDocs.length}</strong> documents
        </div>
      </div>

      {/* Documents Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b text-slate-500 font-semibold uppercase text-[11px]">
                <th className="py-3 px-4">Document Title & File</th>
                <th className="py-3 px-4">Faculty Member</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Upload Date</th>
                <th className="py-3 px-4">Expiry Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredDocs.map((doc) => {
                const emp = MOCK_EMPLOYEES.find((e) => e.id === doc.employeeId);

                return (
                  <tr key={doc.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-blue-50 text-electric-blue flex items-center justify-center shrink-0">
                          <FileText className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="font-bold text-deep-navy">{doc.title}</div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {doc.fileName} ({doc.fileSize})
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800">{emp?.fullName || doc.employeeId}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{doc.employeeId}</div>
                    </td>

                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-700">
                        {doc.category}
                      </span>
                    </td>

                    <td className="py-3 px-4 font-mono text-slate-600">{doc.uploadDate}</td>

                    <td className="py-3 px-4 font-mono text-slate-500">
                      {doc.expiryDate ? doc.expiryDate : <span className="text-slate-300">Permanent</span>}
                    </td>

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
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 text-[11px]"
                          onClick={() => setPreviewDoc(doc)}
                          leftIcon={<Eye className="h-3 w-3" />}
                        >
                          Preview
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          className="h-7 px-2 text-[11px]"
                          onClick={() => alert(`Simulated download for ${doc.fileName}`)}
                          title="Download Document"
                        >
                          <Download className="h-3 w-3" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-deep-navy text-base">{previewDoc.title}</h3>
                <span className="text-xs text-slate-400">{previewDoc.fileName} • {previewDoc.fileSize}</span>
              </div>
              <button onClick={() => setPreviewDoc(null)} className="text-slate-400">✕</button>
            </div>

            {/* Simulated Document Viewer */}
            <div className="h-80 rounded-xl bg-slate-100 border border-slate-200 flex flex-col items-center justify-center p-6 text-center space-y-3">
              <FileText className="h-16 w-16 text-slate-400" />
              <div className="text-xs font-semibold text-slate-700">
                Verified Document Render Preview
              </div>
              <p className="text-[11px] text-slate-500 max-w-sm">
                This document is digitally stamped and countersigned by SchoolIQ Verification Engine for employee ID:{" "}
                <strong className="text-deep-navy">{previewDoc.employeeId}</strong>.
              </p>
              <div className="pt-2">
                <StatusBadge status={previewDoc.status === "Verified" ? "success" : "warning"} label={previewDoc.status} />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between border-t text-xs">
              <span className="text-slate-400">Verified By: {previewDoc.verifiedBy || "Pending Review"}</span>
              <Button variant="primary" size="sm" onClick={() => setPreviewDoc(null)}>
                Close Preview
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Upload Modal */}
      {isUploadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-deep-navy text-base">Upload Faculty Document</h3>
              <button onClick={() => setIsUploadOpen(false)} className="text-slate-400">✕</button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Select Employee *</label>
                <select
                  value={uploadForm.employeeId}
                  onChange={(e) => setUploadForm({ ...uploadForm, employeeId: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-slate-200 bg-white"
                >
                  {MOCK_EMPLOYEES.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.fullName} ({e.id})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Document Title *</label>
                <input
                  type="text"
                  value={uploadForm.title}
                  onChange={(e) => setUploadForm({ ...uploadForm, title: e.target.value })}
                  placeholder="e.g. Master of Science Degree Certificate"
                  className="w-full p-2 rounded-lg border border-slate-200"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Document Category</label>
                <select
                  value={uploadForm.category}
                  onChange={(e) => setUploadForm({ ...uploadForm, category: e.target.value as DocumentCategory })}
                  className="w-full p-2.5 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="Identity Proof">Identity Proof</option>
                  <option value="Address Proof">Address Proof</option>
                  <option value="Academic Qualification">Academic Qualification</option>
                  <option value="Experience Certificate">Experience Certificate</option>
                  <option value="Employment Contract">Employment Contract</option>
                  <option value="Medical Fitness">Medical Fitness</option>
                  <option value="Police Verification">Police Verification</option>
                </select>
              </div>

              {/* Dropzone mock */}
              <div className="p-6 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 flex flex-col items-center justify-center text-center">
                <UploadCloud className="h-8 w-8 text-electric-blue mb-2" />
                <span className="font-semibold text-slate-700">Drag PDF/Image files here</span>
                <span className="text-[10px] text-slate-400 mt-1">Up to 10MB per file (PDF, PNG, JPG)</span>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setIsUploadOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleUploadSubmit}>
                Upload & Store
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
