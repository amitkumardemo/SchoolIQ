"use client";

import {
  AdmissionMetrics,
  Application,
  ApplicationDocument,
  ApplicationStatus,
  Enquiry,
  EnquirySource,
  EnquiryStatus,
  FollowUp,
  FollowUpStatus,
  FollowUpType,
  PipelineCard,
  PipelineStage,
} from "@/types/admissions";

export interface StaffCounsellor {
  id: string;
  name: string;
  email: string;
  role: string;
  designation: string;
}

export interface ApiResult<T> {
  success: boolean;
  data: T;
  error?: string;
}

export interface DbGuardianDto {
  id: string;
  relation: string;
  fullName: string;
  phone: string;
  email?: string | null;
  isPrimary: boolean;
}

export interface SchoolStudentDto {
  id: string;
  admissionNo: string;
  rollNo?: string | null;
  firstName: string;
  lastName: string;
  name: string;
  gender: string;
  dateOfBirth: string;
  admissionDate?: string | null;
  bloodGroup?: string | null;
  aadhaarNo?: string | null;
  penNo?: string | null;
  category?: string | null;
  rteType?: string | null;
  photoUrl?: string | null;
  qrTokenIssued: boolean;
  status: string;
  sectionId?: string;
  className: string;
  numericGrade?: number | null;
  sectionName: string;
  fatherName?: string;
  motherName?: string;
  guardianName: string;
  guardianPhone: string;
  guardianEmail?: string | null;
  guardians: DbGuardianDto[];
  applicationNumber?: string | null;
  residentialAddress?: string;
  city?: string;
  createdAt?: string;
}

export interface SchoolStudentDetailDto {
  id: string;
  admissionNo: string;
  rollNo?: string | null;
  firstName: string;
  lastName?: string | null;
  gender?: string | null;
  dateOfBirth?: string | null;
  bloodGroup?: string | null;
  photoUrl?: string | null;
  admissionDate?: string | null;
  category?: string | null;
  religion?: string | null;
  caste?: string | null;
  nationality?: string | null;
  aadhaarNo?: string | null;
  houseName?: string | null;
  status?: string | null;
  createdAt?: string | null;
  section?: {
    name?: string | null;
    class?: { name?: string | null } | null;
  } | null;
  guardians?: DbGuardianDto[] | null;
  application?: {
    applicationNumber?: string | null;
    residentialAddress?: string | null;
    city?: string | null;
    state?: string | null;
    postalCode?: string | null;
    fatherName?: string | null;
    motherName?: string | null;
    documents?: Array<{
      id?: string;
      type?: string;
      label?: string;
      fileName?: string;
      fileUrl?: string;
      previewUrl?: string;
      status?: string;
      verifiedAt?: string;
    }> | null;
  } | null;
}

interface DbEnquiryRow {
  id: string;
  enquiryNumber?: string;
  studentName?: string;
  dateOfBirth?: string | null;
  gender?: string | null;
  parentName?: string;
  relationship?: string;
  mobileNumber?: string;
  email?: string | null;
  interestedClass?: string;
  previousSchool?: string | null;
  source?: string;
  address?: string | null;
  city?: string | null;
  assignedCounsellorName?: string | null;
  status?: string;
  priority?: string;
  notes?: string | null;
  createdAt?: string;
  updatedAt?: string;
  followUps?: Array<DbFollowUpRow>;
}

interface DbDocRow {
  id?: string;
  type?: string;
  label?: string;
  fileName?: string;
  uploadDate?: string;
  status?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  rejectionReason?: string;
  fileUrl?: string;
  previewUrl?: string;
}

