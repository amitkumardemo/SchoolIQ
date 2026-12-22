import { Body, Controller, Delete, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { FeesErpService } from './fees-erp.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { ADMISSIONS_ROLES, resolveSchoolTenantId } from '../auth/tenant-context.util.js';

@Controller('api/school/fees')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...ADMISSIONS_ROLES, 'FEE_ACCOUNTANT')
export class FeesErpController {
  constructor(private readonly feesService: FeesErpService) {}

  @Get('bootstrap')
  async getBootstrap(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.feesService.getBootstrap(resolveSchoolTenantId(user, queryTenantId));
  }

  @Post('heads')
  async saveHead(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.feesService.saveHead(resolveSchoolTenantId(user, body?.tenantId), body);
  }

  @Delete('heads/:id')
  async deleteHead(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.feesService.deleteHead(resolveSchoolTenantId(user, queryTenantId), id);
  }

  @Post('frequencies')
  async saveFrequency(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.feesService.saveFrequency(resolveSchoolTenantId(user, body?.tenantId), body);
  }

  @Delete('frequencies/:id')
  async deleteFrequency(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.feesService.deleteFrequency(resolveSchoolTenantId(user, queryTenantId), id);
  }

  @Post('plans')
  async savePlan(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.feesService.savePlan(resolveSchoolTenantId(user, body?.tenantId), body);
  }

  @Delete('plans/:id')
  async deletePlan(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.feesService.deletePlan(resolveSchoolTenantId(user, queryTenantId), id);
  }

  @Post('assign')
  async assignFees(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.feesService.assignFees(
      resolveSchoolTenantId(user, body?.tenantId),
      user.email || user.role || 'Admin',
      body
    );
  }

  @Post('unassign')
  async unassignFees(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.feesService.unassignFees(resolveSchoolTenantId(user, body?.tenantId), body);
  }

  @Post('receipts')
  async collectReceipt(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.feesService.collectReceipt(
      resolveSchoolTenantId(user, body?.tenantId),
      user.email || user.role || 'Accountant',
      body
    );
  }

  @Post('revert')
  async revertReceipt(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.feesService.revertReceipt(
      resolveSchoolTenantId(user, body?.tenantId),
      user.email || user.role || 'Admin',
      body
    );
  }

  @Post('discounts')
  async saveDiscount(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.feesService.saveDiscount(
      resolveSchoolTenantId(user, body?.tenantId),
      user.email || user.role || 'Admin',
      body
    );
  }

  @Post('carry-forward')
  async saveCarryForward(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.feesService.saveCarryForward(resolveSchoolTenantId(user, body?.tenantId), body);
  }

  @Post('demand-bill/notify')
  async notifyDemandBill(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.feesService.notifyDemandBill(resolveSchoolTenantId(user, body?.tenantId), body);
  }

  @Post('subscriptions')
  async saveSubscription(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.feesService.saveSubscription(
      resolveSchoolTenantId(user, body?.tenantId),
      user.email || user.role || 'Admin',
      body
    );
  }

  @Delete('subscriptions/:id')
  async deleteSubscription(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.feesService.deleteSubscription(resolveSchoolTenantId(user, queryTenantId), id);
  }
}
