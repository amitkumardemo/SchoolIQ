import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaClient, type Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  decryptDatabaseUrl,
  encryptDatabaseUrl,
  maskPostgresUrl,
  validatePostgresUrl,
} from '../prisma/db-vault.util.js';

const execFileAsync = promisify(execFile);

@Injectable()
export class TenantDbService {
  constructor(private readonly prisma: PrismaService) {}

  async getConfig(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, name: true, schoolCode: true, systemSettings: true },
    });
    if (!tenant) throw new NotFoundException('School tenant not found.');

    const settings =
      tenant.systemSettings && typeof tenant.systemSettings === 'object'
        ? (tenant.systemSettings as Record<string, any>)
        : {};
    const dedicated = settings.dedicatedDb || {};

    return {
      success: true,
      tenantId: tenant.id,
      schoolName: tenant.name,
      schoolCode: tenant.schoolCode,
      enabled: Boolean(dedicated.enabled),
      hasUrl: Boolean(dedicated.encryptedUrl),
      maskedUrl: dedicated.maskedUrl || '',
      host: dedicated.host || '',
      schemaInitialized: Boolean(dedicated.schemaInitialized),
      lastSyncedAt: dedicated.lastSyncedAt || null,
      lastTransferSummary: dedicated.lastTransferSummary || null,
    };
  }

  async testConnection(rawUrl: string) {
    const cleanUrl = validatePostgresUrl(rawUrl);
    const parsed = new URL(cleanUrl);
    const start = Date.now();
    const probe = new PrismaClient({
      datasources: { db: { url: cleanUrl } },
    });
    try {
      await probe.$connect();
      await probe.$queryRawUnsafe('SELECT 1');
      return {
        success: true,
        host: parsed.hostname,
        maskedUrl: maskPostgresUrl(cleanUrl),
        latencyMs: Date.now() - start,
        message: `Connected to ${parsed.hostname} successfully.`,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new BadRequestException(`Connection failed: ${msg}`);
    } finally {
      await probe.$disconnect().catch(() => {});
    }
  }

  async saveConfig(
    tenantId: string,
    actorId: string,
    body: { databaseUrl?: string; enabled?: boolean }
  ) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, systemSettings: true },
    });
    if (!tenant) throw new NotFoundException('School tenant not found.');

    const settings =
      tenant.systemSettings && typeof tenant.systemSettings === 'object'
        ? (tenant.systemSettings as Record<string, any>)
        : {};
    const prev = settings.dedicatedDb || {};

    let encryptedUrl = prev.encryptedUrl || '';
    let maskedUrl = prev.maskedUrl || '';
    let host = prev.host || '';
    let schemaInitialized = Boolean(prev.schemaInitialized);

    if (body?.databaseUrl && body.databaseUrl.trim()) {
      const cleanUrl = validatePostgresUrl(body.databaseUrl);
      const parsed = new URL(cleanUrl);
      encryptedUrl = encryptDatabaseUrl(cleanUrl);
      maskedUrl = maskPostgresUrl(cleanUrl);
      host = parsed.hostname;
      if (maskedUrl !== prev.maskedUrl) {
        schemaInitialized = false;
      }
    }

    const enabled =
      body?.enabled !== undefined ? Boolean(body.enabled) : Boolean(prev.enabled);

    if (enabled && !encryptedUrl) {
      throw new BadRequestException(
        'Please enter a valid Neon PostgreSQL URL before enabling Dedicated DB.'
      );
    }

    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        systemSettings: {
          ...settings,
          dedicatedDb: {
            ...prev,
            enabled,
            encryptedUrl,
            maskedUrl,
            host,
            schemaInitialized,
            updatedAt: new Date().toISOString(),
          },
        } as unknown as Prisma.InputJsonValue,
      },
    });

    await this.prisma.invalidateTenantClient(tenantId);

    try {
      await this.prisma.auditLog.create({
        data: {
          tenantId,
          userId: actorId,
          action: 'DEDICATED_DB_CONFIG_UPDATED',
          resource: 'Tenant',
          details: { enabled, host },
        },
      });
    } catch {}

    return this.getConfig(tenantId);
  }

  private async resolveTargetUrl(tenantId: string, rawUrl?: string): Promise<string> {
    if (rawUrl && rawUrl.trim()) {
      return validatePostgresUrl(rawUrl);
    }
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const settings =
      tenant?.systemSettings && typeof tenant.systemSettings === 'object'
        ? (tenant.systemSettings as Record<string, any>)
        : {};
    const enc = settings.dedicatedDb?.encryptedUrl;
    if (!enc) {
      throw new BadRequestException('No Dedicated Neon DB URL configured for this school.');
    }
    return decryptDatabaseUrl(String(enc));
  }

  async initSchema(tenantId: string, rawUrl?: string) {
    const targetUrl = await this.resolveTargetUrl(tenantId, rawUrl);
    const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
    try {
      await execFileAsync(
        npxCmd,
        ['prisma', 'db', 'push', '--skip-generate', '--accept-data-loss'],
        {
          cwd: process.cwd(),
          env: {
            ...process.env,
            DATABASE_URL: targetUrl,
          },
          timeout: 120_000,
        }
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new BadRequestException(`Schema initialization failed: ${msg}`);
    }

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const settings =
      tenant?.systemSettings && typeof tenant.systemSettings === 'object'
        ? (tenant.systemSettings as Record<string, any>)
        : {};
    const prev = settings.dedicatedDb || {};

    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        systemSettings: {
          ...settings,
          dedicatedDb: {
            ...prev,
            schemaInitialized: true,
            schemaInitializedAt: new Date().toISOString(),
          },
        } as unknown as Prisma.InputJsonValue,
      },
    });

    return { success: true, message: 'All SchoolIQ tables initialized on Dedicated Neon DB.' };
  }

  async transferSchoolData(
    tenantId: string,
    rawUrl?: string,
    purgePlatformData = false
  ) {
    const targetUrl = await this.resolveTargetUrl(tenantId, rawUrl);

    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundException('School tenant not found.');

    const [sessions, classes, sections, subjects, students, enquiries, applications, memberships] =
      await Promise.all([
        this.prisma.academicSession.findMany({ where: { tenantId } }),
        this.prisma.class.findMany({ where: { tenantId } }),
        this.prisma.section.findMany({ where: { tenantId } }),
        this.prisma.subject.findMany({ where: { tenantId } }),
        this.prisma.student.findMany({ where: { tenantId } }),
        this.prisma.enquiry.findMany({ where: { tenantId } }),
        this.prisma.admissionApplication.findMany({ where: { tenantId } }),
        this.prisma.tenantMembership.findMany({
          where: { tenantId },
          include: { user: true },
        }),
      ]);

    const dest = new PrismaClient({
      datasources: { db: { url: targetUrl } },
      transactionOptions: { maxWait: 20000, timeout: 60000 },
    });

    try {
      await dest.$connect();

      await dest.tenant.upsert({
        where: { id: tenant.id },
        create: tenant as any,
        update: tenant as any,
      });

      for (const m of memberships) {
        if (m.user) {
          await dest.user.upsert({
            where: { id: m.user.id },
            create: m.user as any,
            update: { name: m.user.name, email: m.user.email },
          });
        }
        const { user: _u, ...memData } = m as any;
        await dest.tenantMembership.upsert({
          where: { id: m.id },
          create: memData,
          update: memData,
        });
      }

      for (const s of sessions) {
        await dest.academicSession.upsert({
          where: { id: s.id },
          create: s as any,
          update: s as any,
        });
      }
      for (const c of classes) {
        await dest.class.upsert({
          where: { id: c.id },
          create: c as any,
          update: c as any,
        });
      }
      for (const sec of sections) {
        await dest.section.upsert({
          where: { id: sec.id },
          create: sec as any,
          update: sec as any,
        });
      }
      for (const sub of subjects) {
        await dest.subject.upsert({
          where: { id: sub.id },
          create: sub as any,
          update: sub as any,
        });
      }
      for (const stu of students) {
        await dest.student.upsert({
          where: { id: stu.id },
          create: stu as any,
          update: stu as any,
        });
      }
      for (const enq of enquiries) {
        await dest.enquiry.upsert({
          where: { id: enq.id },
          create: enq as any,
          update: enq as any,
        });
      }
      for (const app of applications) {
        await dest.admissionApplication.upsert({
          where: { id: app.id },
          create: app as any,
          update: app as any,
        });
      }

      const summary = {
        sessions: sessions.length,
        classes: classes.length,
        sections: sections.length,
        subjects: subjects.length,
        students: students.length,
        enquiries: enquiries.length,
        applications: applications.length,
        staffAccounts: memberships.length,
      };

      const settings =
        tenant.systemSettings && typeof tenant.systemSettings === 'object'
          ? { ...(tenant.systemSettings as Record<string, any>) }
          : {};
      const prev = settings.dedicatedDb || {};

      let purged = false;
      if (purgePlatformData) {
        await this.prisma.$transaction(async (tx) => {
          await tx.admissionApplication.deleteMany({ where: { tenantId } });
          await tx.enquiry.deleteMany({ where: { tenantId } });
          await tx.student.deleteMany({ where: { tenantId } });
          await tx.section.deleteMany({ where: { class: { tenantId } } });
          await tx.class.deleteMany({ where: { tenantId } });
          await tx.subject.deleteMany({ where: { tenantId } });
          await tx.academicSession.deleteMany({ where: { tenantId } });
        });
        delete settings.feesErp;
        delete settings.transportErp;
        delete settings.academicsErp;
        delete settings.workspaceErp;
        delete settings.gatePassErp;
        purged = true;
      }

      await this.prisma.tenant.update({
        where: { id: tenantId },
        data: {
          systemSettings: {
            ...settings,
            dedicatedDb: {
              ...prev,
              enabled: true,
              schemaInitialized: true,
              lastSyncedAt: new Date().toISOString(),
              lastTransferSummary: summary,
              platformDataPurged: purged,
            },
          } as unknown as Prisma.InputJsonValue,
        },
      });

      await this.prisma.invalidateTenantClient(tenantId);

      return {
        success: true,
        summary,
        purged,
        message: purged
          ? `Moved ${students.length} students, ${classes.length} classes & ${enquiries.length} enquiries to Dedicated Neon DB and cleared operational data from Platform DB.`
          : `Transferred ${students.length} students, ${classes.length} classes, ${enquiries.length} enquiries & ${memberships.length} staff accounts to Dedicated Neon DB.`,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new BadRequestException(
        `Data transfer failed (ensure Initialize Tables ran first): ${msg}`
      );
    } finally {
      await dest.$disconnect().catch(() => {});
    }
  }
}
