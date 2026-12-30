import { Module } from '@nestjs/common';
import { GpsLocationCacheService } from './gps-location-cache.service.js';
import { TransportTrackingService } from './transport-tracking.service.js';
import { Gt06TcpService } from './gt06-tcp.service.js';
import {
  DriverPinAuthController,
  GpsWebhookInternalController,
  TransportTrackingController,
} from './transport-tracking.controller.js';

@Module({
  controllers: [
    TransportTrackingController,
    GpsWebhookInternalController,
    DriverPinAuthController,
  ],
  providers: [GpsLocationCacheService, TransportTrackingService, Gt06TcpService],
  exports: [GpsLocationCacheService, TransportTrackingService],
})
export class TransportTrackingModule {}