interface DbApplicationRow {
  id: string;
  applicationNumber?: string;
  enquiryId?: string | null;
  enquiry?: { enquiryNumber?: string };
  studentFirstName?: string;
  studentLastName?: string;
  dateOfBirth?: string;
  gender?: string;
  bloodGroup?: string | null;
  category?: string | null;
  applyingForClass?: string;
  academicSession?: { name?: string };
  studentPhotoUrl?: string | null;
  enrolledStudentId?: string | null;
  assignedSectionName?: string | null;
  enrolledAt?: string | null;
  enrolledStudent?: {
    id: string;
    admissionNo: string;
    rollNo?: string | null;
    photoUrl?: string | null;
    status: string;
    section?: { name: string; class?: { name: string } };
  } | null;
  fatherName?: string;
  fatherOccupation?: string | null;
  motherName?: string | null;
  motherOccupation?: string | null;
  fatherMobile?: string;
  fatherEmail?: string | null;
  motherEmail?: string | null;
  residentialAddress?: string;
  city?: string;
  postalCode?: string;
  previousSchool?: string | null;
  previousClass?: string | null;
  previousGradePercentage?: number | null;
  status?: string;
  submissionDate?: string;
  reviewedBy?: string | null;
  reviewNotes?: string | null;
  documents?: DbDocRow[];
}

interface DbFollowUpRow {
  id: string;
  enquiryId: string;
  scheduledAt?: string;
  status?: string;
  type?: string;
  conductedBy?: string | null;
  outcomeNotes?: string | null;
  nextFollowUpDate?: string | null;
  enquiry?: {
    enquiryNumber?: string;
    studentName?: string;
    parentName?: string;
    mobileNumber?: string;
    interestedClass?: string;
  };
}

function normalizeEnquiryStatus(raw?: string): EnquiryStatus {
  const up = (raw || "").toUpperCase();
  if (up === "NEW") return "new";
  if (up === "CONTACTED") return "contacted";
  if (up === "FOLLOW_UP_SCHEDULED" || up === "CAMPUS_VISIT_SCHEDULED") return "follow_up";
  if (up === "APPLICATION_STARTED" || up === "APPLICATION_SUBMITTED" || up === "ADMITTED") {
    return "converted";
  }
  return "closed";
}

function normalizeEnquirySource(raw?: string): EnquirySource {
  switch ((raw || "").toUpperCase()) {
    case "WALK_IN":
      return "Campus Walk-in";
    case "REFERRAL":
      return "Parent Referral";
    case "SOCIAL_MEDIA":
      return "Social Media";
    case "CAMPAIGN":
      return "Google Ads";
    case "EDUCATION_FAIR":
      return "Education Fair";
    case "PHONE_CALL":
      return "Phone Enquiry";
    default:
      return "Website";
  }
}

export function mapDbEnquiryToUi(row: DbEnquiryRow): Enquiry {
  return {
    id: row.id,
    enquiryNumber: row.enquiryNumber || "",
    studentName: row.studentName || "",
    dateOfBirth: row.dateOfBirth ? String(row.dateOfBirth).split("T")[0] : "",
    gender: (row.gender as Enquiry["gender"]) || "Male",
    parentName: row.parentName || "",
    relationship: (row.relationship as Enquiry["relationship"]) || "Father",
    mobileNumber: row.mobileNumber || "",
    email: row.email || "",
    interestedClass: row.interestedClass || "",
    previousSchool: row.previousSchool || "",
    source: normalizeEnquirySource(row.source),
    address: row.address || "",
    city: row.city || "",
    assignedCounsellor: row.assignedCounsellorName || "Unassigned",
    status: normalizeEnquiryStatus(row.status),
    priority:
      row.priority === "HIGH"
        ? "High"
        : row.priority === "LOW"
          ? "Low"
          : "Medium",
    notes: row.notes || "",
    createdAt: row.createdAt || new Date().toISOString(),
    nextFollowUpDate: row.followUps?.[0]?.scheduledAt
      ? String(row.followUps[0].scheduledAt).split("T")[0]
      : undefined,
  };
}

function mapDbAppStatus(raw?: string): ApplicationStatus {
  switch ((raw || "").toUpperCase()) {
    case "DRAFT":
      return "draft";
    case "UNDER_VERIFICATION":
    case "ASSESSMENT_SCHEDULED":
      return "under_review";
    case "DOCUMENTS_PENDING":
      return "documents_pending";
    case "APPROVED":
      return "approved";
    case "REJECTED":
      return "rejected";
    case "ENROLLED":
      return "admitted";
    default:
      return "submitted";
  }
}

