import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { addDays, isoDate, parseDateOnly } from './attendance-date.util.js';
import { AttendanceNotificationService } from './attendance-notification.service.js';

const EARLY_DEPARTURE_AUTH_ROLES = new Set([
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'SCHOOL_ADMIN',
  'ADMIN',
  'GATE_OPERATOR',
  'ACADEMIC_COORDINATOR',
  'MASTER_ADMIN',
]);

@Injectable()
export class MovementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: AttendanceNotificationService
  ) {}

  private async findStudent(tenantId: string, studentIdOrCode: string) {
    const clean = (studentIdOrCode || '').trim();
    if (!clean) throw new BadRequestException('studentId or admissionNo is required.');

    const student = await this.prisma.student.findFirst({
      where: {
        tenantId,
        status: 'ACTIVE',
        OR: [{ id: clean }, { admissionNo: clean }],
      },
      include: {
        section: { select: { name: true, class: { select: { name: true } } } },
      },
    });
    if (!student) throw new NotFoundException('Active student not found.');
    return student;
  }

  async recordMovement(
    tenantId: string,
    actor: JwtPayload,
    body: {
      studentId?: string;
      admissionNo?: string;
      movementType:
        | 'SCHOOL_ENTRY'
        | 'SCHOOL_EXIT'
        | 'EARLY_DEPARTURE'
        | 'RE_ENTRY'
        | 'AUTHORIZED_MOVEMENT'
        | 'EMERGENCY_EXIT';
      gateLocation?: string;
      deviceId?: string;
      authorizationReason?: string;
      remarks?: string;
      notifyGuardian?: boolean;
    }
  ) {
    const student = await this.findStudent(
      tenantId,
      body.studentId || body.admissionNo || ''
    );
    const movementType = String(body.movementType || '').toUpperCase();
    const allowed = new Set([
      'SCHOOL_ENTRY',
      'SCHOOL_EXIT',
      'EARLY_DEPARTURE',
      'RE_ENTRY',
      'AUTHORIZED_MOVEMENT',
      'EMERGENCY_EXIT',
    ]);
    if (!allowed.has(movementType)) {
      throw new BadRequestException(`Invalid movementType "${body.movementType}".`);
    }

    if (
      movementType === 'EARLY_DEPARTURE' ||
      movementType === 'AUTHORIZED_MOVEMENT' ||
      movementType === 'EMERGENCY_EXIT'
    ) {
      if (!EARLY_DEPARTURE_AUTH_ROLES.has((actor.role || '').toUpperCase())) {
        throw new ForbiddenException(
          'Your role is not authorized to approve early departures or emergency exits.'
        );
      }
      if (!body.authorizationReason?.trim()) {
        throw new BadRequestException(
          'authorizationReason is required for early departures and emergency exits.'
        );
      }
    }

    const now = new Date();
    const actorLabel = actor.name || actor.email || 'GateOperator';

    let guardianNotified = false;
    let guardianNotifiedAt: Date | null = null;
    const shouldNotify =
      body.notifyGuardian !== false &&
      (movementType === 'EARLY_DEPARTURE' ||
        movementType === 'EMERGENCY_EXIT' ||
        movementType === 'SCHOOL_EXIT');

    const movement = await this.prisma.studentMovement.create({
      data: {
        tenantId,
        studentId: student.id,
        deviceId: body.deviceId || null,
        movementType: movementType as any,
        timestamp: now,
        gateLocation: body.gateLocation?.trim() || 'Main Gate',
        authorizedBy:
          movementType === 'EARLY_DEPARTURE' ||
          movementType === 'AUTHORIZED_MOVEMENT' ||
          movementType === 'EMERGENCY_EXIT'
            ? actorLabel
            : null,
        authorizationReason: body.authorizationReason?.trim() || null,
        remarks: body.remarks?.trim() || null,
        guardianNotified: false,
      },
    });

    if (shouldNotify) {
      const fullName = `${student.firstName} ${student.lastName || ''}`.trim();
      const label = movementType.replace(/_/g, ' ').toLowerCase();
      const notif = await this.notificationService.queueStudentNotification({
        tenantId,
        studentId: student.id,
        eventType: movementType === 'EARLY_DEPARTURE' ? 'EARLY_DEPARTURE' : 'MOVEMENT_ALERT',
        subject: `Campus Gate Update: ${fullName}`,
        message: `${fullName} (${student.admissionNo}) recorded ${label} at ${movement.gateLocation} at ${now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}.${body.authorizationReason ? ` Reason: ${body.authorizationReason.trim()}` : ''}`,
        metadata: { movementId: movement.id, movementType },
      });
      if (notif.queued) {
        guardianNotified = true;
        guardianNotifiedAt = new Date();
        await this.prisma.studentMovement.update({
          where: { id: movement.id },
          data: { guardianNotified, guardianNotifiedAt },
        });
      }
    }

    // Update DailyAttendance punch timestamps on entry/exit/early departure
    const today = parseDateOnly(isoDate(now));
    const existingDaily = await this.prisma.dailyAttendance.findUnique({
      where: {
        tenantId_studentId_date: { tenantId, studentId: student.id, date: today },
      },
    });

    if (movementType === 'SCHOOL_ENTRY' || movementType === 'RE_ENTRY') {
      if (!existingDaily) {
        await this.prisma.dailyAttendance.create({
          data: {
            tenantId,
            studentId: student.id,
            date: today,
            status: 'PRESENT',
            firstPunchIn: now,
            punchSource: 'RFID_GATE_READER',
            editedBy: actorLabel,
          },
        });
      } else if (!existingDaily.firstPunchIn && existingDaily.finalizationStatus !== 'FINALIZED') {
        await this.prisma.dailyAttendance.update({
          where: { id: existingDaily.id },
          data: { firstPunchIn: now },
        });
      }
    } else if (
      movementType === 'SCHOOL_EXIT' ||
      movementType === 'EARLY_DEPARTURE' ||
      movementType === 'EMERGENCY_EXIT'
    ) {
      if (existingDaily && existingDaily.finalizationStatus !== 'FINALIZED') {
        await this.prisma.dailyAttendance.update({
          where: { id: existingDaily.id },
          data: {
            lastPunchOut: now,
            ...(movementType === 'EARLY_DEPARTURE' ? { status: 'HALF_DAY' } : {}),
          },
        });
      }
    }

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: `STUDENT_MOVEMENT_${movementType}`,
        resource: 'StudentMovement',
        details: {
          movementId: movement.id,
          studentId: student.id,
          gateLocation: movement.gateLocation,
          authorizationReason: movement.authorizationReason,
          guardianNotified,
        },
      },
    });

    return {
      success: true,
      movement: {
        ...movement,
        guardianNotified,
        guardianNotifiedAt,
      },
      student: {
        id: student.id,
        admissionNo: student.admissionNo,
        fullName: `${student.firstName} ${student.lastName || ''}`.trim(),
        className: student.section?.class?.name || '',
        sectionName: student.section?.name || '',
      },
    };
  }

  async listMovements(
    tenantId: string,
    query: { date?: string; movementType?: string; studentId?: string; search?: string }
  ) {
    const targetDate = parseDateOnly(query.date);
    const nextDay = addDays(targetDate, 1);

    const rows = await this.prisma.studentMovement.findMany({
      where: {
        tenantId,
        timestamp: { gte: targetDate, lt: nextDay },
        ...(query.movementType ? { movementType: query.movementType as any } : {}),
        ...(query.studentId ? { studentId: query.studentId } : {}),
        ...(query.search?.trim()
          ? {
              student: {
                OR: [
                  { firstName: { contains: query.search.trim(), mode: 'insensitive' } },
                  { lastName: { contains: query.search.trim(), mode: 'insensitive' } },
                  { admissionNo: { contains: query.search.trim(), mode: 'insensitive' } },
                ],
              },
            }
          : {}),
      },
      orderBy: { timestamp: 'desc' },
      take: 250,
      include: {
        student: {
          select: {
            id: true,
            admissionNo: true,
            rollNo: true,
            firstName: true,
            lastName: true,
            section: { select: { name: true, class: { select: { name: true } } } },
          },
        },
        device: { select: { id: true, name: true } },
      },
    });

    const summary = {
      total: rows.length,
      entries: rows.filter((r) => r.movementType === 'SCHOOL_ENTRY' || r.movementType === 'RE_ENTRY').length,
      exits: rows.filter((r) => r.movementType === 'SCHOOL_EXIT').length,
      earlyDepartures: rows.filter((r) => r.movementType === 'EARLY_DEPARTURE').length,
      emergencyExits: rows.filter((r) => r.movementType === 'EMERGENCY_EXIT').length,
    };

    return {
      success: true,
      date: isoDate(targetDate),
      summary,
      movements: rows.map((m) => ({
        id: m.id,
        studentId: m.studentId,
        studentName: `${m.student.firstName} ${m.student.lastName || ''}`.trim(),
        admissionNo: m.student.admissionNo,
        className: m.student.section?.class?.name || '',
        sectionName: m.student.section?.name || '',
        movementType: m.movementType,
        timestamp: m.timestamp.toISOString(),
        gateLocation: m.gateLocation,
        authorizedBy: m.authorizedBy,
        authorizationReason: m.authorizationReason,
        guardianNotified: m.guardianNotified,
        deviceName: m.device?.name || null,
        remarks: m.remarks,
      })),
    };
  }

  async getStudentMovementHistory(tenantId: string, studentId: string) {
    const student = await this.findStudent(tenantId, studentId);
    const movements = await this.prisma.studentMovement.findMany({
      where: { tenantId, studentId: student.id },
      orderBy: { timestamp: 'desc' },
      take: 100,
      include: { device: { select: { id: true, name: true } } },
    });

    return {
      success: true,
      student: {
        id: student.id,
        admissionNo: student.admissionNo,
        fullName: `${student.firstName} ${student.lastName || ''}`.trim(),
        className: student.section?.class?.name || '',
        sectionName: student.section?.name || '',
      },
      movements,
    };
  }
}
