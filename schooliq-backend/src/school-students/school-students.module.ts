import { Module } from '@nestjs/common';
import { SchoolStudentsController } from './school-students.controller.js';
import { SchoolStudentsService } from './school-students.service.js';
import { FeesErpController } from './fees-erp.controller.js';
import { FeesErpService } from './fees-erp.service.js';

@Module({
  controllers: [SchoolStudentsController, FeesErpController],
  providers: [SchoolStudentsService, FeesErpService],
  exports: [SchoolStudentsService, FeesErpService],
})
export class SchoolStudentsModule {}