export function mapDbApplicationToUi(row: DbApplicationRow): Application {
  const fullName = `${row.studentFirstName || ""} ${row.studentLastName === "-" ? "" : row.studentLastName || ""}`.trim();
  const docs: ApplicationDocument[] = Array.isArray(row.documents)
    ? row.documents.map((d: DbDocRow) => ({
        id: String(d.id || d.type || Math.random()),
        type: (d.type as ApplicationDocument["type"]) || "other",
        label: d.label || "Document",
        fileName: d.fileName,
        uploadDate: d.uploadDate,
        status: d.status === "verified" || d.status === "rejected" ? d.status : "pending",
        verifiedBy: d.verifiedBy,
        verifiedAt: d.verifiedAt,
        rejectionReason: d.rejectionReason,
        previewUrl: d.fileUrl || d.previewUrl,
      }))
    : [];

  return {
    id: row.id,
    applicationNumber: row.applicationNumber || "",
    enquiryReferenceId: row.enquiryId || row.enquiry?.enquiryNumber || undefined,
    studentName: fullName,
    dateOfBirth: row.dateOfBirth ? String(row.dateOfBirth).split("T")[0] : "",
    gender:
      row.gender === "Female" || row.gender === "FEMALE"
        ? "Female"
        : row.gender === "Other" || row.gender === "OTHER"
          ? "Other"
          : "Male",
    bloodGroup: row.bloodGroup || "",
    category: (row.category as Application["category"]) || "General",
    appliedClass: row.applyingForClass || "",
    academicYear: row.academicSession?.name || "2026-2027",
    studentPhotoUrl:
      row.studentPhotoUrl ||
      row.enrolledStudent?.photoUrl ||
      docs.find((d) => d.type === "student_photo")?.previewUrl ||
      null,
    enrolledStudentId: row.enrolledStudentId || row.enrolledStudent?.id || null,
    assignedSectionName: row.assignedSectionName || row.enrolledStudent?.section?.name || null,
    enrolledAt: row.enrolledAt || null,
    enrolledStudent: row.enrolledStudent || null,
    fatherName: row.fatherName || "",
    fatherOccupation: row.fatherOccupation || "",
    motherName: row.motherName || "",
    motherOccupation: row.motherOccupation || "",
    guardianMobile: row.fatherMobile || "",
    email: row.fatherEmail || row.motherEmail || "",
    residentialAddress: row.residentialAddress || "",
    city: row.city || "",
    pincode: row.postalCode || "",
    previousSchool: row.previousSchool || "",
    previousClass: row.previousClass || "",
    lastPercentage:
      row.previousGradePercentage !== null && row.previousGradePercentage !== undefined
        ? `${row.previousGradePercentage}%`
        : "",
    status: mapDbAppStatus(row.status),
    submissionDate: row.submissionDate
      ? String(row.submissionDate).split("T")[0]
      : "",
    assignedReviewer: row.reviewedBy || "Registrar Desk",
    reviewNotes: row.reviewNotes || "",
    documents: docs,
    timeline: [],
  };
}

function mapDbFollowUpToUi(row: DbFollowUpRow): FollowUp {
  const dt = row.scheduledAt ? new Date(row.scheduledAt) : new Date();
  const isPastScheduled =
    row.status === "SCHEDULED" && dt.getTime() < Date.now() - 2 * 60 * 60 * 1000;
  const statusMap: Record<string, FollowUpStatus> = {
    COMPLETED: "completed",
    CANCELLED: "cancelled",
    MISSED: "overdue",
    RESCHEDULED: "scheduled",
    SCHEDULED: isPastScheduled ? "overdue" : "scheduled",
  };
  return {
    id: row.id,
    enquiryId: row.enquiryId,
    enquiryNumber: row.enquiry?.enquiryNumber || "",
    studentName: row.enquiry?.studentName || "",
    parentName: row.enquiry?.parentName || "",
    contactNumber: row.enquiry?.mobileNumber || "",
    interestedClass: row.enquiry?.interestedClass || "",
    date: dt.toISOString().split("T")[0],
    time: dt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
    type: String(row.type || "PHONE_CALL").toLowerCase() as FollowUpType,
    assignedCounsellor: row.conductedBy || "Unassigned",
    notes: row.outcomeNotes || "",
    nextAction: row.nextFollowUpDate
      ? String(row.nextFollowUpDate).split("T")[0]
      : undefined,
    status: statusMap[String(row.status || "SCHEDULED").toUpperCase()] || "scheduled",
  };
}

