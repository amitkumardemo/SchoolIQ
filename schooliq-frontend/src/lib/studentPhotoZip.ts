/**
 * Browser-side zero-dependency ZIP photo extractor & smart Student auto-matcher.
 * Extracts .jpg, .jpeg, .png, .webp images from uploaded ZIP archives or image selections.
 */

export interface ExtractedPhotoCandidate {
  id: string;
  fileName: string;
  relativePath: string;
  folderHint: string;
  mimeType: string;
  sizeBytes: number;
  file: File;
  previewUrl: string;
}

export interface StudentMatchTarget {
  id: string;
  admissionNo: string;
  rollNo: string | null;
  name: string;
  className: string;
  sectionName: string;
  photoUrl?: string | null;
}

export type PhotoMatchMethod =
  | "ADM_NO"
  | "ROLL_NO"
  | "NAME_CLASS"
  | "NAME"
  | "MANUAL"
  | "AMBIGUOUS"
  | "UNMATCHED";

export interface MatchedPhotoItem extends ExtractedPhotoCandidate {
  studentId: string | null;
  matchMethod: PhotoMatchMethod;
  candidateIds: string[];
}

const ZIP_EOCD_SIG = 0x06054b50;
const ZIP_CD_SIG = 0x02014b50;
const ZIP_LOCAL_SIG = 0x04034b50;

const IMAGE_MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

function readUint16LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function readUint32LE(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

function findEocdOffset(bytes: Uint8Array): number {
  const minOffset = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= minOffset; i -= 1) {
    if (readUint32LE(bytes, i) === ZIP_EOCD_SIG) return i;
  }
  return -1;
}

export function isZipFileBuffer(buffer: ArrayBuffer): boolean {
  const b = new Uint8Array(buffer, 0, Math.min(2, buffer.byteLength));
  return b.length >= 2 && b[0] === 0x50 && b[1] === 0x4b;
}

function resolveImageExtAndMime(fileName: string): { ext: string; mimeType: string } | null {
  const clean = fileName.trim();
  const base = clean.split("/").pop() || clean;
  if (!base || base.startsWith(".") || base.startsWith("._")) return null;
  if (clean.includes("__MACOSX/")) return null;
  const dot = base.lastIndexOf(".");
  if (dot < 0) return null;
  const ext = base.slice(dot + 1).toLowerCase();
  const mimeType = IMAGE_MIME_BY_EXT[ext];
  if (!mimeType) return null;
  return { ext, mimeType };
}

