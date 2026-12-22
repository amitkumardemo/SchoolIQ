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
import { EnquiriesService } from './enquiries.service.js';

@Controller('api/public/admissions/enquiries')
export class PublicEnquiriesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly enquiriesService: EnquiriesService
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

  @Get('school-info')
  async getSchoolInfo(@Query('tenantId') tenantId?: string) {
    const tenant = await this.resolveSchool(tenantId);
    const classes = await this.prisma.class.findMany({
      where: { tenantId: tenant.id },
      orderBy: [{ numericGrade: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true },
    });

    const branding = (tenant.systemSettings as Record<string, any>)?.branding || {};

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
    };
  }

  @Post('submit')
  @HttpCode(HttpStatus.CREATED)
  async submitPublicEnquiry(@Body() body: any) {
    const tenant = await this.resolveSchool(body?.tenantId || body?.schoolCode);
    return this.enquiriesService.create(tenant.id, {
      ...body,
      source: body?.source || 'CAMPAIGN',
    });
  }
}
