import crypto from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { PrismaService } from '../prisma/prisma.service.js';
import { encryptSensitiveValue } from '../common/crypto.util.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import {
  addDaysToIstDate,
  computeNextRunUtcForIstTime,
  doesBirthdayMatchIstDate,
  extractDobMonthDay,
  getIstDateParts,
  normalizeIndianMobile,
  renderBirthdayMessageVariables,
  type Feb29Policy,
} from './birthday-date.util.js';
import {
  buildBirthdayCardSvg,
  renderBirthdayCardPng,
  resolveImageToDataUri,
} from './birthday-card-renderer.util.js';
import { BirthdayMessagingService } from './birthday-messaging.service.js';
import { getTenantBirthdayControl } from './birthday-access.util.js';

const DEFAULT_MESSAGES = [
  {
    title: 'Junior Classes Birthday Wish (English)',
    recipientScope: 'STUDENT',
    themeKey: 'JUNIOR_CARTOON',
    className: 'Balvatika - Class 5',
    language: 'EN',
    body: 'Happy Birthday, {student_name}!\nMay your day be filled with laughter, chocolates, fun and lots of happiness!\nKeep smiling and keep shining.\nWith Love,\n{school_name}.',
    isDefault: true,
  },
  {
    title: 'Senior Classes Birthday Wish (English)',
    recipientScope: 'STUDENT',
    themeKey: 'ROYAL_BLUE_GOLD',
    className: 'Class 6 - Class 12',
    language: 'EN',
    body: 'Happy Birthday, {student_name}!\nMay this special day bring you good health, happiness and continued success.\nKeep learning, growing and achieving your dreams.\nBest Wishes,\n{school_name}.',
    isDefault: false,
  },
  {
    title: 'Staff & Faculty Birthday Wish (English)',
    recipientScope: 'STAFF',
    themeKey: 'STAFF_LANDSCAPE',
    staffCategory: 'ALL',
    language: 'EN',
    body: 'Happy Birthday, {staff_name}!\nWishing you a wonderful year filled with happiness, good health and professional success.\nThank you for your valuable contribution to {school_name}.\nWarm Regards,\n{school_name}.',
    isDefault: true,
  },
  {
    title: 'Junior Birthday Wish (Hindi)',
    recipientScope: 'STUDENT',
    themeKey: 'JUNIOR_CARTOON',
    language: 'HI',
    body: 'जन्मदिन की हार्दिक शुभकामनाएँ, {student_name}!\nईश्वर आपको स्वस्थ जीवन, ढेर सारी खुशियाँ और उज्ज्वल भविष्य प्रदान करे।\nशुभकामनाओं सहित,\n{school_name}।',
    isDefault: false,
  },
];

function normalizeClassMatchKey(name?: string | null): string {
  return String(name || '')
    .trim()
    .toUpperCase()
    .replace(/\b(CLASS|STD|STANDARD)\b/g, '')
    .replace(/\s+/g, '')
    .trim();
}

function isJuniorClassName(name: string, numericGrade?: number | null): boolean {
  const upper = name.toUpperCase();
  if (
    upper.includes('BALVATIKA') ||
    upper.includes('NURSERY') ||
    upper.includes('LKG') ||
    upper.includes('UKG') ||
    upper.includes('KG') ||
    upper.includes('PREP')
  ) {
    return true;
  }
  const numMatch = /\b(\d{1,2})\b/.exec(upper);
  const grade = numericGrade ?? (numMatch ? Number(numMatch[1]) : null);
  return grade !== null && grade >= 0 && grade <= 5;
}

function normalizeStaffCategory(role: string, scopeCat?: unknown): string {
  const explicit = String(scopeCat || '').trim().toUpperCase();
  if (explicit) return explicit;
  const r = String(role || '').toUpperCase();
  if (r === 'PRINCIPAL' || r === 'VICE_PRINCIPAL') return 'PRINCIPAL';
  if (r === 'TEACHER') return 'TEACHER';
  if (r === 'FEE_ACCOUNTANT' || r === 'LIBRARIAN') return 'OFFICE_STAFF';
  if (r === 'DRIVER' || r === 'GATE_OPERATOR' || r === 'TRANSPORT_MANAGER') {
    return 'SUPPORT_STAFF';
  }
  return 'OFFICE_STAFF';
}

function sanitizeHistoryText(value?: string | null): string {
  return String(value || '').trim();
}

@Injectable()
export class BirthdayService {
  private cachedR2Client: S3Client | null | undefined;

  constructor(
    private readonly prisma: PrismaService,
    private readonly messaging: BirthdayMessagingService
  ) {}

  private getR2Bucket(): string {
    return (process.env.R2_BUCKET_NAME || 'schooliqcrm').trim();
  }

  private getR2Client(): S3Client | null {
    if (this.cachedR2Client !== undefined) return this.cachedR2Client;
    const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
    if (!accessKeyId || !secretAccessKey) {
      this.cachedR2Client = null;
      return null;
    }
    const endpoint = (
      process.env.R2_ENDPOINT ||
      'https://abcf07c0b804b76a85ee80be422efb89.r2.cloudflarestorage.com'
    ).trim();
    this.cachedR2Client = new S3Client({
      region: 'auto',
      endpoint,
      credentials: { accessKeyId, secretAccessKey },
      forcePathStyle: true,
    });
    return this.cachedR2Client;
  }

  private async uploadBufferToR2(params: {
    schoolCode: string;
    folder: string;
    ext: string;
    contentType: string;
    buffer: Buffer;
  }): Promise<{ r2Key: string | null; url: string }> {
    const client = this.getR2Client();
    const cleanCode = (params.schoolCode || 'SCHOOL').replace(/[^A-Za-z0-9_-]/g, '');
    const key = `schooliq/${cleanCode}/${params.folder}/${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${params.ext}`;

    if (client) {
      await client.send(
        new PutObjectCommand({
          Bucket: this.getR2Bucket(),
          Key: key,
          Body: params.buffer,
          ContentType: params.contentType,
        })
      );
      return { r2Key: key, url: `/api/media?key=${encodeURIComponent(key)}` };
    }

    return {
      r2Key: null,
      url: `data:${params.contentType};base64,${params.buffer.toString('base64')}`,
    };
  }

  private async writeAudit(
    db: any,
    tenantId: string,
    actor: Partial<JwtPayload> | null,
    action: string,
    resource: string,
    details: Record<string, unknown>
  ) {
    try {
      await db.auditLog.create({
        data: {
          tenantId,
          userId: actor?.sub || null,
          action,
          resource,
          details,
        },
      });
    } catch {
      // Non-blocking audit write
    }
  }

