import 'dotenv/config';
import test from 'node:test';
import assert from 'node:assert/strict';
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
import { MasterAdminService } from '../master-admin/master-admin.service.js';
import {
  assertBirthdayModuleEnabled,
  assertBirthdaySubmoduleEnabled,
  ALL_BIRTHDAY_SUBMODULE_KEYS,
} from './birthday-access.util.js';
import { PrismaService } from '../prisma/prisma.service.js';

test('TEST 1 & 4: Dec 25 DOB upcoming on Dec 24 & 06:00 AM IST next-run computation', () => {
  const dec24Utc = new Date('2026-12-24T12:30:00.000Z'); // 18:00 IST on 24 Dec
  const dec24Ist = getIstDateParts(dec24Utc);
  const tomorrow = addDaysToIstDate(dec24Ist.dateStr, 1);

  assert.equal(dec24Ist.dateStr, '2026-12-24');
  assert.equal(tomorrow.dateStr, '2026-12-25');

  const studentDob = new Date('2015-12-25T00:00:00.000Z');
  assert.equal(doesBirthdayMatchIstDate(studentDob, dec24Ist, 'FEB_28'), false);
  assert.equal(doesBirthdayMatchIstDate(studentDob, tomorrow, 'FEB_28'), true);

  const nextRun = computeNextRunUtcForIstTime('06:00', dec24Utc);
  const nextRunIst = getIstDateParts(nextRun);
  assert.equal(nextRunIst.dateStr, '2026-12-25');
  assert.equal(nextRunIst.hour, 6);
  assert.equal(nextRunIst.minute, 0);
});

test('TEST Edge Case 23: Feb 29 leap-year policies', () => {
  const feb29Dob = new Date('2016-02-29T00:00:00.000Z');
  const feb28_2026 = getIstDateParts(new Date('2026-02-28T06:00:00+05:30'));
  const mar01_2026 = getIstDateParts(new Date('2026-03-01T06:00:00+05:30'));
  const feb29_2028 = getIstDateParts(new Date('2028-02-29T06:00:00+05:30'));

  assert.equal(doesBirthdayMatchIstDate(feb29Dob, feb28_2026, 'FEB_28'), true);
  assert.equal(doesBirthdayMatchIstDate(feb29Dob, mar01_2026, 'FEB_28'), false);
  assert.equal(doesBirthdayMatchIstDate(feb29Dob, mar01_2026, 'MAR_01'), true);
  assert.equal(doesBirthdayMatchIstDate(feb29Dob, feb28_2026, 'SKIP'), false);
  assert.equal(doesBirthdayMatchIstDate(feb29Dob, feb29_2028, 'SKIP'), true);
});

test('TEST 9: variable substitution & unresolved token detection for Junior, Senior & Staff', () => {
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
  assert.equal(resJunior.unresolvedTokens.length, 0);
  assert.ok(resJunior.renderedText.includes('Aarav Mehta'));
  assert.ok(resJunior.renderedText.includes('3rd-MARS'));

  const resStaff = renderBirthdayMessageVariables(
    'Happy Birthday, {staff_name} ({designation}) from {school_name}!',
    {
      staff_name: 'Amit Jakhar',
      designation: 'Principal',
      school_name: 'Shree Ram Public School',
      birthday_date: '25 Dec 2026',
    }
  );
  assert.equal(resStaff.unresolvedTokens.length, 0);
  assert.ok(resStaff.renderedText.includes('Amit Jakhar (Principal)'));

  const missingVar = renderBirthdayMessageVariables('Hello {student_name} {unknown_tag}', {
    student_name: '',
    school_name: 'Shree Ram Public School',
    birthday_date: '25 Dec 2026',
  });
  assert.deepEqual(missingVar.unresolvedTokens, ['{student_name}', '{unknown_tag}']);
});

