import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { JwtPayload } from '../auth/jwt.util.js';
import { AcademicsService } from './academics.service.js';

describe('AcademicsService', () => {
  const actor: JwtPayload = {
    sub: 'user-1',
    email: 'principal@school.edu',
    name: 'Principal',
    userType: 'SCHOOL_USER',
    role: 'PRINCIPAL',
    tenantId: 'tenant-A',
    schoolCode: 'SCHA',
  };

  it('creates a class with default branch/session and initial sections', async () => {
    const mockPrisma: any = {
      branch: { findFirst: async () => ({ id: 'br-1' }) },
      academicSession: { findFirst: async () => ({ id: 'ses-1' }) },
      class: {
        findFirst: async () => null,
        create: async ({ data }: any) => ({
          id: 'cls-1',
          ...data,
          sections: data.sections.create,
        }),
      },
      auditLog: { create: async ({ data }: any) => data },
    };

    const service = new AcademicsService(mockPrisma);
    const res = await service.createClass('tenant-A', actor, {
      name: 'Class 5',
      sections: ['A', 'Mars'],
    });

    expect(res.success).toBe(true);
    expect(res.class.numericGrade).toBe(5);
    expect(res.class.sections).toHaveLength(2);
  });

  it('prevents deleting a class or section that still has enrolled students', async () => {
    const mockPrisma: any = {
      class: {
        findFirst: async () => ({
          id: 'cls-1',
          name: 'Class 5',
          sections: [{ _count: { students: 3 } }],
        }),
      },
      section: {
        findFirst: async () => ({
          id: 'sec-1',
          name: 'Mars',
          _count: { students: 1 },
        }),
      },
    };

    const service = new AcademicsService(mockPrisma);

    await expect(service.deleteClass('tenant-A', 'cls-1')).rejects.toThrow(
      ConflictException
    );
    await expect(service.deleteSection('tenant-A', 'sec-1')).rejects.toThrow(
      ConflictException
    );
  });

  it('validates teacher membership tenant isolation when assigning class teacher', async () => {
    const mockPrisma: any = {
      section: { findFirst: async () => ({ id: 'sec-1', classId: 'cls-1' }) },
      tenantMembership: { findFirst: async () => null },
    };

    const service = new AcademicsService(mockPrisma);
    await expect(
      service.updateSection('tenant-A', actor, 'sec-1', {
        classTeacherMembershipId: 'mem-from-other-tenant',
      })
    ).rejects.toThrow(NotFoundException);
  });

  it('validates session endDate > startDate when creating academic session', async () => {
    const mockPrisma: any = {};
    const service = new AcademicsService(mockPrisma);

    await expect(
      service.createSession('tenant-A', actor, {
        name: '2027-2028',
        startDate: '2027-04-01',
        endDate: '2026-03-31',
      })
    ).rejects.toThrow(BadRequestException);
  });
});
