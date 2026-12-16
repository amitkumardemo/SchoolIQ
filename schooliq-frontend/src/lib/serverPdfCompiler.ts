import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

const execFileAsync = promisify(execFile);

const BROWSER_CANDIDATES = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/usr/bin/chromium-browser",
  "/usr/bin/chromium",
  "/usr/bin/google-chrome",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
];

export function findHeadlessBrowser(): string | null {
  const envCandidates = [
    process.env.CHROME_PATH,
    process.env.PUPPETEER_EXECUTABLE_PATH,
    ...BROWSER_CANDIDATES,
  ];
  for (const candidate of envCandidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function getR2Client(): S3Client | null {
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const endpoint = process.env.R2_ENDPOINT;
  if (!accessKeyId || !secretAccessKey || !endpoint) return null;
  return new S3Client({
    region: "auto",
    endpoint,
    credentials: { accessKeyId, secretAccessKey },
  });
}

export async function inlinePrivateMediaImages(
  html: string,
  schoolCode?: string
): Promise<string> {
  const r2 = getR2Client();
  if (!r2) return html;
  const bucketName = process.env.R2_BUCKET_NAME || "schooliqcrm";
  const regex = /src="(\/api\/media\?key=[^"]+)"/g;
  const matches = Array.from(html.matchAll(regex));
  if (matches.length === 0) return html;

  let output = html;
  const cache = new Map<string, string>();

  for (const m of matches) {
    const fullAttrUrl = m[1];
    if (cache.has(fullAttrUrl)) continue;
    try {
      const parsed = new URL(`http://localhost${fullAttrUrl}`);
      const key = parsed.searchParams.get("key") || "";
      const cleanKey = decodeURIComponent(key).replace(/^\/+/, "");
      if (cleanKey.includes("..") || !cleanKey.startsWith("schooliq/")) {
        continue;
      }
      if (
        schoolCode &&
        !cleanKey.toUpperCase().startsWith(`SCHOOLIQ/${schoolCode.toUpperCase()}/`)
      ) {
        continue;
      }

      const obj = await r2.send(
        new GetObjectCommand({ Bucket: bucketName, Key: cleanKey })
      );
      if (!obj.Body) continue;
      const bytes = await obj.Body.transformToByteArray();
      const mime = obj.ContentType || "image/png";
      const dataUri = `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`;
      cache.set(fullAttrUrl, dataUri);
    } catch {
      // Preserve original URL if object lookup fails
    }
  }

  for (const [orig, dataUri] of cache.entries()) {
    output = output.split(orig).join(dataUri);
  }
  return output;
}

export async function compileHtmlToPdfBuffer(
  html: string,
  schoolCode?: string
): Promise<Buffer> {
  const browserPath = findHeadlessBrowser();
  if (!browserPath) {
    throw new Error("Headless Chrome/Edge binary not found on host.");
  }

  const tempDir = path.join(os.tmpdir(), `schooliq_pdf_${crypto.randomUUID()}`);
  const htmlPath = path.join(tempDir, "document.html");
  const pdfPath = path.join(tempDir, "document.pdf");
  const userDataDir = path.join(tempDir, "profile");

  try {
    await fsp.mkdir(tempDir, { recursive: true });
    await fsp.mkdir(userDataDir, { recursive: true });

    const preparedHtml = await inlinePrivateMediaImages(html, schoolCode);
    await fsp.writeFile(htmlPath, preparedHtml, "utf8");

    const fileUrl = `file:///${htmlPath.replace(/\\/g, "/")}`;
    await execFileAsync(
      browserPath,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-sandbox",
        "--disable-dev-shm-usage",
        `--user-data-dir=${userDataDir}`,
        "--print-to-pdf-no-header",
        "--no-pdf-header-footer",
        `--print-to-pdf=${pdfPath}`,
        fileUrl,
      ],
      { timeout: 60000 }
    );

    return await fsp.readFile(pdfPath);
  } finally {
    await fsp.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Pure-Node standard PKZIP (STORE method) builder for bulk PDF archives.
 */
export function buildZipArchive(
  entries: Array<{ name: string; data: Buffer }>
): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const crc = crc32(entry.data);
    const size = entry.data.length;

    const localHeader = Buffer.alloc(30 + nameBuf.length);
    localHeader.writeUInt32LE(0x04034b50, 0); // Local file header signature
    localHeader.writeUInt16LE(20, 4); // Version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(0, 8); // Compression: 0 = STORE (PDFs are already compressed)
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(size, 18);
    localHeader.writeUInt32LE(size, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);
    nameBuf.copy(localHeader, 30);

    localParts.push(localHeader, entry.data);

    const centralHeader = Buffer.alloc(46 + nameBuf.length);
    centralHeader.writeUInt32LE(0x02014b50, 0); // Central directory signature
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(size, 20);
    centralHeader.writeUInt32LE(size, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);
    nameBuf.copy(centralHeader, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + size;
  }

  const centralDirBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDirBuf, eocd]);
}

