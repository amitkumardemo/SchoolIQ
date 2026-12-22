import { ForbiddenException } from '@nestjs/common';
import type { JwtPayload } from './jwt.util.js';

export const SCHOOL_ADMIN_ROLES = ['PRINCIPAL', 'VICE_PRINCIPAL'] as const;
export const ADMISSIONS_ROLES = ['PRINCIPAL', 'VICE_PRINCIPAL'] as const;

export const ASSIGNABLE_SCHOOL_ROLES = [
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'TEACHER',
  'FEE_ACCOUNTANT',
  'TRANSPORT_MANAGER',
  'DRIVER',
  'LIBRARIAN',
  'GATE_OPERATOR',
  'STUDENT',
  'PARENT',
] as const;

export type AssignableSchoolRole = (typeof ASSIGNABLE_SCHOOL_ROLES)[number];

/**
 * Derive tenantId strictly from the verified JWT payload for school-scoped routes.
 * Enforces Platform Super Admin vs School User separation and rejects mismatched tenant params.
 */
export function resolveSchoolTenantId(
  user: JwtPayload,
  requestedTenantId?: string
): string {
  if (
    !user ||
    user.userType !== 'SCHOOL_USER' ||
    user.role === 'PLATFORM_SUPER_ADMIN'
  ) {
    throw new ForbiddenException(
      'School-level user session required. Platform Super Admin accounts cannot access school-scoped CRM routes directly.'
    );
  }

  if (!user.tenantId) {
    throw new ForbiddenException(
      'Authenticated user does not have an active school tenant context.'
    );
  }

  if (requestedTenantId && requestedTenantId.trim() !== user.tenantId) {
    throw new ForbiddenException(
      'Cross-tenant access denied. Requested tenant does not match authenticated session.'
    );
  }

  return user.tenantId;
}

