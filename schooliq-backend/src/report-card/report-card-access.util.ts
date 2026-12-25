import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service.js';

export const REPORT_CARD_SUBMODULES = [
  { key: 'dashboard', label: 'Examination Dashboard', path: '/examination/dashboard' },
  { key: 'configuration', label: 'Exam Configuration', path: '/examination/configuration' },
  { key: 'create-exam', label: 'Create Examination', path: '/examination/examinations' },
  { key: 'timetable', label: 'Exam Timetable', path: '/examination/timetable' },
  { key: 'admit-card', label: 'Admit Card Management', path: '/examination/admit-cards' },
  { key: 'fee-clearance', label: 'Fee Clearance & Due Fee', path: '/examination/fee-clearance' },
  { key: 'marks-entry', label: 'Marks Entry', path: '/examination/marks-entry' },
  { key: 'marks-verification', label: 'Marks Verification', path: '/examination/marks-verification' },
  { key: 'fill-report-card', label: 'Fill Report Card', path: '/examination/report-card-builder' },
  { key: 'approval', label: 'Report Card Approval', path: '/examination/live-report-cards' },
  { key: 'live-report-card', label: 'Live Report Card', path: '/examination/live-report-cards' },
  { key: 'mirror-report', label: 'Mirror Report & Analytics', path: '/examination/mirror-report' },
  { key: 'ai-insights', label: 'AI Academic Insights', path: '/examination/ai-insights' },
  { key: 'parent-portal', label: 'Parent Report Card Portal', path: '/portal/performance' },
  { key: 'digital-verification', label: 'Digital Marksheet Verification', path: '/verify' },
  { key: 'template-studio', label: 'Templates & Design Studio', path: '/examination/template-studio' },
  { key: 'notifications', label: 'Notifications & Automation', path: '/examination/notifications' },
  { key: 'settings', label: 'Examination Settings', path: '/examination/settings' },
  { key: 'audit-logs', label: 'Audit Logs & History', path: '/examination/audit' },
] as const;

export type ReportCardSubmoduleKey = (typeof REPORT_CARD_SUBMODULES)[number]['key'];

export const ALL_REPORT_CARD_SUBMODULE_KEYS: ReportCardSubmoduleKey[] =
  REPORT_CARD_SUBMODULES.map((s) => s.key);

export const REPORT_CARD_ADMIN_ROLES = ['PRINCIPAL', 'VICE_PRINCIPAL'] as const;
export const REPORT_CARD_STAFF_ROLES = [
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'TEACHER',
] as const;
export const REPORT_CARD_FEE_ROLES = [
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'FEE_ACCOUNTANT',
] as const;
export const REPORT_CARD_VIEW_ROLES = [
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'TEACHER',
  'FEE_ACCOUNTANT',
  'STUDENT',
  'PARENT',
] as const;

export interface TenantReportCardControlConfig {
  allowedSubmodules: string[];
  allowCustomTemplates: boolean;
  holdReportCardIfFeePending: boolean;
}

export async function isReportCardModuleEnabledForTenant(
  prisma: Pick<PrismaService, 'tenantModule'>,
  tenantId: string
): Promise<boolean> {
  if (typeof prisma?.tenantModule?.findFirst !== 'function') {
    return true;
  }
  const alloc = await prisma.tenantModule.findFirst({
    where: {
      tenantId,
      module: { key: { in: ['examinations', 'report-card'] } },
      isEnabled: true,
    },
    select: { isEnabled: true },
  });
  if (alloc) return true;

  // Allow default access only if no explicit disabling record exists
  const explicitDisabled = await prisma.tenantModule.findFirst({
    where: {
      tenantId,
      module: { key: { in: ['examinations', 'report-card'] } },
      isEnabled: false,
    },
    select: { isEnabled: true },
  });
  return !explicitDisabled;
}

export async function assertReportCardModuleEnabled(
  prisma: Pick<PrismaService, 'tenantModule'>,
  tenantId: string
): Promise<void> {
  const enabled = await isReportCardModuleEnabledForTenant(prisma, tenantId);
  if (!enabled) {
    throw new ForbiddenException(
      'Smart Examination & Report Card module is disabled for this school. Contact Master Admin.'
    );
  }
}

export async function getTenantReportCardControl(
  prisma: Pick<PrismaService, 'tenant'>,
  tenantId: string
): Promise<TenantReportCardControlConfig> {
  if (typeof prisma?.tenant?.findUnique !== 'function') {
    return {
      allowedSubmodules: [...ALL_REPORT_CARD_SUBMODULE_KEYS],
      allowCustomTemplates: true,
      holdReportCardIfFeePending: false,
    };
  }
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { systemSettings: true },
  });
  const sys =
    tenant?.systemSettings && typeof tenant.systemSettings === 'object'
      ? (tenant.systemSettings as Record<string, unknown>)
      : {};
  const ctrl =
    sys.reportCardControl && typeof sys.reportCardControl === 'object'
      ? (sys.reportCardControl as Record<string, unknown>)
      : null;

  const allowedSubmodules = Array.isArray(ctrl?.allowedSubmodules)
    ? ctrl.allowedSubmodules.map(String)
    : [...ALL_REPORT_CARD_SUBMODULE_KEYS];

  return {
    allowedSubmodules,
    allowCustomTemplates:
      typeof ctrl?.allowCustomTemplates === 'boolean'
        ? ctrl.allowCustomTemplates
        : true,
    holdReportCardIfFeePending:
      typeof ctrl?.holdReportCardIfFeePending === 'boolean'
        ? ctrl.holdReportCardIfFeePending
        : false,
  };
}

export async function assertReportCardSubmoduleEnabled(
  prisma: Pick<PrismaService, 'tenantModule' | 'tenant'>,
  tenantId: string,
  submodule: ReportCardSubmoduleKey
): Promise<void> {
  await assertReportCardModuleEnabled(prisma, tenantId);
  const ctrl = await getTenantReportCardControl(prisma, tenantId);
  if (!ctrl.allowedSubmodules.includes(submodule)) {
    throw new ForbiddenException(
      `Submodule "${submodule}" is not enabled for this school. Contact Master Admin.`
    );
  }
}