export interface AdmissionsOverviewPayload {
  metrics: AdmissionMetrics;
  trends: Array<{ month: string; enquiries: number; applications: number; admissions: number }>;
  sourceDistribution: Array<{ name: string; value: number; color: string }>;
  applicationStageCounts: Array<{ stage: string; count: number; color: string }>;
  recentEnquiries: Enquiry[];
  upcomingFollowUps: FollowUp[];
}

export async function apiFetchAdmissionsOverview(): Promise<ApiResult<AdmissionsOverviewPayload | null>> {
  try {
    const res = await fetch("/api/admissions/overview", { cache: "no-store" });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return {
        success: false,
        data: null,
        error: json?.message || json?.error || `HTTP ${res.status}`,
      };
    }
    return {
      success: true,
      data: {
        metrics: json.metrics,
        trends: json.trends || [],
        sourceDistribution: json.sourceDistribution || [],
        applicationStageCounts: json.applicationStageCounts || [],
        recentEnquiries: (json.recentEnquiries || []).map(mapDbEnquiryToUi),
        upcomingFollowUps: (json.upcomingFollowUps || []).map(mapDbFollowUpToUi),
      },
    };
  } catch (err: unknown) {
    return {
      success: false,
      data: null,
      error: err instanceof Error ? err.message : "Network error loading admissions overview.",
    };
  }
}

export interface AdmissionsReportsPayload {
  licensedCapacity: number;
  classCapacity: Array<{
    className: string;
    capacity: number;
    enquiries: number;
    applications: number;
    enrolled: number;
  }>;
  counsellorPerformance: Array<{
    name: string;
    totalEnquiries: number;
    converted: number;
    pending: number;
    conversionRate: number;
  }>;
}

export async function apiFetchAdmissionsReports(): Promise<ApiResult<AdmissionsReportsPayload | null>> {
  try {
    const res = await fetch("/api/admissions/reports", { cache: "no-store" });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return {
        success: false,
        data: null,
        error: json?.message || json?.error || `HTTP ${res.status}`,
      };
    }
    return {
      success: true,
      data: {
        licensedCapacity: json.licensedCapacity || 0,
        classCapacity: json.classCapacity || [],
        counsellorPerformance: json.counsellorPerformance || [],
      },
    };
  } catch (err: unknown) {
    return {
      success: false,
      data: null,
      error: err instanceof Error ? err.message : "Network error loading admissions reports.",
    };
  }
}

export async function apiFetchCounsellors(): Promise<ApiResult<StaffCounsellor[]>> {
  try {
    const res = await fetch("/api/admissions/counsellors", { cache: "no-store" });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return {
        success: false,
        data: [],
        error: json?.message || json?.error || `HTTP ${res.status}`,
      };
    }
    return { success: true, data: (json.counsellors || []) as StaffCounsellor[] };
  } catch (err: unknown) {
    return {
      success: false,
      data: [],
      error: err instanceof Error ? err.message : "Network error loading staff list.",
    };
  }
}

export async function apiFetchEnquiries(): Promise<{
  data: Enquiry[];
  success: boolean;
  error?: string;
}> {
  try {
    const res = await fetch("/api/admissions/enquiries", { cache: "no-store" });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return {
        data: [],
        success: false,
        error: json?.message || json?.error || `HTTP ${res.status}`,
      };
    }
    const rawItems = Array.isArray(json.items) ? json.items : [];
    return { data: rawItems.map(mapDbEnquiryToUi), success: true };
  } catch (err: unknown) {
    return {
      data: [],
      success: false,
      error: err instanceof Error ? err.message : "Network error fetching enquiries.",
    };
  }
}

export async function apiFetchEnquiryById(id: string): Promise<
  ApiResult<{ enquiry: Enquiry; followUps: FollowUp[]; application: Application | null } | null>
