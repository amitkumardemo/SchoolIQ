import type { BirthdayCardRenderInput } from './birthday-card-renderer.util.js';

interface ClassicPalette {
  mode: 'ROYAL_BLUE' | 'ROYAL_PURPLE' | 'JUNIOR_CARTOON' | 'SCHOOL_CELEBRATION' | 'STAFF';
  isDark: boolean;
  bgStops: [string, string, string];
  headerTextColor: string;
  taglineSubColor: string;
  mottoColor: string;
  happyFill: string;
  birthdayFill: string;
  birthdayStroke: string;
  messageColor: string;
  ribbonTextColor: string;
  wishTextColor: string;
  balloonPalette: [string, string, string, string];
}

const CLASSIC_PALETTES: Record<ClassicPalette['mode'], ClassicPalette> = {
  ROYAL_BLUE: {
    mode: 'ROYAL_BLUE',
    isDark: true,
    bgStops: ['#04143E', '#082A7B', '#051544'],
    headerTextColor: '#FFFFFF',
    taglineSubColor: '#E2E8F0',
    mottoColor: '#FFFFFF',
    happyFill: '#FFFFFF',
    birthdayFill: 'url(#goldScriptGrad)',
    birthdayStroke: '#8A5A00',
    messageColor: '#F8FAFC',
    ribbonTextColor: '#0A1E4E',
    wishTextColor: '#0A1E4E',
    balloonPalette: ['#EAB308', '#1D4ED8', '#F1F5F9', '#0EA5E9'],
  },
  ROYAL_PURPLE: {
    mode: 'ROYAL_PURPLE',
    isDark: true,
    bgStops: ['#2A074F', '#56108D', '#2D0757'],
    headerTextColor: '#FFFFFF',
    taglineSubColor: '#F3E8FF',
    mottoColor: '#FFFFFF',
    happyFill: '#FFFFFF',
    birthdayFill: 'url(#goldScriptGrad)',
    birthdayStroke: '#784800',
    messageColor: '#FAF5FF',
    ribbonTextColor: '#2E0954',
    wishTextColor: '#FFFFFF',
    balloonPalette: ['#9333EA', '#F59E0B', '#F1F5F9', '#7E22CE'],
  },
  JUNIOR_CARTOON: {
    mode: 'JUNIOR_CARTOON',
    isDark: false,
    bgStops: ['#7DD3FC', '#E0F2FE', '#BAE6FD'],
    headerTextColor: '#071B4B',
    taglineSubColor: '#0F2E6E',
    mottoColor: '#071B4B',
    happyFill: '#EC226B',
    birthdayFill: '#0F4CBD',
    birthdayStroke: '#FFFFFF',
    messageColor: '#0F2557',
    ribbonTextColor: '#071B4B',
    wishTextColor: '#FFFFFF',
    balloonPalette: ['#F43F5E', '#3B82F6', '#FACC15', '#A855F7'],
  },
  SCHOOL_CELEBRATION: {
    mode: 'SCHOOL_CELEBRATION',
    isDark: false,
    bgStops: ['#FFFFFF', '#EFF6FF', '#F8FAFC'],
    headerTextColor: '#081D52',
    taglineSubColor: '#1E3A8A',
    mottoColor: '#081D52',
    happyFill: '#0A2568',
    birthdayFill: '#0A2568',
    birthdayStroke: '#FFFFFF',
    messageColor: '#0F295C',
    ribbonTextColor: '#081D52',
    wishTextColor: '#FFFFFF',
    balloonPalette: ['#1E40AF', '#EAB308', '#E2E8F0', '#0EA5E9'],
  },
  STAFF: {
    mode: 'STAFF',
    isDark: true,
    bgStops: ['#04143E', '#0A2D82', '#051544'],
    headerTextColor: '#FFFFFF',
    taglineSubColor: '#E2E8F0',
    mottoColor: '#FDE68A',
    happyFill: '#FFFFFF',
    birthdayFill: 'url(#goldScriptGrad)',
    birthdayStroke: '#8A5A00',
    messageColor: '#F8FAFC',
    ribbonTextColor: '#0A1E4E',
    wishTextColor: '#0A1E4E',
    balloonPalette: ['#EAB308', '#1D4ED8', '#F1F5F9', '#60A5FA'],
  },
};

