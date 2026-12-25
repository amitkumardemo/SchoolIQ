import { Module } from '@nestjs/common';
import { ReportCardController } from './report-card.controller.js';
import { ReportCardMasterController } from './report-card-master.controller.js';
import { ExamConfigEngineService } from './exam-config-engine.service.js';
import { MarksCalculationEngineService } from './marks-calculation-engine.service.js';
import { ApprovalVersionEngineService } from './approval-version-engine.service.js';
import { ReportCardOpsService } from './report-card-ops.service.js';
import { RazorpayIntegrationService } from './razorpay-integration.service.js';

@Module({
  controllers: [ReportCardController, ReportCardMasterController],
  providers: [
    ExamConfigEngineService,
    MarksCalculationEngineService,
    ApprovalVersionEngineService,
    ReportCardOpsService,
    RazorpayIntegrationService,
  ],
  exports: [
    ExamConfigEngineService,
    MarksCalculationEngineService,
    ApprovalVersionEngineService,
    ReportCardOpsService,
    RazorpayIntegrationService,
  ],
})
export class ReportCardModule {}
