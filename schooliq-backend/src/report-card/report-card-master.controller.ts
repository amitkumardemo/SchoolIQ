import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { ExamTemplateCategory, Prisma } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ExamConfigEngineService } from './exam-config-engine.service.js';
import {
  ALL_REPORT_CARD_SUBMODULE_KEYS,
  getTenantReportCardControl,
  REPORT_CARD_SUBMODULES,
} from './report-card-access.util.js';

@Controller('api/master/report-card-control')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('PLATFORM_SUPER_ADMIN')
export class ReportCardMasterController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configEngine: ExamConfigEngineService
  ) {}

  @Get('submodules')
  listSubmodules() {
    return { submodules: REPORT_CARD_SUBMODULES };
  }

  @Get('templates')
  async listTemplates(@Query('category') category?: ExamTemplateCategory) {
    return this.configEngine.listMasterTemplates(category);
  }

  @Post('templates')
  async upsertTemplate(@Body() body: any) {
    return this.configEngine.upsertMasterTemplate(body);
  }

  @Get('schools/:tenantId')
  async getSchoolControl(@Param('tenantId') tenantId: string) {
    const [control, templates] = await Promise.all([
      getTenantReportCardControl(this.prisma, tenantId),
      this.configEngine.getTenantTemplates(tenantId),
    ]);
    return {
      tenantId,
      availableSubmodules: REPORT_CARD_SUBMODULES,
      control,
      assignedTemplates: templates,
    };
  }

  @Patch('schools/:tenantId')
  async updateSchoolControl(
    @CurrentUser() user: JwtPayload,
    @Param('tenantId') tenantId: string,
    @Body()
    body: {
      allowedSubmodules?: string[];
      allowCustomTemplates?: boolean;
      holdReportCardIfFeePending?: boolean;
      templateAssignments?: Array<{
        masterTemplateId: string;
        isEnabled: boolean;
        isDefault?: boolean;
      }>;
    }
  ) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const sys =
      tenant?.systemSettings && typeof tenant.systemSettings === 'object'
        ? { ...(tenant.systemSettings as Record<string, unknown>) }
        : {};
    const prev =
      sys.reportCardControl && typeof sys.reportCardControl === 'object'
        ? (sys.reportCardControl as Record<string, unknown>)
        : {};

    sys.reportCardControl = {
      allowedSubmodules: Array.isArray(body.allowedSubmodules)
        ? body.allowedSubmodules.filter((k) =>
            ALL_REPORT_CARD_SUBMODULE_KEYS.includes(k as any)
          )
        : prev.allowedSubmodules || [...ALL_REPORT_CARD_SUBMODULE_KEYS],
      allowCustomTemplates:
        typeof body.allowCustomTemplates === 'boolean'
          ? body.allowCustomTemplates
          : (prev.allowCustomTemplates ?? true),
      holdReportCardIfFeePending:
        typeof body.holdReportCardIfFeePending === 'boolean'
          ? body.holdReportCardIfFeePending
          : (prev.holdReportCardIfFeePending ?? false),
    };

    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { systemSettings: sys as Prisma.InputJsonValue },
    });

    if (Array.isArray(body.templateAssignments)) {
      await this.configEngine.assignTemplatesToTenant(
        tenantId,
        user.sub,
        body.templateAssignments
      );
    }

    return this.getSchoolControl(tenantId);
  }
}
