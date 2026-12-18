import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type {
  OmrLayoutSpec,
  OmrQuestionCoordinateEntry,
} from './omr-layout.util.js';

const execFileAsync = promisify(execFile);

const BROWSER_CANDIDATES = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];

export function findHeadlessPdfBrowser(): string | null {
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

export function escapeXml(raw?: string | null): string {
  if (!raw) return '';
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface OmrRenderSheetInput {
  school: {
    name: string;
    schoolCode: string;
    board?: string;
    city?: string;
    state?: string;
    logoUrl?: string | null;
  };
  exam: {
    title: string;
    paperCode?: string | null;
    examDate?: string | null;
    academicSessionName: string;
    className: string;
    subjectName: string;
    subjectCode?: string;
  };
  student: {
    fullName: string;
    rollNo?: string | null;
    admissionNo: string;
    sectionName?: string | null;
    seatNumber?: string | null;
    dateOfBirth?: string | null;
    mobileNumber?: string | null;
    className?: string | null;
  };
  sheet: {
    id: string;
    paperSetCode: string;
    templateCode: string;
    templateVersion: string;
    generationNumber: number;
    questionCount: number;
    pageCount: number;
    optionsPerQuestion: 4 | 5;
    tokenHint: string;
    spec: OmrLayoutSpec;
    questions: OmrQuestionCoordinateEntry[];
  };
  qrSvgMarkup: string; // Raw <svg ...> generated with QRCode.toString(..., { type: 'svg' })
}

export const OMR_A4_DOCUMENT_CSS = `
@page {
  size: A4 portrait;
  margin: 0;
}
* {
  box-sizing: border-box;
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
}
html, body {
  margin: 0;
  padding: 0;
  background: #ffffff;
  font-family: Arial, Helvetica, "Liberation Sans", sans-serif;
  color: #0f172a;
}
.omr-a4-page {
  position: relative;
  width: 210mm;
  height: 297mm;
  overflow: hidden;
  background: #ffffff;
  page-break-after: always;
  break-after: page;
}
.omr-a4-page:last-child {
  page-break-after: auto;
  break-after: auto;
}
.omr-svg-layer {
  position: absolute;
  inset: 0;
  width: 210mm;
  height: 297mm;
  display: block;
}
.omr-logo-overlay {
  position: absolute;
  left: 15.5mm;
  top: 10mm;
  width: 19mm;
  height: 19mm;
  border: none;
  border-radius: 0.8mm;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: transparent;
}
.omr-logo-overlay img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}
`;

const NAVY = '#8F294F'; // omrdark
const BLUE = '#B83F68'; // omrpink
const PALE = '#FCEBF1'; // omrlight
const GRAYLINE = '#B83F68'; // omrpink
const SOFTGRAY = '#F8DDE7'; // omrsoft

function sanitizeQrSvg(rawSvg: string, xMm: number, yMm: number, sizeMm: number): string {
  const viewBoxMatch = rawSvg.match(/viewBox="([^"]+)"/i);
  const viewBox = viewBoxMatch ? viewBoxMatch[1] : '0 0 41 41';
  const inner = rawSvg
    .replace(/^[\s\S]*?<svg[^>]*>/i, '')
    .replace(/<\/svg>\s*$/i, '');
  return `<svg x="${xMm}" y="${yMm}" width="${sizeMm}" height="${sizeMm}" viewBox="${escapeXml(
    viewBox
  )}" shape-rendering="crispEdges">${inner}</svg>`;
}

function formatDdmmyyChars(rawDate?: string | null): string[] | null {
  if (!rawDate) return null;
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return null;
  const dd = String(parsed.getUTCDate()).padStart(2, '0');
  const mm = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const yy = String(parsed.getUTCFullYear()).slice(-2);
  return `${dd}${mm}${yy}`.split('');
}

function extractNumericSuffix(raw?: string | null, length = 4): string[] {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return [];
  return digits.slice(-length).padStart(length, '0').split('');
}

function extractClassNumberLabel(raw?: string | null): string {
  const m = String(raw || '').match(/\d{1,2}/);
  return m ? m[0] : '';
}

function renderBorderAndTimingTracksSvg(): string {
  const ticks: string[] = [];
  for (let y = 10; y <= 280; y += 10) {
    ticks.push(`<rect x="2" y="${y}" width="2" height="1.7" fill="#000000" />`);
    ticks.push(`<rect x="206" y="${y}" width="2" height="1.7" fill="#000000" />`);
  }
  return `
    <g>
      <rect x="5" y="5" width="200" height="287" fill="none" stroke="${NAVY}" stroke-width="0.34" />
      ${ticks.join('\n')}
    </g>
  `;
}

function renderRegistrationMarkersSvg(spec: OmrLayoutSpec): string {
  return spec.markers
    .map((m) => {
      const midSize = Number((m.sizeMm * 0.45).toFixed(2));
      const coreSize = Number((m.sizeMm * 0.225).toFixed(2));
      const midOffset = (m.sizeMm - midSize) / 2;
      const coreOffset = (m.sizeMm - coreSize) / 2;
      return `
        <g data-marker="${m.id}">
          <rect x="${m.xMm}" y="${m.yMm}" width="${m.sizeMm}" height="${m.sizeMm}" fill="#000000" />
          <rect x="${(m.xMm + midOffset).toFixed(2)}" y="${(m.yMm + midOffset).toFixed(
        2
      )}" width="${midSize}" height="${midSize}" fill="#ffffff" />
          <rect x="${(m.xMm + coreOffset).toFixed(2)}" y="${(m.yMm + coreOffset).toFixed(
        2
      )}" width="${coreSize}" height="${coreSize}" fill="#000000" />
        </g>
      `;
    })
    .join('\n');
}

function renderColumnFramesAndHeadersSvg(
  spec: OmrLayoutSpec,
  pageQuestions: OmrQuestionCoordinateEntry[],
  pageNumber: number
): string {
  const grid = pageNumber === 1 ? spec.page1Grid : spec.continuationGrid;
  const activeCols = new Set(pageQuestions.map((q) => q.column));

  const boxTop = pageNumber === 1 ? 165.0 : grid.startYmm - 8.2;
  const boxHeight =
    pageNumber === 1
      ? 108.5
      : Math.max(20, grid.rowsPerColumn * grid.rowPitchMm + 11);

  const frames: string[] = [];
  if (pageNumber === 1) {
    frames.push(
      `<rect x="8" y="${boxTop}" width="194" height="${boxHeight}" fill="none" stroke="${NAVY}" stroke-width="0.32" />`
    );
  }

  for (let colIdx = 0; colIdx < grid.columns; colIdx += 1) {
    if (!activeCols.has(colIdx + 1)) continue;
    const colX = grid.colXmm[colIdx];
    const colW = grid.columnWidthMm - 0.3;

    const headerLabels = spec.optionLabels
      .map((label, optIdx) => {
        const cx =
          colX +
          spec.bubbleGeometry.firstBubbleOffsetXmm +
          optIdx * spec.bubbleGeometry.bubbleStepMm;
        return `<text x="${cx.toFixed(2)}" y="${(boxTop + 3.8).toFixed(
          2
        )}" text-anchor="middle" font-size="2.3" font-weight="700" fill="${NAVY}">${escapeXml(
          label
        )}</text>`;
      })
      .join('');

    frames.push(`
      <g>
        <rect x="${colX}" y="${boxTop.toFixed(2)}" width="${colW.toFixed(
      2
    )}" height="${boxHeight.toFixed(2)}" fill="none" stroke="${NAVY}" stroke-width="0.22" />
        <rect x="${(colX + 0.3).toFixed(2)}" y="${(boxTop + 0.3).toFixed(
      2
    )}" width="${(colW - 0.6).toFixed(2)}" height="5.0" fill="${PALE}" />
        <text x="${(colX + spec.bubbleGeometry.questionLabelOffsetXmm).toFixed(
          2
        )}" y="${(boxTop + 3.8).toFixed(
      2
    )}" text-anchor="middle" font-size="2.2" font-weight="700" fill="${NAVY}">Q.NO.</text>
        ${headerLabels}
      </g>
    `);
  }

  return frames.join('\n');
}

function renderQuestionsGridSvg(
  spec: OmrLayoutSpec,
  pageQuestions: OmrQuestionCoordinateEntry[]
): string {
  return pageQuestions
    .map((q) => {
      const qLabelX = q.colOriginXmm + spec.bubbleGeometry.questionLabelOffsetXmm + 2.5;
      const colW = spec.page1Grid.columnWidthMm - 0.9;
      const isAlternate = q.row % 2 === 0;
      const rowBg = isAlternate
        ? `<rect x="${(q.colOriginXmm + 0.3).toFixed(2)}" y="${(q.rowCenterYmm - 2.25).toFixed(
            2
          )}" width="${colW.toFixed(2)}" height="4.5" fill="${SOFTGRAY}" />`
        : '';

      const bubbles = q.bubbles
        .map(
          (b) => `
          <g>
            <circle cx="${b.cxMm}" cy="${b.cyMm}" r="${b.radiusMm}" fill="#ffffff" stroke="${NAVY}" stroke-width="0.24" />
            <text x="${b.cxMm}" y="${(b.cyMm + 0.58).toFixed(
            2
          )}" text-anchor="middle" font-size="1.6" font-weight="500" fill="${GRAYLINE}">${escapeXml(
            b.label
          )}</text>
          </g>
        `
        )
        .join('');

      return `
        <g data-question="${q.printedQuestionNumber}">
          ${rowBg}
          <text x="${qLabelX.toFixed(2)}" y="${(q.rowCenterYmm + 0.9).toFixed(
        2
      )}" text-anchor="end" font-size="2.65" font-weight="700" fill="${NAVY}">${q.printedQuestionNumber}</text>
          ${bubbles}
        </g>
      `;
    })
    .join('\n');
}

function renderPageHeaderSvg(
  input: OmrRenderSheetInput,
  pageNumber: number
): string {
  const { school, exam, sheet } = input;
  const subTitle = [school.city, school.state, school.board].filter(Boolean).join(', ');
  const sessionText = exam.academicSessionName
    ? `SESSION ${exam.academicSessionName.toUpperCase()}`
    : '';
  const examLine = [exam.title.toUpperCase(), sessionText].filter(Boolean).join('  --  ');

  return `
    <g>
      <rect x="13" y="7.5" width="184" height="24" rx="1.0" fill="${PALE}" stroke="none" />

      <text x="36" y="17.2" text-anchor="start" font-size="${
        exam.title.length > 26 ? '3.4' : exam.title.length > 20 ? '4.0' : '4.8'
      }" font-weight="800" fill="${NAVY}">${escapeXml(
        exam.title.toUpperCase()
      )}</text>
      <text x="36" y="23.5" text-anchor="start" font-size="2.85" font-weight="600" fill="#252A35">By ${escapeXml(
        school.name
      )}</text>

      <!-- OMR Answer Sheet Pink Badge -->
      <rect x="142" y="10.5" width="51" height="9.5" rx="0.6" fill="${BLUE}" />
      <text x="167.5" y="16.7" text-anchor="middle" font-size="3.1" font-weight="800" fill="#ffffff">OMR ANSWER SHEET</text>
      <text x="167.5" y="25.2" text-anchor="middle" font-size="2.2" font-weight="700" fill="${NAVY}">READ INSTRUCTIONS CAREFULLY</text>
    </g>
  `;
}

function renderPage1IdentityAndQrSvg(input: OmrRenderSheetInput): string {
  const { school, exam, student, sheet, qrSvgMarkup } = input;
  const qrZone = sheet.spec.qrZones.page1;

  const isSample = student.fullName.trim().toUpperCase() === 'SAMPLE STUDENT';
  const nameChars = isSample
    ? []
    : student.fullName.trim().toUpperCase().slice(0, 26).split('');

  const nameBoxes = Array.from({ length: 26 }, (_, i) => {
    const x = 10 + 7.35 * i;
    const ch = nameChars[i] || '';
    const charText = ch.trim()
      ? `<text x="${(x + 3.35).toFixed(2)}" y="45.4" text-anchor="middle" font-size="3.2" font-weight="800" fill="${NAVY}">${escapeXml(
          ch
        )}</text>`
      : '';
    return `<rect x="${x.toFixed(2)}" y="40.5" width="6.7" height="7" fill="#ffffff" stroke="${GRAYLINE}" stroke-width="0.2" />${charText}`;
  }).join('');

  const testDateChars = formatDdmmyyChars(exam.examDate);
  const dobChars = isSample ? null : formatDdmmyyChars(student.dateOfBirth);
  const dateTemplate = ['D', 'D', 'M', 'M', 'Y', 'Y'];

  const testDateBoxes = dateTemplate
    .map((letter, i) => {
      const x = 10.5 + 6.5 * i;
      const val = testDateChars?.[i];
      return `
        <rect x="${x.toFixed(2)}" y="73.5" width="6.2" height="8" fill="#ffffff" stroke="${GRAYLINE}" stroke-width="0.24" />
        <text x="${(x + 3.1).toFixed(2)}" y="78.8" text-anchor="middle" font-size="2.9" font-weight="700" fill="${
          val ? NAVY : GRAYLINE
        }">${escapeXml(val || letter)}</text>
      `;
    })
    .join('');

  const dobBoxes = dateTemplate
    .map((letter, i) => {
      const x = 58 + 6.5 * i;
      const val = dobChars?.[i];
      return `
        <rect x="${x.toFixed(2)}" y="73.5" width="6.2" height="8" fill="#ffffff" stroke="${GRAYLINE}" stroke-width="0.24" />
        <text x="${(x + 3.1).toFixed(2)}" y="78.8" text-anchor="middle" font-size="2.9" font-weight="700" fill="${
          val ? NAVY : GRAYLINE
        }">${escapeXml(val || letter)}</text>
      `;
    })
    .join('');

  // CORRECT & WRONG sample circles
  const correctCircles = [0, 1, 2, 3]
    .map((i) => {
      const cx = 135 + 4.8 * i;
      return `<circle cx="${cx}" cy="96.2" r="1.45" fill="${
        i === 1 ? NAVY : '#ffffff'
      }" stroke="${NAVY}" stroke-width="0.25" />`;
    })
    .join('');

  const wrongCircles = [0, 1, 2, 3]
    .map((i) => {
      const cx = 135 + 4.8 * i;
      return `
        <circle cx="${cx}" cy="105.5" r="1.45" fill="#ffffff" stroke="${NAVY}" stroke-width="0.25" />
        <text x="${cx}" y="106.4" text-anchor="middle" font-size="2.2" font-weight="700" fill="${NAVY}">X</text>
      `;
    })
    .join('');

  // Registration No. (4 columns x 0-9)
  const regDigits = isSample
    ? []
    : extractNumericSuffix(student.rollNo || student.admissionNo, 4);
  const regPanel = [0, 1, 2, 3]
    .map((c) => {
      const x = 14.5 + 10.3 * c;
      const digitVal = regDigits[c] || '';
      const bubbles = Array.from({ length: 10 }, (_, d) => {
        const y = 105.5 + 5.2 * d;
        const isFilled = digitVal === String(d);
        return `
          <circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="1.65" fill="${isFilled ? NAVY : '#ffffff'}" stroke="${isFilled ? NAVY : GRAYLINE}" stroke-width="0.22" />
          ${isFilled ? '' : `<text x="${x.toFixed(2)}" y="${(y + 0.7).toFixed(2)}" text-anchor="middle" font-size="1.95" fill="${NAVY}">${d}</text>`}
        `;
      }).join('');
      return `
        <rect x="${(x - 2.3).toFixed(2)}" y="97" width="4.6" height="4.4" rx="0.3" fill="#ffffff" stroke="${BLUE}" stroke-width="0.26" />
        ${
          digitVal
            ? `<text x="${x.toFixed(2)}" y="100.2" text-anchor="middle" font-size="2.6" font-weight="800" fill="${NAVY}">${escapeXml(
                digitVal
              )}</text>`
            : ''
        }
        ${bubbles}
      `;
    })
    .join('');

  // Class (1-9)
  const classNumLabel = isSample
    ? ''
    : extractClassNumberLabel(student.className || exam.className);
  const classBubbles = Array.from({ length: 9 }, (_, idx) => {
    const d = idx + 1;
    const y = 105.5 + 5.5 * idx;
    const isFilled = classNumLabel === String(d);
    return `
      <circle cx="66" cy="${y.toFixed(2)}" r="1.65" fill="${isFilled ? NAVY : '#ffffff'}" stroke="${isFilled ? NAVY : GRAYLINE}" stroke-width="0.22" />
      ${isFilled ? '' : `<text x="66" y="${(y + 0.7).toFixed(2)}" text-anchor="middle" font-size="1.95" fill="${NAVY}">${d}</text>`}
    `;
  }).join('');

  // Registered Mobile Number (10 columns x 0-9)
  const mobileDigits = isSample
    ? []
    : String(student.mobileNumber || '').replace(/\D/g, '').slice(-10).split('');
  const mobilePanel = Array.from({ length: 10 }, (_, c) => {
    const x = 87.5 + 11.8 * c;
    const mVal = mobileDigits[c] || '';
    const bubbles = Array.from({ length: 10 }, (_, d) => {
      const y = 105.5 + 5.2 * d;
      const isFilled = mVal === String(d);
      return `
        <circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="1.65" fill="${isFilled ? NAVY : '#ffffff'}" stroke="${isFilled ? NAVY : GRAYLINE}" stroke-width="0.22" />
        ${isFilled ? '' : `<text x="${x.toFixed(2)}" y="${(y + 0.7).toFixed(2)}" text-anchor="middle" font-size="1.95" fill="${NAVY}">${d}</text>`}
      `;
    }).join('');
    return `
      <rect x="${(x - 2.1).toFixed(2)}" y="97" width="4.2" height="4.4" rx="0.3" fill="#ffffff" stroke="${BLUE}" stroke-width="0.26" />
      ${
        mVal
          ? `<text x="${x.toFixed(2)}" y="100.2" text-anchor="middle" font-size="2.5" font-weight="800" fill="${NAVY}">${escapeXml(
              mVal
            )}</text>`
          : ''
      }
      ${bubbles}
    `;
  }).join('');

  const centerText = isSample
    ? ''
    : [school.name, school.city].filter(Boolean).join(', ');

  return `
    <g data-student-name="${escapeXml(student.fullName.toUpperCase())}">
      <!-- STUDENT NAME - 26 BOXES -->
      <rect x="8" y="34.5" width="194" height="15.5" rx="0.5" fill="#ffffff" stroke="${NAVY}" stroke-width="0.28" />
      <text x="10" y="38.2" font-size="2.35" font-weight="700" fill="${NAVY}">STUDENT NAME (IN ENGLISH CAPITAL LETTERS ONLY)</text>
      ${nameBoxes}

      <!-- COMBINED CENTER NAME / DATES (LEFT) + INSTRUCTIONS / QR (RIGHT) -->
      <rect x="8" y="52" width="194" height="36" rx="0.5" fill="#ffffff" stroke="${NAVY}" stroke-width="0.3" />
      <line x1="104" y1="52" x2="104" y2="88" stroke="${NAVY}" stroke-width="0.28" />

      <!-- Left: Center Name + Test Date + DOB -->
      <text x="10.5" y="56" font-size="2.35" font-weight="700" fill="${NAVY}">CENTER NAME</text>
      <rect x="10.5" y="58" width="91" height="9.5" rx="0.4" fill="#ffffff" stroke="${BLUE}" stroke-width="0.25" />
      ${
        centerText
          ? `<text x="12.5" y="64" font-size="2.6" font-weight="600" fill="${NAVY}">${escapeXml(
              centerText
            )}</text>`
          : ''
      }
      <text x="10.5" y="72" font-size="2.3" font-weight="700" fill="${NAVY}">TEST DATE</text>
      <text x="58" y="72" font-size="2.3" font-weight="700" fill="${NAVY}">DATE OF BIRTH</text>
      ${testDateBoxes}
      ${dobBoxes}

      <!-- Right: Instructions + Correct/Wrong + QR -->
      <text x="106.5" y="56" font-size="2.35" font-weight="700" fill="${NAVY}">INSTRUCTIONS :</text>
      <text x="106.5" y="60.5" font-size="2.1" fill="#0f172a">1. Use Blue or Black ball point pen only.</text>
      <text x="106.5" y="64.5" font-size="2.1" fill="#0f172a">2. Fill Roll, Class &amp; Mobile and darken circles.</text>
      <text x="106.5" y="68.5" font-size="2.1" fill="#0f172a">3. Once marked, no change is allowed.</text>
      <text x="106.5" y="72.5" font-size="2.1" fill="#0f172a">4. Do not fold, tear, staple or make stray marks.</text>

      <text x="106.5" y="79" font-size="2.2" font-weight="700" fill="${NAVY}">CORRECT:</text>
      <circle cx="122" cy="78.2" r="1.25" fill="${BLUE}" />
      <circle cx="126.5" cy="78.2" r="1.25" fill="#ffffff" stroke="${BLUE}" stroke-width="0.3" />
      <text x="134" y="79" font-size="2.2" font-weight="700" fill="${NAVY}">WRONG:</text>
      <circle cx="147" cy="78.2" r="1.25" fill="#ffffff" stroke="${BLUE}" stroke-width="0.3" />
      <line x1="146.1" y1="77.3" x2="147.9" y2="79.1" stroke="${BLUE}" stroke-width="0.3" />
      <line x1="146.1" y1="79.1" x2="147.9" y2="77.3" stroke="${BLUE}" stroke-width="0.3" />

      <!-- COMPACT QR VERIFICATION CARD (Inside Instructions Panel) -->
      <rect x="174.5" y="53.5" width="25.5" height="27.5" rx="0.6" fill="#ffffff" stroke="${NAVY}" stroke-width="0.28" />
      <rect x="176.2" y="54.8" width="22" height="22" fill="#ffffff" />
      ${sanitizeQrSvg(qrSvgMarkup, 176.2, 54.8, 22)}
      <text x="187.25" y="79.5" text-anchor="middle" font-size="1.65" font-weight="700" fill="${NAVY}">QR · ${escapeXml(
        sheet.tokenHint
      )}</text>

      <!-- THREE ALIGNED IDENTIFICATION PANELS -->
      <rect x="8" y="91" width="44" height="66" rx="0.6" fill="#ffffff" stroke="${NAVY}" stroke-width="0.3" />
      <text x="30" y="94.7" text-anchor="middle" font-size="2.35" font-weight="700" fill="${NAVY}">REGISTRATION NO.</text>
      ${regPanel}

      <rect x="54" y="91" width="24" height="66" rx="0.6" fill="#ffffff" stroke="${NAVY}" stroke-width="0.3" />
      <text x="66" y="94.7" text-anchor="middle" font-size="2.35" font-weight="700" fill="${NAVY}">CLASS</text>
      <rect x="62.5" y="97" width="7" height="4.4" rx="0.3" fill="#ffffff" stroke="${BLUE}" stroke-width="0.26" />
      ${
        classNumLabel
          ? `<text x="66" y="100.2" text-anchor="middle" font-size="2.5" font-weight="800" fill="${NAVY}">${escapeXml(
              classNumLabel
            )}</text>`
          : ''
      }
      ${classBubbles}

      <rect x="80" y="91" width="122" height="66" rx="0.6" fill="#ffffff" stroke="${NAVY}" stroke-width="0.3" />
      <text x="141" y="94.7" text-anchor="middle" font-size="2.35" font-weight="700" fill="${NAVY}">REGISTERED MOBILE NUMBER</text>
      ${mobilePanel}

      <!-- SOFT PINK ANSWER BANNER -->
      <rect x="8" y="160" width="194" height="6.2" rx="0.5" fill="${SOFTGRAY}" stroke="${BLUE}" stroke-width="0.35" />
      <text x="105" y="164.1" text-anchor="middle" font-size="2.55" font-weight="700" fill="${NAVY}">MARK YOUR ANSWERS WITH HB PENCIL / BLUE OR BLACK BALL PEN ONLY</text>
    </g>
  `;
}

function renderContinuationStripSvg(input: OmrRenderSheetInput, pageNumber: number): string {
  const { student, sheet, qrSvgMarkup } = input;
  const qrZone = sheet.spec.qrZones.continuation;
  return `
    <g>
      <rect x="8" y="34.5" width="159" height="25.5" rx="0.8" fill="${SOFTGRAY}" stroke="${NAVY}" stroke-width="0.3" />
      <text x="11" y="40.5" font-size="2.4" font-weight="700" fill="${BLUE}">CONTINUATION SHEET · PAGE ${pageNumber} OF ${
    sheet.pageCount
  }</text>
      <text x="11" y="47" font-size="3.4" font-weight="800" fill="${NAVY}">${escapeXml(
        student.fullName.toUpperCase()
      )}</text>
      <text x="11" y="53" font-size="2.6" font-weight="700" fill="#334155">Roll: ${escapeXml(
        student.rollNo || '-'
      )}  |  Adm: ${escapeXml(student.admissionNo)}  |  Sec: ${escapeXml(
    student.sectionName || 'All'
  )}  |  Paper Set: ${escapeXml(sheet.paperSetCode)}</text>
      <text x="11" y="57.5" font-size="2.0" fill="${GRAYLINE}">Template: ${escapeXml(
        sheet.templateCode
      )} v${escapeXml(sheet.templateVersion)} · Ref: ${escapeXml(sheet.tokenHint)}</text>

      <rect x="169" y="34.5" width="33" height="25.5" rx="0.8" fill="#ffffff" stroke="${NAVY}" stroke-width="0.3" />
      ${sanitizeQrSvg(qrSvgMarkup, qrZone.xMm + 3.5, qrZone.yMm, qrZone.sizeMm - 2)}
    </g>
  `;
}

function renderSignaturesAndFooterSvg(
  input: OmrRenderSheetInput,
  pageNumber: number
): string {
  const { exam, sheet } = input;
  return `
    <g>
      <!-- SIGNATURE PANELS -->
      <rect x="13" y="274" width="89" height="11" rx="0.5" fill="#ffffff" stroke="${NAVY}" stroke-width="0.28" />
      <text x="57.5" y="277.6" text-anchor="middle" font-size="2.2" font-weight="700" fill="${NAVY}">SIGNATURE OF CANDIDATE</text>
      <line x1="18" y1="283.2" x2="97" y2="283.2" stroke="${GRAYLINE}" stroke-width="0.2" />

      <rect x="108" y="274" width="89" height="11" rx="0.5" fill="#ffffff" stroke="${NAVY}" stroke-width="0.28" />
      <text x="152.5" y="277.6" text-anchor="middle" font-size="2.2" font-weight="700" fill="${NAVY}">SIGNATURE OF INVIGILATOR</text>
      <line x1="113" y1="283.2" x2="192" y2="283.2" stroke="${GRAYLINE}" stroke-width="0.2" />

      <!-- FOOTER -->
      <text x="105" y="289.2" text-anchor="middle" font-size="2.1" font-weight="600" fill="${GRAYLINE}">${escapeXml(
        exam.title.toUpperCase()
      )}  |  OMR ANSWER SHEET  |  SET ${escapeXml(sheet.paperSetCode)}  |  PAGE ${pageNumber} OF ${
    sheet.pageCount
  }</text>
    </g>
  `;
}

export function renderOmrSheetPagesHtml(input: OmrRenderSheetInput): string {
  const { sheet, school } = input;
  const pages: string[] = [];

  for (let pageNum = 1; pageNum <= sheet.pageCount; pageNum += 1) {
    const pageQuestions = sheet.questions.filter((q) => q.page === pageNum);
    const svgContent = `
      <svg class="omr-svg-layer" viewBox="0 0 210 297" xmlns="http://www.w3.org/2000/svg">
        ${renderBorderAndTimingTracksSvg()}
        ${renderRegistrationMarkersSvg(sheet.spec)}
        ${renderPageHeaderSvg(input, pageNum)}
        ${
          pageNum === 1
            ? renderPage1IdentityAndQrSvg(input)
            : renderContinuationStripSvg(input, pageNum)
        }
        ${renderColumnFramesAndHeadersSvg(sheet.spec, pageQuestions, pageNum)}
        ${renderQuestionsGridSvg(sheet.spec, pageQuestions)}
        ${renderSignaturesAndFooterSvg(input, pageNum)}
      </svg>
    `;

    const logoOverlay = school.logoUrl
      ? `<div class="omr-logo-overlay"><img src="${escapeXml(
          school.logoUrl
        )}" alt="School Logo" /></div>`
      : `<div class="omr-logo-overlay"><span style="font-size:3.2mm;font-weight:800;color:#132b42;text-align:center;">${escapeXml(
          school.schoolCode.slice(0, 6)
        )}</span></div>`;

    pages.push(`
      <section class="omr-a4-page" data-omr-sheet="${escapeXml(
        sheet.id
      )}" data-page="${pageNum}">
        ${svgContent}
        ${logoOverlay}
      </section>
    `);
  }

  return pages.join('\n');
}

export function renderOmrDocumentHtml(
  sheets: OmrRenderSheetInput[],
  title = 'SchoolIQ Personalized OMR Sheet'
): string {
  const body = sheets.map((s) => renderOmrSheetPagesHtml(s)).join('\n');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeXml(title)}</title>
  <style>${OMR_A4_DOCUMENT_CSS}</style>
</head>
<body>
  ${body}
</body>
</html>`;
}

export async function compileHtmlToA4PdfBuffer(html: string): Promise<Buffer> {
  const browserPath = findHeadlessPdfBrowser();
  if (!browserPath) {
    throw new Error(
      'Headless Chrome/Edge binary not found for PDF compilation on this host.'
    );
  }

  const tmpDir = path.join(os.tmpdir(), `schooliq-omr-${crypto.randomUUID()}`);
  await fsp.mkdir(tmpDir, { recursive: true });
  const htmlPath = path.join(tmpDir, 'omr.html');
  const pdfPath = path.join(tmpDir, 'omr.pdf');

  try {
    await fsp.writeFile(htmlPath, html, 'utf8');
    const fileUrl = `file:///${htmlPath.replace(/\\/g, '/')}`;
    await execFileAsync(
      browserPath,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--disable-extensions',
        '--disable-background-networking',
        '--disable-sync',
        '--disable-default-apps',
        '--no-first-run',
        '--mute-audio',
        '--no-pdf-header-footer',
        '--print-to-pdf-no-header',
        `--print-to-pdf=${pdfPath}`,
        fileUrl,
      ],
      { timeout: 60000 }
    );
    return await fsp.readFile(pdfPath);
  } finally {
    await fsp.rm(tmpDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

