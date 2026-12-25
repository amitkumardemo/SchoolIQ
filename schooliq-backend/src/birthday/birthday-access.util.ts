import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service.js';

export const BIRTHDAY_SUBMODULES = [
  { key: 'dashboard', label: 'Birthday Dashboard', path: '/birthday/dashboard' },
  { key: 'students', label: 'Student Birthdays', path: '/birthday/students' },
  { key: 'staff', label: 'Staff Birthdays', path: '/birthday/staff' },
  { key: 'card-studio', label: 'Birthday Card Studio', path: '/birthday/card-studio' },
  { key: 'template-assignment', label: 'Template Assignment', path: '/birthday/template-assignment' },
  { key: 'messages', label: 'Message Customization', path: '/birthday/messages' },
  { key: 'scheduler', label: 'Auto Wish Scheduler', path: '/birthday/scheduler' },
  { key: 'history', label: 'Delivery History', path: '/birthday/history' },
  { key: 'credentials', label: 'Credentials Vault', path: '/birthday/credentials' },
  { key: 'settings', label: 'Birthday Settings', path: '/birthday/settings' },
] as const;

export type BirthdaySubmoduleKey = (typeof BIRTHDAY_SUBMODULES)[number]['key'];

export const ALL_BIRTHDAY_SUBMODULE_KEYS: BirthdaySubmoduleKey[] =
  BIRTHDAY_SUBMODULES.map((s) => s.key);

export interface TenantBirthdayControlConfig {
  allowedSubmodules: string[];
  allowCustomArtworkUpload: boolean;
}

export async function isBirthdayModuleEnabledForTenant(
  prisma: Pick<PrismaService, 'tenantModule'>,
  tenantId: string
): Promise<boolean> {
  if (typeof prisma?.tenantModule?.findFirst !== 'function') {
    return false;
  }
  const alloc = await prisma.tenantModule.findFirst({
    where: {
      tenantId,
      module: { key: 'birthday' },
    },
    select: { isEnabled: true },
  });
  return Boolean(alloc && alloc.isEnabled === true);
}

export async function assertBirthdayModuleEnabled(
  prisma: Pick<PrismaService, 'tenantModule'>,
  tenantId: string
): Promise<void> {
  const enabled = await isBirthdayModuleEnabledForTenant(prisma, tenantId);
  if (!enabled) {
    throw new ForbiddenException(
      'Birthday Automation module is not assigned/enabled for this school. Contact Master Admin.'
    );
  }
}

export async function getTenantBirthdayControl(
  prisma: Pick<PrismaService, 'tenant'>,
  tenantId: string
): Promise<TenantBirthdayControlConfig> {
  if (typeof prisma?.tenant?.findUnique !== 'function') {
    return {
      allowedSubmodules: [...ALL_BIRTHDAY_SUBMODULE_KEYS],
      allowCustomArtworkUpload: true,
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
    sys.birthdayControl && typeof sys.birthdayControl === 'object'
      ? (sys.birthdayControl as Record<string, unknown>)
      : null;

  const allowedSubmodules = Array.isArray(ctrl?.allowedSubmodules)
    ? ctrl.allowedSubmodules.map(String)
    : [...ALL_BIRTHDAY_SUBMODULE_KEYS];

  const allowCustomArtworkUpload =
    typeof ctrl?.allowCustomArtworkUpload === 'boolean'
      ? ctrl.allowCustomArtworkUpload
      : false;

  return {
    allowedSubmodules,
    allowCustomArtworkUpload,
  };
}

export async function assertBirthdaySubmoduleEnabled(
  prisma: Pick<PrismaService, 'tenantModule' | 'tenant'>,
  tenantId: string,
  submodule: BirthdaySubmoduleKey
): Promise<TenantBirthdayControlConfig> {
  await assertBirthdayModuleEnabled(prisma, tenantId);
  const ctrl = await getTenantBirthdayControl(prisma, tenantId);
  if (!ctrl.allowedSubmodules.includes(submodule)) {
    throw new ForbiddenException(
      `Birthday submodule "${submodule}" is disabled for this school by Master Admin.`
    );
  }
  return ctrl;
}

export async function assertBirthdayAnySubmodule(
  prisma: Pick<PrismaService, 'tenantModule' | 'tenant'>,
  tenantId: string,
  submodules: readonly BirthdaySubmoduleKey[]
): Promise<TenantBirthdayControlConfig> {
  await assertBirthdayModuleEnabled(prisma, tenantId);
  const ctrl = await getTenantBirthdayControl(prisma, tenantId);
  const allowed = submodules.some((s) => ctrl.allowedSubmodules.includes(s));
  if (!allowed) {
    throw new ForbiddenException(
      `Birthday submodules (${submodules.join(', ')}) are disabled for this school by Master Admin.`
    );
  }
  return ctrl;
}
