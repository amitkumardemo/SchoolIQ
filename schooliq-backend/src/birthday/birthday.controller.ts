import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { BirthdayService } from './birthday.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { resolveSchoolTenantId } from '../auth/tenant-context.util.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  assertBirthdayAnySubmodule,
  assertBirthdayModuleEnabled,
  assertBirthdaySubmoduleEnabled,
  type BirthdaySubmoduleKey,
} from './birthday-access.util.js';

const BIRTHDAY_VIEW_ROLES = [
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'TEACHER',
] as const;

const BIRTHDAY_ADMIN_ROLES = ['PRINCIPAL', 'VICE_PRINCIPAL'] as const;

@Controller('api/school/birthday')
export class BirthdayController {
  constructor(
    private readonly birthdayService: BirthdayService,
    private readonly prisma: PrismaService
  ) {}

  private async resolveAuthorizedTenant(
    user: JwtPayload,
    requiredSubmodule?: BirthdaySubmoduleKey | readonly BirthdaySubmoduleKey[]
  ): Promise<string> {
    const tenantId = resolveSchoolTenantId(user);
    if (!requiredSubmodule) {
      await assertBirthdayModuleEnabled(this.prisma, tenantId);
    } else if (Array.isArray(requiredSubmodule)) {
      await assertBirthdayAnySubmodule(this.prisma, tenantId, requiredSubmodule);
    } else {
      await assertBirthdaySubmoduleEnabled(
        this.prisma,
        tenantId,
        requiredSubmodule as BirthdaySubmoduleKey
      );
    }
    return tenantId;
  }

