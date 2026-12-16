export type ExamType =
  | "UNIT_TEST"
  | "MID_TERM"
  | "FINAL"
  | "PRACTICE"
  | "MOCK"
  | "ENTRANCE";

export type ExamStatus =
  | "DRAFT"
  | "FINALIZED"
  | "PUBLISHED"
  | "COMPLETED"
  | "ARCHIVED";

export type QuestionType =
  | "MCQ"
  | "MULTI_SELECT"
  | "SHORT_ANSWER"
  | "LONG_ANSWER"
  | "NUMERICAL"
  | "TRUE_FALSE"
  | "FILL_BLANK";

export type QuestionDifficulty = "EASY" | "MEDIUM" | "HARD";

export interface ExamSchoolContext {
  school: {
    id: string;
    name: string;
    schoolCode: string;
    board: string;
    address: string;
    city: string;
    state: string;
    logoUrl?: string | null;
  };
  academicSessions: Array<{ id: string; name: string; isCurrent: boolean }>;
  classes: Array<{
    id: string;
    name: string;
    sections: Array<{ id: string; name: string; capacity: number }>;
  }>;
  subjects: ExamSubjectDto[];
  activeStudentCount: number;
}

export interface ExamSubjectDto {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  isActive?: boolean;
}

export interface QuestionOptionDto {
  id?: string;
  label: string;
  optionText: string;
  latexSource?: string | null;
  imageUrl?: string | null;
  orderIndex?: number;
  isCorrect?: boolean;
}

export interface QuestionDto {
  id: string;
  subjectId: string;
  classId?: string | null;
  questionType: QuestionType;
  prompt: string;
  latexSource?: string | null;
  diagramUrl?: string | null;
  difficulty: QuestionDifficulty;
  marks: number | string;
  negativeMarks: number | string;
  explanation?: string | null;
  tags?: string[];
  version: number;
  parentQuestionId?: string | null;
  isActive?: boolean;
  subject?: { id: string; name: string; code: string };
  class?: { id: string; name: string } | null;
  options: QuestionOptionDto[];
}

export interface ExamSectionDto {
  id: string;
  examId: string;
  code: string;
  title: string;
  description?: string | null;
  instructions?: string | null;
  orderIndex: number;
  totalMarks: number | string;
}

export interface ExamQuestionDto {
  id: string;
  examId: string;
  sectionId: string;
  questionId: string;
  questionNumber: number;
  orderIndex: number;
  marks: number | string;
  negativeMarks: number | string;
  isOptional: boolean;
  questionVersion: number;
  snapshotPrompt?: string | null;
  question: QuestionDto;
}

export interface PaperSetMappingEntry {
  setQuestionNumber: number;
  baseQuestionNumber: number;
  examQuestionId: string;
  questionId: string;
  optionPermutation: Record<string, string>;
}

export interface PaperSetDto {
  id: string;
  examId: string;
  setCode: string;
  title: string;
  questionMapping: PaperSetMappingEntry[];
  isLocked: boolean;
}

export interface AnswerKeyEntryDto {
  id?: string;
  examQuestionId: string;
  questionId?: string;
  questionNumber: number;
  correctOptionLabels: string[];
  correctTextAnswer?: string | null;
  correctMarks: number | string;
  negativeMarks: number | string;
  isBonus: boolean;
  explanation?: string | null;
}

export interface AnswerKeyDto {
  id: string;
  examId: string;
  paperSetId?: string | null;
  version: number;
  isActive: boolean;
  isFrozen: boolean;
  frozenAt?: string | null;
  notes?: string | null;
  paperSet?: { id: string; setCode: string; title: string } | null;
  entries: AnswerKeyEntryDto[];
}

export interface ExamDetailDto {
  id: string;
  title: string;
  paperCode?: string | null;
  examType: ExamType;
  examDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  durationMinutes: number;
  maxMarks: number | string;
  passingMarks: number | string;
  negativeMarkingEnabled: boolean;
  defaultNegativeMarks: number | string;
  instructions?: string | null;
  status: ExamStatus;
  isAnswerKeyFrozen: boolean;
  frozenAt?: string | null;
  academicSessionId: string;
  classId: string;
  sectionId?: string | null;
  subjectId: string;
  academicSession?: { id: string; name: string };
  class?: { id: string; name: string };
  section?: { id: string; name: string } | null;
  subject?: { id: string; name: string; code: string };
  sections: ExamSectionDto[];
  examQuestions: ExamQuestionDto[];
  paperSets: PaperSetDto[];
  _count?: {
    sections?: number;
    examQuestions?: number;
    paperSets?: number;
    studentExams?: number;
    answerKeys?: number;
  };
}

