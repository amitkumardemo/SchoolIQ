import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { buildClassicVectorCardSvg } from './birthday-card-vector.util.js';

export type CardThemeKey =
  | 'MASTER_JUNIOR_CARTOON'
  | 'MASTER_ROYAL_BLUE_GOLD'
  | 'MASTER_ROYAL_PURPLE'
  | 'MASTER_SCHOOL_HERITAGE'
  | 'MASTER_STAFF_HERITAGE'
  | 'JUNIOR_CARTOON'
  | 'ROYAL_BLUE_GOLD'
  | 'ROYAL_PURPLE'
  | 'SCHOOL_LANDSCAPE'
  | 'STAFF_LANDSCAPE'
  | 'JUNIOR_CARTOON_SVG'
  | 'ROYAL_BLUE_GOLD_SVG'
  | 'ROYAL_PURPLE_SVG'
  | 'SCHOOL_CLASSIC_SVG'
  | 'STAFF_ROYAL_SVG'
  | 'CUSTOM';

export type CardOrientation = 'PORTRAIT' | 'LANDSCAPE';

export interface BirthdayCardRenderInput {
  recipientType: 'STUDENT' | 'STAFF';
  recipientName: string;
  classLabel?: string; // e.g. "Class 3rd - MARS"
  designationLabel?: string; // e.g. "Senior Mathematics Teacher"
  schoolName: string;
  schoolTagline?: string;
  schoolAddress?: string;
  birthdayDateLabel: string; // e.g. "25 December"
  academicYear?: string;
  headline?: string;
  messageText: string;
  themeKey: CardThemeKey | string;
  orientation: CardOrientation | string;
  artworkDataUri?: string | null;
  schoolLogoDataUri?: string | null;
  recipientPhotoDataUri?: string | null;
  accentColor?: string | null;
  showLogo?: boolean;
  showPhoto?: boolean;
  showMessage?: boolean;
  showMeta?: boolean;
  placeholderPreview?: boolean;
}

type MasterArtworkKey =
  | 'MASTER_JUNIOR_CARTOON'
  | 'MASTER_ROYAL_BLUE_GOLD'
  | 'MASTER_ROYAL_PURPLE'
  | 'MASTER_SCHOOL_HERITAGE';

const MASTER_ARTWORK_FILE: Record<MasterArtworkKey, string> = {
  MASTER_JUNIOR_CARTOON: 'master-junior-cartoon.jpg',
  MASTER_ROYAL_BLUE_GOLD: 'master-royal-blue-gold.jpg',
  MASTER_ROYAL_PURPLE: 'master-royal-purple.jpg',
  MASTER_SCHOOL_HERITAGE: 'master-school-heritage.jpg',
};

const cachedArtworks = new Map<MasterArtworkKey, string>();

function resolveBundledArtworkPath(filename: string): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(process.cwd(), 'assets', 'birthday-templates', filename),
    path.resolve(here, '..', '..', 'assets', 'birthday-templates', filename),
    path.resolve(here, '..', '..', '..', 'assets', 'birthday-templates', filename),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[0];
}

function getBundledArtworkDataUri(key: MasterArtworkKey): string | null {
  if (cachedArtworks.has(key)) {
    return cachedArtworks.get(key) || null;
  }
  const filePath = resolveBundledArtworkPath(MASTER_ARTWORK_FILE[key]);
  if (!fs.existsSync(filePath)) {
    return null;
  }
  const buf = fs.readFileSync(filePath);
  const uri = `data:image/jpeg;base64,${buf.toString('base64')}`;
  cachedArtworks.set(key, uri);
  return uri;
}

function resolveMasterArtworkKey(
  themeKey: string,
  recipientType: 'STUDENT' | 'STAFF'
): MasterArtworkKey {
  const k = String(themeKey || '').toUpperCase();
  if (
    recipientType === 'STAFF' ||
    k === 'MASTER_STAFF_HERITAGE' ||
    k === 'STAFF_LANDSCAPE' ||
    k === 'MASTER_SCHOOL_HERITAGE' ||
    k === 'SCHOOL_LANDSCAPE'
  ) {
    return 'MASTER_SCHOOL_HERITAGE';
  }
  if (k === 'MASTER_ROYAL_BLUE_GOLD' || k === 'ROYAL_BLUE_GOLD') {
    return 'MASTER_ROYAL_BLUE_GOLD';
  }
  if (k === 'MASTER_ROYAL_PURPLE' || k === 'ROYAL_PURPLE') {
    return 'MASTER_ROYAL_PURPLE';
  }
  return 'MASTER_JUNIOR_CARTOON';
}

