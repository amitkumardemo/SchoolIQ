import { Module } from '@nestjs/common';
import { SchoolStudentsController } from './school-students.controller.js';
import { SchoolStudentsService } from './school-students.service.js';
import { FeesErpController } from './fees-erp.controller.js';
import { FeesErpService } from './fees-erp.service.js';
import { TransportErpController } from './transport-erp.controller.js';
import { TransportErpService } from './transport-erp.service.js';

@Module({
  controllers: [SchoolStudentsController, FeesErpController, TransportErpController],
  providers: [SchoolStudentsService, FeesErpService, TransportErpService],
  exports: [SchoolStudentsService, FeesErpService, TransportErpService],
})
export class SchoolStudentsModule {}

