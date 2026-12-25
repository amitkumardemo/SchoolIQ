/**
 * Lightweight zero-dependency browser `.xlsx` (OOXML SpreadsheetML) parser.
 * Uses ZIP Central Directory + Web `DecompressionStream("deflate-raw")` + `DOMParser`.
 */

interface ZipEntryMeta {
  fileName: string;
  compressionMethod: number;
  compressedSize: number;
  localHeaderOffset: number;
}

const ZIP_EOCD_SIG = 0x06054b50;
const ZIP_CD_SIG = 0x02014b50;
const ZIP_LOCAL_SIG = 0x04034b50;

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
    if (readUint32LE(bytes, i) === ZIP_EOCD_SIG) {
      return i;
    }
  }
  return -1;
}

function listZipEntries(bytes: Uint8Array): Map<string, ZipEntryMeta> {
  const eocdOffset = findEocdOffset(bytes);
  if (eocdOffset < 0) {
    throw new Error("Invalid .xlsx file: ZIP directory not found.");
  }

  const totalEntries = readUint16LE(bytes, eocdOffset + 10);
  const cdOffset = readUint32LE(bytes, eocdOffset + 16);
  const entries = new Map<string, ZipEntryMeta>();
  const decoder = new TextDecoder("utf-8");

  let cursor = cdOffset;
  for (let idx = 0; idx < totalEntries && cursor + 46 <= bytes.length; idx += 1) {
    if (readUint32LE(bytes, cursor) !== ZIP_CD_SIG) break;
    const compressionMethod = readUint16LE(bytes, cursor + 10);
    const compressedSize = readUint32LE(bytes, cursor + 20);
    const nameLen = readUint16LE(bytes, cursor + 28);
    const extraLen = readUint16LE(bytes, cursor + 30);
    const commentLen = readUint16LE(bytes, cursor + 32);
    const localHeaderOffset = readUint32LE(bytes, cursor + 42);

    const fileName = decoder.decode(
      bytes.subarray(cursor + 46, cursor + 46 + nameLen)
    );
    entries.set(fileName, {
      fileName,
      compressionMethod,
      compressedSize,
      localHeaderOffset,
    });

    cursor += 46 + nameLen + extraLen + commentLen;
  }

  return entries;
}

async function readZipEntryText(
  bytes: Uint8Array,
  meta: ZipEntryMeta
): Promise<string> {
  const lho = meta.localHeaderOffset;
  if (lho + 30 > bytes.length || readUint32LE(bytes, lho) !== ZIP_LOCAL_SIG) {
    throw new Error(`Corrupt .xlsx entry header for ${meta.fileName}`);
  }
  const localNameLen = readUint16LE(bytes, lho + 26);
  const localExtraLen = readUint16LE(bytes, lho + 28);
  const dataStart = lho + 30 + localNameLen + localExtraLen;
  const payload = bytes.slice(dataStart, dataStart + meta.compressedSize);

  if (meta.compressionMethod === 0) {
    return new TextDecoder("utf-8").decode(payload);
  }
  if (meta.compressionMethod === 8) {
    const stream = new Blob([payload])
      .stream()
      .pipeThrough(new DecompressionStream("deflate-raw"));
    return await new Response(stream).text();
  }
  throw new Error(
    `Unsupported compression method (${meta.compressionMethod}) in ${meta.fileName}`
  );
}

function colLettersToIndex(ref: string): number {
  const match = /^[A-Z]+/i.exec(ref);
  if (!match) return -1;
  const letters = match[0].toUpperCase();
  let col = 0;
  for (let i = 0; i < letters.length; i += 1) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return col - 1;
}

function excelSerialToIsoDate(serial: number): string {
  const utcMs = Date.UTC(1899, 11, 30) + Math.round(serial) * 86400000;
  const dt = new Date(utcMs);
  if (Number.isNaN(dt.getTime())) return String(serial);
  return dt.toISOString().slice(0, 10);
}

