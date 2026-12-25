import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { decryptSensitiveValue } from '../common/crypto.util.js';

@Injectable()
export class RazorpayIntegrationService {
  private readonly logger = new Logger(RazorpayIntegrationService.name);

  constructor(private readonly prisma: PrismaService) {}

  private safeDecrypt(encrypted?: string | null): string {
    if (!encrypted) return '';
    try {
      return decryptSensitiveValue(encrypted);
    } catch {
      return '';
    }
  }

  /**
   * Verifies Razorpay HMAC-SHA256 webhook signature using timingSafeEqual.
   */
  verifySignature(rawBody: string | Buffer, signature: string, secret: string): boolean {
    if (!signature || !secret) return false;
    const expectedHex = createHmac('sha256', secret).update(rawBody).digest('hex');
    const a = Buffer.from(expectedHex, 'utf8');
    const b = Buffer.from(signature.trim(), 'utf8');
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  }

  /**
   * Creates a live Razorpay Payment Link using the school's OWN encrypted vault credentials.
   */
  async createPaymentLinkForStudent(
    tenantId: string,
    input: {
      studentId: string;
      studentName: string;
      admissionNo: string;
      amountInr: number;
      parentPhone?: string;
      description?: string;
    }
  ) {
    const amountInr = Number(input.amountInr);
    if (!Number.isFinite(amountInr) || amountInr <= 0) {
      throw new BadRequestException('Due amount must be greater than ₹0.');
    }

    const vault = await this.prisma.schoolExamVault.findUnique({
      where: { tenantId },
    });

    const keyId = vault?.razorpayKeyId?.trim() || '';
    const keySecret = this.safeDecrypt(vault?.razorpayKeySecretEncrypted);

    if (!keyId || !keySecret) {
      throw new BadRequestException(
        'Razorpay credentials are not configured for this school yet. Add Key ID and Key Secret inside Examination Settings Vault.'
      );
    }

    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const cleanPhone = (input.parentPhone || '').replace(/\D/g, '').slice(-10);

    const payload = {
      amount: Math.round(amountInr * 100), // paise
      currency: 'INR',
      accept_partial: false,
      description:
        input.description ||
        `Exam Fee Clearance for ${input.studentName} (${input.admissionNo})`,
      customer: {
        name: input.studentName,
        ...(cleanPhone.length === 10 ? { contact: `+91${cleanPhone}` } : {}),
      },
      notify: {
        sms: false,
        email: false,
      },
      notes: {
        tenantId,
        studentId: input.studentId,
        admissionNo: input.admissionNo,
        purpose: 'EXAM_FEE_CLEARANCE',
      },
    };

    const res = await fetch('https://api.razorpay.com/v1/payment_links', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      const errObj = data.error as { description?: string } | undefined;
      throw new BadRequestException(
        errObj?.description || `Razorpay API error (${res.status})`
      );
    }

    return {
      paymentLinkId: String(data.id || ''),
      shortUrl: String(data.short_url || ''),
      amountInr,
      status: String(data.status || 'created'),
    };
  }

