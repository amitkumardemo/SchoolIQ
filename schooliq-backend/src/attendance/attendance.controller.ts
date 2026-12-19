import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { JwtPayload } from '../auth/jwt.util.js';

function getTenantId(user: JwtPayload, fallback?: string): string {
  const tid = (user?.tenantId || fallback || '').trim();
  if (!tid) throw new BadRequestException('School tenantId is required.');
  return tid;
}
import { AttendanceService } from './attendance.service.js';

const ATTENDANCE_ROLES = [
  'PRINCIPAL',
  'SCHOOL_ADMIN',
  'ADMIN',
  'ACADEMIC_COORDINATOR',
  'EXAM_COORDINATOR',
  'TEACHER',
  'MASTER_ADMIN',
];

const ATTENDANCE_ADMIN_ROLES = [
  'PRINCIPAL',
  'SCHOOL_ADMIN',
  'ADMIN',
  'MASTER_ADMIN',
];

@Controller('attendance')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  // ---------------------------------------------------------------------
  // Classes / roster / roll-call
  // ---------------------------------------------------------------------

  @Get('classes')
  @Roles(...ATTENDANCE_ROLES)
  async getClasses(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.getClassesAndSections(tenantId);
  }

  @Get('roster')
  @Roles(...ATTENDANCE_ROLES)
  async getRoster(
    @CurrentUser() user: JwtPayload,
    @Query('sectionId') sectionId: string,
    @Query('date') date?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.getRoster(tenantId, sectionId, date);
  }

  @Post('mark')
  @Roles(...ATTENDANCE_ROLES)
  async markAttendance(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = getTenantId(user, body?.tenantId);
    return this.attendanceService.markBulkAttendance(tenantId, user, body);
  }

  @Get('summary')
  @Roles(...ATTENDANCE_ROLES)
  async getSummary(
    @CurrentUser() user: JwtPayload,
    @Query('date') date?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.getSummary(tenantId, date);
  }

  // ---------------------------------------------------------------------
  // Dashboard
  // ---------------------------------------------------------------------

  @Get('dashboard')
  @Roles(...ATTENDANCE_ROLES)
  async getDashboard(
    @CurrentUser() user: JwtPayload,
    @Query('date') date?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.getDashboard(tenantId, date);
  }

  // ---------------------------------------------------------------------
  // Student attendance listing / history
  // ---------------------------------------------------------------------

  @Get('students')
  @Roles(...ATTENDANCE_ROLES)
  async listStudents(
    @CurrentUser() user: JwtPayload,
    @Query('date') date?: string,
    @Query('sectionId') sectionId?: string,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.listStudentAttendance(tenantId, {
      date,
      sectionId,
      search,
      status,
    });
  }

  @Get('student/:studentId')
  @Roles(...ATTENDANCE_ROLES)
  async getStudentHistory(
    @CurrentUser() user: JwtPayload,
    @Param('studentId') studentId: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.getStudentHistory(tenantId, studentId);
  }

  // ---------------------------------------------------------------------
  // Monthly register
  // ---------------------------------------------------------------------

  @Get('register')
  @Roles(...ATTENDANCE_ROLES)
  async getRegister(
    @CurrentUser() user: JwtPayload,
    @Query('month') month?: string,
    @Query('sectionId') sectionId?: string,
    @Query('type') type?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.getRegister(tenantId, {
      month,
      sectionId,
      type,
    });
  }

  // ---------------------------------------------------------------------
  // Staff attendance
  // ---------------------------------------------------------------------

  @Get('staff')
  @Roles(...ATTENDANCE_ROLES)
  async listStaff(
    @CurrentUser() user: JwtPayload,
    @Query('date') date?: string,
    @Query('department') department?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.listStaffAttendance(tenantId, {
      date,
      department,
      status,
      search,
    });
  }

  @Get('staff/me')
  @Roles(...ATTENDANCE_ROLES)
  async getMyStaffAttendance(
    @CurrentUser() user: JwtPayload,
    @Query('month') month?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.getMyStaffAttendance(tenantId, user, month);
  }

  @Get('staff/report')
  @Roles(...ATTENDANCE_ROLES)
  async getStaffMonthlyReport(
    @CurrentUser() user: JwtPayload,
    @Query('month') month?: string,
    @Query('role') role?: string,
    @Query('department') department?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.getStaffMonthlyReport(tenantId, {
      month,
      role,
      department,
    });
  }

  @Get('staff/payroll')
  @Roles(...ATTENDANCE_ADMIN_ROLES, 'FEE_ACCOUNTANT')
  async getStaffPayroll(
    @CurrentUser() user: JwtPayload,
    @Query('month') month?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.getStaffPayroll(tenantId, month);
  }

  @Get('staff/payroll/me')
  @Roles(...ATTENDANCE_ROLES)
  async getMyStaffPayroll(
    @CurrentUser() user: JwtPayload,
    @Query('month') month?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.getMyStaffPayroll(tenantId, user, month);
  }

  @Get('staff/payroll/history')
  @Roles(...ATTENDANCE_ADMIN_ROLES, 'FEE_ACCOUNTANT')
  async getStaffPayrollHistory(
    @CurrentUser() user: JwtPayload,
    @Query('membershipId') membershipId: string,
    @Query('months') months?: string,
    @Query('endMonth') endMonth?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.getStaffPayrollHistory(
      tenantId,
      membershipId,
      months ? Number(months) : 5,
      endMonth
    );
  }

  @Get('staff/payroll/me/history')
  @Roles(...ATTENDANCE_ROLES)
  async getMyStaffPayrollHistory(
    @CurrentUser() user: JwtPayload,
    @Query('months') months?: string,
    @Query('endMonth') endMonth?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.getMyStaffPayrollHistory(
      tenantId,
      user,
      months ? Number(months) : 5,
      endMonth
    );
  }

  @Post('staff/payroll/pay')
  @Roles(...ATTENDANCE_ADMIN_ROLES, 'FEE_ACCOUNTANT')
  async toggleStaffPayrollPaid(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = getTenantId(user, body?.tenantId);
    return this.attendanceService.toggleStaffPayrollPaid(tenantId, user, body);
  }

  @Get('staff/advance-salary')
  @Roles(...ATTENDANCE_ADMIN_ROLES, 'FEE_ACCOUNTANT')
  async listAdvanceSalaries(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.listAdvanceSalaries(tenantId);
  }

  @Post('staff/advance-salary')
  @Roles(...ATTENDANCE_ADMIN_ROLES, 'FEE_ACCOUNTANT')
  async createAdvanceSalary(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = getTenantId(user, body?.tenantId);
    return this.attendanceService.createAdvanceSalary(tenantId, user, body);
  }

  @Patch('staff/advance-salary/:id')
  @Roles(...ATTENDANCE_ADMIN_ROLES, 'FEE_ACCOUNTANT')
  async updateAdvanceSalary(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = getTenantId(user, body?.tenantId);
    return this.attendanceService.updateAdvanceSalary(tenantId, id, body);
  }

  @Delete('staff/advance-salary/:id')
  @Roles(...ATTENDANCE_ADMIN_ROLES, 'FEE_ACCOUNTANT')
  async deleteAdvanceSalary(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.deleteAdvanceSalary(tenantId, id);
  }

  @Get('staff/leaves')
  @Roles(...ATTENDANCE_ROLES)
  async listStaffLeaves(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.listStaffLeaves(tenantId);
  }

  @Post('staff/leaves')
  @Roles(...ATTENDANCE_ROLES)
  async createStaffLeave(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = getTenantId(user, body?.tenantId);
    return this.attendanceService.createStaffLeave(tenantId, user, body);
  }

  @Patch('staff/leaves/:id/review')
  @Roles(...ATTENDANCE_ADMIN_ROLES)
  async reviewStaffLeave(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = getTenantId(user, body?.tenantId);
    return this.attendanceService.reviewStaffLeave(tenantId, id, user, body);
  }

  @Delete('staff/leaves/:id')
  @Roles(...ATTENDANCE_ROLES)
  async deleteStaffLeave(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.deleteStaffLeave(tenantId, id);
  }

  @Get('staff/timetable')
  @Roles(...ATTENDANCE_ROLES)
  async getStaffTimetable(
    @CurrentUser() user: JwtPayload,
    @Query('membershipId') membershipId?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.getStaffTimetable(tenantId, membershipId);
  }

  @Post('staff/timetable')
  @Roles(...ATTENDANCE_ADMIN_ROLES)
  async upsertStaffTimetableSlot(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = getTenantId(user, body?.tenantId);
    return this.attendanceService.upsertStaffTimetableSlot(tenantId, body);
  }

  @Delete('staff/timetable/:id')
  @Roles(...ATTENDANCE_ADMIN_ROLES)
  async deleteStaffTimetableSlot(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.deleteStaffTimetableSlot(tenantId, id);
  }

  @Get('staff/documents')
  @Roles(...ATTENDANCE_ROLES)
  async listStaffDocuments(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.listStaffDocuments(tenantId);
  }

  @Post('staff/documents')
  @Roles(...ATTENDANCE_ROLES)
  async createStaffDocument(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = getTenantId(user, body?.tenantId);
    return this.attendanceService.createStaffDocument(tenantId, user, body);
  }

  @Patch('staff/documents/:id/status')
  @Roles(...ATTENDANCE_ADMIN_ROLES)
  async updateStaffDocumentStatus(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = getTenantId(user, body?.tenantId);
    return this.attendanceService.updateStaffDocumentStatus(tenantId, id, body);
  }

  @Delete('staff/documents/:id')
  @Roles(...ATTENDANCE_ADMIN_ROLES)
  async deleteStaffDocument(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.deleteStaffDocument(tenantId, id);
  }

  @Get('staff/performance')
  @Roles(...ATTENDANCE_ROLES)
  async listStaffPerformance(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.listStaffPerformance(tenantId, user);
  }

  @Post('staff/performance')
  @Roles(...ATTENDANCE_ADMIN_ROLES)
  async createStaffPerformance(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = getTenantId(user, body?.tenantId);
    return this.attendanceService.createStaffPerformance(tenantId, user, body);
  }

  @Delete('staff/performance/:id')
  @Roles(...ATTENDANCE_ADMIN_ROLES)
  async deleteStaffPerformance(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.deleteStaffPerformance(tenantId, id);
  }

  @Post('staff/mark')
  @Roles(...ATTENDANCE_ROLES)
  async markStaff(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = getTenantId(user, body?.tenantId);
    return this.attendanceService.markStaffBulk(tenantId, user, body);
  }

  // ---------------------------------------------------------------------
  // Leaves
  // ---------------------------------------------------------------------

  @Get('leaves')
  @Roles(...ATTENDANCE_ROLES)
  async listLeaves(
    @CurrentUser() user: JwtPayload,
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Query('studentId') studentId?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.listLeaves(tenantId, {
      status,
      search,
      studentId,
    });
  }

  @Post('leaves')
  @Roles(...ATTENDANCE_ROLES)
  async createLeave(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = getTenantId(user, body?.tenantId);
    return this.attendanceService.createLeave(tenantId, user, body);
  }

  @Patch('leaves/:id/review')
  @Roles(...ATTENDANCE_ROLES)
  async reviewLeave(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = getTenantId(user, body?.tenantId);
    return this.attendanceService.reviewLeave(tenantId, id, user, body);
  }

  @Delete('leaves/:id')
  @Roles(...ATTENDANCE_ROLES)
  async cancelLeave(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.cancelLeave(tenantId, id, user);
  }

  // ---------------------------------------------------------------------
  // Corrections
  // ---------------------------------------------------------------------

  @Get('corrections')
  @Roles(...ATTENDANCE_ROLES)
  async listCorrections(
    @CurrentUser() user: JwtPayload,
    @Query('status') status?: string,
    @Query('target') target?: string,
    @Query('search') search?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.listCorrections(tenantId, {
      status,
      target,
      search,
    });
  }

  @Post('corrections')
  @Roles(...ATTENDANCE_ROLES)
  async createCorrection(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = getTenantId(user, body?.tenantId);
    return this.attendanceService.createCorrection(tenantId, user, body);
  }

  @Patch('corrections/:id/review')
  @Roles(...ATTENDANCE_ROLES)
  async reviewCorrection(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: any
  ) {
    const tenantId = getTenantId(user, body?.tenantId);
    return this.attendanceService.reviewCorrection(tenantId, id, user, body);
  }

  // ---------------------------------------------------------------------
  // Compliance alerts
  // ---------------------------------------------------------------------

  @Get('alerts')
  @Roles(...ATTENDANCE_ROLES)
  async getAlerts(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.getAlerts(tenantId);
  }

  @Post('alerts/:alertKey/ack')
  @Roles(...ATTENDANCE_ROLES)
  async acknowledgeAlert(
    @CurrentUser() user: JwtPayload,
    @Param('alertKey') alertKey: string,
    @Body() body: any
  ) {
    const tenantId = getTenantId(user, body?.tenantId);
    return this.attendanceService.acknowledgeAlert(tenantId, alertKey, user);
  }

  @Post('alerts/notify')
  @Roles(...ATTENDANCE_ROLES)
  async notifyGuardian(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = getTenantId(user, body?.tenantId);
    return this.attendanceService.notifyGuardian(tenantId, user, body);
  }

  // ---------------------------------------------------------------------
  // Calendar / holidays
  // ---------------------------------------------------------------------

  @Get('calendar')
  @Roles(...ATTENDANCE_ROLES)
  async getCalendar(
    @CurrentUser() user: JwtPayload,
    @Query('month') month?: string,
    @Query('scope') scope?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.getCalendar(tenantId, { month, scope });
  }

  @Post('holidays')
  @Roles(...ATTENDANCE_ADMIN_ROLES)
  async addHoliday(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = getTenantId(user, body?.tenantId);
    return this.attendanceService.addHoliday(tenantId, body, user);
  }

  @Delete('holidays/:id')
  @Roles(...ATTENDANCE_ADMIN_ROLES)
  async deleteHoliday(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.deleteHoliday(tenantId, id);
  }

  // ---------------------------------------------------------------------
  // Settings / policy
  // ---------------------------------------------------------------------

  @Get('settings')
  @Roles(...ATTENDANCE_ROLES)
  async getSettings(
    @CurrentUser() user: JwtPayload,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.getSettings(tenantId);
  }

  @Put('settings')
  @Roles(...ATTENDANCE_ADMIN_ROLES)
  async updateSettings(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = getTenantId(user, body?.tenantId);
    return this.attendanceService.updateSettings(tenantId, body);
  }

  // ---------------------------------------------------------------------
  // Reports
  // ---------------------------------------------------------------------

  @Get('reports')
  @Roles(...ATTENDANCE_ROLES)
  async getReport(
    @CurrentUser() user: JwtPayload,
    @Query('type') type?: string,
    @Query('date') date?: string,
    @Query('month') month?: string,
    @Query('sectionId') sectionId?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.getReport(tenantId, {
      type,
      date,
      month,
      sectionId,
    });
  }

  @Get('reports/export')
  @Roles(...ATTENDANCE_ROLES)
  async exportReport(
    @CurrentUser() user: JwtPayload,
    @Res() res: Response,
    @Query('type') type?: string,
    @Query('date') date?: string,
    @Query('month') month?: string,
    @Query('sectionId') sectionId?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    const { filename, csv } = await this.attendanceService.exportReportCsv(
      tenantId,
      { type, date, month, sectionId }
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename}"`
    );
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(csv);
  }

  // ---------------------------------------------------------------------
  // Kiosk / hardware punch ingestion
  // ---------------------------------------------------------------------

  @Get('kiosk/students')
  @Roles(...ATTENDANCE_ROLES)
  async getKioskStudents(
    @CurrentUser() user: JwtPayload,
    @Query('search') search?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.getKioskStudents(tenantId, { search });
  }

  @Get('kiosk/logs')
  @Roles(...ATTENDANCE_ROLES)
  async getKioskLogs(
    @CurrentUser() user: JwtPayload,
    @Query('date') date?: string,
    @Query('tenantId') queryTenantId?: string
  ) {
    const tenantId = getTenantId(user, queryTenantId);
    return this.attendanceService.getKioskLogs(tenantId, date);
  }

  @Post('kiosk/punch')
  @Roles(...ATTENDANCE_ROLES)
  async kioskPunch(@CurrentUser() user: JwtPayload, @Body() body: any) {
    const tenantId = getTenantId(user, body?.tenantId);
    return this.attendanceService.kioskPunch(tenantId, user, body);
  }
}
