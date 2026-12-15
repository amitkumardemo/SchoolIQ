import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AcademicsController } from './academics.controller.js';
import { AcademicsService } from './academics.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [AcademicsController],
  providers: [AcademicsService],
  exports: [AcademicsService],
})
export class AcademicsModule {}
