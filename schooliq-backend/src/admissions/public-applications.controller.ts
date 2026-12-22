import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Post,
  Query,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { ApplicationsService } from './applications.service.js';

@Controller('api/public/admissions/applications')
export class PublicApplicationsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly applicationsService: ApplicationsService
  ) {}

  private async resolveSchool(identifier?: string) {
    const clean = String(identifier || '').trim();
    if (!clean) {
      throw new BadRequestException('School identifier is required.');
    }
    const tenant = await this.prisma.tenant.findFirst({
      where: {
        OR: [{ id: clean }, { schoolCode: clean.toUpperCase() }],
      },
      select: {
        id: true,
        name: true,
        schoolCode: true,
        logoUrl: true,
        contactPhone: true,
        contactEmail: true,
        campusAddress: true,
        city: true,
        state: true,
        systemSettings: true,
      },
    });
    if (!tenant) {
      throw new NotFoundException('School not found.');
    }
    return tenant;
  }

  @Get('form-meta')
  async getFormMeta(@Query('tenantId') tenantId?: string) {
    const tenant = await this.resolveSchool(tenantId);
    const [classes, sessions] = await Promise.all([
      this.prisma.class.findMany({
        where: { tenantId: tenant.id },
        orderBy: [{ numericGrade: 'asc' }, { name: 'asc' }],
        select: { id: true, name: true },
      }),
      this.prisma.academicSession.findMany({
        where: { tenantId: tenant.id },
        orderBy: [{ isCurrent: 'desc' }, { startDate: 'desc' }],
        select: { id: true, name: true, isCurrent: true },
      }),
    ]);

    const sys = (tenant.systemSettings as Record<string, any>) || {};
    const branding = sys.branding || {};
    const transport = sys.transportErp || {};

    return {
      success: true,
      school: {
        id: tenant.id,
        name: tenant.name,
        code: tenant.schoolCode,
        logoUrl: branding.logoUrl || tenant.logoUrl || '',
        phone: tenant.contactPhone || '',
        email: tenant.contactEmail || '',
        address: [tenant.campusAddress, tenant.city, tenant.state].filter(Boolean).join(', '),
      },
      classes: classes.map((c) => c.name),
      sessions,
      routes: Array.isArray(transport.routes) ? transport.routes : [],
      pickupPoints: Array.isArray(transport.pickupPoints) ? transport.pickupPoints : [],
      routePickupPoints: Array.isArray(transport.routePickupPoints)
        ? transport.routePickupPoints
        : [],
    };
  }

  @Post('submit')
  @HttpCode(HttpStatus.CREATED)
  async submitPublicApplication(@Body() body: any) {
    const tenant = await this.resolveSchool(body?.tenantId || body?.schoolCode);
    return this.applicationsService.create(
      tenant.id,
      {
        ...body,
        status: 'SUBMITTED',
      },
      'Online Admission Portal'
    );
  }
}
