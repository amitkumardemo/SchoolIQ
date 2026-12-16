"use client";

import type {
  AnswerKeyDto,
  ExamAssignedStudentDto,
  ExamDetailDto,
  ExamEligibleStudentDto,
  ExamQuestionDto,
  ExpoCandidateImportResponse,
  ExamSchoolContext,
  ExamSectionDto,
  ExamSubjectDto,
  OmrConfigResponse,
  OmrGenerationJobDto,
  OmrSheetSummaryDto,
  OmrTemplateDto,
  OmrCalibrationConfig,
  OmrScanJobDto,
  OmrScanPageDto,
  OmrScanResponseDto,
  PaperSetDto,
  QuestionDto,
  ExamEvaluationOverviewDto,
  ExamEvaluationDto,
  ExamAnalyticsDto,
  StudentPublishedResultDto,
  OmrCentralHubResponseDto,
} from "@/types/examinations";
import type { OmrRenderPayloadInput } from "@/lib/omrSheetRenderer";

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: string;
}

async function requestJson<T>(
  url: string,
  options?: RequestInit
): Promise<{ ok: boolean; status: number; json: T & { success?: boolean; message?: string; error?: string } }> {
  const res = await fetch(url, {
    cache: "no-store",
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers || {}),
    },
  });
  const json = (await res.json().catch(() => ({}))) as T & {
    success?: boolean;
    message?: string;
    error?: string;
  };
  return { ok: res.ok, status: res.status, json };
}

