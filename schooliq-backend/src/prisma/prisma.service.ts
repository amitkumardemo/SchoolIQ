import crypto from 'node:crypto';
import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { decryptDatabaseUrl } from './db-vault.util.js';

const TRANSIENT_PRISMA_CODES = new Set(['P1001', 'P1008', 'P1017', 'P2024']);

function isTransientDbError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = String((err as { code?: unknown }).code ?? '');
  if (TRANSIENT_PRISMA_CODES.has(code)) return true;
  const msg = String((err as { message?: unknown }).message ?? '');
  return /Can't reach database server|Server has closed the connection|Connection terminated|ECONNRESET|ETIMEDOUT|EAI_AGAIN|socket hang up/i.test(
    msg
  );
}

async function withNeonRetry<T>(
  operation: () => Promise<T>,
  logger?: Logger,
  maxAttempts = 3
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await operation();
    } catch (err: unknown) {
      lastError = err;
      if (!isTransientDbError(err) || attempt >= maxAttempts) {
        throw err;
      }
      const delayMs = attempt === 1 ? 450 : 1100;
      logger?.warn(
        `Transient Neon DB error (attempt ${attempt}/${maxAttempts}), retrying in ${delayMs}ms: ${
          err instanceof Error ? err.message.split('\n')[0] : String(err)
        }`
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

function normalizeNeonConnectionUrl(rawUrl?: string): string | undefined {
  const clean = rawUrl?.trim();
  if (!clean) return undefined;
  try {
    const parsed = new URL(clean);
    if (parsed.hostname.includes('neon.tech')) {
      if (!parsed.searchParams.has('connect_timeout')) {
        parsed.searchParams.set('connect_timeout', '30');
      }
      if (!parsed.searchParams.has('pool_timeout')) {
        parsed.searchParams.set('pool_timeout', '30');
      }
      if (parsed.hostname.includes('-pooler')) {
        if (!parsed.searchParams.has('pgbouncer')) {
          parsed.searchParams.set('pgbouncer', 'true');
        }
        if (!parsed.searchParams.has('connection_limit')) {
          parsed.searchParams.set('connection_limit', '15');
        }
      }
    }
    return parsed.toString();
  } catch {
    return clean;
  }
}

function buildRetryExtendedClient(
  baseClient: PrismaClient,
  logger: Logger
): Record<string, unknown> {
  return baseClient.$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          return withNeonRetry(() => query(args), logger);
        },
      },
    },
  }) as unknown as Record<string, unknown>;
}