function resolveFirstSheetPath(
  entries: Map<string, ZipEntryMeta>,
  workbookXml: string | null,
  relsXml: string | null
): string {
  if (workbookXml && relsXml) {
    const wbDoc = new DOMParser().parseFromString(workbookXml, "application/xml");
    const firstSheet = wbDoc.getElementsByTagName("sheet")[0];
    const rId =
      firstSheet?.getAttribute("r:id") ||
      firstSheet?.getAttributeNS(
        "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
        "id"
      );

    if (rId) {
      const relsDoc = new DOMParser().parseFromString(relsXml, "application/xml");
      const rels = Array.from(relsDoc.getElementsByTagName("Relationship"));
      const matched = rels.find((rel) => rel.getAttribute("Id") === rId);
      const target = matched?.getAttribute("Target") || "";
      if (target) {
        const cleaned = target.replace(/^\/+/, "");
        const candidate = cleaned.startsWith("xl/") ? cleaned : `xl/${cleaned}`;
        if (entries.has(candidate)) return candidate;
      }
    }
  }

  if (entries.has("xl/worksheets/sheet1.xml")) {
    return "xl/worksheets/sheet1.xml";
  }

  for (const key of entries.keys()) {
    if (key.startsWith("xl/worksheets/") && key.endsWith(".xml")) {
      return key;
    }
  }

  throw new Error("No worksheet found inside .xlsx workbook.");
}

function parseSharedStrings(xmlText: string | null): string[] {
  if (!xmlText) return [];
  const doc = new DOMParser().parseFromString(xmlText, "application/xml");
  const items = Array.from(doc.getElementsByTagName("si"));
  return items.map((si) => {
    const textNodes = Array.from(si.getElementsByTagName("t"));
    return textNodes.map((n) => n.textContent || "").join("");
  });
}

function sanitizeTsvCell(raw: string): string {
  const clean = raw.replace(/\r?\n/g, " ").trim();
  if (clean.includes("\t") || clean.includes('"')) {
    return `"${clean.replace(/"/g, '""')}"`;
  }
  return clean;
}

export function isLegacyXlsBinary(buffer: ArrayBuffer): boolean {
  const b = new Uint8Array(buffer, 0, Math.min(4, buffer.byteLength));
  return b.length >= 4 && b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0;
}

export function isZipWorkbookBuffer(buffer: ArrayBuffer): boolean {
  const b = new Uint8Array(buffer, 0, Math.min(4, buffer.byteLength));
  return b.length >= 2 && b[0] === 0x50 && b[1] === 0x4b;
}