> {
  try {
    const res = await fetch(`/api/admissions/enquiries/${encodeURIComponent(id)}`, {
      cache: "no-store",
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success || !json.enquiry) {
      return {
        success: false,
        data: null,
        error: json?.message || json?.error || `HTTP ${res.status}`,
      };
    }
    const enq = mapDbEnquiryToUi(json.enquiry);
    const followUps = Array.isArray(json.enquiry.followUps)
      ? (json.enquiry.followUps as DbFollowUpRow[]).map((f) =>
          mapDbFollowUpToUi({ ...f, enquiry: json.enquiry })
        )
      : [];
    const application = json.enquiry.application
      ? mapDbApplicationToUi(json.enquiry.application)
      : null;
    return { success: true, data: { enquiry: enq, followUps, application } };
  } catch (err: unknown) {
    return {
      success: false,
      data: null,
      error: err instanceof Error ? err.message : "Network error fetching enquiry details.",
    };
  }
}

export async function apiCreateEnquiry(
  payload: object
): Promise<{ data?: Enquiry; success: boolean; error?: string }> {
  try {
    const res = await fetch("/api/admissions/enquiries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return {
        success: false,
        error: json?.message || json?.error || `HTTP ${res.status}`,
      };
    }
    return { data: mapDbEnquiryToUi(json.enquiry), success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unable to save enquiry.",
    };
  }
}

export async function apiUpdateEnquiry(
  id: string,
  payload: Record<string, unknown>
): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await fetch(`/api/admissions/enquiries/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${res.status}` };
    }
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Update failed." };
  }
}

export async function apiFetchPipelineCards(): Promise<ApiResult<PipelineCard[]>> {
  try {
    const res = await fetch("/api/admissions/pipeline", { cache: "no-store" });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return {
        success: false,
        data: [],
        error: json?.message || json?.error || `HTTP ${res.status}`,
      };
    }
    const board = json.board || {};
    const cards: PipelineCard[] = [];
    for (const [stageKey, rows] of Object.entries(board)) {
      if (!Array.isArray(rows)) continue;
      for (const row of rows as DbEnquiryRow[]) {
        const updatedAt = row.updatedAt ? new Date(row.updatedAt).getTime() : Date.now();
        const days = Math.max(0, Math.floor((Date.now() - updatedAt) / (1000 * 60 * 60 * 24)));
        cards.push({
          id: row.id,
          title: row.studentName || "",
          referenceNumber: row.enquiryNumber || "",
          studentName: row.studentName || "",
          parentName: row.parentName || "",
          contactNumber: row.mobileNumber || "",
          interestedClass: row.interestedClass || "",
          stage: stageKey.toLowerCase() as PipelineStage,
          counsellor: row.assignedCounsellorName || "Unassigned",
          source: normalizeEnquirySource(row.source),
          daysInStage: days,
          priority:
            row.priority === "HIGH" ? "High" : row.priority === "LOW" ? "Low" : "Medium",
          lastActivity: row.followUps?.[0]?.scheduledAt
            ? `Follow-up ${String(row.followUps[0].scheduledAt).split("T")[0]}`
            : `Updated ${String(row.updatedAt || "").split("T")[0]}`,
        });
      }
    }
    return { success: true, data: cards };
  } catch (err: unknown) {
    return {
      success: false,
      data: [],
      error: err instanceof Error ? err.message : "Network error loading pipeline.",
    };
  }
}

