import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class ReportCardOpsService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboardSummary(tenantId: string, academicSessionId?: string) {
    const whereSession = academicSessionId ? { academicSessionId } : {};

    const [
      totalExams,
      totalStudents,
      totalMarksRows,
      approvedMarksRows,
      pendingReportCards,
      publishedReportCards,
      recentPendingCards,
      recentAudit,
      classes,
      reportCards,
    ] = await Promise.all([
      this.prisma.examCycle.count({ where: { tenantId, ...whereSession } }),
      this.prisma.student.count({ where: { tenantId, status: 'ACTIVE' } }),
      this.prisma.studentMarkEntry.count({ where: { tenantId, ...whereSession } }),
      this.prisma.studentMarkEntry.count({
        where: {
          tenantId,
          ...whereSession,
          workflowState: { in: ['SUBMITTED', 'APPROVED', 'PUBLISHED', 'LOCKED'] },
        },
      }),
      this.prisma.studentReportCard.count({
        where: {
          tenantId,
          ...whereSession,
          workflowState: { in: ['SUBMITTED', 'UNDER_VERIFICATION'] },
        },
      }),
      this.prisma.studentReportCard.count({
        where: {
          tenantId,
          ...whereSession,
          workflowState: { in: ['APPROVED', 'PUBLISHED'] },
        },
      }),
      this.prisma.studentReportCard.findMany({
        where: {
          tenantId,
          ...whereSession,
          workflowState: { in: ['SUBMITTED', 'UNDER_VERIFICATION', 'DRAFT'] },
        },
        include: {
          student: { select: { firstName: true, lastName: true, admissionNo: true } },
          class: { select: { name: true } },
          section: { select: { name: true } },
        },
        orderBy: { updatedAt: 'desc' },
        take: 6,
      }),
      this.prisma.academicLockAuditLog.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      this.prisma.class.findMany({
        where: { tenantId, ...whereSession },
        select: { id: true, name: true, numericGrade: true },
        orderBy: { numericGrade: 'asc' },
        take: 8,
      }),
      this.prisma.studentReportCard.findMany({
        where: { tenantId, ...whereSession },
        select: { classId: true, percentage: true, resultStatus: true },
      }),
    ]);

    const marksProgressPct =
      totalMarksRows > 0
        ? Math.round((approvedMarksRows / totalMarksRows) * 100)
        : 0;

    const classPerformance = classes.map((cls) => {
      const rows = reportCards.filter((r) => r.classId === cls.id);
      const avgPercent =
        rows.length > 0
          ? Math.round(
              (rows.reduce((s, r) => s + Number(r.percentage || 0), 0) / rows.length) *
                10
            ) / 10
          : 0;
      const passCount = rows.filter((r) => r.resultStatus === 'PASS').length;
      const passPercent =
        rows.length > 0 ? Math.round((passCount / rows.length) * 100) : 0;
      return {
        classId: cls.id,
        className: cls.name,
        studentCount: rows.length,
        avgPercent,
        passPercent,
      };
    });

    return {
      kpis: {
        totalExams,
        admitCardsCount: totalStudents,
        marksProgressPct,
        pendingApprovals: pendingReportCards,
        publishedReportCards,
      },
      classPerformance,
      pendingApprovalsList: recentPendingCards.map((c) => ({
        id: c.id,
        studentName: `${c.student.firstName} ${c.student.lastName || ''}`.trim(),
        admissionNo: c.student.admissionNo,
        className: `${c.class.name}${c.section ? ` - ${c.section.name}` : ''}`,
        termKey: c.termKey,
        percentage: Number(c.percentage || 0),
        status: c.workflowState,
      })),
      recentActivity: recentAudit,
    };
  }

  async getFeeClearanceList(
    tenantId: string,
    filters: { classId?: string; sectionId?: string; status?: string; search?: string }
  ) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const sys =
      tenant?.systemSettings && typeof tenant.systemSettings === 'object'
        ? (tenant.systemSettings as Record<string, unknown>)
        : {};
    const feesErp =
      sys.feesErp && typeof sys.feesErp === 'object'
        ? (sys.feesErp as Record<string, unknown>)
        : {};
    const invoices = Array.isArray(feesErp.invoices)
      ? (feesErp.invoices as Array<Record<string, unknown>>)
      : [];

    const dueByStudent = new Map<string, { due: number; paid: number }>();
    for (const inv of invoices) {
      const sid = String(inv.studentId || '');
      if (!sid) continue;
      const prev = dueByStudent.get(sid) || { due: 0, paid: 0 };
      const total = Number(inv.totalAmount ?? inv.amount ?? 0);
      const paid = Number(inv.paidAmount ?? (inv.status === 'PAID' ? total : 0));
      const balance = Math.max(0, total - paid);
      dueByStudent.set(sid, { due: prev.due + balance, paid: prev.paid + paid });
    }

    const students = await this.prisma.student.findMany({
      where: {
        tenantId,
        status: 'ACTIVE',
        ...(filters.sectionId ? { sectionId: filters.sectionId } : {}),
        ...(filters.classId ? { section: { classId: filters.classId } } : {}),
        ...(filters.search
          ? {
              OR: [
                { firstName: { contains: filters.search, mode: 'insensitive' } },
                { lastName: { contains: filters.search, mode: 'insensitive' } },
                { admissionNo: { contains: filters.search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        section: { include: { class: { select: { id: true, name: true } } } },
        guardians: {
          where: { isPrimary: true },
          select: { phone: true, fullName: true },
          take: 1,
        },
      },
      orderBy: [{ firstName: 'asc' }],
      take: 250,
    });

    const rows = students.map((s) => {
      const ledger = dueByStudent.get(s.id) || { due: 0, paid: 0 };
      const feeStatus =
        ledger.due <= 0 ? 'CLEARED' : ledger.paid > 0 ? 'PARTIAL' : 'DUE';
      return {
        studentId: s.id,
        studentName: `${s.firstName} ${s.lastName || ''}`.trim(),
        admissionNo: s.admissionNo,
        rollNumber: s.rollNo || '—',
        className: s.section?.class?.name || '—',
        sectionName: s.section?.name || '—',
        parentPhone: s.guardians[0]?.phone || '',
        parentName: s.guardians[0]?.fullName || '',
        paidAmount: ledger.paid,
        dueAmount: ledger.due,
        feeStatus,
        admitEligible: feeStatus === 'CLEARED',
      };
    });

    const statusFilterUpper = filters.status?.toUpperCase();
    const filtered =
      statusFilterUpper && statusFilterUpper !== 'ALL'
        ? rows.filter((r) => r.feeStatus === statusFilterUpper)
        : rows;

    const clearedCount = rows.filter((r) => r.feeStatus === 'CLEARED').length;
    const dueCount = rows.filter((r) => r.feeStatus !== 'CLEARED').length;

    return {
      summary: {
        totalStudents: rows.length,
        feeCleared: clearedCount,
        dueFeeStudents: dueCount,
        eligibleForAdmitCard: clearedCount,
        clearedPercent:
          rows.length > 0 ? Math.round((clearedCount / rows.length) * 1000) / 10 : 100,
      },
      students: filtered,
    };
  }

  async getMirrorReport(tenantId: string, academicSessionId?: string) {
    const whereSession = academicSessionId ? { academicSessionId } : {};
    const [reportCards, markEntries, classes] = await Promise.all([
      this.prisma.studentReportCard.findMany({
        where: { tenantId, ...whereSession },
        include: {
          student: { select: { id: true, firstName: true, lastName: true, admissionNo: true } },
          class: { select: { id: true, name: true } },
          section: { select: { id: true, name: true } },
        },
        orderBy: { percentage: 'desc' },
      }),
      this.prisma.studentMarkEntry.findMany({
        where: { tenantId, ...whereSession },
        include: {
          subject: { select: { id: true, name: true, code: true } },
        },
      }),
      this.prisma.class.findMany({
        where: { tenantId, ...whereSession },
        select: { id: true, name: true, numericGrade: true },
        orderBy: { numericGrade: 'asc' },
      }),
    ]);

    const total = reportCards.length;
    const passCount = reportCards.filter((r) => r.resultStatus === 'PASS').length;
    const compCount = reportCards.filter((r) => r.resultStatus === 'COMPARTMENT').length;
    const failCount = Math.max(0, total - passCount - compCount);
    const avgMarks =
      total > 0
        ? Math.round(
            (reportCards.reduce((s, r) => s + Number(r.percentage || 0), 0) / total) * 10
          ) / 10
        : 0;
    const passRate = total > 0 ? Math.round((passCount / total) * 1000) / 10 : 0;

    // Subject averages
    const bySub = new Map<string, { name: string; obtained: number; max: number; pass: number; count: number }>();
    for (const m of markEntries) {
      if (m.markStatus !== 'PRESENT' || m.obtainedMarks === null) continue;
      const prev = bySub.get(m.subjectId) || {
        name: m.subject.name,
        obtained: 0,
        max: 0,
        pass: 0,
        count: 0,
      };
      const obt = Number(m.obtainedMarks);
      const max = Number(m.maxMarks);
      const passM = Number(m.passingMarks);
      prev.obtained += obt;
      prev.max += max;
      prev.count += 1;
      if (obt >= passM) prev.pass += 1;
      bySub.set(m.subjectId, prev);
    }

    const subjectPerformance = Array.from(bySub.entries()).map(([subjectId, v]) => ({
      subjectId,
      subjectName: v.name,
      avgPercent: v.max > 0 ? Math.round((v.obtained / v.max) * 1000) / 10 : 0,
      passPercent: v.count > 0 ? Math.round((v.pass / v.count) * 1000) / 10 : 0,
      entriesCount: v.count,
    }));

    const classPerformance = classes.map((cls) => {
      const rows = reportCards.filter((r) => r.classId === cls.id);
      const pCount = rows.filter((r) => r.resultStatus === 'PASS').length;
      return {
        classId: cls.id,
        className: cls.name,
        passPercent: rows.length > 0 ? Math.round((pCount / rows.length) * 1000) / 10 : 0,
        avgPercent:
          rows.length > 0
            ? Math.round(
                (rows.reduce((s, r) => s + Number(r.percentage || 0), 0) / rows.length) * 10
              ) / 10
            : 0,
        studentsCount: rows.length,
      };
    });

    const toppers = reportCards.slice(0, 10).map((r, idx) => ({
      rank: idx + 1,
      studentId: r.studentId,
      studentName: `${r.student.firstName} ${r.student.lastName || ''}`.trim(),
      className: `${r.class.name}${r.section ? ` - ${r.section.name}` : ''}`,
      percentage: Number(r.percentage || 0),
      grade: r.overallGrade || '—',
    }));

    return {
      kpis: {
        totalStudents: total,
        passRate,
        avgMarks,
        topper: toppers[0] || null,
        hasPublished: reportCards.some((r) => r.workflowState === 'PUBLISHED'),
      },
      distribution: {
        pass: passCount,
        compartment: compCount,
        fail: failCount,
      },
      classPerformance,
      subjectPerformance,
      toppers,
    };
  }

  async getAiAcademicInsights(tenantId: string, academicSessionId?: string) {
    const mirror = await this.getMirrorReport(tenantId, academicSessionId);
    const whereSession = academicSessionId ? { academicSessionId } : {};

    const atRiskRows = await this.prisma.studentReportCard.findMany({
      where: {
        tenantId,
        ...whereSession,
        OR: [{ percentage: { lt: 50 } }, { attendancePercent: { lt: 75 } }],
      },
      include: {
        student: { select: { firstName: true, lastName: true, admissionNo: true } },
        class: { select: { name: true } },
        section: { select: { name: true } },
      },
      orderBy: { percentage: 'asc' },
      take: 12,
    });

    const atRiskStudents = atRiskRows.map((r) => ({
      studentId: r.studentId,
      studentName: `${r.student.firstName} ${r.student.lastName || ''}`.trim(),
      className: `${r.class.name}${r.section ? `-${r.section.name}` : ''}`,
      percentage: Number(r.percentage || 0),
      attendancePercent: r.attendancePercent !== null ? Number(r.attendancePercent) : null,
      reason:
        Number(r.percentage || 0) < 50
          ? `Marks ${Number(r.percentage || 0).toFixed(1)}% (<50%)`
          : `Low Attendance (${Number(r.attendancePercent || 0).toFixed(1)}%)`,
    }));

    const hasSufficientData = mirror.kpis.totalStudents > 0;
    const weakestSubject = [...mirror.subjectPerformance].sort(
      (a, b) => a.avgPercent - b.avgPercent
    )[0];
    const strongestClass = [...mirror.classPerformance].sort(
      (a, b) => b.avgPercent - a.avgPercent
    )[0];

    const recommendations: string[] = [];
    if (!hasSufficientData) {
      recommendations.push(
        'Insufficient verified marks data yet. Enter and approve exam marks to unlock automated academic insights.'
      );
    } else {
      if (weakestSubject) {
        recommendations.push(
          `Provide focused revision sessions in ${weakestSubject.subjectName} (current average: ${weakestSubject.avgPercent}%).`
        );
      }
      if (atRiskStudents.length > 0) {
        recommendations.push(
          `Schedule parent check-ins for ${atRiskStudents.length} students needing additional academic or attendance support.`
        );
      }
      if (strongestClass && strongestClass.studentsCount > 0) {
        recommendations.push(
          `Share effective study practices from ${strongestClass.className} (average: ${strongestClass.avgPercent}%).`
        );
      }
    }

    return {
      advisoryNotice:
        'AI Academic Insights are advisory indicators based strictly on verified school records and never alter official grades or pass/fail status.',
      hasSufficientData,
      kpis: {
        passRate: mirror.kpis.passRate,
        avgMarks: mirror.kpis.avgMarks,
        topper: mirror.kpis.topper,
        atRiskCount: atRiskStudents.length,
        expectedNextPassRate: hasSufficientData
          ? Math.min(99, Math.round(mirror.kpis.passRate * 0.98 + 1))
          : null,
      },
      subjectInsights: mirror.subjectPerformance,
      atRiskStudents,
      recommendations,
    };
  }

  async listReportCards(
    tenantId: string,
    filters: {
      academicSessionId?: string;
      classId?: string;
      sectionId?: string;
      workflowState?: string;
    }
  ) {
    return this.prisma.studentReportCard.findMany({
      where: {
        tenantId,
        ...(filters.academicSessionId
          ? { academicSessionId: filters.academicSessionId }
          : {}),
        ...(filters.classId ? { classId: filters.classId } : {}),
        ...(filters.sectionId ? { sectionId: filters.sectionId } : {}),
        ...(filters.workflowState && filters.workflowState !== 'ALL'
          ? { workflowState: filters.workflowState as never }
          : {}),
      },
      include: {
        student: {
          select: {
            id: true,
            admissionNo: true,
            rollNo: true,
            firstName: true,
            lastName: true,
          },
        },
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
        academicSession: { select: { id: true, name: true } },
      },
      orderBy: [{ updatedAt: 'desc' }],
      take: 200,
    });
  }

  // ---- Persistent Exam Timetable + Conflict Detection ----

  async getTimetable(tenantId: string, examName?: string, className?: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const sys =
      tenant?.systemSettings && typeof tenant.systemSettings === 'object'
        ? (tenant.systemSettings as Record<string, unknown>)
        : {};
    const store =
      sys.examTimetables && typeof sys.examTimetables === 'object'
        ? (sys.examTimetables as Record<string, Array<Record<string, unknown>>>)
        : {};
    const key = `${examName || 'DEFAULT'}::${className || 'ALL'}`;
    return {
      key,
      slots: Array.isArray(store[key]) ? store[key] : [],
    };
  }

  async saveTimetable(
    tenantId: string,
    input: {
      examName: string;
      className: string;
      slots: Array<{
        id: string;
        subject: string;
        date: string;
        day?: string;
        start: string;
        end: string;
        room: string;
        invigilator: string;
        roomColor?: string;
      }>;
    }
  ) {
    const slots = Array.isArray(input.slots) ? input.slots : [];
    const conflicts: string[] = [];

    for (let i = 0; i < slots.length; i++) {
      for (let j = i + 1; j < slots.length; j++) {
        const a = slots[i];
        const b = slots[j];
        if (!a.date || a.date !== b.date) continue;
        if (a.start && b.start && a.start === b.start) {
          if (a.room && a.room === b.room) {
            conflicts.push(
              `Room conflict: ${a.room} double-booked on ${a.date} (${a.subject} & ${b.subject})`
            );
          }
          if (a.invigilator && a.invigilator === b.invigilator) {
            conflicts.push(
              `Invigilator conflict: ${a.invigilator} assigned twice on ${a.date} (${a.subject} & ${b.subject})`
            );
          }
        }
      }
    }

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const sys =
      tenant?.systemSettings && typeof tenant.systemSettings === 'object'
        ? { ...(tenant.systemSettings as Record<string, unknown>) }
        : {};
    const store =
      sys.examTimetables && typeof sys.examTimetables === 'object'
        ? { ...(sys.examTimetables as Record<string, unknown>) }
        : {};
    const key = `${input.examName || 'DEFAULT'}::${input.className || 'ALL'}`;
    store[key] = slots;
    sys.examTimetables = store;

    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { systemSettings: sys as never },
    });

    return { saved: true, key, count: slots.length, conflicts };
  }

  // ---- Rechecking / Revaluation Requests ----

  async listRevaluations(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const sys =
      tenant?.systemSettings && typeof tenant.systemSettings === 'object'
        ? (tenant.systemSettings as Record<string, unknown>)
        : {};
    return Array.isArray(sys.revaluationRequests) ? sys.revaluationRequests : [];
  }

  async createRevaluation(
    tenantId: string,
    actorName: string,
    body: {
      studentName: string;
      admissionNo: string;
      subjectName: string;
      reason: string;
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
    const list = Array.isArray(sys.revaluationRequests)
      ? [...(sys.revaluationRequests as Array<Record<string, unknown>>)]
      : [];

    const item = {
      id: `rev-${Date.now()}`,
      studentName: String(body.studentName || '').trim(),
      admissionNo: String(body.admissionNo || '').trim(),
      subjectName: String(body.subjectName || '').trim(),
      reason: String(body.reason || '').trim(),
      status: 'PENDING',
      requestedBy: actorName,
      createdAt: new Date().toISOString(),
    };
    list.unshift(item);
    sys.revaluationRequests = list.slice(0, 200);

    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { systemSettings: sys as never },
    });
    return item;
  }

  async updateRevaluationStatus(
    tenantId: string,
    id: string,
    status: 'APPROVED' | 'REJECTED',
    actorName: string
  ) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const sys =
      tenant?.systemSettings && typeof tenant.systemSettings === 'object'
        ? { ...(tenant.systemSettings as Record<string, unknown>) }
        : {};
    const list = Array.isArray(sys.revaluationRequests)
      ? (sys.revaluationRequests as Array<Record<string, unknown>>)
      : [];
    const updated = list.map((r) =>
      String(r.id) === id
        ? { ...r, status, reviewedBy: actorName, reviewedAt: new Date().toISOString() }
        : r
    );
    sys.revaluationRequests = updated;
    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { systemSettings: sys as never },
    });
    return { success: true, id, status };
  }
}
