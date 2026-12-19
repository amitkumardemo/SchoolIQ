import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { SupportService } from './support.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { resolveSchoolTenantId } from '../auth/tenant-context.util.js';

@Controller('api/support/tickets')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'SCHOOL_ADMIN',
  'ADMIN',
  'TEACHER',
  'FEE_ACCOUNTANT',
  'TRANSPORT_MANAGER',
  'LIBRARIAN',
  'GATE_OPERATOR'
)
export class SupportController {
  constructor(private readonly supportService: SupportService) {}

  @Get()
  async listMySchoolTickets(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') requestedTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, requestedTenantId);
    return this.supportService.listForTenant(tenantId);
  }

  @Post()
  async createTicket(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.supportService.createForTenant(tenantId, user, body);
  }

  @Get(':id')
  async getTicket(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') requestedTenantId?: string
  ) {
    const tenantId = resolveSchoolTenantId(user, requestedTenantId);
    return this.supportService.getTicketForTenant(tenantId, id);
  }

  @Post(':id/messages')
  async postMessage(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.supportService.addMessageForTenant(tenantId, user, id, body);
  }
}