export async function apiUpdatePipelineStage(
  enquiryId: string,
  stage: string
): Promise<boolean> {
  try {
    const res = await fetch(`/api/admissions/pipeline/${enquiryId}/stage`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function apiFetchFollowUps(): Promise<ApiResult<FollowUp[]>> {
  try {
    const res = await fetch("/api/admissions/follow-ups", { cache: "no-store" });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return {
        success: false,
        data: [],
        error: json?.message || json?.error || `HTTP ${res.status}`,
      };
    }
    return {
      success: true,
      data: (json.followUps || []).map(mapDbFollowUpToUi),
    };
  } catch (err: unknown) {
    return {
      success: false,
      data: [],
      error: err instanceof Error ? err.message : "Network error fetching follow-ups.",
    };
  }
}

export async function apiCreateFollowUp(
  enquiryId: string,
  payload: {
    scheduledAt: string;
    type: string;
    conductedBy?: string;
    outcomeNotes?: string;
    nextFollowUpDate?: string;
  }
): Promise<ApiResult<FollowUp | null>> {
  try {
    const res = await fetch(
      `/api/admissions/follow-ups/enquiry/${encodeURIComponent(enquiryId)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return {
        success: false,
        data: null,
        error: json?.message || json?.error || `HTTP ${res.status}`,
      };
    }
    return { success: true, data: mapDbFollowUpToUi(json.followUp) };
  } catch (err: unknown) {
    return {
      success: false,
      data: null,
      error: err instanceof Error ? err.message : "Failed to schedule follow-up.",
    };
  }
}

export async function apiUpdateFollowUp(
  id: string,
  payload: Record<string, unknown>
): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await fetch(`/api/admissions/follow-ups/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${res.status}` };
    }
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Update failed." };
  }
}

export async function apiFetchApplications(params?: {
  status?: string;
  applyingForClass?: string;
  search?: string;
}): Promise<ApiResult<Application[]>> {
  try {
    const qs = new URLSearchParams();
    if (params?.status && params.status !== "all") qs.set("status", params.status);
    if (params?.applyingForClass && params.applyingForClass !== "all") {
      qs.set("applyingForClass", params.applyingForClass);
    }
    if (params?.search) qs.set("search", params.search);
    const queryStr = qs.toString() ? `?${qs.toString()}` : "";

    const res = await fetch(`/api/admissions/applications${queryStr}`, {
      cache: "no-store",
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return {
        success: false,
        data: [],
        error: json?.message || json?.error || `HTTP ${res.status}`,
      };
    }
    return {
      success: true,
      data: (json.items || []).map(mapDbApplicationToUi),
    };
  } catch (err: unknown) {
    return {
      success: false,
      data: [],
      error: err instanceof Error ? err.message : "Network error loading applications.",
    };
  }
}

export async function apiFetchApplicationById(id: string): Promise<ApiResult<Application | null>> {
  try {
    const res = await fetch(`/api/admissions/applications/${encodeURIComponent(id)}`, {
      cache: "no-store",
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success || !json.application) {
      return {
        success: false,
        data: null,
        error: json?.message || json?.error || `HTTP ${res.status}`,
      };
    }
    return { success: true, data: mapDbApplicationToUi(json.application) };
  } catch (err: unknown) {
    return {
      success: false,
      data: null,
      error: err instanceof Error ? err.message : "Failed to load application details.",
    };
  }
}

export async function apiCreateApplication(
  payload: Record<string, unknown>
): Promise<ApiResult<Application | null>> {
  try {
    const res = await fetch("/api/admissions/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return {
        success: false,
        data: null,
        error: Array.isArray(json?.message)
          ? json.message.join(", ")
          : json?.message || json?.error || `HTTP ${res.status}`,
      };
    }
    return { success: true, data: mapDbApplicationToUi(json.application) };
  } catch (err: unknown) {
    return {
      success: false,
      data: null,
      error: err instanceof Error ? err.message : "Failed to submit application.",
    };
  }
}

export async function apiUpdateApplicationStatus(
  id: string,
  status: string,
  reviewNotes?: string
): Promise<ApiResult<Application | null>> {
  try {
    const res = await fetch(
      `/api/admissions/applications/${encodeURIComponent(id)}/status`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, reviewNotes }),
      }
    );
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return {
        success: false,
        data: null,
        error: json?.message || json?.error || `HTTP ${res.status}`,
      };
    }
    return { success: true, data: mapDbApplicationToUi(json.application) };
  } catch (err: unknown) {
    return {
      success: false,
      data: null,
      error: err instanceof Error ? err.message : "Failed to update application status.",
    };
  }
}

export async function apiVerifyApplicationDocument(
  applicationId: string,
  docId: string,
  status: "verified" | "rejected",
  rejectionReason?: string
): Promise<ApiResult<Application | null>> {
  try {
    const res = await fetch(
      `/api/admissions/applications/${encodeURIComponent(applicationId)}/documents`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ docId, status, rejectionReason }),
      }
    );
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return {
        success: false,
        data: null,
        error: json?.message || json?.error || `HTTP ${res.status}`,
      };
    }
    return { success: true, data: mapDbApplicationToUi(json.application) };
  } catch (err: unknown) {
    return {
      success: false,
      data: null,
      error: err instanceof Error ? err.message : "Document verification failed.",
    };
  }
}

export async function apiEnrollStudentFromApplication(
  applicationId: string,
  payload: { sectionName?: string; rollNo?: string }
): Promise<ApiResult<{ student: SchoolStudentDto; application: Application } | null>> {
  try {
    const res = await fetch(
      `/api/admissions/applications/${encodeURIComponent(applicationId)}/enroll`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return {
        success: false,
        data: null,
        error: json?.message || json?.error || `HTTP ${res.status}`,
      };
    }
    return {
      success: true,
      data: {
        student: json.student,
        application: mapDbApplicationToUi(json.application),
      },
    };
  } catch (err: unknown) {
    return {
      success: false,
      data: null,
      error: err instanceof Error ? err.message : "Student enrollment failed.",
    };
  }
}

export async function apiUploadAdmissionFile(
  file: File,
  folder = "admissions"
): Promise<{
  success: boolean;
  url?: string;
  previewUrl?: string;
  fileName?: string;
  error?: string;
}> {
  try {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("folder", folder);

    const res = await fetch("/api/upload", {
      method: "POST",
      body: formData,
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return {
        success: false,
        error: json?.error || `Upload failed (HTTP ${res.status})`,
      };
    }

    const storedUrl =
      typeof json.url === "string" && !json.url.startsWith("data:")
        ? json.url
        : undefined;

    if (!storedUrl) {
      return {
        success: false,
        error: "Cloudflare R2 upload is required to persist documents safely.",
      };
    }

    return {
      success: true,
      url: storedUrl,
      previewUrl: json.previewUrl || storedUrl,
      fileName: file.name,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Upload error.",
    };
  }
}

export async function apiFetchSchoolStudents(params?: {
  search?: string;
  className?: string;
  status?: string;
}): Promise<ApiResult<SchoolStudentDto[]>> {
  try {
    const qs = new URLSearchParams();
    if (params?.search) qs.set("search", params.search);
    if (params?.className && params.className !== "all") qs.set("className", params.className);
    if (params?.status && params.status !== "all") qs.set("status", params.status);
    const queryStr = qs.toString() ? `?${qs.toString()}` : "";

    const res = await fetch(`/api/school/students${queryStr}`, {
      cache: "no-store",
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return {
        success: false,
        data: [],
        error: json?.message || json?.error || `HTTP ${res.status}`,
      };
    }
    return { success: true, data: json.students || [] };
  } catch (err: unknown) {
    return {
      success: false,
      data: [],
      error: err instanceof Error ? err.message : "Network error fetching students.",
    };
  }
}

export async function apiFetchSchoolStudentById(
  id: string
): Promise<ApiResult<SchoolStudentDetailDto | null>> {
  try {
    const res = await fetch(`/api/school/students/${encodeURIComponent(id)}`, {
      cache: "no-store",
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success || !json?.student) {
      return {
        success: false,
        data: null,
        error:
          json?.message ||
          json?.error ||
          `Unable to load student record (HTTP ${res.status}).`,
      };
    }
    return { success: true, data: json.student as SchoolStudentDetailDto };
  } catch (err: unknown) {
    return {
      success: false,
      data: null,
      error:
        err instanceof Error ? err.message : "Network error fetching student.",
    };
  }
}

export interface StudentRegistrationMetaDto {
  school: {
    id: string;
    name: string;
    schoolCode: string;
    board: string;
    city?: string | null;
    state?: string | null;
  };
  branches: Array<{ id: string; name: string; code: string; isMain: boolean }>;
  academicSessions: Array<{ id: string; name: string; isCurrent: boolean }>;
  activeSessionName: string;
  totalStudents: number;
  lastAdmissionNo: string | null;
  nextSuggestedAdmissionNo: string;
  suggestions: {
    classes: string[];
    sections: string[];
    houses: string[];
    transportAreas: string[];
    transportRoutes: string[];
  };
}

export async function apiFetchStudentRegistrationMeta(): Promise<
  ApiResult<StudentRegistrationMetaDto | null>
> {
  try {
    const res = await fetch("/api/school/students/meta", { cache: "no-store" });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return {
        success: false,
        data: null,
        error: json?.message || json?.error || `HTTP ${res.status}`,
      };
    }
    return { success: true, data: json as StudentRegistrationMetaDto };
  } catch (err: unknown) {
    return {
      success: false,
      data: null,
      error: err instanceof Error ? err.message : "Network error fetching registration metadata.",
    };
  }
}

export async function apiCreateDirectAdmission(payload: Record<string, unknown>): Promise<{
  success: boolean;
  message?: string;
  student?: SchoolStudentDto & {
    sessionName?: string;
    houseName?: string;
  };
  error?: string;
}> {
  try {
    const res = await fetch("/api/school/students/direct-admission", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return {
        success: false,
        error: json?.message || json?.error || `HTTP ${res.status}`,
      };
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("schooliq_students_updated"));
      window.dispatchEvent(new Event("schooliq_enquiries_updated"));
      window.dispatchEvent(new Event("schooliq_applications_updated"));
    }
    return {
      success: true,
      message: json.message,
      student: json.student,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to save direct admission.",
    };
  }
}

export interface BulkImportStudentRowPayload {
  studentName?: string;
  firstName?: string;
  lastName?: string;
  className?: string;
  sectionName?: string;
  fatherName?: string;
  motherName?: string;
  guardianMobile?: string;
  fatherPhone?: string;
  motherPhone?: string;
  guardianEmail?: string;
  fatherEmail?: string;
  motherEmail?: string;
  admissionNo?: string;
  rollNo?: string;
  gender?: string;
  dateOfBirth?: string;
  admissionDate?: string;
  measurementDate?: string;
  houseName?: string;
  category?: string;
  caste?: string;
  religion?: string;
  bloodGroup?: string;
  aadhaarNo?: string;
  penNo?: string;
  weightKg?: string;
  heightCm?: string;
  routeList?: string;
  pickupPoint?: string;
  address?: string;
  discountAmt?: string;
  rteStatus?: string;
}

export interface BulkImportStudentsResponse {
  success: boolean;
  importedCount: number;
  updatedCount?: number;
  skippedCount: number;
  assignedToExamCount: number;
  examTitle: string | null;
  syncedClasses?: Array<{
    classId: string;
    className: string;
    sectionId: string;
    sectionName: string;
  }>;
  importedStudents: Array<{
    id: string;
    admissionNo: string;
    rollNo?: string | null;
    name: string;
    className: string;
    sectionName: string;
  }>;
  errors: Array<{
    rowNumber: number;
    studentName: string;
    admissionNo?: string;
    reason: string;
  }>;
  error?: string;
}

export async function apiBulkImportSchoolStudents(payload: {
  rows: BulkImportStudentRowPayload[];
  defaultClassName?: string;
  defaultSectionName?: string;
  defaultExternalSchoolName?: string;
  assignToExamId?: string;
  distributePaperSets?: boolean;
  updateExisting?: boolean;
  sourceLabel?: string;
}): Promise<BulkImportStudentsResponse> {
  try {
    const res = await fetch("/api/school/students/bulk-import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return {
        success: false,
        importedCount: 0,
        skippedCount: payload.rows.length,
        assignedToExamCount: 0,
        examTitle: null,
        importedStudents: [],
        errors: [],
        error: json?.message || json?.error || `HTTP ${res.status}`,
      };
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("schooliq_students_updated"));
    }
    return json as BulkImportStudentsResponse;
  } catch (err: unknown) {
    return {
      success: false,
      importedCount: 0,
      skippedCount: payload.rows.length,
      assignedToExamCount: 0,
      examTitle: null,
      importedStudents: [],
      errors: [],
      error: err instanceof Error ? err.message : "Failed to import students.",
    };
  }
}

