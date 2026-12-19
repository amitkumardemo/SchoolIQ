import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { getSupportAlertEmail } from '../config/env.validation.js';
import { EmailNotificationService } from '../notifications/email-notification.service.js';

type PriorityEnum = 'URGENT' | 'HIGH' | 'NORMAL';
type StatusEnum = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizePriority(raw?: string): PriorityEnum {
  const upper = (raw || 'NORMAL').trim().toUpperCase();
  if (upper === 'URGENT') return 'URGENT';
  if (upper === 'HIGH') return 'HIGH';
  return 'NORMAL';
}

function normalizeStatus(raw?: string): StatusEnum {
  const upper = (raw || '').trim().toUpperCase();
  if (upper === 'OPEN') return 'OPEN';
  if (upper === 'IN_PROGRESS') return 'IN_PROGRESS';
  if (upper === 'RESOLVED') return 'RESOLVED';
  if (upper === 'CLOSED') return 'CLOSED';
  throw new BadRequestException(
    'Status must be OPEN, IN_PROGRESS, RESOLVED, or CLOSED.'
  );
}

@Injectable()
export class SupportService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notifications?: EmailNotificationService
  ) {}

  private async sendResendNotification(params: {
    to: string;
    subject: string;
    html: string;
    replyTo?: string;
  }): Promise<{
    sent: boolean;
    recipient: string;
    messageId?: string;
    error?: string;
  }> {
    const resendApiKey = process.env.RESEND_API_KEY;
    if (!resendApiKey) {
      return {
        sent: false,
        recipient: params.to,
        error: 'RESEND_API_KEY is not configured.',
      };
    }

    try {
      const fromEmail =
        process.env.RESEND_FROM_EMAIL ||
        'ANVAYROBO SchoolIQ <onboarding@schooliqcrm.anvayrobo.com>';

      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [params.to],
          subject: params.subject,
          html: params.html,
          reply_to: params.replyTo || 'support@anvayrobo.com',
        }),
      });

      const data: any = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          sent: false,
          recipient: params.to,
          error: data?.message || `Resend HTTP ${res.status}`,
        };
      }

      return {
        sent: true,
        recipient: params.to,
        messageId: data?.id,
      };
    } catch (err: unknown) {
      return {
        sent: false,
        recipient: params.to,
        error: err instanceof Error ? err.message : 'Resend delivery failure',
      };
    }
  }

  private buildAdminTicketAlertHtml(params: {
    ticketNumber: string;
    schoolName: string;
    schoolCode: string;
    reporterName: string;
    reporterEmail: string;
    reporterRole: string;
    priority: string;
    moduleKey: string;
    subject: string;
    message: string;
    isReply?: boolean;
  }): string {
    const appBaseUrl = (
      process.env.NEXT_PUBLIC_APP_URL || 'https://schooliqcrm.anvayrobo.com'
    ).replace(/\/+$/, '');
    const dashboardLink = `${appBaseUrl}/master-admin/support`;
    const badgeColor =
      params.priority === 'URGENT'
        ? '#DC2626'
        : params.priority === 'HIGH'
        ? '#D97706'
        : '#0284C7';

    return `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#F8FAFC; padding:24px;">
        <div style="max-width:600px; margin:0 auto; background:#FFFFFF; border:1px solid #E2E8F0; border-radius:16px; overflow:hidden;">
          <div style="background:linear-gradient(135deg,#045B9E,#081B4B); padding:20px 24px; color:#FFFFFF;">
            <div style="font-size:11px; letter-spacing:1.2px; text-transform:uppercase; color:#93C5FD; font-weight:700;">
              ANVAYROBO SchoolIQ Helpdesk Alert
            </div>
            <h2 style="margin:6px 0 0 0; font-size:18px;">
              ${params.isReply ? 'New School Reply on Ticket' : 'New Support Ticket Raised'}: ${escapeHtml(params.ticketNumber)}
            </h2>
          </div>
          <div style="padding:22px 24px; color:#1E293B; font-size:13px; line-height:1.6;">
            <p style="margin:0 0 12px 0;">
              <strong>School:</strong> ${escapeHtml(params.schoolName)} (<code style="background:#F1F5F9;padding:2px 6px;border-radius:4px;">${escapeHtml(params.schoolCode)}</code>)<br/>
              <strong>Raised By:</strong> ${escapeHtml(params.reporterName)} (${escapeHtml(params.reporterEmail)}) &bull; Role: ${escapeHtml(params.reporterRole)}<br/>
              <strong>Module:</strong> ${escapeHtml(params.moduleKey)} &nbsp;|&nbsp;
              <strong>Priority:</strong> <span style="color:${badgeColor};font-weight:700;">${escapeHtml(params.priority)}</span>
            </p>
            <div style="background:#F8FAFC; border:1px solid #CBD5E1; border-radius:10px; padding:14px; margin:14px 0;">
              <div style="font-weight:700; color:#0F172A; margin-bottom:6px;">
                Subject: ${escapeHtml(params.subject)}
              </div>
              <div style="white-space:pre-wrap; color:#334155;">${escapeHtml(params.message)}</div>
            </div>
            <div style="text-align:center; margin-top:20px;">
              <a href="${dashboardLink}" style="display:inline-block; background:#0264A5; color:#FFFFFF; text-decoration:none; font-weight:700; padding:11px 22px; border-radius:8px;">
                Open Admin Ticket Chat &rarr;
              </a>
            </div>
          </div>
        </div>
      </div>
    `.trim();
  }

  async listForTenant(tenantId: string) {
    const tickets = await this.prisma.supportTicket.findMany({
      where: { tenantId },
      orderBy: { updatedAt: 'desc' },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
        },
        _count: {
          select: { messages: true },
        },
      },
    });

    const openCount = tickets.filter(
      (t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS'
    ).length;

    return {
      success: true,
      count: tickets.length,
      openCount,
      tickets,
    };
  }

  async createForTenant(
    tenantId: string,
    actor: JwtPayload,
    body: {
      subject?: string;
      message?: string;
      moduleKey?: string;
      priority?: string;
    }
  ) {
    const subject = (body?.subject || '').trim();
    const message = (body?.message || '').trim();
    const moduleKey = (body?.moduleKey || 'general').trim().toLowerCase();
    const priority = normalizePriority(body?.priority);

    if (!subject || !message) {
      throw new BadRequestException('Subject and issue description are required.');
    }

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, name: true, schoolCode: true },
    });
    if (!tenant) {
      throw new NotFoundException('School tenant not found.');
    }

    const randSuffix = Math.floor(10000 + Math.random() * 90000);
    const ticketNumber = `#TK-${randSuffix}`;

    const created = await this.prisma.$transaction(async (tx) => {
      const ticket = await tx.supportTicket.create({
        data: {
          ticketNumber,
          tenantId,
          createdByUserId: actor.sub,
          createdByName: actor.name || 'School Staff',
          createdByEmail: actor.email || '',
          createdByRole: actor.role || 'SCHOOL_USER',
          subject,
          moduleKey,
          priority,
          status: 'OPEN',
          messages: {
            create: {
              senderType: 'SCHOOL_USER',
              senderUserId: actor.sub,
              senderName: actor.name || 'School Staff',
              senderEmail: actor.email || '',
              message,
            },
          },
        },
        include: {
          messages: { orderBy: { createdAt: 'asc' } },
          tenant: { select: { name: true, schoolCode: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId: actor.sub,
          action: 'SUPPORT_TICKET_CREATED',
          resource: 'SupportTicket',
          details: {
            ticketNumber,
            subject,
            priority,
            moduleKey,
          },
        },
      });

      return ticket;
    });

    const alertEmail = getSupportAlertEmail();
    const emailAlert = await this.sendResendNotification({
      to: alertEmail,
      subject: `[${priority}] ${ticketNumber} - ${subject} (${tenant.name})`,
      html: this.buildAdminTicketAlertHtml({
        ticketNumber,
        schoolName: tenant.name,
        schoolCode: tenant.schoolCode,
        reporterName: actor.name || 'School Staff',
        reporterEmail: actor.email || '',
        reporterRole: actor.role || 'SCHOOL_USER',
        priority,
        moduleKey,
        subject,
        message,
      }),
      replyTo: actor.email || undefined,
    });

    void this.notifications?.emit({
      eventKey: 'SUPPORT_TICKET_CREATED',
      tenantId,
      idempotencyKey: `TICKET_CREATED:${created.id}`,
      title: `Support Ticket Raised (${ticketNumber}: ${subject})`,
      summary: `${actor.name || 'School Staff'} submitted a ${priority} support ticket under module "${moduleKey}".`,
      actorUserId: actor.sub,
      actorEmail: actor.email,
      actorName: actor.name,
      audiences: ['PLATFORM_ADMIN', 'SCHOOL_ADMIN'],
      details: [
        { label: 'Ticket Number', value: ticketNumber },
        { label: 'Module', value: moduleKey },
        { label: 'Priority', value: priority },
        { label: 'Subject', value: subject },
      ],
      ctaLabel: 'View Support Tickets',
      ctaPath: '/support',
    });

    return {
      success: true,
      ticket: created,
      emailAlert,
    };
  }

  async getTicketForTenant(tenantId: string, ticketId: string) {
    const ticket = await this.prisma.supportTicket.findUnique({
      where: { id: ticketId },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
        tenant: { select: { id: true, name: true, schoolCode: true } },
      },
    });
    if (!ticket) {
      throw new NotFoundException('Support ticket not found.');
    }
    if (ticket.tenantId !== tenantId) {
      throw new ForbiddenException(
        'Access denied: ticket belongs to another school tenant.'
      );
    }
    return {
      success: true,
      ticket,
    };
  }

  async addMessageForTenant(
    tenantId: string,
    actor: JwtPayload,
    ticketId: string,
    body: { message?: string }
  ) {
    const messageText = (body?.message || '').trim();
    if (!messageText) {
      throw new BadRequestException('Message cannot be empty.');
    }

    const existing = await this.prisma.supportTicket.findUnique({
      where: { id: ticketId },
      include: { tenant: { select: { name: true, schoolCode: true } } },
    });
    if (!existing) {
      throw new NotFoundException('Support ticket not found.');
    }
    if (existing.tenantId !== tenantId) {
      throw new ForbiddenException(
        'Access denied: cannot reply to another school ticket.'
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const msg = await tx.supportTicketMessage.create({
        data: {
          ticketId,
          senderType: 'SCHOOL_USER',
          senderUserId: actor.sub,
          senderName: actor.name || 'School Staff',
          senderEmail: actor.email || '',
          message: messageText,
        },
      });

      const nextStatus =
        existing.status === 'RESOLVED' || existing.status === 'CLOSED'
          ? 'OPEN'
          : existing.status;

      const ticket = await tx.supportTicket.update({
        where: { id: ticketId },
        data: {
          status: nextStatus,
          ...(nextStatus === 'OPEN' ? { resolvedAt: null } : {}),
        },
        include: {
          messages: { orderBy: { createdAt: 'asc' } },
          tenant: { select: { name: true, schoolCode: true } },
        },
      });

      return { msg, ticket };
    });

    const alertEmail = getSupportAlertEmail();
    const emailAlert = await this.sendResendNotification({
      to: alertEmail,
      subject: `Reply on ${existing.ticketNumber} - ${existing.subject} (${existing.tenant.name})`,
      html: this.buildAdminTicketAlertHtml({
        ticketNumber: existing.ticketNumber,
        schoolName: existing.tenant.name,
        schoolCode: existing.tenant.schoolCode,
        reporterName: actor.name || 'School Staff',
        reporterEmail: actor.email || '',
        reporterRole: actor.role || 'SCHOOL_USER',
        priority: existing.priority,
        moduleKey: existing.moduleKey,
        subject: existing.subject,
        message: messageText,
        isReply: true,
      }),
      replyTo: actor.email || undefined,
    });

    void this.notifications?.emit({
      eventKey: 'SUPPORT_TICKET_REPLIED',
      tenantId,
      idempotencyKey: `TICKET_REPLY:${updated.msg.id}`,
      title: `New Reply on Ticket ${existing.ticketNumber}`,
      summary: `${actor.name || 'School Staff'} posted a follow-up message on ticket "${existing.subject}".`,
      actorUserId: actor.sub,
      actorEmail: actor.email,
      actorName: actor.name,
      audiences: ['PLATFORM_ADMIN'],
      details: [
        { label: 'Ticket Number', value: existing.ticketNumber },
        { label: 'Subject', value: existing.subject },
        { label: 'Reply Preview', value: messageText.slice(0, 200) },
      ],
      ctaLabel: 'Respond in Support Portal',
      ctaPath: '/master-admin/support',
    });

    return {
      success: true,
      message: updated.msg,
      ticket: updated.ticket,
      emailAlert,
    };
  }

  // =========================================================================
  // PLATFORM SUPER ADMIN ENDPOINTS
  // =========================================================================

  async listAllForMaster(query?: { status?: string; search?: string }) {
    const statusFilter = (query?.status || '').trim().toUpperCase();
    const search = (query?.search || '').trim();

    const where: any = {
      moduleKey: { not: 'teacher_payroll_doubt' },
    };
    if (
      statusFilter &&
      ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].includes(statusFilter)
    ) {
      where.status = statusFilter;
    }
    if (search) {
      where.OR = [
        { ticketNumber: { contains: search, mode: 'insensitive' } },
        { subject: { contains: search, mode: 'insensitive' } },
        { moduleKey: { contains: search, mode: 'insensitive' } },
        { createdByName: { contains: search, mode: 'insensitive' } },
        { createdByEmail: { contains: search, mode: 'insensitive' } },
        { tenant: { name: { contains: search, mode: 'insensitive' } } },
        { tenant: { schoolCode: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [tickets, openCount] = await Promise.all([
      this.prisma.supportTicket.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        include: {
          tenant: {
            select: { id: true, name: true, schoolCode: true },
          },
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
          _count: {
            select: { messages: true },
          },
        },
      }),
      this.prisma.supportTicket.count({
        where: { status: { in: ['OPEN', 'IN_PROGRESS'] } },
      }),
    ]);

    return {
      success: true,
      count: tickets.length,
      openCount,
      tickets,
    };
  }

  async getTicketForMaster(ticketId: string) {
    const ticket = await this.prisma.supportTicket.findUnique({
      where: { id: ticketId },
      include: {
        tenant: { select: { id: true, name: true, schoolCode: true } },
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!ticket) {
      throw new NotFoundException('Support ticket not found.');
    }
    return {
      success: true,
      ticket,
    };
  }

  async addMessageForMaster(
    masterActor: JwtPayload,
    ticketId: string,
    body: { message?: string }
  ) {
    const messageText = (body?.message || '').trim();
    if (!messageText) {
      throw new BadRequestException('Reply message cannot be empty.');
    }

    const existing = await this.prisma.supportTicket.findUnique({
      where: { id: ticketId },
      include: { tenant: { select: { name: true, schoolCode: true } } },
    });
    if (!existing) {
      throw new NotFoundException('Support ticket not found.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const msg = await tx.supportTicketMessage.create({
        data: {
          ticketId,
          senderType: 'MASTER_ADMIN',
          senderUserId: null,
          senderName: masterActor.name || 'ANVAYROBO Support Admin',
          senderEmail: masterActor.email || getSupportAlertEmail(),
          message: messageText,
        },
      });

      const nextStatus =
        existing.status === 'OPEN' ? 'IN_PROGRESS' : existing.status;

      const ticket = await tx.supportTicket.update({
        where: { id: ticketId },
        data: { status: nextStatus },
        include: {
          tenant: { select: { id: true, name: true, schoolCode: true } },
          messages: { orderBy: { createdAt: 'asc' } },
        },
      });

      return { msg, ticket };
    });

    if (existing.createdByEmail) {
      const appBaseUrl = (
        process.env.NEXT_PUBLIC_APP_URL || 'https://schooliqcrm.anvayrobo.com'
      ).replace(/\/+$/, '');
      await this.sendResendNotification({
        to: existing.createdByEmail,
        subject: `Support Reply on ${existing.ticketNumber}: ${existing.subject}`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding:20px; background:#F8FAFC;">
            <div style="max-width:580px; margin:0 auto; background:#FFFFFF; border:1px solid #E2E8F0; border-radius:14px; overflow:hidden;">
              <div style="background:#045B9E; color:#FFFFFF; padding:16px 20px;">
                <strong>ANVAYROBO SchoolIQ Support Update (${escapeHtml(existing.ticketNumber)})</strong>
              </div>
              <div style="padding:20px; color:#1E293B; font-size:13px; line-height:1.6;">
                <p style="margin:0 0 10px 0;">Hello ${escapeHtml(existing.createdByName)},</p>
                <p style="margin:0 0 12px 0;">ANVAYROBO Support replied to your ticket <strong>${escapeHtml(existing.subject)}</strong>:</p>
                <div style="background:#F1F5F9; border-left:4px solid #0284C7; padding:12px 14px; border-radius:6px; white-space:pre-wrap;">${escapeHtml(messageText)}</div>
                <p style="margin:16px 0 0 0;">
                  <a href="${appBaseUrl}/support" style="display:inline-block; background:#0264A5; color:#FFFFFF; text-decoration:none; font-weight:700; padding:10px 18px; border-radius:8px;">Open Support Chat &rarr;</a>
                </p>
              </div>
            </div>
          </div>
        `.trim(),
      });
    }

    return {
      success: true,
      message: updated.msg,
      ticket: updated.ticket,
    };
  }

  async updateStatusForMaster(
    ticketId: string,
    body: { status?: string }
  ) {
    const status = normalizeStatus(body?.status);
    const existing = await this.prisma.supportTicket.findUnique({
      where: { id: ticketId },
    });
    if (!existing) {
      throw new NotFoundException('Support ticket not found.');
    }

    const updated = await this.prisma.supportTicket.update({
      where: { id: ticketId },
      data: {
        status,
        resolvedAt:
          status === 'RESOLVED' || status === 'CLOSED' ? new Date() : null,
      },
      include: {
        tenant: { select: { id: true, name: true, schoolCode: true } },
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });

    await this.prisma.auditLog.create({
      data: {
        tenantId: existing.tenantId,
        action: 'SUPPORT_TICKET_STATUS_UPDATED',
        resource: 'SupportTicket',
        details: {
          ticketNumber: existing.ticketNumber,
          status,
        },
      },
    });

    void this.notifications?.emit({
      eventKey: 'SUPPORT_TICKET_STATUS_UPDATED',
      tenantId: existing.tenantId,
      idempotencyKey: `TICKET_STATUS:${ticketId}:${status}:${Date.now()}`,
      title: `Support Ticket ${existing.ticketNumber} Marked ${status}`,
      summary: `Support ticket "${existing.subject}" status has been updated to ${status}.`,
      audiences: ['SCHOOL_ADMIN', 'ACTOR_USER'],
      extraRecipients: existing.createdByEmail
        ? [
            {
              audience: 'ACTOR_USER',
              email: existing.createdByEmail,
              name: existing.createdByName,
              roleLabel: existing.createdByRole,
            },
          ]
        : [],
      details: [
        { label: 'Ticket Number', value: existing.ticketNumber },
        { label: 'Subject', value: existing.subject },
        { label: 'New Status', value: status },
      ],
      ctaLabel: 'Open Support Chat',
      ctaPath: '/support',
    });

    return {
      success: true,
      ticket: updated,
    };
  }
}

