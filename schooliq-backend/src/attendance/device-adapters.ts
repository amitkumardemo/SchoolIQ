import { BadRequestException } from '@nestjs/common';
import net from 'node:net';

export type SupportedPunchSource =
  | 'POSIFLOW_USB_SCANNER'
  | 'REALTIME_FACE_TERMINAL'
  | 'RFID_GATE_READER';

export interface NormalizedDevicePunch {
  lookupCode: string; // admissionNo, studentId, or raw QR token
  isQrToken: boolean;
  source: SupportedPunchSource;
  direction: 'IN' | 'OUT' | 'AUTO_DETECT';
  timestamp: Date;
  gateName: string;
  confidenceScore?: number;
  rawPayload: Record<string, unknown>;
}

export interface DeviceHealthResult {
  healthy: boolean;
  status: 'ONLINE' | 'DEGRADED' | 'OFFLINE';
  latencyMs: number | null;
  message: string;
  checkedAt: string;
}

export interface DeviceDescriptor {
  id: string;
  name: string;
  deviceType: string;
  serialNumber?: string | null;
  ipAddress?: string | null;
  port?: number | null;
  location?: string | null;
  isActive: boolean;
  lastHeartbeat?: Date | null;
}

export interface DeviceAdapter {
  readonly adapterType: string;
  readonly punchSource: SupportedPunchSource;
  normalizeEvent(raw: Record<string, unknown>): NormalizedDevicePunch;
  healthCheck(device: DeviceDescriptor): Promise<DeviceHealthResult>;
  pullRecords(device: DeviceDescriptor, since?: Date): Promise<NormalizedDevicePunch[]>;
}

function parseTimestamp(raw: unknown): Date {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) return raw;
  if (typeof raw === 'string' || typeof raw === 'number') {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

function normalizeDirection(raw: unknown): 'IN' | 'OUT' | 'AUTO_DETECT' {
  const s = String(raw ?? 'AUTO_DETECT').trim().toUpperCase();
  if (s === 'IN' || s === 'ENTRY' || s === '0') return 'IN';
  if (s === 'OUT' || s === 'EXIT' || s === '1') return 'OUT';
  return 'AUTO_DETECT';
}

function extractQrTokenOrCode(rawInput: string): { lookupCode: string; isQrToken: boolean } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new BadRequestException('Scanner payload code is empty.');
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    try {
      const u = new URL(trimmed);
      const tokenParam = u.searchParams.get('token') || u.searchParams.get('qr');
      if (tokenParam?.trim()) {
        return { lookupCode: tokenParam.trim(), isQrToken: tokenParam.trim().startsWith('sqiq1.') };
      }
      const last = u.pathname.split('/').filter(Boolean).pop() || '';
      const decoded = decodeURIComponent(last).trim();
      if (decoded) {
        return { lookupCode: decoded, isQrToken: decoded.startsWith('sqiq1.') };
      }
    } catch {
      // fall through to raw code
    }
  }
  return { lookupCode: trimmed, isQrToken: trimmed.startsWith('sqiq1.') };
}

export class PosiflowUSBAdapter implements DeviceAdapter {
  readonly adapterType = 'POSIFLOW_T6900_USB';
  readonly punchSource: SupportedPunchSource = 'POSIFLOW_USB_SCANNER';

  normalizeEvent(raw: Record<string, unknown>): NormalizedDevicePunch {
    // Keyboard-wedge HID scanners emit CR/LF-terminated strings; sanitize control chars
    const rawCode = String(raw.qrToken || raw.code || raw.admissionNo || raw.scanValue || '')
      .replace(/[\r\n\t]+/g, '')
      .trim();
    const { lookupCode, isQrToken } = extractQrTokenOrCode(rawCode);

    return {
      lookupCode,
      isQrToken,
      source: this.punchSource,
      direction: normalizeDirection(raw.direction),
      timestamp: parseTimestamp(raw.timestamp || raw.punchTimestamp),
      gateName: String(raw.gateName || raw.gateLocation || 'Main Gate - Posiflow T-6900').trim(),
      rawPayload: raw,
    };
  }