export interface OmrTemplateDto {
  id: string;
  code: string;
  name: string;
  version: string;
  pageSize: string;
  orientation: string;
  optionsPerQuestion: number;
  maxQuestionsPerPage: number;
  layoutSpec: import("@/lib/omrSheetRenderer").OmrLayoutSpec;
}

export interface OmrGenerationJobDto {
  id: string;
  examId: string;
  templateCode: string;
  templateVersion: string;
  status: "QUEUED" | "PROCESSING" | "COMPLETED" | "PARTIAL_FAILED" | "FAILED";
  totalRequested: number;
  processedCount: number;
  failedCount: number;
  errorSummary?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
}

export interface OmrSheetSummaryDto {
  id: string;
  examId: string;
  studentExamId: string;
  studentId: string;
  paperSetId?: string | null;
  paperSetCode: string;
  templateCode: string;
  templateVersion: string;
  generationNumber: number;
  questionCount: number;
  pageCount: number;
  optionsPerQuestion: number;
  tokenHint: string;
  status: "ACTIVE" | "REVOKED" | "SUPERSEDED";
  isRevoked: boolean;
  revokedAt?: string | null;
  revokedReason?: string | null;
  createdAt: string;
  student: {
    id: string;
    firstName: string;
    lastName: string;
    rollNo?: string | null;
    admissionNo: string;
    section?: { id: string; name: string } | null;
  };
  studentExam?: {
    id: string;
    seatNumber?: string | null;
    status: string;
  };
  exam?: {
    id: string;
    title: string;
    paperCode?: string | null;
  };
}

export interface ExamAssignedStudentDto {
  id: string;
  examId: string;
  studentId: string;
  paperSetId?: string | null;
  seatNumber?: string | null;
  status: string;
  assignedAt: string;
  student: {
    id: string;
    admissionNo: string;
    rollNo?: string | null;
    firstName: string;
    lastName: string;
    photoUrl?: string | null;
    recordType?: "REGULAR" | "EXAM_CANDIDATE";
    expoCampaign?: string | null;
    externalSchoolName?: string | null;
    section?: {
      id: string;
      name: string;
      class?: { id: string; name: string } | null;
    } | null;
  };
  paperSet?: { id: string; setCode: string; title: string } | null;
  omrSheets?: Array<{
    id: string;
    paperSetCode: string;
    generationNumber: number;
    tokenHint: string;
    status: string;
    createdAt: string;
  }>;
}

export interface ExamEligibleStudentDto {
  id: string;
  firstName: string;
  lastName: string;
  rollNo?: string | null;
  admissionNo: string;
  recordType?: "REGULAR" | "EXAM_CANDIDATE";
  expoCampaign?: string | null;
  externalSchoolName?: string | null;
  section?: {
    id: string;
    name: string;
    class?: { id: string; name: string } | null;
  } | null;
}