function escapeXml(value: string | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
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

function wrapTextLines(text: string, maxCharsPerLine: number, maxLines: number): string[] {
  const paragraphs = String(text || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((p) => p.trim());
  const lines: string[] = [];
  for (const para of paragraphs) {
    if (!para) {
      if (lines.length > 0 && lines[lines.length - 1] !== '') lines.push('');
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

function splitSchoolNameLines(name: string): [string, string] {
  const clean = String(name || 'SHREE RAM PUBLIC SCHOOL').trim().toUpperCase();
  const words = clean.split(/\s+/);
  if (words.length <= 2) return [clean, ''];
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
}

function renderDefaultShieldSvg(x: number, y: number, w: number, h: number): string {
  return `
    <g transform="translate(${x}, ${y}) scale(${(w / 100).toFixed(3)}, ${(h / 108).toFixed(3)})">
      <path d="M16,4 L84,4 C85,15 92,19 96,20 L96,62 C96,86 72,100 50,106 C28,100 4,86 4,62 L4,20 C8,19 15,15 16,4 Z" fill="#0E4B68"/>
      <path d="M20,9 L80,9 C82,19 88,23 91,24 L91,61 C91,82 70,94 50,100 C30,94 9,82 9,61 L9,24 C12,23 18,19 20,9 Z" fill="none" stroke="#FFFFFF" stroke-width="2.2"/>
      <circle cx="50" cy="49" r="26" fill="#F7C67E"/>
      <path d="M47,62 C36,56 32,42 48,18 C43,34 45,48 48,60 Z" fill="#FFFFFF"/>
      <path d="M51,62 C44,50 47,36 56,22 C63,34 61,50 53,61 Z" fill="#FFFFFF"/>
      <path d="M56,62 C57,50 61,40 68,34 C72,44 68,56 58,62 Z" fill="#FFFFFF"/>
      <path d="M25,65 Q38,61 50,66 Q62,61 75,65 L75,75 Q62,71 50,76 Q38,71 25,75 Z" fill="#C2783B"/>
      <path d="M27,62 Q39,58 50,63 Q61,58 73,62 L73,72 Q61,68 50,73 Q39,68 27,72 Z" fill="#F5EFE6" stroke="#D6C7B2" stroke-width="1"/>
      <text x="50" y="85" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="6.5" font-weight="600" fill="#FFFFFF" letter-spacing="1.4">SINCE</text>
      <text x="50" y="95" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="11.5" font-weight="700" fill="#FFFFFF" letter-spacing="1.6">2012</text>
    </g>
  `;
}

function buildCommonDefs(p: ClassicPalette): string {
  return `
  <defs>
    <linearGradient id="cardBgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${p.bgStops[0]}"/>
      <stop offset="52%" stop-color="${p.bgStops[1]}"/>
      <stop offset="100%" stop-color="${p.bgStops[2]}"/>
    </linearGradient>
    <radialGradient id="centerGlow" cx="55%" cy="48%" r="55%">
      <stop offset="0%" stop-color="${p.isDark ? '#3B82F6' : '#FFFFFF'}" stop-opacity="${p.mode === 'ROYAL_PURPLE' ? '0.28' : p.isDark ? '0.24' : '0.65'}"/>
      <stop offset="100%" stop-color="${p.bgStops[2]}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="goldMetallic" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFF3B0"/>
      <stop offset="28%" stop-color="#F7C948"/>
      <stop offset="62%" stop-color="#D49B1A"/>
      <stop offset="100%" stop-color="#FCE38A"/>
    </linearGradient>
    <linearGradient id="goldRibbonGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FDE68A"/>
      <stop offset="45%" stop-color="#F5B82E"/>
      <stop offset="100%" stop-color="#D98A08"/>
    </linearGradient>
    <linearGradient id="goldScriptGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFF7C2"/>
      <stop offset="45%" stop-color="#FBBF24"/>
      <stop offset="100%" stop-color="#CA8A04"/>
    </linearGradient>
    <linearGradient id="creamPlaqueGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFBEB"/>
      <stop offset="100%" stop-color="#FDE68A"/>
    </linearGradient>
    <linearGradient id="navyRibbonGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#071B4B"/>
      <stop offset="50%" stop-color="#133D94"/>
      <stop offset="100%" stop-color="#071B4B"/>
    </linearGradient>
    <filter id="softShadow" x="-15%" y="-15%" width="130%" height="135%">
      <feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#020617" flood-opacity="0.35"/>
    </filter>
    <filter id="textShadow" x="-10%" y="-10%" width="120%" height="130%">
      <feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#020617" flood-opacity="0.48"/>
    </filter>
  </defs>`;
}

function renderLaurelWreathSvg(cx: number, cy: number, r: number): string {
  const pairs: string[] = [];
  for (let i = 0; i < 12; i++) {
    const degRight = -58 + i * 11;
    const degLeft = 180 - degRight;
    for (const deg of [degRight, degLeft]) {
      const rad = (deg * Math.PI) / 180;
      const lx = cx + (r + 12) * Math.cos(rad);
      const ly = cy + (r + 12) * Math.sin(rad);
      const rot = deg + 90;
      pairs.push(
        `<ellipse cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" rx="7.5" ry="15" transform="rotate(${rot.toFixed(1)} ${lx.toFixed(1)} ${ly.toFixed(1)})" fill="url(#goldMetallic)" stroke="#9A6700" stroke-width="0.9"/>`
      );
    }
  }
  return `<g>${pairs.join('')}</g>`;
}

function renderCrownSvg(cx: number, topY: number, scale = 1): string {
  return `
    <g transform="translate(${cx}, ${topY}) scale(${scale})" filter="url(#softShadow)">
      <path d="M-46,24 L-54,-12 L-24,6 L0,-24 L24,6 L54,-12 L46,24 Z" fill="url(#goldMetallic)" stroke="#925E00" stroke-width="2.2" stroke-linejoin="round"/>
      <rect x="-46" y="22" width="92" height="12" rx="5" fill="url(#goldRibbonGrad)" stroke="#925E00" stroke-width="2"/>
      <circle cx="-54" cy="-14" r="5" fill="#FDE68A" stroke="#925E00" stroke-width="1.5"/>
      <circle cx="0" cy="-26" r="6" fill="#FDE68A" stroke="#925E00" stroke-width="1.5"/>
      <circle cx="54" cy="-14" r="5" fill="#FDE68A" stroke="#925E00" stroke-width="1.5"/>
      <circle cx="0" cy="8" r="4.5" fill="#DC2626"/>
      <circle cx="-24" cy="14" r="3.5" fill="#2563EB"/>
      <circle cx="24" cy="14" r="3.5" fill="#2563EB"/>
    </g>
  `;
}

function renderBowSvg(cx: number, cy: number): string {
  return `
    <g transform="translate(${cx}, ${cy})" filter="url(#softShadow)">
      <path d="M-12,8 L-48,46 L-34,48 L-28,62 L-2,14 Z" fill="url(#goldRibbonGrad)" stroke="#9A6700" stroke-width="1.5"/>
      <path d="M12,8 L48,46 L34,48 L28,62 L2,14 Z" fill="url(#goldRibbonGrad)" stroke="#9A6700" stroke-width="1.5"/>
      <path d="M-8,0 C-38,-28 -68,-22 -64,6 C-60,28 -26,22 -8,8 Z" fill="url(#goldMetallic)" stroke="#9A6700" stroke-width="1.8"/>
      <path d="M8,0 C38,-28 68,-22 64,6 C60,28 26,22 8,8 Z" fill="url(#goldMetallic)" stroke="#9A6700" stroke-width="1.8"/>
      <rect x="-13" y="-12" width="26" height="24" rx="8" fill="url(#goldRibbonGrad)" stroke="#9A6700" stroke-width="1.8"/>
    </g>
  `;
}

function renderPhotoFrameSvg(params: {
  cx: number;
  cy: number;
  r: number;
  photoUri?: string | null;
  initials: string;
  clipId: string;
  showPhoto: boolean;
  mode: ClassicPalette['mode'];
}): string {
  const { cx, cy, r, photoUri, initials, clipId, showPhoto, mode } = params;
  const hasWreath = mode === 'ROYAL_BLUE' || mode === 'ROYAL_PURPLE' || mode === 'STAFF';
  const crownTop = cy - r - 24;

  const innerPhoto =
    showPhoto && photoUri
      ? `
      <defs><clipPath id="${clipId}"><circle cx="${cx}" cy="${cy}" r="${r - 10}"/></clipPath></defs>
      <circle cx="${cx}" cy="${cy}" r="${r - 6}" fill="#E2E8F0"/>
      <image href="${escapeXml(photoUri)}" x="${cx - (r - 10)}" y="${cy - (r - 10)}" width="${(r - 10) * 2}" height="${(r - 10) * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>
    `
      : `
      <circle cx="${cx}" cy="${cy}" r="${r - 8}" fill="#DBEAFE"/>
      <text x="${cx}" y="${cy + 20}" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="${Math.round(r * 0.46)}" font-weight="900" fill="#1E3A8A">${escapeXml(initials)}</text>
    `;

  return `
    <g>
      ${hasWreath ? renderLaurelWreathSvg(cx, cy, r + 4) : ''}
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#goldMetallic)" stroke="#9A6700" stroke-width="2.5" filter="url(#softShadow)"/>
      <circle cx="${cx}" cy="${cy}" r="${r - 6}" fill="#FFFFFF"/>
      ${innerPhoto}
      ${mode === 'SCHOOL_CELEBRATION' ? renderBowSvg(cx, cy + r + 4) : renderCrownSvg(cx, crownTop, 0.92)}
    </g>
  `;
}

function renderBannerNamePlateSvg(params: {
  cx: number;
  topY: number;
  name: string;
  subLabel: string;
  mode: ClassicPalette['mode'];
  textColor: string;
  showMeta: boolean;
}): string {
  const { cx, topY, name, subLabel, mode, textColor, showMeta } = params;
  const cleanName = name.replace(/[\s\-–—.]+$/g, '').trim().slice(0, 26) || 'Student';
  const nameSize = cleanName.length > 18 ? 25 : cleanName.length > 13 ? 29 : 33;

  if (mode === 'SCHOOL_CELEBRATION') {
    return `
      <g transform="translate(${cx}, ${topY})" filter="url(#softShadow)">
        <path d="M-195,8 Q-90,-4 0,4 Q95,12 198,2 L188,46 Q90,56 -2,48 Q-98,42 -196,52 Z" fill="url(#goldMetallic)" opacity="0.45"/>
        <path d="M-175,16 Q-50,6 175,12 L166,86 Q20,96 -170,84 Z" fill="url(#goldRibbonGrad)" opacity="0.34"/>
        <text x="0" y="46" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="${nameSize}" font-weight="900" fill="${textColor}">${escapeXml(cleanName)}</text>
        ${showMeta && subLabel ? `<text x="0" y="78" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="21" font-weight="800" fill="#1E3A8A">${escapeXml(subLabel.slice(0, 30))}</text>` : ''}
      </g>
    `;
  }

  return `
    <g transform="translate(${cx}, ${topY})" filter="url(#softShadow)">
      <path d="M-220,18 L-164,12 L-170,74 L-226,82 L-202,50 Z" fill="#C97E04" stroke="#8A5500" stroke-width="1.5"/>
      <path d="M220,18 L164,12 L170,74 L226,82 L202,50 Z" fill="#C97E04" stroke="#8A5500" stroke-width="1.5"/>
      <path d="M-180,4 Q0,-10 180,4 L172,86 Q0,74 -172,86 Z" fill="url(#goldRibbonGrad)" stroke="#925E00" stroke-width="2"/>
      <text x="-152" y="48" text-anchor="middle" font-size="15" fill="#78350F">★</text>
      <text x="152" y="48" text-anchor="middle" font-size="15" fill="#78350F">★</text>
      <text x="0" y="39" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="${nameSize}" font-weight="900" fill="${textColor}">${escapeXml(cleanName)}</text>
      ${showMeta && subLabel ? `<text x="0" y="68" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="20" font-weight="800" fill="${textColor}">${escapeXml(subLabel.slice(0, 28))}</text>` : ''}
    </g>
  `;
}

function renderBalloonSvg(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
  ribbonLen = 85,
  border = 'rgba(255,255,255,0.35)'
): string {
  return `
    <g>
      <path d="M${cx},${cy + ry} Q${cx - 10},${cy + ry + ribbonLen * 0.35} ${cx + 8},${cy + ry + ribbonLen * 0.7} Q${cx - 6},${cy + ry + ribbonLen} ${cx + 6},${cy + ry + ribbonLen + 14}" fill="none" stroke="#F59E0B" stroke-width="2.4"/>
      <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${color}" stroke="${border}" stroke-width="1.6"/>
      <ellipse cx="${cx - rx * 0.32}" cy="${cy - ry * 0.32}" rx="${rx * 0.22}" ry="${ry * 0.16}" transform="rotate(-24 ${cx - rx * 0.32} ${cy - ry * 0.32})" fill="#FFFFFF" fill-opacity="0.62"/>
      <polygon points="${cx - 5},${cy + ry} ${cx + 5},${cy + ry} ${cx},${cy + ry - 7}" fill="${color}"/>
    </g>
  `;
}

function renderCakeAndGiftsCornerSvg(mode: ClassicPalette['mode'], W: number, H: number): string {
  if (mode === 'JUNIOR_CARTOON') {
    return `
      <path d="M0,${H - 138} Q280,${H - 175} 640,${H - 150} Q1000,${H - 120} ${W},${H - 165} L${W},${H} L0,${H} Z" fill="#65A30D"/>
      <path d="M0,${H - 95} Q360,${H - 125} 740,${H - 105} Q1050,${H - 80} ${W},${H - 110} L${W},${H} L0,${H} Z" fill="#4D7C0F"/>
      <g>
        <circle cx="255" cy="${H - 58}" r="9" fill="#FFFFFF"/><circle cx="255" cy="${H - 58}" r="4" fill="#FACC15"/>
        <circle cx="385" cy="${H - 42}" r="9" fill="#F9A8D4"/><circle cx="385" cy="${H - 42}" r="4" fill="#FACC15"/>
        <circle cx="770" cy="${H - 46}" r="8" fill="#F9A8D4"/><circle cx="770" cy="${H - 46}" r="3.5" fill="#FACC15"/>
      </g>
      <g transform="translate(82, ${H - 320})">
        <path d="M-36,-16 Q-36,-54 0,-54 Q36,-54 36,-16 Z" fill="#451A03"/>
        <circle cx="0" cy="-14" r="31" fill="#FDBA74" stroke="#78350F" stroke-width="2"/>
        <path d="M-29,-24 Q-10,-46 28,-24 Q10,-32 -29,-24 Z" fill="#451A03"/>
        <circle cx="-11" cy="-14" r="3.8" fill="#1E293B"/><circle cx="11" cy="-14" r="3.8" fill="#1E293B"/>
        <path d="M-11,-1 Q0,10 11,-1" fill="none" stroke="#9A3412" stroke-width="2.8" stroke-linecap="round"/>
        <rect x="-21" y="18" width="42" height="42" rx="8" fill="#FFFFFF" stroke="#1E3A8A" stroke-width="2"/>
        <polygon points="-4,20 4,20 7,50 0,56 -7,50" fill="#1D4ED8"/>
        <rect x="-21" y="58" width="42" height="28" rx="4" fill="#1E3A8A"/>
        <path d="M-21,26 L-46,-4" stroke="#FDBA74" stroke-width="10" stroke-linecap="round"/>
        <path d="M21,26 L44,-4" stroke="#FDBA74" stroke-width="10" stroke-linecap="round"/>
        <rect x="-17" y="86" width="11" height="28" rx="4" fill="#FDBA74"/>
        <rect x="6" y="86" width="11" height="28" rx="4" fill="#FDBA74"/>
        <ellipse cx="-11" cy="118" rx="13" ry="7" fill="#2563EB"/>
        <ellipse cx="11" cy="118" rx="13" ry="7" fill="#2563EB"/>
      </g>
      <g transform="translate(${W - 92}, ${H - 300})">
        <circle cx="28" cy="-34" r="9" fill="#EC4899"/>
        <path d="M-36,-14 Q-36,-52 0,-52 Q36,-52 36,-14 L34,12 L-34,12 Z" fill="#451A03"/>
        <circle cx="0" cy="-14" r="30" fill="#FDBA74" stroke="#78350F" stroke-width="2"/>
        <path d="M-28,-22 Q0,-44 28,-22 Q10,-32 -28,-22 Z" fill="#451A03"/>
        <circle cx="-10" cy="-14" r="3.8" fill="#1E293B"/><circle cx="10" cy="-14" r="3.8" fill="#1E293B"/>
        <path d="M-10,-1 Q0,9 10,-1" fill="none" stroke="#9A3412" stroke-width="2.8" stroke-linecap="round"/>
        <rect x="-19" y="16" width="38" height="34" rx="8" fill="#FFFFFF" stroke="#1E3A8A" stroke-width="2"/>
        <polygon points="-24,48 24,48 31,78 -31,78" fill="#1D4ED8"/>
        <path d="M-19,24 L-42,-4" stroke="#FDBA74" stroke-width="9" stroke-linecap="round"/>
        <path d="M19,24 L40,-4" stroke="#FDBA74" stroke-width="9" stroke-linecap="round"/>
      </g>
      <g transform="translate(26, ${H - 132})">
        <rect x="0" y="18" width="76" height="68" rx="8" fill="#0284C7" stroke="#0369A1" stroke-width="2"/>
        <rect x="-6" y="6" width="88" height="18" rx="5" fill="#38BDF8"/>
        <rect x="32" y="6" width="12" height="80" fill="#FACC15"/>
        <rect x="86" y="42" width="58" height="46" rx="6" fill="#EC4899"/>
        <rect x="110" y="42" width="10" height="46" fill="#FACC15"/>
      </g>
      <g transform="translate(${W - 140}, ${H - 132})">
        <rect x="0" y="28" width="68" height="60" rx="8" fill="#FACC15" stroke="#CA8A04" stroke-width="2"/>
        <rect x="28" y="28" width="12" height="60" fill="#EC4899"/>
        <rect x="48" y="12" width="64" height="70" rx="8" fill="#F43F5E"/>
        <rect x="74" y="12" width="12" height="70" fill="#FEF08A"/>
      </g>
      <g transform="translate(615, ${H - 148})" filter="url(#softShadow)">
        <ellipse cx="0" cy="108" rx="112" ry="20" fill="#E2E8F0"/>
        <rect x="-88" y="18" width="176" height="86" rx="18" fill="#FDE68A" stroke="#D97706" stroke-width="2.5"/>
        <path d="M-88,38 Q-58,62 -28,38 Q0,62 28,38 Q58,62 88,38 L88,16 L-88,16 Z" fill="#78350F"/>
        <rect x="-44" y="-22" width="10" height="38" rx="4" fill="#3B82F6"/>
        <rect x="-17" y="-28" width="10" height="44" rx="4" fill="#EC4899"/>
        <rect x="10" y="-22" width="10" height="38" rx="4" fill="#F59E0B"/>
        <rect x="37" y="-26" width="10" height="42" rx="4" fill="#22C55E"/>
        <ellipse cx="-39" cy="-32" rx="6" ry="11" fill="#FDE047"/>
        <ellipse cx="-12" cy="-38" rx="6" ry="11" fill="#FDE047"/>
        <ellipse cx="15" cy="-32" rx="6" ry="11" fill="#FDE047"/>
        <ellipse cx="42" cy="-36" rx="6" ry="11" fill="#FDE047"/>
      </g>
    `;
  }

  const cakeColor =
    mode === 'ROYAL_PURPLE'
      ? '#9333EA'
      : mode === 'SCHOOL_CELEBRATION'
        ? '#0284C7'
        : '#5C2B14';
  const giftPrimary = mode === 'ROYAL_PURPLE' ? '#7E22CE' : '#1D4ED8';
  const isTwoTier = mode === 'SCHOOL_CELEBRATION';

  return `
    <g transform="translate(${W - 248}, ${H - 256}) scale(0.88)" filter="url(#softShadow)">
      <rect x="-16" y="136" width="128" height="104" rx="10" fill="${giftPrimary}" stroke="#FBBF24" stroke-width="2"/>
      <rect x="40" y="136" width="16" height="104" fill="#FBBF24"/>
      <rect x="-16" y="178" width="128" height="14" fill="#FBBF24"/>
      <rect x="104" y="148" width="124" height="92" rx="10" fill="${giftPrimary}" stroke="#FBBF24" stroke-width="2"/>
      <rect x="158" y="148" width="16" height="92" fill="#FDE047"/>
      <ellipse cx="110" cy="142" rx="122" ry="18" fill="#E2E8F0"/>
      <rect x="18" y="64" width="184" height="76" rx="16" fill="${mode === 'SCHOOL_CELEBRATION' ? '#38BDF8' : '#FFF7ED'}" stroke="${cakeColor}" stroke-width="2.5"/>
      <path d="M18,86 Q48,110 78,86 Q110,112 142,86 Q172,110 202,86 L202,64 L18,64 Z" fill="${cakeColor}"/>
      ${
        isTwoTier
          ? `<rect x="48" y="14" width="124" height="52" rx="14" fill="#7DD3FC" stroke="#0284C7" stroke-width="2"/>
             <path d="M48,32 Q79,48 110,32 Q141,48 172,32 L172,14 L48,14 Z" fill="#0EA5E9"/>`
          : `<circle cx="50" cy="60" r="8" fill="#FBBF24"/><circle cx="84" cy="60" r="8" fill="#FBBF24"/><circle cx="116" cy="60" r="8" fill="#FBBF24"/><circle cx="150" cy="60" r="8" fill="#FBBF24"/><circle cx="178" cy="60" r="8" fill="#FBBF24"/>`
      }
      <rect x="64" y="${isTwoTier ? -24 : 16}" width="10" height="38" rx="3" fill="#FFFFFF" stroke="#2563EB" stroke-width="1.5"/>
      <rect x="94" y="${isTwoTier ? -30 : 10}" width="10" height="44" rx="3" fill="#FFFFFF" stroke="#F59E0B" stroke-width="1.5"/>
      <rect x="124" y="${isTwoTier ? -24 : 16}" width="10" height="38" rx="3" fill="#FFFFFF" stroke="#2563EB" stroke-width="1.5"/>
      <rect x="154" y="${isTwoTier ? -22 : 18}" width="10" height="36" rx="3" fill="#FFFFFF" stroke="#F59E0B" stroke-width="1.5"/>
      <ellipse cx="69" cy="${isTwoTier ? -36 : 4}" rx="6" ry="12" fill="#FEF08A"/>
      <ellipse cx="99" cy="${isTwoTier ? -42 : -2}" rx="6" ry="13" fill="#FEF08A"/>
      <ellipse cx="129" cy="${isTwoTier ? -36 : 4}" rx="6" ry="12" fill="#FEF08A"/>
      <ellipse cx="159" cy="${isTwoTier ? -34 : 6}" rx="6" ry="12" fill="#FEF08A"/>
    </g>
  `;
}

function renderWithBestWishesPlaque(params: {
  cx: number;
  y: number;
  schoolName: string;
  mode: ClassicPalette['mode'];
  wishTextColor: string;
}): string {
  const { cx, y, schoolName, mode, wishTextColor } = params;
  const cleanSchool = schoolName.slice(0, 34);
  if (mode === 'JUNIOR_CARTOON') {
    return `
      <g transform="translate(${cx}, ${y})" filter="url(#softShadow)">
        <path d="M-195,12 Q0,-10 195,12 L185,92 Q0,74 -185,92 Z" fill="#0B2358" stroke="#FFFFFF" stroke-dasharray="6,4" stroke-width="2"/>
        <text x="0" y="38" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="22" font-style="italic" font-weight="800" fill="#FFFFFF">With Best Wishes,</text>
        <text x="0" y="68" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="21" font-style="italic" font-weight="800" fill="#FEF08A">${escapeXml(cleanSchool)}</text>
      </g>
    `;
  }
  if (mode === 'SCHOOL_CELEBRATION') {
    return `
      <g transform="translate(${cx}, ${y})">
        <path d="M-185,6 Q0,-10 185,6 L174,52 Q0,38 -174,52 Z" fill="url(#navyRibbonGrad)" stroke="#FBBF24" stroke-width="1.8" filter="url(#softShadow)"/>
        <text x="0" y="32" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="22" font-style="italic" font-weight="800" fill="#FFFFFF">With Best Wishes</text>
        <text x="0" y="80" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="23" font-weight="900" fill="#071B4B">${escapeXml(cleanSchool)}</text>
      </g>
    `;
  }
  if (mode === 'ROYAL_PURPLE') {
    return `
      <g transform="translate(${cx}, ${y})" filter="url(#softShadow)">
        <rect x="-195" y="0" width="390" height="82" rx="41" fill="#2A074F" stroke="url(#goldMetallic)" stroke-width="3"/>
        <text x="0" y="34" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="22" font-style="italic" font-weight="800" fill="${wishTextColor}">With Best Wishes,</text>
        <text x="0" y="64" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="21" font-style="italic" font-weight="800" fill="#FDE68A">${escapeXml(cleanSchool)}</text>
      </g>
    `;
  }
  return `
    <g transform="translate(${cx}, ${y})" filter="url(#softShadow)">
      <rect x="-195" y="0" width="390" height="82" rx="26" fill="url(#creamPlaqueGrad)" stroke="#D4AF37" stroke-width="2.5"/>
      <text x="0" y="34" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="22" font-style="italic" font-weight="800" fill="${wishTextColor}">With Best Wishes,</text>
      <text x="0" y="64" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="21" font-style="italic" font-weight="800" fill="${wishTextColor}">${escapeXml(cleanSchool)}</text>
    </g>
  `;
}

export function buildClassicVectorCardSvg(input: BirthdayCardRenderInput): {
  svg: string;
  width: number;
  height: number;
} {
  const k = String(input.themeKey || '').toUpperCase();
  const p =
    k === 'ROYAL_PURPLE_SVG'
      ? CLASSIC_PALETTES.ROYAL_PURPLE
      : k === 'JUNIOR_CARTOON_SVG'
        ? CLASSIC_PALETTES.JUNIOR_CARTOON
        : k === 'SCHOOL_CLASSIC_SVG'
          ? CLASSIC_PALETTES.SCHOOL_CELEBRATION
          : k === 'STAFF_ROYAL_SVG' || input.recipientType === 'STAFF'
            ? CLASSIC_PALETTES.STAFF
            : CLASSIC_PALETTES.ROYAL_BLUE;

  const isPortrait = String(input.orientation || '').toUpperCase() === 'PORTRAIT';
  const W = isPortrait ? 900 : 1280;
  const H = isPortrait ? 1200 : 820;
  const showLogo = input.showLogo !== false;
  const showPhoto = input.showPhoto !== false;
  const showMessage = input.showMessage !== false;
  const showMeta = input.showMeta !== false;
  const tagline = input.schoolTagline || 'A HOME AWAY FROM HOME';
  const subLabel =
    input.recipientType === 'STUDENT'
      ? input.classLabel || 'Student'
      : input.designationLabel || 'Staff';
  const [line1, line2] = splitSchoolNameLines(input.schoolName);
  const [b1, b2, b3] = p.balloonPalette;
  const balloonBorder = p.isDark ? 'rgba(255,255,255,0.28)' : 'rgba(148,163,184,0.65)';
  const lines = showMessage ? wrapTextLines(input.messageText, isPortrait ? 40 : 38, 4) : [];

  if (isPortrait) {
    const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  ${buildCommonDefs(p)}
  <rect width="${W}" height="${H}" fill="url(#cardBgGrad)"/>
  <rect width="${W}" height="${H}" fill="url(#centerGlow)"/>
  <rect x="20" y="20" width="${W - 40}" height="${H - 40}" rx="32" fill="none" stroke="${p.mode === 'SCHOOL_CELEBRATION' ? '#0B2358' : '#FBBF24'}" stroke-width="4"/>
  ${renderBalloonSvg(95, 225, 42, 54, b1, 90, balloonBorder)}
  ${renderBalloonSvg(148, 175, 36, 46, b2, 90, balloonBorder)}
  ${renderBalloonSvg(W - 95, 225, 42, 54, b2, 90, balloonBorder)}
  ${renderBalloonSvg(W - 148, 175, 36, 46, b3, 90, balloonBorder)}
  ${
    showLogo
      ? input.schoolLogoDataUri
        ? `<image href="${escapeXml(input.schoolLogoDataUri)}" x="122" y="36" width="84" height="90" preserveAspectRatio="xMidYMid meet"/>`
        : renderDefaultShieldSvg(124, 38, 80, 86)
      : ''
  }
  <text x="${showLogo ? 506 : W / 2}" y="74" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="30" font-weight="900" fill="${p.headerTextColor}">${escapeXml(line1)} ${escapeXml(line2)}</text>
  <text x="${showLogo ? 506 : W / 2}" y="106" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="14" font-weight="800" fill="${p.taglineSubColor}">${escapeXml(tagline.toUpperCase().slice(0, 32))}</text>
  ${renderPhotoFrameSvg({ cx: W / 2, cy: 345, r: 145, photoUri: input.recipientPhotoDataUri, initials: getInitials(input.recipientName), clipId: 'clsPClip', showPhoto, mode: p.mode })}
  ${renderBannerNamePlateSvg({ cx: W / 2, topY: p.mode === 'SCHOOL_CELEBRATION' ? 520 : 504, name: input.recipientName, subLabel, mode: p.mode, textColor: p.ribbonTextColor, showMeta })}
  <text x="${W / 2}" y="692" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="68" font-style="italic" font-weight="900" fill="${p.happyFill}" filter="url(#textShadow)">Happy</text>
  <text x="${W / 2}" y="782" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="82" font-style="italic" font-weight="900" fill="${p.birthdayFill}" stroke="${p.birthdayStroke}" stroke-width="2" filter="url(#textShadow)">Birthday!</text>
  ${lines.map((l, idx) => `<text x="${W / 2}" y="${854 + idx * 36}" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="25" font-style="italic" font-weight="700" fill="${p.messageColor}">${escapeXml(l)}</text>`).join('')}
  ${renderWithBestWishesPlaque({ cx: W / 2, y: 1035, schoolName: input.schoolName, mode: p.mode, wishTextColor: p.wishTextColor })}
</svg>`;
    return { svg, width: W, height: H };
  }

  const rightCx = 768;
  const nameStartX = showLogo ? 360 : 120;
  const logoSvg = showLogo
    ? input.schoolLogoDataUri
      ? `<image href="${escapeXml(input.schoolLogoDataUri)}" x="234" y="14" width="110" height="114" preserveAspectRatio="xMidYMid meet"/>`
      : renderDefaultShieldSvg(238, 18, 100, 108)
    : '';
  const skyDecor =
    p.mode === 'JUNIOR_CARTOON'
      ? `<ellipse cx="180" cy="145" rx="95" ry="34" fill="#FFFFFF" fill-opacity="0.72"/><ellipse cx="1040" cy="160" rx="110" ry="36" fill="#FFFFFF" fill-opacity="0.68"/>`
      : p.mode === 'SCHOOL_CELEBRATION'
        ? `<rect x="14" y="14" width="${W - 28}" height="${H - 28}" rx="28" fill="none" stroke="#0B2358" stroke-width="4"/>
           <rect x="24" y="24" width="${W - 48}" height="${H - 48}" rx="22" fill="none" stroke="#D4AF37" stroke-width="2"/>
           <path d="M0,${H - 96} Q380,${H - 118} ${W},${H - 72} L${W},${H} L0,${H} Z" fill="#071B4B"/>
           <path d="M0,${H - 102} Q380,${H - 124} ${W},${H - 78}" fill="none" stroke="url(#goldMetallic)" stroke-width="6"/>
           <text x="530" y="${H - 24}" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="18" font-weight="700" fill="#F8FAFC">${escapeXml(input.schoolAddress || input.schoolName)}</text>`
        : `<path d="M0,${H - 105} Q360,${H - 35} 820,${H - 88} Q1080,${H - 118} ${W},${H - 72} L${W},${H} L0,${H} Z" fill="#030D2B" fill-opacity="0.6"/>
           <path d="M0,${H - 112} Q360,${H - 42} 820,${H - 94} Q1080,${H - 124} ${W},${H - 78}" fill="none" stroke="url(#goldMetallic)" stroke-width="7"/>`;

  const birthdayHeadline =
    p.mode === 'JUNIOR_CARTOON'
      ? `<text x="${rightCx}" y="256" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="78" font-style="italic" font-weight="900" fill="${p.happyFill}" stroke="#FFFFFF" stroke-width="7" paint-order="stroke" filter="url(#textShadow)">Happy</text>
         <text x="${rightCx}" y="366" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="96" font-style="italic" font-weight="900" fill="${p.birthdayFill}" stroke="#FFFFFF" stroke-width="9" paint-order="stroke" filter="url(#textShadow)">Birthday!</text>
         <path d="M${rightCx - 200},394 Q${rightCx},374 ${rightCx + 200},390" fill="none" stroke="#EC226B" stroke-width="7" stroke-linecap="round"/>`
      : `<text x="${rightCx}" y="244" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="76" font-style="italic" font-weight="900" fill="${p.happyFill}" filter="url(#textShadow)">Happy</text>
         <text x="${rightCx}" y="350" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="92" font-style="italic" font-weight="900" fill="${p.birthdayFill}" stroke="${p.birthdayStroke}" stroke-width="2" filter="url(#textShadow)">Birthday!</text>
         <path d="M${rightCx - 200},380 Q${rightCx},360 ${rightCx + 200},376" fill="none" stroke="url(#goldMetallic)" stroke-width="5.5" stroke-linecap="round"/>`;

  const msgStartY = p.mode === 'SCHOOL_CELEBRATION' ? 430 : 444;
  const photoCy = p.mode === 'JUNIOR_CARTOON' ? 392 : 416;
  const photoR = p.mode === 'JUNIOR_CARTOON' ? 148 : 156;
  const bannerTopY =
    p.mode === 'JUNIOR_CARTOON' ? 556 : p.mode === 'SCHOOL_CELEBRATION' ? 596 : 582;

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  ${buildCommonDefs(p)}
  <rect width="${W}" height="${H}" fill="url(#cardBgGrad)"/>
  <rect width="${W}" height="${H}" fill="url(#centerGlow)"/>
  ${skyDecor}
  ${renderBalloonSvg(86, 94, 46, 58, b1, 120, balloonBorder)}
  ${renderBalloonSvg(144, 152, 42, 54, b2, 110, balloonBorder)}
  ${renderBalloonSvg(62, 212, 44, 56, b3, 120, balloonBorder)}
  ${renderBalloonSvg(W - 62, 184, 44, 56, b2, 120, balloonBorder)}
  ${renderBalloonSvg(W - 102, 294, 42, 54, b1, 110, balloonBorder)}
  ${renderBalloonSvg(W - 26, 260, 38, 48, b3, 95, balloonBorder)}
  ${logoSvg}
  ${showLogo ? `<line x1="348" y1="26" x2="348" y2="122" stroke="${p.isDark ? '#FFFFFF' : '#1E3A8A'}" stroke-opacity="0.45" stroke-width="2"/>` : ''}
  <text x="${nameStartX}" y="${line2 ? '58' : '74'}" font-family="Georgia, DejaVu Serif, serif" font-size="${line2 ? '36' : '40'}" font-weight="900" fill="${p.headerTextColor}" letter-spacing="1">${escapeXml(line1)}</text>
  ${line2 ? `<text x="${nameStartX}" y="98" font-family="Georgia, DejaVu Serif, serif" font-size="36" font-weight="900" fill="${p.headerTextColor}" letter-spacing="1">${escapeXml(line2)}</text>` : ''}
  <line x1="${nameStartX}" y1="115" x2="${nameStartX + 46}" y2="115" stroke="#F59E0B" stroke-width="3.5" stroke-linecap="round"/>
  <text x="${nameStartX + 56}" y="121" font-family="DejaVu Sans, Arial, sans-serif" font-size="16" font-weight="800" fill="${p.taglineSubColor}" letter-spacing="1.5">${escapeXml(tagline.toUpperCase().slice(0, 32))}</text>
  <line x1="${nameStartX + 355}" y1="115" x2="${nameStartX + 402}" y2="115" stroke="#F59E0B" stroke-width="3.5" stroke-linecap="round"/>
  <text x="${W - 44}" y="58" text-anchor="end" font-family="Georgia, DejaVu Serif, serif" font-size="25" font-style="italic" font-weight="700" fill="${p.mottoColor}">Learn &#8226; Grow &#8226; Excel</text>
  <path d="M${W - 260},74 Q${W - 150},54 ${W - 42},66" fill="none" stroke="#FBBF24" stroke-width="3.5" stroke-linecap="round"/>
  ${renderCakeAndGiftsCornerSvg(p.mode, W, H)}
  ${renderPhotoFrameSvg({ cx: 292, cy: photoCy, r: photoR, photoUri: input.recipientPhotoDataUri, initials: getInitials(input.recipientName), clipId: 'clsLClip', showPhoto, mode: p.mode })}
  ${renderBannerNamePlateSvg({ cx: 292, topY: bannerTopY, name: input.recipientName, subLabel, mode: p.mode, textColor: p.ribbonTextColor, showMeta })}
  ${birthdayHeadline}
  ${lines.map((l, idx) => `<text x="${rightCx}" y="${msgStartY + idx * 34}" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-size="24" font-style="italic" font-weight="700" fill="${p.messageColor}">${escapeXml(l)}</text>`).join('')}
  <line x1="${rightCx - 150}" y1="${p.mode === 'SCHOOL_CELEBRATION' ? 566 : 584}" x2="${rightCx + 150}" y2="${p.mode === 'SCHOOL_CELEBRATION' ? 566 : 584}" stroke="#FBBF24" stroke-opacity="0.7" stroke-width="2"/>
  <text x="${rightCx}" y="${p.mode === 'SCHOOL_CELEBRATION' ? 574 : 592}" text-anchor="middle" font-size="22" fill="#FBBF24">★</text>
  ${renderWithBestWishesPlaque({ cx: p.mode === 'JUNIOR_CARTOON' ? W - 340 : rightCx, y: p.mode === 'JUNIOR_CARTOON' ? H - 134 : p.mode === 'SCHOOL_CELEBRATION' ? 592 : 620, schoolName: input.schoolName, mode: p.mode, wishTextColor: p.wishTextColor })}
</svg>`;
  return { svg, width: W, height: H };
}
