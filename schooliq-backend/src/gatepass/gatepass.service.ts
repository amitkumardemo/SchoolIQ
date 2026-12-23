import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { JwtPayload } from '../auth/jwt.util.js';

export interface GatePassRecord {
  id: string;
  passNo: string;
  category: 'STUDENT' | 'VISITOR' | 'STAFF';
  passValidity: string;
  passType: string;
  studentId?: string;
  admissionNo?: string;
  personName: string;
  className?: string;
  fatherName?: string;
  motherName?: string;
  photoUrl?: string;
  phone: string;
  accompanyingPerson?: string;
  authorizedPersonName?: string;
  authorizedMobile?: string;
  busId?: string;
  busLabel?: string;
  driverName?: string;
  requestedExitAt: string;
  expectedReturn?: string;
  willReturnToCampus: boolean;
  reason: string;
  withoutOtp: boolean;
  otpVerified: boolean;
  verificationMethod: 'OTP_SMS' | 'WITHOUT_OTP' | 'DIRECT_ENTRY';
  status: 'PENDING_OTP' | 'PENDING_APPROVAL' | 'APPROVED' | 'OUT' | 'RETURNED' | 'EXPIRED';
  exitTime?: string;
  returnTime?: string;
  issuedBy: string;
  approvedBy?: string;
  createdAt: string;
}

interface OtpChallenge {
  passId?: string;
  mobile: string;
  code: string;
  expiresAt: number;
  verified: boolean;
}

interface GatePassErpState {
  sequence: number;
  passes: GatePassRecord[];
  otpChallenges: OtpChallenge[];
}

@Injectable()
export class GatePassService {
  constructor(private readonly prisma: PrismaService) {}

