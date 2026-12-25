import crypto from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { RoleScope } from '@prisma/client';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { PLATFORM_MODULE_CATALOG } from '../common/moduleCatalog.js';
import { EmailNotificationService } from '../notifications/email-notification.service.js';
import { MASTER_BIRTHDAY_CATALOG } from '../birthday/birthday-master-catalog.js';
import {
  ALL_BIRTHDAY_SUBMODULE_KEYS,
  BIRTHDAY_SUBMODULES,
} from '../birthday/birthday-access.util.js';
import {
  renderBirthdayCardPng,
  resolveImageToDataUri,
} from '../birthday/birthday-card-renderer.util.js';

const PLAN_COLOR_MAP: Record<string, string> = {
  ENTERPRISE: '#8B5CF6',
  PRO: '#0084FF',
  STARTER: '#10B981',
  BASIC: '#10B981',
  FREE: '#94A3B8',
};

const BOARD_COLORS: Record<string, string> = {
  CBSE: '#2563EB',
  ICSE: '#00BFA6',
  IB: '#6366F1',
  CAMBRIDGE: '#8B5CF6',
  STATE_BOARD: '#F59E0B',
};

@Injectable()
export class MasterAdminService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notifications?: EmailNotificationService
  ) {}

  private async ensureCatalogModules() {
    const existing = await this.prisma.module.findMany({
      select: { id: true, key: true },
    });
    const existingKeys = new Set(existing.map((m) => m.key));
    const missing = PLATFORM_MODULE_CATALOG.filter(
      (m) => !existingKeys.has(m.key)
    );
    if (missing.length > 0) {
      await this.prisma.module.createMany({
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
    }
  }

  private buildMonthBuckets(monthsBack = 6): Array<{
    key: string;
    label: string;
    endDate: Date;
  }> {
    const now = new Date();
    const result: Array<{ key: string; label: string; endDate: Date }> = [];
    for (let i = monthsBack - 1; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const endOfMonth = new Date(
        Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0, 23, 59, 59, 999)
      );
      const label = d.toLocaleDateString('en-US', {
        month: 'short',
        timeZone: 'UTC',
      });
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      result.push({ key, label, endDate: endOfMonth });
    }
    return result;
  }

  async getOverview() {
    await this.ensureCatalogModules();
    const now = new Date();
    const buckets = this.buildMonthBuckets(6);
    const earliestBucketStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1)
    );

    const [
      totalSchools,
      activeSchools,
      activeModules,
      totalUsers,
      activeSubscriptions,
      openTicketsCount,
      paidSubscriptionAgg,
      plans,
      subscriptionsByPlan,
      recentTenants,
      modules,
      recentAuditRows,
      tenantDates,
      userDates,
      moduleDates,
    ] = await Promise.all([
      this.prisma.tenant.count(),
      this.prisma.tenant.count({ where: { status: 'ACTIVE' } }),
      this.prisma.module.count({ where: { isActive: true } }),
      this.prisma.user.count(),
      this.prisma.tenantSubscription.count({
        where: { endDate: { gte: now } },
      }),
      this.prisma.supportTicket.count({
        where: { status: { in: ['OPEN', 'IN_PROGRESS'] } },
      }),
      this.prisma.tenantSubscription.aggregate({
        where: { paymentStatus: 'PAID' },
        _sum: { contractValue: true },
        _count: { _all: true },
      }),
      this.prisma.subscriptionPlan.findMany({
        orderBy: { annualPriceInr: 'asc' },
        select: { id: true, name: true, code: true },
      }),
      this.prisma.tenantSubscription.groupBy({
        by: ['planId'],
        _count: { _all: true },
      }),
      this.prisma.tenant.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          schoolCode: true,
          name: true,
          city: true,
          state: true,
          status: true,
          logoUrl: true,
          createdAt: true,
          _count: { select: { modules: true } },
          subscriptions: {
            take: 1,
            orderBy: { createdAt: 'desc' },
            select: {
              plan: { select: { name: true, code: true } },
            },
          },
        },
      }),
      this.prisma.module.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          key: true,
          name: true,
          shortCode: true,
          iconName: true,
          versions: {
            take: 1,
            orderBy: { releasedAt: 'desc' },
            select: { version: true },
          },
          _count: {
            select: {
              tenantModules: { where: { isEnabled: true } },
            },
          },
        },
      }),
      this.prisma.auditLog.findMany({
        take: 8,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          action: true,
          resource: true,
          details: true,
          createdAt: true,
          tenant: { select: { name: true, schoolCode: true } },
          user: { select: { name: true, email: true } },
        },
      }),
      this.prisma.tenant.findMany({
        where: { createdAt: { gte: earliestBucketStart } },
        select: { createdAt: true },
      }),
      this.prisma.user.findMany({
        where: { createdAt: { gte: earliestBucketStart } },
        select: { createdAt: true },
      }),
      this.prisma.tenantModule.findMany({
        where: { allocatedAt: { gte: earliestBucketStart }, isEnabled: true },
        select: { allocatedAt: true },
      }),
    ]);

    const subCountMap = new Map(
      subscriptionsByPlan.map((g) => [g.planId, g._count._all])
    );
    const totalSubCount = subscriptionsByPlan.reduce(
      (sum, g) => sum + g._count._all,
      0
    );

    const schoolsByPlan = plans.map((plan) => {
      const count = subCountMap.get(plan.id) || 0;
      const pct =
        totalSubCount > 0 ? ((count / totalSubCount) * 100).toFixed(1) : '0.0';
      return {
        code: plan.code,
        name: plan.name,
        count,
        percentage: `${pct}%`,
        color: PLAN_COLOR_MAP[plan.code.toUpperCase()] || '#0084FF',
      };
    });

    const baselineTenants = totalSchools - tenantDates.length;
    const baselineUsers = totalUsers - userDates.length;
    const monthlyUsage = buckets.map((bucket) => {
      const monthSchools = tenantDates.filter(
        (t) => t.createdAt <= bucket.endDate
      ).length;
      const monthUsers = userDates.filter(
        (u) => u.createdAt <= bucket.endDate
      ).length;
      const monthModules = moduleDates.filter(
        (m) => m.allocatedAt <= bucket.endDate
      ).length;
      return {
        month: bucket.label,
        schools: Math.max(0, baselineTenants + monthSchools),
        users: Math.max(0, baselineUsers + monthUsers),
        moduleUsage: monthModules,
      };
    });

    const paidCount = paidSubscriptionAgg._count?._all || 0;

    return {
      success: true,
      generatedAt: now.toISOString(),
      kpis: {
        totalSchools,
        activeSchools,
        activeModules,
        totalUsers,
        activeSubscriptions,
        openTicketsCount,
        revenue: {
          hasRecordedPayments: paidCount > 0,
          recordedRevenueInr:
            paidCount > 0
              ? Number(paidSubscriptionAgg._sum?.contractValue ?? 0)
              : null,
          paidSubscriptionsCount: paidCount,
          note:
            paidCount > 0
              ? 'Sum of recorded PAID tenant subscriptions'
              : 'No payment transactions recorded yet',
        },
      },
      monthlyUsage,
      schoolsByPlan,
      recentSchools: recentTenants.map((t) => ({
        id: t.id,
        schoolCode: t.schoolCode,
        name: t.name,
        city: t.city,
        state: t.state,
        status: t.status,
        logoUrl: t.logoUrl || null,
        modulesCount: t._count.modules,
        planName: t.subscriptions?.[0]?.plan?.name || 'Custom Plan',
        createdAt: t.createdAt,
      })),
      moduleLibrary: modules.map((m) => ({
        id: m.id,
        key: m.key,
        name: m.name,
        shortCode: m.shortCode,
        iconName: m.iconName,
        version: m.versions?.[0]?.version || 'v2.0.0',
        activeTenantsCount: m._count.tenantModules,
      })),
      recentActivities: recentAuditRows.map((a) => ({
        id: a.id,
        action: a.action,
        resource: a.resource,
        details: a.details,
        createdAt: a.createdAt,
        actorName: a.user?.name || 'Platform Super Admin',
        schoolName: a.tenant?.name || 'ANVAYROBO Platform',
        schoolCode: a.tenant?.schoolCode || 'PLATFORM',
      })),
    };
  }

  async getAnalytics() {
    const [totalSchools, boardGroups, modules, tenants, studentCounts] =
      await Promise.all([
        this.prisma.tenant.count(),
        this.prisma.tenant.groupBy({
          by: ['affiliationBoard'],
          _count: { _all: true },
        }),
        this.prisma.module.findMany({
          where: { isActive: true },
          orderBy: { name: 'asc' },
          select: {
            key: true,
            name: true,
            _count: {
              select: { tenantModules: { where: { isEnabled: true } } },
            },
          },
        }),
        this.prisma.tenant.findMany({
          orderBy: { createdAt: 'asc' },
          take: 12,
          select: {
            id: true,
            schoolCode: true,
            name: true,
            createdAt: true,
          },
        }),
        this.prisma.student.groupBy({
          by: ['tenantId'],
          where: { recordType: 'REGULAR' },
          _count: { _all: true },
        }),
      ]);

    const studentMap = new Map(
      studentCounts.map((s) => [s.tenantId, s._count._all])
    );

    const boardDistribution = boardGroups.map((g) => ({
      board: g.affiliationBoard,
      count: g._count._all,
      percentage:
        totalSchools > 0
          ? Math.round((g._count._all / totalSchools) * 100)
          : 0,
      color: BOARD_COLORS[g.affiliationBoard] || '#64748B',
    }));

    const moduleAdoption = modules.map((m) => ({
      key: m.key,
      module: m.name,
      schools: m._count.tenantModules,
      percentage:
        totalSchools > 0
          ? Math.round((m._count.tenantModules / totalSchools) * 100)
          : 0,
    }));

    const tenantEnrollments = tenants.map((t) => ({
      schoolCode: t.schoolCode,
      schoolName: t.name,
      students: studentMap.get(t.id) || 0,
    }));

    return {
      success: true,
      totalSchools,
      boardDistribution,
      moduleAdoption,
      tenantEnrollments,
    };
  }

  async listPlans() {
    const [plans, activeSubscriptionsCount] = await Promise.all([
      this.prisma.subscriptionPlan.findMany({
        orderBy: { annualPriceInr: 'asc' },
        include: {
          _count: {
            select: { subscriptions: true },
          },
        },
      }),
      this.prisma.tenantSubscription.count({
        where: { endDate: { gte: new Date() } },
      }),
    ]);

    return {
      success: true,
      activeSubscriptionsCount,
      plans: plans.map((p) => ({
        id: p.id,
        code: p.code,
        name: p.name,
        annualPriceInr: Number(p.annualPriceInr),
        maxStudents: p.maxStudents,
        maxStaff: p.maxStaff,
        features: Array.isArray(p.features) ? p.features : [],
        isActive: p.isActive,
        subscribersCount: p._count.subscriptions,
      })),
    };
  }

  async listAuditLogs(query: {
    page?: number | string;
    limit?: number | string;
    search?: string;
    action?: string;
    tenantId?: string;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 25));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.action && query.action !== 'ALL') {
      where.action = query.action.trim();
    }
    if (query.tenantId) {
      where.tenantId = query.tenantId.trim();
    }
    if (query.search && query.search.trim()) {
      const q = query.search.trim();
      where.OR = [
        { action: { contains: q, mode: 'insensitive' } },
        { resource: { contains: q, mode: 'insensitive' } },
        { user: { name: { contains: q, mode: 'insensitive' } } },
        { user: { email: { contains: q, mode: 'insensitive' } } },
        { tenant: { name: { contains: q, mode: 'insensitive' } } },
        { tenant: { schoolCode: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const [total, rows] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          tenantId: true,
          userId: true,
          action: true,
          resource: true,
          details: true,
          createdAt: true,
          tenant: { select: { schoolCode: true, name: true } },
          user: { select: { name: true, email: true } },
        },
      }),
    ]);

    return {
      success: true,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      items: rows.map((r) => ({
        id: r.id,
        createdAt: r.createdAt,
        actorName: r.user?.name || 'Platform Super Admin',
        actorEmail: r.user?.email || null,
        schoolName: r.tenant?.name || 'ANVAYROBO Platform',
        schoolCode: r.tenant?.schoolCode || 'PLATFORM',
        action: r.action,
        resource: r.resource,
        details: r.details,
      })),
    };
  }

  async listUsers(query: {
    page?: number | string;
    limit?: number | string;
    search?: string;
    scope?: string;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 25));
    const skip = (page - 1) * limit;
    const scope = (query.scope || 'ALL').trim().toUpperCase();

    const where: any = {};
    if (scope === 'INTERNAL_ORG') {
      where.role = 'PLATFORM_SUPER_ADMIN';
    } else if (scope === 'SCHOOL_ROLE') {
      where.role = { not: 'PLATFORM_SUPER_ADMIN' };
    }

    if (query.search && query.search.trim()) {
      const q = query.search.trim();
      where.OR = [
        { user: { name: { contains: q, mode: 'insensitive' } } },
        { user: { email: { contains: q, mode: 'insensitive' } } },
        { tenant: { name: { contains: q, mode: 'insensitive' } } },
        { tenant: { schoolCode: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const [total, rows, internalCount, schoolMembershipsCount, totalUsersCount] =
      await Promise.all([
        this.prisma.tenantMembership.count({ where }),
        this.prisma.tenantMembership.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            role: true,
            designation: true,
            isActive: true,
            createdAt: true,
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                emailVerified: true,
                createdAt: true,
              },
            },
            tenant: {
              select: {
                id: true,
                schoolCode: true,
                name: true,
              },
            },
          },
        }),
        this.prisma.tenantMembership.count({
          where: { role: 'PLATFORM_SUPER_ADMIN' },
        }),
        this.prisma.tenantMembership.count({
          where: { role: { not: 'PLATFORM_SUPER_ADMIN' } },
        }),
        this.prisma.user.count(),
      ]);

    return {
      success: true,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      summary: {
        totalUsers: totalUsersCount,
        internalCount,
        schoolMembershipsCount,
      },
      items: rows.map((m) => ({
        membershipId: m.id,
        userId: m.user.id,
        fullName: m.user.name,
        email: m.user.email,
        emailVerified: m.user.emailVerified,
        role: m.role,
        designation: m.designation,
        scope: m.role === 'PLATFORM_SUPER_ADMIN' ? 'INTERNAL_ORG' : 'SCHOOL_ROLE',
        isActive: m.isActive,
        tenantId: m.tenant?.id || null,
        tenantCode: m.tenant?.schoolCode || 'ANVAYROBO',
        tenantName: m.tenant?.name || 'ANVAYROBO Platform Org',
        createdAt: m.createdAt,
      })),
    };
  }

  async createUser(
    actor: JwtPayload,
    body: {
      name?: string;
      email?: string;
      password?: string;
      role?: string;
      designation?: string;
      tenantId?: string | null;
      allowedMasterModules?: string[];
    }
  ) {
    const cleanName = (body?.name || '').trim();
    const cleanEmail = (body?.email || '').trim().toLowerCase();
    const cleanPassword = (body?.password || '').trim();
    const normalizedRole = (body?.role || 'PRINCIPAL').trim().toUpperCase();

    if (!cleanName || !cleanEmail || cleanPassword.length < 8) {
      throw new BadRequestException(
        'Name, valid email, and password (minimum 8 characters) are required.'
      );
    }

    const validRoles: RoleScope[] = [
      'PLATFORM_SUPER_ADMIN',
      'PRINCIPAL',
      'VICE_PRINCIPAL',
      'TEACHER',
      'FEE_ACCOUNTANT',
      'TRANSPORT_MANAGER',
      'LIBRARIAN',
      'GATE_OPERATOR',
      'STUDENT',
      'PARENT',
    ];
    if (!validRoles.includes(normalizedRole as RoleScope)) {
      throw new BadRequestException(`Invalid role "${normalizedRole}".`);
    }

    const isInternal = normalizedRole === 'PLATFORM_SUPER_ADMIN';
    const targetTenantId = isInternal ? null : (body?.tenantId || '').trim();
    if (!isInternal && !targetTenantId) {
      throw new BadRequestException(
        'School tenant is required for school-scoped user accounts.'
      );
    }

    if (targetTenantId) {
      const tenantExists = await this.prisma.tenant.findUnique({
        where: { id: targetTenantId },
        select: { id: true },
      });
      if (!tenantExists) {
        throw new NotFoundException('Target school tenant not found.');
      }
    }

    const existingUser = await this.prisma.user.findUnique({
      where: { email: cleanEmail },
      include: { memberships: true },
    });

    if (existingUser) {
      const dup = existingUser.memberships.find(
        (m) =>
          (m.tenantId || null) === (targetTenantId || null) &&
          m.role === (normalizedRole as RoleScope)
      );
      if (dup) {
        throw new ConflictException(
          `User "${cleanEmail}" already has role ${normalizedRole} in this scope.`
        );
      }
    }

    const hashedPassword = await bcrypt.hash(cleanPassword, 10);

    const result = await this.prisma.$transaction(async (tx) => {
      const user = existingUser
        ? existingUser
        : await tx.user.create({
            data: {
              name: cleanName,
              email: cleanEmail,
              emailVerified: true,
              accounts: {
                create: {
                  providerId: 'credential',
                  accountId: cleanEmail,
                  password: hashedPassword,
                },
              },
            },
          });

      const allowedMasterModules =
        isInternal && Array.isArray(body?.allowedMasterModules)
          ? body.allowedMasterModules.map((m) => String(m).trim()).filter(Boolean)
          : [];

      const membership = await tx.tenantMembership.create({
        data: {
          userId: user.id,
          tenantId: targetTenantId || null,
          role: normalizedRole as RoleScope,
          designation: body?.designation?.trim() || (isInternal ? 'Platform Employee' : normalizedRole),
          ...(isInternal && allowedMasterModules.length > 0
            ? { assignedScope: { allowedMasterModules } }
            : {}),
          isActive: true,
        },
        include: {
          tenant: { select: { id: true, schoolCode: true, name: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId: targetTenantId || null,
          action: 'MASTER_USER_CREATED',
          resource: 'User',
          details: {
            actorEmail: actor.email,
            targetUserId: user.id,
            targetEmail: user.email,
            role: normalizedRole,
          },
        },
      });

      return { user, membership };
    });

    void this.notifications?.emit({
      eventKey: isInternal ? 'PLATFORM_USER_CREATED' : 'SCHOOL_USER_CREATED',
      tenantId: targetTenantId || null,
      idempotencyKey: `USER_CREATED:${result.membership.id}`,
      title: isInternal
        ? `New Platform User Provisioned (${result.user.name})`
        : `New School Account Created (${result.user.name} — ${normalizedRole})`,
      summary: `${result.user.name} (${result.user.email}) has been provisioned with role ${normalizedRole}. Temporary passwords are excluded from security digests.`,
      actorUserId: actor.sub,
      actorEmail: actor.email,
      actorName: actor.name,
      audiences: isInternal
        ? ['PLATFORM_ADMIN', 'ACTOR_USER']
        : ['PLATFORM_ADMIN', 'SCHOOL_ADMIN', 'ACTOR_USER'],
      extraRecipients: [
        {
          audience: 'ACTOR_USER',
          email: result.user.email,
          name: result.user.name,
          roleLabel: normalizedRole,
        },
      ],
      details: [
        { label: 'User Name', value: result.user.name },
        { label: 'User Email', value: result.user.email },
        { label: 'Assigned Role', value: normalizedRole },
        { label: 'Designation', value: result.membership.designation || normalizedRole },
      ],
      ctaLabel: isInternal ? 'Open Platform Users' : 'Open User Directory',
      ctaPath: isInternal ? '/master-admin/users' : '/settings/user-management',
    });

    return {
      success: true,
      user: {
        membershipId: result.membership.id,
        userId: result.user.id,
        fullName: result.user.name,
        email: result.user.email,
        role: result.membership.role,
        designation: result.membership.designation,
        scope:
          result.membership.role === 'PLATFORM_SUPER_ADMIN'
            ? 'INTERNAL_ORG'
            : 'SCHOOL_ROLE',
        isActive: result.membership.isActive,
        tenantId: result.membership.tenant?.id || null,
        tenantCode: result.membership.tenant?.schoolCode || 'ANVAYROBO',
        tenantName:
          result.membership.tenant?.name || 'ANVAYROBO Platform Org',
        createdAt: result.membership.createdAt,
      },
    };
  }

  async resetUserPassword(
    actor: JwtPayload,
    userId: string,
    body: { newPassword?: string }
  ) {
    const cleanPassword = (body?.newPassword || '').trim();
    if (cleanPassword.length < 8) {
      throw new BadRequestException(
        'New password must be at least 8 characters long.'
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true },
    });
    if (!user) {
      throw new NotFoundException('User account not found.');
    }

    const hashedPassword = await bcrypt.hash(cleanPassword, 10);

    await this.prisma.$transaction(async (tx) => {
      await tx.account.upsert({
        where: {
          providerId_accountId: {
            providerId: 'credential',
            accountId: user.email,
          },
        },
        update: { password: hashedPassword },
        create: {
          userId: user.id,
          providerId: 'credential',
          accountId: user.email,
          password: hashedPassword,
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId: null,
          action: 'PASSWORD_RESET',
          resource: 'Account',
          details: {
            actorEmail: actor.email,
            targetUserId: user.id,
            targetEmail: user.email,
          },
        },
      });
    });

    const userMembership = await this.prisma.tenantMembership.findFirst({
      where: { userId: user.id, isActive: true },
      select: { tenantId: true, role: true },
    });

    void this.notifications?.emit({
      eventKey: 'SECURITY_PASSWORD_RESET',
      tenantId: userMembership?.tenantId || null,
      idempotencyKey: `PASSWORD_RESET:${user.id}:${Date.now()}`,
      title: `Security Alert: Password Reset for ${user.email}`,
      summary: `An administrator (${actor.email}) reset the account credentials for ${user.name} (${user.email}). If you did not authorize this change, contact Platform Security immediately.`,
      actorUserId: actor.sub,
      actorEmail: actor.email,
      actorName: actor.name,
      audiences: userMembership?.tenantId
        ? ['PLATFORM_ADMIN', 'SCHOOL_ADMIN', 'ACTOR_USER']
        : ['PLATFORM_ADMIN', 'ACTOR_USER'],
      extraRecipients: [
        {
          audience: 'ACTOR_USER',
          email: user.email,
          name: user.name,
          roleLabel: userMembership?.role || 'USER',
        },
      ],
      details: [
        { label: 'Target Account', value: user.email },
        { label: 'Role', value: userMembership?.role || 'PLATFORM_USER' },
        { label: 'Action', value: 'Credential Hash Replaced' },
      ],
      ctaLabel: 'Open Security Settings',
      ctaPath: userMembership?.tenantId ? '/settings/notifications' : '/master-admin/audit',
    });

    return {
      success: true,
      message: `Password hash updated cleanly for ${user.email}.`,
    };
  }

  async listModulesWithTestRuns() {
    await this.ensureCatalogModules();
    const [modules, recentTestRuns] = await Promise.all([
      this.prisma.module.findMany({
        orderBy: { name: 'asc' },
        include: {
          versions: {
            take: 1,
            orderBy: { releasedAt: 'desc' },
          },
          _count: {
            select: { tenantModules: { where: { isEnabled: true } } },
          },
          testRuns: {
            take: 4,
            orderBy: { executedAt: 'desc' },
          },
        },
      }),
      this.prisma.moduleTestRun.findMany({
        take: 40,
        orderBy: { executedAt: 'desc' },
        include: {
          module: { select: { key: true, name: true } },
        },
      }),
    ]);

    return {
      success: true,
      modules: modules.map((m) => ({
        id: m.id,
        key: m.key,
        name: m.name,
        shortCode: m.shortCode,
        category: m.category,
        description: m.description,
        iconName: m.iconName,
        hardwareRequired: m.hardwareRequired,
        isActive: m.isActive,
        version: m.versions?.[0]?.version || 'v2.0.0',
        activeTenantsCount: m._count.tenantModules,
        latestTestRuns: m.testRuns,
      })),
      recentTestRuns: recentTestRuns.map((r) => ({
        id: r.id,
        moduleKey: r.module.key,
        moduleName: r.module.name,
        testSuite: r.testSuite,
        status: r.status,
        durationMs: r.durationMs,
        errorLog: r.errorLog,
        executedBy: r.executedBy,
        executedAt: r.executedAt,
      })),
    };
  }

  async runModuleCheck(actor: JwtPayload, moduleKey: string) {
    await this.ensureCatalogModules();
    const mod = await this.prisma.module.findUnique({
      where: { key: moduleKey.trim().toLowerCase() },
    });
    if (!mod) {
      throw new NotFoundException(`Module "${moduleKey}" not found.`);
    }

    const t0 = Date.now();
    let dbOk = false;
    let dbError: string | null = null;
    try {
      await this.prisma.tenantModule.count({ where: { moduleId: mod.id } });
      dbOk = true;
    } catch (err: unknown) {
      dbError = err instanceof Error ? err.message : 'Database check failed';
    }
    const durationMs = Math.max(1, Date.now() - t0);

    const run = await this.prisma.moduleTestRun.create({
      data: {
        moduleId: mod.id,
        testSuite: 'DATABASE',
        status: dbOk ? 'PASSED' : 'FAILED',
        durationMs,
        errorLog: dbError,
        executedBy: actor.name || actor.email || 'Platform Super Admin',
      },
    });

      await this.prisma.auditLog.create({
      data: {
        tenantId: null,
        action: 'MODULE_CHECK_EXECUTED',
        resource: 'ModuleTestRun',
        details: {
          moduleKey: mod.key,
          status: run.status,
          durationMs,
          actorEmail: actor.email,
        },
      },
    });

    if (!dbOk) {
      void this.notifications?.emit({
        eventKey: 'MODULE_CHECK_FAILED',
        tenantId: null,
        idempotencyKey: `MODULE_CHECK_FAIL:${mod.key}:${run.id}`,
        title: `Module Diagnostic Check Failed: ${mod.name}`,
        summary: `Automated diagnostic check for module "${mod.key}" returned FAILED: ${dbError || 'Unknown DB error'}.`,
        actorUserId: actor.sub,
        actorEmail: actor.email,
        actorName: actor.name,
        audiences: ['PLATFORM_ADMIN'],
        details: [
          { label: 'Module Key', value: mod.key },
          { label: 'Duration', value: `${durationMs} ms` },
          { label: 'Error', value: dbError || 'FAILED' },
        ],
        ctaLabel: 'Inspect Module Health',
        ctaPath: '/master-admin/modules',
      });
    }

    return {
      success: true,
      run,
    };
  }

  async getBirthdayReadiness() {
    const envApitxtReady = Boolean((process.env.APITXT_API_KEY || '').trim());
    const envApitxtSender = (process.env.APITXT_SENDER_ID || 'SCHLIQ').trim();
    const envMetaReady = Boolean(
      (process.env.WHATSAPP_CLOUD_API_TOKEN || '').trim() &&
        (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim()
    );
    const r2Ready = Boolean(
      (process.env.R2_ACCESS_KEY_ID || '').trim() &&
        (process.env.R2_SECRET_ACCESS_KEY || '').trim()
    );

    const [tenants, allSettings] = await Promise.all([
      this.prisma.tenant.findMany({
        orderBy: { name: 'asc' },
        select: {
          id: true,
          schoolCode: true,
          name: true,
          status: true,
          subdomain: true,
        },
      }),
      this.prisma.birthdayAutomationSettings.findMany({
        select: {
          tenantId: true,
          isEnabled: true,
          sendTime: true,
          timezone: true,
          deliveryChannel: true,
          whatsappProvider: true,
          whatsappPhoneNumberId: true,
          whatsappTokenEncrypted: true,
          whatsappTemplateName: true,
          whatsappWebhookUrl: true,
          smsProvider: true,
          smsSenderId: true,
          smsApiKeyEncrypted: true,
          smsTemplateId: true,
          publicMediaBaseUrl: true,
          lockedFields: true,
          updatedAt: true,
        },
      }),
    ]);

    const settingsByTenant = new Map(allSettings.map((s) => [s.tenantId, s]));

    const schools = tenants.map((t) => {
      const s = settingsByTenant.get(t.id);
      const deliveryChannel = s?.deliveryChannel || 'WHATSAPP';
      const whatsappProvider = s?.whatsappProvider || 'NONE';
      const hasWaToken = Boolean(s?.whatsappTokenEncrypted || envMetaReady);
      const whatsappReady =
        whatsappProvider === 'META_CLOUD'
          ? Boolean((s?.whatsappPhoneNumberId || envMetaReady) && hasWaToken && s?.whatsappTemplateName)
          : whatsappProvider === 'CUSTOM_WEBHOOK'
            ? Boolean(s?.whatsappWebhookUrl && hasWaToken)
            : false;

      const smsProvider = s?.smsProvider || 'APITXT';
      const hasSmsKey = Boolean(s?.smsApiKeyEncrypted || envApitxtReady);
      const smsTemplateSet = Boolean((s?.smsTemplateId || '').trim());
      const smsSenderId = s?.smsSenderId || envApitxtSender;
      const smsReady = smsProvider !== 'NONE' && hasSmsKey && smsTemplateSet && Boolean(smsSenderId);

      const overallReady =
        deliveryChannel === 'WHATSAPP'
          ? whatsappReady
          : deliveryChannel === 'SMS'
            ? smsReady
            : whatsappReady && smsReady;

      return {
        tenantId: t.id,
        schoolCode: t.schoolCode,
        schoolName: t.name,
        tenantStatus: t.status,
        customDomain: t.subdomain || null,
        isEnabled: s?.isEnabled ?? true,
        sendTime: s?.sendTime || '06:00',
        timezone: s?.timezone || 'Asia/Kolkata',
        deliveryChannel,
        whatsappProvider,
        whatsappReady,
        smsProvider,
        smsSenderId,
        smsKeySource: s?.smsApiKeyEncrypted
          ? 'TENANT_VAULT'
          : envApitxtReady
            ? 'SERVER_ENV'
            : 'NONE',
        smsTemplateSet,
        smsReady,
        publicMediaBaseUrl: s?.publicMediaBaseUrl || null,
        lockedFieldCount: Array.isArray(s?.lockedFields) ? s.lockedFields.length : 0,
        overallReady,
        updatedAt: s?.updatedAt || null,
      };
    });

    return {
      success: true,
      envStatus: {
        envApitxtReady,
        envApitxtSender,
        envMetaReady,
        r2Ready,
      },
      summary: {
        totalSchools: schools.length,
        automationEnabledCount: schools.filter((s) => s.isEnabled).length,
        whatsappReadyCount: schools.filter((s) => s.whatsappReady).length,
        smsReadyCount: schools.filter((s) => s.smsReady).length,
        overallReadyCount: schools.filter((s) => s.overallReady).length,
      },
      schools,
    };
  }

  // =========================================================================
  // MASTER ADMIN BIRTHDAY CONTROL CENTER (MULTI-TENANT)
  // =========================================================================

  private getMasterR2Client(): S3Client | null {
    const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
    if (!accessKeyId || !secretAccessKey) return null;
    const endpoint = (
      process.env.R2_ENDPOINT ||
      'https://abcf07c0b804b76a85ee80be422efb89.r2.cloudflarestorage.com'
    ).trim();
    return new S3Client({
      region: 'auto',
      endpoint,
      credentials: { accessKeyId, secretAccessKey },
      forcePathStyle: true,
    });
  }

  private getMasterR2Bucket(): string {
    return (process.env.R2_BUCKET_NAME || 'schooliqcrm').trim();
  }

  private async uploadMasterBirthdayArtwork(
    dataUrl: string,
    fileName?: string
  ): Promise<string> {
    const raw = String(dataUrl || '').trim();
    const m = /^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/i.exec(raw);
    if (!m) {
      throw new BadRequestException('Please upload a valid PNG, JPG, or WEBP artwork.');
    }
    const mime = m[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : m[1].toLowerCase();
    const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
    const buffer = Buffer.from(m[2], 'base64');
    if (buffer.length > 8 * 1024 * 1024) {
      throw new BadRequestException('Artwork file size must be under 8 MB.');
    }
    const client = this.getMasterR2Client();
    if (client) {
      const safeName = (fileName || 'template').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24) || 'tpl';
      const key = `schooliq/MASTER/birthday-templates/${Date.now()}-${safeName}-${crypto.randomBytes(3).toString('hex')}.${ext}`;
      await client.send(
        new PutObjectCommand({
          Bucket: this.getMasterR2Bucket(),
          Key: key,
          Body: buffer,
          ContentType: mime,
        })
      );
      return `/api/media?key=${encodeURIComponent(key)}`;
    }
    return `data:${mime};base64,${buffer.toString('base64')}`;
  }

  private masterCatalogEnsured = false;

  async ensureMasterBirthdayCatalog() {
    if (this.masterCatalogEnsured) return;
    const existing = await this.prisma.masterBirthdayTemplate.findMany({
      select: { code: true },
    });
    const existingCodes = new Set(existing.map((e) => e.code));
    const missing = MASTER_BIRTHDAY_CATALOG.filter((s) => !existingCodes.has(s.code));
    if (missing.length > 0) {
      await this.prisma.masterBirthdayTemplate.createMany({
        data: missing.map((seed) => ({
          code: seed.code,
          name: seed.name,
          description: seed.description,
          recipientScope: seed.recipientScope,
          themeKey: seed.themeKey,
          categoryLabel: seed.categoryLabel,
          orientation: seed.orientation,
          sortOrder: seed.sortOrder,
          isSystem: seed.isSystem,
          isActive: seed.isActive,
        })),
        skipDuplicates: true,
      });
    }
    this.masterCatalogEnsured = true;
  }

  private async syncTenantBirthdayTemplatesFromAllocations(tenantId: string) {
    const db = await this.prisma.forTenant(tenantId);
    const allocations = await this.prisma.tenantBirthdayTemplateAllocation.findMany({
      where: { tenantId },
      include: { masterTemplate: true },
    });

    const allowedMasters = allocations
      .filter((a) => a.isAllowed && a.masterTemplate?.isActive)
      .map((a) => a.masterTemplate);

    const allowedMasterIds = new Set(allowedMasters.map((m) => m.id));
    const allowedMasterCodes = new Set(allowedMasters.map((m) => m.code));

    await Promise.all(
      allowedMasters.map((m) =>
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
            isSystem: true,
            isActive: true,
            isDefault: m.sortOrder === 1,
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

    const tenantTemplates = await db.birthdayTemplate.findMany({
      where: { tenantId, isActive: true },
      select: { id: true, code: true, masterTemplateId: true, isSystem: true },
    });

    const idsToDeactivate = tenantTemplates
      .filter((t) => {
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
  }

  async getBirthdayControlOverview() {
    await this.ensureCatalogModules();
    await this.ensureMasterBirthdayCatalog();

    const [templates, tenants, allocations, readiness] = await Promise.all([
      this.prisma.masterBirthdayTemplate.findMany({
        orderBy: [{ recipientScope: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
        include: {
          _count: {
            select: {
              allocations: { where: { isAllowed: true } },
            },
          },
        },
      }),
      this.prisma.tenant.findMany({
        orderBy: { name: 'asc' },
        select: {
          id: true,
          schoolCode: true,
          name: true,
          status: true,
          city: true,
          state: true,
          logoUrl: true,
          systemSettings: true,
          subscriptions: {
            take: 1,
            orderBy: { createdAt: 'desc' },
            select: { plan: { select: { name: true } } },
          },
          modules: {
            where: { module: { key: 'birthday' } },
            select: { isEnabled: true, allocatedAt: true },
          },
          _count: {
            select: {
              birthdayTemplates: { where: { isActive: true } },
            },
          },
        },
      }),
      this.prisma.tenantBirthdayTemplateAllocation.findMany({
        where: { isAllowed: true },
        select: { tenantId: true, masterTemplateId: true },
      }),
      this.getBirthdayReadiness(),
    ]);

    const allocsByTenant = new Map<string, string[]>();
    for (const row of allocations) {
      const list = allocsByTenant.get(row.tenantId) || [];
      list.push(row.masterTemplateId);
      allocsByTenant.set(row.tenantId, list);
    }

    const readinessByTenant = new Map(readiness.schools.map((s) => [s.tenantId, s]));

    const schools = tenants.map((t) => {
      const settingsObj =
        t.systemSettings && typeof t.systemSettings === 'object'
          ? (t.systemSettings as Record<string, unknown>)
          : {};
      const bc =
        settingsObj.birthdayControl && typeof settingsObj.birthdayControl === 'object'
          ? (settingsObj.birthdayControl as Record<string, unknown>)
          : {};
      const rawSubmodules = Array.isArray(bc.allowedSubmodules)
        ? bc.allowedSubmodules
            .map((x) => String(x).trim().toLowerCase())
            .filter((x) => ALL_BIRTHDAY_SUBMODULE_KEYS.includes(x as any))
        : [...ALL_BIRTHDAY_SUBMODULE_KEYS];

      const moduleEnabled = Array.isArray(t.modules) && t.modules.some((tm) => tm.isEnabled);
      const allowedMasterTemplateIds = allocsByTenant.get(t.id) || [];
      const r = readinessByTenant.get(t.id);

      return {
        tenantId: t.id,
        schoolCode: t.schoolCode,
        schoolName: t.name,
        status: t.status,
        plan: t.subscriptions?.[0]?.plan?.name || 'Starter',
        city: t.city,
        state: t.state,
        logoUrl: t.logoUrl,
        moduleEnabled,
        allowedSubmodules: rawSubmodules,
        allowCustomArtworkUpload: Boolean(bc.allowCustomArtworkUpload),
        allowedMasterTemplateIds,
        activeSchoolTemplateCount: t._count.birthdayTemplates,
        readiness: r || null,
      };
    });

    return {
      success: true,
      submodules: BIRTHDAY_SUBMODULES,
      templates: templates.map((tpl) => ({
        ...tpl,
        assignedSchoolCount: tpl._count.allocations,
      })),
      schools,
      envStatus: readiness.envStatus,
      readinessSummary: readiness.summary,
    };
  }

  async previewMasterBirthdayTemplate(templateIdOrCode: string) {
    await this.ensureMasterBirthdayCatalog();
    const template = await this.prisma.masterBirthdayTemplate.findFirst({
      where: {
        OR: [{ id: templateIdOrCode }, { code: templateIdOrCode }],
      },
    });
    if (!template) {
      throw new NotFoundException('Master birthday template not found.');
    }

    const artworkDataUri = template.artworkUrl
      ? await resolveImageToDataUri(
          template.artworkUrl,
          this.getMasterR2Client(),
          this.getMasterR2Bucket()
        )
      : null;

    const recipientType = template.recipientScope === 'STAFF' ? 'STAFF' : 'STUDENT';
    const rendered = renderBirthdayCardPng({
      recipientType,
      recipientName: recipientType === 'STAFF' ? '{staff_name}' : '{student_name}',
      classLabel: '{class} - {section}',
      designationLabel: '{designation}',
      schoolName: '{school_name}',
      schoolTagline: '{school_tagline}',
      schoolAddress: '{school_address}',
      birthdayDateLabel: '{birthday_date}',
      messageText: '{birthday_message}',
      themeKey: template.themeKey,
      orientation: template.orientation,
      artworkDataUri,
      showLogo: true,
      showPhoto: true,
      showMessage: true,
      showMeta: true,
      placeholderPreview: true,
    });

    return {
      template,
      ...rendered,
    };
  }

  async createMasterBirthdayTemplate(
    actor: JwtPayload,
    body: {
      name?: string;
      description?: string;
      recipientScope?: string;
      themeKey?: string;
      categoryLabel?: string;
      orientation?: string;
      artworkDataUrl?: string;
      artworkUrl?: string;
      isActive?: boolean;
      sortOrder?: number;
    }
  ) {
    const name = String(body.name || '').trim();
    if (!name) {
      throw new BadRequestException('Template name is required.');
    }
    const recipientScope = String(body.recipientScope || 'STUDENT').toUpperCase() === 'STAFF' ? 'STAFF' : 'STUDENT';
    const orientation = String(body.orientation || 'PORTRAIT').toUpperCase() === 'LANDSCAPE' ? 'LANDSCAPE' : 'PORTRAIT';

    let finalArtworkUrl: string | null = body.artworkUrl ? String(body.artworkUrl).trim() : null;
    if (body.artworkDataUrl) {
      finalArtworkUrl = await this.uploadMasterBirthdayArtwork(body.artworkDataUrl, name);
    }

    const code = `MASTER_CUSTOM_${name
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .slice(0, 22)}_${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const created = await this.prisma.masterBirthdayTemplate.create({
      data: {
        code,
        name,
        description: body.description ? String(body.description).trim() : null,
        recipientScope,
        themeKey: finalArtworkUrl
          ? 'CUSTOM'
          : String(body.themeKey || 'MASTER_ROYAL_BLUE_GOLD').toUpperCase(),
        categoryLabel:
          String(body.categoryLabel || '').trim() || 'Master Custom Placeholder',
        orientation,
        artworkUrl: finalArtworkUrl,
        isSystem: false,
        isActive: body.isActive !== false,
        sortOrder: Number(body.sortOrder || 20),
      },
    });

    try {
      await this.prisma.auditLog.create({
        data: {
          userId: actor?.sub || null,
          action: 'MASTER_BIRTHDAY_TEMPLATE_CREATED',
          resource: 'masterBirthdayTemplate',
          details: { templateId: created.id, code: created.code, name: created.name },
        },
      });
    } catch {
      // Non-blocking audit log
    }

    return { success: true, template: created };
  }

  async updateMasterBirthdayTemplate(
    actor: JwtPayload,
    id: string,
    body: {
      name?: string;
      description?: string;
      recipientScope?: string;
      categoryLabel?: string;
      orientation?: string;
      artworkDataUrl?: string;
      isActive?: boolean;
      sortOrder?: number;
    }
  ) {
    const existing = await this.prisma.masterBirthdayTemplate.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Master birthday template not found.');
    }

    let finalArtworkUrl: string | undefined;
    if (body.artworkDataUrl) {
      finalArtworkUrl = await this.uploadMasterBirthdayArtwork(
        body.artworkDataUrl,
        body.name || existing.name
      );
    }

    const updated = await this.prisma.masterBirthdayTemplate.update({
      where: { id },
      data: {
        ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.recipientScope !== undefined
          ? { recipientScope: String(body.recipientScope).toUpperCase() === 'STAFF' ? 'STAFF' : 'STUDENT' }
          : {}),
        ...(body.categoryLabel !== undefined
          ? { categoryLabel: String(body.categoryLabel).trim() }
          : {}),
        ...(body.orientation !== undefined
          ? { orientation: String(body.orientation).toUpperCase() === 'LANDSCAPE' ? 'LANDSCAPE' : 'PORTRAIT' }
          : {}),
        ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
        ...(body.sortOrder !== undefined ? { sortOrder: Number(body.sortOrder) } : {}),
        ...(finalArtworkUrl !== undefined ? { artworkUrl: finalArtworkUrl } : {}),
      },
    });

    // Propagate active status & metadata changes to allocated schools
    const impactedAllocs = await this.prisma.tenantBirthdayTemplateAllocation.findMany({
      where: { masterTemplateId: id, isAllowed: true },
      select: { tenantId: true },
    });
    for (const a of impactedAllocs) {
      await this.syncTenantBirthdayTemplatesFromAllocations(a.tenantId);
    }

    try {
      await this.prisma.auditLog.create({
        data: {
          userId: actor?.sub || null,
          action: 'MASTER_BIRTHDAY_TEMPLATE_UPDATED',
          resource: 'masterBirthdayTemplate',
          details: { templateId: id, isActive: updated.isActive, name: updated.name },
        },
      });
    } catch {
      // Non-blocking audit log
    }

    return { success: true, template: updated };
  }

  async deleteMasterBirthdayTemplate(actor: JwtPayload, id: string) {
    const existing = await this.prisma.masterBirthdayTemplate.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Master birthday template not found.');
    }
    if (existing.isSystem) {
      throw new ForbiddenException(
        'Built-in placeholder templates cannot be deleted. You can toggle Inactive instead.'
      );
    }

    const impactedAllocs = await this.prisma.tenantBirthdayTemplateAllocation.findMany({
      where: { masterTemplateId: id },
      select: { tenantId: true },
    });

    await this.prisma.masterBirthdayTemplate.delete({ where: { id } });

    for (const a of impactedAllocs) {
      await this.syncTenantBirthdayTemplatesFromAllocations(a.tenantId);
    }

    try {
      await this.prisma.auditLog.create({
        data: {
          userId: actor?.sub || null,
          action: 'MASTER_BIRTHDAY_TEMPLATE_DELETED',
          resource: 'masterBirthdayTemplate',
          details: { templateId: id, name: existing.name },
        },
      });
    } catch {
      // Non-blocking audit log
    }

    return { success: true };
  }

  async updateSchoolBirthdayControl(
    tenantId: string,
    actor: JwtPayload,
    body: {
      moduleEnabled?: boolean;
      allowedSubmodules?: string[];
      allowCustomArtworkUpload?: boolean;
      allowedMasterTemplateIds?: string[];
    }
  ) {
    await this.ensureCatalogModules();
    await this.ensureMasterBirthdayCatalog();

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, name: true, schoolCode: true, systemSettings: true },
    });
    if (!tenant) {
      throw new NotFoundException('School tenant not found.');
    }

    const birthdayMod = await this.prisma.module.findUnique({
      where: { key: 'birthday' },
      select: { id: true },
    });
    if (!birthdayMod) {
      throw new NotFoundException('Birthday module missing from platform catalog.');
    }

    // 1. Toggle module-level access cleanly
    if (body.moduleEnabled !== undefined) {
      await this.prisma.tenantModule.upsert({
        where: {
          tenantId_moduleId: { tenantId, moduleId: birthdayMod.id },
        },
        create: {
          tenantId,
          moduleId: birthdayMod.id,
          isEnabled: Boolean(body.moduleEnabled),
          allocatedBy: actor.name || actor.email || 'Platform Super Admin',
        },
        update: {
          isEnabled: Boolean(body.moduleEnabled),
          allocatedBy: actor.name || actor.email || 'Platform Super Admin',
        },
      });
    }

    // 2. Save submodule permissions + custom upload flag inside Tenant.systemSettings.birthdayControl
    const currentSettings =
      tenant.systemSettings && typeof tenant.systemSettings === 'object'
        ? { ...(tenant.systemSettings as Record<string, unknown>) }
        : {};
    const prevControl =
      currentSettings.birthdayControl && typeof currentSettings.birthdayControl === 'object'
        ? (currentSettings.birthdayControl as Record<string, unknown>)
        : {};

    const validSet = new Set<string>(ALL_BIRTHDAY_SUBMODULE_KEYS);
    const nextSubmodules = Array.isArray(body.allowedSubmodules)
      ? Array.from(
          new Set(
            body.allowedSubmodules
              .map((s) => String(s).trim().toLowerCase())
              .filter((s) => validSet.has(s))
          )
        )
      : Array.isArray(prevControl.allowedSubmodules)
        ? (prevControl.allowedSubmodules as string[])
        : [...ALL_BIRTHDAY_SUBMODULE_KEYS];

    const nextAllowCustom =
      body.allowCustomArtworkUpload !== undefined
        ? Boolean(body.allowCustomArtworkUpload)
        : Boolean(prevControl.allowCustomArtworkUpload);

    const nextSettings = {
      ...currentSettings,
      birthdayControl: {
        allowedSubmodules: nextSubmodules,
        allowCustomArtworkUpload: nextAllowCustom,
        updatedAt: new Date().toISOString(),
        updatedBy: actor.email || actor.sub || 'PLATFORM_SUPER_ADMIN',
      },
    };

    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { systemSettings: nextSettings },
    });

    // 3. Allocate selected Master Placeholder Templates to this school
    if (Array.isArray(body.allowedMasterTemplateIds)) {
      const selectedSet = new Set(body.allowedMasterTemplateIds.map((x) => String(x).trim()));
      const allMasterTemplates = await this.prisma.masterBirthdayTemplate.findMany({
        select: { id: true },
      });
      await this.prisma.tenantBirthdayTemplateAllocation.deleteMany({
        where: { tenantId },
      });
      if (allMasterTemplates.length > 0) {
        await this.prisma.tenantBirthdayTemplateAllocation.createMany({
          data: allMasterTemplates.map((mt) => ({
            tenantId,
            masterTemplateId: mt.id,
            isAllowed: selectedSet.has(mt.id),
            assignedBy: actor.email || actor.sub || null,
          })),
        });
      }
      await this.syncTenantBirthdayTemplatesFromAllocations(tenantId);
    }

    try {
      await this.prisma.auditLog.create({
        data: {
          tenantId,
          userId: actor?.sub || null,
          action: 'MASTER_SCHOOL_BIRTHDAY_CONTROL_UPDATED',
          resource: 'tenantModule',
          details: {
            schoolCode: tenant.schoolCode,
            moduleEnabled: body.moduleEnabled,
            allowedSubmodules: nextSubmodules,
            allowCustomArtworkUpload: nextAllowCustom,
            allocatedTemplateCount: Array.isArray(body.allowedMasterTemplateIds)
              ? body.allowedMasterTemplateIds.length
              : undefined,
          },
        },
      });
    } catch {
      // Non-blocking audit log
    }

    return {
      success: true,
      tenantId,
      schoolCode: tenant.schoolCode,
      moduleEnabled: body.moduleEnabled,
      allowedSubmodules: nextSubmodules,
      allowCustomArtworkUpload: nextAllowCustom,
    };
  }
}

