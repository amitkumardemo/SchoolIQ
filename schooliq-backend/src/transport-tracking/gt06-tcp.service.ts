import net from 'node:net';
import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { isValidCoordinate } from './gps-adapter.interface.js';
import { GpsLocationCacheService } from './gps-location-cache.service.js';
import {
  buildGt06Ack,
  extractGt06Frames,
  parseGt06Frame,
} from './gt06.protocol.js';

@Injectable()
export class Gt06TcpService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(Gt06TcpService.name);
  private server: net.Server | null = null;
  private readonly port = Number(process.env.GPS_TCP_PORT || 5023);
  private readonly imeiTenantCache = new Map<string, string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly locationCache: GpsLocationCacheService
  ) {}

  private async resolveDeviceByImei(imei: string) {
    // 1. Check cached tenant first (ultra-fast for live streaming)
    const cachedTenantId = this.imeiTenantCache.get(imei);
    if (cachedTenantId) {
      const db = await this.prisma.forTenant(cachedTenantId);
      const found = await db.transportGpsDevice
        .findUnique({ where: { imei } })
        .catch(() => null);
      if (found) return { device: found, db };
      this.imeiTenantCache.delete(imei);
    }

    // 2. Check Platform DB
    const platformDevice = await this.prisma.transportGpsDevice
      .findUnique({ where: { imei } })
      .catch(() => null);
    if (platformDevice) {
      this.imeiTenantCache.set(imei, platformDevice.tenantId);
      return { device: platformDevice, db: this.prisma };
    }

    // 3. Scan tenants with Dedicated Neon DB enabled
    const tenants = await this.prisma.tenant
      .findMany({ select: { id: true, systemSettings: true } })
      .catch(() => []);
    for (const t of tenants) {
      const s =
        t.systemSettings && typeof t.systemSettings === 'object'
          ? (t.systemSettings as Record<string, any>)
          : {};
      if (!s.dedicatedDb?.enabled || !s.dedicatedDb?.encryptedUrl) continue;
      const db = await this.prisma.forTenant(t.id);
      const found = await db.transportGpsDevice
        .findUnique({ where: { imei } })
        .catch(() => null);
      if (found) {
        this.imeiTenantCache.set(imei, found.tenantId);
        return { device: found, db };
      }
    }

    return null;
  }

  onModuleInit() {
    if (process.env.GPS_TCP_ENABLED === 'false') {
      this.logger.log('GT06 TCP GPS server disabled via GPS_TCP_ENABLED=false');
      return;
    }

    this.server = net.createServer((socket) => {
      let buffer: Buffer = Buffer.alloc(0);
      let sessionImei: string | null = null;
      const remote = `${socket.remoteAddress || 'unknown'}:${socket.remotePort || 0}`;

      this.logger.log(`GPS TCP connected: ${remote}`);

      socket.on('data', (chunk: Buffer) => {
        buffer = Buffer.concat([buffer, chunk]);
        const { frames, remainder } = extractGt06Frames(buffer);
        buffer = remainder;

        for (const frame of frames) {
          void this.handleFrame(socket, frame, sessionImei, (imei) => {
            sessionImei = imei;
          }).catch((err: unknown) => {
            const msg = err instanceof Error ? err.message : String(err);
            this.logger.warn(`GT06 frame error (${remote}): ${msg}`);
          });
        }
      });

      socket.on('error', (err) => {
        this.logger.warn(`GPS TCP socket error (${remote}): ${err.message}`);
      });

      socket.on('close', () => {
        if (sessionImei) {
          this.logger.log(`GPS TCP disconnected: ${sessionImei} (${remote})`);
        }
      });
    });

    this.server.on('error', (err: NodeJS.ErrnoException) => {
      this.logger.error(`GT06 TCP server error on port ${this.port}: ${err.message}`);
    });

    this.server.listen(this.port, '0.0.0.0', () => {
      this.logger.log(`GT06 TCP GPS server listening on 0.0.0.0:${this.port}`);
    });
  }

  private async handleFrame(
    socket: net.Socket,
    frame: Buffer,
    currentImei: string | null,
    setImei: (imei: string) => void
  ) {
    const parsed = parseGt06Frame(frame);
    if (!parsed) return;

    if (parsed.type === 'LOGIN') {
      setImei(parsed.imei);
      socket.write(buildGt06Ack(parsed.protocol, parsed.serial));
      this.logger.log(`GT06 LOGIN IMEI=${parsed.imei} (ACK sent)`);
      await this.markDeviceHeartbeat(parsed.imei);
      return;
    }

    if (parsed.type === 'HEARTBEAT') {
      socket.write(buildGt06Ack(parsed.protocol, parsed.serial));
      if (currentImei) {
        await this.markDeviceHeartbeat(
          currentImei,
          parsed.batteryPct,
          parsed.signalStrengthPct
        );
      }
      return;
    }

    if (parsed.type === 'LOCATION') {
      if (!currentImei) return;
      if (!isValidCoordinate(parsed.latitude, parsed.longitude)) return;

      await this.persistLocation(currentImei, parsed);
    }
  }

  private async markDeviceHeartbeat(
    imei: string,
    batteryPct?: number,
    signalStrengthPct?: number
  ) {
    const resolved = await this.resolveDeviceByImei(imei);
    if (!resolved) return;

    const { device, db } = resolved;
    await db.transportGpsDevice
      .update({
        where: { id: device.id },
        data: {
          isOnline: true,
          status: 'ACTIVE',
          lastSeenAt: new Date(),
          ...(batteryPct !== undefined ? { batteryLevelPct: batteryPct } : {}),
          ...(signalStrengthPct !== undefined ? { signalStrengthPct } : {}),
        },
      })
      .catch(() => {});
  }

  private async persistLocation(
    imei: string,
    loc: {
      latitude: number;
      longitude: number;
      speedKmh: number;
      heading?: number;
      recordedAt: Date;
      rawHex: string;
    }
  ) {
    const resolved = await this.resolveDeviceByImei(imei);
    if (!resolved || !resolved.device.vehicleId) {
      this.logger.log(
        `GT06 LOC unmapped IMEI=${imei} lat=${loc.latitude.toFixed(5)} lng=${loc.longitude.toFixed(5)} spd=${loc.speedKmh}`
      );
      return;
    }

    const { device, db } = resolved;
    const vehicleId = device.vehicleId;
    if (!vehicleId) return;
    const activeTrip = await db.transportTrip.findFirst({
      where: {
        tenantId: device.tenantId,
        vehicleId,
        status: 'IN_PROGRESS',
      },
      orderBy: { startedAt: 'desc' },
      select: { id: true },
    });

    const isNewer = this.locationCache.setIfNewer({
      tenantId: device.tenantId,
      vehicleId,
      deviceId: device.id,
      imei: device.imei,
      tripId: activeTrip?.id || null,
      latitude: loc.latitude,
      longitude: loc.longitude,
      speedKmh: loc.speedKmh,
      heading: loc.heading ?? null,
      ignitionOn: null,
      batteryPct: device.batteryLevelPct ?? null,
      recordedAt: loc.recordedAt.toISOString(),
      receivedAt: new Date().toISOString(),
    });

    await db.transportGpsPosition.create({
      data: {
        tenantId: device.tenantId,
        vehicleId,
        deviceId: device.id,
        tripId: activeTrip?.id || null,
        latitude: loc.latitude,
        longitude: loc.longitude,
        speedKmh: loc.speedKmh,
        heading: loc.heading ?? null,
        recordedAt: loc.recordedAt,
        rawPayload: { protocol: 'GT06', hex: loc.rawHex },
      },
    });

    if (isNewer) {
      await db.transportGpsDevice.update({
        where: { id: device.id },
        data: {
          isOnline: true,
          status: 'ACTIVE',
          lastSeenAt: loc.recordedAt,
          lastLatitude: loc.latitude,
          lastLongitude: loc.longitude,
          lastSpeedKmh: loc.speedKmh,
          lastHeading: loc.heading ?? null,
        },
      });
    }
  }

  onModuleDestroy() {
    if (this.server) {
      this.server.close();
      this.server = null;
    }
  }
}