  private async getState(tenantId: string): Promise<{
    tenant: {
      id: string;
      schoolCode: string;
      name: string;
      tagline: string | null;
      campusAddress: string;
      city: string;
      state: string;
      postalCode: string;
      affiliationBoard: string;
      logoUrl: string | null;
      crestUrl: string | null;
      systemSettings: any;
    };
    settings: Record<string, any>;
    gp: GatePassErpState;
  }> {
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
        logoUrl: true,
        crestUrl: true,
        systemSettings: true,
      },
    });
    if (!tenant) {
      throw new NotFoundException('School tenant not found.');
    }
    const settings =
      tenant.systemSettings && typeof tenant.systemSettings === 'object'
        ? (tenant.systemSettings as Record<string, any>)
        : {};
    const saved = settings.gatePassErp || {};
    const gp: GatePassErpState = {
      sequence: Number(saved.sequence || 0),
      passes: Array.isArray(saved.passes) ? saved.passes : [],
      otpChallenges: Array.isArray(saved.otpChallenges) ? saved.otpChallenges : [],
    };
    return { tenant, settings, gp };
  }

  private async saveState(
    tenantId: string,
    settings: Record<string, any>,
    gp: GatePassErpState
  ) {
    // Prune expired OTP challenges older than 1 hour
    const now = Date.now();
    gp.otpChallenges = gp.otpChallenges.filter((c) => c.expiresAt > now - 3600_000);

    const db = await this.prisma.forTenant(tenantId);
    await db.tenant.update({
      where: { id: tenantId },
      data: {
        systemSettings: {
          ...settings,
          gatePassErp: gp,
        } as unknown as Prisma.InputJsonValue,
      },
    });
  }

  async listPasses(tenantId: string, tab?: string, search?: string) {
    const { tenant, gp } = await this.getState(tenantId);
    let list = [...gp.passes];

    if (tab === 'pending') {
      list = list.filter((p) => p.status === 'PENDING_OTP' || p.status === 'PENDING_APPROVAL');
    } else if (tab === 'outside') {
      list = list.filter((p) => p.category === 'STUDENT' && p.status === 'OUT');
    } else if (tab === 'visitors') {
      list = list.filter((p) => p.category === 'VISITOR');
    } else if (tab === 'staff') {
      list = list.filter((p) => p.category === 'STAFF');
    }

    const q = String(search || '').trim().toLowerCase();
    if (q) {
      list = list.filter((p) =>
        `${p.passNo} ${p.personName} ${p.admissionNo || ''} ${p.phone} ${p.className || ''} ${p.reason}`
          .toLowerCase()
          .includes(q)
      );
    }

    const stats = {
      total: gp.passes.length,
      pending: gp.passes.filter((p) => p.status === 'PENDING_OTP' || p.status === 'PENDING_APPROVAL').length,
      studentsOutside: gp.passes.filter((p) => p.category === 'STUDENT' && p.status === 'OUT').length,
      visitorsInside: gp.passes.filter((p) => p.category === 'VISITOR' && p.status === 'OUT').length,
      staffOut: gp.passes.filter((p) => p.category === 'STAFF' && p.status === 'OUT').length,
    };

    const schoolMeta = {
      schoolCode: tenant.schoolCode,
      name: tenant.name,
      tagline: tenant.tagline || '',
      address: [tenant.campusAddress, tenant.city, tenant.state, tenant.postalCode]
        .filter(Boolean)
        .join(', '),
      affiliationBoard: tenant.affiliationBoard || 'CBSE',
      logoUrl: tenant.logoUrl || tenant.crestUrl || '',
    };

    return { success: true, passes: list, stats, schoolMeta };
  }

  async sendParentOtp(tenantId: string, body: any) {
    const rawMobile = String(body?.mobile || '').trim();
    const studentName = String(body?.studentName || 'Student').trim();
    const cleanMobile = rawMobile.replace(/[^\d+]/g, '');
    if (!cleanMobile || cleanMobile.replace(/\D/g, '').length < 10) {
      throw new BadRequestException('Valid registered mobile number is required to send OTP.');
    }

    const { tenant, settings, gp } = await this.getState(tenantId);
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = Date.now() + 10 * 60 * 1000;

    gp.otpChallenges = [
      {
        passId: body?.passId ? String(body.passId) : undefined,
        mobile: cleanMobile,
        code,
        expiresAt,
        verified: false,
      },
      ...gp.otpChallenges.filter((c) => c.mobile !== cleanMobile),
    ];
    await this.saveState(tenantId, settings, gp);

    const smsText = `${tenant.name}: Your Gate Pass verification OTP for ${studentName} is ${code}. Valid for 10 minutes. Do not share.`;
    const apiKey = (process.env.APITXT_API_KEY || '').trim();
    const senderId = (process.env.APITXT_SENDER_ID || 'SCHLIQ').trim();
    const endpoint = (process.env.APITXT_API_URL || 'https://apitxt.com/api/sendOTP').trim();

    let smsDispatched = false;
    let providerNote = 'OTP generated.';

    if (apiKey) {
      try {
        const digitsOnly = cleanMobile.replace(/\D/g, '');
        const normalizedMobile =
          digitsOnly.length === 10 ? `91${digitsOnly}` : digitsOnly;
        const isSendOtpEndpoint = endpoint.toLowerCase().includes('sendotp');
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

        const isApiSuccess =
          res.ok && parsed?.status !== 'error' && parsed?.type !== 'error';
        smsDispatched = isApiSuccess;
        providerNote = isApiSuccess
          ? `OTP sent via apitxt.com to ${cleanMobile}.`
          : `apitxt.com error (${res.status}): ${parsed?.message || rawText || 'Unknown error'}`;
      } catch (err: any) {
        providerNote = `SMS gateway unreachable: ${err?.message || 'network error'}`;
      }
    } else {
      providerNote = 'APITXT_API_KEY not configured in backend .env — using instant test OTP mode.';
    }

    return {
      success: true,
      smsDispatched,
      message: providerNote,
      // Expose testOtp whenever SMS was not dispatched so gate pass testing is never blocked
      ...(smsDispatched ? {} : { testOtp: code }),
    };
  }

  async verifyParentOtp(tenantId: string, body: any) {
    const cleanMobile = String(body?.mobile || '').replace(/[^\d+]/g, '');
    const code = String(body?.otp || '').trim();
    if (!cleanMobile || !code) {
      throw new BadRequestException('Mobile number and 6-digit OTP are required.');
    }

    const { settings, gp } = await this.getState(tenantId);
    const challenge = gp.otpChallenges.find(
      (c) => c.mobile === cleanMobile && c.code === code
    );
    if (!challenge) {
      throw new BadRequestException('Invalid OTP code. Please check and try again.');
    }
    if (Date.now() > challenge.expiresAt) {
      throw new BadRequestException('OTP has expired. Please request a new OTP.');
    }
    challenge.verified = true;

    if (body?.passId) {
      const pass = gp.passes.find((p) => p.id === String(body.passId));
      if (pass) {
        pass.otpVerified = true;
        pass.verificationMethod = 'OTP_SMS';
        if (pass.status === 'PENDING_OTP') {
          pass.status = 'APPROVED';
        }
      }
    }

    await this.saveState(tenantId, settings, gp);
    return { success: true, verified: true };
  }

  async createPass(tenantId: string, actor: JwtPayload, body: any) {
    const personName = String(body?.personName || '').trim();
    if (!personName) {
      throw new BadRequestException('Person / Student name is required.');
    }

    const { tenant, settings, gp } = await this.getState(tenantId);
    const nextSeq = gp.sequence + 1;
    gp.sequence = nextSeq;

    const shortCode = (tenant.schoolCode || 'SCH').split('-')[0].toUpperCase();
    const year = new Date().getFullYear();
    const passNo = `${shortCode}-GP-${year}-${String(nextSeq).padStart(6, '0')}`;

    const category = (['STUDENT', 'VISITOR', 'STAFF'].includes(String(body?.category).toUpperCase())
      ? String(body.category).toUpperCase()
      : 'STUDENT') as 'STUDENT' | 'VISITOR' | 'STAFF';

    const withoutOtp = Boolean(body?.withoutOtp);
    const otpVerified = Boolean(body?.otpVerified) || withoutOtp;
    const nowIso = new Date().toISOString();

    let status: GatePassRecord['status'] = 'PENDING_APPROVAL';
    if (!otpVerified && category === 'STUDENT') {
      status = 'PENDING_OTP';
    } else if (body?.autoApprove === true) {
      status = body?.markOutNow ? 'OUT' : 'APPROVED';
    } else {
      status = 'PENDING_APPROVAL';
    }

    const record: GatePassRecord = {
      id: `gp-${Date.now()}`,
      passNo,
      category,
      passValidity: String(body?.passValidity || 'Single day / one exit').trim(),
      passType: String(body?.passType || 'Parent Request').trim(),
      studentId: body?.studentId ? String(body.studentId) : undefined,
      admissionNo: body?.admissionNo ? String(body.admissionNo) : undefined,
      personName,
      className: body?.className ? String(body.className) : undefined,
      fatherName: body?.fatherName ? String(body.fatherName) : undefined,
      motherName: body?.motherName ? String(body.motherName) : undefined,
      photoUrl: body?.photoUrl ? String(body.photoUrl) : undefined,
      phone: String(body?.phone || '').trim(),
      accompanyingPerson: body?.accompanyingPerson ? String(body.accompanyingPerson) : undefined,
      authorizedPersonName: body?.authorizedPersonName ? String(body.authorizedPersonName) : undefined,
      authorizedMobile: body?.authorizedMobile ? String(body.authorizedMobile) : undefined,
      busId: body?.busId ? String(body.busId) : undefined,
      busLabel: body?.busLabel ? String(body.busLabel) : undefined,
      driverName: body?.driverName ? String(body.driverName) : undefined,
      requestedExitAt: String(body?.requestedExitAt || nowIso),
      expectedReturn: body?.expectedReturn ? String(body.expectedReturn) : 'None',
      willReturnToCampus: Boolean(body?.willReturnToCampus),
      reason: String(body?.reason || '').trim(),
      withoutOtp,
      otpVerified,
      verificationMethod:
        category !== 'STUDENT'
          ? 'DIRECT_ENTRY'
          : withoutOtp
            ? 'WITHOUT_OTP'
            : 'OTP_SMS',
      status,
      exitTime: status === 'OUT' ? nowIso : undefined,
      issuedBy: actor.name || actor.email || 'Gate Admin',
      approvedBy: status === 'APPROVED' || status === 'OUT' ? actor.name || actor.email : undefined,
      createdAt: nowIso,
    };

    gp.passes = [record, ...gp.passes];
    await this.saveState(tenantId, settings, gp);

    return {
      success: true,
      pass: record,
      schoolMeta: {
        schoolCode: tenant.schoolCode,
        name: tenant.name,
        tagline: tenant.tagline || '',
        address: [tenant.campusAddress, tenant.city, tenant.state, tenant.postalCode]
          .filter(Boolean)
          .join(', '),
        affiliationBoard: tenant.affiliationBoard || 'CBSE',
        logoUrl: tenant.logoUrl || tenant.crestUrl || '',
      },
    };
  }

  async updatePassStatus(
    tenantId: string,
    actor: JwtPayload,
    id: string,
    action: 'APPROVE' | 'EXIT' | 'RETURN'
  ) {
    const { settings, gp } = await this.getState(tenantId);
    const target = gp.passes.find((p) => p.id === id);
    if (!target) throw new NotFoundException('Gate pass not found.');

    const nowIso = new Date().toISOString();
    if (action === 'APPROVE') {
      target.status = 'APPROVED';
      target.otpVerified = true;
      target.approvedBy = actor.name || actor.email || 'Admin';
    } else if (action === 'EXIT') {
      target.status = 'OUT';
      target.exitTime = nowIso;
    } else if (action === 'RETURN') {
      target.status = 'RETURNED';
      target.returnTime = nowIso;
    }

    await this.saveState(tenantId, settings, gp);
    return { success: true, pass: target };
  }

  async deletePass(tenantId: string, id: string) {
    const { settings, gp } = await this.getState(tenantId);
    gp.passes = gp.passes.filter((p) => p.id !== id);
    await this.saveState(tenantId, settings, gp);
    return { success: true };
  }

  async scanQrPass(tenantId: string, actor: JwtPayload, rawCode: string) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) {
      throw new BadRequestException('QR code / Gate Pass ID is required.');
    }
    const { settings, gp } = await this.getState(tenantId);
    const target = gp.passes.find((p) => p.passNo.toUpperCase() === code);
    if (!target) {
      throw new NotFoundException(`No Gate Pass found matching "${code}".`);
    }

    if (target.status === 'PENDING_OTP') {
      throw new BadRequestException(
        `Gate Pass ${target.passNo} is pending Parent OTP verification.`
      );
    }
    if (target.status === 'PENDING_APPROVAL') {
      throw new BadRequestException(
        `Not approved by Principal / Admin! Gate Pass ${target.passNo} must be approved in Pending Requests before scanning.`
      );
    }

    const nowIso = new Date().toISOString();
    let action: 'EXIT' | 'RETURN' = 'EXIT';

    if (target.status === 'APPROVED') {
      target.status = 'OUT';
      target.exitTime = nowIso;
      action = 'EXIT';
    } else if (target.status === 'OUT') {
      target.status = 'RETURNED';
      target.returnTime = nowIso;
      action = 'RETURN';
    } else if (target.status === 'RETURNED') {
      if (target.passValidity === 'Single day / one exit') {
        throw new BadRequestException(
          `Single-use Gate Pass ${target.passNo} has already been used and returned.`
        );
      }
      target.status = 'OUT';
      target.exitTime = nowIso;
      action = 'EXIT';
    } else {
      throw new BadRequestException(`Gate Pass ${target.passNo} is ${target.status}.`);
    }

    target.approvedBy = target.approvedBy || actor.name || actor.email || 'Gate Operator';
    await this.saveState(tenantId, settings, gp);
    return { success: true, action, pass: target };
  }
}
