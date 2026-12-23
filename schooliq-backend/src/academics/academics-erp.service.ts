import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

interface AcademicsErpState {
  sections: Array<{ id: string; name: string }>;
  subjectTypes: string[];
  subjectMeta: Record<string, { types: string[]; mergeWithId?: string }>;
  subjectGroups: Array<{
    id: string;
    name: string;
    className: string;
    sectionName: string;
    subjectIds: string[];
    subjectNames: string[];
    description?: string;
  }>;
  timetableSlots: Array<{
    id: string;
    className: string;
    sectionName: string;
    subjectGroupId?: string;
    subjectGroupName?: string;
    subjectId: string;
    subjectName: string;
    teacherId?: string;
    teacherName: string;
    days: string[];
    startTime: string;
    endTime: string;
    roomNo?: string;
  }>;
  castes: Array<{ id: string; name: string }>;
  categories: Array<{ id: string; name: string }>;
  classMeta: Record<
    string,
    {
      classTeacherId?: string;
      classTeacherName?: string;
      coTeacherIds?: string[];
      coTeacherNames?: string[];
    }
  >;
  deletedClasses: Array<{
    id: string;
    name: string;
    sections: string[];
    deletedAt: string;
  }>;
  hiddenSectionIds: string[];
  homework?: Array<{
    id: string;
    title: string;
    subject: string;
    className: string;
    sectionName: string;
    dueDate: string;
    teacherName: string;
    description: string;
    status: string;
    createdAt: string;
  }>;
  lessons?: Array<{
    id: string;
    title: string;
    subject: string;
    className: string;
    teacherName: string;
    weekLabel: string;
    objectives: string;
    status: string;
    progress: number;
    createdAt: string;
  }>;
  workloads?: Array<{
    id: string;
    teacherId: string;
    teacherName: string;
    subject: string;
    className: string;
    periodsPerWeek: number;
    roleNote?: string;
  }>;
}

const DEFAULT_STATE: AcademicsErpState = {
  sections: [
    { id: 'sec-a', name: 'A' },
    { id: 'sec-b', name: 'B' },
    { id: 'sec-c', name: 'C' },
  ],
  subjectTypes: ['Theory', 'Practical'],
  subjectMeta: {},
  subjectGroups: [],
  timetableSlots: [],
  castes: [
    { id: 'caste-gen', name: 'GEN' },
    { id: 'caste-obc', name: 'OBC' },
    { id: 'caste-ews', name: 'EWS' },
    { id: 'caste-sc', name: 'SC' },
    { id: 'caste-st', name: 'ST' },
  ],
  categories: [
    { id: 'cat-general', name: 'GENERAL' },
    { id: 'cat-bpl', name: 'BPL' },
    { id: 'cat-sibling', name: 'SIBLING' },
    { id: 'cat-sports', name: 'SPORTS' },
  ],
  classMeta: {},
  deletedClasses: [],
  hiddenSectionIds: [],
};

@Injectable()
export class AcademicsErpService {
  constructor(private readonly prisma: PrismaService) {}

  private async getState(tenantId: string): Promise<{
    settings: Record<string, any>;
    state: AcademicsErpState;
  }> {
    const db = await this.prisma.forTenant(tenantId);
    const tenant = await db.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const settings =
      tenant?.systemSettings && typeof tenant.systemSettings === 'object'
        ? (tenant.systemSettings as Record<string, any>)
        : {};
    const raw =
      settings.academicsErp && typeof settings.academicsErp === 'object'
        ? (settings.academicsErp as Partial<AcademicsErpState>)
        : {};

    const state: AcademicsErpState = {
      sections: Array.isArray(raw.sections) ? raw.sections : DEFAULT_STATE.sections,
      subjectTypes: Array.isArray(raw.subjectTypes)
        ? raw.subjectTypes
        : DEFAULT_STATE.subjectTypes,
      subjectMeta:
        raw.subjectMeta && typeof raw.subjectMeta === 'object' ? raw.subjectMeta : {},
      subjectGroups: Array.isArray(raw.subjectGroups) ? raw.subjectGroups : [],
      timetableSlots: Array.isArray(raw.timetableSlots) ? raw.timetableSlots : [],
      castes: Array.isArray(raw.castes) ? raw.castes : DEFAULT_STATE.castes,
      categories: Array.isArray(raw.categories)
        ? raw.categories
        : DEFAULT_STATE.categories,
      classMeta:
        raw.classMeta && typeof raw.classMeta === 'object' ? raw.classMeta : {},
      deletedClasses: Array.isArray(raw.deletedClasses) ? raw.deletedClasses : [],
      hiddenSectionIds: Array.isArray(raw.hiddenSectionIds) ? raw.hiddenSectionIds : [],
    };
    return { settings, state };
  }

