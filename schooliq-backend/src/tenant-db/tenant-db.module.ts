import { Module } from '@nestjs/common';
import { TenantDbController } from './tenant-db.controller.js';
import { TenantDbService } from './tenant-db.service.js';

@Module({
  controllers: [TenantDbController],
  providers: [TenantDbService],
})
export class TenantDbModule {}
