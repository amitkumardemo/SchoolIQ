import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import QRCode from 'qrcode';
import { PrismaService } from '../prisma/prisma.service.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import {
  decryptSensitiveValue,
  encryptSensitiveValue,
} from '../common/crypto.util.js';

const QR_PREFIX = 'sqiq1.';

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function generateStudentQrPayload(): {
  rawToken: string;
  tokenHash: string;
  tokenEncrypted: string;
} {
  const rawToken = `${QR_PREFIX}${randomBytes(24).toString('base64url')}`;
  const tokenHash = createHash('sha256').update(rawToken).digest('hex');
  const tokenEncrypted = encryptSensitiveValue(rawToken);
  return { rawToken, tokenHash, tokenEncrypted };
}

export function hashStudentQrToken(rawToken: string): string {
  return createHash('sha256').update(rawToken.trim()).digest('hex');
}

@Injectable()
export class AttendanceQrService {
  constructor(private readonly prisma: PrismaService) {}

  private async ensureEncryptedToken(
    tenantId: string,
    student: {
      id: string;
      qrTokenHash: string;
      qrTokenEncrypted: string | null;
      qrTokenRevoked: boolean;
    },
    forceRotate = false
  ): Promise<{ rawToken: string; qrTokenHash: string; qrTokenIssuedAt: Date }> {
    if (!forceRotate && !student.qrTokenRevoked && student.qrTokenEncrypted) {
      try {
        const rawToken = decryptSensitiveValue(student.qrTokenEncrypted);
        if (rawToken && hashStudentQrToken(rawToken) === student.qrTokenHash) {
          return {
            rawToken,
            qrTokenHash: student.qrTokenHash,
            qrTokenIssuedAt: new Date(),
          };
        }
      } catch {
        // Re-issue if decryption key rotated or legacy token missing
      }
    }

    const generated = generateStudentQrPayload();
    const now = new Date();
    await this.prisma.student.update({
      where: { id: student.id },
      data: {
        qrTokenHash: generated.tokenHash,
        qrTokenEncrypted: generated.tokenEncrypted,
        qrTokenIssuedAt: now,
        qrTokenRevoked: false,
      },
    });

    return {
      rawToken: generated.rawToken,
      qrTokenHash: generated.tokenHash,
      qrTokenIssuedAt: now,
    };
  }

  async getStudentQr(tenantId: string, studentId: string) {
    const student = await this.prisma.student.findFirst({
      where: { id: studentId, tenantId },
      select: {
        id: true,
        admissionNo: true,
        rollNo: true,
        firstName: true,
        lastName: true,
        qrTokenHash: true,
        qrTokenEncrypted: true,
        qrTokenIssuedAt: true,
        qrTokenRevoked: true,
        section: { select: { name: true, class: { select: { name: true } } } },
      },
    });
    if (!student) throw new NotFoundException('Student not found.');

    let rawToken: string | null = null;
    if (!student.qrTokenRevoked) {
      const ensured = await this.ensureEncryptedToken(tenantId, student, false);
      rawToken = ensured.rawToken;
    }

    const qrDataUrl = rawToken
      ? await QRCode.toDataURL(rawToken, {
          width: 240,
          margin: 1,
          errorCorrectionLevel: 'M',
        })
      : null;

    return {
      success: true,
      student: {
        id: student.id,
        admissionNo: student.admissionNo,
        rollNo: student.rollNo || '',
        fullName: `${student.firstName} ${student.lastName || ''}`.trim(),
        className: student.section.class.name,
        sectionName: student.section.name,
      },
      qrTokenRevoked: student.qrTokenRevoked,
      qrTokenIssuedAt: student.qrTokenIssuedAt,
      tokenHint: rawToken ? `...${rawToken.slice(-6)}` : null,
      qrPayload: rawToken,
      qrDataUrl,
    };
  }

