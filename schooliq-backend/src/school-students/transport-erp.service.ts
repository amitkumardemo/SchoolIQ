import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

const ALL_MONTHS = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'];
const DEFAULT_FREQUENCIES = [
  { id: 'freq-monthly', name: 'MONTHLY', months: ALL_MONTHS },
  { id: 'freq-onetime', name: 'ONE TIME', months: ['Apr'] },
  { id: 'freq-quarterly', name: 'QUARTERLY', months: ['Jun', 'Oct', 'Dec', 'Mar'] },
];

const DEFAULT_TRANSPORT_ROLE_PERMISSIONS: Record<string, Record<string, boolean>> = {
  PRINCIPAL: {
    routeMaster: true,
    routeAssign: true,
    routeList: true,
    vehicles: true,
    assignVehicle: true,
    pickupPoints: true,
    routePickupPoints: true,
  },
  SCHOOL_ADMIN: {
    routeMaster: true,
    routeAssign: true,
    routeList: true,
    vehicles: true,
    assignVehicle: true,
    pickupPoints: true,
    routePickupPoints: true,
  },
  TRANSPORT_MANAGER: {
    routeMaster: true,
    routeAssign: true,
    routeList: true,
    vehicles: true,
    assignVehicle: true,
    pickupPoints: true,
    routePickupPoints: true,
  },
  ACCOUNTANT: {
    routeMaster: false,
    routeAssign: true,
    routeList: true,
    vehicles: false,
    assignVehicle: false,
    pickupPoints: false,
    routePickupPoints: false,
  },
  TEACHER: {
    routeMaster: false,
    routeAssign: false,
    routeList: true,
    vehicles: false,
    assignVehicle: false,
    pickupPoints: false,
    routePickupPoints: false,
  },
};

export interface TransportErpState {
  routes: Array<Record<string, any>>;
  vehicles: Array<Record<string, any>>;
  pickupPoints: Array<Record<string, any>>;
  routePickupPoints: Array<Record<string, any>>;
  vehicleAssignments: Array<Record<string, any>>;
  studentAssignments: Array<Record<string, any>>;
  frequencies?: Array<Record<string, any>>;
  rolePermissions?: Record<string, Record<string, boolean>>;
}

@Injectable()
export class TransportErpService {
  constructor(private readonly prisma: PrismaService) {}

  private async getState(tenantId: string): Promise<{
    settings: Record<string, any>;
    state: TransportErpState;
  }> {
    const db = await this.prisma.forTenant(tenantId);
    const tenant = await db.tenant.findUnique({
      where: { id: tenantId },
      select: { systemSettings: true },
    });
    const settings = (tenant?.systemSettings as Record<string, any>) || {};
    const raw = (settings.transportErp as Partial<TransportErpState>) || {};
    const state: TransportErpState = {
      routes: Array.isArray(raw.routes) ? raw.routes : [],
      vehicles: Array.isArray(raw.vehicles) ? raw.vehicles : [],
      pickupPoints: Array.isArray(raw.pickupPoints) ? raw.pickupPoints : [],
      routePickupPoints: Array.isArray(raw.routePickupPoints) ? raw.routePickupPoints : [],
      vehicleAssignments: Array.isArray(raw.vehicleAssignments) ? raw.vehicleAssignments : [],
      studentAssignments: Array.isArray(raw.studentAssignments) ? raw.studentAssignments : [],
      frequencies:
        Array.isArray(raw.frequencies) && raw.frequencies.length > 0
          ? raw.frequencies
          : Array.isArray(settings?.feesErp?.frequencies) && settings.feesErp.frequencies.length > 0
            ? settings.feesErp.frequencies
            : DEFAULT_FREQUENCIES,
      rolePermissions:
        raw.rolePermissions && typeof raw.rolePermissions === 'object'
          ? raw.rolePermissions
          : DEFAULT_TRANSPORT_ROLE_PERMISSIONS,
    };
    return { settings, state };
  }

  private async saveState(
    tenantId: string,
    settings: Record<string, any>,
    state: TransportErpState
  ) {
    const db = await this.prisma.forTenant(tenantId);
    await db.tenant.update({
      where: { id: tenantId },
      data: {
        systemSettings: {
          ...settings,
          transportErp: state,
        } as any,
      },
    });
  }

