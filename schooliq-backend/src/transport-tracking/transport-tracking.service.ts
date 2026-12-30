import crypto from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { isValidCoordinate, type NormalizedGpsPosition } from './gps-adapter.interface.js';
import { GpsLocationCacheService } from './gps-location-cache.service.js';

@Injectable()
export class TransportTrackingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly locationCache: GpsLocationCacheService
  ) {}

  private verifyWebhookSignature(
    rawBody: string,
    headers: Record<string, string | string[] | undefined>,
    secret?: string | null,
    authHeaderName?: string | null
  ): boolean {
    if (!secret) return true; // Provider configured without secret (dev/IP-allowlist mode)
    const headerKey = (authHeaderName || 'x-gps-signature').toLowerCase();
    const providedRaw =
      headers[headerKey] || headers['x-gps-signature'] || headers['x-webhook-secret'];
    const provided = Array.isArray(providedRaw) ? providedRaw[0] : providedRaw;
    if (!provided) return false;

    if (provided === secret) return true;
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    const a = Buffer.from(provided.replace(/^sha256=/i, ''), 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  private normalizePayload(payload: Record<string, any>): NormalizedGpsPosition {
    const imei = String(payload.imei || payload.deviceId || payload.device_id || '').trim();
    if (!imei) {
      throw new BadRequestException('GPS packet missing required IMEI.');
    }

    const lat = payload.latitude ?? payload.lat;
    const lng = payload.longitude ?? payload.lng ?? payload.lon;
    if (!isValidCoordinate(lat, lng)) {
      throw new BadRequestException('GPS packet contains invalid coordinates.');
    }

    const rawTime = payload.recordedAt || payload.timestamp || payload.fixTime || payload.time;
    const recordedAt = rawTime ? new Date(rawTime) : new Date();
    if (Number.isNaN(recordedAt.getTime())) {
      throw new BadRequestException('GPS packet contains invalid timestamp.');
    }

    const speedKmh = Math.max(0, Number(payload.speedKmh ?? payload.speed ?? 0) || 0);
    const heading =
      payload.heading !== undefined || payload.course !== undefined
        ? Number(payload.heading ?? payload.course)
        : undefined;
    const batteryPct =
      payload.batteryPct !== undefined || payload.battery !== undefined
        ? Math.round(Number(payload.batteryPct ?? payload.battery))
        : undefined;
    const signalStrengthPct =
      payload.signalStrengthPct !== undefined || payload.signal !== undefined
        ? Math.round(Number(payload.signalStrengthPct ?? payload.signal))
        : undefined;

    return {
      imei,
      packetId: payload.packetId ? String(payload.packetId) : undefined,
      latitude: Number(lat),
      longitude: Number(lng),
      speedKmh,
      heading: Number.isFinite(heading) ? heading : undefined,
      altitudeM: payload.altitudeM !== undefined ? Number(payload.altitudeM) : undefined,
      accuracyM: payload.accuracyM !== undefined ? Number(payload.accuracyM) : undefined,
      ignitionOn:
        typeof payload.ignitionOn === 'boolean'
          ? payload.ignitionOn
          : typeof payload.ignition === 'boolean'
            ? payload.ignition
            : undefined,
      batteryPct: Number.isFinite(batteryPct) ? batteryPct : undefined,
      signalStrengthPct: Number.isFinite(signalStrengthPct) ? signalStrengthPct : undefined,
      recordedAt,
      rawPayload: payload,
    };
  }

  /**
   * Central GPS ingestion pipeline:
   * Authenticate -> Resolve device -> Validate -> Deduplicate -> Update cache -> Persist history.
   */
  async ingestProviderWebhook(
    providerId: string,
    payload: Record<string, any>,
    headers: Record<string, string | string[] | undefined>,
    rawBody: string
  ) {
    const provider = await this.prisma.gpsProvider.findUnique({
      where: { id: providerId },
    });
    if (!provider || !provider.isActive) {
      throw new NotFoundException('Active GPS provider not found.');
    }

    const ok = this.verifyWebhookSignature(
      rawBody,
      headers,
      provider.webhookSecret,
      provider.authHeaderName
    );
    if (!ok) {
      throw new UnauthorizedException('Invalid GPS provider webhook signature.');
    }

    const norm = this.normalizePayload(payload || {});
    const device = await this.prisma.transportGpsDevice.findFirst({
      where: { imei: norm.imei, providerId: provider.id },
      include: { vehicle: true },
    });
    if (!device || !device.vehicleId) {
      return { accepted: false, reason: 'DEVICE_NOT_MAPPED', imei: norm.imei };
    }

    const db = await this.prisma.forTenant(device.tenantId);

    const activeTrip = await db.transportTrip.findFirst({
      where: {
        tenantId: device.tenantId,
        vehicleId: device.vehicleId,
        status: 'IN_PROGRESS',
      },
      orderBy: { startedAt: 'desc' },
      select: { id: true },
    });

    const isNewer = this.locationCache.setIfNewer({
      tenantId: device.tenantId,
      vehicleId: device.vehicleId,
      deviceId: device.id,
      imei: device.imei,
      tripId: activeTrip?.id || null,
      latitude: norm.latitude,
      longitude: norm.longitude,
      speedKmh: norm.speedKmh,
      heading: norm.heading ?? null,
      ignitionOn: norm.ignitionOn ?? null,
      batteryPct: norm.batteryPct ?? null,
      recordedAt: norm.recordedAt.toISOString(),
      receivedAt: new Date().toISOString(),
    });

    try {
      await db.transportGpsPosition.create({
        data: {
          tenantId: device.tenantId,
          vehicleId: device.vehicleId,
          deviceId: device.id,
          tripId: activeTrip?.id || null,
          packetId: norm.packetId || null,
          latitude: norm.latitude,
          longitude: norm.longitude,
          speedKmh: norm.speedKmh,
          heading: norm.heading ?? null,
          altitudeM: norm.altitudeM ?? null,
          accuracyM: norm.accuracyM ?? null,
          ignitionOn: norm.ignitionOn ?? null,
          batteryPct: norm.batteryPct ?? null,
          recordedAt: norm.recordedAt,
          rawPayload: norm.rawPayload as any,
        },
      });
    } catch (err: any) {
      if (err?.code === 'P2002') {
        return { accepted: true, deduplicated: true, imei: norm.imei };
      }
      throw err;
    }

    if (isNewer) {
      await db.transportGpsDevice.update({
        where: { id: device.id },
        data: {
          isOnline: true,
          status: 'ACTIVE',
          lastSeenAt: norm.recordedAt,
          lastLatitude: norm.latitude,
          lastLongitude: norm.longitude,
          lastSpeedKmh: norm.speedKmh,
          lastHeading: norm.heading ?? null,
          lastIgnitionOn: norm.ignitionOn ?? null,
          batteryLevelPct: norm.batteryPct ?? null,
          signalStrengthPct: norm.signalStrengthPct ?? null,
        },
      });
    }

    return {
      accepted: true,
      tenantId: device.tenantId,
      vehicleId: device.vehicleId,
      tripId: activeTrip?.id || null,
      updatedLatest: isNewer,
    };
  }

  async getOverview(tenantId: string) {
    const db = await this.prisma.forTenant(tenantId);
    const [vehicles, devices, drivers, routes, activeTrips, recentEvents] = await Promise.all([
      db.transportVehicle.count({ where: { tenantId, isActive: true } }),
      db.transportGpsDevice.findMany({
        where: { tenantId },
        select: { id: true, isOnline: true, status: true, lastSeenAt: true },
      }),
      db.transportDriver.count({ where: { tenantId, isActive: true } }),
      db.transportRoute.count({ where: { tenantId, isActive: true } }),
      db.transportTrip.count({ where: { tenantId, status: 'IN_PROGRESS' } }),
      db.transportEvent.findMany({
        where: { tenantId },
        orderBy: { occurredAt: 'desc' },
        take: 10,
      }),
    ]);

    const onlineDevices = devices.filter((d) => d.isOnline).length;
    return {
      totalVehicles: vehicles,
      totalDevices: devices.length,
      onlineDevices,
      offlineDevices: Math.max(0, devices.length - onlineDevices),
      totalDrivers: drivers,
      totalRoutes: routes,
      activeTrips,
      recentEvents,
    };
  }

  async getLiveLocations(tenantId: string) {
    const db = await this.prisma.forTenant(tenantId);
    const vehicles = await db.transportVehicle.findMany({
      where: { tenantId, isActive: true },
      include: {
        gpsDevice: true,
        trips: {
          where: { status: 'IN_PROGRESS' },
          orderBy: { startedAt: 'desc' },
          take: 1,
          include: { route: true, driver: true },
        },
      },
      orderBy: { registrationNumber: 'asc' },
    });

    return vehicles.map((v) => {
      const cached = this.locationCache.getLatest(tenantId, v.id);
      const activeTrip = v.trips[0] || null;
      return {
        vehicleId: v.id,
        registrationNumber: v.registrationNumber,
        vehicleCode: v.vehicleCode,
        capacity: v.capacity,
        status: v.status,
        hasGpsDevice: Boolean(v.gpsDevice),
        imei: v.gpsDevice?.imei || null,
        isOnline: Boolean(v.gpsDevice?.isOnline),
        lastSeenAt: v.gpsDevice?.lastSeenAt?.toISOString() || null,
        location: cached
          ? {
              latitude: cached.latitude,
              longitude: cached.longitude,
              speedKmh: cached.speedKmh,
              heading: cached.heading,
              recordedAt: cached.recordedAt,
            }
          : v.gpsDevice?.lastLatitude != null && v.gpsDevice?.lastLongitude != null
            ? {
                latitude: v.gpsDevice.lastLatitude,
                longitude: v.gpsDevice.lastLongitude,
                speedKmh: v.gpsDevice.lastSpeedKmh ?? 0,
                heading: v.gpsDevice.lastHeading ?? null,
                recordedAt: v.gpsDevice.lastSeenAt?.toISOString() || null,
              }
            : null,
        activeTrip: activeTrip
          ? {
              id: activeTrip.id,
              tripCode: activeTrip.tripCode,
              tripType: activeTrip.tripType,
              status: activeTrip.status,
              routeName: activeTrip.route?.name || null,
              driverName: activeTrip.driver?.fullName || null,
              driverMobile: activeTrip.driver?.mobile || null,
            }
          : null,
      };
    });
  }

  async listVehicles(tenantId: string) {
    const db = await this.prisma.forTenant(tenantId);
    return db.transportVehicle.findMany({
      where: { tenantId },
      include: { gpsDevice: { include: { provider: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createVehicle(tenantId: string, body: any) {
    const registrationNumber = String(body?.registrationNumber || '').trim().toUpperCase();
    if (!registrationNumber) {
      throw new BadRequestException('Registration number is required.');
    }
    const db = await this.prisma.forTenant(tenantId);
    return db.transportVehicle.create({
      data: {
        tenantId,
        registrationNumber,
        vehicleCode: body?.vehicleCode ? String(body.vehicleCode).trim() : null,
        model: body?.model ? String(body.model).trim() : null,
        capacity: Number(body?.capacity) || 40,
        fuelType: body?.fuelType ? String(body.fuelType).trim() : null,
        status: 'ACTIVE',
      },
    });
  }

  async listDrivers(tenantId: string) {
    const db = await this.prisma.forTenant(tenantId);
    return db.transportDriver.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createDriver(tenantId: string, body: any) {
    const fullName = String(body?.fullName || '').trim();
    const mobile = String(body?.mobile || '').trim();
    if (!fullName || !mobile) {
      throw new BadRequestException('Driver name and mobile are required.');
    }
    const db = await this.prisma.forTenant(tenantId);
    return db.transportDriver.create({
      data: {
        tenantId,
        fullName,
        mobile,
        licenseNumber: body?.licenseNumber ? String(body.licenseNumber).trim() : null,
        address: body?.address ? String(body.address).trim() : null,
      },
    });
  }

  async listRoutes(tenantId: string) {
    const db = await this.prisma.forTenant(tenantId);
    return db.transportRoute.findMany({
      where: { tenantId },
      include: {
        routeStops: {
          orderBy: { sequence: 'asc' },
          include: { stop: true },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async createRoute(tenantId: string, body: any) {
    const name = String(body?.name || '').trim();
    if (!name) {
      throw new BadRequestException('Route name is required.');
    }
    const db = await this.prisma.forTenant(tenantId);
    return db.transportRoute.create({
      data: {
        tenantId,
        name,
        code: body?.code ? String(body.code).trim() : null,
        startPoint: body?.startPoint ? String(body.startPoint).trim() : null,
        endPoint: body?.endPoint ? String(body.endPoint).trim() : null,
        distanceKm: body?.distanceKm ? Number(body.distanceKm) : null,
      },
    });
  }

  async listTrips(tenantId: string) {
    const db = await this.prisma.forTenant(tenantId);
    return db.transportTrip.findMany({
      where: { tenantId },
      include: { route: true, vehicle: true, driver: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async createTrip(tenantId: string, body: any) {
    const routeId = String(body?.routeId || '').trim();
    const vehicleId = String(body?.vehicleId || '').trim();
    if (!routeId || !vehicleId) {
      throw new BadRequestException('routeId and vehicleId are required.');
    }
    const db = await this.prisma.forTenant(tenantId);
    const tripType = body?.tripType === 'DROP' ? 'DROP' : 'PICKUP';
    const tripCode = `TRP-${Date.now().toString(36).toUpperCase()}`;
    return db.transportTrip.create({
      data: {
        tenantId,
        tripCode,
        tripType,
        status: 'SCHEDULED',
        serviceDate: body?.serviceDate ? new Date(body.serviceDate) : new Date(),
        routeId,
        vehicleId,
        driverId: body?.driverId || null,
        attendantId: body?.attendantId || null,
      },
    });
  }

  async updateTripStatus(tenantId: string, tripId: string, status: string) {
    const allowed = ['READY', 'IN_PROGRESS', 'PAUSED', 'COMPLETED', 'CANCELLED'];
    if (!allowed.includes(status)) {
      throw new BadRequestException(`Invalid trip status: ${status}`);
    }
    const db = await this.prisma.forTenant(tenantId);
    const trip = await db.transportTrip.findFirst({
      where: { id: tripId, tenantId },
    });
    if (!trip) throw new NotFoundException('Trip not found.');

    return db.transportTrip.update({
      where: { id: trip.id },
      data: {
        status: status as any,
        startedAt: status === 'IN_PROGRESS' && !trip.startedAt ? new Date() : trip.startedAt,
        endedAt: status === 'COMPLETED' ? new Date() : trip.endedAt,
        cancelledAt: status === 'CANCELLED' ? new Date() : trip.cancelledAt,
      },
    });
  }

  async listDevices(tenantId: string) {
    const db = await this.prisma.forTenant(tenantId);
    return db.transportGpsDevice.findMany({
      where: { tenantId },
      include: { provider: true, vehicle: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async registerDevice(tenantId: string, body: any) {
    const imei = String(body?.imei || '').trim();
    if (!imei || imei.length < 8) {
      throw new BadRequestException('A valid GPS IMEI number is required.');
    }

    const db = await this.prisma.forTenant(tenantId);
    let providerId = body?.providerId ? String(body.providerId).trim() : '';

    if (!providerId) {
      let defaultProvider = await db.gpsProvider.findFirst({
        where: { code: 'GT06_TCP' },
      });
      if (!defaultProvider) {
        defaultProvider = await db.gpsProvider.create({
          data: {
            name: 'GT06 / Concox TCP Gateway',
            code: 'GT06_TCP',
            providerType: 'CUSTOM_TCP_BRIDGE',
            isActive: true,
          },
        });
      }
      providerId = defaultProvider.id;
    }

    let vehicleId: string | null = body?.vehicleId ? String(body.vehicleId).trim() : null;
    if (!vehicleId && body?.registrationNumber) {
      const regNo = String(body.registrationNumber).trim().toUpperCase();
      if (regNo) {
        const existingVehicle = await db.transportVehicle.findFirst({
          where: { tenantId, registrationNumber: regNo },
        });
        const vehicle =
          existingVehicle ||
          (await db.transportVehicle.create({
            data: {
              tenantId,
              registrationNumber: regNo,
              capacity: Number(body?.capacity) || 40,
              status: 'ACTIVE',
            },
          }));
        vehicleId = vehicle.id;
      }
    }

    const existing = await db.transportGpsDevice.findUnique({ where: { imei } });
    if (existing && existing.tenantId !== tenantId) {
      throw new BadRequestException('This IMEI is already registered to another school.');
    }

    if (vehicleId) {
      await db.transportGpsDevice.updateMany({
        where: { tenantId, vehicleId, NOT: { imei } },
        data: { vehicleId: null, status: 'UNASSIGNED' },
      });
    }

    return db.transportGpsDevice.upsert({
      where: { imei },
      create: {
        tenantId,
        providerId,
        vehicleId,
        imei,
        serialNumber: body?.serialNumber ? String(body.serialNumber).trim() : null,
        simNumber: body?.simNumber ? String(body.simNumber).trim() : null,
        status: vehicleId ? 'ACTIVE' : 'UNASSIGNED',
      },
      update: {
        providerId,
        vehicleId,
        serialNumber: body?.serialNumber ? String(body.serialNumber).trim() : undefined,
        simNumber: body?.simNumber ? String(body.simNumber).trim() : undefined,
        status: vehicleId ? 'ACTIVE' : 'UNASSIGNED',
      },
      include: { provider: true, vehicle: true },
    });
  }

  async listProviders() {
    return this.prisma.gpsProvider.findMany({
      select: {
        id: true,
        name: true,
        code: true,
        providerType: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: { name: 'asc' },
    });
  }

  private haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  async getFuelAndScorecard(
    tenantId: string,
    dateStr?: string,
    speedLimitKmh = 60
  ) {
    const db = await this.prisma.forTenant(tenantId);
    const targetDate = dateStr ? new Date(`${dateStr}T00:00:00.000Z`) : new Date();
    const start = new Date(
      Date.UTC(targetDate.getUTCFullYear(), targetDate.getUTCMonth(), targetDate.getUTCDate(), 0, 0, 0)
    );
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000 - 1);

    const vehicles = await db.transportVehicle.findMany({
      where: { tenantId, isActive: true },
      include: { gpsDevice: true },
      orderBy: { registrationNumber: 'asc' },
    });

    const results = await Promise.all(
      vehicles.map(async (v) => {
        const positions = await db.transportGpsPosition.findMany({
          where: {
            tenantId,
            vehicleId: v.id,
            recordedAt: { gte: start, lte: end },
          },
          orderBy: { recordedAt: 'asc' },
          select: {
            latitude: true,
            longitude: true,
            speedKmh: true,
            recordedAt: true,
          },
        });

        let distanceKm = 0;
        let maxSpeedKmh = 0;
        let overspeedCount = 0;
        let stopCount = 0;
        let wasStopped = false;

        for (let i = 0; i < positions.length; i++) {
          const p = positions[i];
          if (p.speedKmh > maxSpeedKmh) maxSpeedKmh = p.speedKmh;
          if (p.speedKmh > speedLimitKmh) overspeedCount++;
          if (p.speedKmh <= 1) {
            if (!wasStopped) {
              stopCount++;
              wasStopped = true;
            }
          } else {
            wasStopped = false;
          }

          if (i > 0) {
            const prev = positions[i - 1];
            const seg = this.haversineKm(prev.latitude, prev.longitude, p.latitude, p.longitude);
            // Ignore impossible GPS jumps (> 5 km per packet)
            if (seg > 0.01 && seg < 5) {
              distanceKm += seg;
            }
          }
        }

        const safetyScore = Math.max(0, 100 - overspeedCount * 5);

        return {
          vehicleId: v.id,
          registrationNumber: v.registrationNumber,
          imei: v.gpsDevice?.imei || null,
          isOnline: Boolean(v.gpsDevice?.isOnline),
          pointsCount: positions.length,
          distanceKm: Number(distanceKm.toFixed(2)),
          maxSpeedKmh: Number(maxSpeedKmh.toFixed(1)),
          overspeedCount,
          stopCount,
          safetyScore,
        };
      })
    );

    return {
      date: start.toISOString().slice(0, 10),
      speedLimitKmh,
      vehicles: results,
    };
  }

  async getRoutePlayback(tenantId: string, vehicleId: string, dateStr?: string) {
    if (!vehicleId) {
      throw new BadRequestException('vehicleId is required.');
    }
    const db = await this.prisma.forTenant(tenantId);
    const targetDate = dateStr ? new Date(`${dateStr}T00:00:00.000Z`) : new Date();
    const start = new Date(
      Date.UTC(targetDate.getUTCFullYear(), targetDate.getUTCMonth(), targetDate.getUTCDate(), 0, 0, 0)
    );
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000 - 1);

    const points = await db.transportGpsPosition.findMany({
      where: {
        tenantId,
        vehicleId,
        recordedAt: { gte: start, lte: end },
      },
      orderBy: { recordedAt: 'asc' },
      select: {
        latitude: true,
        longitude: true,
        speedKmh: true,
        heading: true,
        recordedAt: true,
      },
      take: 2000,
    });

    return {
      vehicleId,
      date: start.toISOString().slice(0, 10),
      count: points.length,
      points: points.map((p) => ({
        latitude: p.latitude,
        longitude: p.longitude,
        speedKmh: p.speedKmh,
        heading: p.heading ?? 0,
        recordedAt: p.recordedAt.toISOString(),
      })),
    };
  }

  async listAlerts(tenantId: string) {
    const db = await this.prisma.forTenant(tenantId);
    return db.transportEvent.findMany({
      where: { tenantId },
      include: { vehicle: { select: { registrationNumber: true } } },
      orderBy: { occurredAt: 'desc' },
      take: 100,
    });
  }
}
