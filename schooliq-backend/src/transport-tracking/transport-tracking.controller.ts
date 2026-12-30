import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { resolveSchoolTenantId } from '../auth/tenant-context.util.js';
import { TransportTrackingService } from './transport-tracking.service.js';

@Controller('api/v1/transport')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TransportTrackingController {
  constructor(private readonly service: TransportTrackingService) {}

  @Get('overview')
  async overview(@CurrentUser() user: JwtPayload, @Query('tenantId') q?: string) {
    const tenantId = resolveSchoolTenantId(user, q);
    return this.service.getOverview(tenantId);
  }

  @Get('live')
  async live(@CurrentUser() user: JwtPayload, @Query('tenantId') q?: string) {
    const tenantId = resolveSchoolTenantId(user, q);
    return this.service.getLiveLocations(tenantId);
  }

  @Get('vehicles')
  async listVehicles(@CurrentUser() user: JwtPayload, @Query('tenantId') q?: string) {
    const tenantId = resolveSchoolTenantId(user, q);
    return this.service.listVehicles(tenantId);
  }

  @Post('vehicles')
  @HttpCode(HttpStatus.CREATED)
  async createVehicle(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.service.createVehicle(tenantId, body);
  }

  @Get('drivers')
  async listDrivers(@CurrentUser() user: JwtPayload, @Query('tenantId') q?: string) {
    const tenantId = resolveSchoolTenantId(user, q);
    return this.service.listDrivers(tenantId);
  }

  @Post('drivers')
  @HttpCode(HttpStatus.CREATED)
  async createDriver(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.service.createDriver(tenantId, body);
  }

  @Get('routes')
  async listRoutes(@CurrentUser() user: JwtPayload, @Query('tenantId') q?: string) {
    const tenantId = resolveSchoolTenantId(user, q);
    return this.service.listRoutes(tenantId);
  }

  @Post('routes')
  @HttpCode(HttpStatus.CREATED)
  async createRoute(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.service.createRoute(tenantId, body);
  }

  @Get('trips')
  async listTrips(@CurrentUser() user: JwtPayload, @Query('tenantId') q?: string) {
    const tenantId = resolveSchoolTenantId(user, q);
    return this.service.listTrips(tenantId);
  }

  @Post('trips')
  @HttpCode(HttpStatus.CREATED)
  async createTrip(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.service.createTrip(tenantId, body);
  }

  @Patch('trips/:id/status')
  async updateTripStatus(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.service.updateTripStatus(tenantId, id, String(body?.status || ''));
  }

  @Get('devices')
  async listDevices(@CurrentUser() user: JwtPayload, @Query('tenantId') q?: string) {
    const tenantId = resolveSchoolTenantId(user, q);
    return this.service.listDevices(tenantId);
  }

  @Post('devices')
  @HttpCode(HttpStatus.CREATED)
  async registerDevice(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.service.registerDevice(tenantId, body);
  }

  @Get('providers')
  async listProviders() {
    return this.service.listProviders();
  }

  @Get('analytics/fuel')
  async fuelAnalytics(
    @CurrentUser() user: JwtPayload,
    @Query('date') date?: string,
    @Query('speedLimit') speedLimit?: string,
    @Query('tenantId') q?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, q);
    return this.service.getFuelAndScorecard(
      tenantId,
      date,
      speedLimit ? Number(speedLimit) : 60
    );
  }

  @Get('analytics/playback')
  async routePlayback(
    @CurrentUser() user: JwtPayload,
    @Query('vehicleId') vehicleId: string,
    @Query('date') date?: string,
    @Query('tenantId') q?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, q);
    return this.service.getRoutePlayback(tenantId, vehicleId, date);
  }

  @Get('alerts')
  async alerts(@CurrentUser() user: JwtPayload, @Query('tenantId') q?: string) {
    const tenantId = resolveSchoolTenantId(user, q);
    return this.service.listAlerts(tenantId);
  }

  @Get('boarding/summary')
  async boardingSummary(
    @CurrentUser() user: JwtPayload,
    @Query('vehicleId') vehicleId?: string,
    @Query('date') date?: string,
    @Query('tenantId') q?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, q);
    return this.service.getBoardingSummary(tenantId, vehicleId, date);
  }

  @Post('boarding/scan')
  @HttpCode(HttpStatus.OK)
  async boardingScan(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.service.recordBoardingScan(tenantId, {
      ...body,
      actorName: user.name || user.email || 'Driver',
    });
  }

  @Post('drivers/:id/set-pin')
  @HttpCode(HttpStatus.OK)
  async setDriverPin(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: { pin?: string; tenantId?: string }
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.service.setDriverPin(tenantId, id, String(body?.pin || ''));
  }
}

/**
 * Public Driver 4-Digit PIN Login Controller.
 * Issues a restricted DRIVER JWT scoped strictly to boarding/bus routes.
 */
@Controller('api/v1/transport-auth')
export class DriverPinAuthController {
  constructor(private readonly service: TransportTrackingService) {}

  @Post('driver-login')
  @HttpCode(HttpStatus.OK)
  async driverLogin(
    @Body() body: { schoolCode?: string; mobile?: string; pin?: string }
  ) {
    return this.service.driverPinLogin(
      String(body?.schoolCode || ''),
      String(body?.mobile || ''),
      String(body?.pin || '')
    );
  }
}

/**
 * Isolated internal GPS provider ingestion gateway.
 * Authenticated via provider-specific webhook secret / HMAC-SHA256 signature.
 */
@Controller('internal/gps/providers/:providerId')
export class GpsWebhookInternalController {
  constructor(private readonly service: TransportTrackingService) {}

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  async ingestWebhook(
    @Param('providerId') providerId: string,
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Body() body: any,
    @Req() req: Request
  ) {
    const rawBody =
      typeof (req as any).rawBody === 'string'
        ? (req as any).rawBody
        : JSON.stringify(body || {});
    return this.service.ingestProviderWebhook(providerId, body || {}, headers, rawBody);
  }

  @Post('events')
  @HttpCode(HttpStatus.OK)
  async ingestEvents(
    @Param('providerId') providerId: string,
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Body() body: any,
    @Req() req: Request
  ) {
    const rawBody =
      typeof (req as any).rawBody === 'string'
        ? (req as any).rawBody
        : JSON.stringify(body || {});
    return this.service.ingestProviderWebhook(providerId, body || {}, headers, rawBody);
  }
}
