import { Module } from '@nestjs/common';
import { BirthdayController } from './birthday.controller.js';
import { BirthdayService } from './birthday.service.js';
import { BirthdayMessagingService } from './birthday-messaging.service.js';
import { BirthdaySchedulerService } from './birthday-scheduler.service.js';

@Module({
  controllers: [BirthdayController],
  providers: [
    BirthdayMessagingService,
    BirthdayService,
    BirthdaySchedulerService,
  ],
  exports: [BirthdayService, BirthdayMessagingService],
})
export class BirthdayModule {}