export async function apiFetchExamContext(): Promise<ApiEnvelope<ExamSchoolContext>> {
  try {
    const { ok, status, json } = await requestJson<ExamSchoolContext>("/api/examinations/context");
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiEnsureExamClass(payload: {
  className: string;
  sectionName?: string;
  sessionName?: string;
  academicSessionId?: string;
}) {
  try {
    const { ok, status, json } = await requestJson<{
      academicSession: { id: string; name: string };
      class: { id: string; name: string };
      section: { id: string; name: string };
    }>("/api/examinations/classes", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiFetchSubjects(params?: {
  page?: number;
  limit?: number;
  search?: string;
}): Promise<ApiEnvelope<{ subjects: ExamSubjectDto[]; total: number }>> {
  try {
    const qs = new URLSearchParams();
    if (params?.page) qs.set("page", String(params.page));
    if (params?.limit) qs.set("limit", String(params.limit));
    if (params?.search) qs.set("search", params.search);
    const query = qs.toString() ? `?${qs.toString()}` : "";
    const { ok, status, json } = await requestJson<{
      subjects: ExamSubjectDto[];
      total: number;
    }>(`/api/examinations/subjects${query}`);
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: { subjects: json.subjects || [], total: json.total || 0 } };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiCreateSubject(payload: {
  name: string;
  code: string;
  description?: string;
}): Promise<ApiEnvelope<ExamSubjectDto>> {
  try {
    const { ok, status, json } = await requestJson<{ subject: ExamSubjectDto }>(
      "/api/examinations/subjects",
      { method: "POST", body: JSON.stringify(payload) }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.subject };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiFetchQuestions(params?: {
  page?: number;
  limit?: number;
  subjectId?: string;
  classId?: string;
  questionType?: string;
  difficulty?: string;
  search?: string;
}): Promise<ApiEnvelope<{ questions: QuestionDto[]; total: number; totalPages: number }>> {
  try {
    const qs = new URLSearchParams();
    if (params?.page) qs.set("page", String(params.page));
    if (params?.limit) qs.set("limit", String(params.limit));
    if (params?.subjectId) qs.set("subjectId", params.subjectId);
    if (params?.classId) qs.set("classId", params.classId);
    if (params?.questionType) qs.set("questionType", params.questionType);
    if (params?.difficulty) qs.set("difficulty", params.difficulty);
    if (params?.search) qs.set("search", params.search);
    const query = qs.toString() ? `?${qs.toString()}` : "";

    const { ok, status, json } = await requestJson<{
      questions: QuestionDto[];
      total: number;
      totalPages: number;
    }>(`/api/examinations/questions${query}`);
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return {
      success: true,
      data: {
        questions: json.questions || [],
        total: json.total || 0,
        totalPages: json.totalPages || 1,
      },
    };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiCreateQuestion(
  payload: Record<string, unknown>
): Promise<ApiEnvelope<QuestionDto>> {
  try {
    const { ok, status, json } = await requestJson<{ question: QuestionDto }>(
      "/api/examinations/questions",
      { method: "POST", body: JSON.stringify(payload) }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.question };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiCreateQuestionVersion(
  questionId: string,
  payload: Record<string, unknown>
): Promise<ApiEnvelope<QuestionDto>> {
  try {
    const { ok, status, json } = await requestJson<{ question: QuestionDto }>(
      `/api/examinations/questions/${encodeURIComponent(questionId)}/version`,
      { method: "POST", body: JSON.stringify(payload) }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.question };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiFetchExams(params?: {
  page?: number;
  limit?: number;
  status?: string;
  subjectId?: string;
  classId?: string;
  search?: string;
}): Promise<ApiEnvelope<{ exams: ExamDetailDto[]; total: number; totalPages: number }>> {
  try {
    const qs = new URLSearchParams();
    if (params?.page) qs.set("page", String(params.page));
    if (params?.limit) qs.set("limit", String(params.limit));
    if (params?.status) qs.set("status", params.status);
    if (params?.subjectId) qs.set("subjectId", params.subjectId);
    if (params?.classId) qs.set("classId", params.classId);
    if (params?.search) qs.set("search", params.search);
    const query = qs.toString() ? `?${qs.toString()}` : "";

    const { ok, status, json } = await requestJson<{
      exams: ExamDetailDto[];
      total: number;
      totalPages: number;
    }>(`/api/examinations/exams${query}`);
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return {
      success: true,
      data: {
        exams: json.exams || [],
        total: json.total || 0,
        totalPages: json.totalPages || 1,
      },
    };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiFetchExamById(examId: string): Promise<ApiEnvelope<ExamDetailDto>> {
  try {
    const { ok, status, json } = await requestJson<{ exam: ExamDetailDto }>(
      `/api/examinations/exams/${encodeURIComponent(examId)}`
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.exam };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiCreateExam(
  payload: Record<string, unknown>
): Promise<ApiEnvelope<ExamDetailDto>> {
  try {
    const { ok, status, json } = await requestJson<{ exam: ExamDetailDto }>(
      "/api/examinations/exams",
      { method: "POST", body: JSON.stringify(payload) }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.exam };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiUpdateExamDraft(
  examId: string,
  payload: Record<string, unknown>
): Promise<ApiEnvelope<ExamDetailDto>> {
  try {
    const { ok, status, json } = await requestJson<{ exam: ExamDetailDto }>(
      `/api/examinations/exams/${encodeURIComponent(examId)}`,
      { method: "PATCH", body: JSON.stringify(payload) }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.exam };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiUpdateExamStatus(
  examId: string,
  statusValue: string
): Promise<ApiEnvelope<ExamDetailDto>> {
  try {
    const { ok, status, json } = await requestJson<{ exam: ExamDetailDto }>(
      `/api/examinations/exams/${encodeURIComponent(examId)}/status`,
      { method: "PATCH", body: JSON.stringify({ status: statusValue }) }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.exam };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiAddExamSection(
  examId: string,
  payload: { code: string; title: string; description?: string; instructions?: string; orderIndex?: number }
) {
  try {
    const { ok, status, json } = await requestJson<{ section: ExamSectionDto }>(
      `/api/examinations/exams/${encodeURIComponent(examId)}/sections`,
      { method: "POST", body: JSON.stringify(payload) }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.section };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiAddQuestionToExam(
  examId: string,
  payload: {
    sectionId: string;
    questionId: string;
    marks?: number;
    negativeMarks?: number;
    isOptional?: boolean;
  }
) {
  try {
    const { ok, status, json } = await requestJson<{ examQuestion: ExamQuestionDto }>(
      `/api/examinations/exams/${encodeURIComponent(examId)}/questions`,
      { method: "POST", body: JSON.stringify(payload) }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.examQuestion };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiUpdateExamQuestion(
  examId: string,
  examQuestionId: string,
  payload: { marks?: number; negativeMarks?: number; isOptional?: boolean; sectionId?: string }
) {
  try {
    const { ok, status, json } = await requestJson<{ examQuestion: ExamQuestionDto }>(
      `/api/examinations/exams/${encodeURIComponent(examId)}/questions/${encodeURIComponent(examQuestionId)}`,
      { method: "PATCH", body: JSON.stringify(payload) }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.examQuestion };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiReorderExamQuestions(
  examId: string,
  items: Array<{ examQuestionId: string; sectionId?: string }>
) {
  try {
    const { ok, status, json } = await requestJson<{ success: boolean }>(
      `/api/examinations/exams/${encodeURIComponent(examId)}/questions/reorder`,
      { method: "PATCH", body: JSON.stringify({ items }) }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiRemoveExamQuestion(examId: string, examQuestionId: string) {
  try {
    const { ok, status, json } = await requestJson<{ success: boolean }>(
      `/api/examinations/exams/${encodeURIComponent(examId)}/questions/${encodeURIComponent(examQuestionId)}`,
      { method: "DELETE" }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiGeneratePaperSets(
  examId: string,
  payload: { setCodes: string[]; shuffleQuestions: boolean; shuffleOptions: boolean }
): Promise<ApiEnvelope<PaperSetDto[]>> {
  try {
    const { ok, status, json } = await requestJson<{ paperSets: PaperSetDto[] }>(
      `/api/examinations/exams/${encodeURIComponent(examId)}/paper-sets`,
      { method: "POST", body: JSON.stringify(payload) }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.paperSets || [] };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiFetchAnswerKeys(
  examId: string
): Promise<ApiEnvelope<AnswerKeyDto[]>> {
  try {
    const { ok, status, json } = await requestJson<{ answerKeys: AnswerKeyDto[] }>(
      `/api/examinations/exams/${encodeURIComponent(examId)}/answer-keys`
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.answerKeys || [] };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiSaveAnswerKey(
  examId: string,
  payload: {
    paperSetId?: string | null;
    notes?: string;
    createRevision?: boolean;
    reason?: string;
    entries: Array<{
      examQuestionId: string;
      correctOptionLabels?: string[];
      correctTextAnswer?: string;
      correctMarks?: number;
      negativeMarks?: number;
      isBonus?: boolean;
      explanation?: string;
    }>;
  }
): Promise<ApiEnvelope<AnswerKeyDto>> {
  try {
    const { ok, status, json } = await requestJson<{ answerKey: AnswerKeyDto }>(
      `/api/examinations/exams/${encodeURIComponent(examId)}/answer-keys`,
      { method: "PUT", body: JSON.stringify(payload) }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.answerKey };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiFreezeAnswerKey(
  examId: string,
  answerKeyId: string
): Promise<ApiEnvelope<AnswerKeyDto>> {
  try {
    const { ok, status, json } = await requestJson<{ answerKey: AnswerKeyDto }>(
      `/api/examinations/exams/${encodeURIComponent(examId)}/answer-keys/${encodeURIComponent(answerKeyId)}/freeze`,
      { method: "POST", body: JSON.stringify({}) }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.answerKey };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiUploadExamDiagram(file: File): Promise<{
  success: boolean;
  url?: string;
  error?: string;
}> {
  try {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("folder", "examinations");

    const res = await fetch("/api/upload", {
      method: "POST",
      body: formData,
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success || !json?.url) {
      return {
        success: false,
        error: json?.error || json?.message || `Upload failed (HTTP ${res.status})`,
      };
    }
    return { success: true, url: json.previewUrl || json.url };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Upload error" };
  }
}

// =========================================================================
// PHASE 3: PERSONALIZED OMR SHEET GENERATOR APIS
// =========================================================================

export async function apiFetchOmrTemplates(): Promise<ApiEnvelope<OmrTemplateDto[]>> {
  try {
    const { ok, status, json } = await requestJson<{ templates: OmrTemplateDto[] }>(
      "/api/examinations/omr/templates"
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.templates || [] };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiFetchOmrConfig(
  examId?: string
): Promise<ApiEnvelope<OmrConfigResponse>> {
  try {
    const qs = examId ? `?examId=${encodeURIComponent(examId)}` : "";
    const { ok, status, json } = await requestJson<OmrConfigResponse>(
      `/api/examinations/omr/config${qs}`
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return {
      success: true,
      data: {
        school: json.school,
        templates: json.templates || [],
        exams: json.exams || [],
        selectedExam: json.selectedExam || null,
      },
    };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiFetchExamAssignedStudents(
  examId: string,
  page = 1,
  limit = 100
): Promise<ApiEnvelope<{ assignments: ExamAssignedStudentDto[]; total: number }>> {
  try {
    const { ok, status, json } = await requestJson<{
      assignments: ExamAssignedStudentDto[];
      total: number;
    }>(
      `/api/examinations/exams/${encodeURIComponent(
        examId
      )}/students?page=${page}&limit=${limit}`
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return {
      success: true,
      data: { assignments: json.assignments || [], total: json.total || 0 },
    };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiFetchAllExamAssignedStudents(
  examId: string
): Promise<ApiEnvelope<{ assignments: ExamAssignedStudentDto[]; total: number }>> {
  const first = await apiFetchExamAssignedStudents(examId, 1, 100);
  if (!first.success || !first.data) return first;
  const all = [...first.data.assignments];
  const total = first.data.total || all.length;
  const totalPages = Math.ceil(total / 100);
  for (let p = 2; p <= totalPages; p += 1) {
    const next = await apiFetchExamAssignedStudents(examId, p, 100);
    if (next.success && next.data) {
      all.push(...next.data.assignments);
    }
  }
  return { success: true, data: { assignments: all, total } };
}

export async function apiFetchEligibleStudents(
  examId: string,
  sectionId?: string,
  scope?: "exam" | "all" | "expo"
): Promise<ApiEnvelope<ExamEligibleStudentDto[]>> {
  try {
    const params = new URLSearchParams();
    if (sectionId) params.set("sectionId", sectionId);
    if (scope === "all" || scope === "expo") params.set("scope", scope);
    const qs = params.toString() ? `?${params.toString()}` : "";
    const { ok, status, json } = await requestJson<{
      students: ExamEligibleStudentDto[];
    }>(
      `/api/examinations/exams/${encodeURIComponent(examId)}/eligible-students${qs}`
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.students || [] };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiImportExpoCandidates(
  examId: string,
  payload: {
    rows: Array<Record<string, unknown>>;
    defaultClassName?: string;
    defaultSectionName?: string;
    defaultExternalSchoolName?: string;
    expoCampaign?: string;
    distributePaperSets?: boolean;
    sourceLabel?: string;
  }
): Promise<ExpoCandidateImportResponse> {
  try {
    const { ok, status, json } = await requestJson<ExpoCandidateImportResponse>(
      `/api/examinations/exams/${encodeURIComponent(examId)}/expo-candidates/import`,
      { method: "POST", body: JSON.stringify(payload) }
    );
    if (!ok || !json?.success) {
      return {
        success: false,
        importedCount: 0,
        skippedCount: payload.rows.length,
        assignedToExamCount: 0,
        examTitle: null,
        importedStudents: [],
        errors: [],
        error: json?.message || json?.error || `HTTP ${status}`,
      };
    }
    return json;
  } catch (err: unknown) {
    return {
      success: false,
      importedCount: 0,
      skippedCount: payload.rows.length,
      assignedToExamCount: 0,
      examTitle: null,
      importedStudents: [],
      errors: [],
      error: err instanceof Error ? err.message : "Failed to import Expo candidates.",
    };
  }
}

export async function apiAssignStudentsToExam(
  examId: string,
  payload: {
    studentIds?: string[];
    sectionId?: string;
    paperSetId?: string;
    distributePaperSets?: boolean;
    seatPrefix?: string;
  }
): Promise<ApiEnvelope<{ assignedCount: number }>> {
  try {
    const { ok, status, json } = await requestJson<{ assignedCount: number }>(
      `/api/examinations/exams/${encodeURIComponent(examId)}/students`,
      { method: "POST", body: JSON.stringify(payload) }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: { assignedCount: json.assignedCount || 0 } };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiGenerateOmrBatch(payload: {
  examId: string;
  templateCode?: string;
  optionsPerQuestion?: 4 | 5;
  questionCount?: number;
  sectionId?: string;
  studentExamIds?: string[];
  regenerateExisting?: boolean;
}): Promise<ApiEnvelope<OmrGenerationJobDto>> {
  try {
    const { ok, status, json } = await requestJson<{ job: OmrGenerationJobDto }>(
      "/api/examinations/omr/generate",
      { method: "POST", body: JSON.stringify(payload) }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.job };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiFetchOmrJobStatus(
  jobId: string
): Promise<ApiEnvelope<OmrGenerationJobDto>> {
  try {
    const { ok, status, json } = await requestJson<{ job: OmrGenerationJobDto }>(
      `/api/examinations/omr/jobs/${encodeURIComponent(jobId)}`
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.job };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiFetchOmrSheets(params: {
  examId?: string;
  sectionId?: string;
  paperSetId?: string;
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<ApiEnvelope<{ sheets: OmrSheetSummaryDto[]; total: number; totalPages: number }>> {
  try {
    const qs = new URLSearchParams();
    if (params.examId) qs.set("examId", params.examId);
    if (params.sectionId) qs.set("sectionId", params.sectionId);
    if (params.paperSetId) qs.set("paperSetId", params.paperSetId);
    if (params.status) qs.set("status", params.status);
    if (params.search) qs.set("search", params.search);
    if (params.page) qs.set("page", String(params.page));
    if (params.limit) qs.set("limit", String(params.limit));
    const query = qs.toString() ? `?${qs.toString()}` : "";

    const { ok, status, json } = await requestJson<{
      sheets: OmrSheetSummaryDto[];
      total: number;
      totalPages: number;
    }>(`/api/examinations/omr/sheets${query}`);
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return {
      success: true,
      data: {
        sheets: json.sheets || [],
        total: json.total || 0,
        totalPages: json.totalPages || 1,
      },
    };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiFetchAllOmrSheets(params: {
  examId?: string;
  sectionId?: string;
  paperSetId?: string;
  status?: string;
  search?: string;
}): Promise<ApiEnvelope<{ sheets: OmrSheetSummaryDto[]; total: number; totalPages: number }>> {
  const first = await apiFetchOmrSheets({ ...params, page: 1, limit: 100 });
  if (!first.success || !first.data) return first;
  const all = [...first.data.sheets];
  const totalPages = first.data.totalPages || 1;
  for (let p = 2; p <= totalPages; p += 1) {
    const next = await apiFetchOmrSheets({ ...params, page: p, limit: 100 });
    if (next.success && next.data) {
      all.push(...next.data.sheets);
    }
  }
  return {
    success: true,
    data: { sheets: all, total: first.data.total || all.length, totalPages },
  };
}

export async function apiFetchOmrRenderPayload(
  sheetId: string
): Promise<ApiEnvelope<OmrRenderPayloadInput>> {
  try {
    const { ok, status, json } = await requestJson<{ render: OmrRenderPayloadInput }>(
      `/api/examinations/omr/sheets/${encodeURIComponent(sheetId)}/render-payload`
    );
    if (!ok || !json?.success || !json?.render) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.render };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiRegenerateOmrSheet(
  sheetId: string,
  reason?: string
): Promise<ApiEnvelope<OmrSheetSummaryDto>> {
  try {
    const { ok, status, json } = await requestJson<{ sheet: OmrSheetSummaryDto }>(
      `/api/examinations/omr/sheets/${encodeURIComponent(sheetId)}/regenerate`,
      { method: "POST", body: JSON.stringify({ reason }) }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.sheet };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiRevokeOmrSheet(
  sheetId: string,
  reason?: string
): Promise<ApiEnvelope<{ id: string; status: string }>> {
  try {
    const { ok, status, json } = await requestJson<{
      sheet: { id: string; status: string };
    }>(`/api/examinations/omr/sheets/${encodeURIComponent(sheetId)}/revoke`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.sheet };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

// =========================================================================
// PHASE 4: OMR SCANNER & COMPUTER VISION APIS
// =========================================================================

export async function apiUploadOmrScan(params: {
  examId: string;
  file: File;
  classId?: string;
  dutyId?: string;
  allowDuplicate?: boolean;
  calibrationConfig?: Partial<OmrCalibrationConfig>;
}): Promise<ApiEnvelope<OmrScanJobDto>> {
  try {
    const formData = new FormData();
    formData.append("examId", params.examId);
    if (params.classId) formData.append("classId", params.classId);
    if (params.dutyId) formData.append("dutyId", params.dutyId);
    formData.append("file", params.file);
    if (params.allowDuplicate) formData.append("allowDuplicate", "true");
    if (params.calibrationConfig) {
      formData.append("calibrationConfig", JSON.stringify(params.calibrationConfig));
    }

    const res = await fetch("/api/examinations/omr/scans", {
      method: "POST",
      body: formData,
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success || !json?.scanJob) {
      return {
        success: false,
        error: json?.message || json?.error || `Upload failed (HTTP ${res.status})`,
      };
    }
    return { success: true, data: json.scanJob };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Scan upload error" };
  }
}

export async function apiFetchOmrScans(params?: {
  examId?: string;
  classId?: string;
  dutyId?: string;
  status?: string;
  page?: number;
  limit?: number;
}): Promise<ApiEnvelope<{ scans: OmrScanJobDto[]; total: number; totalPages: number }>> {
  try {
    const qs = new URLSearchParams();
    if (params?.examId) qs.set("examId", params.examId);
    if (params?.classId) qs.set("classId", params.classId);
    if (params?.dutyId) qs.set("dutyId", params.dutyId);
    if (params?.status) qs.set("status", params.status);
    if (params?.page) qs.set("page", String(params.page));
    if (params?.limit) qs.set("limit", String(params.limit));
    const query = qs.toString() ? `?${qs.toString()}` : "";

    const { ok, status, json } = await requestJson<{
      scans: OmrScanJobDto[];
      total: number;
      totalPages: number;
    }>(`/api/examinations/omr/scans${query}`);
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return {
      success: true,
      data: {
        scans: json.scans || [],
        total: json.total || 0,
        totalPages: json.totalPages || 1,
      },
    };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiFetchOmrScanDetail(
  scanJobId: string
): Promise<ApiEnvelope<OmrScanJobDto>> {
  try {
    const { ok, status, json } = await requestJson<{ scanJob: OmrScanJobDto }>(
      `/api/examinations/omr/scans/${encodeURIComponent(scanJobId)}`
    );
    if (!ok || !json?.success || !json?.scanJob) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.scanJob };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiFetchOmrScanPages(
  scanJobId: string
): Promise<ApiEnvelope<OmrScanPageDto[]>> {
  try {
    const { ok, status, json } = await requestJson<{ pages: OmrScanPageDto[] }>(
      `/api/examinations/omr/scans/${encodeURIComponent(scanJobId)}/pages`
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.pages || [] };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiFetchOmrScanResponses(
  scanJobId: string,
  params?: { scanPageId?: string; needsReview?: boolean }
): Promise<ApiEnvelope<OmrScanResponseDto[]>> {
  try {
    const qs = new URLSearchParams();
    if (params?.scanPageId) qs.set("scanPageId", params.scanPageId);
    if (params?.needsReview) qs.set("needsReview", "true");
    const query = qs.toString() ? `?${qs.toString()}` : "";

    const { ok, status, json } = await requestJson<{
      responses: OmrScanResponseDto[];
    }>(`/api/examinations/omr/scans/${encodeURIComponent(scanJobId)}/responses${query}`);
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.responses || [] };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiReprocessOmrScan(
  scanJobId: string,
  calibrationConfig?: Partial<OmrCalibrationConfig>
): Promise<ApiEnvelope<OmrScanJobDto>> {
  try {
    const { ok, status, json } = await requestJson<{ scanJob: OmrScanJobDto }>(
      `/api/examinations/omr/scans/${encodeURIComponent(scanJobId)}/reprocess`,
      { method: "POST", body: JSON.stringify({ calibrationConfig }) }
    );
    if (!ok || !json?.success || !json?.scanJob) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.scanJob };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiSubmitOmrManualReview(
  scanJobId: string,
  corrections: Array<{
    responseId: string;
    correctedOption: string | null;
    reason: string;
  }>
): Promise<
  ApiEnvelope<{ updatedResponses: OmrScanResponseDto[]; remainingNeedsReview: number }>
> {
  try {
    const { ok, status, json } = await requestJson<{
      updatedResponses: OmrScanResponseDto[];
      remainingNeedsReview: number;
    }>(
      `/api/examinations/omr/scans/${encodeURIComponent(scanJobId)}/manual-review`,
      { method: "POST", body: JSON.stringify({ corrections }) }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return {
      success: true,
      data: {
        updatedResponses: json.updatedResponses || [],
        remainingNeedsReview: json.remainingNeedsReview ?? 0,
      },
    };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

// =========================================================================
// PHASE 5 — EVALUATION, SUBJECTIVE GRADING, ANALYTICS & PUBLICATIONS
// =========================================================================

export async function apiGetEvaluationOverview(
  examId: string
): Promise<ApiEnvelope<ExamEvaluationOverviewDto>> {
  try {
    const { ok, status, json } = await requestJson<ExamEvaluationOverviewDto>(
      `/api/examinations/evaluation/exams/${encodeURIComponent(examId)}`
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiRunExamEvaluation(
  examId: string,
  payload?: { reEvaluate?: boolean; notes?: string }
): Promise<ApiEnvelope<{ evaluation: ExamEvaluationDto; analytics: ExamAnalyticsDto }>> {
  try {
    const { ok, status, json } = await requestJson<{
      evaluation: ExamEvaluationDto;
      analytics: ExamAnalyticsDto;
    }>(`/api/examinations/evaluation/exams/${encodeURIComponent(examId)}/run`, {
      method: "POST",
      body: JSON.stringify(payload || {}),
    });
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return {
      success: true,
      data: { evaluation: json.evaluation, analytics: json.analytics },
    };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiGetExamAnalytics(
  examId: string,
  evaluationId?: string
): Promise<ApiEnvelope<ExamAnalyticsDto>> {
  try {
    const q = evaluationId ? `?evaluationId=${encodeURIComponent(evaluationId)}` : "";
    const { ok, status, json } = await requestJson<{ analytics: ExamAnalyticsDto }>(
      `/api/examinations/evaluation/exams/${encodeURIComponent(examId)}/analytics${q}`
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.analytics };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiGetStaffResultBreakdown(resultId: string) {
  try {
    const { ok, status, json } = await requestJson<{ result: unknown }>(
      `/api/examinations/evaluation/results/${encodeURIComponent(resultId)}`
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.result };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiGradeSubjectiveResponses(
  evaluationId: string,
  grades: Array<{ questionEvaluationId: string; marksAwarded: number; feedback?: string }>
): Promise<ApiEnvelope<{ evaluation: ExamEvaluationDto; analytics: ExamAnalyticsDto }>> {
  try {
    const { ok, status, json } = await requestJson<{
      evaluation: ExamEvaluationDto;
      analytics: ExamAnalyticsDto;
    }>(`/api/examinations/evaluation/${encodeURIComponent(evaluationId)}/grade`, {
      method: "POST",
      body: JSON.stringify({ grades }),
    });
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return {
      success: true,
      data: { evaluation: json.evaluation, analytics: json.analytics },
    };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiApproveEvaluation(
  evaluationId: string
): Promise<ApiEnvelope<ExamEvaluationDto>> {
  try {
    const { ok, status, json } = await requestJson<{ evaluation: ExamEvaluationDto }>(
      `/api/examinations/evaluation/${encodeURIComponent(evaluationId)}/approve`,
      { method: "POST", body: JSON.stringify({}) }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.evaluation };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiPublishEvaluation(
  evaluationId: string,
  notes?: string
): Promise<ApiEnvelope<ExamEvaluationDto>> {
  try {
    const { ok, status, json } = await requestJson<{ evaluation: ExamEvaluationDto }>(
      `/api/examinations/evaluation/${encodeURIComponent(evaluationId)}/publish`,
      { method: "POST", body: JSON.stringify({ notes }) }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.evaluation };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiCreateResultRevision(
  examId: string,
  reason: string
): Promise<ApiEnvelope<ExamEvaluationDto>> {
  try {
    const { ok, status, json } = await requestJson<{ evaluation: ExamEvaluationDto }>(
      `/api/examinations/evaluation/exams/${encodeURIComponent(examId)}/revisions`,
      { method: "POST", body: JSON.stringify({ reason }) }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.evaluation };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiListStudentPublishedResults(): Promise<
  ApiEnvelope<StudentPublishedResultDto[]>
> {
  try {
    const { ok, status, json } = await requestJson<{
      results: StudentPublishedResultDto[];
    }>("/api/examinations/student/results");
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.results || [] };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiGetStudentPublishedResultDetail(
  resultId: string
): Promise<ApiEnvelope<StudentPublishedResultDto>> {
  try {
    const { ok, status, json } = await requestJson<{
      result: StudentPublishedResultDto;
    }>(`/api/examinations/student/results/${encodeURIComponent(resultId)}`);
    if (!ok || !json?.success || !json?.result) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.result };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export function getMarksheetPdfDownloadUrl(resultId: string): string {
  return `/api/examinations/evaluation/results/${encodeURIComponent(resultId)}/marksheet.pdf`;
}

export function getCohortReportPdfDownloadUrl(
  examId: string,
  kind: "class-result-sheet.pdf" | "subject-report.pdf" | "exam-summary.pdf",
  evaluationId?: string
): string {
  const q = evaluationId ? `?evaluationId=${encodeURIComponent(evaluationId)}` : "";
  return `/api/examinations/evaluation/exams/${encodeURIComponent(examId)}/reports/${kind}${q}`;
}

export interface InstantOmrResultDto {
  examTitle: string;
  studentName: string;
  admissionNo: string;
  paperSetCode: string;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  obtainedMarks: number;
  maxMarks: number;
  percentage: number;
  questions: Array<{
    printedQuestionNumber: number;
    markedOption: string | null;
    correctOptions: string[];
    isCorrect: boolean;
    isBlank: boolean;
    marksAwarded: number;
  }>;
}

export async function apiInstantGradeOmrPage(
  scanId: string,
  pageId: string
): Promise<ApiEnvelope<InstantOmrResultDto>> {
  try {
    const { ok, status, json } = await requestJson<{ result: InstantOmrResultDto }>(
      `/api/examinations/omr/scans/${encodeURIComponent(scanId)}/pages/${encodeURIComponent(pageId)}/instant-result`,
      { method: "POST", body: JSON.stringify({}) }
    );
    if (!ok || !json?.success || !json?.result) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.result };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export interface BatchOmrStudentResultDto {
  pageId: string;
  pageIndex: number;
  studentId: string | null;
  studentExamId: string | null;
  studentName: string;
  admissionNo: string;
  rollNo: string;
  gender?: "BOY" | "GIRL" | "OTHER";
  schoolName?: string;
  className: string;
  sectionName: string;
  paperSetCode: string;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  obtainedMarks: number;
  maxMarks: number;
  percentage: number;
  isPassed?: boolean;
  isBlankSheet?: boolean;
  rank: number;
  questions: Array<{
    printedQuestionNumber: number;
    markedOption: string | null;
    correctOptions: string[];
    isCorrect: boolean;
    isBlank: boolean;
    marksAwarded: number;
  }>;
}

export interface BatchOmrScanResponseDto {
  classId?: string;
  published: boolean;
  publishedCount: number;
  school: {
    name: string;
    schoolCode: string;
    city: string;
    state: string;
    logoUrl: string | null;
  };
  examTitle: string;
  subjectName: string;
  className: string;
  gradedCount: number;
  students: BatchOmrStudentResultDto[];
}

export async function apiFetchCentralOmrHub(
  examId?: string
): Promise<ApiEnvelope<OmrCentralHubResponseDto>> {
  try {
    const qs = examId ? `?examId=${encodeURIComponent(examId)}` : "";
    const { ok, status, json } = await requestJson<OmrCentralHubResponseDto>(
      `/api/examinations/omr/central-hub${qs}`
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiBulkUpdateOmrStudentMeta(payload: {
  studentIds: string[];
  gender?: "MALE" | "FEMALE" | "OTHER";
  externalSchoolName?: string | null;
  clearExternalSchool?: boolean;
}): Promise<ApiEnvelope<{ updatedCount: number }>> {
  try {
    const { ok, status, json } = await requestJson<{ updatedCount: number }>(
      `/api/examinations/omr/students/quick-meta`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: { updatedCount: json.updatedCount ?? 0 } };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiGradeClassOmrBatch(
  examId: string,
  classId: string,
  options?: { publish?: boolean }
): Promise<ApiEnvelope<BatchOmrScanResponseDto>> {
  try {
    const { ok, status, json } = await requestJson<BatchOmrScanResponseDto>(
      `/api/examinations/omr/classes/${encodeURIComponent(classId)}/results`,
      {
        method: "POST",
        body: JSON.stringify({ examId, publish: Boolean(options?.publish) }),
      }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiBatchGradeOmrScan(
  scanId: string
): Promise<ApiEnvelope<BatchOmrScanResponseDto>> {
  try {
    const { ok, status, json } = await requestJson<BatchOmrScanResponseDto>(
      `/api/examinations/omr/scans/${encodeURIComponent(scanId)}/batch-results`,
      { method: "POST", body: JSON.stringify({}) }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiPublishOmrScanResults(
  scanId: string
): Promise<ApiEnvelope<BatchOmrScanResponseDto>> {
  try {
    const { ok, status, json } = await requestJson<BatchOmrScanResponseDto>(
      `/api/examinations/omr/scans/${encodeURIComponent(scanId)}/publish-results`,
      { method: "POST", body: JSON.stringify({}) }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export interface ExamBrandingDto {
  schoolId: string;
  schoolCode: string;
  schoolName: string;
  schoolAddress: string;
  schoolLogoUrl: string | null;
  olympiadLogoUrl: string | null;
  coordinatorSignatureUrl: string | null;
  coordinatorName: string;
  coordinatorDesignation: string;
  resultCardTemplate: string;
  updatedAt: string | null;
}

export async function apiFetchExamBranding(): Promise<ApiEnvelope<ExamBrandingDto>> {
  try {
    const { ok, status, json } = await requestJson<{ branding: ExamBrandingDto }>(
      "/api/examinations/branding"
    );
    if (!ok || !json?.success || !json.branding) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.branding };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function apiUpdateExamBranding(payload: {
  olympiadLogoUrl?: string | null;
  coordinatorSignatureUrl?: string | null;
  coordinatorName?: string | null;
  coordinatorDesignation?: string | null;
  resultCardTemplate?: string | null;
}): Promise<ApiEnvelope<ExamBrandingDto>> {
  try {
    const { ok, status, json } = await requestJson<{ branding: ExamBrandingDto }>(
      "/api/examinations/branding",
      {
        method: "PUT",
        body: JSON.stringify(payload),
      }
    );
    if (!ok || !json?.success || !json.branding) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json.branding };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export function getOmrPageResultCardPdfUrl(scanId: string, pageId: string): string {
  return `/api/examinations/omr/scans/${encodeURIComponent(scanId)}/pages/${encodeURIComponent(pageId)}/result-card.pdf`;
}

export interface ConsolidatedMeritStudentDto {
  pageId: string;
  examId: string;
  examTitle: string;
  studentId: string | null;
  studentExamId: string | null;
  studentName: string;
  admissionNo: string;
  rollNo: string;
  gender: "BOY" | "GIRL" | "OTHER";
  schoolName: string;
  classId: string | null;
  className: string;
  sectionName: string;
  paperSetCode: string;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  obtainedMarks: number;
  maxMarks: number;
  percentage: number;
  isPassed: boolean;
  isBlankSheet: boolean;
  classRank: number;
  overallRank: number;
}

export interface ConsolidatedClassMeritDto {
  className: string;
  totalStudents: number;
  passedCount: number;
  boysCount: number;
  girlsCount: number;
  avgPct: number;
  topScorePct: number;
  classTop3: ConsolidatedMeritStudentDto[];
}

export interface ConsolidatedMeritResponseDto {
  success?: boolean;
  published: boolean;
  publishedCount: number;
  totalStudents: number;
  passedCount: number;
  boysCount: number;
  girlsCount: number;
  avgPct: number;
  examCount: number;
  examSummaries: Array<{
    examId: string;
    examTitle: string;
    className: string;
    gradedCount: number;
    publishedCount: number;
    avgPct: number;
  }>;
  schools: string[];
  overallTop3: ConsolidatedMeritStudentDto[];
  classSummaries: ConsolidatedClassMeritDto[];
  students: ConsolidatedMeritStudentDto[];
}

export async function apiComputeConsolidatedMerit(payload: {
  examIds?: string[];
  publish?: boolean;
}): Promise<ApiEnvelope<ConsolidatedMeritResponseDto>> {
  try {
    const { ok, status, json } = await requestJson<ConsolidatedMeritResponseDto & { error?: string; message?: string }>(
      "/api/examinations/omr/consolidated-merit",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
    if (!ok || !json?.success) {
      return { success: false, error: json?.message || json?.error || `HTTP ${status}` };
    }
    return { success: true, data: json };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

