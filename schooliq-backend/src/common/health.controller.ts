import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { getLatencySnapshot } from './latency-metrics.js';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async check() {
    let db = 'ok';
    const dbStart = performance.now();
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      db = 'degraded';
    }
    const dbLatencyMs = Math.round((performance.now() - dbStart) * 100) / 100;
    const mem = process.memoryUsage();

    return {
      status: db === 'ok' ? 'ok' : 'degraded',
      uptimeSec: Math.floor(process.uptime()),
      db,
      dbLatencyMs,
      memoryMb: {
        rss: Math.round(mem.rss / (1024 * 1024)),
        heapUsed: Math.round(mem.heapUsed / (1024 * 1024)),
      },
      latency: getLatencySnapshot(),
      timestamp: new Date().toISOString(),
    };
  }
}
