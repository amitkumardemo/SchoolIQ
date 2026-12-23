import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { GatePassService } from './gatepass.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { resolveSchoolTenantId } from '../auth/tenant-context.util.js';

const GATEPASS_READ_ROLES = [
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'GATE_OPERATOR',
  'TEACHER',
  'TRANSPORT_MANAGER',
] as const;

const GATEPASS_WRITE_ROLES = [
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'GATE_OPERATOR',
  'TEACHER',
] as const;

const GATEPASS_ADMIN_ROLES = ['PRINCIPAL', 'VICE_PRINCIPAL', 'GATE_OPERATOR'] as const;

@Controller('api/school/gatepass')
@UseGuards(JwtAuthGuard, RolesGuard)
export class GatePassController {
  constructor(private readonly gatePassService: GatePassService) {}

  @Get()
  @Roles(...GATEPASS_READ_ROLES)
  async list(
    @CurrentUser() user: JwtPayload,
    @Query('tab') tab?: string,
    @Query('search') search?: string
  ) {
    return this.gatePassService.listPasses(resolveSchoolTenantId(user), tab, search);
  }

  @Post('send-otp')
  @Roles(...GATEPASS_WRITE_ROLES)
  async sendOtp(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.gatePassService.sendParentOtp(resolveSchoolTenantId(user, body?.tenantId), body);
  }

  @Post('verify-otp')
  @Roles(...GATEPASS_WRITE_ROLES)
  async verifyOtp(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.gatePassService.verifyParentOtp(resolveSchoolTenantId(user, body?.tenantId), body);
  }

  @Post()
  @Roles(...GATEPASS_WRITE_ROLES)
  async create(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.gatePassService.createPass(resolveSchoolTenantId(user, body?.tenantId), user, body);
  }

  @Patch(':id/approve')
  @Roles(...GATEPASS_ADMIN_ROLES)
  async approve(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.gatePassService.updatePassStatus(resolveSchoolTenantId(user), user, id, 'APPROVE');
  }

  @Patch(':id/exit')
  @Roles(...GATEPASS_WRITE_ROLES)
  async markExit(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.gatePassService.updatePassStatus(resolveSchoolTenantId(user), user, id, 'EXIT');
  }

  @Patch(':id/return')
  @Roles(...GATEPASS_WRITE_ROLES)
  async markReturn(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.gatePassService.updatePassStatus(resolveSchoolTenantId(user), user, id, 'RETURN');
  }

  @Post('scan-qr')
  @Roles(...GATEPASS_WRITE_ROLES)
  async scanQr(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.gatePassService.scanQrPass(
      resolveSchoolTenantId(user, body?.tenantId),
      user,
      body?.code
    );
  }

  @Delete(':id')
  @Roles(...GATEPASS_ADMIN_ROLES)
  async remove(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.gatePassService.deletePass(resolveSchoolTenantId(user), id);
  }
}