  /**
   * Handles incoming Razorpay webhook for a specific school tenant.
   * Strictly verifies HMAC signature + deduplicates repeat events idempotently.
   */
  async handleWebhook(
    tenantId: string,
    rawBody: string | Buffer,
    signature: string,
    body: Record<string, unknown>
  ) {
    const vault = await this.prisma.schoolExamVault.findUnique({
      where: { tenantId },
    });
    const webhookSecret = this.safeDecrypt(vault?.razorpayWebhookSecretEnc);
    if (!webhookSecret) {
      throw new UnauthorizedException(
        'Webhook secret is not configured for this school.'
      );
    }

    const ok = this.verifySignature(rawBody, signature, webhookSecret);
    if (!ok) {
      throw new UnauthorizedException('Invalid Razorpay webhook signature.');
    }

    const eventType = String(body.event || '');
    const payloadObj = (body.payload || {}) as Record<string, unknown>;
    const plinkWrapper = (payloadObj.payment_link || {}) as Record<string, unknown>;
    const entity = (plinkWrapper.entity || {}) as Record<string, unknown>;
    const notes = (entity.notes || {}) as Record<string, unknown>;
    const eventId = String(body.id || entity.id || `${eventType}-${Date.now()}`);

    if (eventType !== 'payment_link.paid') {
      return { received: true, ignored: true, eventType };
    }

    const studentId = String(notes.studentId || '');
    if (!studentId || notes.tenantId !== tenantId) {
      return { received: true, ignored: true, reason: 'No matching tenant/student notes.' };
    }

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const sys =
      tenant?.systemSettings && typeof tenant.systemSettings === 'object'
        ? { ...(tenant.systemSettings as Record<string, unknown>) }
        : {};
    const feesErp =
      sys.feesErp && typeof sys.feesErp === 'object'
        ? { ...(sys.feesErp as Record<string, unknown>) }
        : {};

    const processedIds = Array.isArray(feesErp.processedRazorpayEvents)
      ? feesErp.processedRazorpayEvents.map(String)
      : [];
    if (processedIds.includes(eventId)) {
      return { received: true, duplicate: true, eventId };
    }

    // Mark student pending invoices PAID
    const invoices = Array.isArray(feesErp.invoices)
      ? (feesErp.invoices as Array<Record<string, unknown>>)
      : [];
    const updatedInvoices = invoices.map((inv) => {
      if (String(inv.studentId || '') === studentId && inv.status !== 'PAID') {
        const total = Number(inv.totalAmount ?? inv.amount ?? 0);
        return {
          ...inv,
          status: 'PAID',
          paidAmount: total,
          paidAt: new Date().toISOString(),
          paymentMode: 'RAZORPAY_UPI',
          razorpayPaymentLinkId: String(entity.id || ''),
        };
      }
      return inv;
    });

    feesErp.invoices = updatedInvoices;
    feesErp.processedRazorpayEvents = [...processedIds.slice(-199), eventId];
    sys.feesErp = feesErp;

    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { systemSettings: sys as Prisma.InputJsonValue },
    });

    // Optional instant WhatsApp admit card dispatch if configured
    let admitCardAutoSent = false;
    if (vault?.autoSendAdmitOnFeePaid) {
      const waSent = await this.dispatchAdmitCardWhatsApp(tenantId, studentId, vault);
      admitCardAutoSent = waSent;
    }

    this.logger.log(
      `Razorpay payment_link.paid processed for tenant=${tenantId}, student=${studentId}, autoWa=${admitCardAutoSent}`
    );

    return {
      received: true,
      paid: true,
      studentId,
      eventId,
      admitCardAutoSent,
    };
  }

  private async dispatchAdmitCardWhatsApp(
    tenantId: string,
    studentId: string,
    vault: {
      whatsappProvider: string;
      whatsappPhoneNumberId: string | null;
      whatsappTokenEncrypted: string | null;
      whatsappWebhookUrl: string | null;
      whatsappAdmitTemplateName: string | null;
    }
  ): Promise<boolean> {
    try {
      const student = await this.prisma.student.findFirst({
        where: { id: studentId, tenantId },
        include: {
          guardians: { where: { isPrimary: true }, take: 1 },
        },
      });
      if (!student) return false;
      const phone = (student.guardians[0]?.phone || '').replace(/\D/g, '');
      if (phone.length < 10) return false;
      const fullPhone = phone.length === 10 ? `91${phone}` : phone;

      const token = this.safeDecrypt(vault.whatsappTokenEncrypted);
      if (vault.whatsappProvider === 'META_CLOUD' && vault.whatsappPhoneNumberId && token) {
        const res = await fetch(
          `https://graph.facebook.com/v20.0/${vault.whatsappPhoneNumberId}/messages`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              to: fullPhone,
              type: 'text',
              text: {
                body: `Fee Received! Dear Parent, payment for ${student.firstName} ${student.lastName} (${student.admissionNo}) is verified. Your exam Admit Card is now unlocked and ready!`,
              },
            }),
          }
        );
        return res.ok;
      }

      if (vault.whatsappProvider === 'WEBHOOK' && vault.whatsappWebhookUrl) {
        const res = await fetch(vault.whatsappWebhookUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            event: 'ADMIT_CARD_READY',
            tenantId,
            studentId,
            studentName: `${student.firstName} ${student.lastName}`.trim(),
            admissionNo: student.admissionNo,
            phone: fullPhone,
            templateName: vault.whatsappAdmitTemplateName || undefined,
          }),
        });
        return res.ok;
      }
      return false;
    } catch {
      return false;
    }
  }
}
