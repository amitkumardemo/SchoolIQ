import { BadRequestException, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';

interface WorkspaceState {
  notices: Array<{
    id: string;
    title: string;
    audience: string;
    channel: string;
    message: string;
    createdBy: string;
    createdAt: string;
  }>;
  ptms: Array<{
    id: string;
    title: string;
    date: string;
    timeSlot: string;
    className: string;
    venue: string;
    status: string;
  }>;
  books: Array<{
    id: string;
    title: string;
    author: string;
    isbn: string;
    category: string;
    copiesTotal: number;
    copiesAvailable: number;
  }>;
  bookIssues: Array<{
    id: string;
    bookId: string;
    bookTitle: string;
    borrowerName: string;
    borrowerRole: string;
    issueDate: string;
    dueDate: string;
    status: 'Issued' | 'Returned';
  }>;
  inventory: Array<{
    id: string;
    itemName: string;
    category: string;
    quantity: number;
    unit: string;
    location: string;
    condition: string;
  }>;
  gatePasses: Array<{
    id: string;
    passNo: string;
    passType: string;
    personName: string;
    phone: string;
    idProof: string;
    purpose: string;
    whomToMeet: string;
    vehicleNo: string;
    entryTime: string;
    exitTime: string;
    status: 'IN' | 'OUT';
    issuedBy: string;
  }>;
}

const DEFAULT_WORKSPACE: WorkspaceState = {
  notices: [],
  ptms: [],
  books: [],
  bookIssues: [],
  inventory: [],
  gatePasses: [],
};

@Injectable()
export class SchoolWorkspaceService {
  constructor(private readonly prisma: PrismaService) {}

  private async getState(tenantId: string): Promise<{
    settings: Record<string, any>;
    ws: WorkspaceState;
  }> {
    const db = await this.prisma.forTenant(tenantId);
    const tenant = await db.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const settings =
      tenant?.systemSettings && typeof tenant.systemSettings === 'object'
        ? (tenant.systemSettings as Record<string, any>)
        : {};
    const saved = settings.workspaceErp || {};
    const ws: WorkspaceState = {
      notices: Array.isArray(saved.notices) ? saved.notices : DEFAULT_WORKSPACE.notices,
      ptms: Array.isArray(saved.ptms) ? saved.ptms : DEFAULT_WORKSPACE.ptms,
      books: Array.isArray(saved.books) ? saved.books : DEFAULT_WORKSPACE.books,
      bookIssues: Array.isArray(saved.bookIssues) ? saved.bookIssues : DEFAULT_WORKSPACE.bookIssues,
      inventory: Array.isArray(saved.inventory) ? saved.inventory : DEFAULT_WORKSPACE.inventory,
      gatePasses: Array.isArray(saved.gatePasses) ? saved.gatePasses : DEFAULT_WORKSPACE.gatePasses,
    };
    return { settings, ws };
  }

  private async saveState(
    tenantId: string,
    settings: Record<string, any>,
    ws: WorkspaceState
  ) {
    const db = await this.prisma.forTenant(tenantId);
    await db.tenant.update({
      where: { id: tenantId },
      data: {
        systemSettings: {
          ...settings,
          workspaceErp: ws,
        } as unknown as Prisma.InputJsonValue,
      },
    });
  }

  // ---- COMMUNICATION ----
  async getCommunicationBootstrap(tenantId: string) {
    const { ws } = await this.getState(tenantId);
    return { success: true, notices: ws.notices, ptms: ws.ptms };
  }

  async saveNotice(tenantId: string, actorName: string, body: any) {
    const title = String(body?.title || '').trim();
    const message = String(body?.message || '').trim();
    if (!title || !message) {
      throw new BadRequestException('Notice title and message are required.');
    }
    const { settings, ws } = await this.getState(tenantId);
    const id = body?.id || `not-${Date.now()}`;
    const item = {
      id,
      title,
      audience: String(body?.audience || 'All Parents & Staff').trim(),
      channel: String(body?.channel || 'Portal + Email').trim(),
      message,
      createdBy: actorName || 'School Admin',
      createdAt: new Date().toISOString(),
    };
    ws.notices = [item, ...ws.notices.filter((n) => n.id !== id)];
    await this.saveState(tenantId, settings, ws);
    return { success: true, notice: item };
  }

  async deleteNotice(tenantId: string, id: string) {
    const { settings, ws } = await this.getState(tenantId);
    ws.notices = ws.notices.filter((n) => n.id !== id);
    await this.saveState(tenantId, settings, ws);
    return { success: true };
  }

  async savePtm(tenantId: string, body: any) {
    const title = String(body?.title || '').trim();
    if (!title) throw new BadRequestException('PTM title is required.');
    const { settings, ws } = await this.getState(tenantId);
    const id = body?.id || `ptm-${Date.now()}`;
    const item = {
      id,
      title,
      date: String(body?.date || '').trim(),
      timeSlot: String(body?.timeSlot || '09:00 AM - 01:00 PM').trim(),
      className: String(body?.className || 'All Classes').trim(),
      venue: String(body?.venue || 'School Campus').trim(),
      status: String(body?.status || 'Scheduled').trim(),
    };
    ws.ptms = [item, ...ws.ptms.filter((p) => p.id !== id)];
    await this.saveState(tenantId, settings, ws);
    return { success: true, ptm: item };
  }

  async deletePtm(tenantId: string, id: string) {
    const { settings, ws } = await this.getState(tenantId);
    ws.ptms = ws.ptms.filter((p) => p.id !== id);
    await this.saveState(tenantId, settings, ws);
    return { success: true };
  }

  // ---- OPERATIONS & LIBRARY ----
  async getOperationsBootstrap(tenantId: string) {
    const { ws } = await this.getState(tenantId);
    return {
      success: true,
      books: ws.books,
      bookIssues: ws.bookIssues,
      inventory: ws.inventory,
    };
  }

  async saveBook(tenantId: string, body: any) {
    const title = String(body?.title || '').trim();
    if (!title) throw new BadRequestException('Book title is required.');
    const { settings, ws } = await this.getState(tenantId);
    const id = body?.id || `bk-${Date.now()}`;
    const copiesTotal = Math.max(1, Number(body?.copiesTotal || 1));
    const item = {
      id,
      title,
      author: String(body?.author || 'Unknown').trim(),
      isbn: String(body?.isbn || '').trim(),
      category: String(body?.category || 'Academic').trim(),
      copiesTotal,
      copiesAvailable: Number(body?.copiesAvailable ?? copiesTotal),
    };
    ws.books = [item, ...ws.books.filter((b) => b.id !== id)];
    await this.saveState(tenantId, settings, ws);
    return { success: true, book: item };
  }

  async deleteBook(tenantId: string, id: string) {
    const { settings, ws } = await this.getState(tenantId);
    ws.books = ws.books.filter((b) => b.id !== id);
    await this.saveState(tenantId, settings, ws);
    return { success: true };
  }

  async issueBook(tenantId: string, body: any) {
    const bookId = String(body?.bookId || '').trim();
    const borrowerName = String(body?.borrowerName || '').trim();
    if (!bookId || !borrowerName) {
      throw new BadRequestException('Book and borrower name are required.');
    }
    const { settings, ws } = await this.getState(tenantId);
    const book = ws.books.find((b) => b.id === bookId);
    if (!book) throw new BadRequestException('Selected book not found.');
    if (book.copiesAvailable <= 0) {
      throw new BadRequestException('No available copies left for this book.');
    }
    book.copiesAvailable -= 1;
    const issue = {
      id: `iss-${Date.now()}`,
      bookId: book.id,
      bookTitle: book.title,
      borrowerName,
      borrowerRole: String(body?.borrowerRole || 'Student').trim(),
      issueDate: new Date().toISOString().slice(0, 10),
      dueDate: String(body?.dueDate || '').trim(),
      status: 'Issued' as const,
    };
    ws.bookIssues = [issue, ...ws.bookIssues];
    await this.saveState(tenantId, settings, ws);
    return { success: true, issue };
  }

  async returnBook(tenantId: string, issueId: string) {
    const { settings, ws } = await this.getState(tenantId);
    const issue = ws.bookIssues.find((i) => i.id === issueId);
    if (!issue) throw new BadRequestException('Issue record not found.');
    if (issue.status !== 'Returned') {
      issue.status = 'Returned';
      const book = ws.books.find((b) => b.id === issue.bookId);
      if (book && book.copiesAvailable < book.copiesTotal) {
        book.copiesAvailable += 1;
      }
    }
    await this.saveState(tenantId, settings, ws);
    return { success: true };
  }

  async saveInventoryItem(tenantId: string, body: any) {
    const itemName = String(body?.itemName || '').trim();
    if (!itemName) throw new BadRequestException('Item name is required.');
    const { settings, ws } = await this.getState(tenantId);
    const id = body?.id || `inv-${Date.now()}`;
    const item = {
      id,
      itemName,
      category: String(body?.category || 'General').trim(),
      quantity: Math.max(0, Number(body?.quantity ?? 1)),
      unit: String(body?.unit || 'Units').trim(),
      location: String(body?.location || 'Main Store').trim(),
      condition: String(body?.condition || 'Good').trim(),
    };
    ws.inventory = [item, ...ws.inventory.filter((i) => i.id !== id)];
    await this.saveState(tenantId, settings, ws);
    return { success: true, item };
  }

  async deleteInventoryItem(tenantId: string, id: string) {
    const { settings, ws } = await this.getState(tenantId);
    ws.inventory = ws.inventory.filter((i) => i.id !== id);
    await this.saveState(tenantId, settings, ws);
    return { success: true };
  }

  // ---- GATEPASS (ENTRY & EXIT) ----
  async getGatePasses(tenantId: string) {
    const { ws } = await this.getState(tenantId);
    return { success: true, passes: ws.gatePasses };
  }

  async createGatePass(tenantId: string, actorName: string, body: any) {
    const personName = String(body?.personName || '').trim();
    const purpose = String(body?.purpose || '').trim();
    if (!personName || !purpose) {
      throw new BadRequestException('Person name and purpose are required.');
    }
    const { settings, ws } = await this.getState(tenantId);
    const seq = ws.gatePasses.length + 1;
    const passNo = `GP-${new Date().getFullYear()}-${String(seq).padStart(4, '0')}`;
    const passType = String(body?.passType || 'Visitor Entry').trim();
    const isExitPass = passType === 'Student Early Exit' || passType === 'Staff Exit';
    const nowIso = new Date().toISOString();
    const item = {
      id: `gp-${Date.now()}`,
      passNo,
      passType,
      personName,
      phone: String(body?.phone || '').trim(),
      idProof: String(body?.idProof || '').trim(),
      purpose,
      whomToMeet: String(body?.whomToMeet || '').trim(),
      vehicleNo: String(body?.vehicleNo || '').trim().toUpperCase(),
      entryTime: nowIso,
      exitTime: isExitPass ? nowIso : '',
      status: (isExitPass ? 'OUT' : 'IN') as 'IN' | 'OUT',
      issuedBy: actorName || 'Gate Operator',
    };
    ws.gatePasses = [item, ...ws.gatePasses];
    await this.saveState(tenantId, settings, ws);
    return { success: true, pass: item };
  }

  async markGatePassExit(tenantId: string, id: string) {
    const { settings, ws } = await this.getState(tenantId);
    const target = ws.gatePasses.find((g) => g.id === id);
    if (!target) throw new BadRequestException('GatePass record not found.');
    target.status = 'OUT';
    target.exitTime = new Date().toISOString();
    await this.saveState(tenantId, settings, ws);
    return { success: true, pass: target };
  }

  async deleteGatePass(tenantId: string, id: string) {
    const { settings, ws } = await this.getState(tenantId);
    ws.gatePasses = ws.gatePasses.filter((g) => g.id !== id);
    await this.saveState(tenantId, settings, ws);
    return { success: true };
  }

  // ---- AI INTELLIGENCE (LIVE DB METRICS & QUERY) ----
  async getAiInsights(tenantId: string) {
    const [tenant, studentCount, staffCount, enquiryCount, classCount] = await Promise.all([
      this.prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { name: true, schoolCode: true, systemSettings: true },
      }),
      this.prisma.student.count({ where: { tenantId, status: 'ACTIVE' } }),
      this.prisma.tenantMembership.count({ where: { tenantId, isActive: true } }),
      this.prisma.enquiry.count({ where: { tenantId } }),
      this.prisma.class.count({ where: { tenantId } }),
    ]);

    const settings =
      tenant?.systemSettings && typeof tenant.systemSettings === 'object'
        ? (tenant.systemSettings as Record<string, any>)
        : {};
    const feesReceipts = Array.isArray(settings.feesErp?.receipts) ? settings.feesErp.receipts : [];
    const totalCollected = feesReceipts.reduce(
      (sum: number, r: any) => sum + Number(r?.paidAmount || 0),
      0
    );
    const transportVehicles = Array.isArray(settings.transportErp?.vehicles)
      ? settings.transportErp.vehicles.length
      : 0;

    return {
      success: true,
      schoolName: tenant?.name || 'School',
      metrics: {
        activeStudents: studentCount,
        activeStaff: staffCount,
        totalEnquiries: enquiryCount,
        totalClasses: classCount,
        totalFeeCollected: totalCollected,
        totalVehicles: transportVehicles,
      },
      recommendations: [
        {
          id: 'rec-adm',
          title: 'Admissions Conversion Opportunity',
          detail: `You currently have ${enquiryCount} admission enquiries recorded. Follow up with pending leads to boost enrollment.`,
          priority: enquiryCount > 0 ? 'High' : 'Normal',
        },
        {
          id: 'rec-fee',
          title: 'Fee Collection Summary',
          detail: `Total recorded fee receipts amount to ₹${totalCollected.toLocaleString('en-IN')} across ${feesReceipts.length} transactions.`,
          priority: 'Info',
        },
        {
          id: 'rec-fleet',
          title: 'Campus Fleet Readiness',
          detail: `${transportVehicles} vehicle(s) registered in Transport ERP for ${studentCount} active students.`,
          priority: 'Normal',
        },
      ],
    };
  }

  async askAiAssistant(tenantId: string, prompt: string) {
    const cleanPrompt = String(prompt || '').trim();
    if (!cleanPrompt) throw new BadRequestException('Question is required.');
    const insights = await this.getAiInsights(tenantId);
    const m = insights.metrics;
    const lower = cleanPrompt.toLowerCase();

    let answer = `Live SchoolIQ Summary for ${insights.schoolName}: ${m.activeStudents} active students, ${m.activeStaff} active staff accounts, ${m.totalClasses} classes, ${m.totalEnquiries} admission enquiries, ₹${m.totalFeeCollected.toLocaleString('en-IN')} fees collected, and ${m.totalVehicles} transport vehicles.`;

    if (lower.includes('fee') || lower.includes('money') || lower.includes('collect')) {
      answer = `For ${insights.schoolName}, total fee collected in Fees ERP is ₹${m.totalFeeCollected.toLocaleString('en-IN')}. You can inspect detailed receipts under Fees → Fees Report.`;
    } else if (lower.includes('student') || lower.includes('admis') || lower.includes('enquir')) {
      answer = `${insights.schoolName} currently has ${m.activeStudents} active students across ${m.totalClasses} classes, with ${m.totalEnquiries} total admission enquiries in the CRM.`;
    } else if (lower.includes('bus') || lower.includes('transport') || lower.includes('driver')) {
      answer = `${insights.schoolName} has ${m.totalVehicles} registered vehicle(s) in Transport ERP. Manage drivers and routes under Transport → Vehicles & Assign Vehicle.`;
    }

    return { success: true, answer, metrics: m };
  }
}
