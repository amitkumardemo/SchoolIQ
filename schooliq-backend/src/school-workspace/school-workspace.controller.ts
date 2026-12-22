import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { SchoolWorkspaceService } from './school-workspace.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { resolveSchoolTenantId } from '../auth/tenant-context.util.js';

const ALL_STAFF_ROLES = [
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'TEACHER',
  'FEE_ACCOUNTANT',
  'TRANSPORT_MANAGER',
  'DRIVER',
  'LIBRARIAN',
  'GATE_OPERATOR',
] as const;

const ADMIN_OR_COMM = ['PRINCIPAL', 'VICE_PRINCIPAL', 'TEACHER', 'TRANSPORT_MANAGER'] as const;
const ADMIN_OR_LIBRARIAN = ['PRINCIPAL', 'VICE_PRINCIPAL', 'LIBRARIAN', 'GATE_OPERATOR'] as const;

@Controller('api/school')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SchoolWorkspaceController {
  constructor(private readonly workspaceService: SchoolWorkspaceService) {}

  // ---- COMMUNICATION ----
  @Get('communication/bootstrap')
  @Roles(...ALL_STAFF_ROLES, 'STUDENT', 'PARENT')
  async getCommunicationBootstrap(@CurrentUser() user: JwtPayload) {
    return this.workspaceService.getCommunicationBootstrap(resolveSchoolTenantId(user));
  }

  @Post('communication/notices')
  @Roles(...ADMIN_OR_COMM)
  async saveNotice(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.workspaceService.saveNotice(resolveSchoolTenantId(user, body?.tenantId), user.name, body);
  }

  @Delete('communication/notices/:id')
  @Roles(...ADMIN_OR_COMM)
  async deleteNotice(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.workspaceService.deleteNotice(resolveSchoolTenantId(user), id);
  }

  @Post('communication/ptms')
  @Roles(...ADMIN_OR_COMM)
  async savePtm(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.workspaceService.savePtm(resolveSchoolTenantId(user, body?.tenantId), body);
  }

  @Delete('communication/ptms/:id')
  @Roles(...ADMIN_OR_COMM)
  async deletePtm(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.workspaceService.deletePtm(resolveSchoolTenantId(user), id);
  }

  // ---- OPERATIONS & LIBRARY ----
  @Get('operations/bootstrap')
  @Roles(...ALL_STAFF_ROLES)
  async getOperationsBootstrap(@CurrentUser() user: JwtPayload) {
    return this.workspaceService.getOperationsBootstrap(resolveSchoolTenantId(user));
  }

  @Post('operations/books')
  @Roles(...ADMIN_OR_LIBRARIAN)
  async saveBook(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.workspaceService.saveBook(resolveSchoolTenantId(user, body?.tenantId), body);
  }

  @Delete('operations/books/:id')
  @Roles(...ADMIN_OR_LIBRARIAN)
  async deleteBook(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.workspaceService.deleteBook(resolveSchoolTenantId(user), id);
  }

  @Post('operations/issues')
  @Roles(...ADMIN_OR_LIBRARIAN)
  async issueBook(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.workspaceService.issueBook(resolveSchoolTenantId(user, body?.tenantId), body);
  }

  @Patch('operations/issues/:id/return')
  @Roles(...ADMIN_OR_LIBRARIAN)
  async returnBook(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.workspaceService.returnBook(resolveSchoolTenantId(user), id);
  }

  @Post('operations/inventory')
  @Roles(...ADMIN_OR_LIBRARIAN)
  async saveInventoryItem(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.workspaceService.saveInventoryItem(resolveSchoolTenantId(user, body?.tenantId), body);
  }

  @Delete('operations/inventory/:id')
  @Roles(...ADMIN_OR_LIBRARIAN)
  async deleteInventoryItem(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.workspaceService.deleteInventoryItem(resolveSchoolTenantId(user), id);
  }

  // ---- GATEPASS (ENTRY & EXIT) ----
  @Get('operations/gate-passes')
  @Roles(...ALL_STAFF_ROLES)
  async getGatePasses(@CurrentUser() user: JwtPayload) {
    return this.workspaceService.getGatePasses(resolveSchoolTenantId(user));
  }

  @Post('operations/gate-passes')
  @Roles(...ADMIN_OR_LIBRARIAN, 'TEACHER')
  async createGatePass(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.workspaceService.createGatePass(resolveSchoolTenantId(user, body?.tenantId), user.name, body);
  }

  @Patch('operations/gate-passes/:id/exit')
  @Roles(...ADMIN_OR_LIBRARIAN, 'TEACHER')
  async markGatePassExit(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.workspaceService.markGatePassExit(resolveSchoolTenantId(user), id);
  }

  @Delete('operations/gate-passes/:id')
  @Roles(...ADMIN_OR_LIBRARIAN)
  async deleteGatePass(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.workspaceService.deleteGatePass(resolveSchoolTenantId(user), id);
  }

  // ---- AI INTELLIGENCE ----
  @Get('ai/insights')
  @Roles(...ALL_STAFF_ROLES)
  async getAiInsights(@CurrentUser() user: JwtPayload) {
    return this.workspaceService.getAiInsights(resolveSchoolTenantId(user));
  }

  @Post('ai/ask')
  @Roles(...ALL_STAFF_ROLES)
  async askAiAssistant(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.workspaceService.askAiAssistant(resolveSchoolTenantId(user, body?.tenantId), body?.prompt);
  }
}
