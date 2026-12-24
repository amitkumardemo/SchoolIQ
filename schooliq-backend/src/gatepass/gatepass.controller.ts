import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { GatePassService } from './gatepass.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { resolveSchoolTenantId } from '../auth/tenant-context.util.js';

const GATEPASS_VIEW_ROLES = [
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'GATE_OPERATOR',
  'TEACHER',
  'TRANSPORT_MANAGER',
] as const;

const GATEPASS_CREATE_ROLES = [
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'GATE_OPERATOR',
  'TEACHER',
] as const;

const GATEPASS_ADMIN_ROLES = ['PRINCIPAL', 'VICE_PRINCIPAL'] as const;

const GUARD_SCAN_ROLES = ['GATE_OPERATOR', 'PRINCIPAL', 'VICE_PRINCIPAL'] as const;

@Controller('api/school/gatepass')
@UseGuards(JwtAuthGuard, RolesGuard)
export class GatePassController {
  constructor(private readonly gatePassService: GatePassService) {}

  @Get('dashboard')
  @Roles(...GATEPASS_VIEW_ROLES)
  async dashboard(@CurrentUser() user: JwtPayload) {
    return this.gatePassService.getDashboard(resolveSchoolTenantId(user));
  }

  @Get()
  @Roles(...GATEPASS_VIEW_ROLES)
  async list(
    @CurrentUser() user: JwtPayload,
    @Query('category') category?: string,
    @Query('status') status?: string,
    @Query('purpose') purpose?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string
  ) {
    return this.gatePassService.listPasses(resolveSchoolTenantId(user), {
      category,
      status,
      purpose,
      fromDate,
      toDate,
      search,
      page,
      limit,
    });
  }

  @Get('lookup')
  @Roles(...GATEPASS_CREATE_ROLES)
  async lookup(
    @CurrentUser() user: JwtPayload,
    @Query('type') type = 'STUDENT',
    @Query('q') q?: string
  ) {
    return this.gatePassService.lookup(resolveSchoolTenantId(user), type, q);
  }

  @Get('purposes')
  @Roles(...GATEPASS_VIEW_ROLES)
  async purposes(@CurrentUser() user: JwtPayload) {
    const dash = await this.gatePassService.getDashboard(resolveSchoolTenantId(user));
    return { success: true, purposes: dash.purposes };
  }

  @Post('purposes')
  @Roles(...GATEPASS_ADMIN_ROLES)
  async addPurpose(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.gatePassService.addPurpose(resolveSchoolTenantId(user, body?.tenantId), body?.label || '');
  }

  @Delete('purposes/:id')
  @Roles(...GATEPASS_ADMIN_ROLES)
  async removePurpose(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.gatePassService.removePurpose(resolveSchoolTenantId(user), id);
  }

  @Get('guards')
  @Roles(...GATEPASS_ADMIN_ROLES)
  async listGuards(@CurrentUser() user: JwtPayload) {
    return this.gatePassService.listGuards(resolveSchoolTenantId(user));
  }

  @Post('guards')
  @Roles(...GATEPASS_ADMIN_ROLES)
  async assignGuard(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.gatePassService.assignGuard(resolveSchoolTenantId(user, body?.tenantId), user, body);
  }

  @Get('guard/me')
  @Roles(...GUARD_SCAN_ROLES)
  async guardHome(@CurrentUser() user: JwtPayload) {
    return this.gatePassService.getGuardPortalHome(resolveSchoolTenantId(user), user);
  }

  @Post('guard/verify-qr')
  @Roles(...GUARD_SCAN_ROLES)
  async guardVerifyQr(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.gatePassService.verifyQrForGuard(
      resolveSchoolTenantId(user, body?.tenantId),
      user,
      body?.code
    );
  }

  @Post('guard/allow-exit')
  @Roles(...GUARD_SCAN_ROLES)
  async guardAllowExit(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.gatePassService.allowExit(resolveSchoolTenantId(user, body?.tenantId), user, body);
  }

  @Get('exit-history')
  @Roles(...GATEPASS_VIEW_ROLES)
  async exitHistory(
    @CurrentUser() user: JwtPayload,
    @Query('range') range?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('category') category?: string,
    @Query('guardUserId') guardUserId?: string,
    @Query('gateName') gateName?: string,
    @Query('purpose') purpose?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string
  ) {
    return this.gatePassService.getExitHistory(resolveSchoolTenantId(user), {
      range,
      fromDate,
      toDate,
      category,
      guardUserId,
      gateName,
      purpose,
      search,
      page,
      limit,
    });
  }

  @Post('exit-history/:id/correct')
  @Roles(...GATEPASS_ADMIN_ROLES)
  async correctExit(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    return this.gatePassService.correctExitLog(
      resolveSchoolTenantId(user, body?.tenantId),
      user,
      id,
      body?.correctionNote || ''
    );
  }

  @Get('reports')
  @Roles(...GATEPASS_VIEW_ROLES)
  async reports(
    @CurrentUser() user: JwtPayload,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string
  ) {
    return this.gatePassService.getReports(resolveSchoolTenantId(user), fromDate, toDate);
  }

  @Post('notifications/:id/retry')
  @Roles(...GATEPASS_CREATE_ROLES)
  async retryNotification(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.gatePassService.retryNotification(resolveSchoolTenantId(user), user, id);
  }

  @Post('send-otp')
  @Roles(...GATEPASS_CREATE_ROLES)
  async sendOtp(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.gatePassService.sendOtp(resolveSchoolTenantId(user, body?.tenantId), user, body);
  }

  @Post('verify-otp')
  @Roles(...GATEPASS_CREATE_ROLES)
  async verifyOtp(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.gatePassService.verifyOtp(resolveSchoolTenantId(user, body?.tenantId), user, body);
  }

  @Post()
  @Roles(...GATEPASS_CREATE_ROLES)
  async create(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.gatePassService.createPass(resolveSchoolTenantId(user, body?.tenantId), user, body);
  }

  @Get(':id')
  @Roles(...GATEPASS_VIEW_ROLES)
  async getOne(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.gatePassService.getPassById(resolveSchoolTenantId(user), id);
  }

  @Patch(':id/approve')
  @Roles(...GATEPASS_ADMIN_ROLES)
  async approve(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    return this.gatePassService.approveOrReject(
      resolveSchoolTenantId(user),
      user,
      id,
      'APPROVE',
      body?.remarks
    );
  }

  @Patch(':id/reject')
  @Roles(...GATEPASS_ADMIN_ROLES)
  async reject(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    return this.gatePassService.approveOrReject(
      resolveSchoolTenantId(user),
      user,
      id,
      'REJECT',
      body?.remarks
    );
  }

  @Patch(':id/cancel')
  @Roles(...GATEPASS_CREATE_ROLES)
  async cancel(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    return this.gatePassService.approveOrReject(
      resolveSchoolTenantId(user),
      user,
      id,
      'CANCEL',
      body?.remarks
    );
  }
}