export async function extractImagesFromZipFile(
  zipFile: File
): Promise<ExtractedPhotoCandidate[]> {
  const buffer = await zipFile.arrayBuffer();
  if (!isZipFileBuffer(buffer)) {
    throw new Error(`"${zipFile.name}" valid ZIP archive nahi hai.`);
  }

  const bytes = new Uint8Array(buffer);
  const eocdOffset = findEocdOffset(bytes);
  if (eocdOffset < 0) {
    throw new Error("Invalid ZIP file: central directory nahi mili.");
  }

  const totalEntries = readUint16LE(bytes, eocdOffset + 10);
  const cdOffset = readUint32LE(bytes, eocdOffset + 16);
  const utf8Decoder = new TextDecoder("utf-8");

  const results: ExtractedPhotoCandidate[] = [];
  let cursor = cdOffset;

  for (let idx = 0; idx < totalEntries && cursor + 46 <= bytes.length; idx += 1) {
    if (readUint32LE(bytes, cursor) !== ZIP_CD_SIG) break;

    const gpFlag = readUint16LE(bytes, cursor + 8);
    const compressionMethod = readUint16LE(bytes, cursor + 10);
    const compressedSize = readUint32LE(bytes, cursor + 20);
    const nameLen = readUint16LE(bytes, cursor + 28);
    const extraLen = readUint16LE(bytes, cursor + 30);
    const commentLen = readUint16LE(bytes, cursor + 32);
    const localHeaderOffset = readUint32LE(bytes, cursor + 42);

    const rawName = bytes.subarray(cursor + 46, cursor + 46 + nameLen);
    const relativePath =
      (gpFlag & 0x0800) !== 0
        ? utf8Decoder.decode(rawName)
        : utf8Decoder.decode(rawName);
    cursor += 46 + nameLen + extraLen + commentLen;

    // Skip folders & non-images
    if (relativePath.endsWith("/")) continue;
    const imgInfo = resolveImageExtAndMime(relativePath);
    if (!imgInfo) continue;

    if (
      localHeaderOffset + 30 > bytes.length ||
      readUint32LE(bytes, localHeaderOffset) !== ZIP_LOCAL_SIG
    ) {
      continue;
    }

    const localNameLen = readUint16LE(bytes, localHeaderOffset + 26);
    const localExtraLen = readUint16LE(bytes, localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const compressedPayload = bytes.slice(dataStart, dataStart + compressedSize);

    let rawImageBytes: Uint8Array;
    if (compressionMethod === 0) {
      rawImageBytes = compressedPayload;
    } else if (compressionMethod === 8) {
      const stream = new Blob([compressedPayload.buffer as ArrayBuffer])
        .stream()
        .pipeThrough(new DecompressionStream("deflate-raw"));
      const decompressedBuf = await new Response(stream).arrayBuffer();
      rawImageBytes = new Uint8Array(decompressedBuf);
    } else {
      continue;
    }

    const parts = relativePath.split("/").filter(Boolean);
    const fileName = parts[parts.length - 1] || relativePath;
    const folderHint = parts.length > 1 ? parts.slice(0, -1).join(" / ") : "";
    const blob = new Blob([rawImageBytes.buffer as ArrayBuffer], { type: imgInfo.mimeType });
    const file = new File([blob], fileName, { type: imgInfo.mimeType });
    const previewUrl = URL.createObjectURL(blob);

    results.push({
      id: `${relativePath}-${idx}-${rawImageBytes.length}`,
      fileName,
      relativePath,
      folderHint,
      mimeType: imgInfo.mimeType,
      sizeBytes: file.size,
      file,
      previewUrl,
    });
  }

  return results;
}

export function extractImagesFromFileList(files: File[]): ExtractedPhotoCandidate[] {
  const results: ExtractedPhotoCandidate[] = [];
  files.forEach((file, idx) => {
    const rel =
      (file as File & { webkitRelativePath?: string }).webkitRelativePath ||
      file.name;
    const imgInfo = resolveImageExtAndMime(rel);
    if (!imgInfo) return;
    const parts = rel.split("/").filter(Boolean);
    const fileName = parts[parts.length - 1] || file.name;
    const folderHint = parts.length > 1 ? parts.slice(0, -1).join(" / ") : "";
    const typedFile =
      file.type === imgInfo.mimeType
        ? file
        : new File([file], fileName, { type: imgInfo.mimeType });
    results.push({
      id: `${rel}-${idx}-${file.size}`,
      fileName,
      relativePath: rel,
      folderHint,
      mimeType: imgInfo.mimeType,
      sizeBytes: typedFile.size,
      file: typedFile,
      previewUrl: URL.createObjectURL(typedFile),
    });
  });
  return results;
}

function normalizeToken(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");
}

function stripExt(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  return dot > 0 ? fileName.slice(0, dot) : fileName;
}

function stripLeadingZerosIfDigits(token: string): string | null {
  if (!/^\d+$/.test(token)) return null;
  const stripped = token.replace(/^0+/, "");
  return stripped || "0";
}

function normalizeClassComparisonText(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/\b(?:CLASS|STD|STANDARD|GRADE)\b/g, " ")
    .replace(/(\d+)\s*(ST|ND|RD|TH)\b/g, "$1$2")
    .replace(/[^A-Z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchesClassAndSectionHint(
  folderHint: string,
  className: string,
  sectionName: string
): { classMatch: boolean; sectionMatch: boolean } {
  if (!folderHint.trim()) return { classMatch: false, sectionMatch: false };
  const hint = normalizeClassComparisonText(folderHint);
  const cls = normalizeClassComparisonText(className);
  const sec = normalizeClassComparisonText(sectionName);

  let classMatch = false;
  if (cls) {
    const clsDigits = cls.match(/^\d+/)?.[0];
    const hintTokens = hint.split(" ");
    classMatch =
      hint.includes(cls) ||
      (Boolean(clsDigits) && hintTokens.includes(clsDigits!));
  }

  const sectionMatch = Boolean(sec && hint.split(" ").includes(sec));
  return { classMatch, sectionMatch };
}

/**
 * Matches an extracted photo file to a SchoolIQ Student using:
 * 1) Admission No (`547.jpg`, `0547.jpg`, `ADM-2026-0547.jpg`, `547_HIMANSHI.jpg`, `ADM_547.jpg`, `HIMANSHI_547.jpg`)
 * 2) Roll No (`375A.jpg`, `Class Folder + Roll No`)
 * 3) Full Name + Folder Class/Section hint (`3rd/MARS/HIMANSHI.jpg`, `Class 3/MARS/HIMANSHI.jpg`)
 * 4) Unique Student Full Name (`HIMANSHI SANGWAN.jpg`)
 */
export function autoMatchPhotosToStudents(
  photos: ExtractedPhotoCandidate[],
  students: StudentMatchTarget[]
): MatchedPhotoItem[] {
  const byAdmNo = new Map<string, StudentMatchTarget>();
  const byAdmDigitsNoZero = new Map<string, StudentMatchTarget[]>();
  const byRollNo = new Map<string, StudentMatchTarget[]>();
  const byName = new Map<string, StudentMatchTarget[]>();

  for (const s of students) {
    const admKey = normalizeToken(s.admissionNo).replace(/[^A-Z0-9-]/g, "");
    if (admKey) {
      byAdmNo.set(admKey, s);
      const noZero = stripLeadingZerosIfDigits(admKey);
      if (noZero) {
        const arr = byAdmDigitsNoZero.get(noZero) || [];
        arr.push(s);
        byAdmDigitsNoZero.set(noZero, arr);
      }
    }

    if (s.rollNo) {
      const rKey = normalizeToken(s.rollNo).replace(/[^A-Z0-9]/g, "");
      if (rKey) {
        const list = byRollNo.get(rKey) || [];
        list.push(s);
        byRollNo.set(rKey, list);
      }
    }

    const nameKey = normalizeToken(s.name).replace(/[^A-Z0-9 ]/g, "").replace(/\s+/g, " ").trim();
    if (nameKey) {
      const list = byName.get(nameKey) || [];
      list.push(s);
      byName.set(nameKey, list);
    }
  }

  const lookupAdmCandidate = (rawToken: string): StudentMatchTarget | null => {
    const key = rawToken.replace(/[^A-Z0-9-]/g, "");
    if (!key) return null;
    if (byAdmNo.has(key)) return byAdmNo.get(key)!;
    const noZero = stripLeadingZerosIfDigits(key);
    if (noZero) {
      const hits = byAdmDigitsNoZero.get(noZero);
      if (hits && hits.length === 1) return hits[0];
    }
    return null;
  };

  return photos.map((photo) => {
    const stem = stripExt(photo.fileName).trim();
    const stemClean = normalizeToken(stem);
    const stemAlphaNum = stemClean.replace(/[^A-Z0-9-]/g, "");

    // 1. Exact Adm No match (`547.jpg`, `0547.jpg`, `ADM-2026-0547.jpg`)
    const exactAdm = stemAlphaNum ? lookupAdmCandidate(stemAlphaNum) : null;
    if (exactAdm) {
      return {
        ...photo,
        studentId: exactAdm.id,
        matchMethod: "ADM_NO",
        candidateIds: [exactAdm.id],
      };
    }

    // Check any separated token inside filename (`547_HIMANSHI.jpg`, `ADM_547.jpg`, `HIMANSHI_547.jpg`)
    const splitTokens = stemClean
      .split(/[\s_-]+/)
      .map((t) => t.replace(/[^A-Z0-9]/g, ""))
      .filter(Boolean);
    for (const tok of splitTokens) {
      if (tok.length < 2) continue;
      const tokHit = lookupAdmCandidate(tok);
      if (tokHit) {
        return {
          ...photo,
          studentId: tokHit.id,
          matchMethod: "ADM_NO",
          candidateIds: [tokHit.id],
        };
      }
    }

    // 2. Roll No match (`375A.jpg`, `0375.jpg`)
    const rollKey = stemClean.replace(/[^A-Z0-9]/g, "");
    const rollNoZero = stripLeadingZerosIfDigits(rollKey);
    const rollHits =
      (rollKey ? byRollNo.get(rollKey) : undefined) ||
      (rollNoZero ? byRollNo.get(rollNoZero) : undefined);

    if (rollHits && rollHits.length > 0) {
      if (rollHits.length === 1) {
        return {
          ...photo,
          studentId: rollHits[0].id,
          matchMethod: "ROLL_NO",
          candidateIds: [rollHits[0].id],
        };
      }
      // Disambiguate Roll No using folder path (`3rd/MARS/...`)
      const refined = rollHits.filter((s) => {
        const { classMatch, sectionMatch } = matchesClassAndSectionHint(
          photo.folderHint,
          s.className,
          s.sectionName
        );
        return classMatch || sectionMatch;
      });
      if (refined.length === 1) {
        return {
          ...photo,
          studentId: refined[0].id,
          matchMethod: "NAME_CLASS",
          candidateIds: [refined[0].id],
        };
      }
    }

    // 3. Student Name match (also handle underscores/hyphens and optional numeric prefix/suffix)
    const rawNameWords = stemClean
      .replace(/[_-]+/g, " ")
      .replace(/[^A-Z0-9 ]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const alphaNameWords = rawNameWords.replace(/\b\d+\b/g, " ").replace(/\s+/g, " ").trim();
    const nameHits =
      (rawNameWords ? byName.get(rawNameWords) : undefined) ||
      (alphaNameWords && alphaNameWords !== rawNameWords ? byName.get(alphaNameWords) : undefined);

    if (nameHits && nameHits.length > 0) {
      if (nameHits.length === 1) {
        return {
          ...photo,
          studentId: nameHits[0].id,
          matchMethod: "NAME",
          candidateIds: [nameHits[0].id],
        };
      }
      const clsMatches = nameHits.filter(
        (s) => matchesClassAndSectionHint(photo.folderHint, s.className, s.sectionName).classMatch
      );
      if (clsMatches.length === 1) {
        return {
          ...photo,
          studentId: clsMatches[0].id,
          matchMethod: "NAME_CLASS",
          candidateIds: [clsMatches[0].id],
        };
      }
      const exactSecMatches = (clsMatches.length > 0 ? clsMatches : nameHits).filter(
        (s) => matchesClassAndSectionHint(photo.folderHint, s.className, s.sectionName).sectionMatch
      );
      if (exactSecMatches.length === 1) {
        return {
          ...photo,
          studentId: exactSecMatches[0].id,
          matchMethod: "NAME_CLASS",
          candidateIds: [exactSecMatches[0].id],
        };
      }
      return {
        ...photo,
        studentId: null,
        matchMethod: "AMBIGUOUS",
        candidateIds: nameHits.map((h) => h.id),
      };
    }

    return {
      ...photo,
      studentId: null,
      matchMethod: "UNMATCHED",
      candidateIds: [],
    };
  });
}

/**
 * Downscales huge camera/DSLR images in-browser (max 640px) to speed up bulk upload while keeping crisp ID-card quality.
 */
export async function compressPhotoForUpload(file: File): Promise<File> {
  if (file.size <= 250 * 1024) return file;
  if (typeof createImageBitmap !== "function") return file;

  try {
    const bitmap = await createImageBitmap(file);
    const maxDim = 640;
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    if (scale >= 1 && file.size <= 600 * 1024) {
      bitmap.close();
      return file;
    }

    const targetW = Math.max(1, Math.round(bitmap.width * scale));
    const targetH = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, targetW, targetH);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.85)
    );
    if (!blob || blob.size >= file.size) return file;

    const baseName = stripExt(file.name);
    return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  }
}