test('TEST 3, 6, 7: PNG rendering for all 10 themes (Print Art + Classic Vector) & custom artwork preservation', () => {
  const themes = [
    { key: 'JUNIOR_CARTOON', orientation: 'PORTRAIT', type: 'STUDENT', w: 832, h: 1248 },
    { key: 'ROYAL_BLUE_GOLD', orientation: 'PORTRAIT', type: 'STUDENT', w: 832, h: 1248 },
    { key: 'ROYAL_PURPLE', orientation: 'PORTRAIT', type: 'STUDENT', w: 832, h: 1248 },
    { key: 'SCHOOL_LANDSCAPE', orientation: 'LANDSCAPE', type: 'STUDENT', w: 1248, h: 832 },
    { key: 'STAFF_LANDSCAPE', orientation: 'LANDSCAPE', type: 'STAFF', w: 1248, h: 832 },
    { key: 'JUNIOR_CARTOON_SVG', orientation: 'LANDSCAPE', type: 'STUDENT', w: 1280, h: 820 },
    { key: 'ROYAL_BLUE_GOLD_SVG', orientation: 'LANDSCAPE', type: 'STUDENT', w: 1280, h: 820 },
    { key: 'ROYAL_PURPLE_SVG', orientation: 'LANDSCAPE', type: 'STUDENT', w: 1280, h: 820 },
    { key: 'SCHOOL_CLASSIC_SVG', orientation: 'LANDSCAPE', type: 'STUDENT', w: 1280, h: 820 },
    { key: 'STAFF_ROYAL_SVG', orientation: 'LANDSCAPE', type: 'STAFF', w: 1280, h: 820 },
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

    assert.equal(rendered.width, th.w);
    assert.equal(rendered.height, th.h);
    assert.equal(rendered.pngBuffer.subarray(0, 4).toString('hex'), '89504e47');
    assert.ok(rendered.pngBuffer.length > 5000);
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
  assert.equal(customSvg.width, 1248);
  assert.equal(customSvg.height, 832);
  assert.ok(customSvg.svg.includes('preserveAspectRatio="xMidYMid slice"'));
});

test('TEST 11 & 12: mobile validation & honest failure when providers are unconfigured', async () => {
  assert.equal(normalizeIndianMobile('').valid, false);
  assert.equal(normalizeIndianMobile('12345').valid, false);
  const okNum = normalizeIndianMobile('9876543210');
  assert.equal(okNum.valid, true);
  assert.equal(okNum.e164WithoutPlus, '919876543210');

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
    assert.equal(result.overallStatus, 'FAILED');
    assert.equal(result.attempts.length, 2);
    assert.equal(result.attempts[0].providerConfigured, false);
  } finally {
    if (prevWaToken !== undefined) process.env.WHATSAPP_CLOUD_API_TOKEN = prevWaToken;
    if (prevSmsKey !== undefined) process.env.APITXT_API_KEY = prevSmsKey;
  }
});

