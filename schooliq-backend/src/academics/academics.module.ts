import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AcademicsController } from './academics.controller.js';
import { AcademicsService } from './academics.service.js';
import { AcademicsErpService } from './academics-erp.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [AcademicsController],
  providers: [AcademicsService, AcademicsErpService],
  exports: [AcademicsService, AcademicsErpService],
})
export class AcademicsModule {}