function wrapPrismaWithRetryProxy<T extends PrismaClient>(
  instance: T,
  logger: Logger
): T {
  const extended = buildRetryExtendedClient(instance, logger);
  return new Proxy(instance, {
    get(target, prop) {
      if (
        typeof prop === 'string' &&
        !prop.startsWith('$') &&
        !prop.startsWith('_') &&
        prop in extended
      ) {
        const candidate = extended[prop];
        if (
          candidate &&
          typeof candidate === 'object' &&
          'findFirst' in (candidate as Record<string, unknown>)
        ) {
          return candidate;
        }
      }
      if (prop === '$transaction') {
        return (...args: unknown[]) =>
          withNeonRetry(
            () =>
              (target.$transaction as (...tArgs: unknown[]) => Promise<unknown>)(
                ...args
              ),
            logger
          );
      }
      if (prop === '$queryRaw') {
        return (...args: unknown[]) =>
          withNeonRetry(
            () =>
              (target.$queryRaw as (...qArgs: unknown[]) => Promise<unknown>)(
                ...args
              ),
            logger
          );
      }
      const val = Reflect.get(target, prop, target);
      return typeof val === 'function' ? val.bind(target) : val;
    },
    getPrototypeOf(target) {
      return Object.getPrototypeOf(target);
    },
  });
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private readonly tenantClients = new Map<
    string,
    { client: PrismaClient; urlHash: string }
  >();
  private keepaliveTimer: NodeJS.Timeout | null = null;

  constructor() {
    const tunedUrl = normalizeNeonConnectionUrl(process.env.DATABASE_URL);
    super({
      ...(tunedUrl ? { datasources: { db: { url: tunedUrl } } } : {}),
      transactionOptions: {
        maxWait: 15000,
        timeout: 30000,
      },
    });
    return wrapPrismaWithRetryProxy(this, this.logger);
  }

  async onModuleInit() {
    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        await this.$connect();
        this.logger.log('Connected to Neon PostgreSQL database.');
        this.startKeepalive();
        return;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        this.logger.warn(
          `Database connection attempt ${attempt}/${maxAttempts} failed: ${msg}`
        );
        if (attempt < maxAttempts) {
          await new Promise((resolve) => setTimeout(resolve, 1500));
        }
      }
    }
    this.logger.error(
      'Initial Neon PostgreSQL connection failed; server will stay online and retry lazily on queries.'
    );
    this.startKeepalive();
  }

  private startKeepalive() {
    if (this.keepaliveTimer) return;
    // Ping every 4 minutes so Neon compute/pooler connections stay warm
    this.keepaliveTimer = setInterval(() => {
      void this.$queryRaw`SELECT 1`.catch((err: unknown) => {
        const msg = err instanceof Error ? err.message.split('\n')[0] : String(err);
        this.logger.warn(`Neon DB keepalive ping warning: ${msg}`);
      });
    }, 4 * 60 * 1000);
    this.keepaliveTimer.unref?.();
  }

  /**
   * Returns a dedicated PrismaClient for the given tenant if BYOD Neon DB is enabled,
   * or falls back to the primary platform PrismaClient.
   */
  async forTenant(tenantId: string): Promise<PrismaClient> {
    if (!tenantId) return this;

    const tenant = await this.tenant
      .findUnique({
        where: { id: tenantId },
        select: { systemSettings: true },
      })
      .catch(() => null);

    const settings =
      tenant?.systemSettings && typeof tenant.systemSettings === 'object'
        ? (tenant.systemSettings as Record<string, any>)
        : {};
    const dedicated = settings.dedicatedDb;
    if (!dedicated?.enabled || !dedicated?.encryptedUrl) {
      return this;
    }

    const urlHash = crypto
      .createHash('sha256')
      .update(String(dedicated.encryptedUrl))
      .digest('hex');

    const cached = this.tenantClients.get(tenantId);
    if (cached && cached.urlHash === urlHash) {
      return cached.client;
    }

    if (cached) {
      await cached.client.$disconnect().catch(() => {});
      this.tenantClients.delete(tenantId);
    }

    try {
      const dbUrl =
        normalizeNeonConnectionUrl(decryptDatabaseUrl(String(dedicated.encryptedUrl))) ||
        decryptDatabaseUrl(String(dedicated.encryptedUrl));
      const baseClient = new PrismaClient({
        datasources: { db: { url: dbUrl } },
        transactionOptions: { maxWait: 15000, timeout: 30000 },
      });
      await baseClient.$connect();
      const wrappedClient = wrapPrismaWithRetryProxy(baseClient, this.logger);
      this.tenantClients.set(tenantId, { client: wrappedClient, urlHash });
      return wrappedClient;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `Dedicated DB connection failed for tenant ${tenantId}: ${msg}`
      );
      return this;
    }
  }

  async invalidateTenantClient(tenantId: string): Promise<void> {
    const cached = this.tenantClients.get(tenantId);
    if (cached) {
      await cached.client.$disconnect().catch(() => {});
      this.tenantClients.delete(tenantId);
    }
  }

  async onModuleDestroy() {
    if (this.keepaliveTimer) {
      clearInterval(this.keepaliveTimer);
      this.keepaliveTimer = null;
    }
    for (const entry of this.tenantClients.values()) {
      await entry.client.$disconnect().catch(() => {});
    }
    this.tenantClients.clear();
    await this.$disconnect();
  }
}
