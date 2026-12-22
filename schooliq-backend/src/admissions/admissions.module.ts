import { Module } from '@nestjs/common';
import { EnquiriesController } from './enquiries.controller.js';
import { PublicEnquiriesController } from './public-enquiries.controller.js';
import { PublicApplicationsController } from './public-applications.controller.js';
import { EnquiriesService } from './enquiries.service.js';
import { PipelineController } from './pipeline.controller.js';
import { FollowUpsController } from './follow-ups.controller.js';
import { FollowUpsService } from './follow-ups.service.js';
import { ApplicationsController } from './applications.controller.js';
import { ApplicationsService } from './applications.service.js';
import { AdmissionsAnalyticsController } from './admissions-analytics.controller.js';
import { AdmissionsAnalyticsService } from './admissions-analytics.service.js';

@Module({
  controllers: [
    AdmissionsAnalyticsController,
    EnquiriesController,
    PublicEnquiriesController,
    PublicApplicationsController,
    PipelineController,
    FollowUpsController,
    ApplicationsController,
  ],
  providers: [
    AdmissionsAnalyticsService,
    EnquiriesService,
    FollowUpsService,
    ApplicationsService,
  ],
  exports: [
    AdmissionsAnalyticsService,
    EnquiriesService,
    FollowUpsService,
    ApplicationsService,
  ],
})
export class AdmissionsModule {}