  private async saveState(
    tenantId: string,
    settings: Record<string, any>,
    state: AcademicsErpState
  ) {
    const db = await this.prisma.forTenant(tenantId);
    await db.tenant.update({
      where: { id: tenantId },
      data: {
        systemSettings: { ...settings, academicsErp: state } as any,
      },
    });
  }

  async getBootstrap(tenantId: string) {
    const db = await this.prisma.forTenant(tenantId);
    const [
      { state },
      classes,
      subjects,
      sessions,
      memberships,
      deletedStudents,
    ] = await Promise.all([
      this.getState(tenantId),
      db.class.findMany({
        where: { tenantId },
        orderBy: [{ numericGrade: 'asc' }, { name: 'asc' }],
        include: {
          sections: {
            orderBy: { name: 'asc' },
            include: { _count: { select: { students: true } } },
          },
        },
      }),
      db.subject.findMany({
        where: { tenantId },
        orderBy: { name: 'asc' },
      }),
      db.academicSession.findMany({
        where: { tenantId },
        orderBy: { startDate: 'desc' },
      }),
      db.tenantMembership.findMany({
        where: { tenantId, isActive: true },
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.student.findMany({
        where: { tenantId, status: 'INACTIVE' },
        include: {
          section: { include: { class: true } },
          guardians: { where: { isPrimary: true }, take: 1 },
        },
        orderBy: { updatedAt: 'desc' },
        take: 250,
      }),
    ]);

    const teachers = memberships
      .filter((m) =>
        ['TEACHER', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SCHOOL_ADMIN', 'ADMIN'].includes(
          String(m.role || '').toUpperCase()
        )
      )
      .map((m) => ({
        id: m.id,
        userId: m.userId,
        name: m.user.name,
        designation: m.designation || m.role,
      }));

    const hiddenIds = new Set<string>(state.hiddenSectionIds || []);

    return {
      success: true,
      sections: state.sections,
      classes: classes
        .filter((c) => !state.deletedClasses.some((dc) => dc.id === c.id))
        .map((c) => {
          const meta = state.classMeta[c.id] || {};
          const visibleSecs = c.sections
            .filter((s) => !hiddenIds.has(s.id))
            .map((s) => ({
              id: s.id,
              name: s.name,
              studentCount: s._count.students,
            }));
          return {
            id: c.id,
            name: c.name,
            numericGrade: c.numericGrade,
            sections: visibleSecs,
            classTeacherId: meta.classTeacherId || '',
            classTeacherName: meta.classTeacherName || '',
            coTeacherIds: meta.coTeacherIds || [],
            coTeacherNames: meta.coTeacherNames || [],
          };
        })
        .filter((c) => c.sections.length > 0),
      subjects: subjects.map((sub) => {
        const meta = state.subjectMeta[sub.id] || { types: ['Theory'] };
        const mergedTarget = meta.mergeWithId
          ? subjects.find((x) => x.id === meta.mergeWithId)
          : undefined;
        return {
          id: sub.id,
          name: sub.name,
          code: sub.code || '',
          types: meta.types || ['Theory'],
          mergeWithId: meta.mergeWithId || '',
          mergeWithName: mergedTarget?.name || '',
        };
      }),
      subjectTypes: state.subjectTypes,
      subjectGroups: state.subjectGroups,
      timetableSlots: state.timetableSlots,
      castes: state.castes,
      categories: state.categories,
      sessions: sessions.map((s) => ({
        id: s.id,
        name: s.name,
        isCurrent: s.isCurrent,
        startDate: s.startDate,
        endDate: s.endDate,
      })),
      teachers,
      deletedClasses: state.deletedClasses,
      deletedStudents: deletedStudents.map((s) => ({
        id: s.id,
        admissionNo: s.admissionNo,
        name: `${s.firstName} ${s.lastName === '-' ? '' : s.lastName}`.trim(),
        rollNo: s.rollNo || 'N/A',
        className: s.section?.class?.name || 'Unassigned',
        sectionName: s.section?.name || 'A',
        fatherName: s.guardians[0]?.fullName || 'N/A',
        deletedAt: s.updatedAt,
      })),
    };
  }

  async saveSection(tenantId: string, body: { id?: string; name: string }) {
    const name = String(body?.name || '').trim().toUpperCase();
    if (!name) throw new BadRequestException('Section name is required.');
    const { settings, state } = await this.getState(tenantId);
    const id = body?.id || `sec-${Date.now()}`;
    const idx = state.sections.findIndex((s) => s.id === id);
    if (idx >= 0) {
      state.sections[idx] = { id, name };
    } else if (!state.sections.some((s) => s.name.toUpperCase() === name)) {
      state.sections = [...state.sections, { id, name }];
    }
    await this.saveState(tenantId, settings, state);
    return { success: true, section: { id, name } };
  }

  async deleteSection(tenantId: string, id: string) {
    const { settings, state } = await this.getState(tenantId);
    state.sections = state.sections.filter((s) => s.id !== id);
    await this.saveState(tenantId, settings, state);
    return { success: true };
  }

  async saveClass(
    tenantId: string,
    body: {
      id?: string;
      name: string;
      sectionNames: string[];
      classTeacherId?: string;
      classTeacherName?: string;
      coTeacherIds?: string[];
      coTeacherNames?: string[];
    }
  ) {
    const name = String(body?.name || '').trim();
    if (!name) throw new BadRequestException('Class name is required.');
    const secNames = Array.isArray(body?.sectionNames)
      ? body.sectionNames.map((s) => String(s).trim()).filter(Boolean)
      : [];
    if (secNames.length === 0) {
      throw new BadRequestException('Select at least one section.');
    }

    const numericMatch = name.match(/\d+/);
    const numericGrade = numericMatch ? Number(numericMatch[0]) : 0;

    let cls = body?.id
      ? await this.prisma.class.findFirst({ where: { id: body.id, tenantId } })
      : await this.prisma.class.findFirst({
          where: { tenantId, name: { equals: name, mode: 'insensitive' } },
        });

    if (!cls) {
      let branch = await this.prisma.branch.findFirst({ where: { tenantId } });
      if (!branch) {
        branch = await this.prisma.branch.create({
          data: { tenantId, name: 'Main Campus', code: 'MAIN', isMain: true },
        });
      }
      let session = await this.prisma.academicSession.findFirst({
        where: { tenantId, isCurrent: true },
      });
      if (!session) {
        const y = new Date().getFullYear();
        session = await this.prisma.academicSession.create({
          data: {
            tenantId,
            name: `${y}-${y + 1}`,
            startDate: new Date(`${y}-04-01`),
            endDate: new Date(`${y + 1}-03-31`),
            isCurrent: true,
          },
        });
      }
      cls = await this.prisma.class.create({
        data: {
          tenantId,
          branchId: branch.id,
          academicSessionId: session.id,
          name,
          numericGrade,
        },
      });
    } else {
      cls = await this.prisma.class.update({
        where: { id: cls.id },
        data: { name, numericGrade },
      });
    }

    // Ensure selected sections exist on this class
    const existingSecs = await this.prisma.section.findMany({
      where: { tenantId, classId: cls.id },
    });
    for (const sName of secNames) {
      if (!existingSecs.some((e) => e.name.toUpperCase() === sName.toUpperCase())) {
        await this.prisma.section.create({
          data: { tenantId, classId: cls.id, name: sName, capacity: 45 },
        });
      }
    }

    const { settings, state } = await this.getState(tenantId);
    state.classMeta[cls.id] = {
      classTeacherId: body?.classTeacherId || '',
      classTeacherName: body?.classTeacherName || '',
      coTeacherIds: Array.isArray(body?.coTeacherIds) ? body.coTeacherIds : [],
      coTeacherNames: Array.isArray(body?.coTeacherNames) ? body.coTeacherNames : [],
    };
    await this.saveState(tenantId, settings, state);

    return { success: true, classId: cls.id };
  }

  async deleteClassToRecycleBin(
    tenantId: string,
    id: string,
    sectionId?: string
  ) {
    const cls = await this.prisma.class.findFirst({
      where: { id, tenantId },
      include: { sections: true },
    });
    if (!cls) throw new NotFoundException('Class not found.');

    const { settings, state } = await this.getState(tenantId);

    // If deleting a specific section and class has >1 visible sections, delete/hide only that section
    const visibleSections = cls.sections.filter(
      (s) => !state.hiddenSectionIds.includes(s.id)
    );
    if (sectionId && visibleSections.length > 1) {
      try {
        await this.prisma.section.delete({ where: { id: sectionId } });
      } catch {
        state.hiddenSectionIds = Array.from(
          new Set([...state.hiddenSectionIds, sectionId])
        );
        await this.saveState(tenantId, settings, state);
      }
      return { success: true };
    }

    state.deletedClasses = [
      {
        id: cls.id,
        name: cls.name,
        sections: cls.sections.map((s) => s.name),
        deletedAt: new Date().toISOString(),
      },
      ...state.deletedClasses.filter((d) => d.id !== cls.id),
    ];
    await this.saveState(tenantId, settings, state);

    const totalStudents = await this.prisma.student.count({
      where: { tenantId, section: { classId: cls.id } },
    });
    if (totalStudents === 0) {
      try {
        await this.prisma.section.deleteMany({ where: { tenantId, classId: cls.id } });
        await this.prisma.class.delete({ where: { id: cls.id } });
      } catch {
        // Soft-archived in deletedClasses if historical FK records exist
      }
    }

    return { success: true };
  }

  async bulkDeleteClasses(
    tenantId: string,
    items: Array<{ classId: string; sectionId?: string }>
  ) {
    if (!Array.isArray(items) || items.length === 0) {
      throw new BadRequestException('No classes selected.');
    }
    let deletedCount = 0;
    const errors: string[] = [];
    for (const item of items) {
      try {
        await this.deleteClassToRecycleBin(
          tenantId,
          item.classId,
          item.sectionId
        );
        deletedCount += 1;
      } catch (err) {
        errors.push(err instanceof Error ? err.message : 'Delete failed');
      }
    }
    if (deletedCount === 0 && errors.length > 0) {
      throw new BadRequestException(errors[0]);
    }
    return { success: true, deletedCount, errors };
  }

  async restoreDeletedClass(tenantId: string, deletedId: string) {
    const { settings, state } = await this.getState(tenantId);
    const target = state.deletedClasses.find((c) => c.id === deletedId);
    if (!target) throw new NotFoundException('Deleted class not found.');

    await this.saveClass(tenantId, {
      name: target.name,
      sectionNames: target.sections.length > 0 ? target.sections : ['A'],
    });
    state.deletedClasses = state.deletedClasses.filter((c) => c.id !== deletedId);
    await this.saveState(tenantId, settings, state);
    return { success: true };
  }

  async permanentDeleteClass(tenantId: string, deletedId: string) {
    const { settings, state } = await this.getState(tenantId);
    state.deletedClasses = state.deletedClasses.filter((c) => c.id !== deletedId);
    await this.saveState(tenantId, settings, state);
    return { success: true };
  }

  async saveSubject(
    tenantId: string,
    body: {
      id?: string;
      name: string;
      code?: string;
      types?: string[];
      mergeWithId?: string;
    }
  ) {
    const name = String(body?.name || '').trim();
    if (!name) throw new BadRequestException('Subject name is required.');
    const code =
      body?.code?.trim() ||
      `${name.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'SUB'}-${Date.now().toString().slice(-3)}`;

    let sub = body?.id
      ? await this.prisma.subject.findFirst({ where: { id: body.id, tenantId } })
      : null;
    if (sub) {
      sub = await this.prisma.subject.update({
        where: { id: sub.id },
        data: { name, code },
      });
    } else {
      sub = await this.prisma.subject.create({
        data: { tenantId, name, code },
      });
    }

    const { settings, state } = await this.getState(tenantId);
    state.subjectMeta[sub.id] = {
      types: Array.isArray(body?.types) && body.types.length > 0 ? body.types : ['Theory'],
      mergeWithId: body?.mergeWithId || undefined,
    };
    await this.saveState(tenantId, settings, state);
    return { success: true, subject: sub };
  }

  async deleteSubject(tenantId: string, id: string) {
    await this.prisma.subject.deleteMany({ where: { id, tenantId } });
    const { settings, state } = await this.getState(tenantId);
    delete state.subjectMeta[id];
    await this.saveState(tenantId, settings, state);
    return { success: true };
  }

  async saveSubjectType(tenantId: string, name: string) {
    const clean = String(name || '').trim();
    if (!clean) throw new BadRequestException('Type name is required.');
    const { settings, state } = await this.getState(tenantId);
    if (!state.subjectTypes.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      state.subjectTypes = [...state.subjectTypes, clean];
      await this.saveState(tenantId, settings, state);
    }
    return { success: true, subjectTypes: state.subjectTypes };
  }

  async saveSubjectGroup(tenantId: string, body: any) {
    const name = String(body?.name || '').trim();
    if (!name) throw new BadRequestException('Group name is required.');
    const { settings, state } = await this.getState(tenantId);
    const id = body?.id || `grp-${Date.now()}`;
    const item = {
      id,
      name,
      className: String(body?.className || ''),
      sectionName: String(body?.sectionName || ''),
      subjectIds: Array.isArray(body?.subjectIds) ? body.subjectIds : [],
      subjectNames: Array.isArray(body?.subjectNames) ? body.subjectNames : [],
      description: String(body?.description || ''),
    };
    const idx = state.subjectGroups.findIndex((g) => g.id === id);
    if (idx >= 0) state.subjectGroups[idx] = item;
    else state.subjectGroups = [item, ...state.subjectGroups];
    await this.saveState(tenantId, settings, state);
    return { success: true, group: item };
  }

  async deleteSubjectGroup(tenantId: string, id: string) {
    const { settings, state } = await this.getState(tenantId);
    state.subjectGroups = state.subjectGroups.filter((g) => g.id !== id);
    await this.saveState(tenantId, settings, state);
    return { success: true };
  }

  async saveTimetableSlot(tenantId: string, body: any) {
    const { settings, state } = await this.getState(tenantId);
    const id = body?.id || `tt-${Date.now()}`;
    const slot = {
      id,
      className: String(body?.className || ''),
      sectionName: String(body?.sectionName || ''),
      subjectGroupId: body?.subjectGroupId || '',
      subjectGroupName: body?.subjectGroupName || '',
      subjectId: String(body?.subjectId || ''),
      subjectName: String(body?.subjectName || ''),
      teacherId: body?.teacherId || '',
      teacherName: String(body?.teacherName || ''),
      days: Array.isArray(body?.days) ? body.days : [],
      startTime: String(body?.startTime || ''),
      endTime: String(body?.endTime || ''),
      roomNo: String(body?.roomNo || ''),
    };
    const idx = state.timetableSlots.findIndex((t) => t.id === id);
    if (idx >= 0) state.timetableSlots[idx] = slot;
    else state.timetableSlots = [slot, ...state.timetableSlots];
    await this.saveState(tenantId, settings, state);
    return { success: true, slot };
  }

  async deleteTimetableSlot(tenantId: string, id: string) {
    const { settings, state } = await this.getState(tenantId);
    state.timetableSlots = state.timetableSlots.filter((t) => t.id !== id);
    await this.saveState(tenantId, settings, state);
    return { success: true };
  }

  async saveCaste(tenantId: string, body: { id?: string; name: string }) {
    const name = String(body?.name || '').trim().toUpperCase();
    if (!name) throw new BadRequestException('Caste name is required.');
    const { settings, state } = await this.getState(tenantId);
    const id = body?.id || `caste-${Date.now()}`;
    const idx = state.castes.findIndex((c) => c.id === id);
    if (idx >= 0) state.castes[idx] = { id, name };
    else state.castes = [...state.castes, { id, name }];
    await this.saveState(tenantId, settings, state);
    return { success: true };
  }

  async deleteCaste(tenantId: string, id: string) {
    const { settings, state } = await this.getState(tenantId);
    state.castes = state.castes.filter((c) => c.id !== id);
    await this.saveState(tenantId, settings, state);
    return { success: true };
  }

  async saveCategory(tenantId: string, body: { id?: string; name: string }) {
    const name = String(body?.name || '').trim().toUpperCase();
    if (!name) throw new BadRequestException('Category name is required.');
    const { settings, state } = await this.getState(tenantId);
    const id = body?.id || `cat-${Date.now()}`;
    const idx = state.categories.findIndex((c) => c.id === id);
    if (idx >= 0) state.categories[idx] = { id, name };
    else state.categories = [...state.categories, { id, name }];
    await this.saveState(tenantId, settings, state);
    return { success: true };
  }

  async deleteCategory(tenantId: string, id: string) {
    const { settings, state } = await this.getState(tenantId);
    state.categories = state.categories.filter((c) => c.id !== id);
    await this.saveState(tenantId, settings, state);
    return { success: true };
  }

  async saveSession(tenantId: string, body: { id?: string; name: string }) {
    const name = String(body?.name || '').trim();
    if (!name) throw new BadRequestException('Session year is required.');
    const startYearMatch = name.match(/\d{4}/);
    const startYear = startYearMatch ? Number(startYearMatch[0]) : new Date().getFullYear();

    if (body?.id) {
      await this.prisma.academicSession.updateMany({
        where: { id: body.id, tenantId },
        data: { name },
      });
    } else {
      const existingCount = await this.prisma.academicSession.count({ where: { tenantId } });
      await this.prisma.academicSession.create({
        data: {
          tenantId,
          name,
          startDate: new Date(`${startYear}-04-01`),
          endDate: new Date(`${startYear + 1}-03-31`),
          isCurrent: existingCount === 0,
        },
      });
    }
    return { success: true };
  }

  async deleteSession(tenantId: string, id: string) {
    const session = await this.prisma.academicSession.findFirst({
      where: { id, tenantId },
    });
    if (!session) throw new NotFoundException('Session not found.');
    if (session.isCurrent) {
      throw new BadRequestException('Cannot delete the active session.');
    }
    await this.prisma.academicSession.delete({ where: { id: session.id } });
    return { success: true };
  }

  async getHomework(tenantId: string) {
    const { state } = await this.getState(tenantId);
    return { success: true, items: state.homework || [] };
  }

  async saveHomework(tenantId: string, body: any) {
    const title = String(body?.title || '').trim();
    if (!title) throw new BadRequestException('Homework title is required.');
    const { settings, state } = await this.getState(tenantId);
    const list = Array.isArray(state.homework) ? [...state.homework] : [];
    const id = body?.id || `hw-${Date.now()}`;
    const item = {
      id,
      title,
      subject: String(body?.subject || 'General').trim(),
      className: String(body?.className || '').trim(),
      sectionName: String(body?.sectionName || 'All').trim(),
      dueDate: String(body?.dueDate || '').trim(),
      teacherName: String(body?.teacherName || 'Faculty').trim(),
      description: String(body?.description || '').trim(),
      status: String(body?.status || 'Published').trim(),
      createdAt: body?.createdAt || new Date().toISOString(),
    };
    const idx = list.findIndex((h) => h.id === id);
    if (idx >= 0) list[idx] = item;
    else list.unshift(item);
    state.homework = list;
    await this.saveState(tenantId, settings, state);
    return { success: true, item };
  }

  async deleteHomework(tenantId: string, id: string) {
    const { settings, state } = await this.getState(tenantId);
    state.homework = (state.homework || []).filter((h) => h.id !== id);
    await this.saveState(tenantId, settings, state);
    return { success: true };
  }

  async getLessons(tenantId: string) {
    const { state } = await this.getState(tenantId);
    return { success: true, items: state.lessons || [] };
  }

  async saveLesson(tenantId: string, body: any) {
    const title = String(body?.title || '').trim();
    if (!title) throw new BadRequestException('Lesson title is required.');
    const { settings, state } = await this.getState(tenantId);
    const list = Array.isArray(state.lessons) ? [...state.lessons] : [];
    const id = body?.id || `les-${Date.now()}`;
    const item = {
      id,
      title,
      subject: String(body?.subject || 'General').trim(),
      className: String(body?.className || '').trim(),
      teacherName: String(body?.teacherName || 'Faculty').trim(),
      weekLabel: String(body?.weekLabel || 'Current Week').trim(),
      objectives: String(body?.objectives || '').trim(),
      status: String(body?.status || 'Planned').trim(),
      progress: Number(body?.progress ?? 0),
      createdAt: body?.createdAt || new Date().toISOString(),
    };
    const idx = list.findIndex((l) => l.id === id);
    if (idx >= 0) list[idx] = item;
    else list.unshift(item);
    state.lessons = list;
    await this.saveState(tenantId, settings, state);
    return { success: true, item };
  }

  async deleteLesson(tenantId: string, id: string) {
    const { settings, state } = await this.getState(tenantId);
    state.lessons = (state.lessons || []).filter((l) => l.id !== id);
    await this.saveState(tenantId, settings, state);
    return { success: true };
  }

  async getWorkloads(tenantId: string) {
    const { state } = await this.getState(tenantId);
    return { success: true, items: state.workloads || [] };
  }

  async saveWorkload(tenantId: string, body: any) {
    const teacherName = String(body?.teacherName || '').trim();
    if (!teacherName) throw new BadRequestException('Teacher name is required.');
    const { settings, state } = await this.getState(tenantId);
    const list = Array.isArray(state.workloads) ? [...state.workloads] : [];
    const id = body?.id || `wl-${Date.now()}`;
    const item = {
      id,
      teacherId: String(body?.teacherId || '').trim(),
      teacherName,
      subject: String(body?.subject || '').trim(),
      className: String(body?.className || '').trim(),
      periodsPerWeek: Number(body?.periodsPerWeek ?? 6),
      roleNote: String(body?.roleNote || '').trim(),
    };
    const idx = list.findIndex((w) => w.id === id);
    if (idx >= 0) list[idx] = item;
    else list.unshift(item);
    state.workloads = list;
    await this.saveState(tenantId, settings, state);
    return { success: true, item };
  }

  async deleteWorkload(tenantId: string, id: string) {
    const { settings, state } = await this.getState(tenantId);
    state.workloads = (state.workloads || []).filter((w) => w.id !== id);
    await this.saveState(tenantId, settings, state);
    return { success: true };
  }
}