  async rotateStudentQr(tenantId: string, studentId: string, actor: JwtPayload) {
    const student = await this.prisma.student.findFirst({
      where: { id: studentId, tenantId },
      select: {
        id: true,
        admissionNo: true,
        qrTokenHash: true,
        qrTokenEncrypted: true,
        qrTokenRevoked: true,
      },
    });
    if (!student) throw new NotFoundException('Student not found.');

    const rotated = await this.ensureEncryptedToken(tenantId, student, true);
    const qrDataUrl = await QRCode.toDataURL(rotated.rawToken, {
      width: 240,
      margin: 1,
      errorCorrectionLevel: 'M',
    });

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'STUDENT_QR_TOKEN_ROTATED',
        resource: 'Student',
        details: { studentId: student.id, admissionNo: student.admissionNo },
      },
    });

    return {
      success: true,
      studentId: student.id,
      qrTokenIssuedAt: rotated.qrTokenIssuedAt,
      tokenHint: `...${rotated.rawToken.slice(-6)}`,
      qrPayload: rotated.rawToken,
      qrDataUrl,
    };
  }

  async revokeStudentQr(
    tenantId: string,
    studentId: string,
    actor: JwtPayload,
    reason?: string
  ) {
    const student = await this.prisma.student.findFirst({
      where: { id: studentId, tenantId },
      select: { id: true, admissionNo: true },
    });
    if (!student) throw new NotFoundException('Student not found.');

    await this.prisma.student.update({
      where: { id: student.id },
      data: { qrTokenRevoked: true },
    });

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'STUDENT_QR_TOKEN_REVOKED',
        resource: 'Student',
        details: {
          studentId: student.id,
          admissionNo: student.admissionNo,
          reason: (reason || 'Manual revocation').trim(),
        },
      },
    });

    return { success: true, studentId: student.id, qrTokenRevoked: true };
  }

  async bulkGenerateQrs(
    tenantId: string,
    actor: JwtPayload,
    body: { sectionId?: string; rotateExisting?: boolean }
  ) {
    const students = await this.prisma.student.findMany({
      where: {
        tenantId,
        status: 'ACTIVE',
        recordType: 'REGULAR',
        ...(body?.sectionId ? { sectionId: body.sectionId } : {}),
      },
      select: {
        id: true,
        qrTokenHash: true,
        qrTokenEncrypted: true,
        qrTokenRevoked: true,
      },
    });

    let issuedCount = 0;
    for (const s of students) {
      if (body?.rotateExisting || s.qrTokenRevoked || !s.qrTokenEncrypted) {
        await this.ensureEncryptedToken(tenantId, s, Boolean(body?.rotateExisting));
        issuedCount += 1;
      }
    }

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'STUDENT_QR_BULK_GENERATED',
        resource: 'Student',
        details: {
          sectionId: body?.sectionId || 'ALL',
          totalChecked: students.length,
          issuedCount,
          rotateExisting: Boolean(body?.rotateExisting),
        },
      },
    });

    return {
      success: true,
      totalChecked: students.length,
      issuedCount,
    };
  }

  async verifyQrToken(tenantId: string, rawInput: string) {
    const clean = (rawInput || '').trim();
    if (!clean) throw new BadRequestException('QR token is required.');

    let token = clean;
    if (clean.startsWith('http://') || clean.startsWith('https://')) {
      try {
        const u = new URL(clean);
        token = u.searchParams.get('token') || u.pathname.split('/').filter(Boolean).pop() || clean;
      } catch {
        token = clean;
      }
    }

    const tokenHash = hashStudentQrToken(token);
    const student = await this.prisma.student.findFirst({
      where: { tenantId, qrTokenHash: tokenHash },
      select: {
        id: true,
        admissionNo: true,
        rollNo: true,
        firstName: true,
        lastName: true,
        status: true,
        qrTokenRevoked: true,
        qrTokenIssuedAt: true,
        section: { select: { name: true, class: { select: { name: true } } } },
      },
    });

    if (!student) {
      throw new NotFoundException('Invalid or unrecognized student QR token.');
    }
    if (student.qrTokenRevoked) {
      throw new ForbiddenException('This student QR token has been revoked.');
    }
    if (student.status !== 'ACTIVE') {
      throw new ForbiddenException(`Student is not active (${student.status}).`);
    }

    return {
      success: true,
      valid: true,
      student: {
        id: student.id,
        admissionNo: student.admissionNo,
        rollNo: student.rollNo || '',
        fullName: `${student.firstName} ${student.lastName || ''}`.trim(),
        className: student.section.class.name,
        sectionName: student.section.name,
      },
      issuedAt: student.qrTokenIssuedAt,
    };
  }

  async listStudentQrStatus(tenantId: string, sectionId?: string) {
    const students = await this.prisma.student.findMany({
      where: {
        tenantId,
        status: 'ACTIVE',
        recordType: 'REGULAR',
        ...(sectionId ? { sectionId } : {}),
      },
      orderBy: [{ rollNo: 'asc' }, { firstName: 'asc' }],
      take: 250,
      select: {
        id: true,
        admissionNo: true,
        rollNo: true,
        firstName: true,
        lastName: true,
        qrTokenEncrypted: true,
        qrTokenIssuedAt: true,
        qrTokenRevoked: true,
        section: { select: { id: true, name: true, class: { select: { name: true } } } },
      },
    });

    return {
      success: true,
      students: students.map((s) => ({
        id: s.id,
        admissionNo: s.admissionNo,
        rollNo: s.rollNo || '',
        fullName: `${s.firstName} ${s.lastName || ''}`.trim(),
        className: s.section.class.name,
        sectionName: s.section.name,
        qrReady: !s.qrTokenRevoked && Boolean(s.qrTokenEncrypted),
        qrTokenRevoked: s.qrTokenRevoked,
        qrTokenIssuedAt: s.qrTokenIssuedAt,
      })),
    };
  }

  async renderPrintableQrCardsHtml(
    tenantId: string,
    query: { sectionId?: string; studentId?: string }
  ): Promise<string> {
    const [tenant, students] = await Promise.all([
      this.prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { name: true, schoolCode: true },
      }),
      this.prisma.student.findMany({
        where: {
          tenantId,
          status: 'ACTIVE',
          ...(query.sectionId ? { sectionId: query.sectionId } : {}),
          ...(query.studentId ? { id: query.studentId } : {}),
        },
        orderBy: [{ rollNo: 'asc' }, { firstName: 'asc' }],
        take: 100,
        select: {
          id: true,
          admissionNo: true,
          rollNo: true,
          firstName: true,
          lastName: true,
          qrTokenHash: true,
          qrTokenEncrypted: true,
          qrTokenRevoked: true,
          section: { select: { name: true, class: { select: { name: true } } } },
        },
      }),
    ]);

    const cards: string[] = [];
    for (const s of students) {
      if (s.qrTokenRevoked) continue;
      const ensured = await this.ensureEncryptedToken(tenantId, s, false);
      const dataUrl = await QRCode.toDataURL(ensured.rawToken, {
        width: 180,
        margin: 1,
        errorCorrectionLevel: 'M',
      });
      const fullName = escapeHtml(`${s.firstName} ${s.lastName || ''}`.trim());
      cards.push(`
        <div class="card">
          <div class="school">${escapeHtml(tenant?.name || 'SchoolIQ Campus')}</div>
          <img src="${dataUrl}" alt="QR ${escapeHtml(s.admissionNo)}" />
          <div class="name">${fullName}</div>
          <div class="meta">${escapeHtml(s.section.class.name)} - ${escapeHtml(s.section.name)} · Roll ${escapeHtml(s.rollNo || '-')}</div>
          <div class="adm">${escapeHtml(s.admissionNo)}</div>
        </div>
      `);
    }

    return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Student Attendance QR Cards - ${escapeHtml(tenant?.schoolCode || 'SchoolIQ')}</title>
<style>
  @page { size: A4; margin: 12mm; }
  body { font-family: system-ui, -apple-system, sans-serif; margin: 0; padding: 16px; color: #0f172a; }
  .toolbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
  .card { border: 1px solid #cbd5e1; border-radius: 10px; padding: 12px; text-align: center; page-break-inside: avoid; }
  .school { font-size: 11px; font-weight: 700; color: #0369a1; margin-bottom: 6px; }
  .card img { width: 130px; height: 130px; display: block; margin: 0 auto 8px; }
  .name { font-size: 13px; font-weight: 700; }
  .meta { font-size: 11px; color: #475569; margin-top: 2px; }
  .adm { font-size: 11px; font-family: monospace; color: #0f172a; margin-top: 4px; font-weight: 600; }
  @media print { .toolbar { display: none; } }
</style>
</head>
<body>
  <div class="toolbar">
    <strong>${escapeHtml(tenant?.name || 'SchoolIQ')} — Attendance QR Pass Cards (${cards.length})</strong>
    <button onclick="window.print()">Print / Save as PDF</button>
  </div>
  <div class="grid">${cards.join('')}</div>
</body>
</html>`;
  }
}
