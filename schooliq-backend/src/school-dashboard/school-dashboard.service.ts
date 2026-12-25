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

  if (act.includes('GATE') || res.includes('gatepass') || res.includes('gateexit')) {
    return '/gatepass';
  }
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
  if (act.includes('APPLICATION') || res === 'application') {
    return '/admissions/applications';
  }
  if (act.includes('STUDENT') || res === 'student') {
    return '/students';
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
    const now = new Date();
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    const istNow = new Date(now.getTime() + istOffsetMs);
    const istDateStr = istNow.toISOString().slice(0, 10);
    const istToday = new Date(
      Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate())
    );
    const istDayStartUtc = new Date(istToday.getTime() - istOffsetMs);
    const istDayEndUtc = new Date(istDayStartUtc.getTime() + 24 * 60 * 60 * 1000 - 1);

    const utcToday = new Date();
    utcToday.setUTCHours(0, 0, 0, 0);

    const [
      totalStudents,
      totalTeachers,
      totalStaff,
      newEnquiries,
      applicationsCount,
      istAttendanceRows,
      staffAttendanceRows,
      sectionsWithCount,
      recentEnquiries,
      recentApps,
      recentAuditLogs,
      todayGatePasses,
      exitedTodayCount,
      pendingStudentLeaves,
      pendingCorrections,
      pendingFollowUps,
      activeExam,
      activeExamsCount,
    ] = await Promise.all([
      this.prisma.student.count({ where: { tenantId, recordType: 'REGULAR' } }),
      this.prisma.tenantMembership.count({
        where: {
          tenantId,
          isActive: true,
          role: { in: ['TEACHER', 'PRINCIPAL', 'VICE_PRINCIPAL'] },
        },
      }),
      this.prisma.tenantMembership.count({
        where: {
          tenantId,
          isActive: true,
          role: { notIn: ['STUDENT', 'PARENT', 'PLATFORM_SUPER_ADMIN'] },
        },
      }),
      this.prisma.enquiry.count({ where: { tenantId } }),
      this.prisma.admissionApplication.count({ where: { tenantId } }),
      this.prisma.dailyAttendance.findMany({
        where: {
          tenantId,
          date: istToday,
        },
        select: {
          status: true,
          student: { select: { sectionId: true } },
        },
      }),
      this.prisma.staffAttendance.findMany({
        where: { tenantId, date: istToday },
        select: { status: true },
      }),
      this.prisma.section.findMany({
        where: { tenantId },
        select: {
          id: true,
          name: true,
          class: { select: { name: true, numericGrade: true } },
          _count: { select: { students: true } },
        },
        orderBy: [{ class: { numericGrade: 'asc' } }, { name: 'asc' }],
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
      this.prisma.gatePass.findMany({
        where: { tenantId, deletedAt: null, requestDate: istDateStr },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          passNo: true,
          category: true,
          personName: true,
          classOrDepartment: true,
          purpose: true,
          assignedGateName: true,
          requestTime: true,
          validUntil: true,
          status: true,
        },
      }),
      this.prisma.gateExitTransaction.count({
        where: {
          tenantId,
          actualExitAt: { gte: istDayStartUtc, lte: istDayEndUtc },
        },
      }),
      this.prisma.studentLeaveRequest.count({
        where: { tenantId, status: 'PENDING' },
      }),
      this.prisma.attendanceCorrectionRequest.count({
        where: { tenantId, status: 'PENDING' },
      }),
      this.prisma.enquiryFollowUp.count({
        where: {
          tenantId,
          status: 'SCHEDULED',
          scheduledAt: { lte: istDayEndUtc },
        },
      }),
      this.prisma.exam.findFirst({
        where: { tenantId, status: { not: 'ARCHIVED' } },
        orderBy: { updatedAt: 'desc' },
        select: { id: true, title: true },
      }),
      this.prisma.exam.count({
        where: { tenantId, status: { not: 'ARCHIVED' } },
      }),
    ]);

    const todayAttendanceRows =
      istAttendanceRows.length > 0 || istToday.getTime() === utcToday.getTime()
        ? istAttendanceRows
        : await this.prisma.dailyAttendance.findMany({
            where: { tenantId, date: utcToday },
            select: {
              status: true,
              student: { select: { sectionId: true } },
            },
          });

    const totalAttendanceToday = todayAttendanceRows.length;
    const presentToday = todayAttendanceRows.filter(
      (r) => r.status === 'PRESENT' || r.status === 'LATE' || r.status === 'HALF_DAY'
    ).length;
    const absentToday = todayAttendanceRows.filter((r) => r.status === 'ABSENT').length;
    const leaveToday = todayAttendanceRows.filter((r) => r.status === 'ON_LEAVE').length;
    const todayAttendancePercent =
      totalAttendanceToday > 0
        ? Math.round((presentToday / totalAttendanceToday) * 100)
        : null;

    // Staff attendance breakdown
    const staffMarked = staffAttendanceRows.length;
    const staffPresent = staffAttendanceRows.filter(
      (r) => r.status === 'PRESENT' || r.status === 'LATE' || r.status === 'HALF_DAY'
    ).length;
    const staffAbsent = staffAttendanceRows.filter((r) => r.status === 'ABSENT').length;
    const staffLeave = staffAttendanceRows.filter((r) => r.status === 'ON_LEAVE').length;
    const staffPercent =
      staffMarked > 0 ? Math.round((staffPresent / staffMarked) * 100) : null;

    // Sections marked vs unmarked today (only active sections with students)
    const activeSections = sectionsWithCount.filter((s) => s._count.students > 0);
    const markedSectionIds = new Set(
      todayAttendanceRows.map((r) => r.student?.sectionId).filter(Boolean)
    );
    const unmarkedSections = activeSections
      .filter((s) => !markedSectionIds.has(s.id))
      .map((s) => ({
        id: s.id,
        className: s.class.name,
        sectionName: s.name,
        studentCount: s._count.students,
      }));

    // Gate Pass live stats
    const gateActiveApproved = todayGatePasses.filter(
      (p) => p.status === 'APPROVED' && p.validUntil >= now
    ).length;
    const gatePendingApproval = todayGatePasses.filter(
      (p) => p.status === 'PENDING_OTP' || p.status === 'PENDING_APPROVAL'
    ).length;
    const gateExpiredToday = todayGatePasses.filter(
      (p) => p.status === 'EXPIRED' || (p.status === 'APPROVED' && p.validUntil < now)
    ).length;

    const gatePassSummary = {
      todayTotal: todayGatePasses.length,
      activeApproved: gateActiveApproved,
      pendingAction: gatePendingApproval,
      exitedToday: exitedTodayCount,
      expiredToday: gateExpiredToday,
      recentPasses: todayGatePasses.slice(0, 4).map((p) => ({
        id: p.id,
        passNo: p.passNo,
        category: p.category,
        personName: p.personName,
        classOrDepartment: p.classOrDepartment || '',
        purpose: p.purpose,
        gateName: p.assignedGateName,
        requestTime: p.requestTime,
        status: p.status === 'APPROVED' && p.validUntil < now ? 'EXPIRED' : p.status,
      })),
    };

    // Exam / OMR progress for latest active exam
    let examPulse: {
      activeExamsCount: number;
      latestExamId: string | null;
      latestExamTitle: string | null;
      totalSheets: number;
      scannedPages: number;
      flaggedPages: number;
    } = {
      activeExamsCount,
      latestExamId: activeExam?.id || null,
      latestExamTitle: activeExam?.title || null,
      totalSheets: 0,
      scannedPages: 0,
      flaggedPages: 0,
    };

    if (activeExam) {
      const [totalSheets, scannedPages, flaggedPages] = await Promise.all([
        this.prisma.omrSheet.count({
          where: { tenantId, examId: activeExam.id, isRevoked: false },
        }),
        this.prisma.omrScanPage.count({
          where: { tenantId, examId: activeExam.id, status: 'PROCESSED' },
        }),
        this.prisma.omrScanPage.count({
          where: {
            tenantId,
            examId: activeExam.id,
            status: { in: ['QR_INVALID', 'MARKER_FAILED', 'REJECTED'] },
          },
        }),
      ]);
      examPulse = {
        activeExamsCount,
        latestExamId: activeExam.id,
        latestExamTitle: activeExam.title,
        totalSheets,
        scannedPages,
        flaggedPages,
      };
    }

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
        timeZone: 'Asia/Kolkata',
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
      gatePassSummary,
      attendancePulse: {
        students: {
          total: totalStudents,
          marked: totalAttendanceToday,
          present: presentToday,
          absent: absentToday,
          leave: leaveToday,
          percent: todayAttendancePercent,
        },
        staff: {
          total: totalStaff,
          marked: staffMarked,
          present: staffPresent,
          absent: staffAbsent,
          leave: staffLeave,
          percent: staffPercent,
        },
        sections: {
          total: activeSections.length,
          marked: activeSections.length - unmarkedSections.length,
          unmarkedCount: unmarkedSections.length,
          unmarkedList: unmarkedSections.slice(0, 6),
        },
      },
      pendingApprovals: {
        totalPending:
          pendingStudentLeaves +
          pendingCorrections +
          gatePendingApproval +
          pendingFollowUps,
        studentLeaves: pendingStudentLeaves,
        attendanceCorrections: pendingCorrections,
        gatePasses: gatePendingApproval,
        followUpsDue: pendingFollowUps,
      },
      examPulse,
      admissionTrend,
      feeCollectionData: [],
      busFleet: [],
      upcomingPtms: [],
      recentActivities,
    };
  }
}
