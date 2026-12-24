import { describe, it, expect, vi } from 'vitest';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { GatePassService } from './gatepass.service.js';

describe('GatePassService', () => {
  const makeMockDb = (overrides: Record<string, any> = {}) => ({
    tenant: {
      findUnique: vi.fn().mockResolvedValue({
        id: 'tenant-1',
        schoolCode: 'SRPS',
        name: 'Shree Ram Public School',
        tagline: 'Learn Grow Excel',
        campusAddress: 'Kanhra',
        city: 'Charkhi Dadri',
        state: 'Haryana',
        postalCode: '127312',
        affiliationBoard: 'CBSE, New Delhi',
        affiliationNo: '32502',
        udiseCode: '32502',
        contactPhone: '8199991081',
        contactEmail: 'srpskanhra@gmail.com',
        logoUrl: null,
        crestUrl: null,
        systemSettings: {},
      }),
    },
    gatePassAuditLog: { create: vi.fn().mockResolvedValue({ id: 'aud-1' }) },
    gateGuardAssignment: { findFirst: vi.fn().mockResolvedValue(null) },
    gatePassOtpVerification: {
      findFirst: vi.fn(),
      update: vi.fn().mockResolvedValue({}),
      updateMany: vi.fn().mockResolvedValue({}),
      count: vi.fn().mockResolvedValue(0),
      create: vi.fn(),
    },
    gatePassQrToken: {
      findFirst: vi.fn(),
      updateMany: vi.fn().mockResolvedValue({}),
    },
    gatePass: {
      findFirst: vi.fn(),
      update: vi.fn().mockResolvedValue({}),
    },
    gateExitTransaction: {
      count: vi.fn().mockResolvedValue(0),
      create: vi.fn().mockResolvedValue({
        id: 'tx-1',
        exitTxNo: 'EX-2026-000001',
        guardName: 'Ramesh Singh',
        actualExitAt: new Date(),
      }),
    },
    $transaction: vi.fn(async (cb: any) => cb(overrides.__tx || makeMockDb())),
    ...overrides,
  });

  it('rejects invalid OTP and increments attempt counter', async () => {
    const db = makeMockDb();
    const service = new GatePassService({
      forTenant: vi.fn().mockResolvedValue(db),
    } as any);

    const wrongHash = (service as any).hashOtp('tenant-1', 'STUDENT:s1', '999999');
    db.gatePassOtpVerification.findFirst.mockResolvedValue({
      id: 'otp-1',
      tenantId: 'tenant-1',
      targetKey: 'STUDENT:s1',
      maskedMobile: '+91 ******3210',
      otpHash: wrongHash,
      expiresAt: new Date(Date.now() + 60000),
      attempts: 0,
      maxAttempts: 5,
      verifiedAt: null,
      invalidatedAt: null,
    });

    await expect(
      service.verifyOtp(
        'tenant-1',
        { sub: 'u1', name: 'Admin', role: 'PRINCIPAL' } as any,
        { otpSessionId: 'otp-1', otp: '123456' }
      )
    ).rejects.toThrow(BadRequestException);
    expect(db.gatePassOtpVerification.update).toHaveBeenCalledWith({
      where: { id: 'otp-1' },
      data: { attempts: 1 },
    });
  });

  it('blocks QR exit when pass is pending approval', async () => {
    const db = makeMockDb();
    const service = new GatePassService({
      forTenant: vi.fn().mockResolvedValue(db),
    } as any);

    db.gatePassQrToken.findFirst.mockResolvedValue({
      gatePass: {
        id: 'gp-1',
        passNo: 'GP-2026-00001',
        category: 'STUDENT',
        personName: 'Ayaan Sharma',
        personCode: '2025-1047',
        classOrDepartment: 'VIII-A',
        purpose: 'Medical Visit',
        reason: 'Hospital',
        requestDate: '2026-12-23',
        requestTime: '11:00',
        assignedGateName: 'Main Gate',
        status: 'PENDING_APPROVAL',
        otpVerified: true,
        withoutOtp: false,
        validUntil: new Date(Date.now() + 3600000),
        exitTransaction: null,
        deletedAt: null,
      },
    });

    const res = await service.verifyQrForGuard(
      'tenant-1',
      { sub: 'g1', name: 'Ramesh Singh', role: 'GATE_OPERATOR' } as any,
      'SRPSGP.token'
    );
    expect(res.allowExit).toBe(false);
    expect(res.verificationStatus).toBe('PENDING');
  });

  it('prevents duplicate exit transaction inside atomic allowExit', async () => {
    const tx = makeMockDb();
    tx.gatePass.findFirst.mockResolvedValue({
      id: 'gp-1',
      status: 'EXIT_COMPLETED',
      exitTransaction: { id: 'tx-existing' },
      validUntil: new Date(Date.now() + 3600000),
    });

    const db = makeMockDb({
      $transaction: vi.fn(async (cb: any) => cb(tx)),
    });
    const service = new GatePassService({
      forTenant: vi.fn().mockResolvedValue(db),
    } as any);

    await expect(
      service.allowExit(
        'tenant-1',
        { sub: 'g1', name: 'Ramesh Singh', role: 'GATE_OPERATOR' } as any,
        { passId: 'gp-1' }
      )
    ).rejects.toThrow(ConflictException);
  });
});