test('TEST Master Vault Placeholders: zero hardcoded school branding in placeholderPreview SVG', () => {
  const masterThemes = [
    { key: 'MASTER_JUNIOR_CARTOON', orientation: 'PORTRAIT', type: 'STUDENT' as const },
    { key: 'MASTER_ROYAL_BLUE_GOLD', orientation: 'PORTRAIT', type: 'STUDENT' as const },
    { key: 'MASTER_ROYAL_PURPLE', orientation: 'PORTRAIT', type: 'STUDENT' as const },
    { key: 'MASTER_SCHOOL_HERITAGE', orientation: 'LANDSCAPE', type: 'STUDENT' as const },
    { key: 'MASTER_STAFF_HERITAGE', orientation: 'LANDSCAPE', type: 'STAFF' as const },
    { key: 'JUNIOR_CARTOON_SVG', orientation: 'LANDSCAPE', type: 'STUDENT' as const },
    { key: 'ROYAL_BLUE_GOLD_SVG', orientation: 'LANDSCAPE', type: 'STUDENT' as const },
    { key: 'ROYAL_PURPLE_SVG', orientation: 'LANDSCAPE', type: 'STUDENT' as const },
    { key: 'SCHOOL_CLASSIC_SVG', orientation: 'LANDSCAPE', type: 'STUDENT' as const },
    { key: 'STAFF_ROYAL_SVG', orientation: 'LANDSCAPE', type: 'STAFF' as const },
  ];

  for (const t of masterThemes) {
    const res = buildBirthdayCardSvg({
      recipientType: t.type,
      recipientName: t.type === 'STAFF' ? '{staff_name}' : '{student_name}',
      classLabel: '{class} - {section}',
      designationLabel: '{designation}',
      schoolName: '{school_name}',
      schoolTagline: '{school_tagline}',
      schoolAddress: '{school_address}',
      birthdayDateLabel: '{birthday_date}',
      messageText: '{birthday_message}',
      themeKey: t.key,
      orientation: t.orientation,
      showLogo: true,
      showPhoto: true,
      showMessage: true,
      showMeta: true,
      placeholderPreview: true,
    });
    const svgTextOnly = res.svg.replace(/data:image\/[^"']+/g, 'DATA_URI');
    assert.ok(svgTextOnly.includes('{school_name}'), `Missing {school_name} placeholder in ${t.key}`);
    assert.ok(!/Shree Ram|Kanhra|SRPS/i.test(svgTextOnly), `Leaked hardcoded school string in ${t.key}`);
  }
});

test('TEST 2, 6, 8, 10, 14, 15 + Multi-Tenant Master Admin Control: SRPS-01 live DB workflow', async () => {
  const step = (_msg: string) => {};
  const prisma = new PrismaService();
  const svc = new BirthdayService(prisma, new BirthdayMessagingService());
  const masterSvc = new MasterAdminService(prisma);
  const tenantId = '2ef8a899-5595-4ef3-8e7a-f6d597cf0b80'; // SRPS-01
  const mockActor = {
    sub: undefined as unknown as string,
    email: 'master@schooliq.test',
    role: 'PLATFORM_SUPER_ADMIN',
    userType: 'MASTER_ADMIN' as const,
  };

  step('0. ensuring catalog');
  await masterSvc.ensureMasterBirthdayCatalog();
  step('1. getting overview');
  const overviewBefore = await masterSvc.getBirthdayControlOverview();
  const bdayMod = await prisma.module.findUnique({ where: { key: 'birthday' } });
  assert.ok(bdayMod, 'birthday module must exist in platform catalog');

  const prevTenantMod = await prisma.tenantModule.findUnique({
    where: { tenantId_moduleId: { tenantId, moduleId: bdayMod.id } },
  });
  const prevTenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { systemSettings: true },
  });
  const prevAllocs = await prisma.tenantBirthdayTemplateAllocation.findMany({
    where: { tenantId },
  });

  try {
    step('2. disabling birthday module');
    await masterSvc.updateSchoolBirthdayControl(tenantId, mockActor, {
      moduleEnabled: false,
    });
    await assert.rejects(
      async () => assertBirthdayModuleEnabled(prisma, tenantId),
      /not assigned/i
    );

    step('3. enabling restricted submodules');
    const restrictedSubmodules = ['dashboard', 'students', 'staff', 'card-studio', 'template-assignment', 'messages', 'scheduler', 'history', 'settings'];
    const allMasterIds = overviewBefore.templates.map((x: any) => x.id);

    await masterSvc.updateSchoolBirthdayControl(tenantId, mockActor, {
      moduleEnabled: true,
      allowedSubmodules: restrictedSubmodules,
      allowCustomArtworkUpload: false,
      allowedMasterTemplateIds: allMasterIds,
    });
    await assertBirthdayModuleEnabled(prisma, tenantId);
    await assertBirthdaySubmoduleEnabled(prisma, tenantId, 'dashboard');
    await assert.rejects(
      async () => assertBirthdaySubmoduleEnabled(prisma, tenantId, 'credentials'),
      /disabled for this school by Master Admin/i
    );

    await assert.rejects(
      async () =>
        svc.createTemplate(tenantId, mockActor, {
          name: 'Unauthorized Custom',
          recipientScope: 'STUDENT',
        }),
      /disabled for this school by Master Admin/i
    );

    step('4. enabling full submodules');
    await masterSvc.updateSchoolBirthdayControl(tenantId, mockActor, {
      moduleEnabled: true,
      allowedSubmodules: [...ALL_BIRTHDAY_SUBMODULE_KEYS],
      allowCustomArtworkUpload: false,
      allowedMasterTemplateIds: allMasterIds,
    });

    step('5. testing dashboard, templates, students, staff, preview');
    const dashboard = await svc.getDashboard(tenantId);
    assert.equal(dashboard.success, true);
    assert.ok(dashboard.schoolName.includes('Shree Ram'));
    assert.equal(dashboard.access.allowCustomArtworkUpload, false);

    const templates = await svc.listTemplates(tenantId);
    assert.equal(templates.success, true);
    assert.ok(templates.templates.length >= 10);

    const studentTemplates = templates.templates.filter(
      (x: any) => x.recipientScope === 'STUDENT'
    );
    const staffTemplates = templates.templates.filter(
      (x: any) => x.recipientScope === 'STAFF'
    );
    assert.ok(studentTemplates.length >= 4);
    assert.ok(staffTemplates.length >= 1);

    const studentsRes = await svc.listStudentBirthdays(tenantId, { range: 'ALL' });
    assert.equal(studentsRes.success, true);
    assert.ok(studentsRes.students.length > 0);

    const staffRes = await svc.listStaffBirthdays(tenantId, { range: 'ALL' });
    assert.equal(staffRes.success, true);
    assert.ok(staffRes.staff.length > 0);
    for (const stf of staffRes.staff) {
      assert.ok(
        stf.themeKey === 'STAFF_LANDSCAPE' ||
          stf.themeKey === 'MASTER_STAFF_HERITAGE' ||
          stf.themeKey === 'STAFF_ROYAL_SVG',
        `Unexpected staff themeKey: ${stf.themeKey}`
      );
    }

    step('6. rendering previews');
    const previewStu = await svc.renderPreviewCard(tenantId, {
      recipientType: 'STUDENT',
      recipientId: studentsRes.students[0].id,
      format: 'PNG',
    });
    assert.ok('pngBuffer' in previewStu && previewStu.pngBuffer.length > 5000);

    const previewStf = await svc.renderPreviewCard(tenantId, {
      recipientType: 'STAFF',
      recipientId: staffRes.staff[0].id,
      format: 'PNG',
    });
    assert.ok('pngBuffer' in previewStf && previewStf.pngBuffer.length > 5000);

    step('7. verifying credentials vault locks');
    const initialSettings = await svc.getSettings(tenantId);
    assert.equal(initialSettings.success, true);
    assert.ok(initialSettings.envStatus);
    assert.ok(Array.isArray(initialSettings.settings.lockedFields));

    const prevLocked = [...initialSettings.settings.lockedFields];
    const prevSender = initialSettings.settings.smsSenderId;
    const prevSendTime = initialSettings.settings.sendTime;
    try {
      await svc.updateSettings(tenantId, null, {
        lockedFields: Array.from(new Set([...prevLocked, 'smsSenderId', 'sendTime'])),
      });
      await svc.updateSettings(tenantId, null, {
        smsSenderId: 'LOCKED_TEST',
        sendTime: '11:45',
      });
      const afterLockedAttempt = await svc.getSettings(tenantId);
      assert.equal(afterLockedAttempt.settings.smsSenderId, prevSender);
      assert.equal(afterLockedAttempt.settings.sendTime, prevSendTime);

      await svc.updateSettings(tenantId, null, {
        lockedFields: prevLocked.filter((k) => k !== 'publicMediaBaseUrl'),
      });
      await assert.rejects(
        async () => {
          await svc.updateSettings(tenantId, null, {
            publicMediaBaseUrl: 'not-a-valid-url',
          });
        },
        /valid URL/i
      );

      await svc.updateSettings(tenantId, null, {
        lockedFields: prevLocked.filter((k) => k !== 'smsApiKey'),
        clearSmsApiKey: true,
      });
    } finally {
      await svc.updateSettings(tenantId, null, {
        lockedFields: prevLocked,
        smsSenderId: prevSender,
        sendTime: prevSendTime,
      });
    }
  } finally {
    // Restore original pre-test SRPS-01 licensing & systemSettings cleanly
    if (prevTenantMod) {
      await prisma.tenantModule.upsert({
        where: { tenantId_moduleId: { tenantId, moduleId: bdayMod.id } },
        create: {
          tenantId,
          moduleId: bdayMod.id,
          isEnabled: prevTenantMod.isEnabled,
          allocatedBy: prevTenantMod.allocatedBy,
        },
        update: {
          isEnabled: prevTenantMod.isEnabled,
          allocatedBy: prevTenantMod.allocatedBy,
        },
      });
    } else {
      await prisma.tenantModule.deleteMany({
        where: { tenantId, moduleId: bdayMod.id },
      });
    }
    await prisma.tenant.update({
      where: { id: tenantId },
      data: { systemSettings: (prevTenant?.systemSettings as any) ?? null },
    });
    await prisma.tenantBirthdayTemplateAllocation.deleteMany({ where: { tenantId } });
    if (prevAllocs.length > 0) {
      await prisma.tenantBirthdayTemplateAllocation.createMany({
        data: prevAllocs.map((a) => ({
          tenantId: a.tenantId,
          masterTemplateId: a.masterTemplateId,
          isAllowed: a.isAllowed,
          assignedBy: a.assignedBy,
        })),
      });
    }
    await prisma.onModuleDestroy();
  }
});
