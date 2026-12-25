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
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { MasterAdminService } from './master-admin.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { JwtPayload } from '../auth/jwt.util.js';

@Controller('api/master')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('PLATFORM_SUPER_ADMIN')
export class MasterAdminController {
  constructor(private readonly masterAdminService: MasterAdminService) {}

  @Get('overview')
  async getOverview() {
    return this.masterAdminService.getOverview();
  }

  @Get('analytics')
  async getAnalytics() {
    return this.masterAdminService.getAnalytics();
  }

  @Get('plans')
  async listPlans() {
    return this.masterAdminService.listPlans();
  }

  @Get('audit-logs')
  async listAuditLogs(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @Query('action') action?: string,
    @Query('tenantId') tenantId?: string
  ) {
    return this.masterAdminService.listAuditLogs({
      page,
      limit,
      search,
      action,
      tenantId,
    });
  }

  @Get('users')
  async listUsers(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @Query('scope') scope?: string
  ) {
    return this.masterAdminService.listUsers({ page, limit, search, scope });
  }

  @Post('users')
  @HttpCode(HttpStatus.CREATED)
  async createUser(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.masterAdminService.createUser(user, body);
  }

  @Patch('users/:userId/reset-password')
  async resetUserPassword(
    @CurrentUser() user: JwtPayload,
    @Param('userId') userId: string,
    @Body() body: { newPassword?: string }
  ) {
    return this.masterAdminService.resetUserPassword(user, userId, body);
  }

  @Get('modules')
  async listModules() {
    return this.masterAdminService.listModulesWithTestRuns();
  }

  @Post('modules/:key/test-runs')
  @HttpCode(HttpStatus.CREATED)
  async runModuleCheck(
    @CurrentUser() user: JwtPayload,
    @Param('key') key: string
  ) {
    return this.masterAdminService.runModuleCheck(user, key);
  }

  @Get('birthday-readiness')
  async getBirthdayReadiness() {
    return this.masterAdminService.getBirthdayReadiness();
  }

  @Get('birthday-control')
  async getBirthdayControlOverview() {
    return this.masterAdminService.getBirthdayControlOverview();
  }

  @Get('birthday-control/templates/:id/preview')
  async previewMasterBirthdayTemplate(
    @Param('id') id: string,
    @Res() res: Response
  ) {
    const rendered = await this.masterAdminService.previewMasterBirthdayTemplate(id);
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'no-store');
    res.send(rendered.pngBuffer);
  }

  @Post('birthday-control/templates')
  @HttpCode(HttpStatus.CREATED)
  async createMasterBirthdayTemplate(
    @CurrentUser() user: JwtPayload,
    @Body() body: any
  ) {
    return this.masterAdminService.createMasterBirthdayTemplate(user, body);
  }

  @Patch('birthday-control/templates/:id')
  async updateMasterBirthdayTemplate(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    return this.masterAdminService.updateMasterBirthdayTemplate(user, id, body);
  }

  @Delete('birthday-control/templates/:id')
  async deleteMasterBirthdayTemplate(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string
  ) {
    return this.masterAdminService.deleteMasterBirthdayTemplate(user, id);
  }

  @Patch('birthday-control/schools/:tenantId')
  async updateSchoolBirthdayControl(
    @CurrentUser() user: JwtPayload,
    @Param('tenantId') tenantId: string,
    @Body() body: any
  ) {
    return this.masterAdminService.updateSchoolBirthdayControl(
      tenantId,
      user,
      body
    );
  }
}