function escapeXml(value: string | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapTextLines(text: string, maxCharsPerLine: number, maxLines: number): string[] {
  const paragraphs = String(text || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((p) => p.trim());

  const lines: string[] = [];
  for (const para of paragraphs) {
    if (!para) {
      if (lines.length > 0 && lines[lines.length - 1] !== '') {
        lines.push('');
      }
      continue;
    }
    let current = '';
    for (const w of para.split(/\s+/)) {
      if (!current) current = w;
      else if (current.length + 1 + w.length <= maxCharsPerLine) current = `${current} ${w}`;
      else {
        lines.push(current);
        current = w;
        if (lines.length >= maxLines) break;
      }
    }
    if (current && lines.length < maxLines) lines.push(current);
    if (lines.length >= maxLines) break;
  }

  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  return lines.slice(0, maxLines);
}

function getInitials(name: string): string {
  const parts = String(name || 'S')
    .replace(/[\s\-–—.]+$/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'SR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function extractR2Key(rawUrl?: string | null): string | null {
  const clean = String(rawUrl || '').trim();
  if (!clean) return null;
  if (clean.startsWith('schooliq/')) return clean;
  const mediaMatch = clean.match(/\/api\/media\?key=([^&]+)/);
  if (mediaMatch) {
    try {
      return decodeURIComponent(mediaMatch[1]);
    } catch {
      return mediaMatch[1];
    }
  }
  return null;
}

export async function resolveImageToDataUri(
  rawUrl?: string | null,
  r2Client?: S3Client | null,
  r2Bucket?: string
): Promise<string | null> {
  const clean = String(rawUrl || '').trim();
  if (!clean) return null;
  if (clean.startsWith('data:image/')) return clean;

  const r2Key = extractR2Key(clean);
  if (r2Key && r2Client && r2Bucket) {
    try {
      const obj = await r2Client.send(
        new GetObjectCommand({ Bucket: r2Bucket, Key: r2Key }),
        { abortSignal: AbortSignal.timeout(4500) }
      );
      if (obj.Body) {
        const chunks: Uint8Array[] = [];
        for await (const chunk of obj.Body as AsyncIterable<Uint8Array>) {
          chunks.push(chunk);
        }
        const buf = Buffer.concat(chunks);
        const contentType = obj.ContentType || 'image/png';
        return `data:${contentType};base64,${buf.toString('base64')}`;
      }
    } catch {
      // fallback HTTP fetch
    }
  }

  if (/^https?:\/\//i.test(clean)) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(clean, { signal: controller.signal });
      clearTimeout(timeout);
      if (res.ok) {
        const arrayBuf = await res.arrayBuffer();
        const mime = res.headers.get('content-type') || 'image/png';
        if (mime.startsWith('image/')) {
          return `data:${mime};base64,${Buffer.from(arrayBuf).toString('base64')}`;
        }
      }
    } catch {
      return null;
    }
  }

  return null;
}

function renderLogoInWhiteCircle(params: {
  cx: number;
  cy: number;
  r: number;
  logoUri?: string | null;
  showLogo: boolean;
  isPlaceholder: boolean;
}): string {
  const { cx, cy, r, logoUri, showLogo, isPlaceholder } = params;
  if (!showLogo) return '';
  if (logoUri) {
    const pad = Math.round(r * 0.16);
    const size = (r - pad) * 2;
    return `<image href="${escapeXml(logoUri)}" x="${cx - (r - pad)}" y="${cy - (r - pad)}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet"/>`;
  }
  if (isPlaceholder) {
    return `<text x="${cx}" y="${cy + 6}" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="${Math.max(12, Math.round(r * 0.28))}" font-weight="800" fill="#64748B">{LOGO}</text>`;
  }
  return '';
}

function renderMultiTenantPlaceholderArtworkSvg(
  input: BirthdayCardRenderInput,
  theme: MasterArtworkKey
): { svg: string; width: number; height: number } {
  const isLandscape = theme === 'MASTER_SCHOOL_HERITAGE';
  const W = isLandscape ? 1248 : 832;
  const H = isLandscape ? 832 : 1248;
  const bgUri = getBundledArtworkDataUri(theme) || '';

  const isPlaceholder = Boolean(input.placeholderPreview);
  const showLogo = input.showLogo !== false;
  const showPhoto = input.showPhoto !== false;
  const showMessage = input.showMessage !== false;
  const showMeta = input.showMeta !== false;

  const schoolDisplay = isPlaceholder
    ? '{school_name}'
    : String(input.schoolName || 'School Name').trim();
  const schoolHeaderText = isPlaceholder
    ? '{school_name}'
    : schoolDisplay.toUpperCase();
  const schoolHeaderShort = isPlaceholder
    ? '{school_name}'
    : schoolDisplay.toUpperCase().slice(0, 26);
  const recipientDisplay = isPlaceholder
    ? input.recipientType === 'STAFF'
      ? '{staff_name}'
      : '{student_name}'
    : String(input.recipientName || 'Student')
        .replace(/[\s\-–—.]+$/g, '')
        .trim()
        .slice(0, 28) || 'Student';
  const subLabel = isPlaceholder
    ? input.recipientType === 'STAFF'
      ? '{designation}'
      : '{class} - {section}'
    : input.recipientType === 'STUDENT'
      ? input.classLabel || ''
      : input.designationLabel || '';
  const msgText = isPlaceholder
    ? '{birthday_message}'
    : input.messageText || 'Wishing you a wonderful birthday!';
  const initials = getInitials(recipientDisplay);
  const schoolFontSize = schoolDisplay.length > 28 ? 22 : schoolDisplay.length > 20 ? 25 : 29;
  const nameFontSize = recipientDisplay.length > 20 ? 30 : 36;

  if (theme === 'MASTER_JUNIOR_CARTOON') {
    const lines = showMessage ? wrapTextLines(msgText, 44, 3) : [];
    return {
      width: W,
      height: H,
      svg: `
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <image href="${escapeXml(bgUri)}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"/>
  ${renderLogoInWhiteCircle({ cx: 416, cy: 140, r: 74, logoUri: input.schoolLogoDataUri, showLogo, isPlaceholder })}
  <text x="416" y="274" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="${schoolFontSize}" font-weight="900" fill="#071B4B">${escapeXml(schoolHeaderText)}</text>
  <text x="416" y="366" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="68" font-style="italic" font-weight="900" fill="#EC226B" stroke="#FFFFFF" stroke-width="6" paint-order="stroke">Happy Birthday!</text>
  ${
    showPhoto
      ? input.recipientPhotoDataUri
        ? `<defs><clipPath id="mJrClip"><circle cx="416" cy="729" r="196"/></clipPath></defs>
           <image href="${escapeXml(input.recipientPhotoDataUri)}" x="220" y="533" width="392" height="392" preserveAspectRatio="xMidYMid slice" clip-path="url(#mJrClip)"/>`
        : `<text x="416" y="746" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="${isPlaceholder ? 34 : 92}" font-weight="900" fill="#475569">${escapeXml(isPlaceholder ? '{student_photo}' : initials)}</text>`
      : ''
  }
  <text x="416" y="1064" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="${nameFontSize}" font-weight="900" fill="#D81B60">${escapeXml(recipientDisplay)}</text>
  ${showMeta && subLabel ? `<text x="416" y="1102" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="21" font-weight="800" fill="#0F2E6E">${escapeXml(subLabel)}</text>` : ''}
  ${lines.map((l, i) => `<text x="416" y="${1144 + i * 28}" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="20" font-weight="700" fill="#1E293B">${escapeXml(l)}</text>`).join('')}
  <text x="416" y="1232" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="14" font-weight="800" fill="#1E3A8A">BEST WISHES &#8226; ${escapeXml(schoolHeaderText)}</text>
</svg>`,
    };
  }

  if (theme === 'MASTER_ROYAL_BLUE_GOLD') {
    const lines = showMessage ? wrapTextLines(msgText, 44, 3) : [];
    return {
      width: W,
      height: H,
      svg: `
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <image href="${escapeXml(bgUri)}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"/>
  ${renderLogoInWhiteCircle({ cx: 416, cy: 170, r: 58, logoUri: input.schoolLogoDataUri, showLogo, isPlaceholder })}
  <text x="416" y="276" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="${schoolFontSize}" font-weight="900" fill="#FFFFFF" letter-spacing="0.8">${escapeXml(schoolHeaderText)}</text>
  <text x="416" y="346" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="56" font-weight="900" fill="#FDE68A" letter-spacing="2">HAPPY BIRTHDAY</text>
  ${
    showPhoto
      ? input.recipientPhotoDataUri
        ? `<defs><clipPath id="mRbClip"><circle cx="416" cy="620" r="196"/></clipPath></defs>
           <image href="${escapeXml(input.recipientPhotoDataUri)}" x="220" y="424" width="392" height="392" preserveAspectRatio="xMidYMid slice" clip-path="url(#mRbClip)"/>`
        : `<text x="416" y="638" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="${isPlaceholder ? 32 : 90}" font-weight="900" fill="#475569">${escapeXml(isPlaceholder ? '{student_photo}' : initials)}</text>`
      : ''
  }
  <text x="416" y="900" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="${nameFontSize}" font-weight="900" fill="#FDE68A">${escapeXml(recipientDisplay)}</text>
  ${showMeta && subLabel ? `<text x="416" y="942" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="22" font-weight="800" fill="#E2E8F0">${escapeXml(subLabel)}</text>` : ''}
  ${lines.map((l, i) => `<text x="416" y="${1000 + i * 34}" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="23" font-style="italic" font-weight="700" fill="#F8FAFC">${escapeXml(l)}</text>`).join('')}
  <text x="416" y="1140" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="16" font-weight="800" fill="#FDE68A" letter-spacing="1">BEST WISHES &#8212; ${escapeXml(schoolHeaderText)}</text>
</svg>`,
    };
  }

  if (theme === 'MASTER_ROYAL_PURPLE') {
    const lines = showMessage ? wrapTextLines(msgText, 44, 3) : [];
    return {
      width: W,
      height: H,
      svg: `
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <image href="${escapeXml(bgUri)}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"/>
  ${renderLogoInWhiteCircle({ cx: 416, cy: 125, r: 46, logoUri: input.schoolLogoDataUri, showLogo, isPlaceholder })}
  <text x="416" y="232" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="${schoolFontSize}" font-weight="900" fill="#FDE68A" letter-spacing="0.8">${escapeXml(schoolHeaderText)}</text>
  <text x="416" y="324" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="60" font-style="italic" font-weight="900" fill="#FBBF24">Happy Birthday</text>
  ${
    showPhoto
      ? input.recipientPhotoDataUri
        ? `<defs><clipPath id="mRpClip"><ellipse cx="416" cy="631" rx="133" ry="172"/></clipPath></defs>
           <image href="${escapeXml(input.recipientPhotoDataUri)}" x="283" y="459" width="266" height="344" preserveAspectRatio="xMidYMid slice" clip-path="url(#mRpClip)"/>`
        : `<text x="416" y="646" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="${isPlaceholder ? 28 : 82}" font-weight="900" fill="#475569">${escapeXml(isPlaceholder ? '{student_photo}' : initials)}</text>`
      : ''
  }
  <text x="416" y="906" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="${nameFontSize}" font-weight="900" fill="#FDE68A">${escapeXml(recipientDisplay)}</text>
  ${showMeta && subLabel ? `<text x="416" y="948" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="22" font-weight="800" fill="#F3E8FF">${escapeXml(subLabel)}</text>` : ''}
  ${lines.map((l, i) => `<text x="416" y="${996 + i * 32}" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="22" font-style="italic" font-weight="700" fill="#FAF5FF">${escapeXml(l)}</text>`).join('')}
  <text x="416" y="1126" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="18" font-weight="900" fill="#3B0D54">${escapeXml(schoolHeaderShort)}</text>
</svg>`,
    };
  }

  // MASTER_SCHOOL_HERITAGE (Landscape 1248x832 — Student & Staff compatible!)
  const lines = showMessage ? wrapTextLines(msgText, 40, 3) : [];
  return {
    width: W,
    height: H,
    svg: `
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <image href="${escapeXml(bgUri)}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"/>
  ${
    showPhoto
      ? input.recipientPhotoDataUri
        ? `<defs><clipPath id="mSlClip"><rect x="150" y="138" width="356" height="552" rx="14"/></clipPath></defs>
           <image href="${escapeXml(input.recipientPhotoDataUri)}" x="150" y="138" width="356" height="552" preserveAspectRatio="xMidYMid slice" clip-path="url(#mSlClip)"/>`
        : `<text x="328" y="428" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="${isPlaceholder ? 30 : 110}" font-weight="900" fill="#475569">${escapeXml(isPlaceholder ? '{photo}' : initials)}</text>`
      : ''
  }
  ${renderLogoInWhiteCircle({ cx: 907, cy: 229, r: 102, logoUri: input.schoolLogoDataUri, showLogo, isPlaceholder })}
  <text x="907" y="400" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="${schoolFontSize}" font-weight="900" fill="#0B2358">${escapeXml(schoolHeaderText)}</text>
  <text x="907" y="482" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="60" font-style="italic" font-weight="900" fill="#0A2568">Happy Birthday!</text>
  <text x="907" y="544" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="${nameFontSize}" font-weight="900" fill="#1E293B">${escapeXml(recipientDisplay)}</text>
  ${showMeta && subLabel ? `<text x="907" y="584" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="21" font-weight="800" fill="#854D0E">${escapeXml(subLabel)}</text>` : ''}
  ${lines.map((l, i) => `<text x="907" y="${634 + i * 32}" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="21" font-style="italic" font-weight="700" fill="#334155">${escapeXml(l)}</text>`).join('')}
  <text x="907" y="754" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="16" font-weight="800" fill="#0B2358">WITH BEST WISHES &#8226; ${escapeXml(schoolHeaderText)}</text>
</svg>`,
  };
}

function renderCustomArtworkOverlaySvg(input: BirthdayCardRenderInput): {
  svg: string;
  width: number;
  height: number;
} {
  const isLandscape = String(input.orientation).toUpperCase() === 'LANDSCAPE';
  const W = isLandscape ? 1248 : 832;
  const H = isLandscape ? 832 : 1248;
  const isPlaceholder = Boolean(input.placeholderPreview);
  const subLabel = isPlaceholder
    ? input.recipientType === 'STAFF'
      ? '{designation}'
      : '{class} - {section}'
    : input.recipientType === 'STUDENT'
      ? input.classLabel || ''
      : input.designationLabel || '';
  const showLogo = input.showLogo !== false;
  const showPhoto = input.showPhoto !== false;
  const showMessage = input.showMessage !== false;
  const showMeta = input.showMeta !== false;
  const lines = showMessage
    ? wrapTextLines(
        isPlaceholder ? '{birthday_message}' : input.messageText,
        isLandscape ? 40 : 38,
        4
      )
    : [];
  const recipientDisplay = isPlaceholder
    ? input.recipientType === 'STAFF'
      ? '{staff_name}'
      : '{student_name}'
    : input.recipientName.replace(/[\s\-–—.]+$/g, '').trim().slice(0, 26) || 'Student';
  const schoolDisplay = isPlaceholder ? '{school_name}' : input.schoolName;
  const initials = getInitials(recipientDisplay);

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <image href="${escapeXml(input.artworkDataUri || '')}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"/>
  <rect x="0" y="0" width="${W}" height="${H}" fill="rgba(15, 23, 42, 0.12)"/>
  ${
    showLogo
      ? `<rect x="42" y="34" width="440" height="72" rx="20" fill="rgba(255,255,255,0.94)" stroke="#D4AF37" stroke-width="2"/>
         ${
           input.schoolLogoDataUri
             ? `<image href="${escapeXml(input.schoolLogoDataUri)}" x="54" y="42" width="56" height="56" preserveAspectRatio="xMidYMid meet"/>`
             : `<circle cx="82" cy="70" r="26" fill="#E2E8F0"/>`
         }
         <text x="124" y="77" font-family="Georgia, DejaVu Serif, serif" font-size="20" font-weight="900" fill="#071B4B">${escapeXml(schoolDisplay.slice(0, 30))}</text>`
      : ''
  }
  ${
    isLandscape
      ? `
    ${
      showPhoto
        ? input.recipientPhotoDataUri
          ? `<defs><clipPath id="custLClip"><circle cx="280" cy="430" r="154"/></clipPath></defs>
             <circle cx="280" cy="430" r="160" fill="#D4AF37"/>
             <image href="${escapeXml(input.recipientPhotoDataUri)}" x="126" y="276" width="308" height="308" preserveAspectRatio="xMidYMid slice" clip-path="url(#custLClip)"/>`
          : `<circle cx="280" cy="430" r="154" fill="#E5E7EB" stroke="#D4AF37" stroke-width="5"/>
             <text x="280" y="452" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="${isPlaceholder ? 28 : 80}" font-weight="900" fill="#475569">${escapeXml(isPlaceholder ? '{photo}' : initials)}</text>`
        : ''
    }
    <rect x="490" y="175" width="705" height="525" rx="30" fill="rgba(255,255,255,0.92)" stroke="#D4AF37" stroke-width="3"/>
    <text x="842" y="265" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="60" font-style="italic" font-weight="900" fill="#0A2568">Happy Birthday!</text>
    <text x="842" y="340" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="36" font-weight="900" fill="#1E293B">${escapeXml(recipientDisplay)}</text>
    ${showMeta && subLabel ? `<text x="842" y="382" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="20" font-weight="800" fill="#2563EB">${escapeXml(subLabel)}</text>` : ''}
    ${lines.map((l, i) => `<text x="842" y="${452 + i * 38}" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="24" font-style="italic" font-weight="700" fill="#334155">${escapeXml(l)}</text>`).join('')}
    <text x="842" y="655" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="22" font-weight="900" fill="#B45309">With Best Wishes, ${escapeXml(schoolDisplay)}</text>
  `
      : `
    ${
      showPhoto
        ? input.recipientPhotoDataUri
          ? `<defs><clipPath id="custPClip"><circle cx="${W / 2}" cy="360" r="150"/></clipPath></defs>
             <circle cx="${W / 2}" cy="360" r="156" fill="#D4AF37"/>
             <image href="${escapeXml(input.recipientPhotoDataUri)}" x="${W / 2 - 150}" y="210" width="300" height="300" preserveAspectRatio="xMidYMid slice" clip-path="url(#custPClip)"/>`
          : `<circle cx="${W / 2}" cy="360" r="150" fill="#E5E7EB" stroke="#D4AF37" stroke-width="5"/>
             <text x="${W / 2}" y="382" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="${isPlaceholder ? 28 : 80}" font-weight="900" fill="#475569">${escapeXml(isPlaceholder ? '{photo}' : initials)}</text>`
        : ''
    }
    <rect x="68" y="560" width="${W - 136}" height="600" rx="30" fill="rgba(255,255,255,0.92)" stroke="#D4AF37" stroke-width="3"/>
    <text x="${W / 2}" y="660" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="58" font-style="italic" font-weight="900" fill="#0A2568">Happy Birthday!</text>
    <text x="${W / 2}" y="738" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="36" font-weight="900" fill="#1E293B">${escapeXml(recipientDisplay)}</text>
    ${showMeta && subLabel ? `<text x="${W / 2}" y="782" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="21" font-weight="800" fill="#2563EB">${escapeXml(subLabel)}</text>` : ''}
    ${lines.map((l, i) => `<text x="${W / 2}" y="${862 + i * 38}" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="24" font-style="italic" font-weight="700" fill="#334155">${escapeXml(l)}</text>`).join('')}
    <text x="${W / 2}" y="1115" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="22" font-weight="900" fill="#B45309">With Best Wishes, ${escapeXml(schoolDisplay)}</text>
  `
  }
</svg>`;

  return { svg, width: W, height: H };
}

export function buildBirthdayCardSvg(input: BirthdayCardRenderInput): {
  svg: string;
  width: number;
  height: number;
} {
  if (input.artworkDataUri) {
    return renderCustomArtworkOverlaySvg(input);
  }
  const key = String(input.themeKey || '').toUpperCase();
  if (key.endsWith('_SVG')) {
    const normalizedInput = input.placeholderPreview
      ? {
          ...input,
          schoolName: '{school_name}',
          recipientName: input.recipientType === 'STAFF' ? '{staff_name}' : '{student_name}',
          classLabel: '{class} - {section}',
          designationLabel: '{designation}',
          messageText: '{birthday_message}',
          schoolAddress: '{school_address}',
          schoolTagline: '{school_tagline}',
        }
      : input;
    return buildClassicVectorCardSvg(normalizedInput);
  }
  const masterKey = resolveMasterArtworkKey(key, input.recipientType);
  return renderMultiTenantPlaceholderArtworkSvg(input, masterKey);
}

export function renderBirthdayCardPng(input: BirthdayCardRenderInput): {
  pngBuffer: Buffer;
  svg: string;
  width: number;
  height: number;
} {
  const { svg, width, height } = buildBirthdayCardSvg(input);
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
  });
  const rendered = resvg.render();
  return {
    pngBuffer: rendered.asPng(),
    svg,
    width,
    height,
  };
}
