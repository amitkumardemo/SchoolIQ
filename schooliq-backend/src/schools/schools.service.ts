import {
  Injectable,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import bcrypt from 'bcryptjs';
import type { JwtPayload } from '../auth/jwt.util.js';
import { generateOnboardingHtmlEmail } from '../common/emailTemplate.js';
import { PLATFORM_MODULE_CATALOG } from '../common/moduleCatalog.js';
import { EmailNotificationService } from '../notifications/email-notification.service.js';
import {
  encryptSensitiveValue,
  maskAccountNumber,
  maskUpiVpa,
} from '../common/crypto.util.js';
import {
  ensureVaultRowLevelSecurity,
  formatQualifiedSchoolTable,
  provisionDedicatedSchoolTable,
  upsertDedicatedSchoolRecords,
} from '../common/tenantIsolation.js';

type BoardEnum = 'CBSE' | 'ICSE' | 'IB' | 'CAMBRIDGE' | 'STATE_BOARD';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SCHOOL_CODE_REGEX = /^[A-Z0-9][A-Z0-9_-]{1,23}$/;

const PLAN_CATALOG_DEFAULTS: Array<{
  code: string;
  name: string;
  annualPriceInr: number;
  maxStudents: number;
  maxStaff: number;
  features: string[];
}> = [
  {
    code: 'STARTER',
    name: 'Starter',
    annualPriceInr: 48000,
    maxStudents: 500,
    maxStaff: 50,
    features: ['admissions', 'academics', 'attendance', 'reports', 'settings'],
  },
  {
    code: 'STANDARD',
    name: 'Standard',
    annualPriceInr: 120000,
    maxStudents: 1500,
    maxStaff: 120,
    features: [
      'admissions',
      'academics',
      'attendance',
      'staff',
      'finance',
      'communication',
      'reports',
      'settings',
    ],
  },
  {
    code: 'PRO',
    name: 'Pro',
    annualPriceInr: 220000,
    maxStudents: 3000,
    maxStaff: 250,
    features: [
      'admissions',
      'academics',
      'attendance',
      'staff',
      'finance',
      'examinations',
      'transport',
      'communication',
      'reports',
      'settings',
    ],
  },
  {
    code: 'ENTERPRISE',
    name: 'Enterprise',
    annualPriceInr: 350000,
    maxStudents: 10000,
    maxStaff: 800,
    features: PLATFORM_MODULE_CATALOG.map((m) => m.key),
  },
  {
    code: 'CUSTOM',
    name: 'Custom',
    annualPriceInr: 0,
    maxStudents: 25000,
    maxStaff: 2000,
    features: PLATFORM_MODULE_CATALOG.map((m) => m.key),
  },
];

function mapUiStatusToEnum(
  statusInput?: string
): 'ACTIVE' | 'PENDING' | 'APPROVED' | 'SUSPENDED' | 'DRAFT' | undefined {
  if (!statusInput) return undefined;
  const upper = statusInput.trim().toUpperCase();
  if (upper === 'ACTIVE') return 'ACTIVE';
  if (upper === 'SUSPENDED') return 'SUSPENDED';
  if (upper === 'APPROVED') return 'APPROVED';
  if (upper === 'DRAFT') return 'DRAFT';
  if (upper === 'PENDING' || upper === 'TRIAL') return 'PENDING';
  return undefined;
}

export function mapBoardToEnum(boardInput?: string): BoardEnum {
  const normalized = (boardInput || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (normalized === 'ICSE' || normalized === 'ISC' || normalized === 'ICSE_ISC') {
    return 'ICSE';
  }
  if (normalized === 'IB') {
    return 'IB';
  }
  if (
    normalized === 'CAMBRIDGE' ||
    normalized === 'CAMBRIDGE_INTERNATIONAL' ||
    normalized === 'CIE'
  ) {
    return 'CAMBRIDGE';
  }
  if (normalized === 'STATE_BOARD' || normalized === 'STATE') {
    return 'STATE_BOARD';
  }
  return 'CBSE';
}

function normalizePlanCode(planInput?: string): string {
  const upper = (planInput || 'PRO').trim().toUpperCase();
  if (['STARTER', 'STANDARD', 'PRO', 'ENTERPRISE', 'CUSTOM'].includes(upper)) {
    return upper;
  }
  if (upper === 'BASIC') return 'STARTER';
  return 'STANDARD';
}

function formatUiPlanName(codeOrName?: string | null): 'Starter' | 'Standard' | 'Enterprise' | 'Custom' {
  const upper = (codeOrName || '').trim().toUpperCase();
  if (upper === 'STARTER' || upper === 'BASIC') return 'Starter';
  if (upper === 'ENTERPRISE') return 'Enterprise';
  if (upper === 'CUSTOM') return 'Custom';
  return 'Standard';
}

function parseSessionDates(academicSession: string): { startDate: Date; endDate: Date } {
  const match = (academicSession || '').match(/(\d{4})\D+(\d{4})/);
  const startYear = match ? Number(match[1]) : new Date().getUTCFullYear();
  const endYear = match ? Number(match[2]) : startYear + 1;
  return {
    startDate: new Date(Date.UTC(startYear, 3, 1, 0, 0, 0, 0)),
    endDate: new Date(Date.UTC(endYear, 2, 31, 23, 59, 59, 999)),
  };
}

function toOptionalPositiveInt(val: unknown, fallback: number): number {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : fallback;
}

@Injectable()
export class SchoolsService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notifications?: EmailNotificationService
  ) {}

  private async syncMissingCatalogModules(client: any) {
    const existing = await client.module.findMany({
      select: { id: true, key: true },
    });
    const existingKeys = new Set(existing.map((m: { key: string }) => m.key));
    const missing = PLATFORM_MODULE_CATALOG.filter(
      (m) => !existingKeys.has(m.key)
    );

    if (missing.length > 0) {
      await client.module.createMany({
        data: missing.map((m) => ({
          key: m.key,
          name: m.name,
          shortCode: m.shortCode,
          category: m.category,
          description: m.description,
          iconName: m.iconName,
          hardwareRequired: m.hardwareRequired || null,
          isActive: true,
        })),
        skipDuplicates: true,
      });
      return client.module.findMany({
        select: { id: true, key: true },
      });
    }

    return existing;
  }

  private async resolveSubscriptionPlan(client: any, planInput?: string) {
    if (!client?.subscriptionPlan?.findMany) {
      return null;
    }

    const existing = await client.subscriptionPlan.findMany({
      select: { id: true, code: true, name: true, annualPriceInr: true },
    });
    const existingCodes = new Set(existing.map((p: { code: string }) => p.code.toUpperCase()));
    const missing = PLAN_CATALOG_DEFAULTS.filter(
      (p) => !existingCodes.has(p.code)
    );

    if (missing.length > 0 && client.subscriptionPlan.createMany) {
      await client.subscriptionPlan.createMany({
        data: missing.map((p) => ({
          code: p.code,
          name: p.name,
          annualPriceInr: p.annualPriceInr,
          maxStudents: p.maxStudents,
          maxStaff: p.maxStaff,
          features: p.features,
          isActive: true,
        })),
        skipDuplicates: true,
      });
    }

    const targetCode = normalizePlanCode(planInput);
    const plan = await client.subscriptionPlan.findFirst?.({
      where: { code: { equals: targetCode, mode: 'insensitive' } },
      select: { id: true, code: true, name: true, annualPriceInr: true },
    });

    return plan || null;
  }

  private serializeTenant(t: any) {
    const enabledModules: string[] = (t.modules || [])
      .filter((tm: any) => tm.isEnabled !== false && tm.module?.key)
      .map((tm: any) => tm.module.key);

    const latestSub = Array.isArray(t.subscriptions) ? t.subscriptions[0] : null;
    const bankAccount = t.bankAccount || null;

    return {
      ...t,
      enabledModules,
      plan: formatUiPlanName(latestSub?.plan?.code || latestSub?.plan?.name),
      planName: latestSub?.plan?.name || null,
      planCode: latestSub?.plan?.code || null,
      contractValueInr:
        latestSub?.contractValue !== undefined ? Number(latestSub.contractValue) : 0,
      paymentStatus: latestSub?.paymentStatus || null,
      subscriptionStartDate: latestSub?.startDate
        ? new Date(latestSub.startDate).toISOString().split('T')[0]
        : null,
      subscriptionEndDate: latestSub?.endDate
        ? new Date(latestSub.endDate).toISOString().split('T')[0]
        : null,
      bankAccount: bankAccount
        ? {
            accountName: bankAccount.accountName,
            bankName: bankAccount.bankName,
            accountNumberMasked: `XXXX${bankAccount.accountNumberLast4}`,
            ifscCode: bankAccount.ifscCode,
            branch: bankAccount.branch,
            upiVpaMasked: bankAccount.upiVpaMasked,
          }
        : null,
    };
  }

  async findAll() {
    try {
      const fetchTenants = async (client: any) => {
        if (typeof client?.$executeRaw === 'function') {
          await client.$executeRaw(
            Prisma.sql`SELECT set_config('app.bypass_rls', 'true', true)`
          );
        }
        return client.tenant.findMany({
          orderBy: { createdAt: 'desc' },
          include: {
            academicSessions: {
              where: { isCurrent: true },
              take: 1,
            },
            branches: {
              where: { isMain: true },
              take: 1,
            },
            hardwareConfig: true,
            bankAccount: {
              select: {
                accountName: true,
                bankName: true,
                accountNumberLast4: true,
                ifscCode: true,
                branch: true,
                upiVpaMasked: true,
              },
            },
            subscriptions: {
              take: 1,
              orderBy: { createdAt: 'desc' },
              include: {
                plan: {
                  select: { code: true, name: true },
                },
              },
            },
            modules: {
              where: { isEnabled: true },
              include: {
                module: {
                  select: { key: true },
                },
              },
            },
            memberships: {
              include: {
                user: {
                  select: {
                    id: true,
                    name: true,
                    email: true,
                  },
                },
              },
            },
          },
        });
      };

      const tenants =
        typeof this.prisma.$transaction === 'function'
          ? await this.prisma.$transaction((tx) => fetchTenants(tx))
          : await fetchTenants(this.prisma);

      const serialized = tenants.map((t: any) => this.serializeTenant(t));

      return {
        success: true,
        count: serialized.length,
        tenants: serialized,
      };
    } catch (error: unknown) {
      console.error('Error in SchoolsService.findAll:', error);
      const msg = error instanceof Error ? error.message : 'Failed to fetch schools';
      throw new InternalServerErrorException(msg);
    }
  }

  async findByTenant(tenantId?: string | null, schoolCode?: string | null) {
    try {
      const whereClause = tenantId
        ? { id: tenantId }
        : schoolCode
        ? { schoolCode: schoolCode.toUpperCase() }
        : null;

      if (!whereClause) {
        return { success: true, count: 0, tenants: [] };
      }

      const fetchTenant = async (client: any) => {
        if (typeof client?.$executeRaw === 'function') {
          if (tenantId) {
            await client.$executeRaw(
              Prisma.sql`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`
            );
          } else {
            await client.$executeRaw(
              Prisma.sql`SELECT set_config('app.bypass_rls', 'true', true)`
            );
          }
        }
        return client.tenant.findFirst({
          where: whereClause,
          include: {
            academicSessions: {
              where: { isCurrent: true },
              take: 1,
            },
            branches: {
              where: { isMain: true },
              take: 1,
            },
            hardwareConfig: true,
            bankAccount: {
              select: {
                accountName: true,
                bankName: true,
                accountNumberLast4: true,
                ifscCode: true,
                branch: true,
                upiVpaMasked: true,
              },
            },
            subscriptions: {
              take: 1,
              orderBy: { createdAt: 'desc' },
              include: {
                plan: {
                  select: { code: true, name: true },
                },
              },
            },
            modules: {
              where: { isEnabled: true },
              include: {
                module: {
                  select: { key: true },
                },
              },
            },
            memberships: {
              include: {
                user: {
                  select: {
                    id: true,
                    name: true,
                    email: true,
                  },
                },
              },
            },
          },
        });
      };

      const tenant =
        typeof this.prisma.$transaction === 'function'
          ? await this.prisma.$transaction((tx) => fetchTenant(tx))
          : await fetchTenant(this.prisma);

      return {
        success: true,
        count: tenant ? 1 : 0,
        tenants: tenant ? [this.serializeTenant(tenant)] : [],
      };
    } catch (error: unknown) {
      console.error('Error in SchoolsService.findByTenant:', error);
      const msg = error instanceof Error ? error.message : 'Failed to fetch school details';
      throw new InternalServerErrorException(msg);
    }
  }

  async create(body: any) {
    const {
      schoolCode,
      name,
      legalName,
      trustSocietyName,
      regNumber,
      board = 'CBSE',
      affiliationNumber,
      affiliationNo,
      udiseNumber,
      schoolCategory = 'Co-Educational',
      schoolType = 'Day School',
      mediumOfInstruction = 'English',
      campusAddress,
      landmark,
      villageOrSector,
      city,
      district,
      state,
      postalCode,
      country = 'India',
      latitude,
      longitude,
      totalClassrooms,
      studentCapacity,
      staffCapacity,
      totalBusFleet,
      principalName,
      principalEmail,
      principalPhone,
      chairmanName,
      chairmanContact,
      chiefAccountantName,
      chiefAccountantContact,
      contactEmail,
      contactPhone,
      schoolWebsite,
      logoUrl,
      crestUrl,
      primaryColor = '#051336',
      secondaryColor = '#00BFA6',
      tagline,
      subdomain,
      branding = {},
      plan = 'PRO',
      regType = 'Enterprise Annual Contract',
      academicSession = '2026-2027',
      sessionStartMonth = 'April',
      subscriptionStartDate,
      subscriptionEndDate,
      contractValueInr,
      paymentStatus,
      bankDetails,
      adminUsername,
      adminPasswordPreview,
      enabledModules = [],
      hardwareEntitlements = {},
      sendOnboardingEmail = false,
    } = body;

    const cleanSchoolCode = (schoolCode || '').trim().toUpperCase();
    const cleanName = (name || '').trim();
    const cleanAdminUsername = (adminUsername || principalEmail || '').trim().toLowerCase();
    const cleanPassword = (adminPasswordPreview || '').trim();

    if (!cleanSchoolCode || !cleanName || !cleanAdminUsername || !cleanPassword) {
      throw new BadRequestException(
        'School Code, School Name, Admin Email, and Admin Password are required.'
      );
    }

    if (!SCHOOL_CODE_REGEX.test(cleanSchoolCode)) {
      throw new BadRequestException(
        'School Code must be 2–24 characters using only letters, numbers, hyphens (-), or underscores (_).'
      );
    }

    if (!EMAIL_REGEX.test(cleanAdminUsername)) {
      throw new BadRequestException(
        'Please provide a valid Administrator Email address.'
      );
    }

    if (cleanPassword.length < 8) {
      throw new BadRequestException(
        'Administrator Password must be at least 8 characters long.'
      );
    }

    const masterAdminEmail = (process.env.MASTER_ADMIN_EMAIL || '')
      .trim()
      .toLowerCase();
    if (masterAdminEmail && cleanAdminUsername === masterAdminEmail) {
      throw new ForbiddenException(
        'Platform Super Admin email cannot be registered as a School Admin login.'
      );
    }

    const cleanSubdomain =
      (branding?.subdomain || subdomain || '').trim().toLowerCase() || null;

    // 1. Verify unique School Code & Subdomain in Neon PostgreSQL before provisioning
    const existingTenant = await this.prisma.tenant.findUnique({
      where: { schoolCode: cleanSchoolCode },
    });

    if (existingTenant) {
      throw new ConflictException(
        `School Code "${cleanSchoolCode}" is already registered in the database. Please use a unique school code.`
      );
    }

    if (cleanSubdomain && this.prisma.tenant.findFirst) {
      const existingSubdomain = await this.prisma.tenant.findFirst({
        where: { subdomain: { equals: cleanSubdomain, mode: 'insensitive' } },
        select: { id: true, schoolCode: true },
      });
      if (existingSubdomain) {
        throw new ConflictException(
          `Portal subdomain "${cleanSubdomain}" is already assigned to school "${existingSubdomain.schoolCode}".`
        );
      }
    }

    const cleanAffiliationNo = (affiliationNumber || affiliationNo || '').trim() || null;
    const cleanLogoUrl =
      typeof (branding?.logoUrl || logoUrl) === 'string' &&
      (branding?.logoUrl || logoUrl).trim() &&
      !(branding?.logoUrl || logoUrl).trim().startsWith('data:')
        ? (branding?.logoUrl || logoUrl).trim()
        : null;

    const hasBankInput =
      Boolean(bankDetails) &&
      (Boolean(bankDetails.accountNumber?.trim()) ||
        Boolean(bankDetails.upiVpa?.trim()) ||
        (Boolean(bankDetails.bankName?.trim()) &&
          Boolean(bankDetails.ifscCode?.trim())));

    const cleanAccountNumber = (bankDetails?.accountNumber || '').trim();
    const cleanUpiVpa = (bankDetails?.upiVpa || '').trim();
    const encryptedAccountNumber = cleanAccountNumber
      ? encryptSensitiveValue(cleanAccountNumber)
      : '';
    const encryptedUpiVpa = cleanUpiVpa
      ? encryptSensitiveValue(cleanUpiVpa)
      : null;

    const normalizedModuleKeys = Array.from(
      new Set(
        (Array.isArray(enabledModules) ? enabledModules : [])
          .map((m) => String(m || '').trim().toLowerCase())
          .filter(Boolean)
      )
    );

    const hashedPassword = await bcrypt.hash(cleanPassword, 10);
    const mappedBoard = mapBoardToEnum(board);
    const { startDate: sessionStart, endDate: sessionEnd } =
      parseSessionDates(academicSession);

    const subStart = subscriptionStartDate
      ? new Date(`${subscriptionStartDate}T00:00:00.000Z`)
      : sessionStart;
    const subEnd = subscriptionEndDate
      ? new Date(`${subscriptionEndDate}T23:59:59.999Z`)
      : sessionEnd;

    const cleanContactEmail = (contactEmail || cleanAdminUsername).trim().toLowerCase();
    const cleanPrincipalEmail = (principalEmail || cleanAdminUsername).trim().toLowerCase();
    const cleanContactPhone = (contactPhone || principalPhone || '').trim();
    const cleanPrincipalPhone = (principalPhone || contactPhone || '').trim();
    const cleanCity = (city || 'New Delhi').trim();
    const cleanState = (state || 'Delhi').trim();
    const cleanPostalCode = (postalCode || '110001').trim();
    const cleanCampusAddress = (campusAddress || 'Main Campus').trim();

    // 2. Atomic transaction across Neon DB + Dedicated Per-School Table Creation
    let result: {
      tenant: any;
      user: any;
      membership: any;
      enabledModules: string[];
      dedicatedTableName: string;
      subscription: any;
    };

    try {
      // Pre-ensure RLS vault, module catalog, and plan catalog before opening the interactive transaction
      await ensureVaultRowLevelSecurity(this.prisma).catch(() => undefined);
      const allModules = await this.syncMissingCatalogModules(this.prisma);
      const resolvedPlan = await this.resolveSubscriptionPlan(this.prisma, plan);

      result = await this.prisma.$transaction(
        async (tx) => {
          if (typeof (tx as any).$executeRaw === 'function') {
            await (tx as any).$executeRaw(
              Prisma.sql`SELECT set_config('app.bypass_rls', 'true', true)`
            );
          }

          // Reject reusing an existing user's email silently so another school's password is never overwritten
          const existingUser = await tx.user.findUnique({
            where: { email: cleanAdminUsername },
            select: { id: true, email: true },
          });
          if (existingUser) {
            throw new ConflictException(
              `Administrator email "${cleanAdminUsername}" is already registered. Please provide a unique administrator email for this school.`
            );
          }

          const moduleIdByKey = new Map<string, string>(
            allModules.map((m: { id: string; key: string }) => [m.key, m.id])
          );

          const dedicated = await provisionDedicatedSchoolTable(
            tx,
            cleanName,
            cleanSchoolCode
          );

        const tenant = await tx.tenant.create({
          data: {
            schoolCode: cleanSchoolCode,
            name: cleanName,
            legalName: (legalName || cleanName).trim(),
            trustSocietyName: trustSocietyName?.trim() || null,
            regNumber: regNumber?.trim() || null,
            affiliationBoard: mappedBoard,
            affiliationNo: cleanAffiliationNo,
            udiseNumber: udiseNumber?.trim() || null,
            schoolCategory: String(schoolCategory || 'Co-Educational').trim(),
            schoolType: String(schoolType || 'Day School').trim(),
            mediumOfInstruction: String(mediumOfInstruction || 'English').trim(),
            status: 'ACTIVE',
            principalName: principalName?.trim() || 'Principal',
            principalEmail: cleanPrincipalEmail,
            principalPhone: cleanPrincipalPhone || null,
            chairmanName: chairmanName?.trim() || null,
            chairmanContact: chairmanContact?.trim() || null,
            chiefAccountantName: chiefAccountantName?.trim() || null,
            chiefAccountantContact: chiefAccountantContact?.trim() || null,
            contactEmail: cleanContactEmail,
            contactPhone: cleanContactPhone,
            schoolWebsite: schoolWebsite?.trim() || null,
            campusAddress: cleanCampusAddress,
            landmark: landmark?.trim() || null,
            villageOrSector: villageOrSector?.trim() || null,
            city: cleanCity,
            district: district?.trim() || null,
            state: cleanState,
            postalCode: cleanPostalCode,
            country: (country || 'India').trim(),
            latitude: latitude?.trim() || null,
            longitude: longitude?.trim() || null,
            totalClassrooms: toOptionalPositiveInt(totalClassrooms, 30),
            studentCapacity: toOptionalPositiveInt(studentCapacity, 1000),
            staffCapacity: toOptionalPositiveInt(staffCapacity, 100),
            totalBusFleet: toOptionalPositiveInt(totalBusFleet, 0),
            sessionStartMonth: String(sessionStartMonth || 'April').trim(),
            regType: String(regType || 'Enterprise Annual Contract').trim(),
            logoUrl: cleanLogoUrl,
            crestUrl: branding?.crestUrl || crestUrl || null,
            primaryColor: branding?.primaryColor || primaryColor,
            secondaryColor: branding?.secondaryColor || secondaryColor,
            tagline: (branding?.tagline || tagline || '').trim() || null,
            subdomain: cleanSubdomain,
            dedicatedTableName: dedicated.qualifiedName,
            isDemo: false,
            branches: {
              create: {
                name: 'Main Senior Campus',
                code: 'MAIN',
                isMain: true,
                address: cleanCampusAddress,
                city: cleanCity,
              },
            },
            academicSessions: {
              create: {
                name: academicSession.trim(),
                startDate: sessionStart,
                endDate: sessionEnd,
                isCurrent: true,
              },
            },
            hardwareConfig: {
              create: {
                posiflowScannerEnabled: Boolean(
                  hardwareEntitlements.posiflowScannerEnabled
                ),
                realtimeFaceEnabled: Boolean(
                  hardwareEntitlements.realtimeBiometricsEnabled
                ),
                realtimeTerminalSerial:
                  hardwareEntitlements.realtimeTerminalSerial?.trim() || null,
                rfidGateBoomBarrier: Boolean(
                  hardwareEntitlements.rfidGateBoomBarrier
                ),
                gpsTrackingEnabled:
                  hardwareEntitlements.gpsTrackingEnabled !== undefined
                    ? Boolean(hardwareEntitlements.gpsTrackingEnabled)
                    : true,
              },
            },
          },
        });

        // Authorize tenant RLS context in this transaction
        if (typeof (tx as any).$executeRaw === 'function') {
          await (tx as any).$executeRaw(
            Prisma.sql`SELECT set_config('app.current_tenant_id', ${tenant.id}, true)`
          );
        }

        // Persist AES-256-GCM encrypted bank vault if provided
        if (hasBankInput && (tx as any).tenantBankAccount?.create) {
          await (tx as any).tenantBankAccount.create({
            data: {
              tenantId: tenant.id,
              accountName: (bankDetails.accountName || `${cleanName} Fee Account`).trim(),
              bankName: (bankDetails.bankName || '').trim(),
              accountNumberEncrypted: encryptedAccountNumber || encryptSensitiveValue('PENDING'),
              accountNumberLast4: cleanAccountNumber
                ? cleanAccountNumber.slice(-4)
                : '0000',
              ifscCode: (bankDetails.ifscCode || '').trim().toUpperCase(),
              branch: bankDetails.branch?.trim() || null,
              upiVpaEncrypted: encryptedUpiVpa,
              upiVpaMasked: cleanUpiVpa ? maskUpiVpa(cleanUpiVpa) : null,
            },
          });
        }

        // Persist real Subscription tier row
        let subscription: any = null;
        if (resolvedPlan && (tx as any).tenantSubscription?.create) {
          const parsedContract = Number(contractValueInr);
          const effectiveContract =
            Number.isFinite(parsedContract) && parsedContract >= 0
              ? parsedContract
              : Number(resolvedPlan.annualPriceInr || 0);
          const allowedPaymentStatuses = ['PAID', 'PENDING', 'OVERDUE'];
          const requestedPay = String(paymentStatus || 'PENDING').trim().toUpperCase();
          const finalPaymentStatus = allowedPaymentStatuses.includes(requestedPay)
            ? requestedPay
            : 'PENDING';

          subscription = await (tx as any).tenantSubscription.create({
            data: {
              tenantId: tenant.id,
              planId: resolvedPlan.id,
              startDate: subStart,
              endDate: subEnd,
              contractValue: effectiveContract,
              billingCycle: 'ANNUAL',
              paymentStatus: finalPaymentStatus,
            },
          });
        }

        const matchedModuleIds = normalizedModuleKeys
          .map((k) => ({ key: k, moduleId: moduleIdByKey.get(k) }))
          .filter((x): x is { key: string; moduleId: string } => Boolean(x.moduleId));

        if (matchedModuleIds.length > 0) {
          await tx.tenantModule.createMany({
            data: matchedModuleIds.map((m) => ({
              tenantId: tenant.id,
              moduleId: m.moduleId,
              isEnabled: true,
              allocatedBy: 'Platform Super Admin',
            })),
            skipDuplicates: true,
          });
        }

        const user = await tx.user.create({
          data: {
            name: principalName?.trim() || 'Principal & Administrator',
            email: cleanAdminUsername,
            emailVerified: true,
            image: cleanLogoUrl,
            accounts: {
              create: {
                providerId: 'credential',
                accountId: cleanAdminUsername,
                password: hashedPassword,
              },
            },
          },
        });

        const membership = await tx.tenantMembership.create({
          data: {
            userId: user.id,
            tenantId: tenant.id,
            role: 'PRINCIPAL',
            designation: 'Principal & Head of School',
            isActive: true,
          },
        });

        const enabledModuleKeys = matchedModuleIds.map((m) => m.key);

        // Write isolated complete profile snapshot into the school's own dedicated PostgreSQL table
        await upsertDedicatedSchoolRecords(tx, dedicated.qualifiedName, tenant.id, [
          {
            category: 'IDENTITY',
            key: 'core',
            payload: {
              schoolCode: cleanSchoolCode,
              name: cleanName,
              legalName: (legalName || cleanName).trim(),
              trustSocietyName: trustSocietyName?.trim() || null,
              regNumber: regNumber?.trim() || null,
              board: mappedBoard,
              affiliationNo: cleanAffiliationNo,
              udiseNumber: udiseNumber?.trim() || null,
              schoolCategory,
              schoolType,
              mediumOfInstruction,
            },
          },
          {
            category: 'CAMPUS_CAPACITY',
            key: 'main',
            payload: {
              campusAddress: cleanCampusAddress,
              landmark: landmark?.trim() || null,
              villageOrSector: villageOrSector?.trim() || null,
              city: cleanCity,
              district: district?.trim() || null,
              state: cleanState,
              postalCode: cleanPostalCode,
              country: (country || 'India').trim(),
              latitude: latitude?.trim() || null,
              longitude: longitude?.trim() || null,
              totalClassrooms: toOptionalPositiveInt(totalClassrooms, 30),
              studentCapacity: toOptionalPositiveInt(studentCapacity, 1000),
              staffCapacity: toOptionalPositiveInt(staffCapacity, 100),
              totalBusFleet: toOptionalPositiveInt(totalBusFleet, 0),
            },
          },
          {
            category: 'STAKEHOLDERS',
            key: 'leadership',
            payload: {
              principalName: principalName?.trim() || 'Principal',
              principalEmail: cleanPrincipalEmail,
              principalPhone: cleanPrincipalPhone || null,
              chairmanName: chairmanName?.trim() || null,
              chairmanContact: chairmanContact?.trim() || null,
              chiefAccountantName: chiefAccountantName?.trim() || null,
              chiefAccountantContact: chiefAccountantContact?.trim() || null,
              contactEmail: cleanContactEmail,
              contactPhone: cleanContactPhone,
              schoolWebsite: schoolWebsite?.trim() || null,
            },
          },
          {
            category: 'BRANDING',
            key: 'theme',
            payload: {
              logoUrl: cleanLogoUrl,
              crestUrl: branding?.crestUrl || crestUrl || null,
              primaryColor: branding?.primaryColor || primaryColor,
              secondaryColor: branding?.secondaryColor || secondaryColor,
              tagline: (branding?.tagline || tagline || '').trim() || null,
              subdomain: cleanSubdomain,
            },
          },
          {
            category: 'HARDWARE',
            key: 'devices',
            payload: {
              posiflowScannerEnabled: Boolean(hardwareEntitlements.posiflowScannerEnabled),
              realtimeBiometricsEnabled: Boolean(hardwareEntitlements.realtimeBiometricsEnabled),
              realtimeTerminalSerial: hardwareEntitlements.realtimeTerminalSerial?.trim() || null,
              rfidGateBoomBarrier: Boolean(hardwareEntitlements.rfidGateBoomBarrier),
              gpsTrackingEnabled:
                hardwareEntitlements.gpsTrackingEnabled !== undefined
                  ? Boolean(hardwareEntitlements.gpsTrackingEnabled)
                  : true,
            },
          },
          {
            category: 'SUBSCRIPTION',
            key: 'contract',
            payload: {
              plan: resolvedPlan?.name || formatUiPlanName(plan),
              planCode: resolvedPlan?.code || normalizePlanCode(plan),
              regType,
              academicSession: academicSession.trim(),
              sessionStartMonth,
              contractValueInr: subscription ? Number(subscription.contractValue) : 0,
              paymentStatus: subscription?.paymentStatus || 'PENDING',
              startDate: subStart.toISOString(),
              endDate: subEnd.toISOString(),
            },
          },
          {
            category: 'MODULES',
            key: 'enabled',
            payload: {
              enabledModules: enabledModuleKeys,
              updatedAt: new Date().toISOString(),
            },
          },
          ...(hasBankInput
            ? [
                {
                  category: 'BANK_VAULT',
                  key: 'primary',
                  payload: {
                    accountName: (bankDetails.accountName || `${cleanName} Fee Account`).trim(),
                    bankName: (bankDetails.bankName || '').trim(),
                    accountNumberEncrypted: encryptedAccountNumber,
                    accountNumberMasked: maskAccountNumber(cleanAccountNumber),
                    ifscCode: (bankDetails.ifscCode || '').trim().toUpperCase(),
                    branch: bankDetails.branch?.trim() || null,
                    upiVpaEncrypted: encryptedUpiVpa,
                    upiVpaMasked: cleanUpiVpa ? maskUpiVpa(cleanUpiVpa) : null,
                  },
                },
              ]
            : []),
        ]);

        await tx.auditLog.create({
          data: {
            tenantId: tenant.id,
            userId: user.id,
            action: 'TENANT_ONBOARDED',
            resource: 'Tenant',
            details: {
              schoolCode: tenant.schoolCode,
              name: tenant.name,
              board: mappedBoard,
              plan: resolvedPlan?.code || normalizePlanCode(plan),
              dedicatedTableName: dedicated.qualifiedName,
              enabledModules: enabledModuleKeys,
            },
          },
        });

          return {
            tenant,
            user,
            membership,
            enabledModules: enabledModuleKeys,
            dedicatedTableName: dedicated.qualifiedName,
            subscription,
          };
        },
        { maxWait: 10000, timeout: 30000 }
      );
    } catch (txErr: unknown) {
      if (
        txErr instanceof ConflictException ||
        txErr instanceof BadRequestException ||
        txErr instanceof ForbiddenException
      ) {
        throw txErr;
      }
      console.error('SchoolsService transaction error:', txErr);
      const msg = txErr instanceof Error ? txErr.message : 'Database transaction failed';
      throw new InternalServerErrorException(msg);
    }

    const appBaseUrl = (
      process.env.NEXT_PUBLIC_APP_URL || 'https://schooliqcrm.anvayrobo.com'
    ).replace(/\/+$/, '');
    const loginUrl = `${appBaseUrl}/portal/${encodeURIComponent(cleanSchoolCode)}`;

    let emailDispatch: {
      attempted: boolean;
      success: boolean;
      messageId?: string;
      error?: string;
    } = { attempted: false, success: false };

    if (sendOnboardingEmail) {
      const resendApiKey = process.env.RESEND_API_KEY;
      if (!resendApiKey) {
        emailDispatch = {
          attempted: true,
          success: false,
          error: 'RESEND_API_KEY is not configured on backend.',
        };
      } else {
        emailDispatch.attempted = true;
        try {
          const fromEmail =
            process.env.RESEND_FROM_EMAIL ||
            'ANVAYROBO SchoolIQ <onboarding@schooliqcrm.anvayrobo.com>';

          const htmlContent = generateOnboardingHtmlEmail({
            schoolName: cleanName,
            schoolCode: cleanSchoolCode,
            principalName: principalName || 'Principal',
            adminUsername: cleanAdminUsername,
            adminPasswordPreview: cleanPassword,
            plan: formatUiPlanName(plan),
            enabledModules: result.enabledModules,
            contactEmail: cleanAdminUsername,
            loginUrl,
          });

          const resendRes = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${resendApiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: fromEmail,
              to: [cleanAdminUsername],
              subject: `Official SchoolIQ Credentials & Workspace Access - ${cleanName}`,
              html: htmlContent,
              reply_to: 'support@anvayrobo.com',
            }),
          });

          const resendData: any = await resendRes.json().catch(() => ({}));
          if (resendRes.ok) {
            emailDispatch = {
              attempted: true,
              success: true,
              messageId: resendData?.id,
            };
          } else {
            emailDispatch = {
              attempted: true,
              success: false,
              error: resendData?.message || `Resend returned HTTP ${resendRes.status}`,
            };
          }
        } catch (emailErr: unknown) {
          emailDispatch = {
            attempted: true,
            success: false,
            error: emailErr instanceof Error ? emailErr.message : 'Resend network error',
          };
        }
      }
    }

    void this.notifications?.emit({
      eventKey: 'SCHOOL_ONBOARDED',
      tenantId: result.tenant.id,
      idempotencyKey: `SCHOOL_ONBOARDED:${result.tenant.id}`,
      title: `New School Onboarded: ${cleanName} (${cleanSchoolCode})`,
      summary: `${cleanName} has been provisioned with plan "${formatUiPlanName(result.subscription?.plan?.code || plan)}" and ${result.enabledModules.length} enabled module(s).`,
      audiences: ['PLATFORM_ADMIN', 'SCHOOL_ADMIN'],
      highlights: [
        {
          label: 'Activated Modules',
          tone: 'info',
          items: result.enabledModules.map((k: string) => {
            const meta = PLATFORM_MODULE_CATALOG.find((m) => m.key === k);
            return meta ? meta.name : k.toUpperCase();
          }),
        },
      ],
      details: [
        { label: 'School Code', value: cleanSchoolCode },
        { label: 'Subscription Plan', value: formatUiPlanName(result.subscription?.plan?.code || plan) },
        { label: 'Administrator Email', value: result.user.email },
        { label: 'Portal Login URL', value: loginUrl },
      ],
      ctaLabel: 'Open School Directory',
      ctaPath: '/master-admin/schools',
    });

    return {
      success: true,
      message: `School "${cleanName}" (${cleanSchoolCode}) registered and isolated in table ${result.dedicatedTableName}.`,
      loginUrl,
      dedicatedTableName: result.dedicatedTableName,
      emailDispatch,
      tenant: {
        ...result.tenant,
        enabledModules: result.enabledModules,
        plan: formatUiPlanName(result.subscription?.plan?.code || plan),
        dedicatedTableName: result.dedicatedTableName,
      },
      user: {
        id: result.user.id,
        email: result.user.email,
        name: result.user.name,
      },
    };
  }

  async updateModules(
    tenantId: string,
    enabledModules: string[],
    actor?: JwtPayload
  ) {
    const existing = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        modules: {
          where: { isEnabled: true },
          include: { module: { select: { key: true } } },
        },
      },
    });
    if (!existing) {
      throw new NotFoundException('School tenant not found.');
    }

    const previousKeys = (existing.modules || [])
      .map((tm: any) => tm.module?.key)
      .filter((k: unknown): k is string => typeof k === 'string')
      .map((k) => k.toLowerCase());
    const previousSet = new Set(previousKeys);

    const normalizedKeys = Array.from(
      new Set(
        (Array.isArray(enabledModules) ? enabledModules : [])
          .map((m) => String(m || '').trim().toLowerCase())
          .filter(Boolean)
      )
    );

    const updatedKeys = await this.prisma.$transaction(async (tx) => {
      const allModules = await this.syncMissingCatalogModules(tx);
      const moduleIdByKey = new Map<string, string>(
        allModules.map((m: { id: string; key: string }) => [m.key, m.id])
      );

      await tx.tenantModule.deleteMany({
        where: { tenantId },
      });

      const matched = normalizedKeys
        .map((k) => ({ key: k, moduleId: moduleIdByKey.get(k) }))
        .filter((x): x is { key: string; moduleId: string } => Boolean(x.moduleId));

      if (matched.length > 0) {
        await tx.tenantModule.createMany({
          data: matched.map((m) => ({
            tenantId,
            moduleId: m.moduleId,
            isEnabled: true,
            allocatedBy: actor?.name || actor?.email || 'Platform Super Admin',
          })),
          skipDuplicates: true,
        });
      }

      const keys = matched.map((m) => m.key);
      const targetTable =
        existing.dedicatedTableName ||
        formatQualifiedSchoolTable(
          (await provisionDedicatedSchoolTable(tx, existing.name || existing.schoolCode, existing.schoolCode)).tableName
        );

      await upsertDedicatedSchoolRecords(tx, targetTable, tenantId, [
        {
          category: 'MODULES',
          key: 'enabled',
          payload: {
            enabledModules: keys,
            updatedAt: new Date().toISOString(),
          },
        },
      ]);

      await tx.auditLog.create({
        data: {
          tenantId,
          userId: actor?.userType === 'SCHOOL_USER' ? actor.sub : null,
          action: 'TENANT_MODULES_UPDATED',
          resource: 'TenantModule',
          details: {
            schoolCode: existing.schoolCode,
            enabledModules: keys,
          },
        },
      });

      return keys;
    });

    const updatedSet = new Set(updatedKeys);
    const addedKeys = updatedKeys.filter((k) => !previousSet.has(k));
    const removedKeys = previousKeys.filter((k) => !updatedSet.has(k));

    if (addedKeys.length > 0 || removedKeys.length > 0) {
      const labelFor = (key: string) => {
        const meta = PLATFORM_MODULE_CATALOG.find((m) => m.key === key);
        return meta ? `${meta.name} (${meta.shortCode})` : key.toUpperCase();
      };

      void this.notifications?.emit({
        eventKey: 'MODULE_ALLOCATION_CHANGED',
        tenantId,
        idempotencyKey: `MODULE_ALLOC:${tenantId}:${updatedKeys.slice().sort().join(',')}:${Date.now()}`,
        title: `Module Allocation Updated for ${existing.name}`,
        summary: `Module entitlements were updated for ${existing.name} (${existing.schoolCode}): ${addedKeys.length} added/activated, ${removedKeys.length} deactivated/removed.`,
        actorUserId: actor?.sub || null,
        actorEmail: actor?.email || 'Platform Super Admin',
        actorName: actor?.name || 'Platform Super Admin',
        audiences: ['PLATFORM_ADMIN', 'SCHOOL_ADMIN'],
        highlights: [
          {
            label: 'Added / Activated Modules',
            tone: 'success',
            items: addedKeys.map(labelFor),
          },
          {
            label: 'Deactivated / Removed Modules',
            tone: 'danger',
            items: removedKeys.map(labelFor),
          },
          {
            label: 'Total Currently Enabled Modules',
            tone: 'info',
            items:
              updatedKeys.length > 0
                ? updatedKeys.map(labelFor)
                : ['No Active Modules'],
          },
        ],
        details: [
          { label: 'Added Modules', value: addedKeys.length > 0 ? addedKeys.map(labelFor).join(', ') : 'None' },
          { label: 'Removed Modules', value: removedKeys.length > 0 ? removedKeys.map(labelFor).join(', ') : 'None' },
          { label: 'Total Enabled', value: String(updatedKeys.length) },
        ],
        ctaLabel: 'Review Module Entitlements',
        ctaPath: '/master-admin/allocation',
      });
    }

    return {
      success: true,
      tenantId,
      enabledModules: updatedKeys,
    };
  }

  async updateSchool(tenantId: string, body: any, actor?: JwtPayload) {
    const existing = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    });
    if (!existing) {
      throw new NotFoundException('School tenant not found.');
    }

    const mappedStatus = mapUiStatusToEnum(body?.status);
    const cleanSubdomain =
      body?.subdomain !== undefined
        ? typeof body.subdomain === 'string'
          ? body.subdomain.trim().toLowerCase() || null
          : null
        : undefined;

    if (cleanSubdomain && this.prisma.tenant.findFirst) {
      const clash = await this.prisma.tenant.findFirst({
        where: {
          subdomain: { equals: cleanSubdomain, mode: 'insensitive' },
          NOT: { id: tenantId },
        },
        select: { schoolCode: true },
      });
      if (clash) {
        throw new ConflictException(
          `Portal subdomain "${cleanSubdomain}" is already assigned to school "${clash.schoolCode}".`
        );
      }
    }

    const updated = await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        ...(mappedStatus ? { status: mappedStatus } : {}),
        ...(typeof body?.name === 'string' && body.name.trim()
          ? { name: body.name.trim() }
          : {}),
        ...(typeof body?.city === 'string' && body.city.trim()
          ? { city: body.city.trim() }
          : {}),
        ...(typeof body?.state === 'string' && body.state.trim()
          ? { state: body.state.trim() }
          : {}),
        ...(body?.logoUrl !== undefined &&
        !(typeof body.logoUrl === 'string' && body.logoUrl.startsWith('data:'))
          ? { logoUrl: body.logoUrl || null }
          : {}),
        ...(body?.crestUrl !== undefined ? { crestUrl: body.crestUrl || null } : {}),
        ...(typeof body?.primaryColor === 'string' && body.primaryColor.trim()
          ? { primaryColor: body.primaryColor.trim() }
          : {}),
        ...(typeof body?.secondaryColor === 'string' && body.secondaryColor.trim()
          ? { secondaryColor: body.secondaryColor.trim() }
          : {}),
        ...(body?.tagline !== undefined
          ? { tagline: typeof body.tagline === 'string' ? body.tagline.trim() || null : null }
          : {}),
        ...(body?.systemSettings && typeof body.systemSettings === 'object'
          ? {
              systemSettings: {
                ...(existing.systemSettings && typeof existing.systemSettings === 'object'
                  ? (existing.systemSettings as Record<string, any>)
                  : {}),
                ...(body.systemSettings as Record<string, any>),
              },
            }
          : {}),
        ...(cleanSubdomain !== undefined ? { subdomain: cleanSubdomain } : {}),
      },
      include: {
        modules: {
          where: { isEnabled: true },
          include: { module: { select: { key: true } } },
        },
        subscriptions: {
          take: 1,
          orderBy: { createdAt: 'desc' },
          include: { plan: { select: { code: true, name: true } } },
        },
      },
    });

    if (existing.dedicatedTableName && typeof this.prisma.$transaction === 'function') {
      await this.prisma.$transaction(async (tx) => {
        await upsertDedicatedSchoolRecords(tx, existing.dedicatedTableName!, tenantId, [
          {
            category: 'BRANDING',
            key: 'theme',
            payload: {
              logoUrl: updated.logoUrl,
              crestUrl: updated.crestUrl,
              primaryColor: updated.primaryColor,
              secondaryColor: updated.secondaryColor,
              tagline: updated.tagline,
              subdomain: updated.subdomain,
            },
          },
        ]);
      });
    }

    await this.prisma.auditLog.create({
      data: {
        tenantId,
        userId: actor?.userType === 'SCHOOL_USER' ? actor.sub : null,
        action: 'TENANT_UPDATED',
        resource: 'Tenant',
        details: {
          schoolCode: existing.schoolCode,
          status: updated.status,
          primaryColor: updated.primaryColor,
          secondaryColor: updated.secondaryColor,
        },
      },
    });

    const statusChanged = Boolean(mappedStatus && mappedStatus !== existing.status);
    void this.notifications?.emit({
      eventKey: statusChanged ? 'SCHOOL_STATUS_CHANGED' : 'SCHOOL_PROFILE_UPDATED',
      tenantId,
      idempotencyKey: `SCHOOL_UPDATE:${tenantId}:${updated.status}:${Date.now()}`,
      title: statusChanged
        ? `School Account Status Changed to ${updated.status}`
        : `School Profile & Configuration Updated`,
      summary: statusChanged
        ? `School "${updated.name}" (${updated.schoolCode}) status transitioned from ${existing.status} to ${updated.status}.`
        : `Profile, branding, or portal configuration settings were updated for ${updated.name}.`,
      actorUserId: actor?.sub || null,
      actorEmail: actor?.email || 'Platform Super Admin',
      actorName: actor?.name || 'Platform Super Admin',
      audiences: ['PLATFORM_ADMIN', 'SCHOOL_ADMIN'],
      details: [
        { label: 'Current Status', value: updated.status },
        { label: 'City / State', value: `${updated.city}, ${updated.state}` },
        ...(updated.subdomain ? [{ label: 'Portal Subdomain', value: updated.subdomain }] : []),
      ],
      ctaLabel: 'Open School Profile',
      ctaPath: '/settings/school-profile',
    });

    return {
      success: true,
      tenant: this.serializeTenant(updated),
    };
  }
}
