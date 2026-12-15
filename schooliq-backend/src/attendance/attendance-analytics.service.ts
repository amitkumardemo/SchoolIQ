import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { addDays, isoDate, parseDateOnly } from './attendance-date.util.js';

@Injectable()
export class AttendanceAnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getAdvancedAnalytics(
    tenantId: string,
    query: { days?: number; date?: string }
  ) {
    const endDate = parseDateOnly(query.date);
    const days = Math.min(90, Math.max(7, Number(query.days) || 30));
    const startDate = addDays(endDate, -(days - 1));
    const recent7Start = addDays(endDate, -6);

    const [policy, sections, records, dailySessions, periodSessions, students] =
      await Promise.all([
        this.prisma.attendancePolicy.findUnique({ where: { tenantId } }),
        this.prisma.section.findMany({
          where: { tenantId },
          orderBy: [{ class: { numericGrade: 'asc' } }, { name: 'asc' }],
          include: {
            class: { select: { id: true, name: true } },
            _count: {
              select: {
                students: { where: { status: 'ACTIVE', recordType: 'REGULAR' } },
              },
            },
          },
        }),
        this.prisma.dailyAttendance.findMany({
          where: {
            tenantId,
            date: { gte: startDate, lte: endDate },
          },
          select: {
            studentId: true,
            date: true,
            status: true,
            student: { select: { sectionId: true } },
          },
        }),
        this.prisma.dailyAttendanceSession.findMany({
          where: { tenantId, date: endDate },
        }),
        this.prisma.attendanceSession.findMany({
          where: { tenantId, date: endDate },
          include: {
            subject: { select: { name: true, code: true } },
            section: { select: { name: true, class: { select: { name: true } } } },
          },
        }),
        this.prisma.student.findMany({
          where: { tenantId, status: 'ACTIVE', recordType: 'REGULAR' },
          select: {
            id: true,
            admissionNo: true,
            rollNo: true,
            firstName: true,
            lastName: true,
            sectionId: true,
            section: { select: { name: true, class: { select: { name: true } } } },
          },
        }),
      ]);

    const minPct = policy?.minimumPercentage || 75;

    // 1. Daily trend series
    const trendMap = new Map<
      string,
      { date: string; present: number; absent: number; late: number; halfDay: number; onLeave: number; total: number }
    >();
    for (let i = 0; i < days; i += 1) {
      const d = isoDate(addDays(startDate, i));
      trendMap.set(d, { date: d, present: 0, absent: 0, late: 0, halfDay: 0, onLeave: 0, total: 0 });
    }
    for (const r of records) {
      const d = isoDate(r.date);
      const bucket = trendMap.get(d);
      if (!bucket) continue;
      bucket.total += 1;
      if (r.status === 'PRESENT') bucket.present += 1;
      else if (r.status === 'ABSENT') bucket.absent += 1;
      else if (r.status === 'LATE') bucket.late += 1;
      else if (r.status === 'HALF_DAY') bucket.halfDay += 1;
      else if (r.status === 'ON_LEAVE') bucket.onLeave += 1;
    }

    const trend = Array.from(trendMap.values()).map((b) => {
      const attended = b.present + b.late + b.halfDay * 0.5;
      return {
        ...b,
        rate: b.total > 0 ? Math.round((attended / b.total) * 1000) / 10 : 0,
      };
    });

    // 2. Class-wise & Section-wise comparison
    const sectionBuckets = new Map<
      string,
      { totalMarks: number; attended: number; absent: number; late: number }
    >();
    for (const r of records) {
      const sid = r.student.sectionId;
      const cur = sectionBuckets.get(sid) || { totalMarks: 0, attended: 0, absent: 0, late: 0 };
      cur.totalMarks += 1;
      if (r.status === 'PRESENT') cur.attended += 1;
      else if (r.status === 'LATE') {
        cur.attended += 1;
        cur.late += 1;
      } else if (r.status === 'HALF_DAY') cur.attended += 0.5;
      else if (r.status === 'ABSENT') cur.absent += 1;
      sectionBuckets.set(sid, cur);
    }

    const sessionStatusMap = new Map(dailySessions.map((s) => [s.sectionId, s]));

    const classComparison = sections.map((sec) => {
      const b = sectionBuckets.get(sec.id) || { totalMarks: 0, attended: 0, absent: 0, late: 0 };
      const rate = b.totalMarks > 0 ? Math.round((b.attended / b.totalMarks) * 1000) / 10 : 0;
      const sess = sessionStatusMap.get(sec.id);
      return {
        sectionId: sec.id,
        label: `${sec.class.name} - ${sec.name}`,
        className: sec.class.name,
        sectionName: sec.name,
        enrolledStudents: sec._count.students,
        totalMarks: b.totalMarks,
        absentMarks: b.absent,
        lateMarks: b.late,
        attendanceRate: rate,
        todaySessionStatus: sess?.status || 'DRAFT',
        todaySubmittedBy: sess?.submittedBy || null,
        todayFinalizedBy: sess?.finalizedBy || null,
      };
    });

    // 3. Predictive low-attendance risk analysis
    const studentOverall = new Map<string, { total: number; attended: number; absentStreak: number }>();
    const studentRecent7 = new Map<string, { total: number; attended: number }>();

    const sortedRecords = [...records].sort((a, b) => a.date.getTime() - b.date.getTime());
    for (const r of sortedRecords) {
      const o = studentOverall.get(r.studentId) || { total: 0, attended: 0, absentStreak: 0 };
      o.total += 1;
      if (r.status === 'PRESENT' || r.status === 'LATE') {
        o.attended += 1;
        o.absentStreak = 0;
      } else if (r.status === 'HALF_DAY') {
        o.attended += 0.5;
        o.absentStreak = 0;
      } else if (r.status === 'ABSENT') {
        o.absentStreak += 1;
      }
      studentOverall.set(r.studentId, o);

      if (r.date.getTime() >= recent7Start.getTime()) {
        const rec = studentRecent7.get(r.studentId) || { total: 0, attended: 0 };
        rec.total += 1;
        if (r.status === 'PRESENT' || r.status === 'LATE') rec.attended += 1;
        else if (r.status === 'HALF_DAY') rec.attended += 0.5;
        studentRecent7.set(r.studentId, rec);
      }
    }

    const predictiveAlerts = [];
    for (const st of students) {
      const o = studentOverall.get(st.id);
      if (!o || o.total === 0) continue;
      const overallPct = Math.round((o.attended / o.total) * 1000) / 10;
      const rec7 = studentRecent7.get(st.id);
      const recent7Pct =
        rec7 && rec7.total > 0 ? Math.round((rec7.attended / rec7.total) * 1000) / 10 : overallPct;

      const delta = Math.round((recent7Pct - overallPct) * 10) / 10;
      const projectedPct = Math.max(0, Math.min(100, Math.round((overallPct + delta * 0.5) * 10) / 10));

      if (overallPct < minPct || projectedPct < minPct || o.absentStreak >= 3) {
        const riskLevel =
          overallPct < minPct - 10 || o.absentStreak >= 5
            ? 'CRITICAL'
            : overallPct < minPct
              ? 'AT_RISK'
              : 'WATCHLIST';
        predictiveAlerts.push({
          studentId: st.id,
          admissionNo: st.admissionNo,
          rollNo: st.rollNo || '',
          fullName: `${st.firstName} ${st.lastName || ''}`.trim(),
          className: st.section.class.name,
          sectionName: st.section.name,
          overallPct,
          recent7Pct,
          projectedPct,
          trendDelta: delta,
          absentStreak: o.absentStreak,
          riskLevel,
        });
      }
    }

    predictiveAlerts.sort((a, b) => a.overallPct - b.overallPct);

    // 4. Teacher submission tracker summary
    const submissionSummary = {
      date: isoDate(endDate),
      totalSections: sections.length,
      draft: classComparison.filter((c) => c.todaySessionStatus === 'DRAFT').length,
      submitted: classComparison.filter((c) => c.todaySessionStatus === 'SUBMITTED').length,
      finalized: classComparison.filter((c) => c.todaySessionStatus === 'FINALIZED').length,
      reopened: classComparison.filter((c) => c.todaySessionStatus === 'REOPENED').length,
      periodSessionsToday: periodSessions.length,
      periodSessionsSubmittedOrFinalized: periodSessions.filter(
        (p) => p.status === 'SUBMITTED' || p.status === 'FINALIZED'
      ).length,
    };

    return {
      success: true,
      windowDays: days,
      startDate: isoDate(startDate),
      endDate: isoDate(endDate),
      minimumPercentage: minPct,
      trend,
      classComparison,
      predictiveAlerts: predictiveAlerts.slice(0, 50),
      submissionSummary,
    };
  }
}
