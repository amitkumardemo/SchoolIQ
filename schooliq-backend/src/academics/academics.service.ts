import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { parseNumericGrade } from '../school-students/student-enrollment.helper.js';

@Injectable()
export class AcademicsService {
  constructor(private readonly prisma: PrismaService) {}

  private async ensureDefaultBranchAndSession(tenantId: string) {
    let branch =
      (await this.prisma.branch.findFirst({ where: { tenantId, isMain: true } })) ||
      (await this.prisma.branch.findFirst({ where: { tenantId } }));

    if (!branch) {
      branch = await this.prisma.branch.create({
        data: { tenantId, name: 'Main Campus', code: 'MAIN', isMain: true },
      });
    }

    let session =
      (await this.prisma.academicSession.findFirst({
        where: { tenantId, isCurrent: true },
      })) ||
      (await this.prisma.academicSession.findFirst({
        where: { tenantId },
        orderBy: { startDate: 'desc' },
      }));

    if (!session) {
      const yr = new Date().getUTCFullYear();
      session = await this.prisma.academicSession.create({
        data: {
          tenantId,
          name: `${yr}-${yr + 1}`,
          startDate: new Date(Date.UTC(yr, 3, 1)),
          endDate: new Date(Date.UTC(yr + 1, 2, 31, 23, 59, 59, 999)),
          isCurrent: true,
        },
      });
    }

    return { branch, session };
  }

  async getOverview(tenantId: string) {
    await this.ensureDefaultBranchAndSession(tenantId);

    const [branches, sessions, classesRes, subjectsRes, teachersRes] =
      await Promise.all([
        this.prisma.branch.findMany({
          where: { tenantId },
          orderBy: [{ isMain: 'desc' }, { name: 'asc' }],
        }),
        this.prisma.academicSession.findMany({
          where: { tenantId },
          orderBy: [{ isCurrent: 'desc' }, { startDate: 'desc' }],
        }),
        this.listClasses(tenantId),
        this.listSubjects(tenantId),
        this.listTeachers(tenantId),
      ]);

    return {
      success: true,
      branches,
      sessions,
      classes: classesRes.classes,
      subjects: subjectsRes.subjects,
      teachers: teachersRes.teachers,
    };
  }

  // -----------------------------------------------------------------------
  // Academic Sessions & Branches
  // -----------------------------------------------------------------------

  async listSessions(tenantId: string) {
    await this.ensureDefaultBranchAndSession(tenantId);
    const sessions = await this.prisma.academicSession.findMany({
      where: { tenantId },
      orderBy: [{ isCurrent: 'desc' }, { startDate: 'desc' }],
      include: { _count: { select: { classes: true, exams: true } } },
    });
    return { success: true, sessions };
  }

  async createSession(
    tenantId: string,
    actor: JwtPayload,
    body: { name?: string; startDate?: string; endDate?: string; isCurrent?: boolean }
  ) {
    const name = (body?.name || '').trim();
    if (!name) throw new BadRequestException('Academic session name is required.');
    if (!body?.startDate || !body?.endDate) {
      throw new BadRequestException('startDate and endDate are required.');
    }

    const startDate = new Date(body.startDate);
    const endDate = new Date(body.endDate);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      throw new BadRequestException('Invalid startDate or endDate.');
    }
    if (endDate.getTime() <= startDate.getTime()) {
      throw new BadRequestException('endDate must be after startDate.');
    }