  async getBootstrap(tenantId: string) {
    const db = await this.prisma.forTenant(tenantId);
    const [{ state }, students, classes] = await Promise.all([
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

    return {
      success: true,
      ...state,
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
        className: s.section?.class?.name || 'Unassigned',
        sectionName: s.section?.name || 'A',
        fatherName: s.guardians[0]?.fullName || '',
        guardianMobile: s.guardians[0]?.phone || '',
      })),
    };
  }

  async saveRoute(tenantId: string, body: any) {
    const routeName = String(body?.routeName || '').trim();
    if (!routeName) throw new BadRequestException('Route Name is required.');
    const { settings, state } = await this.getState(tenantId);
    const id = body?.id || `rt-${Date.now()}`;
    const months = Array.isArray(body?.months) ? body.months : ALL_MONTHS;
    const item = {
      id,
      routeName,
      routeCode: String(body?.routeCode || '').trim(),
      startPoint: String(body?.startPoint || '').trim(),
      endPoint: String(body?.endPoint || 'School Campus').trim(),
      monthlyFare: Number(body?.monthlyFare || 0),
      distanceKm: Number(body?.distanceKm || 0),
      frequency: String(body?.frequency || 'MONTHLY').trim(),
      months,
      status: body?.status || 'Active',
    };
    const exists = state.routes.some((r) => r.id === id);
    state.routes = exists
      ? state.routes.map((r) => (r.id === id ? item : r))
      : [item, ...state.routes];
    await this.saveState(tenantId, settings, state);
    return { success: true, route: item };
  }

  async saveFrequency(tenantId: string, body: any) {
    const name = String(body?.name || '').trim().toUpperCase();
    if (!name) throw new BadRequestException('Frequency Name is required.');
    const { settings, state } = await this.getState(tenantId);
    const list = Array.isArray(state.frequencies) ? state.frequencies : [...DEFAULT_FREQUENCIES];
    const id = body?.id || `freq-${Date.now()}`;
    const item = {
      id,
      name,
      months: Array.isArray(body?.months) ? body.months : [],
    };
    const exists = list.some((f) => f.id === id);
    state.frequencies = exists
      ? list.map((f) => (f.id === id ? item : f))
      : [...list, item];
    await this.saveState(tenantId, settings, state);
    return { success: true, frequency: item };
  }

  async deleteRoute(tenantId: string, id: string) {
    const { settings, state } = await this.getState(tenantId);
    state.routes = state.routes.filter((r) => r.id !== id);
    state.routePickupPoints = state.routePickupPoints.filter((rp) => rp.routeId !== id);
    state.vehicleAssignments = state.vehicleAssignments.filter((va) => va.routeId !== id);
    state.studentAssignments = state.studentAssignments.filter((sa) => sa.routeId !== id);
    await this.saveState(tenantId, settings, state);
    return { success: true };
  }

  async saveVehicle(tenantId: string, body: any) {
    const vehicleNo = String(body?.vehicleNo || '').trim().toUpperCase();
    if (!vehicleNo) throw new BadRequestException('Vehicle Number is required.');
    const { settings, state } = await this.getState(tenantId);
    const id = body?.id || `veh-${Date.now()}`;
    const item = {
      id,
      vehicleNo,
      model: String(body?.model || '').trim(),
      capacity: Number(body?.capacity || 40),
      driverName: String(body?.driverName || '').trim(),
      driverPhone: String(body?.driverPhone || '').trim(),
      driverUserId: String(body?.driverUserId || '').trim(),
      driverEmail: String(body?.driverEmail || '').trim(),
      licenseNo: String(body?.licenseNo || '').trim(),
      insuranceExpiry: String(body?.insuranceExpiry || '').trim(),
      status: body?.status || 'Active',
    };
    const exists = state.vehicles.some((v) => v.id === id);
    state.vehicles = exists
      ? state.vehicles.map((v) => (v.id === id ? item : v))
      : [item, ...state.vehicles];
    await this.saveState(tenantId, settings, state);
    return { success: true, vehicle: item };
  }

  async deleteVehicle(tenantId: string, id: string) {
    const { settings, state } = await this.getState(tenantId);
    state.vehicles = state.vehicles.filter((v) => v.id !== id);
    state.vehicleAssignments = state.vehicleAssignments.filter((va) => va.vehicleId !== id);
    await this.saveState(tenantId, settings, state);
    return { success: true };
  }

  async savePickupPoint(tenantId: string, body: any) {
    const name = String(body?.name || '').trim();
    if (!name) throw new BadRequestException('Pickup Point Name is required.');
    const { settings, state } = await this.getState(tenantId);
    const id = body?.id || `pp-${Date.now()}`;
    const item = {
      id,
      name,
      landmark: String(body?.landmark || '').trim(),
      monthlyFee: Number(body?.monthlyFee || 0),
      distanceKm: Number(body?.distanceKm || 0),
    };
    const exists = state.pickupPoints.some((p) => p.id === id);
    state.pickupPoints = exists
      ? state.pickupPoints.map((p) => (p.id === id ? item : p))
      : [item, ...state.pickupPoints];
    await this.saveState(tenantId, settings, state);
    return { success: true, pickupPoint: item };
  }

  async deletePickupPoint(tenantId: string, id: string) {
    const { settings, state } = await this.getState(tenantId);
    state.pickupPoints = state.pickupPoints.filter((p) => p.id !== id);
    state.routePickupPoints = state.routePickupPoints.filter((rp) => rp.pickupPointId !== id);
    await this.saveState(tenantId, settings, state);
    return { success: true };
  }

  async saveRoutePickupPoint(tenantId: string, body: any) {
    if (!body?.routeId || !body?.pickupPointId) {
      throw new BadRequestException('Route and Pickup Point are required.');
    }
    const { settings, state } = await this.getState(tenantId);
    const id = body?.id || `rpp-${Date.now()}`;
    const item = {
      id,
      routeId: body.routeId,
      pickupPointId: body.pickupPointId,
      sequence: Number(body?.sequence || 1),
      pickupTime: String(body?.pickupTime || '07:30').trim(),
      dropTime: String(body?.dropTime || '14:30').trim(),
      monthlyFee: Number(body?.monthlyFee || 0),
    };
    const exists = state.routePickupPoints.some((rp) => rp.id === id);
    state.routePickupPoints = exists
      ? state.routePickupPoints.map((rp) => (rp.id === id ? item : rp))
      : [...state.routePickupPoints, item];
    await this.saveState(tenantId, settings, state);
    return { success: true, routePickupPoint: item };
  }

  async deleteRoutePickupPoint(tenantId: string, id: string) {
    const { settings, state } = await this.getState(tenantId);
    state.routePickupPoints = state.routePickupPoints.filter((rp) => rp.id !== id);
    await this.saveState(tenantId, settings, state);
    return { success: true };
  }

  async assignVehicle(tenantId: string, body: any) {
    if (!body?.routeId || !body?.vehicleId) {
      throw new BadRequestException('Route and Vehicle are required.');
    }
    const { settings, state } = await this.getState(tenantId);
    const id = body?.id || `va-${Date.now()}`;
    const item = {
      id,
      routeId: body.routeId,
      vehicleId: body.vehicleId,
      shift: String(body?.shift || 'Morning & Afternoon').trim(),
      notes: String(body?.notes || '').trim(),
    };
    const exists = state.vehicleAssignments.some((va) => va.id === id);
    state.vehicleAssignments = exists
      ? state.vehicleAssignments.map((va) => (va.id === id ? item : va))
      : [item, ...state.vehicleAssignments];
    await this.saveState(tenantId, settings, state);
    return { success: true, vehicleAssignment: item };
  }

  async deleteVehicleAssignment(tenantId: string, id: string) {
    const { settings, state } = await this.getState(tenantId);
    state.vehicleAssignments = state.vehicleAssignments.filter((va) => va.id !== id);
    await this.saveState(tenantId, settings, state);
    return { success: true };
  }

  async assignStudents(
    tenantId: string,
    body: { studentIds?: string[]; routeId?: string; pickupPointId?: string; monthlyFee?: number }
  ) {
    const studentIds = Array.isArray(body?.studentIds) ? body.studentIds : [];
    if (studentIds.length === 0 || !body?.routeId) {
      throw new BadRequestException('Select students and a route.');
    }
    const { settings, state } = await this.getState(tenantId);
    const students = await this.prisma.student.findMany({
      where: { tenantId, id: { in: studentIds } },
      include: {
        section: { include: { class: true } },
        guardians: { orderBy: { isPrimary: 'desc' }, take: 1 },
      },
    });
    const route = state.routes.find((r) => r.id === body.routeId);
    const point = state.pickupPoints.find((p) => p.id === body.pickupPointId);
    const fee =
      Number(body?.monthlyFee) ||
      Number(point?.monthlyFee) ||
      Number(route?.monthlyFare) ||
      0;

    const remaining = state.studentAssignments.filter((sa) => !studentIds.includes(sa.studentId));
    const added = students.map((s) => ({
      id: `sa-${s.id}`,
      studentId: s.id,
      admissionNo: s.admissionNo,
      studentName: `${s.firstName} ${s.lastName}`.trim(),
      className: s.section?.class?.name || 'Unassigned',
      sectionName: s.section?.name || 'A',
      fatherName: s.guardians[0]?.fullName || '',
      guardianMobile: s.guardians[0]?.phone || '',
      routeId: body.routeId,
      pickupPointId: body.pickupPointId || '',
      monthlyFee: fee,
      status: 'Assigned',
    }));

    state.studentAssignments = [...added, ...remaining];
    await this.saveState(tenantId, settings, state);
    return { success: true, assignedCount: added.length };
  }

  async unassignStudents(tenantId: string, body: { studentIds?: string[] }) {
    const studentIds = Array.isArray(body?.studentIds) ? body.studentIds : [];
    const { settings, state } = await this.getState(tenantId);
    const before = state.studentAssignments.length;
    state.studentAssignments = state.studentAssignments.filter(
      (sa) => !studentIds.includes(sa.studentId)
    );
    await this.saveState(tenantId, settings, state);
    return { success: true, removedCount: before - state.studentAssignments.length };
  }

  async saveRolePermissions(
    tenantId: string,
    body: { rolePermissions?: Record<string, Record<string, boolean>> }
  ) {
    const { settings, state } = await this.getState(tenantId);
    state.rolePermissions =
      body?.rolePermissions && typeof body.rolePermissions === 'object'
        ? body.rolePermissions
        : DEFAULT_TRANSPORT_ROLE_PERMISSIONS;
    await this.saveState(tenantId, settings, state);
    return { success: true, rolePermissions: state.rolePermissions };
  }
}