export async function parseXlsxBufferToTsv(buffer: ArrayBuffer): Promise<string> {
  if (isLegacyXlsBinary(buffer)) {
    throw new Error(
      "Legacy binary .xls files cannot be parsed directly. Please Save As .xlsx or .csv in Excel and upload again."
    );
  }

  const bytes = new Uint8Array(buffer);
  const entries = listZipEntries(bytes);

  const sharedEntry = entries.get("xl/sharedStrings.xml");
  const workbookEntry = entries.get("xl/workbook.xml");
  const relsEntry = entries.get("xl/_rels/workbook.xml.rels");

  const [sharedXml, workbookXml, relsXml] = await Promise.all([
    sharedEntry ? readZipEntryText(bytes, sharedEntry) : Promise.resolve(null),
    workbookEntry ? readZipEntryText(bytes, workbookEntry) : Promise.resolve(null),
    relsEntry ? readZipEntryText(bytes, relsEntry) : Promise.resolve(null),
  ]);

  const sheetPath = resolveFirstSheetPath(entries, workbookXml, relsXml);
  const sheetEntry = entries.get(sheetPath);
  if (!sheetEntry) {
    throw new Error(`Worksheet "${sheetPath}" missing from .xlsx archive.`);
  }

  const sheetXml = await readZipEntryText(bytes, sheetEntry);
  const sharedStrings = parseSharedStrings(sharedXml);
  const doc = new DOMParser().parseFromString(sheetXml, "application/xml");
  const rowEls = Array.from(doc.getElementsByTagName("row"));

  const matrix: Array<{ cells: string[]; numericFlags: boolean[] }> = [];

  for (const rowEl of rowEls) {
    const cellEls = Array.from(rowEl.getElementsByTagName("c"));
    if (cellEls.length === 0) continue;

    const rowValues: string[] = [];
    const numericFlags: boolean[] = [];
    let autoCol = 0;

    for (const cellEl of cellEls) {
      const ref = cellEl.getAttribute("r") || "";
      const refCol = colLettersToIndex(ref);
      const colIdx = refCol >= 0 ? refCol : autoCol;
      autoCol = colIdx + 1;

      while (rowValues.length <= colIdx) {
        rowValues.push("");
        numericFlags.push(false);
      }

      const cellType = cellEl.getAttribute("t") || "";
      const vNode = cellEl.getElementsByTagName("v")[0];
      const vText = (vNode?.textContent || "").trim();

      if (cellType === "s") {
        const sIdx = Number(vText);
        rowValues[colIdx] = Number.isFinite(sIdx)
          ? sharedStrings[sIdx] ?? ""
          : "";
      } else if (cellType === "inlineStr") {
        const isNode = cellEl.getElementsByTagName("is")[0];
        const tNodes = isNode
          ? Array.from(isNode.getElementsByTagName("t"))
          : [];
        rowValues[colIdx] = tNodes.map((n) => n.textContent || "").join("");
      } else if (cellType === "b") {
        rowValues[colIdx] = vText === "1" ? "TRUE" : "FALSE";
      } else if (cellType === "str" || cellType === "e") {
        rowValues[colIdx] = vText;
      } else {
        rowValues[colIdx] = vText;
        numericFlags[colIdx] = vText !== "" && /^\d+(\.\d+)?$/.test(vText);
      }
    }

    if (rowValues.some((v) => v.trim().length > 0)) {
      matrix.push({ cells: rowValues, numericFlags });
    }
  }

  if (matrix.length === 0) {
    return "";
  }

  // Find the real header row across top 5 non-empty rows (handles merged title banners like Row 1 = "Active Students List")
  const DATE_HEADER_NORM_HINTS = new Set([
    "dob",
    "dateofbirth",
    "birthdate",
    "admissiondate",
    "admdate",
    "dateofadmission",
    "measurementdate",
  ]);
  let headerRowIdx = 0;
  let bestScore = -1;
  for (let rIdx = 0; rIdx < Math.min(5, matrix.length); rIdx += 1) {
    const score = matrix[rIdx].cells.reduce((acc, c) => {
      const norm = c.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (!norm) return acc;
      if (
        norm === "admno" ||
        norm === "admissionno" ||
        norm === "firstname" ||
        norm === "studentname" ||
        norm === "name" ||
        norm === "class" ||
        norm === "section" ||
        norm === "mobile" ||
        DATE_HEADER_NORM_HINTS.has(norm)
      ) {
        return acc + 1;
      }
      return acc;
    }, 0);
    if (score > bestScore) {
      bestScore = score;
      headerRowIdx = rIdx;
    }
  }

  const headerCells = matrix[headerRowIdx].cells.map((h) =>
    h.toLowerCase().replace(/[^a-z0-9]/g, "")
  );
  const dateColIndexes = new Set<number>();
  headerCells.forEach((norm, idx) => {
    if (
      DATE_HEADER_NORM_HINTS.has(norm) ||
      norm.includes("birthdate") ||
      norm.includes("dateofbirth") ||
      norm.includes("admissiondate") ||
      norm.includes("measurementdate")
    ) {
      dateColIndexes.add(idx);
    }
  });

  const tsvLines = matrix.map((row, rIdx) => {
    const formatted = row.cells.map((val, cIdx) => {
      if (rIdx > headerRowIdx && dateColIndexes.has(cIdx) && row.numericFlags[cIdx]) {
        const serial = Number(val);
        if (serial >= 15000 && serial <= 65000) {
          return sanitizeTsvCell(excelSerialToIsoDate(serial));
        }
      }
      return sanitizeTsvCell(val);
    });
    return formatted.join("\t");
  });

  return tsvLines.join("\n");
}

