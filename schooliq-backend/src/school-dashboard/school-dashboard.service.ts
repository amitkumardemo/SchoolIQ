import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

function resolveActivityHref(
  action: string,
  resource: string,
  details?: unknown
): string {
  const act = String(action || '').toUpperCase();
  const res = String(resource || '').toLowerCase();
  const det =
    details && typeof details === 'object' && !Array.isArray(details)
      ? (details as Record<string, unknown>)
      : {};
  const examId = typeof det.examId === 'string' ? det.examId.trim() : '';

  if (act.includes('OMR_SCAN') || res === 'omrscanjob' || res === 'omrscanpage') {
    return examId
      ? `/examination/omr-scanner?examId=${encodeURIComponent(examId)}`
      : '/examination/omr-scanner';
  }
  if (act.includes('OMR_BATCH') || act.includes('OMR_SHEET') || res === 'omrsheet' || res === 'omrgenerationjob') {
    return '/examination/omr-generator';
  }
  if (act.includes('OMR_DUTY') || res.includes('duty')) {
    return '/examination/omr-duties';
  }
  if (act.includes('EVALUATION') || act.includes('RESULT') || res.includes('evaluation') || res.includes('result')) {
    return '/examination/evaluation';
  }
  if (act.includes('EXAM') || res === 'exam' || res === 'studentexam') {
    return '/examination/examinations';
  }
  if (act.includes('ATTENDANCE') || res.includes('attendance')) {
    return '/attendance';
  }
  if (act.includes('ENQUIRY') || res === 'enquiry') {
    return '/admissions/enquiries';
  }
  if (act.includes('APPLICATION') || res.includes('application')) {
    return '/admissions/applications';
  }
  if (act.includes('STUDENT') || res === 'student') {
    return '/academics/students';
  }
  if (act.includes('SETTINGS') || res === 'tenant') {
    return '/settings/school-profile';
  }
  if (act.includes('LOGIN') || act.includes('LOGOUT') || res === 'session') {
    return '/settings/user-management';
  }
  return '/';
}

@Injectable()
export class SchoolDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(tenantId: string) {
    // Use IST (Asia/Kolkata) calendar day so midnight IST matches school local date
    const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
    const istToday = new Date(
      Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate())
    );
    const utcToday = new Date();
    utcToday.setUTCHours(0, 0, 0, 0);

    const [
      totalStudents,
      totalTeachers,
      newEnquiries,
      applicationsCount,
      istAttendanceRows,
      recentEnquiries,
      recentApps,
      recentAuditLogs,
    ] = await Promise.all([
      this.prisma.student.count({ where: { tenantId, recordType: 'REGULAR' } }),
      this.prisma.tenantMembership.count({
        where: {
          tenantId,
          isActive: true,
          role: { in: ['TEACHER', 'PRINCIPAL', 'VICE_PRINCIPAL'] },
        },
      }),
      this.prisma.enquiry.count({ where: { tenantId } }),
      this.prisma.admissionApplication.count({ where: { tenantId } }),
      this.prisma.dailyAttendance.findMany({
        where: {
          tenantId,
          date: istToday,
        },
        select: { status: true },
      }),
      this.prisma.enquiry.findMany({
        where: { tenantId },
        select: { createdAt: true },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.admissionApplication.findMany({
        where: { tenantId },
        select: { createdAt: true },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.auditLog.findMany({
        where: { tenantId },
        take: 10,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          action: true,
          resource: true,
          details: true,
          createdAt: true,
          user: { select: { name: true, email: true } },
        },
      }),
    ]);

    const todayAttendanceRows =
      istAttendanceRows.length > 0 || istToday.getTime() === utcToday.getTime()
        ? istAttendanceRows
        : await this.prisma.dailyAttendance.findMany({
            where: { tenantId, date: utcToday },
            select: { status: true },
          });

    const totalAttendanceToday = todayAttendanceRows.length;
    const presentToday = todayAttendanceRows.filter(
      (r) => r.status === 'PRESENT' || r.status === 'LATE'
    ).length;
    const todayAttendancePercent =
      totalAttendanceToday > 0
        ? Math.round((presentToday / totalAttendanceToday) * 100)
        : null;

    // Group recent enquiries and applications by calendar month for real admission trend
    const trendMap = new Map<string, { enquiries: number; admissions: number }>();
    for (const enq of recentEnquiries) {
      const label = enq.createdAt.toLocaleDateString('en-IN', {
        month: 'short',
        year: '2-digit',
        timeZone: 'UTC',
      });
      const prev = trendMap.get(label) || { enquiries: 0, admissions: 0 };
      prev.enquiries += 1;
      trendMap.set(label, prev);
    }
    for (const app of recentApps) {
      const label = app.createdAt.toLocaleDateString('en-IN', {
        month: 'short',
        year: '2-digit',
        timeZone: 'UTC',
      });
      const prev = trendMap.get(label) || { enquiries: 0, admissions: 0 };
      prev.admissions += 1;
      trendMap.set(label, prev);
    }

    const admissionTrend = Array.from(trendMap.entries()).map(
      ([month, counts]) => ({
        month,
        enquiries: counts.enquiries,
        admissions: counts.admissions,
      })
    );

    const recentActivities = recentAuditLogs.map((log) => ({
      id: log.id,
      action: log.action,
      resource: log.resource,
      actorName: log.user?.name || 'System',
      details: log.details ?? null,
      href: resolveActivityHref(log.action, log.resource, log.details),
      title: log.action.replace(/_/g, ' '),
      description: `${log.user?.name || 'System'} · ${log.resource}`,
      timestamp: log.createdAt.toISOString(),
      timeAgo: log.createdAt.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }),
      category: 'academic' as const,
    }));

    return {
      success: true,
      tenantId,
      kpis: {
        totalStudents,
        totalTeachers,
        newEnquiries,
        applicationsCount,
        todayAttendancePercent,
        hasAttendanceRecordsToday: totalAttendanceToday > 0,
        feeCollectionMtdInr: null,
        pendingDuesInr: null,
        hasFinanceLedger: false,
      },
      admissionTrend,
      feeCollectionData: [],
      busFleet: [],
      upcomingPtms: [],
      recentActivities,
    };
  }
}

