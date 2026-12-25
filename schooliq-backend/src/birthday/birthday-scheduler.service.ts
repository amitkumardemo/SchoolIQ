import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { BirthdayService } from './birthday.service.js';
import { getIstDateParts } from './birthday-date.util.js';
import { isBirthdayModuleEnabledForTenant } from './birthday-access.util.js';

@Injectable()
export class BirthdaySchedulerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BirthdaySchedulerService.name);
  private tickTimer: NodeJS.Timeout | null = null;
  private isTicking = false;
  private lastRetrySweepAt = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly birthdayService: BirthdayService
  ) {}

  onModuleInit() {
    if (process.env.VITEST || process.env.NODE_ENV === 'test') return;
    // Check IST wall-clock every 30s so 06:00 AM Asia/Kolkata triggers reliably without any browser open
    this.tickTimer = setInterval(() => {
      void this.tick();
    }, 30 * 1000);
    this.tickTimer.unref?.();
    this.logger.log(
      'Birthday Automation Scheduler initialized (06:00 AM Asia/Kolkata + tomorrow prep + retry sweep).'
    );
  }

  onModuleDestroy() {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  async tick() {
    if (this.isTicking) return;
    this.isTicking = true;
    try {
      const ist = getIstDateParts();
      const nowMinutes = ist.hour * 60 + ist.minute;

      const enabledSettings = await this.prisma.birthdayAutomationSettings.findMany({
        where: { isEnabled: true },
        select: {
          tenantId: true,
          sendTime: true,
          prepHourIst: true,
        },
      });

      for (const cfg of enabledSettings) {
        const licensed = await isBirthdayModuleEnabledForTenant(
          this.prisma,
          cfg.tenantId
        );
        if (!licensed) {
          continue;
        }

        const m = /^(\d{1,2}):(\d{2})$/.exec((cfg.sendTime || '06:00').trim());
        const targetHour = Math.min(23, Math.max(0, Number(m?.[1] ?? 6)));
        const targetMin = Math.min(59, Math.max(0, Number(m?.[2] ?? 0)));
        const targetMinutes = targetHour * 60 + targetMin;

        // Fire at configured time (or catch up within 15 min window if server restarted right at 06:00)
        if (nowMinutes >= targetMinutes && nowMinutes <= targetMinutes + 15) {
          const result = await this.birthdayService.runDailySendForToday(
            cfg.tenantId,
            { isManualTrigger: false }
          );
          if (!('skippedDuplicateExecution' in result) && !('skippedDisabled' in result)) {
            this.logger.log(
              `Birthday daily run (${ist.dateStr} IST) for tenant ${cfg.tenantId}: sent=${result.sentCount}, failed=${result.failedCount}, skipped=${result.skippedCount}`
            );
          }
        }

        // Preparation pass the evening before (default 18:00 IST)
        const prepHour = Number(cfg.prepHourIst ?? 18);
        if (ist.hour === prepHour && ist.minute < 15) {
          await this.birthdayService.runPreparationForTomorrow(cfg.tenantId);
        }
      }

      // Sweep failed retry queues every 2 minutes
      if (Date.now() - this.lastRetrySweepAt >= 2 * 60 * 1000) {
        this.lastRetrySweepAt = Date.now();
        await this.birthdayService.processPendingRetries();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(`Birthday scheduler tick warning: ${msg}`);
    } finally {
      this.isTicking = false;
    }
  }
}
