import { Injectable } from '@nestjs/common';
import { decryptSensitiveValue } from '../common/crypto.util.js';

export interface MessagingSettingsInput {
  deliveryChannel: string; // WHATSAPP | SMS | WHATSAPP_AND_SMS
  whatsappProvider: string; // META_CLOUD | CUSTOM_WEBHOOK | NONE
  whatsappPhoneNumberId?: string | null;
  whatsappTokenEncrypted?: string | null;
  whatsappTemplateName?: string | null;
  whatsappLanguage?: string | null;
  whatsappWebhookUrl?: string | null;
  smsProvider: string; // APITXT | CUSTOM_HTTP | NONE
  smsApiUrl?: string | null;
  smsSenderId?: string | null;
  smsApiKeyEncrypted?: string | null;
  smsTemplateId?: string | null;
  smsPeId?: string | null;
  publicMediaBaseUrl?: string | null;
}

export interface ChannelDispatchResult {
  channel: 'WHATSAPP' | 'SMS';
  providerName: string;
  providerConfigured: boolean;
  status: 'SENT' | 'DELIVERED' | 'FAILED';
  providerMessageId?: string;
  httpStatus?: number;
  requestSummary: string;
  providerResponse: string;
  errorMessage?: string;
}

@Injectable()
export class BirthdayMessagingService {
  private safeDecrypt(encrypted?: string | null): string {
    if (!encrypted) return '';
    try {
      return decryptSensitiveValue(encrypted);
    } catch {
      return '';
    }
  }

