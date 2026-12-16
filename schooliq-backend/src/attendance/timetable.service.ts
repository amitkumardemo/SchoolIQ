import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { parseDateOnly, parseTimeToMinutes } from './attendance-date.util.js';

export interface CreateTimetableDto {
  academicSessionId?: string;
  name: string;
  validFrom: string;
  validUntil: string;
  isActive?: boolean;
}

export interface UpsertTimetablePeriodDto {
  timetableId?: string;
  sectionId: string;
  subjectId: string;
  membershipId?: string;
  dayOfWeek: number;
  periodNumber: number;
  startTime: string;
  endTime: string;
  roomNumber?: string;
  isLab?: boolean;
}

export interface AssignTeacherDto {
  timetableId: string;
  membershipId: string;
  sectionId: string;
  subjectId: string;
  isPrimary?: boolean;
}

@Injectable()
export class TimetableService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveAcademicSessionId(
    tenantId: string,
    academicSessionId?: string
  ): Promise<string> {
    if (academicSessionId?.trim()) {
      const found = await this.prisma.academicSession.findFirst({
        where: { id: academicSessionId.trim(), tenantId },
        select: { id: true },
      });
      if (!found) {
        throw new NotFoundException('Academic session not found for this school.');
      }
      return found.id;
    }

    const active = await this.prisma.academicSession.findFirst({
      where: { tenantId, isCurrent: true },
      select: { id: true },
    });
    if (active) return active.id;

    const latest = await this.prisma.academicSession.findFirst({
      where: { tenantId },
      orderBy: { startDate: 'desc' },
      select: { id: true },
    });
    if (!latest) {
      throw new BadRequestException(
        'No academic session configured for this school. Please create an academic session first.'
      );
    }
    return latest.id;
  }

  async getMetadata(tenantId: string) {
    const [sessions, classes, subjects, teachers] = await Promise.all([
      this.prisma.academicSession.findMany({
        where: { tenantId },
        orderBy: [{ isCurrent: 'desc' }, { startDate: 'desc' }],
        select: { id: true, name: true, startDate: true, endDate: true, isCurrent: true },
      }),
      this.prisma.class.findMany({
        where: { tenantId },
        orderBy: [{ numericGrade: 'asc' }, { name: 'asc' }],
        select: {
          id: true,
          name: true,
          sections: {
            orderBy: { name: 'asc' },
            select: { id: true, name: true },
          },
        },
      }),
      this.prisma.subject.findMany({
        where: { tenantId, isActive: true },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, code: true },
      }),
      this.prisma.tenantMembership.findMany({
        where: {
          tenantId,
          isActive: true,
          role: { in: ['TEACHER', 'VICE_PRINCIPAL', 'PRINCIPAL'] },
        },
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      }),
    ]);

    return {
      success: true,
      sessions,
      classes,
      subjects,
      teachers: teachers.map((t) => ({
        membershipId: t.id,
        userId: t.userId,
        name: t.user.name,
        email: t.user.email,
        role: t.role,
        designation: t.designation,
      })),
    };
  }

  async listTimetables(tenantId: string) {
    const timetables = await this.prisma.timetable.findMany({
      where: { tenantId },
      orderBy: [{ isActive: 'desc' }, { validFrom: 'desc' }],
      include: {
        _count: {
          select: { periods: true, teacherAllocs: true },
        },
      },
    });
    return { success: true, timetables };
  }

  async createTimetable(tenantId: string, actor: JwtPayload, dto: CreateTimetableDto) {
    const name = (dto?.name || '').trim();
    if (!name) throw new BadRequestException('Timetable name is required.');

    const academicSessionId = await this.resolveAcademicSessionId(
      tenantId,
      dto.academicSessionId
    );
    const validFrom = parseDateOnly(dto.validFrom);
    const validUntil = parseDateOnly(dto.validUntil);
    if (validUntil.getTime() < validFrom.getTime()) {
      throw new BadRequestException('validUntil must be on or after validFrom.');
    }

    const dup = await this.prisma.timetable.findFirst({
      where: { tenantId, academicSessionId, name },
      select: { id: true },
    });
    if (dup) {
      throw new ConflictException(`Timetable "${name}" already exists for this academic session.`);
    }

    const timetable = await this.prisma.timetable.create({
      data: {
        tenantId,
        academicSessionId,
        name,
        validFrom,
        validUntil,
        isActive: dto.isActive ?? true,
      },
    });

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'TIMETABLE_CREATED',
        resource: 'Timetable',
        details: { timetableId: timetable.id, name: timetable.name },
      },
    });

    return { success: true, timetable };
  }

  async updateTimetable(
    tenantId: string,
    timetableId: string,
    dto: Partial<CreateTimetableDto>
  ) {
    const existing = await this.prisma.timetable.findFirst({
      where: { id: timetableId, tenantId },
    });
    if (!existing) throw new NotFoundException('Timetable not found.');

    const validFrom = dto.validFrom ? parseDateOnly(dto.validFrom) : existing.validFrom;
    const validUntil = dto.validUntil ? parseDateOnly(dto.validUntil) : existing.validUntil;
    if (validUntil.getTime() < validFrom.getTime()) {
      throw new BadRequestException('validUntil must be on or after validFrom.');
    }

    const updated = await this.prisma.timetable.update({
      where: { id: existing.id },
      data: {
        ...(dto.name?.trim() ? { name: dto.name.trim() } : {}),
        validFrom,
        validUntil,
        ...(typeof dto.isActive === 'boolean' ? { isActive: dto.isActive } : {}),
      },
    });

    return { success: true, timetable: updated };
  }

  async deleteTimetable(tenantId: string, timetableId: string) {
    const existing = await this.prisma.timetable.findFirst({
      where: { id: timetableId, tenantId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Timetable not found.');

    await this.prisma.timetable.delete({ where: { id: existing.id } });
    return { success: true, deletedId: existing.id };
  }

  async upsertPeriod(tenantId: string, dto: UpsertTimetablePeriodDto) {
    const dayOfWeek = Number(dto.dayOfWeek);
    const periodNumber = Number(dto.periodNumber);
    if (!Number.isInteger(dayOfWeek) || dayOfWeek < 1 || dayOfWeek > 7) {
      throw new BadRequestException('dayOfWeek must be an integer between 1 (Monday) and 7 (Sunday).');
    }
    if (!Number.isInteger(periodNumber) || periodNumber < 1 || periodNumber > 16) {
      throw new BadRequestException('periodNumber must be between 1 and 16.');
    }

    const startMin = parseTimeToMinutes(dto.startTime);
    const endMin = parseTimeToMinutes(dto.endTime);
    if (endMin <= startMin) {
      throw new BadRequestException('endTime must be strictly after startTime.');
    }

    let resolvedTimetableId = (dto.timetableId || '').trim();
    if (!resolvedTimetableId) {
      const auto = await this.ensureDefaultTimetable(tenantId);
      resolvedTimetableId = auto.id;
    }

    const [timetable, section, subject] = await Promise.all([
      this.prisma.timetable.findFirst({ where: { id: resolvedTimetableId, tenantId }, select: { id: true } }),
      this.prisma.section.findFirst({ where: { id: dto.sectionId, tenantId }, select: { id: true } }),
      this.prisma.subject.findFirst({ where: { id: dto.subjectId, tenantId }, select: { id: true } }),
    ]);

    if (!timetable) throw new NotFoundException('Timetable not found.');
    if (!section) throw new NotFoundException('Section not found.');
    if (!subject) throw new NotFoundException('Subject not found.');

    // Validate no overlapping clock ranges for another period in the same section & day
    const dayPeriods = await this.prisma.timetablePeriod.findMany({
      where: {
        tenantId,
        timetableId: timetable.id,
        sectionId: section.id,
        dayOfWeek,
      },
    });
    for (const p of dayPeriods) {
      if (p.periodNumber === periodNumber) continue;
      const pStart = parseTimeToMinutes(p.startTime);
      const pEnd = parseTimeToMinutes(p.endTime);
      if (startMin < pEnd && endMin > pStart) {
        throw new ConflictException(
          `Time range ${dto.startTime}-${dto.endTime} overlaps with Period ${p.periodNumber} (${p.startTime}-${p.endTime}).`
        );
      }
    }

    const period = await this.prisma.timetablePeriod.upsert({
      where: {
        timetableId_sectionId_dayOfWeek_periodNumber: {
          timetableId: timetable.id,
          sectionId: section.id,
          dayOfWeek,
          periodNumber,
        },
      },
      update: {
        subjectId: subject.id,
        startTime: dto.startTime.trim(),
        endTime: dto.endTime.trim(),
        roomNumber: dto.roomNumber?.trim() || null,
        isLab: Boolean(dto.isLab),
      },
      create: {
        tenantId,
        timetableId: timetable.id,
        sectionId: section.id,
        subjectId: subject.id,
        dayOfWeek,
        periodNumber,
        startTime: dto.startTime.trim(),
        endTime: dto.endTime.trim(),
        roomNumber: dto.roomNumber?.trim() || null,
        isLab: Boolean(dto.isLab),
      },
      include: {
        subject: { select: { id: true, name: true, code: true } },
        section: { select: { id: true, name: true, class: { select: { id: true, name: true } } } },
      },
    });

    if (dto.membershipId?.trim()) {
      const mem = await this.prisma.tenantMembership.findFirst({
        where: { id: dto.membershipId.trim(), tenantId, isActive: true },
        select: { id: true },
      });
      if (!mem) {
        throw new NotFoundException('Selected teacher membership is inactive or not found.');
      }
      await this.prisma.teacherAllocation.deleteMany({
        where: {
          tenantId,
          timetableId: timetable.id,
          sectionId: section.id,
          subjectId: subject.id,
          membershipId: { not: mem.id },
        },
      });
      await this.prisma.teacherAllocation.upsert({
        where: {
          timetableId_membershipId_sectionId_subjectId: {
            timetableId: timetable.id,
            membershipId: mem.id,
            sectionId: section.id,
            subjectId: subject.id,
          },
        },
        update: { isPrimary: true },
        create: {
          tenantId,
          timetableId: timetable.id,
          membershipId: mem.id,
          sectionId: section.id,
          subjectId: subject.id,
          isPrimary: true,
        },
      });
    }

    return { success: true, period };
  }

  private async ensureDefaultTimetable(tenantId: string) {
    const existing = await this.prisma.timetable.findFirst({
      where: { tenantId },
      orderBy: [{ isActive: 'desc' }, { validFrom: 'desc' }],
    });
    if (existing) return existing;

    const sessionId = await this.resolveAcademicSessionId(tenantId);
    const session = await this.prisma.academicSession.findUnique({
      where: { id: sessionId },
      select: { id: true, name: true, startDate: true, endDate: true },
    });
    const now = new Date();
    const validFrom = session?.startDate || new Date(Date.UTC(now.getUTCFullYear(), 3, 1));
    const validUntil = session?.endDate || new Date(Date.UTC(now.getUTCFullYear() + 1, 2, 31));
    return this.prisma.timetable.create({
      data: {
        tenantId,
        academicSessionId: sessionId,
        name: `Master Timetable ${session?.name || now.getUTCFullYear()}`,
        validFrom,
        validUntil,
        isActive: true,
      },
    });
  }

  async getMasterMatrix(tenantId: string, requestedTimetableId?: string) {
    const [sessions, classes, subjects, teachers, existingTimetables, sectionRooms] =
      await Promise.all([
        this.prisma.academicSession.findMany({
          where: { tenantId },
          orderBy: [{ isCurrent: 'desc' }, { startDate: 'desc' }],
          select: { id: true, name: true, startDate: true, endDate: true, isCurrent: true },
        }),
        this.prisma.class.findMany({
          where: { tenantId },
          orderBy: [{ numericGrade: 'asc' }, { name: 'asc' }],
          select: {
            id: true,
            name: true,
            numericGrade: true,
            sections: {
              orderBy: { name: 'asc' },
              select: { id: true, name: true, roomNumber: true, capacity: true },
            },
          },
        }),
        this.prisma.subject.findMany({
          where: { tenantId, isActive: true },
          orderBy: { name: 'asc' },
          select: { id: true, name: true, code: true },
        }),
        this.prisma.tenantMembership.findMany({
          where: {
            tenantId,
            isActive: true,
            role: { in: ['TEACHER', 'VICE_PRINCIPAL', 'PRINCIPAL'] },
          },
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        }),
        this.prisma.timetable.findMany({
          where: { tenantId },
          orderBy: [{ isActive: 'desc' }, { validFrom: 'desc' }],
        }),
        this.prisma.section.findMany({
          where: { tenantId, roomNumber: { not: null } },
          select: { roomNumber: true },
          distinct: ['roomNumber'],
        }),
      ]);

    let timetables = existingTimetables;
    if (timetables.length === 0 && sessions.length > 0) {
      const created = await this.ensureDefaultTimetable(tenantId);
      timetables = [created];
    }

    const activeTimetable =
      (requestedTimetableId
        ? timetables.find((t) => t.id === requestedTimetableId)
        : undefined) ||
      timetables.find((t) => t.isActive) ||
      timetables[0] ||
      null;

    if (!activeTimetable) {
      return {
        success: true,
        timetable: null,
        timetables: [],
        sessions,
        classes,
        subjects,
        teachers: teachers.map((t) => ({
          membershipId: t.id,
          userId: t.userId,
          name: t.user.name,
          email: t.user.email,
          role: t.role,
          designation: t.designation,
        })),
        rooms: sectionRooms
          .map((r) => (r.roomNumber || '').trim())
          .filter(Boolean)
          .sort(),
        periods: [],
        allocations: [],
      };
    }

    const [periods, allocations] = await Promise.all([
      this.prisma.timetablePeriod.findMany({
        where: { tenantId, timetableId: activeTimetable.id },
        orderBy: [{ dayOfWeek: 'asc' }, { periodNumber: 'asc' }],
        include: {
          subject: { select: { id: true, name: true, code: true } },
          section: {
            select: {
              id: true,
              name: true,
              roomNumber: true,
              class: { select: { id: true, name: true } },
            },
          },
        },
      }),
      this.prisma.teacherAllocation.findMany({
        where: { tenantId, timetableId: activeTimetable.id },
        include: {
          subject: { select: { id: true, name: true, code: true } },
          section: {
            select: {
              id: true,
              name: true,
              class: { select: { id: true, name: true } },
            },
          },
          membership: {
            include: { user: { select: { id: true, name: true, email: true } } },
          },
        },
      }),
    ]);

    const roomSet = new Set<string>();
    for (const r of sectionRooms) {
      if (r.roomNumber?.trim()) roomSet.add(r.roomNumber.trim());
    }
    for (const p of periods) {
      if (p.roomNumber?.trim()) roomSet.add(p.roomNumber.trim());
    }

    return {
      success: true,
      timetable: activeTimetable,
      timetables,
      sessions,
      classes,
      subjects,
      teachers: teachers.map((t) => ({
        membershipId: t.id,
        userId: t.userId,
        name: t.user.name,
        email: t.user.email,
        role: t.role,
        designation: t.designation,
      })),
      rooms: Array.from(roomSet).sort(),
      periods,
      allocations: allocations.map((a) => ({
        id: a.id,
        timetableId: a.timetableId,
        membershipId: a.membershipId,
        teacherName: a.membership.user.name,
        teacherEmail: a.membership.user.email,
        sectionId: a.sectionId,
        sectionName: a.section.name,
        classId: a.section.class.id,
        className: a.section.class.name,
        subjectId: a.subjectId,
        subjectName: a.subject.name,
        subjectCode: a.subject.code,
        isPrimary: a.isPrimary,
      })),
    };
  }

  async deletePeriod(tenantId: string, periodId: string) {
    const period = await this.prisma.timetablePeriod.findFirst({
      where: { id: periodId, tenantId },
      select: { id: true },
    });
    if (!period) throw new NotFoundException('Timetable period not found.');

    await this.prisma.timetablePeriod.delete({ where: { id: period.id } });
    return { success: true, deletedId: period.id };
  }

  async getSectionTimetable(
    tenantId: string,
    query: { sectionId: string; timetableId?: string; dayOfWeek?: number }
  ) {
    if (!query.sectionId?.trim()) {
      throw new BadRequestException('sectionId is required.');
    }

    let timetableId = query.timetableId?.trim();
    if (!timetableId) {
      const active = await this.prisma.timetable.findFirst({
        where: { tenantId, isActive: true },
        orderBy: { validFrom: 'desc' },
        select: { id: true },
      });
      timetableId = active?.id;
    }
    if (!timetableId) {
      return { success: true, timetable: null, periods: [], allocations: [] };
    }

    const [timetable, periods, allocations] = await Promise.all([
      this.prisma.timetable.findFirst({
        where: { id: timetableId, tenantId },
      }),
      this.prisma.timetablePeriod.findMany({
        where: {
          tenantId,
          timetableId,
          sectionId: query.sectionId.trim(),
          ...(query.dayOfWeek ? { dayOfWeek: query.dayOfWeek } : {}),
        },
        orderBy: [{ dayOfWeek: 'asc' }, { periodNumber: 'asc' }],
        include: {
          subject: { select: { id: true, name: true, code: true } },
        },
      }),
      this.prisma.teacherAllocation.findMany({
        where: {
          tenantId,
          timetableId,
          sectionId: query.sectionId.trim(),
        },
        include: {
          subject: { select: { id: true, name: true, code: true } },
          membership: {
            include: { user: { select: { id: true, name: true, email: true } } },
          },
        },
      }),
    ]);

    return {
      success: true,
      timetable,
      periods,
      allocations: allocations.map((a) => ({
        id: a.id,
        timetableId: a.timetableId,
        membershipId: a.membershipId,
        sectionId: a.sectionId,
        subjectId: a.subjectId,
        isPrimary: a.isPrimary,
        subject: a.subject,
        teacherName: a.membership.user.name,
        teacherEmail: a.membership.user.email,
      })),
    };
  }

  async assignTeacher(tenantId: string, actor: JwtPayload, dto: AssignTeacherDto) {
    const [timetable, membership, section, subject] = await Promise.all([
      this.prisma.timetable.findFirst({ where: { id: dto.timetableId, tenantId }, select: { id: true } }),
      this.prisma.tenantMembership.findFirst({
        where: { id: dto.membershipId, tenantId, isActive: true },
        include: { user: { select: { name: true, email: true } } },
      }),
      this.prisma.section.findFirst({ where: { id: dto.sectionId, tenantId }, select: { id: true } }),
      this.prisma.subject.findFirst({ where: { id: dto.subjectId, tenantId }, select: { id: true } }),
    ]);

    if (!timetable) throw new NotFoundException('Timetable not found.');
    if (!membership) throw new NotFoundException('Active teacher membership not found.');
    if (!section) throw new NotFoundException('Section not found.');
    if (!subject) throw new NotFoundException('Subject not found.');

    const allocation = await this.prisma.teacherAllocation.upsert({
      where: {
        timetableId_membershipId_sectionId_subjectId: {
          timetableId: timetable.id,
          membershipId: membership.id,
          sectionId: section.id,
          subjectId: subject.id,
        },
      },
      update: {
        isPrimary: dto.isPrimary ?? true,
      },
      create: {
        tenantId,
        timetableId: timetable.id,
        membershipId: membership.id,
        sectionId: section.id,
        subjectId: subject.id,
        isPrimary: dto.isPrimary ?? true,
      },
      include: {
        subject: { select: { id: true, name: true, code: true } },
        section: { select: { id: true, name: true, class: { select: { id: true, name: true } } } },
        membership: { include: { user: { select: { name: true, email: true } } } },
      },
    });

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'TEACHER_ALLOCATION_SAVED',
        resource: 'TeacherAllocation',
        details: {
          allocationId: allocation.id,
          membershipId: membership.id,
          sectionId: section.id,
          subjectId: subject.id,
        },
      },
    });

    return { success: true, allocation };
  }

  async listAllocations(
    tenantId: string,
    query: { timetableId?: string; sectionId?: string; membershipId?: string }
  ) {
    const allocations = await this.prisma.teacherAllocation.findMany({
      where: {
        tenantId,
        ...(query.timetableId ? { timetableId: query.timetableId } : {}),
        ...(query.sectionId ? { sectionId: query.sectionId } : {}),
        ...(query.membershipId ? { membershipId: query.membershipId } : {}),
      },
      include: {
        timetable: { select: { id: true, name: true, isActive: true } },
        subject: { select: { id: true, name: true, code: true } },
        section: { select: { id: true, name: true, class: { select: { id: true, name: true } } } },
        membership: { include: { user: { select: { id: true, name: true, email: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      success: true,
      allocations: allocations.map((a) => ({
        id: a.id,
        timetableId: a.timetableId,
        timetableName: a.timetable.name,
        membershipId: a.membershipId,
        teacherName: a.membership.user.name,
        teacherEmail: a.membership.user.email,
        sectionId: a.sectionId,
        sectionName: a.section.name,
        className: a.section.class.name,
        subjectId: a.subjectId,
        subjectName: a.subject.name,
        subjectCode: a.subject.code,
        isPrimary: a.isPrimary,
      })),
    };
  }

  async removeAllocation(tenantId: string, allocationId: string) {
    const found = await this.prisma.teacherAllocation.findFirst({
      where: { id: allocationId, tenantId },
      select: { id: true },
    });
    if (!found) throw new NotFoundException('Teacher allocation not found.');
    await this.prisma.teacherAllocation.delete({ where: { id: found.id } });
    return { success: true, deletedId: found.id };
  }

  async getTeacherSchedule(tenantId: string, userId: string, dayOfWeek?: number) {
    const memberships = await this.prisma.tenantMembership.findMany({
      where: { tenantId, userId, isActive: true },
      select: { id: true },
    });
    if (memberships.length === 0) {
      return { success: true, schedule: [] };
    }
    const membershipIds = memberships.map((m) => m.id);

    const allocations = await this.prisma.teacherAllocation.findMany({
      where: { tenantId, membershipId: { in: membershipIds } },
      select: { timetableId: true, sectionId: true, subjectId: true },
    });
    if (allocations.length === 0) {
      return { success: true, schedule: [] };
    }

    const periods = await this.prisma.timetablePeriod.findMany({
      where: {
        tenantId,
        ...(dayOfWeek ? { dayOfWeek } : {}),
        OR: allocations.map((a) => ({
          timetableId: a.timetableId,
          sectionId: a.sectionId,
          subjectId: a.subjectId,
        })),
      },
      orderBy: [{ dayOfWeek: 'asc' }, { periodNumber: 'asc' }],
      include: {
        subject: { select: { id: true, name: true, code: true } },
        section: { select: { id: true, name: true, class: { select: { id: true, name: true } } } },
      },
    });

    return { success: true, schedule: periods };
  }
}