    const existing = await this.prisma.academicSession.findFirst({
      where: { tenantId, name },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException(`Academic session "${name}" already exists.`);
    }

    const makeCurrent = Boolean(body?.isCurrent);
    if (makeCurrent) {
      await this.prisma.academicSession.updateMany({
        where: { tenantId, isCurrent: true },
        data: { isCurrent: false },
      });
    }

    const session = await this.prisma.academicSession.create({
      data: {
        tenantId,
        name,
        startDate,
        endDate,
        isCurrent: makeCurrent,
      },
    });

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'ACADEMIC_SESSION_CREATED',
        resource: 'AcademicSession',
        details: { sessionId: session.id, name: session.name, isCurrent: session.isCurrent },
      },
    });

    return { success: true, session };
  }

  async setCurrentSession(tenantId: string, actor: JwtPayload, sessionId: string) {
    const target = await this.prisma.academicSession.findFirst({
      where: { id: sessionId, tenantId },
      select: { id: true, name: true },
    });
    if (!target) throw new NotFoundException('Academic session not found.');

    await this.prisma.$transaction([
      this.prisma.academicSession.updateMany({
        where: { tenantId, isCurrent: true },
        data: { isCurrent: false },
      }),
      this.prisma.academicSession.update({
        where: { id: target.id },
        data: { isCurrent: true },
      }),
    ]);

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'ACADEMIC_SESSION_ACTIVATED',
        resource: 'AcademicSession',
        details: { sessionId: target.id, name: target.name },
      },
    });

    return { success: true, activeSessionId: target.id };
  }

  async createBranch(
    tenantId: string,
    body: { name?: string; code?: string; address?: string; city?: string }
  ) {
    const name = (body?.name || '').trim();
    const code = (body?.code || '').trim().toUpperCase();
    if (!name || !code) {
      throw new BadRequestException('Branch name and code are required.');
    }
    const dup = await this.prisma.branch.findFirst({
      where: { tenantId, code },
      select: { id: true },
    });
    if (dup) throw new ConflictException(`Branch code "${code}" already exists.`);

    const branch = await this.prisma.branch.create({
      data: {
        tenantId,
        name,
        code,
        address: body?.address?.trim() || null,
        city: body?.city?.trim() || null,
        isMain: false,
      },
    });
    return { success: true, branch };
  }

  // -----------------------------------------------------------------------
  // Classes & Sections CRUD
  // -----------------------------------------------------------------------

  async listClasses(tenantId: string, academicSessionId?: string) {
    const [tenant, classes] = await Promise.all([
      this.prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { systemSettings: true },
      }),
      this.prisma.class.findMany({
        where: {
          tenantId,
          ...(academicSessionId ? { academicSessionId } : {}),
        },
        orderBy: [{ numericGrade: 'asc' }, { name: 'asc' }],
        include: {
          branch: { select: { id: true, name: true, code: true } },
          academicSession: { select: { id: true, name: true, isCurrent: true } },
          sections: {
            orderBy: { name: 'asc' },
            include: {
              classTeacher: {
                select: {
                  id: true,
                  role: true,
                  designation: true,
                  user: { select: { id: true, name: true, email: true } },
                },
              },
              _count: {
                select: {
                  students: { where: { status: 'ACTIVE', recordType: 'REGULAR' } },
                },
              },
            },
          },
        },
      }),
    ]);

    const settings =
      tenant?.systemSettings && typeof tenant.systemSettings === 'object'
        ? (tenant.systemSettings as Record<string, any>)
        : {};
    const erp =
      settings.academicsErp && typeof settings.academicsErp === 'object'
        ? (settings.academicsErp as Record<string, any>)
        : {};
    const deletedClassIds = new Set<string>(
      Array.isArray(erp.deletedClasses)
        ? erp.deletedClasses.map((d: any) => String(d?.id || ''))
        : []
    );
    const hiddenSectionIds = new Set<string>(
      Array.isArray(erp.hiddenSectionIds) ? erp.hiddenSectionIds.map(String) : []
    );

    const visibleClasses = classes
      .filter((c) => !deletedClassIds.has(c.id))
      .map((c) => ({
        ...c,
        sections: c.sections.filter((s) => !hiddenSectionIds.has(s.id)),
      }))
      .filter((c) => c.sections.length > 0);

    return {
      success: true,
      classes: visibleClasses.map((c) => ({
        id: c.id,
        name: c.name,
        numericGrade: c.numericGrade,
        stream: c.stream,
        branchId: c.branchId,
        branchName: c.branch.name,
        academicSessionId: c.academicSessionId,
        academicSessionName: c.academicSession.name,
        isCurrentSession: c.academicSession.isCurrent,
        totalStudents: c.sections.reduce((acc, s) => acc + s._count.students, 0),
        totalCapacity: c.sections.reduce((acc, s) => acc + s.capacity, 0),
        sections: c.sections.map((s) => ({
          id: s.id,
          classId: s.classId,
          name: s.name,
          fullName: `${c.name} - ${s.name}`,
          capacity: s.capacity,
          roomNumber: s.roomNumber || '',
          enrolledStudentsCount: s._count.students,
          classTeacherMembershipId: s.classTeacherMembershipId || null,
          classTeacherName: s.classTeacher?.user?.name || 'Unassigned',
          classTeacherEmail: s.classTeacher?.user?.email || null,
        })),
      })),
    };
  }

  async createClass(
    tenantId: string,
    actor: JwtPayload,
    body: {
      name?: string;
      numericGrade?: number;
      stream?: string;
      branchId?: string;
      academicSessionId?: string;
      sections?: Array<string | { name: string; capacity?: number; roomNumber?: string }>;
    }
  ) {
    const name = (body?.name || '').trim();
    if (!name) throw new BadRequestException('Class name is required (e.g. "Class 5" or "Nursery").');

    const defaults = await this.ensureDefaultBranchAndSession(tenantId);
    const branchId = body?.branchId?.trim() || defaults.branch.id;
    const academicSessionId = body?.academicSessionId?.trim() || defaults.session.id;

    const [branch, session] = await Promise.all([
      this.prisma.branch.findFirst({ where: { id: branchId, tenantId }, select: { id: true } }),
      this.prisma.academicSession.findFirst({
        where: { id: academicSessionId, tenantId },
        select: { id: true },
      }),
    ]);
    if (!branch) throw new NotFoundException('Branch not found.');
    if (!session) throw new NotFoundException('Academic session not found.');

    const existing = await this.prisma.class.findFirst({
      where: {
        tenantId,
        branchId,
        academicSessionId,
        name: { equals: name, mode: 'insensitive' },
      },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException(`Class "${name}" already exists in this academic session.`);
    }

    const numericGrade =
      body?.numericGrade !== undefined && Number.isFinite(Number(body.numericGrade))
        ? Number(body.numericGrade)
        : parseNumericGrade(name);

    const initialSections =
      Array.isArray(body?.sections) && body.sections.length > 0
        ? body.sections
        : ['A'];

    const created = await this.prisma.class.create({
      data: {
        tenantId,
        branchId,
        academicSessionId,
        name,
        numericGrade,
        stream: body?.stream?.trim() || null,
        sections: {
          create: initialSections.map((sec) => {
            if (typeof sec === 'string') {
              return { tenantId, name: sec.trim() || 'A', capacity: 40 };
            }
            return {
              tenantId,
              name: (sec.name || 'A').trim(),
              capacity: Number(sec.capacity) || 40,
              roomNumber: sec.roomNumber?.trim() || null,
            };
          }),
        },
      },
      include: { sections: true },
    });

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'ACADEMIC_CLASS_CREATED',
        resource: 'Class',
        details: { classId: created.id, name: created.name, sectionCount: created.sections.length },
      },
    });

    return { success: true, class: created };
  }

  async deleteClass(tenantId: string, classId: string) {
    const cls = await this.prisma.class.findFirst({
      where: { id: classId, tenantId },
      include: {
        sections: {
          include: { _count: { select: { students: true } } },
        },
      },
    });
    if (!cls) throw new NotFoundException('Class not found.');

    const totalStudents = cls.sections.reduce((acc, s) => acc + s._count.students, 0);
    if (totalStudents > 0) {
      throw new ConflictException(
        `Cannot delete "${cls.name}" because ${totalStudents} student(s) are enrolled in it.`
      );
    }

    await this.prisma.class.delete({ where: { id: cls.id } });
    return { success: true, deletedId: cls.id };
  }

  async createSection(
    tenantId: string,
    actor: JwtPayload,
    classId: string,
    body: {
      name?: string;
      capacity?: number;
      roomNumber?: string;
      classTeacherMembershipId?: string | null;
    }
  ) {
    const cls = await this.prisma.class.findFirst({
      where: { id: classId, tenantId },
      select: { id: true, name: true },
    });
    if (!cls) throw new NotFoundException('Class not found.');

    const name = (body?.name || '').trim();
    if (!name) throw new BadRequestException('Section name is required.');

    const dup = await this.prisma.section.findFirst({
      where: { classId: cls.id, name: { equals: name, mode: 'insensitive' } },
      select: { id: true },
    });
    if (dup) {
      throw new ConflictException(`Section "${name}" already exists in ${cls.name}.`);
    }

    const teacherId = body?.classTeacherMembershipId?.trim() || null;
    if (teacherId) {
      const member = await this.prisma.tenantMembership.findFirst({
        where: { id: teacherId, tenantId, isActive: true },
        select: { id: true },
      });
      if (!member) throw new NotFoundException('Selected class teacher not found in school.');
    }

    const section = await this.prisma.section.create({
      data: {
        tenantId,
        classId: cls.id,
        name,
        capacity: Math.max(1, Number(body?.capacity) || 40),
        roomNumber: body?.roomNumber?.trim() || null,
        classTeacherMembershipId: teacherId,
      },
    });

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'ACADEMIC_SECTION_CREATED',
        resource: 'Section',
        details: { sectionId: section.id, classId: cls.id, name: section.name },
      },
    });

    return { success: true, section };
  }

  async updateSection(
    tenantId: string,
    actor: JwtPayload,
    sectionId: string,
    body: {
      name?: string;
      capacity?: number;
      roomNumber?: string | null;
      classTeacherMembershipId?: string | null;
    }
  ) {
    const section = await this.prisma.section.findFirst({
      where: { id: sectionId, tenantId },
      select: { id: true, classId: true },
    });
    if (!section) throw new NotFoundException('Section not found.');

    let teacherId: string | null | undefined;
    if (body?.classTeacherMembershipId !== undefined) {
      teacherId = body.classTeacherMembershipId?.trim() || null;
      if (teacherId) {
        const member = await this.prisma.tenantMembership.findFirst({
          where: { id: teacherId, tenantId, isActive: true },
          select: { id: true },
        });
        if (!member) throw new NotFoundException('Selected class teacher not found in school.');
      }
    }

    const updated = await this.prisma.section.update({
      where: { id: section.id },
      data: {
        ...(body?.name?.trim() ? { name: body.name.trim() } : {}),
        ...(body?.capacity !== undefined
          ? { capacity: Math.max(1, Number(body.capacity) || 40) }
          : {}),
        ...(body?.roomNumber !== undefined
          ? { roomNumber: body.roomNumber?.trim() || null }
          : {}),
        ...(teacherId !== undefined ? { classTeacherMembershipId: teacherId } : {}),
      },
    });

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'ACADEMIC_SECTION_UPDATED',
        resource: 'Section',
        details: {
          sectionId: updated.id,
          classTeacherMembershipId: updated.classTeacherMembershipId,
        },
      },
    });

    return { success: true, section: updated };
  }

  async deleteSection(tenantId: string, sectionId: string) {
    const section = await this.prisma.section.findFirst({
      where: { id: sectionId, tenantId },
      include: { _count: { select: { students: true } } },
    });
    if (!section) throw new NotFoundException('Section not found.');
    if (section._count.students > 0) {
      throw new ConflictException(
        `Cannot delete section "${section.name}" because ${section._count.students} student(s) are enrolled.`
      );
    }
    await this.prisma.section.delete({ where: { id: section.id } });
    return { success: true, deletedId: section.id };
  }

  async getSectionStudents(tenantId: string, sectionId: string) {
    const section = await this.prisma.section.findFirst({
      where: { id: sectionId, tenantId },
      select: { id: true, name: true, class: { select: { name: true } } },
    });
    if (!section) throw new NotFoundException('Section not found.');

    const students = await this.prisma.student.findMany({
      where: { tenantId, sectionId: section.id, status: 'ACTIVE', recordType: 'REGULAR' },
      orderBy: [{ rollNo: 'asc' }, { firstName: 'asc' }],
      select: {
        id: true,
        admissionNo: true,
        rollNo: true,
        firstName: true,
        lastName: true,
        gender: true,
        photoUrl: true,
      },
    });

    return {
      success: true,
      section: { id: section.id, name: section.name, className: section.class.name },
      students: students.map((s) => ({
        id: s.id,
        admissionNo: s.admissionNo,
        rollNo: s.rollNo || '',
        fullName: `${s.firstName} ${s.lastName || ''}`.trim(),
        gender: s.gender,
        photoUrl: s.photoUrl || null,
      })),
    };
  }

  // -----------------------------------------------------------------------
  // Subjects CRUD
  // -----------------------------------------------------------------------

  async listSubjects(tenantId: string) {
    const subjects = await this.prisma.subject.findMany({
      where: { tenantId, isActive: true },
      orderBy: { name: 'asc' },
      include: {
        _count: { select: { teacherAllocs: true, timetablePeriods: true } },
      },
    });
    return { success: true, subjects };
  }

  async createSubject(
    tenantId: string,
    actor: JwtPayload,
    body: { name?: string; code?: string; description?: string }
  ) {
    const name = (body?.name || '').trim();
    const code = (body?.code || '').trim().toUpperCase();
    if (!name || !code) {
      throw new BadRequestException('Subject name and code are required.');
    }

    const dup = await this.prisma.subject.findFirst({
      where: {
        tenantId,
        OR: [
          { name: { equals: name, mode: 'insensitive' } },
          { code: { equals: code, mode: 'insensitive' } },
        ],
      },
      select: { id: true, isActive: true },
    });
    if (dup) {
      if (!dup.isActive) {
        const reactivated = await this.prisma.subject.update({
          where: { id: dup.id },
          data: {
            isActive: true,
            name,
            code,
            description: body?.description?.trim() || null,
          },
        });
        return { success: true, subject: reactivated };
      }
      throw new ConflictException(`Subject "${name}" (${code}) already exists.`);
    }

    const subject = await this.prisma.subject.create({
      data: {
        tenantId,
        name,
        code,
        description: body?.description?.trim() || null,
      },
    });

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'ACADEMIC_SUBJECT_CREATED',
        resource: 'Subject',
        details: { subjectId: subject.id, name: subject.name, code: subject.code },
      },
    });

    return { success: true, subject };
  }

  async updateSubject(
    tenantId: string,
    subjectId: string,
    body: { name?: string; code?: string; description?: string; isActive?: boolean }
  ) {
    const existing = await this.prisma.subject.findFirst({
      where: { id: subjectId, tenantId },
    });
    if (!existing) throw new NotFoundException('Subject not found.');

    const updated = await this.prisma.subject.update({
      where: { id: existing.id },
      data: {
        ...(body?.name?.trim() ? { name: body.name.trim() } : {}),
        ...(body?.code?.trim() ? { code: body.code.trim().toUpperCase() } : {}),
        ...(body?.description !== undefined
          ? { description: body.description?.trim() || null }
          : {}),
        ...(typeof body?.isActive === 'boolean' ? { isActive: body.isActive } : {}),
      },
    });
    return { success: true, subject: updated };
  }

  async deleteSubject(tenantId: string, subjectId: string) {
    const existing = await this.prisma.subject.findFirst({
      where: { id: subjectId, tenantId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Subject not found.');

    await this.prisma.subject.update({
      where: { id: existing.id },
      data: { isActive: false },
    });
    return { success: true, deletedId: existing.id };
  }

  // -----------------------------------------------------------------------
  // Teachers & Faculty (backed by TenantMembership + User)
  // -----------------------------------------------------------------------

  async listTeachers(tenantId: string) {
    const memberships = await this.prisma.tenantMembership.findMany({
      where: {
        tenantId,
        isActive: true,
        role: { in: ['TEACHER', 'VICE_PRINCIPAL', 'PRINCIPAL'] },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, name: true, email: true } },
        classTeacherSections: {
          select: { id: true, name: true, class: { select: { name: true } } },
        },
        teacherAllocations: {
          include: {
            subject: { select: { id: true, name: true, code: true } },
            section: { select: { id: true, name: true, class: { select: { name: true } } } },
          },
        },
      },
    });

    return {
      success: true,
      teachers: memberships.map((m) => ({
        membershipId: m.id,
        userId: m.userId,
        name: m.user.name,
        email: m.user.email,
        role: m.role,
        designation: m.designation || (m.role === 'TEACHER' ? 'Subject Teacher' : m.role),
        classTeacherOf: m.classTeacherSections.map((s) => `${s.class.name} - ${s.name}`),
        subjectAllocations: m.teacherAllocations.map((a) => ({
          id: a.id,
          subjectName: a.subject.name,
          subjectCode: a.subject.code,
          classSection: `${a.section.class.name} - ${a.section.name}`,
        })),
      })),
    };
  }
}
