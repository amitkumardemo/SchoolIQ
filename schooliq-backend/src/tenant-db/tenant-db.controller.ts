import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { TenantDbService } from './tenant-db.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { resolveSchoolTenantId } from '../auth/tenant-context.util.js';

@Controller('api/school/database')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('PRINCIPAL', 'PLATFORM_SUPER_ADMIN')
export class TenantDbController {
  constructor(private readonly tenantDbService: TenantDbService) {}

  private resolveTargetTenant(user: JwtPayload, explicitTenantId?: string): string {
    if (user.userType === 'MASTER_ADMIN' && user.role === 'PLATFORM_SUPER_ADMIN') {
      const clean = String(explicitTenantId || '').trim();
      if (!clean) {
        throw new BadRequestException('tenantId is required for Master Admin.');
      }
      return clean;
    }
    return resolveSchoolTenantId(user, explicitTenantId);
  }

  @Get()
  async getConfig(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') tenantId?: string
  ) {
    return this.tenantDbService.getConfig(this.resolveTargetTenant(user, tenantId));
  }

  @Post('test')
  async testConnection(@Body() body: { databaseUrl?: string }) {
    return this.tenantDbService.testConnection(body?.databaseUrl || '');
  }

  @Post('save')
  async saveConfig(
    @CurrentUser() user: JwtPayload,
    @Body() body: { tenantId?: string; databaseUrl?: string; enabled?: boolean }
  ) {
    return this.tenantDbService.saveConfig(
      this.resolveTargetTenant(user, body?.tenantId),
      user.sub,
      body
    );
  }

  @Post('init-schema')
  async initSchema(
    @CurrentUser() user: JwtPayload,
    @Body() body: { tenantId?: string; databaseUrl?: string }
  ) {
    return this.tenantDbService.initSchema(
      this.resolveTargetTenant(user, body?.tenantId),
      body?.databaseUrl
    );
  }

  @Post('transfer')
  async transferData(
    @CurrentUser() user: JwtPayload,
    @Body() body: { tenantId?: string; databaseUrl?: string; purgePlatformData?: boolean }
  ) {
    return this.tenantDbService.transferSchoolData(
      this.resolveTargetTenant(user, body?.tenantId),
      body?.databaseUrl,
      Boolean(body?.purgePlatformData)
    );
  }
}
