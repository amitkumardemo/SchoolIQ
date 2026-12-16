import type { BulkImportStudentRowPayload } from "@/services/admissionsApiService";
import {
  isLegacyXlsBinary,
  isZipWorkbookBuffer,
  parseXlsxBufferToTsv,
} from "@/lib/xlsxReader";

export interface ParsedStudentRow extends BulkImportStudentRowPayload {
  externalSchoolName?: string;
}

const HEADER_ALIAS_MAP: Record<string, keyof ParsedStudentRow> = {
  studentname: "studentName",
  studentfullname: "studentName",
  nameofstudent: "studentName",
  fullname: "studentName",
  name: "studentName",
  candidate: "studentName",
  candidatename: "studentName",
  firstname: "firstName",
  lastname: "lastName",
  class: "className",
  classname: "className",
  classcourse: "className",
  classgrade: "className",
  gradeclass: "className",
  grade: "className",
  standard: "className",
  section: "sectionName",
  sectionname: "sectionName",
  sec: "sectionName",
  fathername: "fatherName",
  fathersname: "fatherName",
  father: "fatherName",
  guardianname: "fatherName",
  guardian: "fatherName",
  parentname: "fatherName",
  mothername: "motherName",
  mothersname: "motherName",
  mother: "motherName",
  mobile: "guardianMobile",
  mobileno: "guardianMobile",
  mobilenumber: "guardianMobile",
  phone: "guardianMobile",
  phoneno: "guardianMobile",
  phonenumber: "guardianMobile",
  contact: "guardianMobile",
  contactno: "guardianMobile",
  contactnumber: "guardianMobile",
  whatsapp: "guardianMobile",
  whatsappno: "guardianMobile",
  parentmobile: "guardianMobile",
  guardianmobile: "guardianMobile",
  fathermobile: "guardianMobile",
  email: "guardianEmail",
  emailid: "guardianEmail",
  guardianemail: "guardianEmail",
  parentemail: "guardianEmail",
  fatheremail: "guardianEmail",
  admissionno: "admissionNo",
  admno: "admissionNo",
  admissionnumber: "admissionNo",
  admissionid: "admissionNo",
  regno: "admissionNo",
  registrationno: "admissionNo",
  registrationnumber: "admissionNo",
  rollno: "rollNo",
  roll: "rollNo",
  rollnumber: "rollNo",
  gender: "gender",
  sex: "gender",
  mf: "gender",
  boygirl: "gender",
  dob: "dateOfBirth",
  dateofbirth: "dateOfBirth",
  birthdate: "dateOfBirth",
  house: "houseName",
  housename: "houseName",
  category: "category",
  school: "externalSchoolName",
  schoolname: "externalSchoolName",
  externalschool: "externalSchoolName",
  externalschoolname: "externalSchoolName",
  fromschool: "externalSchoolName",
  schoolcollege: "externalSchoolName",
  schoolacademy: "externalSchoolName",
  schoolinstitution: "externalSchoolName",
  institution: "externalSchoolName",
  institutename: "externalSchoolName",
  college: "externalSchoolName",
  academy: "externalSchoolName",
  coaching: "externalSchoolName",
  vidyalaya: "externalSchoolName",
  org: "externalSchoolName",
  organization: "externalSchoolName",
  center: "externalSchoolName",
  centre: "externalSchoolName",
  centername: "externalSchoolName",
  centrename: "externalSchoolName",
};

export const STUDENT_IMPORT_FIELD_OPTIONS: Array<{
  value: "" | keyof ParsedStudentRow;
  label: string;
}> = [
  { value: "", label: "Ignore Column" },
  { value: "studentName", label: "Student Name" },
  { value: "firstName", label: "First Name" },
  { value: "lastName", label: "Last Name" },
  { value: "className", label: "Class" },
  { value: "sectionName", label: "Section" },
  { value: "externalSchoolName", label: "Participating / External School" },
  { value: "gender", label: "Gender (Boy/Girl)" },
  { value: "rollNo", label: "Roll No" },
  { value: "admissionNo", label: "Admission / Reg No" },
  { value: "fatherName", label: "Father / Guardian Name" },
  { value: "motherName", label: "Mother Name" },
  { value: "guardianMobile", label: "Mobile / Phone" },
  { value: "guardianEmail", label: "Email" },
  { value: "dateOfBirth", label: "Date of Birth" },
  { value: "houseName", label: "House" },
  { value: "category", label: "Category" },
];

function normalizeHeaderKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function parseDelimitedLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseTabularStudentsText(
  rawText: string,
  columnOverrides?: Record<number, keyof ParsedStudentRow | "IGNORE" | "">
): {
  headers: string[];
  mappedFields: Array<keyof ParsedStudentRow | null>;
  rows: ParsedStudentRow[];
} {
  const clean = rawText.replace(/^\uFEFF/, "").trim();
  if (!clean) return { headers: [], mappedFields: [], rows: [] };

  const lines = clean
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0);
  if (lines.length < 2) return { headers: [], mappedFields: [], rows: [] };

  // Find actual header row across top 5 non-empty lines (handles templates with title banner in row 1)
  let headerRowIdx = 0;
  let bestScore = -1;
  let bestDelimiter = ",";
  let bestHeaders: string[] = [];

  for (let idx = 0; idx < Math.min(5, lines.length - 1); idx += 1) {
    const candidateLine = lines[idx];
    const delim = candidateLine.includes("\t") ? "\t" : ",";
    const cols = parseDelimitedLine(candidateLine, delim);
    const score = cols.reduce(
      (acc, h) => acc + (HEADER_ALIAS_MAP[normalizeHeaderKey(h)] ? 1 : 0),
      0
    );
    if (score > bestScore) {
      bestScore = score;
      headerRowIdx = idx;
      bestDelimiter = delim;
      bestHeaders = cols;
    }
  }

  const rawHeaders = bestHeaders;
  const mappedFields: Array<keyof ParsedStudentRow | null> = rawHeaders.map((h, idx) => {
    if (columnOverrides && Object.prototype.hasOwnProperty.call(columnOverrides, idx)) {
      const ov = columnOverrides[idx];
      if (!ov || ov === "IGNORE") return null;
      return ov;
    }
    return HEADER_ALIAS_MAP[normalizeHeaderKey(h)] || null;
  });

  const rows: ParsedStudentRow[] = [];
  for (let i = headerRowIdx + 1; i < lines.length; i += 1) {
    const values = parseDelimitedLine(lines[i], bestDelimiter);
    if (values.every((v) => !v)) continue;

    const entry: ParsedStudentRow = {};
    mappedFields.forEach((field, colIdx) => {
      if (!field) return;
      const val = (values[colIdx] || "").trim();
      if (val) {
        entry[field] = val;
      }
    });

    if (!entry.studentName && (entry.firstName || entry.lastName)) {
      entry.studentName = `${entry.firstName || ""} ${entry.lastName || ""}`.trim();
    }
    rows.push(entry);
  }

  return { headers: rawHeaders, mappedFields, rows };
}

export function normalizePreviewGenderBucket(
  raw?: string | null
): "BOY" | "GIRL" | "UNSPECIFIED" {
  const g = String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z]/g, "");
  if (!g) return "UNSPECIFIED";
  if (["F", "FEMALE", "GIRL", "GIRLS", "G", "MS", "MRS", "MISS", "WOMAN"].includes(g)) {
    return "GIRL";
  }
  if (["M", "MALE", "BOY", "BOYS", "B", "MR", "MAN"].includes(g)) {
    return "BOY";
  }
  return "UNSPECIFIED";
}

export async function readSpreadsheetFileToTabularText(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const lower = file.name.toLowerCase();

  if (isLegacyXlsBinary(buffer)) {
    throw new Error(
      "Legacy binary .xls files are not supported. Please Save As .xlsx or .csv in Excel and upload again."
    );
  }

  if (lower.endsWith(".xlsx") || lower.endsWith(".xlsm") || isZipWorkbookBuffer(buffer)) {
    const tsvText = await parseXlsxBufferToTsv(buffer);
    if (!tsvText.trim()) {
      throw new Error(
        "No non-empty student rows found in the first worksheet of this Excel file."
      );
    }
    return tsvText;
  }

  return new TextDecoder("utf-8").decode(buffer);
}

