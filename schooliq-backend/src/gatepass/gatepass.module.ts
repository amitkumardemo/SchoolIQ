import { Module } from '@nestjs/common';
import { GatePassController } from './gatepass.controller.js';
import { GatePassService } from './gatepass.service.js';

@Module({
  controllers: [GatePassController],
  providers: [GatePassService],
})
export class GatePassModule {}