export interface ExpoCandidateImportResponse {
  success: boolean;
  recordType?: "REGULAR" | "EXAM_CANDIDATE";
  importedCount: number;
  skippedCount: number;
  assignedToExamCount: number;
  examTitle: string | null;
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

export interface OmrConfigExamOption {
  id: string;
  title: string;
  paperCode?: string | null;
  status: ExamStatus;
  examDate?: string | null;
  classId: string;
  sectionId?: string | null;
  academicSession?: { id: string; name: string };
  class?: { id: string; name: string };
  section?: { id: string; name: string } | null;
  subject?: { id: string; name: string; code: string };
  paperSets: Array<{ id: string; setCode: string; title: string }>;
  _count?: {
    examQuestions?: number;
    studentExams?: number;
    omrSheets?: number;
  };
}

export interface OmrConfigResponse {
  school: ExamSchoolContext["school"] | null;
  templates: OmrTemplateDto[];
  exams: OmrConfigExamOption[];
  selectedExam:
    | (OmrConfigExamOption & {
        class?: {
          id: string;
          name: string;
          sections: Array<{ id: string; name: string }>;
        };
        questionCount: number;
        assignedCount: number;
        activeSheetCount: number;
        eligibleClassStudentsCount: number;
        jobs: OmrGenerationJobDto[];
        paperSets: PaperSetDto[];
      })
    | null;
}

export type OmrScanJobStatus =
  | "QUEUED"
  | "PROCESSING"
  | "NEEDS_REVIEW"
  | "COMPLETED"
  | "PARTIAL_FAILED"
  | "FAILED";

export type OmrScanPageStatus =
  | "PENDING"
  | "ALIGNED"
  | "QR_INVALID"
  | "MARKER_FAILED"
  | "PROCESSED"
  | "REJECTED";

export type OmrResponseStatus =
  | "DETECTED"
  | "BLANK"
  | "MULTIPLE_MARKS"
  | "AMBIGUOUS"
  | "LOW_CONFIDENCE"
  | "INVALID_SHEET";

export interface OmrCalibrationConfig {
  filledThreshold: number;
  emptyThreshold: number;
  ambiguousMinThreshold: number;
  minMarkerConfidence: number;
  minQrConfidence: number;
  renderDpi: number;
}

export interface OmrScanCorrectionDto {
  id: string;
  previousOption?: string | null;
  correctedOption?: string | null;
  previousStatus: OmrResponseStatus;
  correctedByUserId: string;
  correctedByName?: string | null;
  reason: string;
  createdAt: string;
}

export interface OmrScanResponseDto {
  id: string;
  scanPageId: string;
  printedQuestionNumber: number;
  baseQuestionNumber?: number | null;
  examQuestionId?: string | null;
  detectedOption?: string | null;
  detectionStatus: OmrResponseStatus;
  confidenceScore: number;
  fillRatios: Record<string, number>;
  omrPageNumber: number;
  needsReview: boolean;
  finalOption?: string | null;
  isManuallyCorrected: boolean;
  correctedByUserId?: string | null;
  correctedAt?: string | null;
  correctionReason?: string | null;
  corrections?: OmrScanCorrectionDto[];
}

export interface OmrScanPageDto {
  id: string;
  scanJobId: string;
  omrSheetId?: string | null;
  studentExamId?: string | null;
  studentId?: string | null;
  pageIndex: number;
  detectedOmrPage?: number | null;
  paperSetCode?: string | null;
  status: OmrScanPageStatus;
  qrDetected: boolean;
  qrConfidence?: number | null;
  qrStatus?: string | null;
  alignmentConfidence?: number | null;
  markerDetails?: Record<string, unknown> | null;
  diagnostics?: Record<string, unknown> | null;
  student?: {
    id: string;
    firstName: string;
    lastName: string;
    rollNo?: string | null;
    admissionNo: string;
    section?: { name: string } | null;
  } | null;
  omrSheet?: {
    id: string;
    paperSetCode: string;
    generationNumber: number;
    templateCode: string;
    templateVersion: string;
    tokenHint?: string;
  } | null;
  _count?: {
    responses?: number;
  };
}

export interface OmrScanJobDto {
  id: string;
  examId: string;
  classId?: string | null;
  dutyId?: string | null;
  assignedClass?: string | null;
  uploadedByName?: string;
  uploadedByEmail?: string | null;
  originalFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  status: OmrScanJobStatus;
  totalPages: number;
  processedPages: number;
  flaggedPages: number;
  failedPages: number;
  workerVersion: string;
  calibrationConfig: OmrCalibrationConfig;
  errorSummary?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
  exam?: {
    id: string;
    title: string;
    paperCode?: string | null;
    class?: { name: string };
    subject?: { name: string; code: string };
  };
  pages?: OmrScanPageDto[];
}

export type EvaluationLifecycleStatus =
  | "SCAN_COMPLETED"
  | "NEEDS_REVIEW"
  | "READY_FOR_EVALUATION"
  | "EVALUATION_PROCESSING"
  | "EVALUATED"
  | "RESULT_REVIEW"
  | "APPROVED"
  | "PUBLISHED"
  | "FAILED";

export type QuestionEvaluationOutcome =
  | "CORRECT"
  | "INCORRECT"
  | "UNANSWERED"
  | "PARTIAL"
  | "PENDING_SUBJECTIVE"
  | "BONUS"
  | "EXCLUDED_OPTIONAL";

export interface SectionScoreSummaryDto {
  sectionId: string;
  code: string;
  title: string;
  maxMarks: number;
  obtainedMarks: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  partialCount: number;
  bonusCount: number;
  excludedOptionalCount: number;
  pendingSubjectiveCount: number;
}

export interface StudentExamResultDto {
  id: string;
  examId: string;
  examEvaluationId: string;
  studentExamId: string;
  studentId: string;
  paperSetCode?: string | null;
  answerKeyVersion: number;
  evaluationVersion: number;
  status: EvaluationLifecycleStatus;
  totalMarks: number;
  maxMarks: number;
  obtainedMarks: number;
  percentage: number;
  grade?: string | null;
  isPassed: boolean;
  passingMarks: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  partialCount: number;
  bonusCount: number;
  excludedOptionalCount: number;
  pendingSubjectiveCount: number;
  sectionScores: SectionScoreSummaryDto[];
  isApproved: boolean;
  isPublished: boolean;
  isLatestPublished: boolean;
  publishedAt?: string | null;
  student?: {
    id: string;
    firstName: string;
    lastName: string;
    admissionNo: string;
    rollNo?: string | null;
    section?: { name: string } | null;
  };
  paperSet?: { id: string; setCode: string } | null;
}

export interface PendingSubjectiveItemDto {
  id: string;
  studentExamResultId: string;
  examQuestionId: string;
  printedQuestionNumber: number;
  baseQuestionNumber: number;
  questionType: QuestionType;
  studentResponseRaw?: string | null;
  maxMarks: number;
  marksAwarded: number;
  rubricUsed?: string | null;
  feedback?: string | null;
  graderName?: string | null;
  gradedAt?: string | null;
  examQuestion?: {
    id: string;
    questionNumber: number;
    marks: number;
    snapshotPrompt?: string | null;
    markingRubric?: string | null;
    question?: {
      id: string;
      prompt: string;
      questionType: QuestionType;
      markingRubric?: string | null;
    };
  };
  studentExamResult?: {
    id: string;
    student?: {
      id: string;
      firstName: string;
      lastName: string;
      admissionNo: string;
      rollNo?: string | null;
    };
  };
}

export interface ExamAnalyticsDto {
  totalStudents: number;
  evaluatedStudents: number;
  averageMarks: number;
  highestMarks: number;
  lowestMarks: number;
  passedCount: number;
  failedCount: number;
  passPercentage: number;
  failPercentage: number;
  distribution: Array<{ bucket: string; count: number }>;
  sectionSummary: Array<{
    sectionId: string;
    code: string;
    title: string;
    averageObtained: number;
    averageMax: number;
    averagePercentage: number;
  }>;
  questionAnalysis: Array<{
    examQuestionId: string;
    questionNumber: number;
    questionType: string;
    attempts: number;
    correct: number;
    incorrect: number;
    unanswered: number;
    partial: number;
    accuracyPercent: number;
    incorrectRatePercent: number;
    difficultyTag: "EASY" | "MODERATE" | "HARD";
    frequentlyIncorrect: boolean;
  }>;
  frequentlyIncorrectQuestions: Array<{
    examQuestionId: string;
    questionNumber: number;
    questionType: string;
    incorrectRatePercent: number;
  }>;
}

export interface ExamEvaluationDto {
  id: string;
  examId: string;
  version: number;
  status: EvaluationLifecycleStatus;
  answerKeyVersion: number;
  totalStudents: number;
  readyCount: number;
  evaluatedCount: number;
  failedCount: number;
  pendingReviewCount: number;
  pendingSubjectiveCount: number;
  approvedByName?: string | null;
  approvedAt?: string | null;
  publishedAt?: string | null;
  createdAt: string;
  studentResults?: StudentExamResultDto[];
  analyticsSnapshot?: ExamAnalyticsDto | null;
}

export interface ExamEvaluationOverviewDto {
  exam: {
    id: string;
    title: string;
    paperCode?: string | null;
    status: ExamStatus;
    maxMarks: number;
    passingMarks: number;
    negativeMarkingEnabled: boolean;
    defaultNegativeMarks: number;
    isAnswerKeyFrozen: boolean;
    subject?: { id: string; name: string; code: string };
    class?: { id: string; name: string };
    academicSession?: { id: string; name: string };
  };
  frozenAnswerKeySummary: {
    id: string;
    version: number;
    frozenAt?: string | null;
    entryCount: number;
  } | null;
  readinessSummary: {
    totalAssigned: number;
    readyCount: number;
    needsReviewCount: number;
    pendingScanCount: number;
    absentCount: number;
    scanJobCount: number;
  };
  studentReadiness: Array<{
    studentExamId: string;
    student: {
      id: string;
      firstName: string;
      lastName: string;
      admissionNo: string;
      rollNo?: string | null;
      section?: { id: string; name: string } | null;
    };
    paperSetCode: string;
    readiness: "READY_FOR_EVALUATION" | "NEEDS_REVIEW" | "PENDING_SCAN" | "ABSENT";
    needsReviewResponses: number;
    scanPageCount: number;
  }>;
  evaluations: ExamEvaluationDto[];
  latestEvaluation: ExamEvaluationDto | null;
  pendingSubjectiveItems: PendingSubjectiveItemDto[];
  publications: Array<{
    id: string;
    version: number;
    publishedByName?: string | null;
    approvedByName?: string | null;
    publishedAt: string;
    notes?: string | null;
    studentCount: number;
    passedCount: number;
    averageMarks: number;
    highestMarks: number;
    lowestMarks: number;
    isActive: boolean;
  }>;
  revisions: Array<{
    id: string;
    previousVersion: number;
    newVersion: number;
    reason: string;
    requestedByName?: string | null;
    approvedByName?: string | null;
    createdAt: string;
  }>;
}

export interface StudentPublishedResultDto {
  id: string;
  examId: string;
  studentId: string;
  paperSetCode?: string | null;
  evaluationVersion: number;
  totalMarks: number;
  maxMarks: number;
  obtainedMarks: number;
  percentage: number;
  grade?: string | null;
  isPassed: boolean;
  passingMarks: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  partialCount: number;
  bonusCount: number;
  sectionScores: SectionScoreSummaryDto[];
  publishedAt?: string | null;
  student?: {
    id: string;
    firstName: string;
    lastName: string;
    admissionNo: string;
    rollNo?: string | null;
    section?: { name: string } | null;
  };
  exam: {
    id: string;
    title: string;
    examType: ExamType;
    examDate?: string | null;
    subject: { name: string; code: string };
    class: { name: string };
    academicSession: { name: string };
  };
  questionEvaluations?: Array<{
    id: string;
    printedQuestionNumber: number;
    questionType: QuestionType;
    studentResponseRaw?: string | null;
    outcome: QuestionEvaluationOutcome;
    maxMarks: number;
    marksAwarded: number;
    feedback?: string | null;
  }>;
}

export interface OmrHubExamOption {
  id: string;
  title: string;
  paperCode?: string | null;
  status: ExamStatus;
  examDate?: string | null;
  classId: string;
  maxMarks?: number;
  passingMarks?: number;
  class?: { id: string; name: string } | null;
  subject?: { id: string; name: string; code: string } | null;
}

export interface OmrHubTeacherDto {
  dutyId: string;
  teacherId: string;
  teacherName: string;
  teacherEmail: string;
  status: string;
  uploadedCount: number;
  scanCount: number;
  lastUploadedAt?: string | null;
}

export interface OmrHubSchoolStatDto {
  schoolName: string;
  totalCount: number;
  uploadedCount: number;
  pendingCount: number;
  boysCount: number;
  girlsCount: number;
  otherCount?: number;
}

export interface OmrHubStudentDto {
  id: string;
  name: string;
  admissionNo: string;
  rollNo?: string | null;
  gender: "BOY" | "GIRL" | "OTHER";
  rawGender?: string;
  schoolName: string;
  externalSchoolName?: string | null;
  sectionName: string;
  classId: string;
  className: string;
  paperSetCode?: string | null;
  recordType?: string;
  uploaded: boolean;
}

export interface OmrHubMissingStudentDto {
  id: string;
  name: string;
  admissionNo: string;
  rollNo?: string | null;
  gender: "BOY" | "GIRL" | "OTHER";
  schoolName: string;
  sectionName: string;
}

export interface OmrHubScanSummaryDto {
  id: string;
  originalFileName: string;
  status: OmrScanJobStatus;
  totalPages: number;
  processedPages: number;
  flaggedPages: number;
  failedPages: number;
  uploadedByName: string;
  uploadedByEmail?: string | null;
  createdAt: string;
  completedAt?: string | null;
}

export interface OmrHubClassSummaryDto {
  classId: string;
  className: string;
  teachers: OmrHubTeacherDto[];
  totalStudents: number;
  uploadedStudents: number;
  pendingStudents: number;
  flaggedPages: number;
  failedPages: number;
  boysTotal: number;
  girlsTotal: number;
  otherTotal: number;
  boysUploaded: number;
  girlsUploaded: number;
  otherUploaded: number;
  schools: OmrHubSchoolStatDto[];
  missingStudents: OmrHubMissingStudentDto[];
  students?: OmrHubStudentDto[];
  scans: OmrHubScanSummaryDto[];
  evaluation: {
    evaluatedCount: number;
    passedCount: number;
    avgPercentage: number;
    latestVersion: number | null;
    status: "PUBLISHED" | "READY" | "PENDING";
  };
}

export interface OmrCentralHubResponseDto {
  exams: OmrHubExamOption[];
  selectedExam: OmrHubExamOption | null;
  totals: {
    totalClasses: number;
    totalStudents: number;
    uploadedStudents: number;
    pendingStudents: number;
    flaggedPages: number;
    boysTotal: number;
    girlsTotal: number;
    otherTotal: number;
    boysUploaded: number;
    girlsUploaded: number;
    otherUploaded?: number;
    schoolCount: number;
  };
  schools: OmrHubSchoolStatDto[];
  classes: OmrHubClassSummaryDto[];
}

