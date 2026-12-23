import crypto from 'node:crypto';
import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { decryptDatabaseUrl } from './db-vault.util.js';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private readonly tenantClients = new Map<
    string,
    { client: PrismaClient; urlHash: string }
  >();

  constructor() {
    super({
      transactionOptions: {
        maxWait: 15000,
        timeout: 30000,
      },
    });
  }

  async onModuleInit() {
    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        await this.$connect();
        this.logger.log('Connected to Neon PostgreSQL database.');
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
      const dbUrl = decryptDatabaseUrl(String(dedicated.encryptedUrl));
      const client = new PrismaClient({
        datasources: { db: { url: dbUrl } },
        transactionOptions: { maxWait: 15000, timeout: 30000 },
      });
      await client.$connect();
      this.tenantClients.set(tenantId, { client, urlHash });
      return client;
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
    for (const entry of this.tenantClients.values()) {
      await entry.client.$disconnect().catch(() => {});
    }
    this.tenantClients.clear();
    await this.$disconnect();
  }
}