  async healthCheck(device: DeviceDescriptor): Promise<DeviceHealthResult> {
    const now = Date.now();
    const lastHb = device.lastHeartbeat ? device.lastHeartbeat.getTime() : 0;
    const ageMinutes = lastHb ? (now - lastHb) / 60000 : Infinity;

    if (!device.isActive) {
      return {
        healthy: false,
        status: 'OFFLINE',
        latencyMs: null,
        message: 'USB HID scanner is marked inactive.',
        checkedAt: new Date(now).toISOString(),
      };
    }

    // USB HID wedge connects via browser/kiosk workstation; heartbeat within 15 min = ONLINE
    const online = ageMinutes <= 15;
    return {
      healthy: online || ageMinutes <= 120,
      status: online ? 'ONLINE' : ageMinutes <= 120 ? 'DEGRADED' : 'OFFLINE',
      latencyMs: online ? 1 : null,
      message: online
        ? 'Posiflow T-6900 USB HID workstation heartbeat active.'
        : 'Awaiting kiosk HID workstation heartbeat.',
      checkedAt: new Date(now).toISOString(),
    };
  }

  async pullRecords(): Promise<NormalizedDevicePunch[]> {
    // USB HID wedge pushes events via kiosk browser stream; pull is a no-op
    return [];
  }
}

export class RealtimeBiometricAdapter implements DeviceAdapter {
  readonly adapterType = 'REALTIME_PRO_304_MINI';
  readonly punchSource: SupportedPunchSource = 'REALTIME_FACE_TERMINAL';

  normalizeEvent(raw: Record<string, unknown>): NormalizedDevicePunch {
    const rawCode = String(
      raw.admissionNo || raw.enrollNumber || raw.userCode || raw.code || raw.studentId || ''
    ).trim();
    if (!rawCode) {
      throw new BadRequestException('Biometric event missing student admissionNo/enrollNumber.');
    }

    const confidenceRaw = raw.confidenceScore ?? raw.confidence;
    const confidenceScore =
      confidenceRaw !== undefined && confidenceRaw !== null ? Number(confidenceRaw) : undefined;

    return {
      lookupCode: rawCode,
      isQrToken: false,
      source: this.punchSource,
      direction: normalizeDirection(raw.direction ?? raw.inOutMode),
      timestamp: parseTimestamp(raw.timestamp || raw.punchTimestamp || raw.verifyTime),
      gateName: String(raw.gateName || raw.gateLocation || 'Academic Block - Realtime Pro 304 Mini').trim(),
      confidenceScore: Number.isFinite(confidenceScore) ? confidenceScore : undefined,
      rawPayload: raw,
    };
  }

  private probeTcp(ip: string, port: number, timeoutMs = 1500): Promise<number> {
    return new Promise((resolve, reject) => {
      const start = Date.now();
      const socket = new net.Socket();
      socket.setTimeout(timeoutMs);
      socket.once('connect', () => {
        const latency = Date.now() - start;
        socket.destroy();
        resolve(latency);
      });
      socket.once('timeout', () => {
        socket.destroy();
        reject(new Error(`TCP timeout after ${timeoutMs}ms`));
      });
      socket.once('error', (err) => {
        socket.destroy();
        reject(err);
      });
      socket.connect(port, ip);
    });
  }

  async healthCheck(device: DeviceDescriptor): Promise<DeviceHealthResult> {
    const checkedAt = new Date().toISOString();
    if (!device.isActive) {
      return {
        healthy: false,
        status: 'OFFLINE',
        latencyMs: null,
        message: 'Biometric terminal disabled.',
        checkedAt,
      };
    }

    if (device.ipAddress && process.env.NODE_ENV !== 'test') {
      try {
        const latencyMs = await this.probeTcp(device.ipAddress, device.port || 8080, 1200);
        return {
          healthy: true,
          status: 'ONLINE',
          latencyMs,
          message: `Realtime Pro 304 Mini reachable at ${device.ipAddress}:${device.port || 8080}.`,
          checkedAt,
        };
      } catch (err: unknown) {
        return {
          healthy: false,
          status: 'OFFLINE',
          latencyMs: null,
          message:
            err instanceof Error
              ? `Terminal unreachable (${err.message}).`
              : 'Terminal unreachable.',
          checkedAt,
        };
      }
    }

    const lastHb = device.lastHeartbeat ? device.lastHeartbeat.getTime() : 0;
    const ageMinutes = lastHb ? (Date.now() - lastHb) / 60000 : Infinity;
    const online = ageMinutes <= 15;
    return {
      healthy: online,
      status: online ? 'ONLINE' : ageMinutes <= 60 ? 'DEGRADED' : 'OFFLINE',
      latencyMs: online ? 12 : null,
      message: online
        ? 'Realtime Pro 304 Mini push heartbeat active.'
        : 'No recent biometric heartbeat received.',
      checkedAt,
    };
  }