  @Get('dashboard')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_VIEW_ROLES)
  async dashboard(@CurrentUser() user: JwtPayload) {
    return this.birthdayService.getDashboard(
      await this.resolveAuthorizedTenant(user, 'dashboard')
    );
  }

  @Get('students')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_VIEW_ROLES)
  async listStudents(
    @CurrentUser() user: JwtPayload,
    @Query('range') range?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('className') className?: string,
    @Query('sectionName') sectionName?: string,
    @Query('templateId') templateId?: string,
    @Query('status') status?: string,
    @Query('search') search?: string
  ) {
    return this.birthdayService.listStudentBirthdays(
      await this.resolveAuthorizedTenant(user, ['students', 'dashboard']),
      {
        range,
        fromDate,
        toDate,
        className,
        sectionName,
        templateId,
        status,
        search,
      }
    );
  }

  @Get('students/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_VIEW_ROLES)
  async studentDetail(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string
  ) {
    return this.birthdayService.getStudentBirthdayDetail(
      await this.resolveAuthorizedTenant(user, ['students', 'dashboard']),
      id
    );
  }

  @Get('staff')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_VIEW_ROLES)
  async listStaff(
    @CurrentUser() user: JwtPayload,
    @Query('range') range?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('category') category?: string,
    @Query('templateId') templateId?: string,
    @Query('status') status?: string,
    @Query('search') search?: string
  ) {
    return this.birthdayService.listStaffBirthdays(
      await this.resolveAuthorizedTenant(user, ['staff', 'dashboard']),
      {
        range,
        fromDate,
        toDate,
        category,
        templateId,
        status,
        search,
      }
    );
  }

  @Patch('staff/:membershipId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_ADMIN_ROLES)
  async updateStaffBirthdayInfo(
    @CurrentUser() user: JwtPayload,
    @Param('membershipId') membershipId: string,
    @Body() body: { dateOfBirth?: string; phone?: string; staffCategory?: string }
  ) {
    return this.birthdayService.updateStaffBirthdayInfo(
      await this.resolveAuthorizedTenant(user, 'staff'),
      membershipId,
      user,
      body
    );
  }

  @Get('templates')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_VIEW_ROLES)
  async listTemplates(
    @CurrentUser() user: JwtPayload,
    @Query('scope') scope?: string
  ) {
    return this.birthdayService.listTemplates(
      await this.resolveAuthorizedTenant(user),
      scope
    );
  }

  @Post('templates')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_ADMIN_ROLES)
  async createTemplate(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.birthdayService.createTemplate(
      await this.resolveAuthorizedTenant(user, 'card-studio'),
      user,
      body
    );
  }

  @Patch('templates/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_ADMIN_ROLES)
  async updateTemplate(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    return this.birthdayService.updateTemplate(
      await this.resolveAuthorizedTenant(user, 'card-studio'),
      id,
      user,
      body
    );
  }

  @Post('templates/:id/duplicate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_ADMIN_ROLES)
  async duplicateTemplate(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string
  ) {
    return this.birthdayService.duplicateTemplate(
      await this.resolveAuthorizedTenant(user, 'card-studio'),
      id,
      user
    );
  }

  @Delete('templates/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_ADMIN_ROLES)
  async deleteTemplate(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string
  ) {
    return this.birthdayService.deleteTemplate(
      await this.resolveAuthorizedTenant(user, 'card-studio'),
      id,
      user
    );
  }

  @Post('templates/artwork')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_ADMIN_ROLES)
  async uploadArtwork(
    @CurrentUser() user: JwtPayload,
    @Body() body: { dataUrl: string; fileName?: string }
  ) {
    return this.birthdayService.uploadArtworkDataUri(
      await this.resolveAuthorizedTenant(user, 'card-studio'),
      user,
      body
    );
  }

  @Post('cards/preview')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_VIEW_ROLES)
  async previewCard(
    @CurrentUser() user: JwtPayload,
    @Body()
    body: {
      recipientType?: 'STUDENT' | 'STAFF';
      recipientId?: string;
      templateId?: string;
      customMessage?: string;
      orientation?: 'PORTRAIT' | 'LANDSCAPE';
      showLogo?: boolean;
      showPhoto?: boolean;
      showMessage?: boolean;
      showMeta?: boolean;
      format?: 'SVG' | 'PNG';
    }
  ) {
    const rendered = await this.birthdayService.renderPreviewCard(
      await this.resolveAuthorizedTenant(user),
      body
    );
    return {
      success: true,
      width: rendered.width,
      height: rendered.height,
      recipientName: rendered.recipientName,
      templateName: rendered.template?.name || '',
      orientation: body.orientation || rendered.template?.orientation || 'PORTRAIT',
      svg: 'svg' in rendered ? rendered.svg : undefined,
      pngBase64: 'pngBase64' in rendered ? rendered.pngBase64 : undefined,
    };
  }

  @Post('cards/download')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_VIEW_ROLES)
  async downloadCard(
    @CurrentUser() user: JwtPayload,
    @Body()
    body: {
      recipientType?: 'STUDENT' | 'STAFF';
      recipientId?: string;
      templateId?: string;
      customMessage?: string;
      orientation?: 'PORTRAIT' | 'LANDSCAPE';
      showLogo?: boolean;
      showPhoto?: boolean;
      showMessage?: boolean;
      showMeta?: boolean;
    },
    @Res() res: Response
  ) {
    const rendered = await this.birthdayService.renderPreviewCard(
      await this.resolveAuthorizedTenant(user),
      { ...body, format: 'PNG' }
    );
    const buf = 'pngBuffer' in rendered && rendered.pngBuffer ? rendered.pngBuffer : Buffer.alloc(0);
    const safeName = (rendered.recipientName || 'birthday-card')
      .replace(/[^A-Za-z0-9_-]+/g, '_')
      .slice(0, 40);
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}_BirthdayCard.png"`);
    res.send(buf);
  }

  @Get('assignments')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_VIEW_ROLES)
  async getAssignments(@CurrentUser() user: JwtPayload) {
    return this.birthdayService.getAssignmentsOverview(
      await this.resolveAuthorizedTenant(user, 'template-assignment')
    );
  }

  @Post('assignments')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_ADMIN_ROLES)
  async saveAssignments(
    @CurrentUser() user: JwtPayload,
    @Body()
    body: {
      templateId: string;
      recipientScope: 'STUDENT' | 'STAFF';
      classNames?: string[];
      staffCategories?: string[];
      forceReplace?: boolean;
    }
  ) {
    return this.birthdayService.saveTemplateAssignments(
      await this.resolveAuthorizedTenant(user, 'template-assignment'),
      user,
      body
    );
  }

  @Post('overrides')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_ADMIN_ROLES)
  async saveOverride(
    @CurrentUser() user: JwtPayload,
    @Body()
    body: {
      recipientType: 'STUDENT' | 'STAFF';
      recipientId: string;
      templateId?: string | null;
      customMessage?: string | null;
    }
  ) {
    return this.birthdayService.saveIndividualOverride(
      await this.resolveAuthorizedTenant(user, [
        'template-assignment',
        'students',
        'staff',
      ]),
      user,
      body
    );
  }

  @Get('messages')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_VIEW_ROLES)
  async listMessages(@CurrentUser() user: JwtPayload) {
    return this.birthdayService.listMessages(
      await this.resolveAuthorizedTenant(user)
    );
  }

  @Post('messages')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_ADMIN_ROLES)
  async saveMessage(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.birthdayService.saveMessageTemplate(
      await this.resolveAuthorizedTenant(user, 'messages'),
      user,
      body
    );
  }

  @Delete('messages/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_ADMIN_ROLES)
  async deleteMessage(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string
  ) {
    return this.birthdayService.deleteMessageTemplate(
      await this.resolveAuthorizedTenant(user, 'messages'),
      id,
      user
    );
  }

  @Get('settings')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_VIEW_ROLES)
  async getSettings(@CurrentUser() user: JwtPayload) {
    return this.birthdayService.getSettings(
      await this.resolveAuthorizedTenant(user, [
        'settings',
        'credentials',
        'scheduler',
        'dashboard',
      ])
    );
  }

  @Patch('settings')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_ADMIN_ROLES)
  async updateSettings(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.birthdayService.updateSettings(
      await this.resolveAuthorizedTenant(user, [
        'settings',
        'credentials',
        'scheduler',
      ]),
      user,
      body
    );
  }

  @Post('credentials/test')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_ADMIN_ROLES)
  async testCredentials(
    @CurrentUser() user: JwtPayload,
    @Body() body: { channel?: string; testMobile: string; includeSampleCard?: boolean }
  ) {
    return this.birthdayService.testCredentialsConnection(
      await this.resolveAuthorizedTenant(user, ['credentials', 'settings']),
      user,
      body
    );
  }

  @Get('scheduler')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_VIEW_ROLES)
  async schedulerOverview(@CurrentUser() user: JwtPayload) {
    return this.birthdayService.getSchedulerOverview(
      await this.resolveAuthorizedTenant(user, 'scheduler')
    );
  }

  @Post('scheduler/prepare')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_ADMIN_ROLES)
  async triggerPreparation(@CurrentUser() user: JwtPayload) {
    return this.birthdayService.runPreparationForTomorrow(
      await this.resolveAuthorizedTenant(user, 'scheduler')
    );
  }

  @Post('scheduler/run-now')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_ADMIN_ROLES)
  async triggerDailyNow(@CurrentUser() user: JwtPayload) {
    return this.birthdayService.runDailySendForToday(
      await this.resolveAuthorizedTenant(user, 'scheduler'),
      {
        isManualTrigger: true,
        actor: user,
      }
    );
  }

  @Post('send')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_VIEW_ROLES)
  async sendManualOrTest(
    @CurrentUser() user: JwtPayload,
    @Body()
    body: {
      recipientType: 'STUDENT' | 'STAFF';
      recipientId: string;
      templateId?: string;
      customMessage?: string;
      channel?: string;
      isTest?: boolean;
      testMobile?: string;
      forceResend?: boolean;
    }
  ) {
    return this.birthdayService.sendManualOrTestWish(
      await this.resolveAuthorizedTenant(user, [
        'dashboard',
        'students',
        'staff',
        'card-studio',
        'scheduler',
      ]),
      user,
      body
    );
  }

  @Get('history')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_VIEW_ROLES)
  async listHistory(
    @CurrentUser() user: JwtPayload,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('recipientType') recipientType?: string,
    @Query('templateId') templateId?: string,
    @Query('channel') channel?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string
  ) {
    return this.birthdayService.listDeliveryHistory(
      await this.resolveAuthorizedTenant(user, ['history', 'dashboard']),
      {
        fromDate,
        toDate,
        recipientType,
        templateId,
        channel,
        status,
        search,
        page,
        limit,
      }
    );
  }

  @Post('history/:id/retry')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...BIRTHDAY_ADMIN_ROLES)
  async retryHistory(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string
  ) {
    return this.birthdayService.retryHistoryItem(
      await this.resolveAuthorizedTenant(user, 'history'),
      id,
      user
    );
  }

  @Post('webhook/delivery')
  async deliveryWebhook(
    @Body() body: { providerMessageId?: string; status?: string; errorMessage?: string }
  ) {
    return this.birthdayService.handleProviderDeliveryWebhook(body);
  }
}
