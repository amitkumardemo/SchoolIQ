import { Body, Controller, Delete, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { TransportErpService } from './transport-erp.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { ADMISSIONS_ROLES, resolveSchoolTenantId } from '../auth/tenant-context.util.js';

@Controller('api/school/transport')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...ADMISSIONS_ROLES, 'TRANSPORT_MANAGER')
export class TransportErpController {
  constructor(private readonly transportService: TransportErpService) {}

  @Get('bootstrap')
  @Roles(...ADMISSIONS_ROLES, 'TRANSPORT_MANAGER', 'DRIVER')
  async getBootstrap(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.transportService.getBootstrap(resolveSchoolTenantId(user, queryTenantId));
  }

  @Post('routes')
  async saveRoute(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.transportService.saveRoute(resolveSchoolTenantId(user, body?.tenantId), body);
  }

  @Post('frequencies')
  async saveFrequency(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.transportService.saveFrequency(resolveSchoolTenantId(user, body?.tenantId), body);
  }

  @Delete('routes/:id')
  async deleteRoute(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.transportService.deleteRoute(resolveSchoolTenantId(user, queryTenantId), id);
  }

  @Post('vehicles')
  async saveVehicle(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.transportService.saveVehicle(resolveSchoolTenantId(user, body?.tenantId), body);
  }

  @Delete('vehicles/:id')
  async deleteVehicle(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.transportService.deleteVehicle(resolveSchoolTenantId(user, queryTenantId), id);
  }

  @Post('pickup-points')
  async savePickupPoint(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.transportService.savePickupPoint(resolveSchoolTenantId(user, body?.tenantId), body);
  }

  @Delete('pickup-points/:id')
  async deletePickupPoint(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.transportService.deletePickupPoint(resolveSchoolTenantId(user, queryTenantId), id);
  }

  @Post('route-pickup-points')
  async saveRoutePickupPoint(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.transportService.saveRoutePickupPoint(
      resolveSchoolTenantId(user, body?.tenantId),
      body
    );
  }

  @Delete('route-pickup-points/:id')
  async deleteRoutePickupPoint(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.transportService.deleteRoutePickupPoint(
      resolveSchoolTenantId(user, queryTenantId),
      id
    );
  }

  @Post('assign-vehicle')
  async assignVehicle(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.transportService.assignVehicle(resolveSchoolTenantId(user, body?.tenantId), body);
  }

  @Delete('assign-vehicle/:id')
  async deleteVehicleAssignment(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    return this.transportService.deleteVehicleAssignment(
      resolveSchoolTenantId(user, queryTenantId),
      id
    );
  }

  @Post('assign-students')
  async assignStudents(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.transportService.assignStudents(resolveSchoolTenantId(user, body?.tenantId), body);
  }

  @Post('unassign-students')
  async unassignStudents(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.transportService.unassignStudents(resolveSchoolTenantId(user, body?.tenantId), body);
  }

  @Post('role-permissions')
  async saveRolePermissions(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.transportService.saveRolePermissions(
      resolveSchoolTenantId(user, body?.tenantId),
      body
    );
  }
}
