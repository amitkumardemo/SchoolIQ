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
  fathermobile: "fatherPhone",
  fatherphone: "fatherPhone",
  mothermobile: "motherPhone",
  motherphone: "motherPhone",
  email: "guardianEmail",
  emailid: "guardianEmail",
  guardianemail: "guardianEmail",
  parentemail: "guardianEmail",
  fatheremail: "fatherEmail",
  motheremail: "motherEmail",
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
  admissiondate: "admissionDate",
  admdate: "admissionDate",
  dateofadmission: "admissionDate",
  measurementdate: "measurementDate",
  house: "houseName",
  housename: "houseName",
  category: "category",
  caste: "caste",
  religion: "religion",
  bloodgroup: "bloodGroup",
  aadharnumber: "aadhaarNo",
  aadhaarnumber: "aadhaarNo",
  aadhaarno: "aadhaarNo",
  aadharno: "aadhaarNo",
  aadhaar: "aadhaarNo",
  aadhar: "aadhaarNo",
  pennumber: "penNo",
  penno: "penNo",
  pen: "penNo",
  weight: "weightKg",
  weightkg: "weightKg",
  height: "heightCm",
  heightcm: "heightCm",
  routelist: "routeList",
  route: "routeList",
  routeno: "routeList",
  pickuppoint: "pickupPoint",
  pickup: "pickupPoint",
  stopname: "pickupPoint",
  address: "address",
  residentialaddress: "address",
  presentaddress: "address",
  discountamt: "discountAmt",
  discountamount: "discountAmt",
  discount: "discountAmt",
  rtestatus: "rteStatus",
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
  { value: "rollNo", label: "Roll No" },
  { value: "admissionNo", label: "Admission / Reg No" },
  { value: "gender", label: "Gender (Male/Female)" },
  { value: "dateOfBirth", label: "Date of Birth (DOB)" },
  { value: "guardianMobile", label: "Mobile / Phone" },
  { value: "guardianEmail", label: "Student Email" },
  { value: "fatherName", label: "Father / Guardian Name" },
  { value: "fatherPhone", label: "Father Phone" },
  { value: "fatherEmail", label: "Father Email" },
  { value: "motherName", label: "Mother Name" },
  { value: "motherPhone", label: "Mother Phone" },
  { value: "motherEmail", label: "Mother Email" },
  { value: "caste", label: "Caste" },
  { value: "category", label: "Category" },
  { value: "religion", label: "Religion" },
  { value: "bloodGroup", label: "Blood Group" },
  { value: "admissionDate", label: "Admission Date" },
  { value: "measurementDate", label: "Measurement Date" },
  { value: "weightKg", label: "Weight (kg)" },
  { value: "heightCm", label: "Height (cm)" },
  { value: "houseName", label: "House" },
  { value: "routeList", label: "Route List" },
  { value: "pickupPoint", label: "Pickup Point" },
  { value: "address", label: "Address" },
  { value: "discountAmt", label: "Discount Amount" },
  { value: "aadhaarNo", label: "Aadhaar Number" },
  { value: "penNo", label: "PEN Number" },
  { value: "rteStatus", label: "RTE Status" },
  { value: "externalSchoolName", label: "External / Participating School" },
];

function normalizeHeaderKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function normalizeClassLabel(raw: string): string {
  const clean = raw.replace(/\s+/g, " ").trim();
  // Normalize "3 rd" -> "3rd", "11 th" -> "11th", "1 st" -> "1st", "2 nd" -> "2nd"
  return clean.replace(/^(\d+)\s+(st|nd|rd|th)$/i, (_, num, suf) => `${num}${suf.toLowerCase()}`);
}

/**
 * Smart date normalizer for spreadsheets (fixes `0017-12-31` -> `2017-12-31` and resolves M/D/YYYY vs D/M/YYYY).
 */
export function normalizeSpreadsheetDate(raw: string, preferMDY: boolean): string {
  const v = raw.trim();
  if (!v) return "";
  if (/^00\d{2}-\d{2}-\d{2}$/.test(v)) {
    return `20${v.slice(2)}`;
  }
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
  if (iso) {
    return `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`;
  }
  const slash = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(v);
  if (slash) {
    const a = Number(slash[1]);
    const b = Number(slash[2]);
    const year = Number(slash[3]);
    let month: number;
    let day: number;
    if (a > 12 && b <= 12) {
      day = a;
      month = b;
    } else if (b > 12 && a <= 12) {
      month = a;
      day = b;
    } else if (preferMDY) {
      month = a;
      day = b;
    } else {
      day = a;
      month = b;
    }
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }
  return v;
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

  // Auto-detect whether slash dates in this sheet are M/D/YYYY (US Excel format) vs D/M/YYYY
  const parsedValueLines: string[][] = [];
  let seenSecondOver12 = false;
  let seenFirstOver12 = false;
  const dateFieldIndices = mappedFields
    .map((f, i) =>
      f === "dateOfBirth" || f === "admissionDate" || f === "measurementDate" ? i : -1
    )
    .filter((i) => i >= 0);

  for (let i = headerRowIdx + 1; i < lines.length; i += 1) {
    const values = parseDelimitedLine(lines[i], bestDelimiter);
    if (values.every((v) => !v)) continue;
    parsedValueLines.push(values);
    for (const dIdx of dateFieldIndices) {
      const m = /^(\d{1,2})[/-](\d{1,2})[/-]\d{4}$/.exec((values[dIdx] || "").trim());
      if (m) {
        if (Number(m[2]) > 12) seenSecondOver12 = true;
        if (Number(m[1]) > 12) seenFirstOver12 = true;
      }
    }
  }
  const preferMDY = seenSecondOver12 && !seenFirstOver12;

  const rows: ParsedStudentRow[] = [];
  for (const values of parsedValueLines) {
    const entry: ParsedStudentRow = {};
    mappedFields.forEach((field, colIdx) => {
      if (!field) return;
      const val = (values[colIdx] || "").replace(/\s+/g, " ").trim();
      if (!val) return;
      if (field === "className") {
        entry[field] = normalizeClassLabel(val);
      } else if (field === "dateOfBirth" || field === "admissionDate" || field === "measurementDate") {
        entry[field] = normalizeSpreadsheetDate(val, preferMDY);
      } else if (field === "caste") {
        entry[field] = val.replace(/\s+/g, "");
      } else {
        entry[field] = val;
      }
    });

    // If firstName is empty or has multi-word name and lastName is provided separately, handle cleanly
    if (!entry.studentName && (entry.firstName || entry.lastName)) {
      entry.studentName = `${entry.firstName || ""} ${entry.lastName || ""}`.trim();
    }
    if (!entry.guardianMobile && entry.fatherPhone) {
      entry.guardianMobile = entry.fatherPhone;
    } else if (!entry.guardianMobile && entry.motherPhone) {
      entry.guardianMobile = entry.motherPhone;
    }
    if (!entry.guardianEmail && entry.fatherEmail) {
      entry.guardianEmail = entry.fatherEmail;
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