  async ensureTenantDefaults(tenantId: string) {
    const db = await this.prisma.forTenant(tenantId);

    // Sync ONLY templates explicitly allocated by Master Admin for this school
    const [allocations, existingTenantTemplates] = await Promise.all([
      this.prisma.tenantBirthdayTemplateAllocation.findMany({
        where: { tenantId },
        include: { masterTemplate: true },
      }),
      db.birthdayTemplate.findMany({
        where: { tenantId },
        select: {
          id: true,
          code: true,
          masterTemplateId: true,
          name: true,
          description: true,
          recipientScope: true,
          themeKey: true,
          categoryLabel: true,
          orientation: true,
          artworkUrl: true,
          isSystem: true,
          isActive: true,
        },
      }),
    ]);

    const allowedMasters = allocations
      .filter((a) => a.isAllowed && a.masterTemplate?.isActive)
      .map((a) => a.masterTemplate);
    const allowedMasterIds = new Set(allowedMasters.map((m) => m.id));
    const allowedMasterCodes = new Set(allowedMasters.map((m) => m.code));
    const existingByCode = new Map(existingTenantTemplates.map((t) => [t.code, t]));

    const toSync = allowedMasters.filter((m) => {
      const cur = existingByCode.get(m.code);
      if (!cur) return true;
      return (
        !cur.isActive ||
        cur.masterTemplateId !== m.id ||
        cur.name !== m.name ||
        cur.themeKey !== m.themeKey ||
        cur.orientation !== m.orientation ||
        (cur.artworkUrl || null) !== (m.artworkUrl || null)
      );
    });

    if (toSync.length > 0) {
      await Promise.all(
        toSync.map((m) =>
          db.birthdayTemplate.upsert({
            where: { tenantId_code: { tenantId, code: m.code } },
            create: {
              tenantId,
              masterTemplateId: m.id,
              code: m.code,
              name: m.name,
              description: m.description,
              recipientScope: m.recipientScope,
              themeKey: m.themeKey,
              categoryLabel: m.categoryLabel,
              orientation: m.orientation,
              artworkUrl: m.artworkUrl,
              priority: m.sortOrder,
              isDefault: m.sortOrder === 1,
              isSystem: true,
              isActive: true,
            },
            update: {
              masterTemplateId: m.id,
              name: m.name,
              description: m.description,
              recipientScope: m.recipientScope,
              themeKey: m.themeKey,
              categoryLabel: m.categoryLabel,
              orientation: m.orientation,
              artworkUrl: m.artworkUrl,
              isActive: true,
            },
          })
        )
      );
    }

    const idsToDeactivate = existingTenantTemplates
      .filter((t) => {
        if (!t.isActive) return false;
        if (!t.isSystem && !t.masterTemplateId) return false;
        const stillAllowed =
          (t.masterTemplateId && allowedMasterIds.has(t.masterTemplateId)) ||
          allowedMasterCodes.has(t.code);
        return !stillAllowed;
      })
      .map((t) => t.id);

    if (idsToDeactivate.length > 0) {
      await db.birthdayTemplate.updateMany({
        where: { id: { in: idsToDeactivate } },
        data: { isActive: false },
      });
    }

    const [templates, msgCount, assignCount, existingSettings] = await Promise.all([
      db.birthdayTemplate.findMany({
        where: { tenantId, isActive: true },
        orderBy: [{ recipientScope: 'asc' }, { priority: 'asc' }],
      }),
      db.birthdayMessageTemplate.count({ where: { tenantId } }),
      db.birthdayTemplateAssignment.count({ where: { tenantId } }),
      db.birthdayAutomationSettings.findUnique({ where: { tenantId } }),
    ]);

    let settings = existingSettings;

    if (msgCount === 0) {
      const studentTemplates = templates.filter((t) => t.recipientScope === 'STUDENT');
      const juniorTpl =
        studentTemplates.find((t) => t.themeKey.includes('JUNIOR')) ||
        studentTemplates[0];
      const seniorTpl =
        studentTemplates.find((t) => t.themeKey.includes('ROYAL_BLUE')) ||
        studentTemplates[1] ||
        juniorTpl;
      const staffTpl = templates.find((t) => t.recipientScope === 'STAFF');
      for (const msg of DEFAULT_MESSAGES) {
        const linkedTemplateId =
          msg.themeKey === 'JUNIOR_CARTOON'
            ? juniorTpl?.id
            : msg.themeKey === 'ROYAL_BLUE_GOLD'
              ? seniorTpl?.id
              : staffTpl?.id;
        await db.birthdayMessageTemplate.create({
          data: {
            tenantId,
            templateId: linkedTemplateId || null,
            ...msg,
          },
        });
      }
    }

    if (assignCount === 0 && templates.length > 0) {
      const studentTemplates = templates.filter((t) => t.recipientScope === 'STUDENT');
      const juniorTpl =
        studentTemplates.find((t) => t.themeKey.includes('JUNIOR')) ||
        studentTemplates[0];
      const seniorTpl =
        studentTemplates.find((t) => t.themeKey.includes('ROYAL_BLUE')) ||
        studentTemplates[0];
      const staffTpl = templates.find((t) => t.recipientScope === 'STAFF');

      const classes = await db.class.findMany({
        where: { tenantId },
        distinct: ['name'],
        select: { id: true, name: true, numericGrade: true },
        orderBy: { numericGrade: 'asc' },
      });

      for (const cls of classes) {
        const target = isJuniorClassName(cls.name, cls.numericGrade)
          ? juniorTpl
          : seniorTpl || juniorTpl;
        if (target) {
          await db.birthdayTemplateAssignment.create({
            data: {
              tenantId,
              templateId: target.id,
              recipientScope: 'STUDENT',
              classId: cls.id,
              className: cls.name,
              priority: target.priority,
              isActive: true,
            },
          });
        }
      }

      if (staffTpl) {
        await db.birthdayTemplateAssignment.create({
          data: {
            tenantId,
            templateId: staffTpl.id,
            recipientScope: 'STAFF',
            staffCategory: 'ALL',
            priority: 1,
            isActive: true,
          },
        });
      }
    }

    if (!settings) {
      const studentTpl = templates.find((t) => t.recipientScope === 'STUDENT');
      const staffTpl = templates.find((t) => t.recipientScope === 'STAFF');
      const hasApitxtEnv = Boolean((process.env.APITXT_API_KEY || '').trim());
      const hasMetaWaEnv = Boolean(
        (process.env.WHATSAPP_CLOUD_API_TOKEN || '').trim() &&
          (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim()
      );
      settings = await db.birthdayAutomationSettings.create({
        data: {
          tenantId,
          isEnabled: true,
          sendTime: '06:00',
          timezone: 'Asia/Kolkata',
          enableStudents: true,
          enableStaff: true,
          deliveryChannel: hasMetaWaEnv
            ? 'WHATSAPP'
            : hasApitxtEnv
              ? 'SMS'
              : 'WHATSAPP',
          whatsappProvider: hasMetaWaEnv ? 'META_CLOUD' : 'NONE',
          smsProvider: hasApitxtEnv ? 'APITXT' : 'NONE',
          defaultStudentTemplateId: studentTpl?.id || null,
          defaultStaffTemplateId: staffTpl?.id || null,
          defaultMessage: DEFAULT_MESSAGES[1].body,
          feb29Policy: 'FEB_28',
        },
      });
    }

    return { db, templates, settings };
  }

  private async loadTenantRecipientData(db: any, tenantId: string) {
    const [tenant, sessions, students, memberships, overrides, assignments, templates, messages] =
      await Promise.all([
        db.tenant.findUnique({
          where: { id: tenantId },
          select: {
            id: true,
            name: true,
            schoolCode: true,
            logoUrl: true,
            crestUrl: true,
            tagline: true,
            primaryColor: true,
            campusAddress: true,
            city: true,
            district: true,
            state: true,
            postalCode: true,
          },
        }),
        db.academicSession.findMany({
          where: { tenantId, isCurrent: true },
          take: 1,
          select: { name: true },
        }),
        db.student.findMany({
          where: { tenantId, recordType: 'REGULAR' },
          select: {
            id: true,
            admissionNo: true,
            firstName: true,
            lastName: true,
            dateOfBirth: true,
            photoUrl: true,
            status: true,
            sectionId: true,
            section: {
              select: {
                id: true,
                name: true,
                class: { select: { id: true, name: true, numericGrade: true } },
              },
            },
            guardians: {
              select: {
                relation: true,
                fullName: true,
                phone: true,
                isPrimary: true,
                whatsappAlert: true,
              },
            },
          },
        }),
        db.tenantMembership.findMany({
          where: {
            tenantId,
            role: { notIn: ['STUDENT', 'PARENT', 'PLATFORM_SUPER_ADMIN'] },
          },
          include: {
            user: { select: { id: true, name: true, email: true, image: true } },
          },
        }),
        db.birthdayIndividualOverride.findMany({ where: { tenantId } }),
        db.birthdayTemplateAssignment.findMany({
          where: { tenantId, isActive: true },
          orderBy: { priority: 'asc' },
        }),
        db.birthdayTemplate.findMany({
          where: { tenantId, isActive: true },
          orderBy: { priority: 'asc' },
        }),
        db.birthdayMessageTemplate.findMany({
          where: { tenantId, isActive: true },
          orderBy: [{ isDefault: 'desc' }, { updatedAt: 'desc' }],
        }),
      ]);

    const academicYear = sessions[0]?.name || '2026-2027';
    return {
      tenant,
      academicYear,
      students,
      memberships,
      overrides,
      assignments,
      templates,
      messages,
    };
  }

  private resolveStudentAssignment(params: {
    student: any;
    templates: any[];
    assignments: any[];
    overrides: any[];
    messages: any[];
    settings: any;
    schoolName: string;
    academicYear: string;
    birthdayDateLabel: string;
  }) {
    const {
      student,
      templates,
      assignments,
      overrides,
      messages,
      settings,
      schoolName,
      academicYear,
      birthdayDateLabel,
    } = params;

    const fullName = `${student.firstName || ''} ${student.lastName && student.lastName !== '-' ? student.lastName : ''}`
      .replace(/\s+/g, ' ')
      .trim();
    const className = student.section?.class?.name || '';
    const sectionName = student.section?.name || '';
    const classKey = normalizeClassMatchKey(className);
    const activeTemplates = templates.filter((t) => t.isActive && t.recipientScope === 'STUDENT');

    const override = overrides.find(
      (o) => o.recipientType === 'STUDENT' && o.recipientId === student.id
    );

    let selectedTemplate: any = null;
    if (override?.templateId) {
      selectedTemplate = activeTemplates.find((t) => t.id === override.templateId) || null;
    }

    if (!selectedTemplate) {
      const exactClassId = student.section?.class?.id;
      const classAssigns = assignments
        .filter(
          (a) =>
            a.recipientScope === 'STUDENT' &&
            a.isActive &&
            ((exactClassId && a.classId === exactClassId) ||
              (a.className && normalizeClassMatchKey(a.className) === classKey))
        )
        .sort((a, b) => {
          const aExact = exactClassId && a.classId === exactClassId ? 0 : 1;
          const bExact = exactClassId && b.classId === exactClassId ? 0 : 1;
          return aExact - bExact;
        });
      for (const assign of classAssigns) {
        const hit = activeTemplates.find((t) => t.id === assign.templateId);
        if (hit) {
          selectedTemplate = hit;
          break;
        }
      }
    }

    if (!selectedTemplate && settings?.defaultStudentTemplateId) {
      selectedTemplate =
        activeTemplates.find((t) => t.id === settings.defaultStudentTemplateId) || null;
    }

    if (!selectedTemplate) {
      const isJr = isJuniorClassName(className, student.section?.class?.numericGrade);
      selectedTemplate =
        activeTemplates.find((t) =>
          isJr ? t.themeKey === 'JUNIOR_CARTOON' : t.themeKey === 'ROYAL_BLUE_GOLD'
        ) ||
        activeTemplates[0] ||
        null;
    }

    // Message resolution
    let rawMessageBody = override?.customMessage || '';
    if (!rawMessageBody && selectedTemplate) {
      const msgHit =
        messages.find(
          (m) =>
            m.recipientScope === 'STUDENT' &&
            m.templateId === selectedTemplate.id &&
            (!m.className || normalizeClassMatchKey(m.className) === classKey)
        ) ||
        messages.find(
          (m) =>
            m.recipientScope === 'STUDENT' &&
            m.themeKey === selectedTemplate.themeKey
        ) ||
        messages.find((m) => m.recipientScope === 'STUDENT' && m.isDefault) ||
        messages.find((m) => m.recipientScope === 'STUDENT');
      rawMessageBody = msgHit?.body || '';
    }
    if (!rawMessageBody) {
      rawMessageBody = settings?.defaultMessage || DEFAULT_MESSAGES[1].body;
    }

    const { renderedText, unresolvedTokens } = renderBirthdayMessageVariables(
      rawMessageBody,
      {
        student_name: fullName,
        class: className,
        section: sectionName,
        school_name: schoolName,
        birthday_date: birthdayDateLabel,
        academic_year: academicYear,
      }
    );

    const father = student.guardians?.find(
      (g: any) => String(g.relation).toUpperCase() === 'FATHER'
    );
    const mother = student.guardians?.find(
      (g: any) => String(g.relation).toUpperCase() === 'MOTHER'
    );
    const primary =
      student.guardians?.find((g: any) => g.isPrimary) ||
      father ||
      mother ||
      student.guardians?.[0];

    return {
      fullName,
      className,
      sectionName,
      fatherName: father?.fullName || primary?.fullName || '—',
      motherName: mother?.fullName || '—',
      mobile: primary?.phone || '',
      selectedTemplate,
      messageText: renderedText,
      unresolvedTokens,
      hasOverride: Boolean(override),
    };
  }

  private resolveStaffAssignment(params: {
    membership: any;
    templates: any[];
    assignments: any[];
    overrides: any[];
    messages: any[];
    settings: any;
    schoolName: string;
    academicYear: string;
    birthdayDateLabel: string;
  }) {
    const {
      membership,
      templates,
      assignments,
      overrides,
      messages,
      settings,
      schoolName,
      academicYear,
      birthdayDateLabel,
    } = params;

    const scope =
      membership.assignedScope && typeof membership.assignedScope === 'object'
        ? (membership.assignedScope as Record<string, any>)
        : {};
    const fullName = membership.user?.name || 'Staff Member';
    const employeeId = scope.employeeId || `EMP-${membership.id.slice(0, 6).toUpperCase()}`;
    const staffCategory = normalizeStaffCategory(membership.role, scope.staffCategory);
    const designation = membership.designation || membership.role;
    const department =
      scope.department || (membership.role === 'TEACHER' ? 'Academics' : 'Administration');
    const mobile = scope.phone || '';
    const dateOfBirth = scope.dateOfBirth || scope.dob || null;
    const photoUrl = scope.avatarUrl || membership.user?.image || null;

    // Staff must NEVER use STUDENT templates
    const staffTemplates = templates.filter(
      (t) => t.isActive && t.recipientScope === 'STAFF'
    );

    const override = overrides.find(
      (o) => o.recipientType === 'STAFF' && o.recipientId === membership.id
    );

    let selectedTemplate: any = null;
    if (override?.templateId) {
      selectedTemplate = staffTemplates.find((t) => t.id === override.templateId) || null;
    }

    if (!selectedTemplate) {
      const exactAssign = assignments.find(
        (a) =>
          a.recipientScope === 'STAFF' &&
          a.isActive &&
          a.staffCategory &&
          a.staffCategory.toUpperCase() === staffCategory
      );
      const allAssign = assignments.find(
        (a) =>
          a.recipientScope === 'STAFF' &&
          a.isActive &&
          (!a.staffCategory || a.staffCategory.toUpperCase() === 'ALL')
      );
      const chosenAssign = exactAssign || allAssign;
      if (chosenAssign) {
        selectedTemplate =
          staffTemplates.find((t) => t.id === chosenAssign.templateId) || null;
      }
    }

    if (!selectedTemplate && settings?.defaultStaffTemplateId) {
      selectedTemplate =
        staffTemplates.find((t) => t.id === settings.defaultStaffTemplateId) || null;
    }
    if (!selectedTemplate) {
      selectedTemplate = staffTemplates[0] || null;
    }

    let rawMessageBody = override?.customMessage || '';
    if (!rawMessageBody && selectedTemplate) {
      const msgHit =
        messages.find(
          (m) =>
            m.recipientScope === 'STAFF' &&
            m.templateId === selectedTemplate.id &&
            (!m.staffCategory || m.staffCategory.toUpperCase() === staffCategory || m.staffCategory === 'ALL')
        ) ||
        messages.find((m) => m.recipientScope === 'STAFF' && m.isDefault) ||
        messages.find((m) => m.recipientScope === 'STAFF');
      rawMessageBody = msgHit?.body || '';
    }
    if (!rawMessageBody) {
      rawMessageBody = DEFAULT_MESSAGES[2].body;
    }

    const { renderedText, unresolvedTokens } = renderBirthdayMessageVariables(
      rawMessageBody,
      {
        staff_name: fullName,
        designation,
        school_name: schoolName,
        birthday_date: birthdayDateLabel,
        academic_year: academicYear,
      }
    );

    return {
      fullName,
      employeeId,
      staffCategory,
      designation,
      department,
      mobile,
      dateOfBirth,
      photoUrl,
      selectedTemplate,
      messageText: renderedText,
      unresolvedTokens,
      hasOverride: Boolean(override),
    };
  }

  private async generateAndStoreCard(params: {
    db: any;
    tenant: any;
    academicYear: string;
    recipientType: 'STUDENT' | 'STAFF';
    recipientId: string;
    recipientName: string;
    classLabel?: string;
    designationLabel?: string;
    photoUrl?: string | null;
    birthdayDateIst: string;
    birthdayDateLabel: string;
    template: any;
    messageText: string;
  }) {
    const r2Client = this.getR2Client();
    const r2Bucket = this.getR2Bucket();
    const logoUrl = params.tenant?.logoUrl || params.tenant?.crestUrl || null;

    const [schoolLogoDataUri, recipientPhotoDataUri, artworkDataUri] =
      await Promise.all([
        resolveImageToDataUri(logoUrl, r2Client, r2Bucket),
        resolveImageToDataUri(params.photoUrl, r2Client, r2Bucket),
        resolveImageToDataUri(params.template?.artworkUrl, r2Client, r2Bucket),
      ]);

    const schoolAddress = params.tenant?.campusAddress
      ? `${params.tenant.name || 'Shree Ram Public School'}, ${params.tenant.campusAddress}${params.tenant.district ? ` (${params.tenant.district})` : ''}, ${params.tenant.state || ''} - ${params.tenant.postalCode || ''}`.replace(/\s+,/g, ',').replace(/-\s*$/, '').trim()
      : undefined;

    const { pngBuffer, width, height } = renderBirthdayCardPng({
      recipientType: params.recipientType,
      recipientName: params.recipientName,
      classLabel: params.classLabel,
      designationLabel: params.designationLabel,
      schoolName: params.tenant?.name || 'Shree Ram Public School',
      schoolTagline: params.tenant?.tagline || undefined,
      schoolAddress,
      birthdayDateLabel: params.birthdayDateLabel,
      academicYear: params.academicYear,
      messageText: params.messageText,
      themeKey: params.template?.themeKey || 'JUNIOR_CARTOON',
      orientation: params.template?.orientation || 'LANDSCAPE',
      artworkDataUri,
      schoolLogoDataUri,
      recipientPhotoDataUri,
    });

    const stored = await this.uploadBufferToR2({
      schoolCode: params.tenant?.schoolCode || 'SRPS',
      folder: 'birthday-cards',
      ext: 'png',
      contentType: 'image/png',
      buffer: pngBuffer,
    });

    const card = await params.db.birthdayGeneratedCard.create({
      data: {
        tenantId: params.tenant.id,
        recipientType: params.recipientType,
        recipientId: params.recipientId,
        recipientName: params.recipientName,
        birthdayDateIst: params.birthdayDateIst,
        templateId: params.template?.id || null,
        templateName: params.template?.name || 'Default Card',
        orientation: params.template?.orientation || 'PORTRAIT',
        format: 'PNG',
        cardUrl: stored.url,
        r2Key: stored.r2Key,
        width,
        height,
      },
    });

    return { card, pngBuffer };
  }

  private getRangeTargets(range: string, fromDate?: string, toDate?: string) {
    const today = getIstDateParts();
    const feb29 = 'FEB_28' as Feb29Policy;
    void feb29;
    const targets: ReturnType<typeof getIstDateParts>[] = [];

    const norm = (range || 'TODAY').toUpperCase();
    if (norm === 'TODAY') {
      targets.push(today);
    } else if (norm === 'TOMORROW') {
      targets.push(addDaysToIstDate(today.dateStr, 1));
    } else if (norm === 'WEEK') {
      for (let i = 0; i < 7; i++) {
        targets.push(addDaysToIstDate(today.dateStr, i));
      }
    } else if (norm === 'MONTH') {
      const daysInMonth = new Date(today.year, today.month, 0).getDate();
      for (let d = 1; d <= daysInMonth; d++) {
        const dtStr = `${today.year}-${String(today.month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        targets.push(getIstDateParts(new Date(`${dtStr}T06:00:00+05:30`)));
      }
    } else if (norm === 'CUSTOM' && fromDate && toDate) {
      const start = new Date(`${fromDate.slice(0, 10)}T06:00:00+05:30`);
      const end = new Date(`${toDate.slice(0, 10)}T06:00:00+05:30`);
      if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
        let cur = start.getTime();
        let guard = 0;
        while (cur <= end.getTime() && guard < 62) {
          targets.push(getIstDateParts(new Date(cur)));
          cur += 24 * 60 * 60 * 1000;
          guard += 1;
        }
      }
    }

    return { today, targets };
  }

  private getLatestHistoryStatusByRecipient(histories: any[]) {
    const map = new Map<string, any>();
    for (const h of histories) {
      const key = `${h.recipientType}:${h.recipientId}`;
      if (!map.has(key)) map.set(key, h);
    }
    return map;
  }

  // =========================================================================
  // 1. DASHBOARD OVERVIEW
  // =========================================================================
  async getDashboard(tenantId: string) {
    const { db, settings } = await this.ensureTenantDefaults(tenantId);
    const data = await this.loadTenantRecipientData(db, tenantId);
    const today = getIstDateParts();
    const tomorrow = addDaysToIstDate(today.dateStr, 1);
    const weekTargets = Array.from({ length: 7 }, (_, i) =>
      addDaysToIstDate(today.dateStr, i)
    );
    const feb29Policy = (settings.feb29Policy || 'FEB_28') as Feb29Policy;

    const todayHistories = await db.birthdaySendHistory.findMany({
      where: { tenantId, birthdayDateIst: today.dateStr, isTest: false },
      orderBy: { createdAt: 'desc' },
    });
    const statusMap = this.getLatestHistoryStatusByRecipient(todayHistories);

    const activeStudents = data.students.filter((s: any) => s.status === 'ACTIVE');
    const activeStaff = data.memberships.filter((m: any) => m.isActive);

    const todayStudents: any[] = [];
    let tomorrowCount = 0;
    let weekCount = 0;

    for (const stu of activeStudents) {
      if (doesBirthdayMatchIstDate(stu.dateOfBirth, today, feb29Policy)) {
        const resolved = this.resolveStudentAssignment({
          student: stu,
          templates: data.templates,
          assignments: data.assignments,
          overrides: data.overrides,
          messages: data.messages,
          settings,
          schoolName: data.tenant?.name || 'Shree Ram Public School',
          academicYear: data.academicYear,
          birthdayDateLabel: today.displayDate,
        });
        const hist = statusMap.get(`STUDENT:${stu.id}`);
        const dobParsed = extractDobMonthDay(stu.dateOfBirth);
        todayStudents.push({
          id: stu.id,
          recipientType: 'STUDENT',
          name: resolved.fullName,
          admissionNo: stu.admissionNo,
          fatherName: resolved.fatherName,
          motherName: resolved.motherName,
          className: resolved.className,
          sectionName: resolved.sectionName,
          dob: dobParsed
            ? `${String(dobParsed.day).padStart(2, '0')}/${String(dobParsed.month).padStart(2, '0')}`
            : '—',
          photoUrl: stu.photoUrl || null,
          mobile: resolved.mobile,
          templateId: resolved.selectedTemplate?.id || null,
          templateName: resolved.selectedTemplate?.name || 'Unassigned',
          themeKey: resolved.selectedTemplate?.themeKey || 'JUNIOR_CARTOON',
          deliveryStatus: hist?.status || 'PENDING',
          historyId: hist?.id || null,
          generatedCardUrl: hist?.generatedCardUrl || null,
          messageText: resolved.messageText,
          hasOverride: resolved.hasOverride,
        });
      }
      if (doesBirthdayMatchIstDate(stu.dateOfBirth, tomorrow, feb29Policy)) {
        tomorrowCount += 1;
      }
      if (weekTargets.some((wt) => doesBirthdayMatchIstDate(stu.dateOfBirth, wt, feb29Policy))) {
        weekCount += 1;
      }
    }

    const todayStaff: any[] = [];
    for (const mem of activeStaff) {
      const resolved = this.resolveStaffAssignment({
        membership: mem,
        templates: data.templates,
        assignments: data.assignments,
        overrides: data.overrides,
        messages: data.messages,
        settings,
        schoolName: data.tenant?.name || 'Shree Ram Public School',
        academicYear: data.academicYear,
        birthdayDateLabel: today.displayDate,
      });

      if (doesBirthdayMatchIstDate(resolved.dateOfBirth, today, feb29Policy)) {
        const hist = statusMap.get(`STAFF:${mem.id}`);
        const dobParsed = extractDobMonthDay(resolved.dateOfBirth);
        todayStaff.push({
          id: mem.id,
          recipientType: 'STAFF',
          name: resolved.fullName,
          employeeId: resolved.employeeId,
          designation: resolved.designation,
          department: resolved.department,
          staffCategory: resolved.staffCategory,
          dob: dobParsed
            ? `${String(dobParsed.day).padStart(2, '0')}/${String(dobParsed.month).padStart(2, '0')}`
            : '—',
          photoUrl: resolved.photoUrl,
          mobile: resolved.mobile,
          templateId: resolved.selectedTemplate?.id || null,
          templateName: resolved.selectedTemplate?.name || 'Unassigned',
          themeKey: resolved.selectedTemplate?.themeKey || 'STAFF_LANDSCAPE',
          deliveryStatus: hist?.status || 'PENDING',
          historyId: hist?.id || null,
          generatedCardUrl: hist?.generatedCardUrl || null,
          messageText: resolved.messageText,
        });
      }
      if (doesBirthdayMatchIstDate(resolved.dateOfBirth, tomorrow, feb29Policy)) {
        tomorrowCount += 1;
      }
      if (weekTargets.some((wt) => doesBirthdayMatchIstDate(resolved.dateOfBirth, wt, feb29Policy))) {
        weekCount += 1;
      }
    }

    const [queuedToday, lastJob] = await Promise.all([
      db.birthdaySendQueue.count({
        where: {
          tenantId,
          birthdayDateIst: today.dateStr,
          status: { in: ['QUEUED', 'SCHEDULED', 'PROCESSING'] },
        },
      }),
      db.birthdayScheduledJob.findFirst({
        where: { tenantId, jobType: 'DAILY_SEND', status: 'COMPLETED' },
        orderBy: { finishedAt: 'desc' },
      }),
    ]);

    const sentTodayCount = todayHistories.filter((h: any) =>
      ['SENT', 'DELIVERED'].includes(h.status)
    ).length;
    const failedTodayCount = todayHistories.filter(
      (h: any) => h.status === 'FAILED'
    ).length;

    const nextRunUtc = computeNextRunUtcForIstTime(settings.sendTime || '06:00');
    const nextRunIst = getIstDateParts(nextRunUtc);

    const access = await getTenantBirthdayControl(this.prisma, tenantId);

    return {
      success: true,
      schoolName: data.tenant?.name || 'School',
      todayIst: today.dateStr,
      todayDisplay: today.displayDate,
      access,
      stats: {
        todayStudentsCount: todayStudents.length,
        todayStaffCount: todayStaff.length,
        tomorrowCount,
        thisWeekCount: weekCount,
        wishesSentToday: sentTodayCount,
        failedDeliveries: failedTodayCount,
      },
      todayStudents,
      todayStaff,
      automationOverview: {
        isEnabled: settings.isEnabled,
        sendTime: settings.sendTime,
        timezone: settings.timezone,
        deliveryChannel: settings.deliveryChannel,
        providerConfigured:
          (settings.whatsappProvider !== 'NONE' ||
            Boolean(settings.whatsappTokenEncrypted || process.env.WHATSAPP_CLOUD_API_TOKEN)) ||
          (settings.smsProvider !== 'NONE' || Boolean(settings.smsApiKeyEncrypted || process.env.APITXT_API_KEY)),
        nextRunDisplay: `${nextRunIst.displayDate}, ${settings.sendTime} AM`,
        lastRunDisplay: lastJob?.finishedAt
          ? `${getIstDateParts(lastJob.finishedAt).displayDate}, ${settings.sendTime} AM`
          : 'Not run yet',
        studentsEligible: todayStudents.length,
        staffEligible: todayStaff.length,
        messagesQueued: queuedToday,
        messagesSent: sentTodayCount,
        messagesFailed: failedTodayCount,
      },
    };
  }

  // =========================================================================
  // 2. STUDENT BIRTHDAYS LIST & DETAIL
  // =========================================================================
  async listStudentBirthdays(
    tenantId: string,
    query: {
      range?: string;
      fromDate?: string;
      toDate?: string;
      className?: string;
      sectionName?: string;
      templateId?: string;
      status?: string;
      search?: string;
    }
  ) {
    const { db, settings } = await this.ensureTenantDefaults(tenantId);
    const data = await this.loadTenantRecipientData(db, tenantId);
    const feb29Policy = (settings.feb29Policy || 'FEB_28') as Feb29Policy;
    const { today, targets } = this.getRangeTargets(
      query.range || 'TODAY',
      query.fromDate,
      query.toDate
    );

    const histories = await db.birthdaySendHistory.findMany({
      where: { tenantId, recipientType: 'STUDENT', isTest: false },
      orderBy: { createdAt: 'desc' },
      take: 1500,
    });
    const histMap = this.getLatestHistoryStatusByRecipient(histories);

    const searchLower = (query.search || '').trim().toLowerCase();
    const isAllRange = (query.range || '').toUpperCase() === 'ALL';

    const rows: any[] = [];
    for (const stu of data.students) {
      if (stu.status !== 'ACTIVE') continue;

      let matchedDateIst: string | null = null;
      let matchedDateDisplay = today.displayDate;
      if (isAllRange) {
        const parsed = extractDobMonthDay(stu.dateOfBirth);
        matchedDateIst = parsed
          ? `${today.year}-${String(parsed.month).padStart(2, '0')}-${String(parsed.day).padStart(2, '0')}`
          : today.dateStr;
      } else {
        const hit = targets.find((t) =>
          doesBirthdayMatchIstDate(stu.dateOfBirth, t, feb29Policy)
        );
        if (!hit) continue;
        matchedDateIst = hit.dateStr;
        matchedDateDisplay = hit.displayDate;
      }

      const resolved = this.resolveStudentAssignment({
        student: stu,
        templates: data.templates,
        assignments: data.assignments,
        overrides: data.overrides,
        messages: data.messages,
        settings,
        schoolName: data.tenant?.name || 'Shree Ram Public School',
        academicYear: data.academicYear,
        birthdayDateLabel: matchedDateDisplay,
      });

      if (
        query.className &&
        normalizeClassMatchKey(resolved.className) !== normalizeClassMatchKey(query.className)
      ) {
        continue;
      }
      if (
        query.sectionName &&
        resolved.sectionName.toUpperCase() !== query.sectionName.trim().toUpperCase()
      ) {
        continue;
      }
      if (query.templateId && resolved.selectedTemplate?.id !== query.templateId) {
        continue;
      }

      const hist = histMap.get(`STUDENT:${stu.id}`);
      const deliveryStatus =
        hist?.birthdayDateIst === today.dateStr ? hist.status : 'PENDING';
      if (query.status && deliveryStatus !== query.status.toUpperCase()) {
        continue;
      }

      if (searchLower) {
        const match = [
          resolved.fullName,
          stu.admissionNo,
          resolved.fatherName,
          resolved.className,
          resolved.mobile,
        ].some((f) => String(f || '').toLowerCase().includes(searchLower));
        if (!match) continue;
      }

      const dobParsed = extractDobMonthDay(stu.dateOfBirth);
      rows.push({
        id: stu.id,
        recipientType: 'STUDENT',
        name: resolved.fullName,
        admissionNo: stu.admissionNo,
        fatherName: resolved.fatherName,
        motherName: resolved.motherName,
        className: resolved.className,
        sectionName: resolved.sectionName,
        dob: dobParsed
          ? `${String(dobParsed.day).padStart(2, '0')}/${String(dobParsed.month).padStart(2, '0')}/${dobParsed.year}`
          : '—',
        dobShort: dobParsed
          ? `${String(dobParsed.day).padStart(2, '0')}/${String(dobParsed.month).padStart(2, '0')}`
          : '—',
        birthdayDateIst: matchedDateIst,
        photoUrl: stu.photoUrl || null,
        mobile: resolved.mobile,
        templateId: resolved.selectedTemplate?.id || null,
        templateName: resolved.selectedTemplate?.name || 'Unassigned',
        themeKey: resolved.selectedTemplate?.themeKey || 'JUNIOR_CARTOON',
        messageText: resolved.messageText,
        unresolvedTokens: resolved.unresolvedTokens,
        deliveryStatus,
        lastHistory: hist || null,
        hasOverride: resolved.hasOverride,
      });
    }

    const classSet = Array.from(
      new Set(
        data.students
          .filter((s: any) => s.status === 'ACTIVE')
          .map((s: any) => s.section?.class?.name)
          .filter(Boolean)
      )
    );

    return {
      success: true,
      todayIst: today.dateStr,
      total: rows.length,
      students: rows,
      classes: classSet,
      templates: data.templates.filter((t: any) => t.recipientScope === 'STUDENT'),
    };
  }

  async getStudentBirthdayDetail(tenantId: string, studentId: string) {
    const { db, settings } = await this.ensureTenantDefaults(tenantId);
    const data = await this.loadTenantRecipientData(db, tenantId);
    const stu = data.students.find((s: any) => s.id === studentId);
    if (!stu) throw new NotFoundException('Student not found.');

    const today = getIstDateParts();
    const resolved = this.resolveStudentAssignment({
      student: stu,
      templates: data.templates,
      assignments: data.assignments,
      overrides: data.overrides,
      messages: data.messages,
      settings,
      schoolName: data.tenant?.name || 'Shree Ram Public School',
      academicYear: data.academicYear,
      birthdayDateLabel: today.displayDate,
    });

    const history = await db.birthdaySendHistory.findMany({
      where: { tenantId, recipientType: 'STUDENT', recipientId: studentId },
      orderBy: { createdAt: 'desc' },
      take: 25,
    });

    const dobParsed = extractDobMonthDay(stu.dateOfBirth);
    return {
      success: true,
      student: {
        id: stu.id,
        name: resolved.fullName,
        admissionNo: stu.admissionNo,
        fatherName: resolved.fatherName,
        motherName: resolved.motherName,
        className: resolved.className,
        sectionName: resolved.sectionName,
        dateOfBirth: dobParsed
          ? `${String(dobParsed.day).padStart(2, '0')}-${String(dobParsed.month).padStart(2, '0')}-${dobParsed.year}`
          : '—',
        photoUrl: stu.photoUrl || null,
        mobile: resolved.mobile,
        status: stu.status,
        templateId: resolved.selectedTemplate?.id || null,
        templateName: resolved.selectedTemplate?.name || 'Unassigned',
        themeKey: resolved.selectedTemplate?.themeKey || 'JUNIOR_CARTOON',
        messageText: resolved.messageText,
        hasOverride: resolved.hasOverride,
        dobReadOnly: true,
      },
      history,
    };
  }

  // =========================================================================
  // 3. STAFF BIRTHDAYS LIST & PROFILE DOB UPDATE
  // =========================================================================
  async listStaffBirthdays(
    tenantId: string,
    query: {
      range?: string;
      fromDate?: string;
      toDate?: string;
      category?: string;
      templateId?: string;
      status?: string;
      search?: string;
    }
  ) {
    const { db, settings } = await this.ensureTenantDefaults(tenantId);
    const data = await this.loadTenantRecipientData(db, tenantId);
    const feb29Policy = (settings.feb29Policy || 'FEB_28') as Feb29Policy;
    const { today, targets } = this.getRangeTargets(
      query.range || 'ALL',
      query.fromDate,
      query.toDate
    );

    const histories = await db.birthdaySendHistory.findMany({
      where: { tenantId, recipientType: 'STAFF', isTest: false },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
    const histMap = this.getLatestHistoryStatusByRecipient(histories);
    const searchLower = (query.search || '').trim().toLowerCase();
    const isAllRange = (query.range || 'ALL').toUpperCase() === 'ALL';

    const rows: any[] = [];
    for (const mem of data.memberships) {
      if (!mem.isActive) continue;
      const resolved = this.resolveStaffAssignment({
        membership: mem,
        templates: data.templates,
        assignments: data.assignments,
        overrides: data.overrides,
        messages: data.messages,
        settings,
        schoolName: data.tenant?.name || 'Shree Ram Public School',
        academicYear: data.academicYear,
        birthdayDateLabel: today.displayDate,
      });

      if (!isAllRange) {
        if (!resolved.dateOfBirth) continue;
        const hit = targets.some((t) =>
          doesBirthdayMatchIstDate(resolved.dateOfBirth, t, feb29Policy)
        );
        if (!hit) continue;
      }

      if (
        query.category &&
        query.category !== 'ALL' &&
        resolved.staffCategory !== query.category.toUpperCase()
      ) {
        continue;
      }
      if (query.templateId && resolved.selectedTemplate?.id !== query.templateId) {
        continue;
      }

      const hist = histMap.get(`STAFF:${mem.id}`);
      const deliveryStatus =
        hist?.birthdayDateIst === today.dateStr ? hist.status : 'PENDING';
      if (query.status && deliveryStatus !== query.status.toUpperCase()) {
        continue;
      }

      if (searchLower) {
        const hit = [
          resolved.fullName,
          resolved.employeeId,
          resolved.designation,
          resolved.department,
          resolved.mobile,
        ].some((v) => String(v || '').toLowerCase().includes(searchLower));
        if (!hit) continue;
      }

      const dobParsed = extractDobMonthDay(resolved.dateOfBirth);
      rows.push({
        id: mem.id,
        recipientType: 'STAFF',
        name: resolved.fullName,
        email: mem.user?.email || '',
        role: mem.role,
        employeeId: resolved.employeeId,
        designation: resolved.designation,
        department: resolved.department,
        staffCategory: resolved.staffCategory,
        dateOfBirthRaw: resolved.dateOfBirth || '',
        dob: dobParsed
          ? `${String(dobParsed.day).padStart(2, '0')}/${String(dobParsed.month).padStart(2, '0')}/${dobParsed.year}`
          : 'Not Set',
        photoUrl: resolved.photoUrl,
        mobile: resolved.mobile,
        templateId: resolved.selectedTemplate?.id || null,
        templateName: resolved.selectedTemplate?.name || 'Unassigned',
        themeKey: resolved.selectedTemplate?.themeKey || 'STAFF_LANDSCAPE',
        messageText: resolved.messageText,
        deliveryStatus,
        lastHistory: hist || null,
        hasOverride: resolved.hasOverride,
      });
    }

    return {
      success: true,
      todayIst: today.dateStr,
      total: rows.length,
      staff: rows,
      templates: data.templates.filter((t: any) => t.recipientScope === 'STAFF'),
    };
  }

  async updateStaffBirthdayInfo(
    tenantId: string,
    membershipId: string,
    actor: JwtPayload,
    body: { dateOfBirth?: string; phone?: string; staffCategory?: string }
  ) {
    const db = await this.prisma.forTenant(tenantId);
    const membership = await db.tenantMembership.findFirst({
      where: { id: membershipId, tenantId },
    });
    if (!membership) throw new NotFoundException('Staff member not found.');

    const prevScope =
      membership.assignedScope && typeof membership.assignedScope === 'object'
        ? { ...(membership.assignedScope as Record<string, any>) }
        : {};
    if (body.dateOfBirth !== undefined) {
      prevScope.dateOfBirth = body.dateOfBirth.trim() || null;
    }
    if (body.phone !== undefined) {
      prevScope.phone = body.phone.trim();
    }
    if (body.staffCategory !== undefined) {
      prevScope.staffCategory = body.staffCategory.trim().toUpperCase();
    }

    await db.tenantMembership.update({
      where: { id: membershipId },
      data: { assignedScope: prevScope },
    });

    await this.writeAudit(db, tenantId, actor, 'BIRTHDAY_STAFF_UPDATED', 'tenantMembership', {
      membershipId,
      updatedFields: Object.keys(body),
    });

    return { success: true };
  }

  // =========================================================================
  // 4. BIRTHDAY CARD STUDIO & LIVE CARD GENERATOR
  // =========================================================================
  async listTemplates(tenantId: string, scope?: string) {
    const { db } = await this.ensureTenantDefaults(tenantId);
    const access = await getTenantBirthdayControl(this.prisma, tenantId);
    const templates = await db.birthdayTemplate.findMany({
      where: {
        tenantId,
        isActive: true,
        ...(scope && scope !== 'ALL' ? { recipientScope: scope.toUpperCase() } : {}),
      },
      include: {
        _count: { select: { assignments: true, overrides: true, generatedCards: true } },
      },
      orderBy: [{ recipientScope: 'asc' }, { priority: 'asc' }],
    });
    return { success: true, templates, access };
  }

  async createTemplate(tenantId: string, actor: JwtPayload, body: any) {
    const access = await getTenantBirthdayControl(this.prisma, tenantId);
    if (!access.allowCustomArtworkUpload) {
      throw new ForbiddenException(
        'Custom template creation/upload is disabled for this school by Master Admin.'
      );
    }
    const { db } = await this.ensureTenantDefaults(tenantId);
    const name = String(body.name || '').trim();
    if (!name) throw new BadRequestException('Template name is required.');
    const code = `${name.toUpperCase().replace(/[^A-Z0-9]+/g, '_').slice(0, 28)}_${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const created = await db.birthdayTemplate.create({
      data: {
        tenantId,
        code,
        name,
        description: sanitizeHistoryText(body.description),
        recipientScope: (body.recipientScope || 'STUDENT').toUpperCase(),
        themeKey: (body.themeKey || 'CUSTOM').toUpperCase(),
        categoryLabel: sanitizeHistoryText(body.categoryLabel) || 'Custom',
        orientation: (body.orientation || 'PORTRAIT').toUpperCase(),
        artworkUrl: body.artworkUrl || null,
        preserveAspect: body.preserveAspect !== false,
        priority: Number(body.priority || 10),
        isActive: body.isActive !== false,
        isSystem: false,
        configJson: body.configJson || null,
      },
    });

    await this.writeAudit(db, tenantId, actor, 'BIRTHDAY_TEMPLATE_CREATED', 'birthdayTemplate', {
      templateId: created.id,
      name: created.name,
    });
    return { success: true, template: created };
  }

  async updateTemplate(tenantId: string, id: string, actor: JwtPayload, body: any) {
    const db = await this.prisma.forTenant(tenantId);
    const existing = await db.birthdayTemplate.findFirst({ where: { id, tenantId } });
    if (!existing) throw new NotFoundException('Template not found.');

    const updated = await db.birthdayTemplate.update({
      where: { id },
      data: {
        ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.recipientScope !== undefined
          ? { recipientScope: String(body.recipientScope).toUpperCase() }
          : {}),
        ...(body.themeKey !== undefined
          ? { themeKey: String(body.themeKey).toUpperCase() }
          : {}),
        ...(body.categoryLabel !== undefined ? { categoryLabel: body.categoryLabel } : {}),
        ...(body.orientation !== undefined
          ? { orientation: String(body.orientation).toUpperCase() }
          : {}),
        ...(body.artworkUrl !== undefined ? { artworkUrl: body.artworkUrl || null } : {}),
        ...(body.preserveAspect !== undefined
          ? { preserveAspect: Boolean(body.preserveAspect) }
          : {}),
        ...(body.priority !== undefined ? { priority: Number(body.priority) } : {}),
        ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
        ...(body.configJson !== undefined ? { configJson: body.configJson } : {}),
      },
    });

    await this.writeAudit(db, tenantId, actor, 'BIRTHDAY_TEMPLATE_UPDATED', 'birthdayTemplate', {
      templateId: id,
      name: updated.name,
    });
    return { success: true, template: updated };
  }

  async duplicateTemplate(tenantId: string, id: string, actor: JwtPayload) {
    const access = await getTenantBirthdayControl(this.prisma, tenantId);
    if (!access.allowCustomArtworkUpload) {
      throw new ForbiddenException(
        'Template duplication/customization is disabled for this school by Master Admin.'
      );
    }
    const db = await this.prisma.forTenant(tenantId);
    const src = await db.birthdayTemplate.findFirst({ where: { id, tenantId } });
    if (!src) throw new NotFoundException('Template not found.');

    const copy = await db.birthdayTemplate.create({
      data: {
        tenantId,
        code: `${src.code}_COPY_${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        name: `${src.name} (Copy)`,
        description: src.description,
        recipientScope: src.recipientScope,
        themeKey: src.themeKey,
        categoryLabel: src.categoryLabel,
        orientation: src.orientation,
        artworkUrl: src.artworkUrl,
        preserveAspect: src.preserveAspect,
        configJson: src.configJson ?? undefined,
        priority: src.priority + 1,
        isDefault: false,
        isActive: true,
        isSystem: false,
      },
    });

    await this.writeAudit(db, tenantId, actor, 'BIRTHDAY_TEMPLATE_DUPLICATED', 'birthdayTemplate', {
      sourceId: id,
      newId: copy.id,
    });
    return { success: true, template: copy };
  }

  async deleteTemplate(tenantId: string, id: string, actor: JwtPayload) {
    const db = await this.prisma.forTenant(tenantId);
    const existing = await db.birthdayTemplate.findFirst({
      where: { id, tenantId },
      include: { _count: { select: { assignments: true, generatedCards: true } } },
    });
    if (!existing) throw new NotFoundException('Template not found.');
    if (existing.isSystem) {
      throw new BadRequestException(
        'Built-in system themes cannot be deleted; you can deactivate them instead.'
      );
    }
    if (existing._count.assignments > 0) {
      throw new BadRequestException(
        'This template is currently assigned to classes or staff categories. Clear assignments first.'
      );
    }
    await db.birthdayTemplate.delete({ where: { id } });
    await this.writeAudit(db, tenantId, actor, 'BIRTHDAY_TEMPLATE_DELETED', 'birthdayTemplate', {
      templateId: id,
      name: existing.name,
    });
    return { success: true };
  }

  async uploadArtworkDataUri(
    tenantId: string,
    actor: JwtPayload,
    body: { dataUrl: string; fileName?: string }
  ) {
    const access = await getTenantBirthdayControl(this.prisma, tenantId);
    if (!access.allowCustomArtworkUpload) {
      throw new ForbiddenException(
        'Custom artwork upload is disabled for this school by Master Admin.'
      );
    }
    const raw = String(body.dataUrl || '').trim();
    const m = /^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/i.exec(raw);
    if (!m) {
      throw new BadRequestException('Please upload a valid PNG, JPG, or WEBP image.');
    }
    const mime = m[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : m[1].toLowerCase();
    const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
    const buffer = Buffer.from(m[2], 'base64');
    if (buffer.length > 8 * 1024 * 1024) {
      throw new BadRequestException('Artwork file size must be under 8 MB.');
    }

    const db = await this.prisma.forTenant(tenantId);
    const tenant = await db.tenant.findUnique({
      where: { id: tenantId },
      select: { schoolCode: true },
    });
    const uploaded = await this.uploadBufferToR2({
      schoolCode: tenant?.schoolCode || 'SRPS',
      folder: 'birthday-templates',
      ext,
      contentType: mime,
      buffer,
    });

    await this.writeAudit(db, tenantId, actor, 'BIRTHDAY_ARTWORK_UPLOADED', 'birthdayTemplate', {
      fileName: body.fileName || 'custom-artwork',
      url: uploaded.url,
    });
    return { success: true, artworkUrl: uploaded.url };
  }

  async renderPreviewCard(
    tenantId: string,
    body: {
      recipientType?: 'STUDENT' | 'STAFF';
      recipientId?: string;
      templateId?: string;
      customMessage?: string;
      orientation?: 'PORTRAIT' | 'LANDSCAPE';
      showLogo?: boolean;
      showPhoto?: boolean;
      showMessage?: boolean;
      showMeta?: boolean;
      format?: 'SVG' | 'PNG';
    }
  ) {
    const { db, settings } = await this.ensureTenantDefaults(tenantId);
    const data = await this.loadTenantRecipientData(db, tenantId);
    const today = getIstDateParts();

    const rType = (body.recipientType || 'STUDENT').toUpperCase() as 'STUDENT' | 'STAFF';
    const requestedTpl = body.templateId
      ? data.templates.find((t: any) => t.id === body.templateId)
      : null;

    let recipientName = 'Aarav Mehta';
    let classLabel = 'Class 5th - A';
    let designationLabel = 'Senior Teacher';
    let photoUrl: string | null = null;
    let template = requestedTpl;
    let messageText = body.customMessage || '';

    if (rType === 'STUDENT') {
      const stu = body.recipientId
        ? data.students.find((s: any) => s.id === body.recipientId)
        : data.students.find((s: any) => s.status === 'ACTIVE' && s.photoUrl) ||
          data.students[0];
      if (stu) {
        const res = this.resolveStudentAssignment({
          student: stu,
          templates: data.templates,
          assignments: data.assignments,
          overrides: data.overrides,
          messages: data.messages,
          settings,
          schoolName: data.tenant?.name || 'Shree Ram Public School',
          academicYear: data.academicYear,
          birthdayDateLabel: today.displayDate,
        });
        recipientName = res.fullName;
        classLabel = `Class ${res.className}${res.sectionName ? ` - ${res.sectionName}` : ''}`;
        photoUrl = stu.photoUrl || null;
        if (!template) template = res.selectedTemplate;
        if (!messageText) messageText = res.messageText;
      }
    } else {
      const mem = body.recipientId
        ? data.memberships.find((m: any) => m.id === body.recipientId)
        : data.memberships[0];
      if (mem) {
        const res = this.resolveStaffAssignment({
          membership: mem,
          templates: data.templates,
          assignments: data.assignments,
          overrides: data.overrides,
          messages: data.messages,
          settings,
          schoolName: data.tenant?.name || 'Shree Ram Public School',
          academicYear: data.academicYear,
          birthdayDateLabel: today.displayDate,
        });
        recipientName = res.fullName;
        designationLabel = res.designation;
        photoUrl = res.photoUrl;
        if (!template) template = res.selectedTemplate;
        if (!messageText) messageText = res.messageText;
      }
    }

    if (!template) {
      template = data.templates.find((t: any) => t.recipientScope === rType) || data.templates[0];
    }
    if (!template) {
      throw new BadRequestException(
        'No active birthday templates are assigned to this school yet. Ask Master Admin to allocate templates from Birthday Control Center.'
      );
    }
    if (!messageText) {
      messageText =
        rType === 'STAFF'
          ? DEFAULT_MESSAGES[2].body.replace(/\{staff_name\}/g, recipientName).replace(/\{school_name\}/g, data.tenant?.name || 'School')
          : DEFAULT_MESSAGES[1].body.replace(/\{student_name\}/g, recipientName).replace(/\{school_name\}/g, data.tenant?.name || 'School');
    }

    const r2Client = this.getR2Client();
    const r2Bucket = this.getR2Bucket();
    const logoUrl = data.tenant?.logoUrl || data.tenant?.crestUrl || null;

    const [schoolLogoDataUri, recipientPhotoDataUri, artworkDataUri] =
      await Promise.all([
        resolveImageToDataUri(logoUrl, r2Client, r2Bucket),
        resolveImageToDataUri(photoUrl, r2Client, r2Bucket),
        resolveImageToDataUri(template?.artworkUrl, r2Client, r2Bucket),
      ]);

    const previewSchoolAddress = data.tenant?.campusAddress
      ? `${data.tenant.name || 'Shree Ram Public School'}, ${data.tenant.campusAddress}${data.tenant.district ? ` (${data.tenant.district})` : ''}, ${data.tenant.state || ''} - ${data.tenant.postalCode || ''}`.replace(/\s+,/g, ',').replace(/-\s*$/, '').trim()
      : undefined;

    const renderInput = {
      recipientType: rType,
      recipientName,
      classLabel,
      designationLabel,
      schoolName: data.tenant?.name || 'Shree Ram Public School',
      schoolTagline: data.tenant?.tagline || undefined,
      schoolAddress: previewSchoolAddress,
      birthdayDateLabel: today.displayDate,
      academicYear: data.academicYear,
      messageText,
      themeKey: template?.themeKey || 'JUNIOR_CARTOON',
      orientation: body.orientation || template?.orientation || 'LANDSCAPE',
      artworkDataUri,
      schoolLogoDataUri: body.showLogo === false ? null : schoolLogoDataUri,
      recipientPhotoDataUri: body.showPhoto === false ? null : recipientPhotoDataUri,
      showLogo: body.showLogo !== false,
      showPhoto: body.showPhoto !== false,
      showMessage: body.showMessage !== false,
      showMeta: body.showMeta !== false,
    };

    if ((body.format || 'PNG').toUpperCase() === 'SVG') {
      const { svg, width, height } = buildBirthdayCardSvg(renderInput);
      return { svg, width, height, template, recipientName };
    }

    const { pngBuffer, width, height } = renderBirthdayCardPng(renderInput);
    return {
      pngBase64: `data:image/png;base64,${pngBuffer.toString('base64')}`,
      pngBuffer,
      width,
      height,
      template,
      recipientName,
    };
  }

  // =========================================================================
  // 5. TEMPLATE ASSIGNMENTS & INDIVIDUAL OVERRIDES
  // =========================================================================
  async getAssignmentsOverview(tenantId: string) {
    const { db } = await this.ensureTenantDefaults(tenantId);
    const [templates, assignments, classes, overrides] = await Promise.all([
      db.birthdayTemplate.findMany({
        where: { tenantId },
        orderBy: [{ recipientScope: 'asc' }, { priority: 'asc' }],
      }),
      db.birthdayTemplateAssignment.findMany({
        where: { tenantId, isActive: true },
        orderBy: { priority: 'asc' },
      }),
      db.class.findMany({
        where: { tenantId },
        distinct: ['name'],
        select: { id: true, name: true, numericGrade: true },
        orderBy: { numericGrade: 'asc' },
      }),
      db.birthdayIndividualOverride.findMany({
        where: { tenantId },
        include: { template: { select: { id: true, name: true } } },
        orderBy: { updatedAt: 'desc' },
      }),
    ]);

    return { success: true, templates, assignments, classes, overrides };
  }

  async saveTemplateAssignments(
    tenantId: string,
    actor: JwtPayload,
    body: {
      templateId: string;
      recipientScope: 'STUDENT' | 'STAFF';
      classNames?: string[];
      staffCategories?: string[];
      forceReplace?: boolean;
    }
  ) {
    const db = await this.prisma.forTenant(tenantId);
    const template = await db.birthdayTemplate.findFirst({
      where: { id: body.templateId, tenantId },
    });
    if (!template) throw new NotFoundException('Template not found.');

    const scope = (body.recipientScope || 'STUDENT').toUpperCase();
    if (template.recipientScope !== scope) {
      throw new BadRequestException(
        `Cannot assign a ${template.recipientScope} template to ${scope} targets.`
      );
    }

    if (scope === 'STUDENT') {
      const requestedClasses = Array.from(
        new Set((body.classNames || []).map((c) => c.trim()).filter(Boolean))
      );

      // Check for conflicts with OTHER active student templates
      if (requestedClasses.length > 0 && !body.forceReplace) {
        const activeOthers = await db.birthdayTemplateAssignment.findMany({
          where: {
            tenantId,
            recipientScope: 'STUDENT',
            isActive: true,
            templateId: { not: template.id },
          },
          include: { template: { select: { name: true } } },
        });
        const conflicts: Array<{ className: string; existingTemplateName: string }> = [];
        for (const clsName of requestedClasses) {
          const hit = activeOthers.find(
            (a) =>
              a.className &&
              normalizeClassMatchKey(a.className) === normalizeClassMatchKey(clsName)
          );
          if (hit) {
            conflicts.push({
              className: clsName,
              existingTemplateName: hit.template?.name || 'Another Template',
            });
          }
        }
        if (conflicts.length > 0) {
          throw new ConflictException({
            message: `Duplicate class assignment detected for: ${conflicts.map((c) => `${c.className} (${c.existingTemplateName})`).join(', ')}. Confirm overwrite to replace.`,
            conflicts,
          });
        }
      }

      const dbClasses = await db.class.findMany({
        where: { tenantId },
        select: { id: true, name: true },
      });

      await db.$transaction(async (tx) => {
        if (body.forceReplace && requestedClasses.length > 0) {
          const keys = requestedClasses.map(normalizeClassMatchKey);
          const allOther = await tx.birthdayTemplateAssignment.findMany({
            where: {
              tenantId,
              recipientScope: 'STUDENT',
              templateId: { not: template.id },
            },
          });
          const removeIds = allOther
            .filter((a) => a.className && keys.includes(normalizeClassMatchKey(a.className)))
            .map((a) => a.id);
          if (removeIds.length > 0) {
            await tx.birthdayTemplateAssignment.deleteMany({
              where: { id: { in: removeIds } },
            });
          }
        }

        await tx.birthdayTemplateAssignment.deleteMany({
          where: { tenantId, recipientScope: 'STUDENT', templateId: template.id },
        });

        for (const clsName of requestedClasses) {
          const matchedClass = dbClasses.find(
            (c) => normalizeClassMatchKey(c.name) === normalizeClassMatchKey(clsName)
          );
          await tx.birthdayTemplateAssignment.create({
            data: {
              tenantId,
              templateId: template.id,
              recipientScope: 'STUDENT',
              classId: matchedClass?.id || null,
              className: matchedClass?.name || clsName,
              priority: template.priority,
              isActive: true,
            },
          });
        }
      });
    } else {
      const requestedCats = Array.from(
        new Set((body.staffCategories || []).map((c) => c.trim().toUpperCase()).filter(Boolean))
      );

      if (requestedCats.length > 0 && !body.forceReplace) {
        const activeOthers = await db.birthdayTemplateAssignment.findMany({
          where: {
            tenantId,
            recipientScope: 'STAFF',
            isActive: true,
            templateId: { not: template.id },
            staffCategory: { in: requestedCats },
          },
          include: { template: { select: { name: true } } },
        });
        if (activeOthers.length > 0) {
          throw new ConflictException({
            message: `Duplicate staff category assignment for: ${activeOthers.map((a) => `${a.staffCategory} (${a.template?.name})`).join(', ')}.`,
            conflicts: activeOthers.map((a) => ({
              className: a.staffCategory,
              existingTemplateName: a.template?.name,
            })),
          });
        }
      }

      await db.$transaction(async (tx) => {
        if (body.forceReplace && requestedCats.length > 0) {
          await tx.birthdayTemplateAssignment.deleteMany({
            where: {
              tenantId,
              recipientScope: 'STAFF',
              templateId: { not: template.id },
              staffCategory: { in: requestedCats },
            },
          });
        }
        await tx.birthdayTemplateAssignment.deleteMany({
          where: { tenantId, recipientScope: 'STAFF', templateId: template.id },
        });
        for (const cat of requestedCats) {
          await tx.birthdayTemplateAssignment.create({
            data: {
              tenantId,
              templateId: template.id,
              recipientScope: 'STAFF',
              staffCategory: cat,
              priority: template.priority,
              isActive: true,
            },
          });
        }
      });
    }

    await this.writeAudit(db, tenantId, actor, 'BIRTHDAY_ASSIGNMENTS_SAVED', 'birthdayTemplateAssignment', {
      templateId: template.id,
      scope,
      targets: scope === 'STUDENT' ? body.classNames : body.staffCategories,
    });
    return { success: true };
  }

  async saveIndividualOverride(
    tenantId: string,
    actor: JwtPayload,
    body: {
      recipientType: 'STUDENT' | 'STAFF';
      recipientId: string;
      templateId?: string | null;
      customMessage?: string | null;
    }
  ) {
    const db = await this.prisma.forTenant(tenantId);
    const rType = (body.recipientType || 'STUDENT').toUpperCase();
    if (!body.recipientId) throw new BadRequestException('recipientId is required.');

    if (body.templateId) {
      const tpl = await db.birthdayTemplate.findFirst({
        where: { id: body.templateId, tenantId },
      });
      if (!tpl) throw new NotFoundException('Template not found.');
      if (tpl.recipientScope !== rType) {
        throw new BadRequestException(
          `${tpl.recipientScope} template cannot be assigned to a ${rType}.`
        );
      }
    }

    const override = await db.birthdayIndividualOverride.upsert({
      where: {
        tenantId_recipientType_recipientId: {
          tenantId,
          recipientType: rType,
          recipientId: body.recipientId,
        },
      },
      create: {
        tenantId,
        recipientType: rType,
        recipientId: body.recipientId,
        templateId: body.templateId || null,
        customMessage: body.customMessage || null,
        updatedByUserId: actor.sub,
      },
      update: {
        ...(body.templateId !== undefined ? { templateId: body.templateId || null } : {}),
        ...(body.customMessage !== undefined
          ? { customMessage: body.customMessage || null }
          : {}),
        updatedByUserId: actor.sub,
      },
    });

    await this.writeAudit(db, tenantId, actor, 'BIRTHDAY_OVERRIDE_SAVED', 'birthdayIndividualOverride', {
      recipientType: rType,
      recipientId: body.recipientId,
      templateId: body.templateId,
    });
    return { success: true, override };
  }

  // =========================================================================
  // 6. MESSAGE CUSTOMIZATION STUDIO
  // =========================================================================
  async listMessages(tenantId: string) {
    const { db } = await this.ensureTenantDefaults(tenantId);
    const messages = await db.birthdayMessageTemplate.findMany({
      where: { tenantId },
      include: { template: { select: { id: true, name: true, themeKey: true } } },
      orderBy: [{ recipientScope: 'asc' }, { isDefault: 'desc' }, { updatedAt: 'desc' }],
    });
    return { success: true, messages };
  }

  async saveMessageTemplate(
    tenantId: string,
    actor: JwtPayload,
    body: {
      id?: string;
      title: string;
      recipientScope: 'STUDENT' | 'STAFF';
      themeKey?: string | null;
      templateId?: string | null;
      className?: string | null;
      staffCategory?: string | null;
      language?: 'EN' | 'HI';
      body: string;
      isDefault?: boolean;
      isActive?: boolean;
    }
  ) {
    const db = await this.prisma.forTenant(tenantId);
    const title = String(body.title || '').trim();
    const text = String(body.body || '').trim();
    if (!title || !text) {
      throw new BadRequestException('Message title and body are required.');
    }
    const scope = (body.recipientScope || 'STUDENT').toUpperCase();

    if (body.isDefault) {
      await db.birthdayMessageTemplate.updateMany({
        where: { tenantId, recipientScope: scope },
        data: { isDefault: false },
      });
    }

    const dataPayload = {
      title,
      recipientScope: scope,
      themeKey: body.themeKey || null,
      templateId: body.templateId || null,
      className: body.className || null,
      staffCategory: body.staffCategory || null,
      language: (body.language || 'EN').toUpperCase(),
      body: text,
      isDefault: Boolean(body.isDefault),
      isActive: body.isActive !== false,
    };

    const record = body.id
      ? await db.birthdayMessageTemplate.update({
          where: { id: body.id },
          data: dataPayload,
        })
      : await db.birthdayMessageTemplate.create({
          data: { tenantId, ...dataPayload },
        });

    await this.writeAudit(db, tenantId, actor, 'BIRTHDAY_MESSAGE_SAVED', 'birthdayMessageTemplate', {
      messageId: record.id,
      title: record.title,
    });
    return { success: true, message: record };
  }

  async deleteMessageTemplate(tenantId: string, id: string, actor: JwtPayload) {
    const db = await this.prisma.forTenant(tenantId);
    const msg = await db.birthdayMessageTemplate.findFirst({ where: { id, tenantId } });
    if (!msg) throw new NotFoundException('Message template not found.');
    await db.birthdayMessageTemplate.delete({ where: { id } });
    await this.writeAudit(db, tenantId, actor, 'BIRTHDAY_MESSAGE_DELETED', 'birthdayMessageTemplate', {
      messageId: id,
    });
    return { success: true };
  }

  // =========================================================================
  // 7. SETTINGS & PROVIDER CONFIGURATION (ENCRYPTED SECRETS)
  // =========================================================================
  async getSettings(tenantId: string) {
    const { db, settings } = await this.ensureTenantDefaults(tenantId);
    const tenant = await db.tenant.findUnique({
      where: { id: tenantId },
      select: { name: true, logoUrl: true, crestUrl: true, schoolCode: true },
    });

    const hasWaToken = Boolean(
      settings.whatsappTokenEncrypted || (process.env.WHATSAPP_CLOUD_API_TOKEN || '').trim()
    );
    const hasSmsKey = Boolean(
      settings.smsApiKeyEncrypted || (process.env.APITXT_API_KEY || '').trim()
    );
    const envSmsKeyReady = Boolean((process.env.APITXT_API_KEY || '').trim());
    const envSmsSender = (process.env.APITXT_SENDER_ID || 'SCHLIQ').trim();
    const defaultSmsEndpoint =
      (process.env.APITXT_BIRTHDAY_API_URL || 'https://apitxt.com/api/sendSMS').trim();
    const defaultPublicBase = (
      process.env.NEXT_PUBLIC_APP_URL ||
      process.env.FRONTEND_URL ||
      ''
    ).trim();

    const storedLocks = Array.isArray(settings.lockedFields)
      ? (settings.lockedFields as unknown[]).map(String)
      : envSmsKeyReady
        ? ['smsProvider', 'smsSenderId', 'smsApiUrl', 'smsApiKey']
        : [];

    const access = await getTenantBirthdayControl(this.prisma, tenantId);

    return {
      success: true,
      access,
      school: {
        name: tenant?.name || 'School',
        schoolCode: tenant?.schoolCode || '',
        logoUrl: tenant?.logoUrl || tenant?.crestUrl || null,
      },
      envStatus: {
        apitxtKeyReady: envSmsKeyReady,
        apitxtSenderId: envSmsSender,
        defaultSmsEndpoint,
        metaEnvReady: Boolean(
          (process.env.WHATSAPP_CLOUD_API_TOKEN || '').trim() &&
            (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim()
        ),
        r2Ready: Boolean(
          (process.env.R2_ACCESS_KEY_ID || '').trim() &&
            (process.env.R2_SECRET_ACCESS_KEY || '').trim()
        ),
        defaultPublicBaseUrl: defaultPublicBase,
      },
      settings: {
        id: settings.id,
        isEnabled: settings.isEnabled,
        sendTime: settings.sendTime,
        timezone: settings.timezone,
        enableStudents: settings.enableStudents,
        enableStaff: settings.enableStaff,
        deliveryChannel: settings.deliveryChannel,
        whatsappProvider: settings.whatsappProvider,
        whatsappPhoneNumberId: settings.whatsappPhoneNumberId || '',
        hasWhatsappToken: hasWaToken,
        whatsappTokenSource: settings.whatsappTokenEncrypted
          ? 'TENANT_VAULT'
          : (process.env.WHATSAPP_CLOUD_API_TOKEN || '').trim()
            ? 'SERVER_ENV'
            : 'NONE',
        whatsappTemplateName: settings.whatsappTemplateName || '',
        whatsappLanguage: settings.whatsappLanguage || 'en',
        whatsappWebhookUrl: settings.whatsappWebhookUrl || '',
        smsProvider: settings.smsProvider,
        smsApiUrl: settings.smsApiUrl || defaultSmsEndpoint,
        smsSenderId: settings.smsSenderId || envSmsSender,
        hasSmsApiKey: hasSmsKey,
        smsKeySource: settings.smsApiKeyEncrypted
          ? 'TENANT_VAULT'
          : envSmsKeyReady
            ? 'SERVER_ENV'
            : 'NONE',
        smsTemplateId: settings.smsTemplateId || '',
        smsPeId: settings.smsPeId || '',
        deliveryWebhookUrl: settings.deliveryWebhookUrl || '',
        publicMediaBaseUrl: settings.publicMediaBaseUrl || defaultPublicBase,
        lockedFields: storedLocks,
        defaultStudentTemplateId: settings.defaultStudentTemplateId || '',
        defaultStaffTemplateId: settings.defaultStaffTemplateId || '',
        defaultMessage: settings.defaultMessage || '',
        feb29Policy: settings.feb29Policy || 'FEB_28',
        maxRetries: settings.maxRetries,
        rateLimitPerMinute: settings.rateLimitPerMinute,
        prepHourIst: settings.prepHourIst,
      },
    };
  }

  async updateSettings(tenantId: string, actor: JwtPayload, body: any) {
    const { db, settings } = await this.ensureTenantDefaults(tenantId);

    const nextLocked: string[] = Array.isArray(body.lockedFields)
      ? Array.from(new Set((body.lockedFields as unknown[]).map(String)))
      : Array.isArray(settings.lockedFields)
        ? (settings.lockedFields as unknown[]).map(String)
        : [];
    const lockSet = new Set(nextLocked);
    const isUnlocked = (key: string) => !lockSet.has(key);

    const updateData: Record<string, unknown> = {};
    if (Array.isArray(body.lockedFields)) {
      updateData.lockedFields = nextLocked;
    }

    const validateHttpUrl = (raw: unknown, label: string): string | null => {
      const val = String(raw || '').trim();
      if (!val) return null;
      let parsed: URL;
      try {
        parsed = new URL(val);
      } catch {
        throw new BadRequestException(`${label} must be a valid URL starting with https:// or http://`);
      }
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        throw new BadRequestException(`${label} must start with https:// or http://`);
      }
      return val.replace(/\/+$/, '');
    };

    if (body.isEnabled !== undefined) updateData.isEnabled = Boolean(body.isEnabled);
    if (body.sendTime !== undefined && isUnlocked('sendTime')) {
      if (!/^\d{2}:\d{2}$/.test(String(body.sendTime).trim())) {
        throw new BadRequestException('sendTime must be HH:mm format (e.g. 06:00).');
      }
      updateData.sendTime = String(body.sendTime).trim();
    }
    if (body.timezone !== undefined && isUnlocked('timezone')) {
      updateData.timezone = String(body.timezone).trim() || 'Asia/Kolkata';
    }
    if (body.enableStudents !== undefined) updateData.enableStudents = Boolean(body.enableStudents);
    if (body.enableStaff !== undefined) updateData.enableStaff = Boolean(body.enableStaff);
    if (body.deliveryChannel !== undefined && isUnlocked('deliveryChannel')) {
      updateData.deliveryChannel = String(body.deliveryChannel).toUpperCase();
    }

    if (body.whatsappProvider !== undefined && isUnlocked('whatsappProvider')) {
      updateData.whatsappProvider = String(body.whatsappProvider).toUpperCase();
    }
    if (body.whatsappPhoneNumberId !== undefined && isUnlocked('whatsappPhoneNumberId')) {
      updateData.whatsappPhoneNumberId = String(body.whatsappPhoneNumberId).trim() || null;
    }
    if (body.whatsappTemplateName !== undefined && isUnlocked('whatsappTemplateName')) {
      updateData.whatsappTemplateName = String(body.whatsappTemplateName).trim() || null;
    }
    if (body.whatsappLanguage !== undefined && isUnlocked('whatsappLanguage')) {
      updateData.whatsappLanguage = String(body.whatsappLanguage).trim() || 'en';
    }
    if (body.whatsappWebhookUrl !== undefined && isUnlocked('whatsappWebhookUrl')) {
      updateData.whatsappWebhookUrl = validateHttpUrl(body.whatsappWebhookUrl, 'WhatsApp Webhook URL');
    }

    if (body.smsProvider !== undefined && isUnlocked('smsProvider')) {
      updateData.smsProvider = String(body.smsProvider).toUpperCase();
    }
    if (body.smsApiUrl !== undefined && isUnlocked('smsApiUrl')) {
      updateData.smsApiUrl = validateHttpUrl(body.smsApiUrl, 'SMS Endpoint URL');
    }
    if (body.smsSenderId !== undefined && isUnlocked('smsSenderId')) {
      const sender = String(body.smsSenderId).trim();
      if (sender && !/^[A-Za-z0-9_-]{3,12}$/.test(sender)) {
        throw new BadRequestException('DLT Sender ID must be 3–12 alphanumeric characters.');
      }
      updateData.smsSenderId = sender || null;
    }
    if (body.smsTemplateId !== undefined && isUnlocked('smsTemplateId')) {
      updateData.smsTemplateId = String(body.smsTemplateId).trim() || null;
    }
    if (body.smsPeId !== undefined && isUnlocked('smsPeId')) {
      updateData.smsPeId = String(body.smsPeId).trim() || null;
    }
    if (body.deliveryWebhookUrl !== undefined && isUnlocked('deliveryWebhookUrl')) {
      updateData.deliveryWebhookUrl = validateHttpUrl(body.deliveryWebhookUrl, 'Delivery Webhook URL');
    }
    if (body.publicMediaBaseUrl !== undefined && isUnlocked('publicMediaBaseUrl')) {
      updateData.publicMediaBaseUrl = validateHttpUrl(body.publicMediaBaseUrl, 'Public Media Base URL');
    }

    if (body.defaultStudentTemplateId !== undefined && isUnlocked('defaultStudentTemplateId')) {
      updateData.defaultStudentTemplateId = body.defaultStudentTemplateId || null;
    }
    if (body.defaultStaffTemplateId !== undefined && isUnlocked('defaultStaffTemplateId')) {
      updateData.defaultStaffTemplateId = body.defaultStaffTemplateId || null;
    }
    if (body.defaultMessage !== undefined && isUnlocked('defaultMessage')) {
      updateData.defaultMessage = body.defaultMessage || null;
    }
    if (body.feb29Policy !== undefined && isUnlocked('feb29Policy')) {
      updateData.feb29Policy = String(body.feb29Policy).toUpperCase();
    }
    if (body.maxRetries !== undefined && isUnlocked('maxRetries')) {
      updateData.maxRetries = Math.min(5, Math.max(0, Number(body.maxRetries)));
    }
    if (body.rateLimitPerMinute !== undefined && isUnlocked('rateLimitPerMinute')) {
      updateData.rateLimitPerMinute = Math.min(120, Math.max(5, Number(body.rateLimitPerMinute)));
    }
    if (body.prepHourIst !== undefined) updateData.prepHourIst = Math.min(23, Math.max(0, Number(body.prepHourIst)));

    // Encrypt credentials in AES-256-GCM vault (or clear tenant override back to .env default)
    if (body.clearWhatsappToken === true && isUnlocked('whatsappToken')) {
      updateData.whatsappTokenEncrypted = null;
    } else if (
      typeof body.whatsappToken === 'string' &&
      body.whatsappToken.trim() &&
      isUnlocked('whatsappToken')
    ) {
      updateData.whatsappTokenEncrypted = encryptSensitiveValue(body.whatsappToken.trim());
    }
    if (body.clearSmsApiKey === true && isUnlocked('smsApiKey')) {
      updateData.smsApiKeyEncrypted = null;
    } else if (
      typeof body.smsApiKey === 'string' &&
      body.smsApiKey.trim() &&
      isUnlocked('smsApiKey')
    ) {
      updateData.smsApiKeyEncrypted = encryptSensitiveValue(body.smsApiKey.trim());
    }

    await db.birthdayAutomationSettings.update({
      where: { tenantId },
      data: updateData,
    });

    await this.writeAudit(db, tenantId, actor, 'BIRTHDAY_SETTINGS_UPDATED', 'birthdayAutomationSettings', {
      updatedKeys: Object.keys(updateData),
      lockedCount: nextLocked.length,
    });

    return this.getSettings(tenantId);
  }

  async testCredentialsConnection(
    tenantId: string,
    actor: JwtPayload,
    body: { channel?: string; testMobile: string; includeSampleCard?: boolean }
  ) {
    const { db, settings } = await this.ensureTenantDefaults(tenantId);
    const phoneCheck = normalizeIndianMobile(body.testMobile);
    if (!phoneCheck.valid) {
      throw new BadRequestException(phoneCheck.reason || 'Valid 10-digit test mobile required.');
    }
    const tenant = await db.tenant.findUnique({
      where: { id: tenantId },
      select: { name: true, schoolCode: true, logoUrl: true, crestUrl: true, tagline: true },
    });
    const schoolName = tenant?.name || 'Shree Ram Public School';
    const effectiveChannel = (body.channel || settings.deliveryChannel || 'SMS').toUpperCase();

    let sampleCardUrl: string | null = null;
    if (
      body.includeSampleCard !== false &&
      (effectiveChannel === 'WHATSAPP' || effectiveChannel === 'WHATSAPP_AND_SMS')
    ) {
      try {
        const r2Client = this.getR2Client();
        const r2Bucket = this.getR2Bucket();
        const schoolLogoDataUri = await resolveImageToDataUri(
          tenant?.logoUrl || tenant?.crestUrl || null,
          r2Client,
          r2Bucket
        );
        const { pngBuffer } = renderBirthdayCardPng({
          recipientType: 'STUDENT',
          recipientName: 'Sample Birthday Card',
          classLabel: 'Class V-A',
          schoolName,
          schoolTagline: tenant?.tagline || undefined,
          birthdayDateLabel: getIstDateParts().displayDate,
          messageText: `Test Birthday Greeting from ${schoolName} — messaging gateway verified successfully.`,
          themeKey: 'ROYAL_BLUE_GOLD',
          orientation: 'PORTRAIT',
          schoolLogoDataUri,
        });
        const uploaded = await this.uploadBufferToR2({
          schoolCode: tenant?.schoolCode || 'SRPS',
          folder: 'birthday-test-cards',
          ext: 'png',
          contentType: 'image/png',
          buffer: pngBuffer,
        });
        if (uploaded.r2Key) {
          sampleCardUrl = uploaded.url;
        }
      } catch {
        sampleCardUrl = null;
      }
    }

    const dispatch = await this.messaging.sendBirthdayGreeting({
      settings: {
        ...settings,
        deliveryChannel: effectiveChannel,
      },
      mobileE164: phoneCheck.e164WithoutPlus,
      mobileLast10: phoneCheck.last10,
      recipientName: 'Credential Test Recipient',
      messageText: `Test Birthday Greeting from ${schoolName} — messaging gateway verified successfully.`,
      cardUrl: sampleCardUrl,
    });

    await this.writeAudit(db, tenantId, actor, 'BIRTHDAY_CREDENTIALS_TESTED', 'birthdayAutomationSettings', {
      channel: effectiveChannel,
      overallStatus: dispatch.overallStatus,
      sampleCardAttached: Boolean(sampleCardUrl),
    });

    return {
      success: dispatch.overallStatus === 'SENT',
      status: dispatch.overallStatus,
      failureReason: dispatch.failureReason || null,
      sampleCardUrl,
      attempts: dispatch.attempts,
    };
  }

  // =========================================================================
  // 8. SCHEDULER, TOMORROW PREPARATION, MANUAL & TEST SEND
  // =========================================================================
  async runPreparationForTomorrow(tenantId: string) {
    const { db, settings } = await this.ensureTenantDefaults(tenantId);
    const data = await this.loadTenantRecipientData(db, tenantId);
    const today = getIstDateParts();
    const tomorrow = addDaysToIstDate(today.dateStr, 1);
    const feb29Policy = (settings.feb29Policy || 'FEB_28') as Feb29Policy;

    let job: any;
    try {
      job = await db.birthdayScheduledJob.create({
        data: {
          tenantId,
          jobType: 'PREPARATION',
          runDateIst: tomorrow.dateStr,
          scheduledFor: computeNextRunUtcForIstTime(settings.sendTime || '06:00'),
          status: 'RUNNING',
        },
      });
    } catch {
      return { success: true, skippedAlreadyPrepared: true, runDateIst: tomorrow.dateStr };
    }

    let queuedCount = 0;
    let skippedCount = 0;
    let studentsEligible = 0;
    let staffEligible = 0;
    const scheduledFor = computeNextRunUtcForIstTime(settings.sendTime || '06:00');

    const queueCandidate = async (params: {
      recipientType: 'STUDENT' | 'STAFF';
      recipientId: string;
      recipientName: string;
      recipientCode: string;
      classOrDesignation: string;
      mobileRaw: string;
      template: any;
      messageText: string;
      unresolvedTokens: string[];
    }) => {
      const dedupeKey = `LIVE:${params.recipientType}:${params.recipientId}:${tomorrow.dateStr}`;
      const existing = await db.birthdaySendQueue.findUnique({
        where: { tenantId_dedupeKey: { tenantId, dedupeKey } },
      });
      if (existing) return;

      const phoneCheck = normalizeIndianMobile(params.mobileRaw);
      let skipReason = '';
      if (!params.template || !params.template.isActive) {
        skipReason = 'Active birthday template missing';
      } else if (params.unresolvedTokens.length > 0) {
        skipReason = `Missing variables: ${params.unresolvedTokens.join(', ')}`;
      } else if (!phoneCheck.valid) {
        skipReason = phoneCheck.reason || 'Invalid mobile number';
      }

      await db.birthdaySendQueue.create({
        data: {
          tenantId,
          jobId: job.id,
          dedupeKey,
          recipientType: params.recipientType,
          recipientId: params.recipientId,
          recipientName: params.recipientName,
          recipientCode: params.recipientCode,
          classOrDesignation: params.classOrDesignation,
          mobileNumber: phoneCheck.valid ? phoneCheck.e164WithoutPlus : params.mobileRaw || null,
          birthdayDateIst: tomorrow.dateStr,
          templateId: params.template?.id || null,
          messageText: params.messageText,
          channel: settings.deliveryChannel,
          status: skipReason ? 'SKIPPED' : 'SCHEDULED',
          maxAttempts: settings.maxRetries,
          scheduledFor,
          skipOrErrorReason: skipReason || null,
        },
      });
      if (skipReason) skippedCount += 1;
      else queuedCount += 1;
    };

    if (settings.enableStudents) {
      for (const stu of data.students) {
        if (stu.status !== 'ACTIVE') continue;
        if (!doesBirthdayMatchIstDate(stu.dateOfBirth, tomorrow, feb29Policy)) continue;
        studentsEligible += 1;
        const res = this.resolveStudentAssignment({
          student: stu,
          templates: data.templates,
          assignments: data.assignments,
          overrides: data.overrides,
          messages: data.messages,
          settings,
          schoolName: data.tenant?.name || 'Shree Ram Public School',
          academicYear: data.academicYear,
          birthdayDateLabel: tomorrow.displayDate,
        });
        await queueCandidate({
          recipientType: 'STUDENT',
          recipientId: stu.id,
          recipientName: res.fullName,
          recipientCode: stu.admissionNo,
          classOrDesignation: `${res.className}-${res.sectionName}`,
          mobileRaw: res.mobile,
          template: res.selectedTemplate,
          messageText: res.messageText,
          unresolvedTokens: res.unresolvedTokens,
        });
      }
    }

    if (settings.enableStaff) {
      for (const mem of data.memberships) {
        if (!mem.isActive) continue;
        const res = this.resolveStaffAssignment({
          membership: mem,
          templates: data.templates,
          assignments: data.assignments,
          overrides: data.overrides,
          messages: data.messages,
          settings,
          schoolName: data.tenant?.name || 'Shree Ram Public School',
          academicYear: data.academicYear,
          birthdayDateLabel: tomorrow.displayDate,
        });
        if (!doesBirthdayMatchIstDate(res.dateOfBirth, tomorrow, feb29Policy)) continue;
        staffEligible += 1;
        await queueCandidate({
          recipientType: 'STAFF',
          recipientId: mem.id,
          recipientName: res.fullName,
          recipientCode: res.employeeId,
          classOrDesignation: res.designation,
          mobileRaw: res.mobile,
          template: res.selectedTemplate,
          messageText: res.messageText,
          unresolvedTokens: res.unresolvedTokens,
        });
      }
    }

    await db.birthdayScheduledJob.update({
      where: { id: job.id },
      data: {
        status: 'COMPLETED',
        finishedAt: new Date(),
        studentsEligible,
        staffEligible,
        queuedCount,
        skippedCount,
        notes: `Prepared ${queuedCount} scheduled and ${skippedCount} skipped for ${tomorrow.dateStr}`,
      },
    });

    return {
      success: true,
      runDateIst: tomorrow.dateStr,
      studentsEligible,
      staffEligible,
      queuedCount,
      skippedCount,
    };
  }

  async runDailySendForToday(
    tenantId: string,
    options: {
      isManualTrigger?: boolean;
      actor?: Partial<JwtPayload> | null;
      overrideDateIst?: string;
    } = {}
  ) {
    const { db, settings } = await this.ensureTenantDefaults(tenantId);
    const today = options.overrideDateIst
      ? getIstDateParts(new Date(`${options.overrideDateIst}T06:00:00+05:30`))
      : getIstDateParts();

    if (!options.isManualTrigger && !settings.isEnabled) {
      return { success: true, skippedDisabled: true };
    }

    const jobType = options.isManualTrigger
      ? `MANUAL_BATCH_${Date.now()}`
      : 'DAILY_SEND';

    let job: any;
    try {
      job = await db.birthdayScheduledJob.create({
        data: {
          tenantId,
          jobType,
          runDateIst: today.dateStr,
          scheduledFor: new Date(),
          status: 'RUNNING',
        },
      });
    } catch {
      return {
        success: true,
        skippedDuplicateExecution: true,
        runDateIst: today.dateStr,
      };
    }

    const data = await this.loadTenantRecipientData(db, tenantId);
    const feb29Policy = (settings.feb29Policy || 'FEB_28') as Feb29Policy;

    let studentsEligible = 0;
    let staffEligible = 0;
    let sentCount = 0;
    let failedCount = 0;
    let skippedCount = 0;

    const processRecipient = async (params: {
      recipientType: 'STUDENT' | 'STAFF';
      recipientId: string;
      recipientName: string;
      recipientCode: string;
      classOrDesignation: string;
      classLabel?: string;
      designationLabel?: string;
      photoUrl?: string | null;
      mobileRaw: string;
      template: any;
      messageText: string;
      unresolvedTokens: string[];
    }) => {
      const dedupeKey = `LIVE:${params.recipientType}:${params.recipientId}:${today.dateStr}`;

      // Check existing LIVE transaction (idempotency & no duplicate send)
      const existingQueue = await db.birthdaySendQueue.findUnique({
        where: { tenantId_dedupeKey: { tenantId, dedupeKey } },
      });
      if (
        existingQueue &&
        ['PROCESSING', 'SENT', 'DELIVERED'].includes(existingQueue.status)
      ) {
        return;
      }

      const phoneCheck = normalizeIndianMobile(params.mobileRaw);
      let skipReason = '';
      if (!params.template || !params.template.isActive) {
        skipReason = 'Active birthday template missing or disabled';
      } else if (params.unresolvedTokens.length > 0) {
        skipReason = `Incomplete message variables: ${params.unresolvedTokens.join(', ')}`;
      } else if (!phoneCheck.valid) {
        skipReason = phoneCheck.reason || 'Missing or invalid mobile number';
      }

      const queueRow = existingQueue
        ? await db.birthdaySendQueue.update({
            where: { id: existingQueue.id },
            data: {
              jobId: job.id,
              status: skipReason ? 'SKIPPED' : 'PROCESSING',
              lockedAt: new Date(),
              templateId: params.template?.id || null,
              messageText: params.messageText,
              mobileNumber: phoneCheck.valid ? phoneCheck.e164WithoutPlus : params.mobileRaw || null,
              skipOrErrorReason: skipReason || null,
            },
          })
        : await db.birthdaySendQueue.create({
            data: {
              tenantId,
              jobId: job.id,
              dedupeKey,
              recipientType: params.recipientType,
              recipientId: params.recipientId,
              recipientName: params.recipientName,
              recipientCode: params.recipientCode,
              classOrDesignation: params.classOrDesignation,
              mobileNumber: phoneCheck.valid ? phoneCheck.e164WithoutPlus : params.mobileRaw || null,
              birthdayDateIst: today.dateStr,
              templateId: params.template?.id || null,
              messageText: params.messageText,
              channel: settings.deliveryChannel,
              status: skipReason ? 'SKIPPED' : 'PROCESSING',
              maxAttempts: settings.maxRetries,
              scheduledFor: new Date(),
              lockedAt: new Date(),
              skipOrErrorReason: skipReason || null,
            },
          });

      if (skipReason) {
        skippedCount += 1;
        await db.birthdaySendHistory.create({
          data: {
            tenantId,
            queueId: queueRow.id,
            recipientType: params.recipientType,
            recipientId: params.recipientId,
            recipientName: params.recipientName,
            recipientCode: params.recipientCode,
            classOrDesignation: params.classOrDesignation,
            mobileNumber: params.mobileRaw || null,
            birthdayDateIst: today.dateStr,
            templateId: params.template?.id || null,
            templateName: params.template?.name || null,
            messageText: params.messageText,
            channel: settings.deliveryChannel,
            status: 'SKIPPED',
            failureReason: skipReason,
            isManual: Boolean(options.isManualTrigger),
            sentByUserId: options.actor?.sub || null,
          },
        });
        return;
      }

      await this.dispatchQueueRowAndRecord({
        db,
        tenant: data.tenant,
        academicYear: data.academicYear,
        settings,
        queueRow,
        recipientType: params.recipientType,
        recipientId: params.recipientId,
        recipientName: params.recipientName,
        recipientCode: params.recipientCode,
        classOrDesignation: params.classOrDesignation,
        classLabel: params.classLabel,
        designationLabel: params.designationLabel,
        photoUrl: params.photoUrl,
        phoneE164: phoneCheck.e164WithoutPlus,
        phoneLast10: phoneCheck.last10,
        template: params.template,
        messageText: params.messageText,
        birthdayDateIst: today.dateStr,
        birthdayDateLabel: today.displayDate,
        isManual: Boolean(options.isManualTrigger),
        isTest: false,
        actorId: options.actor?.sub || null,
      }).then((status) => {
        if (status === 'SENT') sentCount += 1;
        else failedCount += 1;
      });
    };

    if (settings.enableStudents) {
      for (const stu of data.students) {
        if (stu.status !== 'ACTIVE') continue;
        if (!doesBirthdayMatchIstDate(stu.dateOfBirth, today, feb29Policy)) continue;
        studentsEligible += 1;
        const res = this.resolveStudentAssignment({
          student: stu,
          templates: data.templates,
          assignments: data.assignments,
          overrides: data.overrides,
          messages: data.messages,
          settings,
          schoolName: data.tenant?.name || 'Shree Ram Public School',
          academicYear: data.academicYear,
          birthdayDateLabel: today.displayDate,
        });
        await processRecipient({
          recipientType: 'STUDENT',
          recipientId: stu.id,
          recipientName: res.fullName,
          recipientCode: stu.admissionNo,
          classOrDesignation: `${res.className}-${res.sectionName}`,
          classLabel: `Class ${res.className}${res.sectionName ? ` - ${res.sectionName}` : ''}`,
          photoUrl: stu.photoUrl || null,
          mobileRaw: res.mobile,
          template: res.selectedTemplate,
          messageText: res.messageText,
          unresolvedTokens: res.unresolvedTokens,
        });
      }
    }

    if (settings.enableStaff) {
      for (const mem of data.memberships) {
        if (!mem.isActive) continue;
        const res = this.resolveStaffAssignment({
          membership: mem,
          templates: data.templates,
          assignments: data.assignments,
          overrides: data.overrides,
          messages: data.messages,
          settings,
          schoolName: data.tenant?.name || 'Shree Ram Public School',
          academicYear: data.academicYear,
          birthdayDateLabel: today.displayDate,
        });
        if (!doesBirthdayMatchIstDate(res.dateOfBirth, today, feb29Policy)) continue;
        staffEligible += 1;
        await processRecipient({
          recipientType: 'STAFF',
          recipientId: mem.id,
          recipientName: res.fullName,
          recipientCode: res.employeeId,
          classOrDesignation: res.designation,
          designationLabel: res.designation,
          photoUrl: res.photoUrl,
          mobileRaw: res.mobile,
          template: res.selectedTemplate,
          messageText: res.messageText,
          unresolvedTokens: res.unresolvedTokens,
        });
      }
    }

    await db.birthdayScheduledJob.update({
      where: { id: job.id },
      data: {
        status: 'COMPLETED',
        finishedAt: new Date(),
        studentsEligible,
        staffEligible,
        queuedCount: sentCount + failedCount + skippedCount,
        sentCount,
        failedCount,
        skippedCount,
        notes: `Processed ${today.dateStr}: sent=${sentCount}, failed=${failedCount}, skipped=${skippedCount}`,
      },
    });

    await this.writeAudit(db, tenantId, options.actor || null, 'BIRTHDAY_DAILY_RUN', 'birthdayScheduledJob', {
      jobId: job.id,
      runDateIst: today.dateStr,
      sentCount,
      failedCount,
      skippedCount,
    });

    return {
      success: true,
      jobId: job.id,
      runDateIst: today.dateStr,
      studentsEligible,
      staffEligible,
      sentCount,
      failedCount,
      skippedCount,
    };
  }

  private async dispatchQueueRowAndRecord(params: {
    db: any;
    tenant: any;
    academicYear: string;
    settings: any;
    queueRow: any;
    recipientType: 'STUDENT' | 'STAFF';
    recipientId: string;
    recipientName: string;
    recipientCode: string;
    classOrDesignation: string;
    classLabel?: string;
    designationLabel?: string;
    photoUrl?: string | null;
    phoneE164: string;
    phoneLast10: string;
    template: any;
    messageText: string;
    birthdayDateIst: string;
    birthdayDateLabel: string;
    isManual: boolean;
    isTest: boolean;
    actorId: string | null;
  }): Promise<'SENT' | 'FAILED'> {
    let generatedCard: any = null;
    let cardGenError = '';
    try {
      const res = await this.generateAndStoreCard({
        db: params.db,
        tenant: params.tenant,
        academicYear: params.academicYear,
        recipientType: params.recipientType,
        recipientId: params.recipientId,
        recipientName: params.recipientName,
        classLabel: params.classLabel,
        designationLabel: params.designationLabel,
        photoUrl: params.photoUrl,
        birthdayDateIst: params.birthdayDateIst,
        birthdayDateLabel: params.birthdayDateLabel,
        template: params.template,
        messageText: params.messageText,
      });
      generatedCard = res.card;
    } catch (err: unknown) {
      cardGenError = err instanceof Error ? err.message : 'Card image generation error';
    }

    const dispatchResult = await this.messaging.sendBirthdayGreeting({
      settings: params.settings,
      mobileE164: params.phoneE164,
      mobileLast10: params.phoneLast10,
      recipientName: params.recipientName,
      messageText: params.messageText,
      cardUrl: generatedCard?.cardUrl || null,
    });

    const attemptsDone = (params.queueRow.attempts || 0) + 1;
    const canRetryLater =
      dispatchResult.overallStatus === 'FAILED' &&
      !params.isTest &&
      attemptsDone < (params.settings.maxRetries ?? 3);

    await params.db.birthdaySendQueue.update({
      where: { id: params.queueRow.id },
      data: {
        cardId: generatedCard?.id || null,
        status: dispatchResult.overallStatus,
        attempts: attemptsDone,
        nextRetryAt: canRetryLater
          ? new Date(Date.now() + attemptsDone * 5 * 60 * 1000)
          : null,
        lockedAt: null,
        skipOrErrorReason:
          [cardGenError, dispatchResult.failureReason].filter(Boolean).join(' | ') ||
          null,
      },
    });

    const history = await params.db.birthdaySendHistory.create({
      data: {
        tenantId: params.tenant.id,
        queueId: params.queueRow.id,
        recipientType: params.recipientType,
        recipientId: params.recipientId,
        recipientName: params.recipientName,
        recipientCode: params.recipientCode,
        classOrDesignation: params.classOrDesignation,
        mobileNumber: params.phoneE164,
        birthdayDateIst: params.birthdayDateIst,
        templateId: params.template?.id || null,
        templateName: params.template?.name || null,
        messageText: params.messageText,
        cardId: generatedCard?.id || null,
        generatedCardUrl: generatedCard?.cardUrl || null,
        channel: params.settings.deliveryChannel,
        status: dispatchResult.overallStatus,
        providerName: dispatchResult.primaryProviderName,
        providerMessageId: dispatchResult.primaryMessageId || null,
        failureReason:
          [cardGenError, dispatchResult.failureReason].filter(Boolean).join(' | ') ||
          null,
        isManual: params.isManual,
        isTest: params.isTest,
        sentByUserId: params.actorId,
        sentAt: dispatchResult.overallStatus === 'SENT' ? new Date() : null,
      },
    });

    for (const attempt of dispatchResult.attempts) {
      await params.db.birthdayDeliveryLog.create({
        data: {
          tenantId: params.tenant.id,
          historyId: history.id,
          attemptNo: attemptsDone,
          channel: attempt.channel,
          providerName: attempt.providerName,
          requestSummary: attempt.requestSummary,
          providerResponse: attempt.providerResponse,
          httpStatus: attempt.httpStatus || null,
          status: attempt.status,
          errorMessage: attempt.errorMessage || null,
        },
      });
    }

    return dispatchResult.overallStatus;
  }

  async sendManualOrTestWish(
    tenantId: string,
    actor: JwtPayload,
    body: {
      recipientType: 'STUDENT' | 'STAFF';
      recipientId: string;
      templateId?: string;
      customMessage?: string;
      channel?: string;
      isTest?: boolean;
      testMobile?: string;
      forceResend?: boolean;
    }
  ) {
    const { db, settings } = await this.ensureTenantDefaults(tenantId);
    const data = await this.loadTenantRecipientData(db, tenantId);
    const today = getIstDateParts();
    const rType = (body.recipientType || 'STUDENT').toUpperCase() as 'STUDENT' | 'STAFF';
    const isTest = Boolean(body.isTest);

    let recipientName = '';
    let recipientCode = '';
    let classOrDesignation = '';
    let classLabel: string | undefined;
    let designationLabel: string | undefined;
    let photoUrl: string | null = null;
    let realMobile = '';
    let selectedTemplate: any = null;
    let messageText = '';
    let unresolvedTokens: string[] = [];

    if (rType === 'STUDENT') {
      const stu = data.students.find((s: any) => s.id === body.recipientId);
      if (!stu) throw new NotFoundException('Student not found.');
      if (!isTest && stu.status !== 'ACTIVE') {
        throw new BadRequestException('Cannot send birthday wish to an inactive student.');
      }
      const res = this.resolveStudentAssignment({
        student: stu,
        templates: data.templates,
        assignments: data.assignments,
        overrides: data.overrides,
        messages: data.messages,
        settings,
        schoolName: data.tenant?.name || 'Shree Ram Public School',
        academicYear: data.academicYear,
        birthdayDateLabel: today.displayDate,
      });
      recipientName = res.fullName;
      recipientCode = stu.admissionNo;
      classOrDesignation = `${res.className}-${res.sectionName}`;
      classLabel = `Class ${res.className}${res.sectionName ? ` - ${res.sectionName}` : ''}`;
      photoUrl = stu.photoUrl || null;
      realMobile = res.mobile;
      selectedTemplate = body.templateId
        ? data.templates.find((t: any) => t.id === body.templateId && t.recipientScope === 'STUDENT')
        : res.selectedTemplate;
      if (body.customMessage) {
        const rendered = renderBirthdayMessageVariables(body.customMessage, {
          student_name: res.fullName,
          class: res.className,
          section: res.sectionName,
          school_name: data.tenant?.name || 'Shree Ram Public School',
          birthday_date: today.displayDate,
          academic_year: data.academicYear,
        });
        messageText = rendered.renderedText;
        unresolvedTokens = rendered.unresolvedTokens;
      } else {
        messageText = res.messageText;
        unresolvedTokens = res.unresolvedTokens;
      }
    } else {
      const mem = data.memberships.find((m: any) => m.id === body.recipientId);
      if (!mem) throw new NotFoundException('Staff member not found.');
      if (!isTest && !mem.isActive) {
        throw new BadRequestException('Cannot send birthday wish to an inactive staff member.');
      }
      const res = this.resolveStaffAssignment({
        membership: mem,
        templates: data.templates,
        assignments: data.assignments,
        overrides: data.overrides,
        messages: data.messages,
        settings,
        schoolName: data.tenant?.name || 'Shree Ram Public School',
        academicYear: data.academicYear,
        birthdayDateLabel: today.displayDate,
      });
      recipientName = res.fullName;
      recipientCode = res.employeeId;
      classOrDesignation = res.designation;
      designationLabel = res.designation;
      photoUrl = res.photoUrl;
      realMobile = res.mobile;
      selectedTemplate = body.templateId
        ? data.templates.find((t: any) => t.id === body.templateId && t.recipientScope === 'STAFF')
        : res.selectedTemplate;
      if (body.customMessage) {
        const rendered = renderBirthdayMessageVariables(body.customMessage, {
          staff_name: res.fullName,
          designation: res.designation,
          school_name: data.tenant?.name || 'Shree Ram Public School',
          birthday_date: today.displayDate,
          academic_year: data.academicYear,
        });
        messageText = rendered.renderedText;
        unresolvedTokens = rendered.unresolvedTokens;
      } else {
        messageText = res.messageText;
        unresolvedTokens = res.unresolvedTokens;
      }
    }

    if (!selectedTemplate) {
      throw new BadRequestException(`No valid ${rType} birthday template found.`);
    }
    if (unresolvedTokens.length > 0) {
      throw new BadRequestException(
        `Missing variables in message: ${unresolvedTokens.join(', ')}`
      );
    }

    const targetMobileRaw = isTest ? body.testMobile : realMobile;
    if (isTest && !targetMobileRaw) {
      throw new BadRequestException(
        'Test mobile number is required so real birthday recipients are never messaged accidentally.'
      );
    }
    const phoneCheck = normalizeIndianMobile(targetMobileRaw);
    if (!phoneCheck.valid) {
      throw new BadRequestException(phoneCheck.reason || 'Valid mobile number required.');
    }

    // Duplicate protection on live sends unless authorized admin explicitly passes forceResend
    const dedupeKey = isTest
      ? `TEST:${rType}:${body.recipientId}:${crypto.randomUUID()}`
      : `LIVE:${rType}:${body.recipientId}:${today.dateStr}`;

    let queueRow: any;
    if (!isTest) {
      const existing = await db.birthdaySendQueue.findUnique({
        where: { tenantId_dedupeKey: { tenantId, dedupeKey } },
      });
      if (existing && ['SENT', 'DELIVERED'].includes(existing.status) && !body.forceResend) {
        throw new ConflictException(
          'Birthday wish was already sent today. Use Retry/Resend explicitly if you want to resend.'
        );
      }
      if (existing) {
        queueRow = existing;
      }
    }

    if (!queueRow) {
      queueRow = await db.birthdaySendQueue.create({
        data: {
          tenantId,
          dedupeKey,
          recipientType: rType,
          recipientId: body.recipientId,
          recipientName,
          recipientCode,
          classOrDesignation,
          mobileNumber: phoneCheck.e164WithoutPlus,
          birthdayDateIst: today.dateStr,
          templateId: selectedTemplate.id,
          messageText,
          channel: body.channel || settings.deliveryChannel,
          status: 'PROCESSING',
          scheduledFor: new Date(),
          lockedAt: new Date(),
          isTest,
        },
      });
    }

    const effectiveSettings = body.channel
      ? { ...settings, deliveryChannel: body.channel.toUpperCase() }
      : settings;

    const status = await this.dispatchQueueRowAndRecord({
      db,
      tenant: data.tenant,
      academicYear: data.academicYear,
      settings: effectiveSettings,
      queueRow,
      recipientType: rType,
      recipientId: body.recipientId,
      recipientName,
      recipientCode,
      classOrDesignation,
      classLabel,
      designationLabel,
      photoUrl,
      phoneE164: phoneCheck.e164WithoutPlus,
      phoneLast10: phoneCheck.last10,
      template: selectedTemplate,
      messageText,
      birthdayDateIst: today.dateStr,
      birthdayDateLabel: today.displayDate,
      isManual: true,
      isTest,
      actorId: actor.sub,
    });

    const latestHistory = await db.birthdaySendHistory.findFirst({
      where: { tenantId, queueId: queueRow.id },
      orderBy: { createdAt: 'desc' },
      include: { logs: true },
    });

    await this.writeAudit(
      db,
      tenantId,
      actor,
      isTest ? 'BIRTHDAY_TEST_WISH_SENT' : 'BIRTHDAY_MANUAL_WISH_SENT',
      'birthdaySendHistory',
      {
        recipientType: rType,
        recipientId: body.recipientId,
        status,
        isTest,
      }
    );

    return {
      success: status === 'SENT',
      status,
      history: latestHistory,
      message:
        status === 'SENT'
          ? `Birthday wish sent successfully (${isTest ? 'Test Mode' : recipientName}).`
          : latestHistory?.failureReason || 'Delivery failed. Check messaging provider configuration.',
    };
  }

  async processPendingRetries() {
    const now = new Date();
    const pendingQueues = await this.prisma.birthdaySendQueue.findMany({
      where: {
        status: 'FAILED',
        isTest: false,
        nextRetryAt: { lte: now },
      },
      take: 30,
    });

    for (const q of pendingQueues) {
      try {
        const { db, settings } = await this.ensureTenantDefaults(q.tenantId);
        const data = await this.loadTenantRecipientData(db, q.tenantId);
        const today = getIstDateParts();
        const phoneCheck = normalizeIndianMobile(q.mobileNumber);
        if (!phoneCheck.valid) continue;

        const tpl = data.templates.find((t: any) => t.id === q.templateId) || data.templates[0];
        let photoUrl: string | null = null;
        let classLabel: string | undefined;
        let designationLabel: string | undefined;
        if (q.recipientType === 'STUDENT') {
          const stu = data.students.find((s: any) => s.id === q.recipientId);
          if (!stu || stu.status !== 'ACTIVE') {
            await db.birthdaySendQueue.update({
              where: { id: q.id },
              data: { status: 'SKIPPED', nextRetryAt: null, skipOrErrorReason: 'Student became inactive before retry' },
            });
            continue;
          }
          photoUrl = stu.photoUrl || null;
          classLabel = `Class ${stu.section?.class?.name || ''} - ${stu.section?.name || ''}`;
        } else {
          const mem = data.memberships.find((m: any) => m.id === q.recipientId);
          if (!mem || !mem.isActive) {
            await db.birthdaySendQueue.update({
              where: { id: q.id },
              data: { status: 'SKIPPED', nextRetryAt: null, skipOrErrorReason: 'Staff member left or became inactive' },
            });
            continue;
          }
          photoUrl = (mem.assignedScope as any)?.avatarUrl || mem.user?.image || null;
          designationLabel = mem.designation || mem.role;
        }

        await this.dispatchQueueRowAndRecord({
          db,
          tenant: data.tenant,
          academicYear: data.academicYear,
          settings,
          queueRow: q,
          recipientType: q.recipientType as 'STUDENT' | 'STAFF',
          recipientId: q.recipientId,
          recipientName: q.recipientName,
          recipientCode: q.recipientCode || '',
          classOrDesignation: q.classOrDesignation || '',
          classLabel,
          designationLabel,
          photoUrl,
          phoneE164: phoneCheck.e164WithoutPlus,
          phoneLast10: phoneCheck.last10,
          template: tpl,
          messageText: q.messageText || '',
          birthdayDateIst: q.birthdayDateIst,
          birthdayDateLabel: today.displayDate,
          isManual: false,
          isTest: false,
          actorId: null,
        });
      } catch {
        // Isolate per-row retry failures
      }
    }
  }

  async retryHistoryItem(tenantId: string, historyId: string, actor: JwtPayload) {
    const db = await this.prisma.forTenant(tenantId);
    const hist = await db.birthdaySendHistory.findFirst({
      where: { id: historyId, tenantId },
    });
    if (!hist) throw new NotFoundException('Delivery history record not found.');
    if (['SENT', 'DELIVERED'].includes(hist.status)) {
      throw new ForbiddenException(
        'Cannot automatically resend an already successful birthday transaction.'
      );
    }

    return this.sendManualOrTestWish(tenantId, actor, {
      recipientType: hist.recipientType as 'STUDENT' | 'STAFF',
      recipientId: hist.recipientId,
      templateId: hist.templateId || undefined,
      customMessage: hist.messageText,
      channel: hist.channel,
      forceResend: true,
    });
  }

  // =========================================================================
  // 9. SCHEDULER STATUS & DELIVERY HISTORY & WEBHOOK
  // =========================================================================
  async getSchedulerOverview(tenantId: string) {
    const { db, settings } = await this.ensureTenantDefaults(tenantId);
    const today = getIstDateParts();
    const [jobs, queueStats, dashboard] = await Promise.all([
      db.birthdayScheduledJob.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
      db.birthdaySendQueue.groupBy({
        by: ['status'],
        where: { tenantId, birthdayDateIst: today.dateStr },
        _count: { _all: true },
      }),
      this.getDashboard(tenantId),
    ]);

    const nextRunUtc = computeNextRunUtcForIstTime(settings.sendTime || '06:00');
    const lastExec = jobs.find((j: any) => j.jobType === 'DAILY_SEND' || j.jobType.startsWith('MANUAL_BATCH'));

    const statusCounts: Record<string, number> = {};
    for (const row of queueStats) {
      statusCounts[row.status] = row._count._all;
    }

    return {
      success: true,
      todayIst: today.dateStr,
      settings: {
        isEnabled: settings.isEnabled,
        sendTime: settings.sendTime,
        timezone: settings.timezone,
        enableStudents: settings.enableStudents,
        enableStaff: settings.enableStaff,
        deliveryChannel: settings.deliveryChannel,
        whatsappProvider: settings.whatsappProvider,
        smsProvider: settings.smsProvider,
        maxRetries: settings.maxRetries,
        feb29Policy: settings.feb29Policy,
      },
      nextExecution: nextRunUtc.toISOString(),
      nextExecutionDisplay: `${getIstDateParts(nextRunUtc).displayDate}, ${settings.sendTime} AM IST`,
      lastExecution: lastExec?.finishedAt || null,
      lastExecutionDisplay: lastExec?.finishedAt
        ? `${getIstDateParts(lastExec.finishedAt).displayDate}`
        : 'Never executed',
      counts: {
        studentBirthdaysToday: dashboard.stats.todayStudentsCount,
        staffBirthdaysToday: dashboard.stats.todayStaffCount,
        tomorrowCount: dashboard.stats.tomorrowCount,
        pending: (statusCounts.SCHEDULED || 0) + (statusCounts.QUEUED || 0) + (statusCounts.PROCESSING || 0),
        sent: dashboard.stats.wishesSentToday,
        failed: dashboard.stats.failedDeliveries,
      },
      recentJobs: jobs,
    };
  }

  async listDeliveryHistory(
    tenantId: string,
    query: {
      fromDate?: string;
      toDate?: string;
      recipientType?: string;
      templateId?: string;
      channel?: string;
      status?: string;
      search?: string;
      page?: string;
      limit?: string;
    }
  ) {
    const db = await this.prisma.forTenant(tenantId);
    const where: Record<string, unknown> = { tenantId };
    if (query.recipientType && query.recipientType !== 'ALL') {
      where.recipientType = query.recipientType.toUpperCase();
    }
    if (query.templateId && query.templateId !== 'ALL') {
      where.templateId = query.templateId;
    }
    if (query.channel && query.channel !== 'ALL') {
      where.channel = query.channel.toUpperCase();
    }
    if (query.status && query.status !== 'ALL') {
      where.status = query.status.toUpperCase();
    }
    if (query.fromDate || query.toDate) {
      where.birthdayDateIst = {
        ...(query.fromDate ? { gte: query.fromDate.slice(0, 10) } : {}),
        ...(query.toDate ? { lte: query.toDate.slice(0, 10) } : {}),
      };
    }
    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { recipientName: { contains: q, mode: 'insensitive' } },
        { recipientCode: { contains: q, mode: 'insensitive' } },
        { classOrDesignation: { contains: q, mode: 'insensitive' } },
        { mobileNumber: { contains: q, mode: 'insensitive' } },
      ];
    }

    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.min(100, Math.max(10, Number(query.limit || 25)));

    const [total, items] = await Promise.all([
      db.birthdaySendHistory.count({ where }),
      db.birthdaySendHistory.findMany({
        where,
        include: {
          logs: { orderBy: { createdAt: 'desc' }, take: 5 },
          card: { select: { id: true, orientation: true, width: true, height: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      success: true,
      total,
      page,
      limit,
      items,
    };
  }

  async handleProviderDeliveryWebhook(body: {
    providerMessageId?: string;
    status?: string;
    errorMessage?: string;
  }) {
    const msgId = String(body.providerMessageId || '').trim();
    if (!msgId) return { updated: false };

    const normalizedStatus = String(body.status || '').toUpperCase();
    const mappedStatus =
      normalizedStatus === 'DELIVERED' || normalizedStatus === 'READ'
        ? 'DELIVERED'
        : normalizedStatus === 'FAILED'
          ? 'FAILED'
          : 'SENT';

    const match = await this.prisma.birthdaySendHistory.findFirst({
      where: { providerMessageId: msgId },
    });
    if (!match) return { updated: false };

    await this.prisma.birthdaySendHistory.update({
      where: { id: match.id },
      data: {
        status: mappedStatus,
        ...(mappedStatus === 'DELIVERED' ? { deliveredAt: new Date() } : {}),
        ...(body.errorMessage ? { failureReason: body.errorMessage } : {}),
      },
    });
    return { updated: true, historyId: match.id, status: mappedStatus };
  }
}
