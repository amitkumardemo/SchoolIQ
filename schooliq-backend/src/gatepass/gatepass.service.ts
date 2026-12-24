import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import crypto from 'node:crypto';
import type { GatePassApprovalPolicy, GatePassCategory, GatePassStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { JwtPayload } from '../auth/jwt.util.js';

const DEFAULT_PURPOSES = [
  'Medical Visit',
  'Family Emergency',
  'Personal Work',
  'Home Visit',
  'Official Work',
  'Meeting',
  'Other',
];

const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const OTP_MAX_RESENDS_WINDOW = 5;

@Injectable()
export class GatePassService {
  constructor(private readonly prisma: PrismaService) {}

  private getSchoolDateStr(date = new Date()): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(date);
  }

  private getSchoolTimeStr(date = new Date()): string {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  }

  private getOtpSecret(): string {
    return (
      process.env.JWT_SECRET ||
      process.env.BETTER_AUTH_SECRET ||
      'schooliq-gatepass-hmac-fallback'
    );
  }

  private hashOtp(tenantId: string, targetKey: string, code: string): string {
    return crypto
      .createHmac('sha256', this.getOtpSecret())
      .update(`${tenantId}:${targetKey}:${code}`)
      .digest('hex');
  }

  private hashQrToken(rawToken: string): string {
    return crypto
      .createHmac('sha256', this.getOtpSecret())
      .update(rawToken)
      .digest('hex');
  }

  private generateQrToken(tenantId: string, passNo: string): {
    rawToken: string;
    tokenHash: string;
    tokenPrefix: string;
  } {
    const randomPart = crypto.randomBytes(16).toString('hex');
    const sig = crypto
      .createHmac('sha256', this.getOtpSecret())
      .update(`${tenantId}:${passNo}:${randomPart}`)
      .digest('hex')
      .slice(0, 12);
    const rawToken = `SRPSGP.${randomPart}.${sig}`;
    return {
      rawToken,
      tokenHash: this.hashQrToken(rawToken),
      tokenPrefix: rawToken.slice(0, 18),
    };
  }

  private maskMobile(mobile: string): string {
    const digits = mobile.replace(/\D/g, '');
    if (digits.length < 4) return '******';
    const last4 = digits.slice(-4);
    const prefix = digits.length > 10 ? `+${digits.slice(0, digits.length - 10)} ` : '+91 ';
    return `${prefix}******${last4}`;
  }

  private async getTenantMeta(tenantId: string) {
    const db = await this.prisma.forTenant(tenantId);
    const tenant = await db.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        schoolCode: true,
        name: true,
        tagline: true,
        campusAddress: true,
        city: true,
        state: true,
        postalCode: true,
        affiliationBoard: true,
        affiliationNo: true,
        udiseNumber: true,
        contactPhone: true,
        contactEmail: true,
        logoUrl: true,
        crestUrl: true,
        systemSettings: true,
      },
    });
    if (!tenant) {
      throw new NotFoundException('School tenant not found.');
    }
    return { db, tenant };
  }

  private formatSchoolMeta(tenant: any) {
    return {
      id: tenant.id,
      name: tenant.name,
      schoolCode: tenant.schoolCode,
      tagline: tenant.tagline || 'Shaping Tomorrow’s Champions Today.',
      address: [tenant.campusAddress, tenant.city, tenant.state, tenant.postalCode]
        .filter(Boolean)
        .join(', '),
      affiliationBoard: tenant.affiliationBoard || 'CBSE, New Delhi',
      affiliationNo: tenant.affiliationNo || '',
      udiseCode: tenant.udiseNumber || '',
      phone: tenant.contactPhone || '',
      email: tenant.contactEmail || '',
      logoUrl: tenant.logoUrl || tenant.crestUrl || '',
    };
  }

  private async ensurePurposes(db: any, tenantId: string) {
    const existing = await db.gatePassPurpose.findMany({
      where: { tenantId, isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { label: 'asc' }],
    });
    if (existing.length > 0) return existing;

    await db.gatePassPurpose.createMany({
      data: DEFAULT_PURPOSES.map((label, idx) => ({
        tenantId,
        label,
        isActive: true,
        sortOrder: idx + 1,
      })),
      skipDuplicates: true,
    });

    return db.gatePassPurpose.findMany({
      where: { tenantId, isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { label: 'asc' }],
    });
  }

  private async writeAudit(
    db: any,
    params: {
      tenantId: string;
      gatePassId?: string | null;
      action: string;
      actorUserId?: string;
      actorName?: string;
      actorRole?: string;
      gateName?: string;
      details?: Record<string, any>;
    }
  ) {
    await db.gatePassAuditLog.create({
      data: {
        tenantId: params.tenantId,
        gatePassId: params.gatePassId || null,
        action: params.action,
        actorUserId: params.actorUserId || null,
        actorName: params.actorName || null,
        actorRole: params.actorRole || null,
        gateName: params.gateName || null,
        details: params.details || {},
      },
    });
  }

  private async dispatchSmsOtp(
    schoolName: string,
    mobile: string,
    code: string,
    personName: string
  ): Promise<{ smsDispatched: boolean; providerConfigured: boolean; note: string }> {
    const apiKey = (process.env.APITXT_API_KEY || '').trim();
    const senderId = (process.env.APITXT_SENDER_ID || 'SCHLIQ').trim();
    const endpoint = (process.env.APITXT_API_URL || 'https://apitxt.com/api/sendOTP').trim();

    if (!apiKey) {
      return {
        smsDispatched: false,
        providerConfigured: false,
        note: 'SMS/OTP provider (APITXT_API_KEY) is not configured on the server.',
      };
    }

    try {
      const digitsOnly = mobile.replace(/\D/g, '');
      const normalizedMobile = digitsOnly.length === 10 ? `91${digitsOnly}` : digitsOnly;
      const isSendOtpEndpoint = endpoint.toLowerCase().includes('sendotp');
      const smsText = `${schoolName}: Gate Pass OTP for ${personName} is ${code}. Valid for 10 minutes.`;

      const formBody = isSendOtpEndpoint
        ? new URLSearchParams({
            authkey: apiKey,
            mobile: normalizedMobile,
            otp: code,
          })
        : new URLSearchParams({
            authkey: apiKey,
            sender: senderId,
            mobiles: normalizedMobile,
            message: smsText,
            route: process.env.APITXT_ROUTE || '4',
          });

      if (!isSendOtpEndpoint) {
        if (process.env.APITXT_TEMPLATE_ID) {
          formBody.set('template_id', process.env.APITXT_TEMPLATE_ID.trim());
        }
        if (process.env.APITXT_PE_ID) {
          formBody.set('pe_id', process.env.APITXT_PE_ID.trim());
        }
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formBody.toString(),
      });
      const rawText = await res.text();
      let parsed: any = null;
      try {
        parsed = rawText ? JSON.parse(rawText) : null;
      } catch {
        parsed = null;
      }

      const ok = res.ok && parsed?.status !== 'error' && parsed?.type !== 'error';
      return {
        smsDispatched: ok,
        providerConfigured: true,
        note: ok
          ? `OTP sent via SMS to ${this.maskMobile(mobile)}.`
          : `SMS gateway error (${res.status}): ${parsed?.message || rawText || 'Delivery failed'}`,
      };
    } catch (err: any) {
      return {
        smsDispatched: false,
        providerConfigured: true,
        note: `SMS gateway unreachable: ${err?.message || 'network error'}`,
      };
    }
  }

  private async dispatchDriverNotification(
    db: any,
    tenantId: string,
    pass: any
  ) {
    if (!pass.driverName && !pass.busId) return null;

    const summary = `Gate Pass ${pass.passNo}: ${pass.personName} (${pass.classOrDepartment || pass.category}) approved for departure at ${pass.requestTime} (${pass.purpose}).`;

    let status: 'SENT' | 'FAILED' = 'SENT';
    let errorMessage: string | null = null;
    let sentAt: Date | null = new Date();

    const apiKey = (process.env.APITXT_API_KEY || '').trim();
    const msgEndpoint = 'https://apitxt.com/api/sendMsg';
    if (pass.driverPhone && apiKey && process.env.APITXT_TEMPLATE_ID && process.env.APITXT_PE_ID) {
      try {
        const digitsOnly = String(pass.driverPhone).replace(/\D/g, '');
        const normalizedMobile = digitsOnly.length === 10 ? `91${digitsOnly}` : digitsOnly;
        const formBody = new URLSearchParams({
          authkey: apiKey,
          sender: (process.env.APITXT_SENDER_ID || 'SCHLIQ').trim(),
          mobiles: normalizedMobile,
          message: summary,
          route: process.env.APITXT_ROUTE || '4',
          template_id: process.env.APITXT_TEMPLATE_ID.trim(),
          pe_id: process.env.APITXT_PE_ID.trim(),
        });
        const res = await fetch(msgEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: formBody.toString(),
        });
        if (!res.ok) {
          status = 'FAILED';
          errorMessage = `Gateway HTTP ${res.status}`;
          sentAt = null;
        }
      } catch (err: any) {
        status = 'FAILED';
        errorMessage = err?.message || 'Driver SMS delivery error';
        sentAt = null;
      }
    }

    const notif = await db.gatePassNotification.create({
      data: {
        tenantId,
        gatePassId: pass.id,
        channel: pass.driverPhone ? 'DRIVER_SMS' : 'DRIVER_APP',
        recipientName: pass.driverName || 'Assigned Driver',
        recipientPhone: pass.driverPhone || null,
        driverMembershipId: pass.driverMembershipId || null,
        payloadSummary: summary,
        status,
        errorMessage,
        sentAt,
      },
    });

    await this.writeAudit(db, {
      tenantId,
      gatePassId: pass.id,
      action: status === 'SENT' ? 'NOTIFICATION_SENT' : 'NOTIFICATION_FAILED',
      details: {
        notificationId: notif.id,
        driverName: pass.driverName,
        status,
        errorMessage,
      },
    });

    return notif;
  }

  async getDashboard(tenantId: string) {
    const { db, tenant } = await this.getTenantMeta(tenantId);
    const todayStr = this.getSchoolDateStr();
    const now = new Date();

    // Auto-mark expired passes that are still APPROVED/PENDING past validUntil
    await db.gatePass.updateMany({
      where: {
        tenantId,
        deletedAt: null,
        status: { in: ['APPROVED', 'PENDING_APPROVAL', 'PENDING_OTP'] },
        validUntil: { lt: now },
      },
      data: { status: 'EXPIRED' },
    });

    const [
      totalGenerated,
      studentToday,
      staffToday,
      pendingCount,
      approvedCount,
      studentsOutsideCount,
      exitCompletedToday,
      recentStudents,
      recentStaff,
      purposes,
    ] = await Promise.all([
      db.gatePass.count({ where: { tenantId, deletedAt: null } }),
      db.gatePass.count({
        where: { tenantId, deletedAt: null, category: 'STUDENT', requestDate: todayStr },
      }),
      db.gatePass.count({
        where: { tenantId, deletedAt: null, category: 'STAFF', requestDate: todayStr },
      }),
      db.gatePass.count({
        where: {
          tenantId,
          deletedAt: null,
          status: { in: ['PENDING_OTP', 'PENDING_APPROVAL'] },
        },
      }),
      db.gatePass.count({
        where: { tenantId, deletedAt: null, status: 'APPROVED' },
      }),
      db.gatePass.count({
        where: {
          tenantId,
          deletedAt: null,
          category: 'STUDENT',
          status: 'EXIT_COMPLETED',
          willReturnToCampus: true,
          returnedAt: null,
        },
      }),
      db.gateExitTransaction.count({
        where: {
          tenantId,
          actualExitAt: { gte: new Date(`${todayStr}T00:00:00.000Z`) },
        },
      }),
      db.gatePass.findMany({
        where: { tenantId, deletedAt: null, category: 'STUDENT' },
        orderBy: { createdAt: 'desc' },
        take: 8,
        include: { exitTransaction: true },
      }),
      db.gatePass.findMany({
        where: { tenantId, deletedAt: null, category: 'STAFF' },
        orderBy: { createdAt: 'desc' },
        take: 8,
        include: { exitTransaction: true },
      }),
      this.ensurePurposes(db, tenantId),
    ]);

    return {
      success: true,
      school: this.formatSchoolMeta(tenant),
      summary: {
        totalGenerated,
        studentToday,
        staffToday,
        pendingCount,
        approvedCount,
        studentsOutsideCount,
        exitCompletedToday,
      },
      recentStudents,
      recentStaff,
      purposes,
    };
  }

  async listPasses(
    tenantId: string,
    query: {
      category?: string;
      status?: string;
      purpose?: string;
      fromDate?: string;
      toDate?: string;
      search?: string;
      page?: string;
      limit?: string;
    }
  ) {
    const { db, tenant } = await this.getTenantMeta(tenantId);
    const now = new Date();
    await db.gatePass.updateMany({
      where: {
        tenantId,
        deletedAt: null,
        status: { in: ['APPROVED', 'PENDING_APPROVAL', 'PENDING_OTP'] },
        validUntil: { lt: now },
      },
      data: { status: 'EXPIRED' },
    });

    const page = Math.max(1, Number(query.page || 1) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit || 20) || 20));
    const where: any = { tenantId, deletedAt: null };

    if (query.category && ['STUDENT', 'STAFF', 'VISITOR'].includes(query.category.toUpperCase())) {
      where.category = query.category.toUpperCase();
    }
    if (query.status && query.status !== 'ALL') {
      where.status = query.status.toUpperCase();
    }
    if (query.purpose && query.purpose !== 'ALL') {
      where.purpose = query.purpose;
    }
    if (query.fromDate || query.toDate) {
      where.requestDate = {};
      if (query.fromDate) where.requestDate.gte = query.fromDate;
      if (query.toDate) where.requestDate.lte = query.toDate;
    }
    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { personName: { contains: q, mode: 'insensitive' } },
        { personCode: { contains: q, mode: 'insensitive' } },
        { passNo: { contains: q, mode: 'insensitive' } },
        { classOrDepartment: { contains: q, mode: 'insensitive' } },
        { purpose: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [total, passes, purposes] = await Promise.all([
      db.gatePass.count({ where }),
      db.gatePass.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          approvals: { orderBy: { createdAt: 'asc' } },
          exitTransaction: true,
          notifications: { orderBy: { createdAt: 'desc' } },
          qrToken: { select: { tokenPrefix: true, expiresAt: true, consumedAt: true, revokedAt: true } },
        },
      }),
      this.ensurePurposes(db, tenantId),
    ]);

    return {
      success: true,
      school: this.formatSchoolMeta(tenant),
      passes,
      purposes,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getPassById(tenantId: string, id: string) {
    const { db, tenant } = await this.getTenantMeta(tenantId);
    const pass = await db.gatePass.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: {
        approvals: { orderBy: { createdAt: 'asc' } },
        exitTransaction: true,
        notifications: { orderBy: { createdAt: 'desc' } },
        auditLogs: { orderBy: { createdAt: 'desc' }, take: 25 },
        qrToken: { select: { tokenPrefix: true, expiresAt: true, consumedAt: true, revokedAt: true } },
      },
    });
    if (!pass) {
      throw new NotFoundException('Gate pass not found.');
    }
    return {
      success: true,
      school: this.formatSchoolMeta(tenant),
      pass,
    };
  }

  async lookup(tenantId: string, type: string, q?: string) {
    const { db, tenant } = await this.getTenantMeta(tenantId);
    const query = (q || '').trim();
    const upperType = (type || 'STUDENT').toUpperCase();

    const settings =
      tenant.systemSettings && typeof tenant.systemSettings === 'object'
        ? (tenant.systemSettings as Record<string, any>)
        : {};
    const transportVehicles = Array.isArray(settings.transportErp?.vehicles)
      ? settings.transportErp.vehicles
      : [];

    const drivers = transportVehicles.map((v: any) => ({
      busId: v.id,
      vehicleNo: v.vehicleNo || '',
      driverName: v.driverName || 'Driver',
      driverPhone: v.driverPhone || '',
      driverMembershipId: v.driverMembershipId || '',
      label: `${v.driverName || 'Driver'} (${v.vehicleNo || 'Bus'})`,
    }));

    let purposes = DEFAULT_PURPOSES.map((label, i) => ({
      id: `default-${i}`,
      label,
    }));
    try {
      purposes = await this.ensurePurposes(db, tenantId);
    } catch {
      // Fallback if Prisma client needs restart after schema push
    }

    if (upperType === 'STAFF') {
      const memberships = await db.tenantMembership.findMany({
        where: {
          tenantId,
          isActive: true,
          role: { notIn: ['STUDENT', 'PARENT', 'PLATFORM_SUPER_ADMIN'] },
        },
        include: {
          user: {
            select: { id: true, name: true, email: true, image: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      const mapped = memberships.map((m: any, idx: number) => {
        const scope = (m.assignedScope as Record<string, any>) || {};
        const staffPhone = String(scope.phone || '').trim();
        const staffCode =
          String(scope.employeeId || '').trim() ||
          `EMP-${String(idx + 1).padStart(4, '0')}`;
        const department =
          String(scope.department || '').trim() ||
          (m.role === 'TEACHER' ? 'Academics' : 'Administration');
        const designation = m.designation || m.role.replace(/_/g, ' ');
        const photoUrl = String(scope.avatarUrl || m.user?.image || '').trim();

        return {
          id: m.id,
          staffMembershipId: m.id,
          staffCode,
          name: m.user?.name || 'Staff Member',
          email: m.user?.email || '',
          department,
          designation,
          photoUrl,
          hasMobile: Boolean(staffPhone),
          maskedMobile: staffPhone ? this.maskMobile(staffPhone) : '',
          _rawPhone: staffPhone,
        };
      });

      const qLower = query.toLowerCase();
      const filtered = qLower
        ? mapped.filter((st: any) =>
            `${st.name} ${st.staffCode} ${st.department} ${st.designation} ${st.email} ${st._rawPhone}`
              .toLowerCase()
              .includes(qLower)
          )
        : mapped;

      return {
        success: true,
        items: filtered.slice(0, 25).map(({ _rawPhone, email, ...rest }: any) => rest),
        drivers,
        purposes,
      };
    }

    const students = await db.student.findMany({
      where: {
        tenantId,
        recordType: 'REGULAR',
        status: { notIn: ['ALUMNI', 'TRANSFERRED', 'INACTIVE'] },
        ...(query
          ? {
              OR: [
                { admissionNo: { contains: query, mode: 'insensitive' } },
                { firstName: { contains: query, mode: 'insensitive' } },
                { lastName: { contains: query, mode: 'insensitive' } },
                { section: { class: { name: { contains: query, mode: 'insensitive' } } } },
                { guardians: { some: { fullName: { contains: query, mode: 'insensitive' } } } },
                { guardians: { some: { phone: { contains: query } } } },
              ],
            }
          : {}),
      },
      include: {
        section: { include: { class: true } },
        guardians: { orderBy: { isPrimary: 'desc' } },
      },
      take: 25,
      orderBy: { createdAt: 'desc' },
    });

    return {
      success: true,
      items: students.map((s: any) => {
        const father = s.guardians.find((g: any) =>
          String(g.relation || '').toUpperCase().includes('FATHER')
        );
        const mother = s.guardians.find((g: any) =>
          String(g.relation || '').toUpperCase().includes('MOTHER')
        );
        const primary = s.guardians.find((g: any) => g.isPrimary) || s.guardians[0];
        const mobile = father?.phone || primary?.phone || mother?.phone || '';
        const cleanLast = s.lastName && s.lastName !== '-' ? s.lastName : '';
        return {
          id: s.id,
          studentId: s.id,
          admissionNo: s.admissionNo,
          name: [s.firstName, cleanLast].filter(Boolean).join(' '),
          className: s.section?.class?.name || '',
          sectionName: s.section?.name || '',
          classOrDepartment: [s.section?.class?.name, s.section?.name].filter(Boolean).join('-'),
          fatherName: father?.fullName || primary?.fullName || '',
          motherName: mother?.fullName || '',
          photoUrl: s.photoUrl || '',
          hasMobile: Boolean(mobile),
          maskedMobile: mobile ? this.maskMobile(mobile) : '',
        };
      }),
      drivers,
      purposes,
    };
  }

  async sendOtp(tenantId: string, user: JwtPayload, body: any) {
    const { db, tenant } = await this.getTenantMeta(tenantId);
    const category = String(body?.category || 'STUDENT').toUpperCase();

    let targetKey = '';
    let personName = '';
    let registeredMobile = '';

    if (category === 'STUDENT') {
      const studentId = String(body?.studentId || '').trim();
      if (!studentId) {
        throw new BadRequestException('Please select a valid student first.');
      }
      const student = await db.student.findFirst({
        where: { id: studentId, tenantId, recordType: 'REGULAR' },
        include: { guardians: { orderBy: { isPrimary: 'desc' } } },
      });
      if (!student) {
        throw new NotFoundException('Student record not found.');
      }
      if (student.status !== 'ACTIVE') {
        throw new BadRequestException('Cannot issue Gate Pass for an inactive student.');
      }
      const father = student.guardians.find((g: any) =>
        String(g.relation || '').toUpperCase().includes('FATHER')
      );
      const primary = student.guardians.find((g: any) => g.isPrimary) || student.guardians[0];
      registeredMobile = (father?.phone || primary?.phone || '').trim();
      if (!registeredMobile) {
        throw new BadRequestException(
          'Registered parent mobile number is missing in student records. Please update guardian details first.'
        );
      }
      targetKey = `STUDENT:${student.id}`;
      personName = [student.firstName, student.lastName !== '-' ? student.lastName : '']
        .filter(Boolean)
        .join(' ');
    } else {
      const staffMembershipId = String(body?.staffMembershipId || '').trim();
      if (!staffMembershipId) {
        throw new BadRequestException('Please select a valid staff member first.');
      }
      const staff = await db.tenantMembership.findFirst({
        where: { id: staffMembershipId, tenantId, isActive: true },
        include: { user: true },
      });
      if (!staff || !staff.user) {
        throw new NotFoundException('Active staff record not found.');
      }
      const staffScope = (staff.assignedScope as Record<string, any>) || {};
      registeredMobile = String(staffScope.phone || '').trim();
      if (!registeredMobile) {
        throw new BadRequestException(
          'Registered staff mobile number is missing in staff profile.'
        );
      }
      targetKey = `STAFF:${staff.id}`;
      personName = staff.user.name || 'Staff Member';
    }

    // Cooldown & rate-limit check
    const recent = await db.gatePassOtpVerification.findFirst({
      where: { tenantId, targetKey },
      orderBy: { createdAt: 'desc' },
    });
    if (recent && Date.now() - recent.lastSentAt.getTime() < OTP_RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil(
        (OTP_RESEND_COOLDOWN_MS - (Date.now() - recent.lastSentAt.getTime())) / 1000
      );
      throw new BadRequestException(`Please wait ${waitSec}s before requesting another OTP.`);
    }

    const thirtyMinsAgo = new Date(Date.now() - 30 * 60 * 1000);
    const recentCount = await db.gatePassOtpVerification.count({
      where: { tenantId, targetKey, createdAt: { gte: thirtyMinsAgo } },
    });
    if (recentCount >= OTP_MAX_RESENDS_WINDOW) {
      throw new BadRequestException('Too many OTP requests. Please try again after 30 minutes.');
    }

    // Invalidate all previous unverified OTPs for this target
    await db.gatePassOtpVerification.updateMany({
      where: { tenantId, targetKey, verifiedAt: null, invalidatedAt: null },
      data: { invalidatedAt: new Date() },
    });

    const code = String(crypto.randomInt(100000, 1000000));
    const otpHash = this.hashOtp(tenantId, targetKey, code);
    const maskedMobile = this.maskMobile(registeredMobile);
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);

    const smsResult = await this.dispatchSmsOtp(
      tenant.name,
      registeredMobile,
      code,
      personName
    );

    const record = await db.gatePassOtpVerification.create({
      data: {
        tenantId,
        targetKey,
        maskedMobile,
        otpHash,
        expiresAt,
        attempts: 0,
        maxAttempts: OTP_MAX_ATTEMPTS,
        resendCount: recentCount + 1,
        providerStatus: smsResult.smsDispatched
          ? 'SENT'
          : smsResult.providerConfigured
            ? 'FAILED'
            : 'NOT_CONFIGURED',
        providerResponse: smsResult.note,
      },
    });

    await this.writeAudit(db, {
      tenantId,
      action: 'OTP_SENT',
      actorUserId: user.sub,
      actorName: user.name,
      actorRole: user.role,
      details: {
        targetKey,
        maskedMobile,
        providerStatus: record.providerStatus,
      },
    });

    return {
      success: smsResult.smsDispatched,
      otpSessionId: record.id,
      maskedMobile,
      expiresAt: expiresAt.toISOString(),
      cooldownSeconds: 30,
      providerConfigured: smsResult.providerConfigured,
      smsDispatched: smsResult.smsDispatched,
      message: smsResult.note,
    };
  }

  async verifyOtp(tenantId: string, user: JwtPayload, body: any) {
    const { db } = await this.getTenantMeta(tenantId);
    const otpSessionId = String(body?.otpSessionId || '').trim();
    const code = String(body?.otp || '').trim();
    if (!otpSessionId || !/^\d{6}$/.test(code)) {
      throw new BadRequestException('Valid OTP session and 6-digit OTP are required.');
    }

    const record = await db.gatePassOtpVerification.findFirst({
      where: { id: otpSessionId, tenantId },
    });
    if (!record) {
      throw new NotFoundException('OTP session not found. Please request a new OTP.');
    }
    if (record.invalidatedAt) {
      throw new BadRequestException('This OTP was invalidated because a newer OTP was requested.');
    }
    if (record.verifiedAt) {
      return {
        success: true,
        otpSessionId: record.id,
        verifiedAt: record.verifiedAt.toISOString(),
        message: 'OTP already verified.',
      };
    }
    if (record.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('OTP has expired. Please request a new OTP.');
    }
    if (record.attempts >= record.maxAttempts) {
      throw new BadRequestException('Maximum OTP attempts exceeded. Please request a new OTP.');
    }

    const expectedHash = this.hashOtp(tenantId, record.targetKey, code);
    const isMatch = crypto.timingSafeEqual(
      Buffer.from(expectedHash, 'hex'),
      Buffer.from(record.otpHash, 'hex')
    );

    if (!isMatch) {
      const nextAttempts = record.attempts + 1;
      await db.gatePassOtpVerification.update({
        where: { id: record.id },
        data: { attempts: nextAttempts },
      });
      await this.writeAudit(db, {
        tenantId,
        action: 'OTP_FAILED',
        actorUserId: user.sub,
        actorName: user.name,
        actorRole: user.role,
        details: { targetKey: record.targetKey, attempts: nextAttempts },
      });
      throw new BadRequestException(
        `Invalid OTP. ${Math.max(0, record.maxAttempts - nextAttempts)} attempts remaining.`
      );
    }

    const verifiedAt = new Date();
    await db.gatePassOtpVerification.update({
      where: { id: record.id },
      data: { verifiedAt },
    });

    await this.writeAudit(db, {
      tenantId,
      action: 'OTP_VERIFIED',
      actorUserId: user.sub,
      actorName: user.name,
      actorRole: user.role,
      details: { targetKey: record.targetKey, maskedMobile: record.maskedMobile },
    });

    return {
      success: true,
      otpSessionId: record.id,
      verifiedAt: verifiedAt.toISOString(),
      message: 'OTP verified successfully.',
    };
  }

  async createPass(tenantId: string, user: JwtPayload, body: any) {
    const { db, tenant } = await this.getTenantMeta(tenantId);
    const category = String(body?.category || 'STUDENT').toUpperCase() as GatePassCategory;
    const purpose = String(body?.purpose || '').trim();
    const reason = String(body?.reason || '').trim();
    const remarks = String(body?.remarks || '').trim() || null;
    const requestDate = String(body?.requestDate || this.getSchoolDateStr()).trim();
    const requestTime = String(body?.requestTime || this.getSchoolTimeStr()).trim();
    const approvalPolicy = String(
      body?.approvalPolicy || 'DIRECT'
    ).toUpperCase() as GatePassApprovalPolicy;
    const withoutOtp = Boolean(body?.withoutOtp);
    const otpSessionId = String(body?.otpSessionId || '').trim();

    if (!purpose || !reason) {
      throw new BadRequestException('Purpose and Reason for Departure are required.');
    }

    let personName = '';
    let personCode = '';
    let classOrDepartment = '';
    let fatherName = '';
    let motherName = '';
    let photoUrl = '';
    let registeredMobile = '';
    let maskedMobile = '';
    let studentId: string | null = null;
    let staffMembershipId: string | null = null;
    let targetKey = '';

    if (category === 'STUDENT') {
      studentId = String(body?.studentId || '').trim();
      if (!studentId) throw new BadRequestException('Please select a student.');
      const student = await db.student.findFirst({
        where: { id: studentId, tenantId, recordType: 'REGULAR' },
        include: {
          section: { include: { class: true } },
          guardians: { orderBy: { isPrimary: 'desc' } },
        },
      });
      if (!student) throw new NotFoundException('Student not found.');
      if (student.status !== 'ACTIVE') {
        throw new BadRequestException('Cannot generate pass for an inactive student.');
      }
      const father = student.guardians.find((g: any) =>
        String(g.relation || '').toUpperCase().includes('FATHER')
      );
      const mother = student.guardians.find((g: any) =>
        String(g.relation || '').toUpperCase().includes('MOTHER')
      );
      const primary = student.guardians.find((g: any) => g.isPrimary) || student.guardians[0];
      registeredMobile = (father?.phone || primary?.phone || mother?.phone || '').trim();
      maskedMobile = registeredMobile ? this.maskMobile(registeredMobile) : '';
      const cleanLast = student.lastName && student.lastName !== '-' ? student.lastName : '';
      personName = [student.firstName, cleanLast].filter(Boolean).join(' ');
      personCode = student.admissionNo;
      classOrDepartment = [student.section?.class?.name, student.section?.name]
        .filter(Boolean)
        .join('-');
      fatherName = father?.fullName || primary?.fullName || '';
      motherName = mother?.fullName || '';
      photoUrl = student.photoUrl || '';
      targetKey = `STUDENT:${student.id}`;
    } else {
      staffMembershipId = String(body?.staffMembershipId || '').trim();
      if (!staffMembershipId) throw new BadRequestException('Please select a staff member.');
      const staff = await db.tenantMembership.findFirst({
        where: { id: staffMembershipId, tenantId, isActive: true },
        include: { user: true },
      });
      if (!staff || !staff.user) throw new NotFoundException('Active staff member not found.');
      const staffScope = (staff.assignedScope as Record<string, any>) || {};
      registeredMobile = String(staffScope.phone || '').trim();
      maskedMobile = registeredMobile ? this.maskMobile(registeredMobile) : '';
      personName = staff.user.name || 'Staff Member';
      personCode =
        String(staffScope.employeeId || '').trim() ||
        String(body?.staffCode || '').trim() ||
        `EMP-${staff.id.slice(0, 4).toUpperCase()}`;
      classOrDepartment =
        String(staffScope.department || '').trim() ||
        staff.designation ||
        staff.role.replace(/_/g, ' ');
      photoUrl = String(staffScope.avatarUrl || staff.user.image || '').trim();
      targetKey = `STAFF:${staff.id}`;
    }

    // Prevent duplicate rapid submission within 15 seconds
    const fifteenSecAgo = new Date(Date.now() - 15000);
    const duplicate = await db.gatePass.findFirst({
      where: {
        tenantId,
        deletedAt: null,
        personCode,
        purpose,
        requestDate,
        createdAt: { gte: fifteenSecAgo },
      },
    });
    if (duplicate) {
      throw new ConflictException(
        `Duplicate submission prevented. Gate Pass ${duplicate.passNo} was just created.`
      );
    }

    // Validate OTP unless emergency/withoutOtp override by authorized role
    let otpVerified = false;
    if (otpSessionId) {
      const otpRec = await db.gatePassOtpVerification.findFirst({
        where: { id: otpSessionId, tenantId, targetKey },
      });
      if (otpRec && otpRec.verifiedAt && !otpRec.invalidatedAt) {
        otpVerified = true;
      }
    }

    if (!otpVerified && !withoutOtp) {
      throw new BadRequestException('OTP verification is required before generating this Gate Pass.');
    }

    const canDirectApprove = ['PRINCIPAL', 'VICE_PRINCIPAL', 'GATE_OPERATOR'].includes(user.role);
    let status: GatePassStatus = 'PENDING_APPROVAL';
    let approvedByUserId: string | null = null;
    let approvedByName: string | null = null;
    let approvedAt: Date | null = null;

    const isPrincipalUser = ['PRINCIPAL', 'VICE_PRINCIPAL'].includes(user.role);
    if (
      canDirectApprove &&
      (approvalPolicy === 'DIRECT' ||
        approvalPolicy === 'EMERGENCY' ||
        (approvalPolicy === 'ADMIN' && otpVerified) ||
        (approvalPolicy === 'PRINCIPAL' && isPrincipalUser))
    ) {
      status = 'APPROVED';
      approvedByUserId = user.sub;
      approvedByName = user.name || user.role;
      approvedAt = new Date();
    }

    const requestedExitAt = new Date(`${requestDate}T${requestTime}:00+05:30`);
    const nowMs = Date.now();
    const validBase = Number.isNaN(requestedExitAt.getTime()) ? new Date(nowMs) : requestedExitAt;
    const validUntil = new Date(Math.max(validBase.getTime(), nowMs) + 12 * 60 * 60 * 1000);

    // Lookup driver details if selected
    let busId: string | null = body?.busId ? String(body.busId) : null;
    let busLabel: string | null = null;
    let driverName: string | null = null;
    let driverPhone: string | null = null;
    let driverMembershipId: string | null = null;

    if (busId) {
      const settings =
        tenant.systemSettings && typeof tenant.systemSettings === 'object'
          ? (tenant.systemSettings as Record<string, any>)
          : {};
      const vehicles = Array.isArray(settings.transportErp?.vehicles)
        ? settings.transportErp.vehicles
        : [];
      const found = vehicles.find((v: any) => v.id === busId);
      if (found) {
        driverName = found.driverName || null;
        driverPhone = found.driverPhone || null;
        driverMembershipId = found.driverMembershipId || null;
        busLabel = `${found.driverName || 'Driver'} (${found.vehicleNo || 'Bus'})`;
      }
    }

    const year = new Date().getUTCFullYear();
    const count = await db.gatePass.count({ where: { tenantId } });
    const passNo = `GP-${year}-${String(count + 1).padStart(5, '0')}`;
    const qr = this.generateQrToken(tenantId, passNo);

    const created = await db.$transaction(async (tx: any) => {
      const pass = await tx.gatePass.create({
        data: {
          tenantId,
          passNo,
          category,
          studentId,
          staffMembershipId,
          personName,
          personCode,
          classOrDepartment,
          fatherName: fatherName || null,
          motherName: motherName || null,
          photoUrl: photoUrl || null,
          registeredMobile: registeredMobile || null,
          maskedMobile: maskedMobile || null,
          purpose,
          reason,
          remarks,
          requestDate,
          requestTime,
          requestedExitAt: validBase,
          validUntil,
          assignedGateName: String(body?.assignedGateName || 'Main Gate'),
          busId,
          busLabel,
          driverName,
          driverPhone,
          driverMembershipId,
          accompanyingPerson: body?.accompanyingPerson ? String(body.accompanyingPerson) : null,
          authorizedPersonName: body?.authorizedPersonName ? String(body.authorizedPersonName) : null,
          approvalPolicy,
          status,
          otpVerified,
          withoutOtp: !otpVerified && withoutOtp,
          willReturnToCampus: Boolean(body?.willReturnToCampus),
          expectedReturn: body?.expectedReturn ? String(body.expectedReturn) : null,
          issuedByUserId: user.sub,
          issuedByName: user.name || user.role,
          approvedByUserId,
          approvedByName,
          approvedAt,
        },
      });

      if (otpSessionId && otpVerified) {
        await tx.gatePassOtpVerification.updateMany({
          where: { id: otpSessionId, tenantId },
          data: { gatePassId: pass.id },
        });
      }

      await tx.gatePassQrToken.create({
        data: {
          tenantId,
          gatePassId: pass.id,
          tokenHash: qr.tokenHash,
          tokenPrefix: qr.tokenPrefix,
          expiresAt: validUntil,
        },
      });

      await tx.gatePassApproval.create({
        data: {
          tenantId,
          gatePassId: pass.id,
          action: status === 'APPROVED' ? 'APPROVED' : 'SUBMITTED',
          actorUserId: user.sub,
          actorName: user.name || user.role,
          actorRole: user.role,
          remarks:
            status === 'APPROVED'
              ? `Direct ${approvalPolicy.toLowerCase()} approval`
              : `Awaiting ${approvalPolicy} approval`,
        },
      });

      return pass;
    });

    await this.writeAudit(db, {
      tenantId,
      gatePassId: created.id,
      action: 'PASS_CREATED',
      actorUserId: user.sub,
      actorName: user.name,
      actorRole: user.role,
      gateName: created.assignedGateName,
      details: { passNo, category, status, otpVerified, approvalPolicy },
    });

    let notification: any = null;
    if (status === 'APPROVED' && (driverName || busId)) {
      notification = await this.dispatchDriverNotification(db, tenantId, created);
    }

    return {
      success: true,
      pass: created,
      qrToken: qr.rawToken,
      school: this.formatSchoolMeta(tenant),
      notification,
    };
  }

  async approveOrReject(
    tenantId: string,
    user: JwtPayload,
    id: string,
    decision: 'APPROVE' | 'REJECT' | 'CANCEL',
    remarks?: string
  ) {
    const { db } = await this.getTenantMeta(tenantId);
    const pass = await db.gatePass.findFirst({ where: { id, tenantId, deletedAt: null } });
    if (!pass) throw new NotFoundException('Gate pass not found.');

    if (pass.status === 'EXIT_COMPLETED') {
      throw new BadRequestException('Exit has already been completed for this pass.');
    }

    if (decision === 'APPROVE') {
      if (pass.approvalPolicy === 'PRINCIPAL' && !['PRINCIPAL', 'VICE_PRINCIPAL'].includes(user.role)) {
        throw new ForbiddenException('Only Principal or Vice Principal can approve this pass.');
      }
      const updated = await db.gatePass.update({
        where: { id },
        data: {
          status: 'APPROVED',
          approvedByUserId: user.sub,
          approvedByName: user.name || user.role,
          approvedAt: new Date(),
        },
      });
      await db.gatePassApproval.create({
        data: {
          tenantId,
          gatePassId: id,
          action: 'APPROVED',
          actorUserId: user.sub,
          actorName: user.name || user.role,
          actorRole: user.role,
          remarks: remarks || 'Approved',
        },
      });
      await this.writeAudit(db, {
        tenantId,
        gatePassId: id,
        action: 'PASS_APPROVED',
        actorUserId: user.sub,
        actorName: user.name,
        actorRole: user.role,
      });
      const notification = await this.dispatchDriverNotification(db, tenantId, updated);
      return { success: true, pass: updated, notification };
    }

    const nextStatus: GatePassStatus = decision === 'REJECT' ? 'REJECTED' : 'CANCELLED';
    const updated = await db.gatePass.update({
      where: { id },
      data: {
        status: nextStatus,
        ...(decision === 'REJECT'
          ? { rejectedReason: remarks || 'Rejected by administrator' }
          : { cancelledReason: remarks || 'Cancelled' }),
      },
    });
    await db.gatePassQrToken.updateMany({
      where: { gatePassId: id, tenantId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await db.gatePassApproval.create({
      data: {
        tenantId,
        gatePassId: id,
        action: nextStatus,
        actorUserId: user.sub,
        actorName: user.name || user.role,
        actorRole: user.role,
        remarks: remarks || nextStatus,
      },
    });
    await this.writeAudit(db, {
      tenantId,
      gatePassId: id,
      action: decision === 'REJECT' ? 'PASS_REJECTED' : 'PASS_CANCELLED',
      actorUserId: user.sub,
      actorName: user.name,
      actorRole: user.role,
      details: { remarks },
    });
    return { success: true, pass: updated };
  }

  async addPurpose(tenantId: string, label: string) {
    const { db } = await this.getTenantMeta(tenantId);
    const clean = label.trim();
    if (!clean) throw new BadRequestException('Purpose label is required.');
    const created = await db.gatePassPurpose.upsert({
      where: { tenantId_label: { tenantId, label: clean } },
      update: { isActive: true },
      create: { tenantId, label: clean, isActive: true, sortOrder: 50 },
    });
    return { success: true, purpose: created };
  }

  async removePurpose(tenantId: string, id: string) {
    const { db } = await this.getTenantMeta(tenantId);
    await db.gatePassPurpose.updateMany({
      where: { id, tenantId },
      data: { isActive: false },
    });
    return { success: true };
  }

  async listGuards(tenantId: string) {
    const { db } = await this.getTenantMeta(tenantId);
    const [assignments, memberships] = await Promise.all([
      db.gateGuardAssignment.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
      }),
      db.tenantMembership.findMany({
        where: { tenantId, isActive: true, role: 'GATE_OPERATOR' },
        include: { user: { select: { id: true, name: true, email: true } } },
      }),
    ]);
    return {
      success: true,
      assignments,
      guardUsers: memberships.map((m: any) => ({
        membershipId: m.id,
        userId: m.userId,
        name: m.user?.name || 'Guard',
        email: m.user?.email || '',
        phone: String((m.assignedScope as any)?.phone || ''),
      })),
    };
  }

  async assignGuard(tenantId: string, actor: JwtPayload, body: any) {
    const { db } = await this.getTenantMeta(tenantId);
    const guardUserId = String(body?.guardUserId || '').trim();
    const gateName = String(body?.gateName || 'Main Gate').trim();
    if (!guardUserId) throw new BadRequestException('Guard user is required.');

    const membership = await db.tenantMembership.findFirst({
      where: { tenantId, userId: guardUserId, isActive: true },
      include: { user: true },
    });
    if (!membership || !membership.user) {
      throw new NotFoundException('Active guard user not found in this school.');
    }

    const guardCode =
      String(body?.guardCode || '').trim() || `GRD-${guardUserId.slice(0, 5).toUpperCase()}`;

    const assignment = await db.gateGuardAssignment.upsert({
      where: { tenantId_guardUserId: { tenantId, guardUserId } },
      update: {
        guardName: membership.user.name,
        guardCode,
        gateName,
        isActive: body?.isActive !== undefined ? Boolean(body.isActive) : true,
        assignedById: actor.sub,
      },
      create: {
        tenantId,
        guardUserId,
        guardName: membership.user.name,
        guardCode,
        gateName,
        isActive: true,
        assignedById: actor.sub,
      },
    });

    return { success: true, assignment };
  }

  async getGuardPortalHome(tenantId: string, user: JwtPayload) {
    const { db, tenant } = await this.getTenantMeta(tenantId);
    const assignment = await db.gateGuardAssignment.findFirst({
      where: { tenantId, guardUserId: user.sub, isActive: true },
    });

    const todayStr = this.getSchoolDateStr();
    const [totalPass, studentToday, staffToday, exitsCompleted, pendingCount, recentExits] =
      await Promise.all([
        db.gatePass.count({ where: { tenantId, deletedAt: null, requestDate: todayStr } }),
        db.gatePass.count({
          where: { tenantId, deletedAt: null, category: 'STUDENT', requestDate: todayStr },
        }),
        db.gatePass.count({
          where: { tenantId, deletedAt: null, category: 'STAFF', requestDate: todayStr },
        }),
        db.gateExitTransaction.count({
          where: { tenantId, actualExitAt: { gte: new Date(`${todayStr}T00:00:00+05:30`) } },
        }),
        db.gatePass.count({
          where: { tenantId, deletedAt: null, status: { in: ['PENDING_OTP', 'PENDING_APPROVAL'] } },
        }),
        db.gateExitTransaction.findMany({
          where: { tenantId },
          orderBy: { actualExitAt: 'desc' },
          take: 10,
          include: {
            gatePass: { select: { photoUrl: true, category: true } },
          },
        }),
      ]);

    return {
      success: true,
      school: this.formatSchoolMeta(tenant),
      guard: {
        userId: user.sub,
        name: user.name || 'Guard',
        role: user.role,
        guardCode: assignment?.guardCode || `GRD-${user.sub.slice(0, 5).toUpperCase()}`,
        gateName: assignment?.gateName || 'Main Gate',
      },
      summary: {
        totalPass,
        studentToday,
        staffToday,
        exitsCompleted,
        pendingCount,
      },
      recentExits,
    };
  }

  async verifyQrForGuard(tenantId: string, user: JwtPayload, rawCode: string) {
    const { db } = await this.getTenantMeta(tenantId);
    const code = String(rawCode || '').trim();
    if (!code) {
      throw new BadRequestException('QR code token is required.');
    }

    const assignment = await db.gateGuardAssignment.findFirst({
      where: { tenantId, guardUserId: user.sub },
    });
    if (user.role === 'GATE_OPERATOR' && assignment && !assignment.isActive) {
      throw new ForbiddenException('Your guard account is currently disabled for gate scanning.');
    }
    const guardGate = assignment?.gateName || 'Main Gate';
    const guardCode = assignment?.guardCode || `GRD-${user.sub.slice(0, 5).toUpperCase()}`;

    // Support both signed SRPSGP.<rand>.<sig> token AND fallback passNo lookup
    const tokenHash = this.hashQrToken(code);
    const qrRec = await db.gatePassQrToken.findFirst({
      where: { tenantId, tokenHash },
      include: {
        gatePass: {
          include: { exitTransaction: true },
        },
      },
    });

    const pass =
      qrRec?.gatePass ||
      (await db.gatePass.findFirst({
        where: { tenantId, passNo: code, deletedAt: null },
        include: { exitTransaction: true, qrToken: true },
      }));

    if (!pass || pass.deletedAt) {
      await this.writeAudit(db, {
        tenantId,
        action: 'QR_SCANNED',
        actorUserId: user.sub,
        actorName: user.name,
        actorRole: user.role,
        gateName: guardGate,
        details: { result: 'INVALID', codePrefix: code.slice(0, 14) },
      });
      return {
        success: false,
        verificationStatus: 'INVALID',
        headline: 'INVALID GATE PASS',
        message: 'No matching gate pass found for this QR code.',
        allowExit: false,
      };
    }

    const basePayload = {
      passId: pass.id,
      passNo: pass.passNo,
      category: pass.category,
      personName: pass.personName,
      personCode: pass.personCode,
      classOrDepartment: pass.classOrDepartment,
      fatherName: pass.fatherName,
      photoUrl: pass.photoUrl,
      purpose: pass.purpose,
      reason: pass.reason,
      requestDate: pass.requestDate,
      requestTime: pass.requestTime,
      approvedByName: pass.approvedByName,
      approvedAt: pass.approvedAt,
      assignedGateName: pass.assignedGateName,
      verifiedByGuardName: user.name || 'Guard',
      guardCode,
      guardGate,
      serverTime: new Date().toISOString(),
    };

    const fail = async (verificationStatus: string, headline: string, message: string) => {
      await this.writeAudit(db, {
        tenantId,
        gatePassId: pass.id,
        action: 'EXIT_BLOCKED',
        actorUserId: user.sub,
        actorName: user.name,
        actorRole: user.role,
        gateName: guardGate,
        details: { verificationStatus, passNo: pass.passNo },
      });
      return {
        success: false,
        verificationStatus,
        headline,
        message,
        allowExit: false,
        pass: basePayload,
      };
    };

    if (pass.exitTransaction || pass.status === 'EXIT_COMPLETED') {
      return fail(
        'ALREADY_USED',
        'EXIT ALREADY RECORDED',
        `Exit was already completed at ${new Date(
          pass.exitTransaction?.actualExitAt || pass.updatedAt
        ).toLocaleString()}.`
      );
    }
    if (pass.status === 'CANCELLED' || qrRec?.revokedAt) {
      return fail(
        'CANCELLED',
        'PASS CANCELLED – CONTACT ADMIN',
        pass.cancelledReason || 'This gate pass has been cancelled.'
      );
    }
    if (pass.status === 'REJECTED') {
      return fail(
        'REJECTED',
        'PASS REJECTED – EXIT NOT ALLOWED',
        pass.rejectedReason || 'This gate pass was rejected.'
      );
    }
    if (!pass.otpVerified && !pass.withoutOtp) {
      return fail(
        'OTP_NOT_VERIFIED',
        'OTP VERIFICATION REQUIRED',
        'Parent/Staff OTP verification has not been completed.'
      );
    }
    if (pass.status === 'PENDING_APPROVAL' || pass.status === 'PENDING_OTP') {
      return fail(
        'PENDING',
        'APPROVAL PENDING – EXIT NOT ALLOWED',
        'This gate pass is awaiting administrator/principal approval.'
      );
    }
    if (pass.status === 'EXPIRED' || pass.validUntil.getTime() < Date.now()) {
      await db.gatePass.update({ where: { id: pass.id }, data: { status: 'EXPIRED' } });
      return fail(
        'EXPIRED',
        'PASS EXPIRED – EXIT NOT ALLOWED',
        'This gate pass validity window has expired.'
      );
    }
    if (
      user.role === 'GATE_OPERATOR' &&
      assignment &&
      pass.assignedGateName.toLowerCase() !== guardGate.toLowerCase()
    ) {
      return fail(
        'WRONG_GATE',
        'WRONG GATE – EXIT NOT ALLOWED',
        `This pass is assigned to ${pass.assignedGateName}, not ${guardGate}.`
      );
    }

    await this.writeAudit(db, {
      tenantId,
      gatePassId: pass.id,
      action: 'QR_SCANNED',
      actorUserId: user.sub,
      actorName: user.name,
      actorRole: user.role,
      gateName: guardGate,
      details: { result: 'VALID', passNo: pass.passNo },
    });

    return {
      success: true,
      verificationStatus: 'VALID',
      headline: 'VERIFICATION SUCCESSFUL!',
      message: `${pass.category === 'STAFF' ? 'Staff' : 'Student'} is allowed to leave the school.`,
      allowExit: true,
      pass: basePayload,
    };
  }

  async allowExit(tenantId: string, user: JwtPayload, body: any) {
    const { db } = await this.getTenantMeta(tenantId);
    const passId = String(body?.passId || '').trim();
    if (!passId) throw new BadRequestException('Gate pass ID is required.');

    const assignment = await db.gateGuardAssignment.findFirst({
      where: { tenantId, guardUserId: user.sub },
    });
    if (user.role === 'GATE_OPERATOR' && assignment && !assignment.isActive) {
      throw new ForbiddenException('Guard account is disabled.');
    }
    const gateName = assignment?.gateName || String(body?.gateName || 'Main Gate');
    const guardCode = assignment?.guardCode || `GRD-${user.sub.slice(0, 5).toUpperCase()}`;
    const deviceId = body?.deviceId ? String(body.deviceId) : null;

    const serverNow = new Date();

    const txResult = await db.$transaction(async (tx: any) => {
      const pass = await tx.gatePass.findFirst({
        where: { id: passId, tenantId, deletedAt: null },
        include: { exitTransaction: true },
      });
      if (!pass) throw new NotFoundException('Gate pass not found.');
      if (pass.exitTransaction || pass.status === 'EXIT_COMPLETED') {
        throw new ConflictException('EXIT ALREADY RECORDED');
      }
      if (pass.status !== 'APPROVED') {
        throw new BadRequestException(`Pass status is ${pass.status} — exit cannot be recorded.`);
      }
      if (pass.validUntil.getTime() < serverNow.getTime()) {
        await tx.gatePass.update({ where: { id: pass.id }, data: { status: 'EXPIRED' } });
        throw new BadRequestException('PASS EXPIRED – EXIT NOT ALLOWED');
      }

      const exitCount = await tx.gateExitTransaction.count({ where: { tenantId } });
      const exitTxNo = `EX-${serverNow.getUTCFullYear()}-${String(exitCount + 1).padStart(6, '0')}`;

      const exitTx = await tx.gateExitTransaction.create({
        data: {
          tenantId,
          gatePassId: pass.id,
          exitTxNo,
          personCategory: pass.category,
          personId: pass.studentId || pass.staffMembershipId || null,
          personName: pass.personName,
          personCode: pass.personCode,
          classOrDepartment: pass.classOrDepartment,
          purpose: pass.purpose,
          guardUserId: user.sub,
          guardName: user.name || user.role,
          guardCode,
          gateName,
          deviceId,
          verificationResult: 'VALID',
          exitStatus: 'EXIT_COMPLETED',
          actualExitAt: serverNow,
        },
      });

      await tx.gatePass.update({
        where: { id: pass.id },
        data: { status: 'EXIT_COMPLETED' },
      });

      await tx.gatePassQrToken.updateMany({
        where: { gatePassId: pass.id, tenantId },
        data: { consumedAt: serverNow },
      });

      return exitTx;
    });

    await this.writeAudit(db, {
      tenantId,
      gatePassId: passId,
      action: 'EXIT_ALLOWED',
      actorUserId: user.sub,
      actorName: user.name,
      actorRole: user.role,
      gateName,
      details: {
        exitTxNo: txResult.exitTxNo,
        actualExitAt: txResult.actualExitAt,
        guardCode,
        deviceId,
      },
    });

    return {
      success: true,
      headline: 'EXIT RECORDED SUCCESSFULLY',
      transaction: txResult,
    };
  }

  async getExitHistory(
    tenantId: string,
    query: {
      range?: string;
      fromDate?: string;
      toDate?: string;
      category?: string;
      guardUserId?: string;
      gateName?: string;
      purpose?: string;
      search?: string;
      page?: string;
      limit?: string;
    }
  ) {
    const { db, tenant } = await this.getTenantMeta(tenantId);
    const page = Math.max(1, Number(query.page || 1) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit || 20) || 20));
    const where: any = { tenantId };

    const now = new Date();
    const todayStart = new Date(`${this.getSchoolDateStr(now)}T00:00:00+05:30`);
    const yesterdayStart = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000);
    const weekStart = new Date(todayStart.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthStart = new Date(todayStart.getTime() - 30 * 24 * 60 * 60 * 1000);

    if (query.range === 'today') {
      where.actualExitAt = { gte: todayStart };
    } else if (query.range === 'yesterday') {
      where.actualExitAt = { gte: yesterdayStart, lt: todayStart };
    } else if (query.fromDate || query.toDate) {
      where.actualExitAt = {};
      if (query.fromDate) where.actualExitAt.gte = new Date(`${query.fromDate}T00:00:00+05:30`);
      if (query.toDate) where.actualExitAt.lte = new Date(`${query.toDate}T23:59:59.999+05:30`);
    }

    if (query.category && ['STUDENT', 'STAFF', 'VISITOR'].includes(query.category.toUpperCase())) {
      where.personCategory = query.category.toUpperCase();
    }
    if (query.guardUserId && query.guardUserId !== 'ALL') {
      where.guardUserId = query.guardUserId;
    }
    if (query.gateName && query.gateName !== 'ALL') {
      where.gateName = query.gateName;
    }
    if (query.purpose && query.purpose !== 'ALL') {
      where.purpose = query.purpose;
    }
    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { personName: { contains: q, mode: 'insensitive' } },
        { personCode: { contains: q, mode: 'insensitive' } },
        { exitTxNo: { contains: q, mode: 'insensitive' } },
        { guardName: { contains: q, mode: 'insensitive' } },
        { gatePass: { passNo: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const [total, items, dailyCount, weeklyCount, monthlyCount] = await Promise.all([
      db.gateExitTransaction.count({ where }),
      db.gateExitTransaction.findMany({
        where,
        orderBy: { actualExitAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          gatePass: {
            select: {
              passNo: true,
              photoUrl: true,
              reason: true,
              approvedByName: true,
              auditLogs: { orderBy: { createdAt: 'desc' }, take: 10 },
            },
          },
        },
      }),
      db.gateExitTransaction.count({ where: { tenantId, actualExitAt: { gte: todayStart } } }),
      db.gateExitTransaction.count({ where: { tenantId, actualExitAt: { gte: weekStart } } }),
      db.gateExitTransaction.count({ where: { tenantId, actualExitAt: { gte: monthStart } } }),
    ]);

    return {
      success: true,
      school: this.formatSchoolMeta(tenant),
      items,
      stats: { dailyCount, weeklyCount, monthlyCount },
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  async correctExitLog(tenantId: string, user: JwtPayload, id: string, note: string) {
    const { db } = await this.getTenantMeta(tenantId);
    const cleanNote = note.trim();
    if (!cleanNote) throw new BadRequestException('Correction reason is required.');

    const updated = await db.gateExitTransaction.update({
      where: { id },
      data: {
        correctionNote: cleanNote,
        correctedByUserId: user.sub,
        correctedAt: new Date(),
      },
    });
    await this.writeAudit(db, {
      tenantId,
      gatePassId: updated.gatePassId,
      action: 'EXIT_CORRECTED',
      actorUserId: user.sub,
      actorName: user.name,
      actorRole: user.role,
      details: { exitTxNo: updated.exitTxNo, correctionNote: cleanNote },
    });
    return { success: true, transaction: updated };
  }

  async retryNotification(tenantId: string, user: JwtPayload, notificationId: string) {
    const { db } = await this.getTenantMeta(tenantId);
    const notif = await db.gatePassNotification.findFirst({
      where: { id: notificationId, tenantId },
      include: { gatePass: true },
    });
    if (!notif || !notif.gatePass) throw new NotFoundException('Notification not found.');

    const retried = await this.dispatchDriverNotification(db, tenantId, notif.gatePass);
    await db.gatePassNotification.update({
      where: { id: notif.id },
      data: { retryCount: notif.retryCount + 1 },
    });
    await this.writeAudit(db, {
      tenantId,
      gatePassId: notif.gatePassId,
      action: 'NOTIFICATION_RETRY',
      actorUserId: user.sub,
      actorName: user.name,
      actorRole: user.role,
    });
    return { success: true, notification: retried };
  }

  async getReports(tenantId: string, fromDate?: string, toDate?: string) {
    const { db } = await this.getTenantMeta(tenantId);
    const dateFilter: any = {};
    if (fromDate) dateFilter.gte = fromDate;
    if (toDate) dateFilter.lte = toDate;

    const wherePass: any = {
      tenantId,
      deletedAt: null,
      ...(fromDate || toDate ? { requestDate: dateFilter } : {}),
    };

    const [byStatus, byCategory, byPurpose, byGuard, byGate] = await Promise.all([
      db.gatePass.groupBy({ by: ['status'], where: wherePass, _count: { _all: true } }),
      db.gatePass.groupBy({ by: ['category'], where: wherePass, _count: { _all: true } }),
      db.gatePass.groupBy({ by: ['purpose'], where: wherePass, _count: { _all: true } }),
      db.gateExitTransaction.groupBy({
        by: ['guardName', 'guardCode'],
        where: { tenantId },
        _count: { _all: true },
      }),
      db.gateExitTransaction.groupBy({
        by: ['gateName'],
        where: { tenantId },
        _count: { _all: true },
      }),
    ]);

    return {
      success: true,
      byStatus: byStatus.map((r: any) => ({ status: r.status, count: r._count._all })),
      byCategory: byCategory.map((r: any) => ({ category: r.category, count: r._count._all })),
      byPurpose: byPurpose.map((r: any) => ({ purpose: r.purpose, count: r._count._all })),
      byGuard: byGuard.map((r: any) => ({
        guardName: r.guardName,
        guardCode: r.guardCode,
        count: r._count._all,
      })),
      byGate: byGate.map((r: any) => ({ gateName: r.gateName, count: r._count._all })),
    };
  }
}
