import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { isoDate, parseDateOnly } from './attendance-date.util.js';
import {
  DeviceAdapterRegistry,
  type NormalizedDevicePunch,
} from './device-adapters.js';
import { AttendanceNotificationService } from './attendance-notification.service.js';

const RETRY_BACKOFF_MS = [60_000, 300_000, 900_000];

export interface RegisterDeviceDto {
  branchId?: string;
  name: string;
  deviceType: string;
  serialNumber?: string;
  ipAddress?: string;
  port?: number;
  location?: string;
  isActive?: boolean;
}

@Injectable()
export class DeviceSyncService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: AttendanceNotificationService
  ) {}

  private async resolveBranchId(tenantId: string, branchId?: string): Promise<string> {
    if (branchId?.trim()) {
      const found = await this.prisma.branch.findFirst({
        where: { id: branchId.trim(), tenantId },
        select: { id: true },
      });
      if (!found) throw new NotFoundException('Branch not found for this school.');
      return found.id;
    }

    const primary = await this.prisma.branch.findFirst({
      where: { tenantId },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
    if (primary) return primary.id;

    const created = await this.prisma.branch.create({
      data: { tenantId, name: 'Main Campus', code: 'BR-01', isMain: true },
      select: { id: true },
    });
    return created.id;
  }

  async listDevices(tenantId: string) {
    const [devices, recentLogs, pendingErrors] = await Promise.all([
      this.prisma.attendanceDevice.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
        include: { branch: { select: { id: true, name: true } } },
      }),
      this.prisma.deviceSyncLog.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
        take: 25,
        include: { device: { select: { id: true, name: true, deviceType: true } } },
      }),
      this.prisma.deviceSyncError.count({
        where: { tenantId, status: 'PENDING_RETRY' },
      }),
    ]);

    const enriched = await Promise.all(
      devices.map(async (dev) => {
        let health;
        try {
          const adapter = DeviceAdapterRegistry.resolve(dev.deviceType);
          health = await adapter.healthCheck(dev);
        } catch {
          health = {
            healthy: false,
            status: 'OFFLINE' as const,
            latencyMs: null,
            message: 'Unsupported adapter type',
            checkedAt: new Date().toISOString(),
          };
        }
        return { ...dev, health };
      })
    );

    return {
      success: true,
      supportedTypes: DeviceAdapterRegistry.listSupportedTypes(),
      devices: enriched,
      recentLogs,
      pendingErrorCount: pendingErrors,
    };
  }

  async registerDevice(tenantId: string, actor: JwtPayload, dto: RegisterDeviceDto) {
    const name = (dto?.name || '').trim();
    if (!name) throw new BadRequestException('Device name is required.');

    const adapter = DeviceAdapterRegistry.resolve(dto.deviceType);
    const branchId = await this.resolveBranchId(tenantId, dto.branchId);

    const device = await this.prisma.attendanceDevice.create({
      data: {
        tenantId,
        branchId,
        name,
        deviceType: adapter.adapterType,
        serialNumber: dto.serialNumber?.trim() || null,
        ipAddress: dto.ipAddress?.trim() || null,
        port: dto.port ? Number(dto.port) : 8080,
        location: dto.location?.trim() || null,
        isActive: dto.isActive ?? true,
        lastHeartbeat: new Date(),
      },
    });

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'ATTENDANCE_DEVICE_REGISTERED',
        resource: 'AttendanceDevice',
        details: {
          deviceId: device.id,
          name: device.name,
          deviceType: device.deviceType,
        },
      },
    });

    return { success: true, device };
  }

  async updateDevice(
    tenantId: string,
    deviceId: string,
    dto: Partial<RegisterDeviceDto>
  ) {
    const existing = await this.prisma.attendanceDevice.findFirst({
      where: { id: deviceId, tenantId },
    });
    if (!existing) throw new NotFoundException('Attendance device not found.');

    if (dto.deviceType) {
      DeviceAdapterRegistry.resolve(dto.deviceType);
    }

    const device = await this.prisma.attendanceDevice.update({
      where: { id: existing.id },
      data: {
        ...(dto.name?.trim() ? { name: dto.name.trim() } : {}),
        ...(dto.deviceType ? { deviceType: dto.deviceType.trim().toUpperCase() } : {}),
        ...(dto.serialNumber !== undefined
          ? { serialNumber: dto.serialNumber?.trim() || null }
          : {}),
        ...(dto.ipAddress !== undefined
          ? { ipAddress: dto.ipAddress?.trim() || null }
          : {}),
        ...(dto.port !== undefined ? { port: Number(dto.port) || 8080 } : {}),
        ...(dto.location !== undefined ? { location: dto.location?.trim() || null } : {}),
        ...(typeof dto.isActive === 'boolean' ? { isActive: dto.isActive } : {}),
      },
    });

    return { success: true, device };
  }

  async recordHeartbeat(tenantId: string, deviceId: string) {
    const existing = await this.prisma.attendanceDevice.findFirst({
      where: { id: deviceId, tenantId },
    });
    if (!existing) throw new NotFoundException('Attendance device not found.');

    const updated = await this.prisma.attendanceDevice.update({
      where: { id: existing.id },
      data: { lastHeartbeat: new Date() },
    });

    const adapter = DeviceAdapterRegistry.resolve(updated.deviceType);
    const health = await adapter.healthCheck(updated);

    return { success: true, device: updated, health };
  }

  private async resolveStudentFromPunch(tenantId: string, punch: NormalizedDevicePunch) {
    if (punch.isQrToken) {
      const tokenHash = createHash('sha256').update(punch.lookupCode).digest('hex');
      const student = await this.prisma.student.findFirst({
        where: { tenantId, qrTokenHash: tokenHash },
        include: {
          section: { select: { name: true, class: { select: { name: true } } } },
        },
      });
      if (!student) {
        throw new NotFoundException('QR token does not match any enrolled student.');
      }
      if (student.qrTokenRevoked) {
        throw new ForbiddenException('Student QR ID token has been revoked. Please rotate/reissue QR.');
      }
      if (student.status !== 'ACTIVE') {
        throw new ForbiddenException(`Student account is ${student.status}.`);
      }
      return student;
    }

    const student = await this.prisma.student.findFirst({
      where: {
        tenantId,
        status: 'ACTIVE',
        OR: [
          { admissionNo: { equals: punch.lookupCode, mode: 'insensitive' } },
          { id: punch.lookupCode },
        ],
      },
      include: {
        section: { select: { name: true, class: { select: { name: true } } } },
      },
    });

    if (!student) {
      throw new NotFoundException(`No active student found for code "${punch.lookupCode}".`);
    }
    return student;
  }

  async ingestPunch(
    tenantId: string,
    actor: JwtPayload | null,
    rawPayload: Record<string, unknown>,
    options: { deviceId?: string; adapterType?: string; queueOnFailure?: boolean } = {}
  ) {
    let device = null;
    if (options.deviceId) {
      device = await this.prisma.attendanceDevice.findFirst({
        where: { id: options.deviceId, tenantId },
      });
    }

    const adapterType = options.adapterType || device?.deviceType || String(rawPayload.source || 'POSIFLOW_T6900_USB');

    try {
      const adapter = DeviceAdapterRegistry.resolve(adapterType);
      const punch = adapter.normalizeEvent(rawPayload);
      const student = await this.resolveStudentFromPunch(tenantId, punch);

      const minuteWindow = Math.floor(punch.timestamp.getTime() / 60000);
      const idempotencyKey = createHash('sha256')
        .update(`${tenantId}:${student.id}:${punch.source}:${minuteWindow}`)
        .digest('hex');

      const existing = await this.prisma.attendanceEvent.findUnique({
        where: { idempotencyKey },
      });

      const today = parseDateOnly(isoDate(new Date(punch.timestamp.getTime() + 5.5 * 60 * 60 * 1000)));
      const existingDaily = await this.prisma.dailyAttendance.findUnique({
        where: {
          tenantId_studentId_date: { tenantId, studentId: student.id, date: today },
        },
      });

      const policy = await this.prisma.attendancePolicy.findUnique({
        where: { tenantId },
      });
      const recordingMode = policy?.studentRecordingMode === 'IN_ONLY' ? 'IN_ONLY' : 'IN_AND_OUT';
      const minGapMs = Math.max(1, policy?.minPunchGapMinutes ?? 60) * 60 * 1000;
      const elapsedFromIn = existingDaily?.firstPunchIn
        ? punch.timestamp.getTime() - existingDaily.firstPunchIn.getTime()
        : 0;

      // Auto-detect direction respecting In-Time Only mode & minimum punch gap
      let resolvedDirection: 'IN' | 'OUT' = 'IN';
      if (recordingMode === 'IN_AND_OUT') {
        if (punch.direction === 'OUT') {
          resolvedDirection = 'OUT';
        } else if (
          punch.direction === 'AUTO_DETECT' &&
          existingDaily?.firstPunchIn &&
          elapsedFromIn >= minGapMs
        ) {
          resolvedDirection = 'OUT';
        }
      }

      if (!existing) {
        await this.prisma.attendanceEvent.create({
          data: {
            tenantId,
            studentId: student.id,
            deviceId: device?.id || null,
            source: punch.source as any,
            direction: resolvedDirection as any,
            eventTimestamp: punch.timestamp,
            idempotencyKey,
            rawPayload: punch.rawPayload as any,
          },
        });
      }

      const ist = new Date(punch.timestamp.getTime() + 5.5 * 60 * 60 * 1000);
      const nowMinutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();
      const cutoffMatch = /^(\d{1,2}):(\d{2})/.exec(policy?.lateCutoffTime || '08:15');
      const cutoffMinutes = cutoffMatch
        ? Number(cutoffMatch[1]) * 60 + Number(cutoffMatch[2])
        : 8 * 60 + 15;
      const grace = policy?.lateGracePeriodMinutes || 0;
      const computedStatus = nowMinutes > cutoffMinutes + grace ? 'LATE' : 'PRESENT';

      if (existingDaily) {
        if (existingDaily.finalizationStatus !== 'FINALIZED') {
          const wasAutoAbsent =
            existingDaily.status === 'ABSENT' &&
            existingDaily.editedBy === 'AUTO_ABSENT' &&
            (policy?.overwriteAutoAbsentOnLateScan ?? true);
          await this.prisma.dailyAttendance.update({
            where: { id: existingDaily.id },
            data: {
              firstPunchIn: existingDaily.firstPunchIn || punch.timestamp,
              ...(recordingMode === 'IN_AND_OUT' && resolvedDirection === 'OUT'
                ? { lastPunchOut: punch.timestamp }
                : {}),
              status:
                existingDaily.status === 'PRESENT'
                  ? 'PRESENT'
                  : wasAutoAbsent
                    ? 'LATE'
                    : (computedStatus as any),
              ...(wasAutoAbsent ? { editReason: 'Updated on late gate scan' } : {}),
            },
          });
        }
      } else {
        await this.prisma.dailyAttendance.create({
          data: {
            tenantId,
            studentId: student.id,
            date: today,
            status: computedStatus as any,
            firstPunchIn: punch.timestamp,
            lastPunchOut: resolvedDirection === 'OUT' ? punch.timestamp : null,
            punchSource: punch.source as any,
            isManuallyEdited: false,
            editedBy: actor?.email || adapter.adapterType,
          },
        });
      }

      if (!existing) {
        await this.prisma.studentMovement.create({
          data: {
            tenantId,
            studentId: student.id,
            deviceId: device?.id || null,
            movementType: resolvedDirection === 'OUT' ? 'SCHOOL_EXIT' : 'SCHOOL_ENTRY',
            timestamp: punch.timestamp,
            gateLocation: punch.gateName,
            remarks: `Auto-recorded via ${adapter.adapterType}`,
          },
        });

        if (policy?.autoSmsAlertOnAbsence && computedStatus === 'LATE') {
          await this.notificationService.queueStudentNotification({
            tenantId,
            studentId: student.id,
            eventType: 'LATE_ALERT',
            message: `${student.firstName} ${student.lastName} checked in LATE at ${punch.gateName}.`,
          });
        }
      }

      if (device) {
        await this.prisma.attendanceDevice.update({
          where: { id: device.id },
          data: { lastHeartbeat: new Date() },
        });
      }

      return {
        success: true,
        isDuplicate: Boolean(existing),
        direction: resolvedDirection,
        status: computedStatus,
        student: {
          id: student.id,
          admissionNo: student.admissionNo,
          fullName: `${student.firstName} ${student.lastName || ''}`.trim(),
          className: student.section?.class?.name || '',
          sectionName: student.section?.name || '',
        },
      };
    } catch (err: unknown) {
      if (options.queueOnFailure) {
        const message = err instanceof Error ? err.message : 'Device punch ingestion error';
        await this.enqueueSyncError(tenantId, {
          deviceId: device?.id,
          adapterType,
          payload: rawPayload,
          errorMessage: message,
        });
      }
      throw err;
    }
  }

  async enqueueSyncError(
    tenantId: string,
    input: {
      deviceId?: string;
      adapterType: string;
      payload: Record<string, unknown>;
      errorMessage: string;
    }
  ) {
    return this.prisma.deviceSyncError.create({
      data: {
        tenantId,
        deviceId: input.deviceId || null,
        adapterType: input.adapterType,
        payload: input.payload as any,
        errorMessage: input.errorMessage,
        status: 'PENDING_RETRY',
        nextRetryAt: new Date(Date.now() + RETRY_BACKOFF_MS[0]),
      },
    });
  }

  async triggerManualSync(tenantId: string, deviceId: string, actor: JwtPayload) {
    const device = await this.prisma.attendanceDevice.findFirst({
      where: { id: deviceId, tenantId },
    });
    if (!device) throw new NotFoundException('Attendance device not found.');

    const adapter = DeviceAdapterRegistry.resolve(device.deviceType);
    const health = await adapter.healthCheck(device);

    let recordsSynced = 0;
    let syncStatus = health.healthy ? 'SUCCESS' : 'TIMEOUT';
    let logDetails = health.message;

    try {
      const pulled = await adapter.pullRecords(device, device.lastHeartbeat || undefined);
      for (const punch of pulled) {
        try {
          await this.ingestPunch(tenantId, actor, punch.rawPayload, {
            deviceId: device.id,
            adapterType: device.deviceType,
            queueOnFailure: true,
          });
          recordsSynced += 1;
        } catch {
          // queued in device_sync_errors via queueOnFailure
        }
      }
      if (pulled.length > 0) {
        syncStatus = 'SUCCESS';
        logDetails = `Pulled and synced ${recordsSynced} of ${pulled.length} device records.`;
      }
    } catch (err: unknown) {
      syncStatus = 'TIMEOUT';
      logDetails = err instanceof Error ? err.message : 'Manual sync failed';
    }

    const syncLog = await this.prisma.deviceSyncLog.create({
      data: {
        tenantId,
        deviceId: device.id,
        syncStatus,
        recordsSynced,
        logDetails,
      },
    });

    await this.prisma.attendanceDevice.update({
      where: { id: device.id },
      data: { lastHeartbeat: new Date() },
    });

    return { success: true, health, syncLog };
  }

  async listSyncErrors(tenantId: string) {
    const errors = await this.prisma.deviceSyncError.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { device: { select: { id: true, name: true, deviceType: true } } },
    });
    return { success: true, errors };
  }

  async retryFailedSyncs(tenantId?: string) {
    const now = new Date();
    const pending = await this.prisma.deviceSyncError.findMany({
      where: {
        ...(tenantId ? { tenantId } : {}),
        status: 'PENDING_RETRY',
        OR: [{ nextRetryAt: null }, { nextRetryAt: { lte: now } }],
      },
      orderBy: { createdAt: 'asc' },
      take: 50,
    });

    let resolved = 0;
    let failed = 0;

    for (const errRow of pending) {
      try {
        await this.ingestPunch(
          errRow.tenantId,
          null,
          (errRow.payload || {}) as Record<string, unknown>,
          {
            deviceId: errRow.deviceId || undefined,
            adapterType: errRow.adapterType,
            queueOnFailure: false,
          }
        );

        await this.prisma.deviceSyncError.update({
          where: { id: errRow.id },
          data: { status: 'RESOLVED', resolvedAt: new Date() },
        });
        resolved += 1;
      } catch (err: unknown) {
        const nextRetryCount = errRow.retryCount + 1;
        const deadLetter = nextRetryCount >= errRow.maxRetries;
        const backoff =
          RETRY_BACKOFF_MS[Math.min(nextRetryCount - 1, RETRY_BACKOFF_MS.length - 1)];
        await this.prisma.deviceSyncError.update({
          where: { id: errRow.id },
          data: {
            retryCount: nextRetryCount,
            status: deadLetter ? 'DEAD_LETTER' : 'PENDING_RETRY',
            errorMessage: err instanceof Error ? err.message : errRow.errorMessage,
            nextRetryAt: deadLetter ? null : new Date(Date.now() + backoff),
          },
        });
        failed += 1;
      }
    }

    return { success: true, processed: pending.length, resolved, failed };
  }
}
