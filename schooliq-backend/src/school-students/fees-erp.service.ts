import { BadRequestException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { EmailProviderService } from '../notifications/email-provider.service.js';

export interface FeesErpState {
  heads: Array<Record<string, any>>;
  frequencies: Array<Record<string, any>>;
  plans: Array<Record<string, any>>;
  receipts: Array<Record<string, any>>;
  reverts: Array<Record<string, any>>;
  discounts: Array<Record<string, any>>;
  carryForwards: Array<Record<string, any>>;
  approvals: Array<Record<string, any>>;
  subscriptions?: Array<Record<string, any>>;
}

const DEFAULT_FREQUENCIES = [
  {
    id: 'freq-monthly',
    name: 'MONTHLY',
    months: ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'],
  },
  { id: 'freq-onetime', name: 'ONE TIME', months: ['Apr'] },
  { id: 'freq-quarterly', name: 'QUARTERLY', months: ['Jun', 'Oct', 'Dec', 'Mar'] },
];

@Injectable()
export class FeesErpService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly emailProvider?: EmailProviderService
  ) {}

  private async getState(tenantId: string): Promise<{
    settings: Record<string, any>;
    state: FeesErpState;
  }> {
    const db = await this.prisma.forTenant(tenantId);
    const tenant = await db.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const settings = (tenant?.systemSettings as Record<string, any>) || {};
    const raw = (settings.feesErp as Partial<FeesErpState>) || {};
    const state: FeesErpState = {
      heads: Array.isArray(raw.heads) ? raw.heads : [],
      frequencies:
        Array.isArray(raw.frequencies) && raw.frequencies.length > 0
          ? raw.frequencies
          : DEFAULT_FREQUENCIES,
      plans: Array.isArray(raw.plans) ? raw.plans : [],
      receipts: Array.isArray(raw.receipts) ? raw.receipts : [],
      reverts: Array.isArray(raw.reverts) ? raw.reverts : [],
      discounts: Array.isArray(raw.discounts) ? raw.discounts : [],
      carryForwards: Array.isArray(raw.carryForwards) ? raw.carryForwards : [],
      approvals: Array.isArray(raw.approvals) ? raw.approvals : [],
      subscriptions: Array.isArray(raw.subscriptions) ? raw.subscriptions : [],
    };
    return { settings, state };
  }

  private async saveState(
    tenantId: string,
    settings: Record<string, any>,
    state: FeesErpState
  ) {
    const db = await this.prisma.forTenant(tenantId);
    await db.tenant.update({
      where: { id: tenantId },
      data: {
        systemSettings: {
          ...settings,
          feesErp: state,
        } as any,
      },
    });
  }

  async getBootstrap(tenantId: string) {
    const db = await this.prisma.forTenant(tenantId);
    const [{ settings, state }, students, classes] = await Promise.all([
      this.getState(tenantId),
      db.student.findMany({
        where: { tenantId, recordType: 'REGULAR', status: 'ACTIVE' },
        include: {
          section: { include: { class: true } },
          guardians: { orderBy: { isPrimary: 'desc' }, take: 1 },
        },
        orderBy: { firstName: 'asc' },
      }),
      db.class.findMany({
        where: { tenantId },
        orderBy: [{ numericGrade: 'asc' }, { name: 'asc' }],
        include: { sections: { orderBy: { name: 'asc' } } },
      }),
    ]);

    const studentFeeLedger: Array<Record<string, any>> = Array.isArray(settings.studentFeeLedger)
      ? settings.studentFeeLedger
      : [];

    return {
      success: true,
      ...state,
      studentFeeLedger,
      classes: classes.map((c) => ({
        id: c.id,
        name: c.name,
        sections: c.sections.map((s) => ({ id: s.id, name: s.name })),
      })),
      students: students.map((s) => ({
        id: s.id,
        admissionNo: s.admissionNo,
        name: `${s.firstName} ${s.lastName}`.trim(),
        rollNo: s.rollNo || s.admissionNo,
        familyId: s.familyId || s.guardians[0]?.phone || s.admissionNo,
        className: s.section?.class?.name || 'Unassigned',
        sectionName: s.section?.name || 'A',
        fatherName: s.guardians[0]?.fullName || '',
        guardianMobile: s.guardians[0]?.phone || '',
        guardianEmail: s.guardians[0]?.email || '',
      })),
    };
  }

  async saveHead(tenantId: string, body: any) {
    const name = String(body?.name || '').trim();
    if (!name) throw new BadRequestException('Fee Head name is required.');
    const { settings, state } = await this.getState(tenantId);
    const id = body?.id || `fh-${Date.now()}`;
    const item = {
      id,
      name: name.toUpperCase(),
      groupName: String(body?.groupName || 'TUITION FEE').trim().toUpperCase(),
      frequency: String(body?.frequency || 'MONTHLY').trim().toUpperCase(),
      accountName: String(body?.accountName || 'TUITION FEE').trim().toUpperCase(),
      months: Array.isArray(body?.months) ? body.months : [],
    };
    const exists = state.heads.some((h) => h.id === id);
    state.heads = exists
      ? state.heads.map((h) => (h.id === id ? item : h))
      : [item, ...state.heads];
    await this.saveState(tenantId, settings, state);
    return { success: true, head: item };
  }

  async deleteHead(tenantId: string, id: string) {
    const { settings, state } = await this.getState(tenantId);
    state.heads = state.heads.filter((h) => h.id !== id);
    await this.saveState(tenantId, settings, state);
    return { success: true };
  }

  async saveFrequency(tenantId: string, body: any) {
    const name = String(body?.name || '').trim();
    if (!name) throw new BadRequestException('Frequency name is required.');
    const { settings, state } = await this.getState(tenantId);
    const id = body?.id || `freq-${Date.now()}`;
    const item = {
      id,
      name: name.toUpperCase(),
      months: Array.isArray(body?.months) ? body.months : [],
    };
    const exists = state.frequencies.some((f) => f.id === id);
    state.frequencies = exists
      ? state.frequencies.map((f) => (f.id === id ? item : f))
      : [...state.frequencies, item];
    await this.saveState(tenantId, settings, state);
    return { success: true, frequency: item };
  }

  async deleteFrequency(tenantId: string, id: string) {
    const { settings, state } = await this.getState(tenantId);
    state.frequencies = state.frequencies.filter((f) => f.id !== id);
    await this.saveState(tenantId, settings, state);
    return { success: true };
  }

  async savePlan(tenantId: string, body: any) {
    const headName = String(body?.headName || '').trim();
    const value = Number(body?.value || 0);
    if (!headName || value <= 0) {
      throw new BadRequestException('Fee Head and valid Fee Value > 0 are required.');
    }
    const { settings, state } = await this.getState(tenantId);
    const id = body?.id || `fp-${Date.now()}`;
    const item = {
      id,
      headName,
      classes: Array.isArray(body?.classes) ? body.classes : [],
      category: String(body?.category || 'NA').trim(),
      dueDate: String(body?.dueDate || new Date().toISOString().slice(0, 10)),
      value,
    };
    const exists = state.plans.some((p) => p.id === id);
    state.plans = exists
      ? state.plans.map((p) => (p.id === id ? item : p))
      : [item, ...state.plans];
    await this.saveState(tenantId, settings, state);
    return { success: true, plan: item };
  }

  async deletePlan(tenantId: string, id: string) {
    const { settings, state } = await this.getState(tenantId);
    state.plans = state.plans.filter((p) => p.id !== id);
    await this.saveState(tenantId, settings, state);
    return { success: true };
  }

  async assignFees(
    tenantId: string,
    actorName: string,
    body: {
      planId?: string;
      planIds?: string[];
      extraHead?: string;
      extraAmount?: number;
      studentIds?: string[];
      month?: string;
    }
  ) {
    const { settings, state } = await this.getState(tenantId);
    const planIds = Array.isArray(body?.planIds)
      ? body.planIds
      : body?.planId
        ? [body.planId]
        : [];
    const selectedPlans = state.plans.filter((p) => planIds.includes(p.id));
    const isExtra = Boolean(body?.extraHead && Number(body?.extraAmount || 0) > 0);
    if (selectedPlans.length === 0 && !isExtra) {
      throw new NotFoundException('Fee Plan or Extra Fee not provided.');
    }

    const targetIds = Array.isArray(body?.studentIds) ? body.studentIds : [];
    const students = await this.prisma.student.findMany({
      where: {
        tenantId,
        recordType: 'REGULAR',
        status: 'ACTIVE',
        ...(targetIds.length > 0 ? { id: { in: targetIds } } : {}),
      },
      include: { section: { include: { class: true } } },
    });

    const ledger: Array<Record<string, any>> = Array.isArray(settings.studentFeeLedger)
      ? [...settings.studentFeeLedger]
      : [];
    const month = body?.month || new Date().toISOString().slice(0, 7);
    let assignedCount = 0;

    for (const s of students) {
      const clsName = s.section?.class?.name || '';
      if (isExtra) {
        ledger.unshift({
          id: `fee-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          studentId: s.id,
          admissionNo: s.admissionNo,
          studentName: `${s.firstName} ${s.lastName}`.trim(),
          className: `${clsName} - ${s.section?.name || ''}`,
          month,
          title: String(body.extraHead).trim(),
          amount: Number(body.extraAmount || 0),
          dueDate: new Date().toISOString().slice(0, 10),
          status: 'Pending',
          createdBy: actorName,
        });
        assignedCount += 1;
      } else {
        for (const plan of selectedPlans) {
          if (
            targetIds.length === 0 &&
            Array.isArray(plan.classes) &&
            plan.classes.length > 0 &&
            !plan.classes.includes(clsName)
          ) {
            continue;
          }
          ledger.unshift({
            id: `fee-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            studentId: s.id,
            admissionNo: s.admissionNo,
            studentName: `${s.firstName} ${s.lastName}`.trim(),
            className: `${clsName} - ${s.section?.name || ''}`,
            month,
            title: plan.headName,
            amount: Number(plan.value || 0),
            dueDate: plan.dueDate || new Date().toISOString().slice(0, 10),
            status: 'Pending',
            createdBy: actorName,
          });
          assignedCount += 1;
        }
      }
    }

    const db = await this.prisma.forTenant(tenantId);
    await db.tenant.update({
      where: { id: tenantId },
      data: {
        systemSettings: {
          ...settings,
          studentFeeLedger: ledger,
        } as any,
      },
    });

    return { success: true, assignedCount };
  }

  async unassignFees(
    tenantId: string,
    body: { studentIds?: string[]; headNames?: string[] }
  ) {
    const targetIds = Array.isArray(body?.studentIds) ? body.studentIds : [];
    const headNames = Array.isArray(body?.headNames) ? body.headNames : [];
    const { settings } = await this.getState(tenantId);
    const ledger: Array<Record<string, any>> = Array.isArray(settings.studentFeeLedger)
      ? settings.studentFeeLedger
      : [];

    let removedCount = 0;
    const nextLedger = ledger.filter((f) => {
      if (f.status === 'Paid') return true;
      const matchStudent = targetIds.length === 0 || targetIds.includes(f.studentId);
      const matchHead = headNames.length === 0 || headNames.includes(f.title);
      if (matchStudent && matchHead) {
        removedCount += 1;
        return false;
      }
      return true;
    });

    const db = await this.prisma.forTenant(tenantId);
    await db.tenant.update({
      where: { id: tenantId },
      data: {
        systemSettings: {
          ...settings,
          studentFeeLedger: nextLedger,
        } as any,
      },
    });

    return { success: true, removedCount };
  }

  async collectReceipt(
    tenantId: string,
    actorName: string,
    body: {
      studentId: string;
      studentName?: string;
      admissionNo?: string;
      className?: string;
      rollNo?: string;
      familyId?: string;
      month?: string;
      totalHeads?: number;
      discount?: number;
      lateFine?: number;
      amountPaid: number;
      paymentMode?: string;
      paymentDate?: string;
      remarks?: string;
      feeIds?: string[];
      isSibling?: boolean;
      siblingsLabel?: string;
    }
  ) {
    const amountPaid = Number(body?.amountPaid || 0);
    if (!body?.studentId || amountPaid <= 0) {
      throw new BadRequestException('Select a student and enter Amount Received > 0.');
    }

    const { settings, state } = await this.getState(tenantId);
    const receiptNo = `RCP-${Date.now().toString().slice(-6)}`;
    const totalHeads = Number(body?.totalHeads ?? amountPaid);
    const discount = Number(body?.discount || 0);
    const lateFine = Number(body?.lateFine || 0);
    const netTotal = Math.max(0, totalHeads - discount + lateFine);
    const balance = Math.max(0, netTotal - amountPaid);

    const receipt = {
      id: `rcp-${Date.now()}`,
      receiptNo,
      studentId: body.studentId,
      studentName: body.studentName || 'Student',
      admissionNo: body.admissionNo || '',
      className: body.className || '',
      rollNo: body.rollNo || '',
      familyId: body.familyId || '',
      month: body.month || new Date().toISOString().slice(0, 7),
      total: netTotal,
      paidAmount: amountPaid,
      discount,
      lateFine,
      balance,
      mode: body.paymentMode || 'Cash',
      date: body.paymentDate || new Date().toISOString().slice(0, 10),
      remarks: body.remarks || '',
      isSibling: Boolean(body.isSibling),
      siblingsLabel: body.siblingsLabel || body.studentName || '',
      collectedBy: actorName,
      reverted: false,
    };

    state.receipts = [receipt, ...state.receipts];

    const feeIds = Array.isArray(body?.feeIds) ? body.feeIds : [];
    const ledger: Array<Record<string, any>> = Array.isArray(settings.studentFeeLedger)
      ? settings.studentFeeLedger.map((f: Record<string, any>) =>
          feeIds.includes(f.id)
            ? { ...f, status: 'Paid', receiptNo, paidAt: new Date().toISOString(), paymentMode: receipt.mode }
            : f
        )
      : [];

    const db = await this.prisma.forTenant(tenantId);
    await db.tenant.update({
      where: { id: tenantId },
      data: {
        systemSettings: {
          ...settings,
          feesErp: state,
          studentFeeLedger: ledger,
        } as any,
      },
    });

    await this.prisma.auditLog
      .create({
        data: {
          tenantId,
          action: 'STUDENT_FEE_PAID',
          resource: 'StudentFee',
          details: {
            studentId: body.studentId,
            studentName: receipt.studentName,
            month: receipt.month,
            amount: amountPaid,
            receiptNo,
            broadcastToParents: true,
          },
        },
      })
      .catch(() => {});

    return { success: true, receipt };
  }

  async revertReceipt(
    tenantId: string,
    actorName: string,
    body: { receiptId: string; reason?: string }
  ) {
    const { settings, state } = await this.getState(tenantId);
    const rcp = state.receipts.find((r) => r.id === body?.receiptId);
    if (!rcp) throw new NotFoundException('Receipt not found.');

    state.receipts = state.receipts.map((r) =>
      r.id === rcp.id ? { ...r, reverted: true } : r
    );
    const rev = {
      id: `rev-${Date.now()}`,
      revertedAt: new Date().toISOString(),
      familyId: rcp.familyId || '-',
      admissionNo: rcp.admissionNo,
      studentName: rcp.studentName,
      receiptNo: rcp.receiptNo,
      amount: rcp.paidAmount,
      reason: String(body?.reason || '').trim() || 'Admin Revert',
      isSibling: Boolean(rcp.isSibling),
      revertedBy: actorName,
    };
    state.reverts = [rev, ...state.reverts];

    const ledger: Array<Record<string, any>> = Array.isArray(settings.studentFeeLedger)
      ? settings.studentFeeLedger.map((f: Record<string, any>) =>
          f.receiptNo === rcp.receiptNo ? { ...f, status: 'Pending', receiptNo: null, paidAt: null } : f
        )
      : [];

    const db = await this.prisma.forTenant(tenantId);
    await db.tenant.update({
      where: { id: tenantId },
      data: {
        systemSettings: { ...settings, feesErp: state, studentFeeLedger: ledger } as any,
      },
    });

    return { success: true, revert: rev };
  }

  async saveDiscount(tenantId: string, actorName: string, body: any) {
    const amount = Number(body?.amount || 0);
    if (!body?.studentId || amount <= 0) {
      throw new BadRequestException('Select student and enter discount amount > 0.');
    }
    const { settings, state } = await this.getState(tenantId);
    const disc = {
      id: `disc-${Date.now()}`,
      studentId: body.studentId,
      admissionNo: body.admissionNo || '',
      studentName: body.studentName || '',
      className: body.className || '',
      rollNo: body.rollNo || '',
      feeHead: body.feeHead || 'TUITION FEE',
      discountType: body.discountType || 'Monthly Discount',
      amount,
      status: 'Approved',
      grantedBy: actorName,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    state.discounts = [disc, ...state.discounts];
    await this.saveState(tenantId, settings, state);
    return { success: true, discount: disc };
  }

  async saveCarryForward(
    tenantId: string,
    body: { entries?: Array<{ studentId: string; admissionNo: string; studentName: string; fatherName: string; amount: number }> }
  ) {
    const entries = Array.isArray(body?.entries) ? body.entries : [];
    const { settings, state } = await this.getState(tenantId);
    state.carryForwards = entries.filter((e) => Number(e.amount || 0) > 0);
    await this.saveState(tenantId, settings, state);
    return { success: true, savedCount: state.carryForwards.length };
  }

  async notifyDemandBill(
    tenantId: string,
    body: { studentIds?: string[]; month?: string; sendEmail?: boolean }
  ) {
    const ids = Array.isArray(body?.studentIds) ? body.studentIds : [];
    const month = body?.month || new Date().toISOString().slice(0, 7);
    const students = await this.prisma.student.findMany({
      where: {
        tenantId,
        status: 'ACTIVE',
        ...(ids.length > 0 ? { id: { in: ids } } : {}),
      },
      include: { guardians: { where: { isPrimary: true }, take: 1 } },
    });

    await this.prisma.auditLog
      .create({
        data: {
          tenantId,
          action: 'STUDENT_FEE_DUE',
          resource: 'StudentFee',
          details: {
            studentName: ids.length === 1 ? `${students[0]?.firstName || ''} ${students[0]?.lastName || ''}`.trim() : `${students.length} Students`,
            month,
            amount: 'Demand Bill',
            broadcastToParents: true,
          },
        },
      })
      .catch(() => {});

    let emailsSent = 0;
    if (body?.sendEmail && this.emailProvider) {
      for (const s of students) {
        const email = s.guardians[0]?.email;
        if (!email) continue;
        const res = await this.emailProvider
          .sendEmail({
            to: email,
            subject: `Fee Demand Bill Reminder (${month}) — ${s.firstName} ${s.lastName}`,
            html: `<p>Dear Parent,</p><p>This is a gentle reminder for the pending monthly fee demand bill for <strong>${s.firstName} ${s.lastName} (${s.admissionNo})</strong> for <strong>${month}</strong>. Please check your Parent Portal for details.</p>`,
          })
          .catch(() => ({ sent: false }));
        if ((res as { sent?: boolean })?.sent) emailsSent += 1;
      }
    }

    return { success: true, notifiedCount: students.length, emailsSent };
  }

  async saveSubscription(tenantId: string, actorName: string, body: any) {
    if (!body?.studentId) {
      throw new BadRequestException('Student is required.');
    }
    const { settings, state } = await this.getState(tenantId);
    const list = Array.isArray(state.subscriptions) ? state.subscriptions : [];
    const id = body.id || `sub-${Date.now()}`;
    const item = {
      id,
      studentId: body.studentId,
      studentName: body.studentName || 'Student',
      admissionNo: body.admissionNo || '',
      className: body.className || '',
      sectionName: body.sectionName || '',
      totalDue: Number(body.totalDue || 0),
      monthlyAmount: Number(body.monthlyAmount || 0),
      startDate: body.startDate || new Date().toISOString().slice(0, 10),
      nextPayment: body.nextPayment || new Date().toISOString().slice(0, 10),
      status: body.status || 'Active',
      provider: body.provider || 'Razorpay Auto',
      updatedBy: actorName,
    };
    const exists = list.some((s) => s.id === id);
    state.subscriptions = exists
      ? list.map((s) => (s.id === id ? item : s))
      : [item, ...list];
    await this.saveState(tenantId, settings, state);
    return { success: true, subscription: item };
  }

  async deleteSubscription(tenantId: string, id: string) {
    const { settings, state } = await this.getState(tenantId);
    const list = Array.isArray(state.subscriptions) ? state.subscriptions : [];
    state.subscriptions = list.filter((s) => s.id !== id);
    await this.saveState(tenantId, settings, state);
    return { success: true };
  }
}