  resolvePublicMediaUrl(cardUrl?: string | null, overrideBaseUrl?: string | null): string | null {
    const clean = String(cardUrl || '').trim();
    if (!clean) return null;
    if (/^https?:\/\//i.test(clean)) return clean;
    const base = (
      overrideBaseUrl ||
      process.env.NEXT_PUBLIC_APP_URL ||
      process.env.FRONTEND_URL ||
      'https://schooliqcrm.srpskanhra.com'
    ).replace(/\/+$/, '');
    return `${base}${clean.startsWith('/') ? '' : '/'}${clean}`;
  }

  async sendBirthdayGreeting(params: {
    settings: MessagingSettingsInput;
    mobileE164: string;
    mobileLast10: string;
    recipientName: string;
    messageText: string;
    cardUrl?: string | null;
  }): Promise<{
    overallStatus: 'SENT' | 'FAILED';
    primaryProviderName: string;
    primaryMessageId?: string;
    failureReason?: string;
    attempts: ChannelDispatchResult[];
  }> {
    const mode = (params.settings.deliveryChannel || 'WHATSAPP').toUpperCase();
    const attempts: ChannelDispatchResult[] = [];

    if (mode === 'WHATSAPP' || mode === 'WHATSAPP_AND_SMS') {
      attempts.push(await this.sendViaWhatsApp(params));
    }
    if (mode === 'SMS' || mode === 'WHATSAPP_AND_SMS') {
      attempts.push(await this.sendViaSms(params));
    }

    const succeeded = attempts.find((a) => a.status === 'SENT' || a.status === 'DELIVERED');
    if (succeeded) {
      return {
        overallStatus: 'SENT',
        primaryProviderName: succeeded.providerName,
        primaryMessageId: succeeded.providerMessageId,
        failureReason: attempts
          .filter((a) => a.status === 'FAILED')
          .map((a) => `${a.channel}: ${a.errorMessage || 'Failed'}`)
          .join(' | ') || undefined,
        attempts,
      };
    }

    return {
      overallStatus: 'FAILED',
      primaryProviderName: attempts[0]?.providerName || 'UNCONFIGURED',
      failureReason:
        attempts.map((a) => `${a.channel}: ${a.errorMessage || 'Failed'}`).join(' | ') ||
        'No messaging provider configured.',
      attempts,
    };
  }

  private async sendViaWhatsApp(params: {
    settings: MessagingSettingsInput;
    mobileE164: string;
    recipientName: string;
    messageText: string;
    cardUrl?: string | null;
  }): Promise<ChannelDispatchResult> {
    const provider = (params.settings.whatsappProvider || 'NONE').toUpperCase();
    const token =
      this.safeDecrypt(params.settings.whatsappTokenEncrypted) ||
      (process.env.WHATSAPP_CLOUD_API_TOKEN || '').trim();
    const phoneId =
      (params.settings.whatsappPhoneNumberId || '').trim() ||
      (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
    const webhookUrl =
      (params.settings.whatsappWebhookUrl || '').trim() ||
      (process.env.WHATSAPP_WEBHOOK_URL || '').trim();

    if (provider === 'NONE' && !token && !webhookUrl) {
      return {
        channel: 'WHATSAPP',
        providerName: 'META_CLOUD_UNCONFIGURED',
        providerConfigured: false,
        status: 'FAILED',
        requestSummary: `To ${params.mobileE164}`,
        providerResponse: 'WhatsApp provider is not configured.',
        errorMessage:
          'WhatsApp Cloud API credentials are not configured in Birthday Settings.',
      };
    }

    const publicImageUrl = this.resolvePublicMediaUrl(
      params.cardUrl,
      params.settings.publicMediaBaseUrl
    );

    // Option A: Custom WhatsApp Webhook (e.g. AiSensy / Interakt / Relay)
    if (provider === 'CUSTOM_WEBHOOK' && webhookUrl) {
      const payload = {
        to: params.mobileE164,
        recipientName: params.recipientName,
        message: params.messageText,
        mediaUrl: publicImageUrl,
      };
      try {
        const res = await fetch(webhookUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(payload),
        });
        const raw = await res.text();
        let parsed: Record<string, unknown> | null = null;
        try {
          parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
        } catch {
          parsed = null;
        }
        const ok = res.ok && parsed?.success !== false;
        const msgId =
          typeof parsed?.messageId === 'string'
            ? parsed.messageId
            : typeof parsed?.id === 'string'
              ? parsed.id
              : undefined;
        return {
          channel: 'WHATSAPP',
          providerName: 'CUSTOM_WEBHOOK',
          providerConfigured: true,
          status: ok ? 'SENT' : 'FAILED',
          providerMessageId: msgId,
          httpStatus: res.status,
          requestSummary: `POST ${webhookUrl} -> ${params.mobileE164}`,
          providerResponse: raw.slice(0, 800),
          errorMessage: ok
            ? undefined
            : `Webhook HTTP ${res.status}: ${raw.slice(0, 200) || 'Delivery failed'}`,
        };
      } catch (err: unknown) {
        return {
          channel: 'WHATSAPP',
          providerName: 'CUSTOM_WEBHOOK',
          providerConfigured: true,
          status: 'FAILED',
          requestSummary: `POST ${webhookUrl} -> ${params.mobileE164}`,
          providerResponse: '',
          errorMessage:
            err instanceof Error ? err.message : 'WhatsApp webhook unreachable',
        };
      }
    }

    // Option B: Meta WhatsApp Business Cloud API
    if (!token || !phoneId) {
      return {
        channel: 'WHATSAPP',
        providerName: 'META_CLOUD',
        providerConfigured: false,
        status: 'FAILED',
        requestSummary: `To ${params.mobileE164}`,
        providerResponse: 'Missing Phone Number ID or Access Token.',
        errorMessage:
          'Meta WhatsApp Phone Number ID or Access Token is not configured.',
      };
    }

    const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`;
    const tplName = (params.settings.whatsappTemplateName || '').trim();
    const bodyPayload = tplName
      ? {
          messaging_product: 'whatsapp',
          to: params.mobileE164,
          type: 'template',
          template: {
            name: tplName,
            language: { code: params.settings.whatsappLanguage || 'en' },
            components: [
              ...(publicImageUrl
                ? [
                    {
                      type: 'header',
                      parameters: [{ type: 'image', image: { link: publicImageUrl } }],
                    },
                  ]
                : []),
              {
                type: 'body',
                parameters: [
                  { type: 'text', text: params.recipientName },
                  { type: 'text', text: params.messageText.slice(0, 900) },
                ],
              },
            ],
          },
        }
      : publicImageUrl
        ? {
            messaging_product: 'whatsapp',
            to: params.mobileE164,
            type: 'image',
            image: {
              link: publicImageUrl,
              caption: params.messageText.slice(0, 1024),
            },
          }
        : {
            messaging_product: 'whatsapp',
            to: params.mobileE164,
            type: 'text',
            text: { body: params.messageText.slice(0, 4096) },
          };

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(bodyPayload),
      });
      const raw = await res.text();
      let parsed: Record<string, unknown> | null = null;
      try {
        parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
      } catch {
        parsed = null;
      }

      const messages = Array.isArray(parsed?.messages)
        ? (parsed.messages as Array<Record<string, unknown>>)
        : [];
      const msgId = typeof messages[0]?.id === 'string' ? messages[0].id : undefined;
      const apiErr = (parsed?.error as Record<string, unknown> | undefined)?.message;
      const ok = res.ok && Boolean(msgId);

      return {
        channel: 'WHATSAPP',
        providerName: 'META_CLOUD',
        providerConfigured: true,
        status: ok ? 'SENT' : 'FAILED',
        providerMessageId: msgId,
        httpStatus: res.status,
        requestSummary: `Meta Cloud ${phoneId} -> ${params.mobileE164} (${tplName ? `template:${tplName}` : publicImageUrl ? 'image' : 'text'})`,
        providerResponse: raw.slice(0, 800),
        errorMessage: ok
          ? undefined
          : typeof apiErr === 'string'
            ? apiErr
            : `WhatsApp API HTTP ${res.status}`,
      };
    } catch (err: unknown) {
      return {
        channel: 'WHATSAPP',
        providerName: 'META_CLOUD',
        providerConfigured: true,
        status: 'FAILED',
        requestSummary: `Meta Cloud -> ${params.mobileE164}`,
        providerResponse: '',
        errorMessage:
          err instanceof Error ? err.message : 'Meta Cloud API unreachable',
      };
    }
  }

  private async sendViaSms(params: {
    settings: MessagingSettingsInput;
    mobileE164: string;
    mobileLast10: string;
    messageText: string;
    cardUrl?: string | null;
  }): Promise<ChannelDispatchResult> {
    const provider = (params.settings.smsProvider || 'APITXT').toUpperCase();
    const apiKey =
      this.safeDecrypt(params.settings.smsApiKeyEncrypted) ||
      (process.env.APITXT_API_KEY || '').trim();
    const endpoint =
      (params.settings.smsApiUrl || '').trim() ||
      (process.env.APITXT_BIRTHDAY_API_URL || 'https://apitxt.com/api/sendSMS').trim();
    const senderId =
      (params.settings.smsSenderId || '').trim() ||
      (process.env.APITXT_SENDER_ID || 'SCHLIQ').trim();

    if (provider === 'NONE' || !apiKey) {
      return {
        channel: 'SMS',
        providerName: 'APITXT_UNCONFIGURED',
        providerConfigured: false,
        status: 'FAILED',
        requestSummary: `To ${params.mobileE164}`,
        providerResponse: 'SMS API key is not configured.',
        errorMessage: 'SMS gateway API key is not configured.',
      };
    }

    try {
      const formBody = new URLSearchParams({
        authkey: apiKey,
        sender: senderId,
        mobiles: params.mobileE164,
        message: params.messageText.replace(/\s+/g, ' ').trim().slice(0, 480),
        route: process.env.APITXT_ROUTE || '4',
      });
      if (params.settings.smsTemplateId || process.env.APITXT_BIRTHDAY_TEMPLATE_ID) {
        formBody.set(
          'template_id',
          (params.settings.smsTemplateId || process.env.APITXT_BIRTHDAY_TEMPLATE_ID || '').trim()
        );
      }
      if (params.settings.smsPeId || process.env.APITXT_PE_ID) {
        formBody.set(
          'pe_id',
          (params.settings.smsPeId || process.env.APITXT_PE_ID || '').trim()
        );
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formBody.toString(),
      });
      const raw = await res.text();
      let parsed: Record<string, unknown> | null = null;
      try {
        parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
      } catch {
        parsed = null;
      }
      const ok =
        res.ok && parsed?.status !== 'error' && parsed?.type !== 'error';
      const msgId =
        typeof parsed?.request_id === 'string'
          ? parsed.request_id
          : typeof parsed?.message_id === 'string'
            ? parsed.message_id
            : undefined;

      return {
        channel: 'SMS',
        providerName: provider,
        providerConfigured: true,
        status: ok ? 'SENT' : 'FAILED',
        providerMessageId: msgId,
        httpStatus: res.status,
        requestSummary: `SMS ${provider} -> ${params.mobileE164}`,
        providerResponse: raw.slice(0, 800),
        errorMessage: ok
          ? undefined
          : typeof parsed?.message === 'string'
            ? parsed.message
            : `SMS gateway HTTP ${res.status}`,
      };
    } catch (err: unknown) {
      return {
        channel: 'SMS',
        providerName: provider,
        providerConfigured: true,
        status: 'FAILED',
        requestSummary: `SMS ${provider} -> ${params.mobileE164}`,
        providerResponse: '',
        errorMessage: err instanceof Error ? err.message : 'SMS gateway unreachable',
      };
    }
  }
}
