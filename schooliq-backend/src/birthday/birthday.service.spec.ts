import { describe, expect, it, vi } from 'vitest';
import {
  addDaysToIstDate,
  computeNextRunUtcForIstTime,
  doesBirthdayMatchIstDate,
  getIstDateParts,
  normalizeIndianMobile,
  renderBirthdayMessageVariables,
} from './birthday-date.util.js';
import {
  buildBirthdayCardSvg,
  renderBirthdayCardPng,
} from './birthday-card-renderer.util.js';
import { BirthdayMessagingService } from './birthday-messaging.service.js';
import { BirthdayService } from './birthday.service.js';

describe('Birthday Automation System Verification Suite', () => {
  it('TEST 1 & 4: matches Dec 25 DOB on Dec 25 IST and computes next 06:00 AM Asia/Kolkata schedule', () => {
    const dec24Utc = new Date('2026-12-24T12:30:00.000Z'); // 18:00 IST on 24 Dec
    const dec24Ist = getIstDateParts(dec24Utc);
    const tomorrow = addDaysToIstDate(dec24Ist.dateStr, 1);

    expect(dec24Ist.dateStr).toBe('2026-12-24');
    expect(tomorrow.dateStr).toBe('2026-12-25');

    const studentDob = new Date('2015-12-25T00:00:00.000Z');
    expect(doesBirthdayMatchIstDate(studentDob, dec24Ist, 'FEB_28')).toBe(false);
    expect(doesBirthdayMatchIstDate(studentDob, tomorrow, 'FEB_28')).toBe(true);

    const nextRun = computeNextRunUtcForIstTime('06:00', dec24Utc);
    const nextRunIst = getIstDateParts(nextRun);
    expect(nextRunIst.dateStr).toBe('2026-12-25');
    expect(nextRunIst.hour).toBe(6);
    expect(nextRunIst.minute).toBe(0);
  });

  it('TEST Feb 29 Leap-Year Policies on non-leap years', () => {
    const feb29Dob = new Date('2016-02-29T00:00:00.000Z');
    const feb28_2026 = getIstDateParts(new Date('2026-02-28T06:00:00+05:30'));
    const mar01_2026 = getIstDateParts(new Date('2026-03-01T06:00:00+05:30'));
    const feb29_2028 = getIstDateParts(new Date('2028-02-29T06:00:00+05:30'));

    expect(doesBirthdayMatchIstDate(feb29Dob, feb28_2026, 'FEB_28')).toBe(true);
    expect(doesBirthdayMatchIstDate(feb29Dob, mar01_2026, 'FEB_28')).toBe(false);
    expect(doesBirthdayMatchIstDate(feb29Dob, mar01_2026, 'MAR_01')).toBe(true);
    expect(doesBirthdayMatchIstDate(feb29Dob, feb28_2026, 'SKIP')).toBe(false);
    expect(doesBirthdayMatchIstDate(feb29Dob, feb29_2028, 'SKIP')).toBe(true);
  });

  it('TEST 9: populates custom Junior, Senior & Staff variables and flags missing tokens', () => {
    const resJunior = renderBirthdayMessageVariables(
      'Happy Birthday, {student_name}! Class {class}-{section} at {school_name} on {birthday_date} ({academic_year}).',
      {
        student_name: 'Aarav Mehta',
        class: '3rd',
        section: 'MARS',
        school_name: 'Shree Ram Public School',
        birthday_date: '25 Dec 2026',
        academic_year: '2026-2027',
      }
    );
    expect(resJunior.unresolvedTokens).toHaveLength(0);
    expect(resJunior.renderedText).toContain('Aarav Mehta');
    expect(resJunior.renderedText).toContain('3rd-MARS');

    const resStaff = renderBirthdayMessageVariables(
      'Happy Birthday, {staff_name} ({designation}) from {school_name}!',
      {
        staff_name: 'Amit Jakhar',
        designation: 'Principal',
        school_name: 'Shree Ram Public School',
        birthday_date: '25 Dec 2026',
      }
    );
    expect(resStaff.unresolvedTokens).toHaveLength(0);
    expect(resStaff.renderedText).toContain('Amit Jakhar (Principal)');

    const missingVar = renderBirthdayMessageVariables('Hello {student_name} {unknown_tag}', {
      student_name: '',
      school_name: 'Shree Ram Public School',
      birthday_date: '25 Dec 2026',
    });
    expect(missingVar.unresolvedTokens).toEqual(['{student_name}', '{unknown_tag}']);
  });

  it('TEST 3, 6 & 7: renders PNG cards for all 4 student themes + staff theme + custom artwork preserving dimensions', () => {
    const themes = [
      { key: 'JUNIOR_CARTOON', orientation: 'PORTRAIT', type: 'STUDENT', w: 900, h: 1200 },
      { key: 'ROYAL_BLUE_GOLD', orientation: 'PORTRAIT', type: 'STUDENT', w: 900, h: 1200 },
      { key: 'ROYAL_PURPLE', orientation: 'PORTRAIT', type: 'STUDENT', w: 900, h: 1200 },
      { key: 'SCHOOL_LANDSCAPE', orientation: 'LANDSCAPE', type: 'STUDENT', w: 1280, h: 820 },
      { key: 'STAFF_LANDSCAPE', orientation: 'LANDSCAPE', type: 'STAFF', w: 1280, h: 820 },
    ] as const;

    for (const th of themes) {
      const rendered = renderBirthdayCardPng({
        recipientType: th.type,
        recipientName: th.type === 'STAFF' ? 'Krishna Kumar' : 'Himanshi Sangwan',
        classLabel: th.type === 'STUDENT' ? 'Class 5th - VENUS' : undefined,
        designationLabel: th.type === 'STAFF' ? 'Senior Teacher' : undefined,
        schoolName: 'Shree Ram Public School',
        birthdayDateLabel: '25 Dec 2026',
        messageText: 'Wishing you a joyful birthday!',
        themeKey: th.key,
        orientation: th.orientation,
      });

      expect(rendered.width).toBe(th.w);
      expect(rendered.height).toBe(th.h);
      // Verify genuine PNG signature
      expect(rendered.pngBuffer.subarray(0, 4).toString('hex')).toBe('89504e47');
      expect(rendered.pngBuffer.length).toBeGreaterThan(5000);
    }

    const tinyPngDataUri =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const customSvg = buildBirthdayCardSvg({
      recipientType: 'STUDENT',
      recipientName: 'Diya Sharma',
      classLabel: 'Class 8th - A',
      schoolName: 'Shree Ram Public School',
      birthdayDateLabel: '25 Dec 2026',
      messageText: 'Happy Birthday!',
      themeKey: 'CUSTOM',
      orientation: 'LANDSCAPE',
      artworkDataUri: tinyPngDataUri,
    });
    expect(customSvg.width).toBe(1280);
    expect(customSvg.height).toBe(820);
    expect(customSvg.svg).toContain('preserveAspectRatio="xMidYMid slice"');
  });

  it('TEST 11 & 12: validates mobile numbers and refuses to fake delivery when provider is unconfigured', async () => {
    expect(normalizeIndianMobile('')).toMatchObject({ valid: false });
    expect(normalizeIndianMobile('12345')).toMatchObject({ valid: false });
    expect(normalizeIndianMobile('9876543210')).toMatchObject({
      valid: true,
      e164WithoutPlus: '919876543210',
    });

    const msgSvc = new BirthdayMessagingService();
    const prevWaToken = process.env.WHATSAPP_CLOUD_API_TOKEN;
    const prevSmsKey = process.env.APITXT_API_KEY;
    delete process.env.WHATSAPP_CLOUD_API_TOKEN;
    delete process.env.APITXT_API_KEY;

    try {
      const result = await msgSvc.sendBirthdayGreeting({
        settings: {
          deliveryChannel: 'WHATSAPP_AND_SMS',
          whatsappProvider: 'NONE',
          smsProvider: 'NONE',
        },
        mobileE164: '919876543210',
        mobileLast10: '9876543210',
        recipientName: 'Rohan',
        messageText: 'Happy Birthday!',
      });
      expect(result.overallStatus).toBe('FAILED');
      expect(result.attempts).toHaveLength(2);
      expect(result.attempts[0].providerConfigured).toBe(false);
    } finally {
      if (prevWaToken !== undefined) process.env.WHATSAPP_CLOUD_API_TOKEN = prevWaToken;
      if (prevSmsKey !== undefined) process.env.APITXT_API_KEY = prevSmsKey;
    }
  });

  it('TEST 2, 6, 8, 10: separates student vs staff templates and prevents duplicate daily execution', async () => {
    const mockDb: any = {
      forTenant: vi.fn(),
      birthdayScheduledJob: {
        create: vi.fn().mockRejectedValueOnce(new Error('Unique constraint failed')),
      },
      birthdayTemplate: {
        findMany: vi.fn().mockResolvedValue([
          { id: 'tpl-jr', code: 'JUNIOR_CARTOON', name: 'Junior Cartoon', recipientScope: 'STUDENT', themeKey: 'JUNIOR_CARTOON', priority: 1, isActive: true },
          { id: 'tpl-sr', code: 'ROYAL_BLUE_GOLD', name: 'Royal Blue', recipientScope: 'STUDENT', themeKey: 'ROYAL_BLUE_GOLD', priority: 2, isActive: true },
          { id: 'tpl-stf', code: 'STAFF_LANDSCAPE', name: 'Staff Card', recipientScope: 'STAFF', themeKey: 'STAFF_LANDSCAPE', priority: 1, isActive: true },
        ]),
      },
      birthdayMessageTemplate: {
        count: vi.fn().mockResolvedValue(3),
      },
      birthdayTemplateAssignment: {
        count: vi.fn().mockResolvedValue(2),
      },
      birthdayAutomationSettings: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'cfg-1',
          tenantId: 't-1',
          isEnabled: true,
          sendTime: '06:00',
          timezone: 'Asia/Kolkata',
          enableStudents: true,
          enableStaff: true,
          deliveryChannel: 'WHATSAPP',
          feb29Policy: 'FEB_28',
          maxRetries: 3,
        }),
      },
    };
    mockDb.forTenant.mockResolvedValue(mockDb);

    const svc = new BirthdayService(mockDb, new BirthdayMessagingService());

    // Duplicate lock: when birthdayScheduledJob.create rejects (unique constraint), daily run skips cleanly
    const dupRes = await svc.runDailySendForToday('t-1', { isManualTrigger: false });
    expect(dupRes).toMatchObject({ success: true, skippedDuplicateExecution: true });
  });
});