  async pullRecords(device: DeviceDescriptor): Promise<NormalizedDevicePunch[]> {
    if (!device.ipAddress || process.env.NODE_ENV === 'test') return [];
    // Attempt HTTP pull from local LAN bridge if configured on http://ip:port/api/attendance/logs
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2000);
      const res = await fetch(
        `http://${device.ipAddress}:${device.port || 8080}/api/attendance/logs`,
        { signal: controller.signal }
      );
      clearTimeout(timer);
      if (!res.ok) return [];
      const payload = (await res.json().catch(() => null)) as
        | { records?: Array<Record<string, unknown>> }
        | Array<Record<string, unknown>>
        | null;
      const rows = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.records)
          ? payload.records
          : [];
      return rows.map((row) => this.normalizeEvent(row));
    } catch {
      return [];
    }
  }
}

export class RfidBarrierAdapter implements DeviceAdapter {
  readonly adapterType = 'RFID_BARRIER';
  readonly punchSource: SupportedPunchSource = 'RFID_GATE_READER';

  normalizeEvent(raw: Record<string, unknown>): NormalizedDevicePunch {
    const rawCode = String(raw.rfidTag || raw.cardNo || raw.admissionNo || raw.code || '').trim();
    if (!rawCode) {
      throw new BadRequestException('RFID barrier event missing card/admission code.');
    }
    return {
      lookupCode: rawCode,
      isQrToken: false,
      source: this.punchSource,
      direction: normalizeDirection(raw.direction),
      timestamp: parseTimestamp(raw.timestamp || raw.punchTimestamp),
      gateName: String(raw.gateName || raw.gateLocation || 'RFID Turnstile Gate').trim(),
      rawPayload: raw,
    };
  }

  async healthCheck(device: DeviceDescriptor): Promise<DeviceHealthResult> {
    const checkedAt = new Date().toISOString();
    const lastHb = device.lastHeartbeat ? device.lastHeartbeat.getTime() : 0;
    const ageMinutes = lastHb ? (Date.now() - lastHb) / 60000 : Infinity;
    const online = device.isActive && ageMinutes <= 15;
    return {
      healthy: online,
      status: !device.isActive ? 'OFFLINE' : online ? 'ONLINE' : 'DEGRADED',
      latencyMs: online ? 5 : null,
      message: online ? 'RFID gate controller online.' : 'RFID gate awaiting heartbeat.',
      checkedAt,
    };
  }

  async pullRecords(): Promise<NormalizedDevicePunch[]> {
    return [];
  }
}

export class DeviceAdapterRegistry {
  private static readonly adapters = new Map<string, DeviceAdapter>([
    ['POSIFLOW_T6900_USB', new PosiflowUSBAdapter()],
    ['POSIFLOW_USB_SCANNER', new PosiflowUSBAdapter()],
    ['REALTIME_PRO_304_MINI', new RealtimeBiometricAdapter()],
    ['REALTIME_FACE_TERMINAL', new RealtimeBiometricAdapter()],
    ['RFID_BARRIER', new RfidBarrierAdapter()],
    ['RFID_GATE_READER', new RfidBarrierAdapter()],
  ]);

  static resolve(adapterOrDeviceType?: string | null): DeviceAdapter {
    const key = String(adapterOrDeviceType || 'POSIFLOW_T6900_USB')
      .trim()
      .toUpperCase();
    const found = this.adapters.get(key);
    if (!found) {
      throw new BadRequestException(`Unsupported device adapter type: "${key}".`);
    }
    return found;
  }

  static listSupportedTypes(): string[] {
    return ['POSIFLOW_T6900_USB', 'REALTIME_PRO_304_MINI', 'RFID_BARRIER'];
  }
}
