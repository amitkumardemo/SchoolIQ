import { Injectable, Logger, Optional } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { EmailProviderService } from '../notifications/email-provider.service.js';

export interface QueueAttendanceNotificationInput {
  tenantId: string;
  studentId: string;
  eventType:
    | 'ABSENT_ALERT'
    | 'LATE_ALERT'
    | 'MOVEMENT_ALERT'
    | 'EARLY_DEPARTURE'
    | 'LOW_ATTENDANCE_ALERT';
  channel?: 'EMAIL' | 'SMS' | 'WHATSAPP' | 'IN_APP';
  subject?: string;
  message: string;
  idempotencyKey?: string;
  metadata?: Record<string, unknown>;
}

const RETRY_DELAY_MS = [60_000, 300_000, 900_000];

@Injectable()
export class AttendanceNotificationService {
  private readonly logger = new Logger(AttendanceNotificationService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly emailProvider?: EmailProviderService
  ) {}

  async queueStudentNotification(input: QueueAttendanceNotificationInput) {
    const student = await this.prisma.student.findFirst({
      where: { id: input.studentId, tenantId: input.tenantId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        guardians: {
          orderBy: { isPrimary: 'desc' },
          take: 1,
          select: { fullName: true, email: true, phone: true },
        },
      },
    });

    if (!student) return { queued: false, reason: 'Student not found' };
    const guardian = student.guardians[0];
    if (!guardian) return { queued: false, reason: 'No guardian recorded' };

    const channel =
      input.channel || (guardian.email ? 'EMAIL' : guardian.phone ? 'SMS' : 'IN_APP');
    const recipient =
      channel === 'EMAIL'
        ? (guardian.email || guardian.phone || '').trim()
        : (guardian.phone || guardian.email || '').trim();

    if (!recipient) {
      return { queued: false, reason: 'No guardian contact email or phone available' };
    }

    const dedupeKey =
      input.idempotencyKey ||
      createHash('sha256')
        .update(
          `${input.tenantId}:${input.studentId}:${input.eventType}:${new Date().toISOString().slice(0, 13)}`
        )
        .digest('hex');

    const existing = await this.prisma.attendanceNotification.findUnique({
      where: { idempotencyKey: dedupeKey },
      select: { id: true, status: true },
    });
    if (existing) {
      return { queued: true, deduplicated: true, notificationId: existing.id };
    }

    const row = await this.prisma.attendanceNotification.create({
      data: {
        tenantId: input.tenantId,
        studentId: input.studentId,
        channel: channel as any,
        eventType: input.eventType,
        recipientName: guardian.fullName,
        recipient,
        subject: input.subject || `SchoolIQ Attendance Alert: ${student.firstName}`,
        message: input.message,
        status: 'PENDING',
        idempotencyKey: dedupeKey,
        nextRetryAt: new Date(),
        metadata: (input.metadata || {}) as any,
      },
    });

    return { queued: true, deduplicated: false, notificationId: row.id };
  }

  async dispatchNotification(notificationId: string) {
    const item = await this.prisma.attendanceNotification.findUnique({
      where: { id: notificationId },
    });
    if (!item || item.status === 'SENT' || item.status === 'CANCELLED') {
      return item;
    }

    const attempts = item.attempts + 1;
    try {
      if (item.channel === 'EMAIL' && item.recipient.includes('@') && this.emailProvider) {
        const result = await this.emailProvider.sendEmail({
          to: item.recipient,
          subject: item.subject || 'SchoolIQ Attendance Update',
          html: `<div style="font-family:sans-serif;line-height:1.5">
            <p>Dear ${item.recipientName || 'Parent/Guardian'},</p>
            <p>${item.message}</p>
            <p style="color:#64748b;font-size:12px">Sent by SchoolIQ Campus Attendance System</p>
          </div>`,
        });
        if (!result.success && result.error && !result.error.includes('RESEND_API_KEY')) {
          throw new Error(result.error);
        }
      }

      const updated = await this.prisma.attendanceNotification.update({
        where: { id: item.id },
        data: {
          status: 'SENT',
          attempts,
          dispatchedAt: new Date(),
          lastError: null,
          nextRetryAt: null,
        },
      });
      return updated;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Notification dispatch failed';
      const exhausted = attempts >= item.maxAttempts;
      const backoff = RETRY_DELAY_MS[Math.min(attempts - 1, RETRY_DELAY_MS.length - 1)];

      const updated = await this.prisma.attendanceNotification.update({
        where: { id: item.id },
        data: {
          status: exhausted ? 'FAILED' : 'RETRYING',
          attempts,
          lastError: msg,
          nextRetryAt: exhausted ? null : new Date(Date.now() + backoff),
        },
      });
      this.logger.warn(`Attendance notification ${item.id} failed (attempt ${attempts}): ${msg}`);
      return updated;
    }
  }

  async processPendingQueue(tenantId?: string, limit = 50) {
    const now = new Date();
    const due = await this.prisma.attendanceNotification.findMany({
      where: {
        ...(tenantId ? { tenantId } : {}),
        status: { in: ['PENDING', 'RETRYING'] },
        OR: [{ nextRetryAt: null }, { nextRetryAt: { lte: now } }],
      },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });

    let sent = 0;
    let failed = 0;
    for (const row of due) {
      const result = await this.dispatchNotification(row.id);
      if (result?.status === 'SENT') sent += 1;
      else failed += 1;
    }

    return { success: true, processed: due.length, sent, failed };
  }

  async listNotifications(
    tenantId: string,
    query: { status?: string; studentId?: string; limit?: number }
  ) {
    const notifications = await this.prisma.attendanceNotification.findMany({
      where: {
        tenantId,
        ...(query.status ? { status: query.status as any } : {}),
        ...(query.studentId ? { studentId: query.studentId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(200, Math.max(1, Number(query.limit) || 50)),
      include: {
        student: {
          select: { id: true, firstName: true, lastName: true, admissionNo: true },
        },
      },
    });
    return { success: true, notifications };
  }
}
