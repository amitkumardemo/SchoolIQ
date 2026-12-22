import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { SchoolUsersService } from './school-users.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import {
  resolveSchoolTenantId,
  SCHOOL_ADMIN_ROLES,
} from '../auth/tenant-context.util.js';

@Controller('api/school/users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...SCHOOL_ADMIN_ROLES)
export class SchoolUsersController {
  constructor(private readonly schoolUsersService: SchoolUsersService) {}

  @Get()
  async list(@CurrentUser() user: JwtPayload) {
    const tenantId = resolveSchoolTenantId(user);
    return this.schoolUsersService.listByTenant(tenantId);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.schoolUsersService.createForTenant(tenantId, user, body);
  }

  @Patch(':membershipId')
  async update(
    @CurrentUser() user: JwtPayload,
    @Param('membershipId') membershipId: string,
    @Body() body: any
  ) {
    const tenantId = resolveSchoolTenantId(user, body?.tenantId);
    return this.schoolUsersService.updateMembership(
      tenantId,
      user,
      membershipId,
      body
    );
  }

  @Delete(':membershipId')
  async remove(
    @CurrentUser() user: JwtPayload,
    @Param('membershipId') membershipId: string
  ) {
    const tenantId = resolveSchoolTenantId(user);
    return this.schoolUsersService.deleteMembership(tenantId, user, membershipId);
  }
}

