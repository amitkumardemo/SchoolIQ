import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { Prisma, RoleScope } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import {
  ASSIGNABLE_SCHOOL_ROLES,
  type AssignableSchoolRole,
} from '../auth/tenant-context.util.js';
import { EmailNotificationService } from '../notifications/email-notification.service.js';
import { EmailProviderService } from '../notifications/email-provider.service.js';

const MODULE_GUIDE_DESCRIPTIONS: Record<string, { label: string; guide: string }> = {
  attendance: {
    label: 'Attendance',
    guide: 'Open Attendance -> Select your assigned class & date -> Mark Present/Absent/Late and submit before the cutoff time.',
  },
  academics: {
    label: 'Class & Students',
    guide: 'Open Academics -> View your assigned class roster, student profiles, parent contact details, and academic history.',
  },
  omr_upload: {
    label: 'OMR Upload',
    guide: 'Open OMR / Assessments -> Select the exam -> Upload scanned OMR sheets or enter batch results for instant evaluation.',
  },
  timetable: {
    label: 'Timetable & Schedule',
    guide: 'Open Timetable -> View your weekly period schedule, room allocations, and any substitution alerts.',
  },
  exams: {
    label: 'Exams & Gradebook',
    guide: 'Open Exams -> Select subject & term -> Enter marks, remarks, and verify grade totals.',
  },
  homework: {
    label: 'Homework & LMS',
    guide: 'Open Homework / LMS -> Create assignments for your assigned classes and attach study materials.',
  },
  leaves: {
    label: 'Leave & Self-Service',
    guide: 'Open Staff -> Leave Management to submit leave requests, track approval status, and view attendance logs.',
  },
};

function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

@Injectable()
export class SchoolUsersService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notifications?: EmailNotificationService,
    @Optional() private readonly emailProvider?: EmailProviderService
  ) {}

  private validateAssignableRole(
    rawRole: string,
    actorRole: string
  ): AssignableSchoolRole {
    const normalizedRole = (rawRole || '').trim().toUpperCase();
    if (normalizedRole === 'PLATFORM_SUPER_ADMIN') {
      throw new ForbiddenException(
        'Cannot assign PLATFORM_SUPER_ADMIN from a school tenant workspace.'
      );
    }

    if (
      !ASSIGNABLE_SCHOOL_ROLES.includes(normalizedRole as AssignableSchoolRole)
    ) {
      throw new BadRequestException(
        `Invalid school role "${rawRole}". Allowed roles: ${ASSIGNABLE_SCHOOL_ROLES.join(', ')}`
      );
    }

    if (normalizedRole === 'PRINCIPAL' && actorRole !== 'PRINCIPAL') {
      throw new ForbiddenException(
        'Only a Principal can assign the PRINCIPAL role.'
      );
    }

    return normalizedRole as AssignableSchoolRole;
  }

  async listByTenant(tenantId: string) {
    const memberships = await this.prisma.tenantMembership.findMany({
      where: {
        tenantId,
        role: { not: 'PLATFORM_SUPER_ADMIN' },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        role: true,
        designation: true,
        assignedScope: true,
        isActive: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    return {
      success: true,
      count: memberships.length,
      users: memberships.map((m) => ({
        membershipId: m.id,
        userId: m.user.id,
        name: m.user.name,
        email: m.user.email,
        role: m.role,
        designation: m.designation,
        assignedScope: m.assignedScope,
        isActive: m.isActive,
        createdAt: m.createdAt,
      })),
    };
  }

  private async sendTeacherOnboardingEmail(params: {
    tenantId: string;
    recipientEmail: string;
    recipientName: string;
    role: string;
    designation: string;
    employeeId?: string;
    department?: string;
    password?: string;
    isExistingAccount: boolean;
    modules: string[];
    classes: string[];
    subjects: string[];
  }): Promise<{ sent: boolean; messageId?: string; error?: string }> {
    if (!this.emailProvider) {
      return { sent: false, error: 'Email provider is not available.' };
    }

    const tenant = await this.prisma.tenant
      .findUnique({
        where: { id: params.tenantId },
        select: { name: true, schoolCode: true },
      })
      .catch(() => null);

    const schoolName = tenant?.name || 'ANVAYROBO SchoolIQ';
    const portalBase = (
      process.env.NEXT_PUBLIC_APP_URL ||
      process.env.FRONTEND_URL ||
      'https://schooliqcrm.srpskanhra.com'
    ).replace(/\/+$/, '');
    const loginUrl = tenant?.schoolCode
      ? `${portalBase}/portal/${encodeURIComponent(tenant.schoolCode)}`
      : portalBase;

    const moduleGuideRows = (params.modules.length > 0 ? params.modules : ['attendance', 'academics'])
      .map((key) => {
        const meta = MODULE_GUIDE_DESCRIPTIONS[key] || {
          label: key,
          guide: `Access ${key} from your left sidebar navigation after signing in.`,
        };
        return `
          <tr>
            <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;vertical-align:top;width:32%;font-weight:600;color:#081B4B;font-size:13px;">
              ${escapeHtml(meta.label)}
            </td>
            <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;vertical-align:top;color:#475569;font-size:13px;line-height:1.5;">
              ${escapeHtml(meta.guide)}
            </td>
          </tr>`;
      })
      .join('');

    const classesText =
      params.classes.length > 0 ? params.classes.map(escapeHtml).join(', ') : 'To be assigned by Coordinator';
    const subjectsText =
      params.subjects.length > 0 ? params.subjects.map(escapeHtml).join(', ') : 'To be assigned by Coordinator';

    const html = `
<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#F4F7FC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0F172A;">
  <div style="max-width:640px;margin:24px auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;">
    <div style="background:#081B4B;padding:24px 28px;color:#FFFFFF;">
      <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#19D3AE;">
        ${escapeHtml(schoolName)} · Staff Onboarding
      </div>
      <h1 style="margin:6px 0 0;font-size:20px;font-weight:700;line-height:1.3;">
        Welcome to SchoolIQ, ${escapeHtml(params.recipientName)}!
      </h1>
      <p style="margin:6px 0 0;font-size:13px;color:#CBD5E1;">
        Your faculty/staff portal account, assigned modules, and quick-start guide manual are ready below.
      </p>
    </div>

    <div style="padding:24px 28px;">
      <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:16px 18px;margin-bottom:20px;">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#64748B;margin-bottom:10px;">
          1. Portal Login Credentials
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:13px;">
          <tr>
            <td style="padding:5px 0;color:#64748B;width:38%;">Portal URL</td>
            <td style="padding:5px 0;font-weight:600;"><a href="${escapeHtml(loginUrl)}" style="color:#2563EB;text-decoration:none;">${escapeHtml(loginUrl)}</a></td>
          </tr>
          <tr>
            <td style="padding:5px 0;color:#64748B;">User ID / Username</td>
            <td style="padding:5px 0;font-weight:700;color:#0F172A;font-family:monospace;">${escapeHtml(params.recipientEmail)}</td>
          </tr>
          <tr>
            <td style="padding:5px 0;color:#64748B;">Password</td>
            <td style="padding:5px 0;font-weight:700;color:#0F172A;font-family:monospace;">${
              params.isExistingAccount || !params.password
                ? 'Use your existing SchoolIQ password'
                : escapeHtml(params.password)
            }</td>
          </tr>
          ${
            params.employeeId
              ? `<tr><td style="padding:5px 0;color:#64748B;">Employee ID</td><td style="padding:5px 0;font-weight:600;font-family:monospace;">${escapeHtml(params.employeeId)}</td></tr>`
              : ''
          }
          <tr>
            <td style="padding:5px 0;color:#64748B;">Role &amp; Designation</td>
            <td style="padding:5px 0;font-weight:600;">${escapeHtml(params.role)} — ${escapeHtml(params.designation)}</td>
          </tr>
          ${
            params.department
              ? `<tr><td style="padding:5px 0;color:#64748B;">Department</td><td style="padding:5px 0;font-weight:600;">${escapeHtml(params.department)}</td></tr>`
              : ''
          }
        </table>
      </div>

      <div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:12px;padding:16px 18px;margin-bottom:20px;">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#1D4ED8;margin-bottom:8px;">
          2. Academic Allocation (Classes &amp; Subjects)
        </div>
        <div style="font-size:13px;color:#1E293B;line-height:1.6;">
          <div><strong>Assigned Classes:</strong> ${classesText}</div>
          <div style="margin-top:4px;"><strong>Assigned Subjects:</strong> ${subjectsText}</div>
        </div>
      </div>

      <div style="margin-bottom:20px;">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#64748B;margin-bottom:8px;">
          3. Assigned Modules &amp; Quick-Start Guide Manual
        </div>
        <table style="width:100%;border-collapse:collapse;border:1px solid #E2E8F0;border-radius:10px;overflow:hidden;">
          <thead>
            <tr style="background:#F8FAFC;">
              <th style="text-align:left;padding:9px 12px;font-size:11px;color:#64748B;border-bottom:1px solid #E2E8F0;">Module</th>
              <th style="text-align:left;padding:9px 12px;font-size:11px;color:#64748B;border-bottom:1px solid #E2E8F0;">How to Use</th>
            </tr>
          </thead>
          <tbody>
            ${moduleGuideRows}
          </tbody>
        </table>
      </div>

      <div style="background:#F0FDFA;border:1px solid #99F6E4;border-radius:12px;padding:14px 16px;font-size:12px;color:#115E59;line-height:1.6;">
        <strong>Getting Started Checklist:</strong><br/>
        1. Sign in at <a href="${escapeHtml(loginUrl)}" style="color:#0F766E;font-weight:600;">${escapeHtml(loginUrl)}</a> using your User ID and Password above.<br/>
        2. Change your temporary password immediately from <em>Profile / Account Settings</em>.<br/>
        3. Verify your assigned classes, subjects, and timetable from the left sidebar.<br/>
        4. For any module permission or login issue, contact your School Administrator.
      </div>
    </div>

    <div style="padding:14px 28px;background:#F8FAFC;border-top:1px solid #E2E8F0;font-size:11px;color:#64748B;text-align:center;">
      Automated onboarding guide from ${escapeHtml(schoolName)} · Powered by ANVAYROBO SchoolIQ
    </div>
  </div>
</body>
</html>`.trim();

    const result = await this.emailProvider.sendEmail({
      to: params.recipientEmail,
      subject: `Welcome to ${schoolName} — Login Credentials & Portal Guide Manual`,
      html,
    });

    return {
      sent: result.success,
      messageId: result.messageId,
      error: result.error,
    };
  }

  async createForTenant(
    tenantId: string,
    actor: JwtPayload,
    body: {
      name?: string;
      email?: string;
      password?: string;
      role?: string;
      designation?: string;
      employeeId?: string;
      department?: string;
      phone?: string;
      employmentType?: string;
      joiningDate?: string;
      avatarUrl?: string;
      biometricId?: string;
      reportingManager?: string;
      workLocation?: string;
      highestQualification?: string;
      experienceYears?: number;
      bloodGroup?: string;
      dateOfBirth?: string;
      address?: string;
      baseSalary?: number;
      modules?: string[];
      classes?: string[];
      subjects?: string[];
      sendWelcomeEmail?: boolean;
    }
  ) {
    const cleanName = (body?.name || '').trim();
    const cleanEmail = (body?.email || '').trim().toLowerCase();
    const cleanPassword = (body?.password || '').trim();
    const role = this.validateAssignableRole(body?.role || '', actor.role);
    const modules = Array.isArray(body?.modules) ? body.modules.map((m) => String(m).trim()).filter(Boolean) : [];
    const classes = Array.isArray(body?.classes) ? body.classes.map((c) => String(c).trim()).filter(Boolean) : [];
    const subjects = Array.isArray(body?.subjects) ? body.subjects.map((s) => String(s).trim()).filter(Boolean) : [];
    const employeeId = body?.employeeId?.trim() || undefined;
    const department = body?.department?.trim() || undefined;
    const phone = body?.phone?.trim() || undefined;
    const employmentType = body?.employmentType?.trim() || undefined;
    const joiningDate = body?.joiningDate?.trim() || undefined;
    const avatarUrl = typeof body?.avatarUrl === 'string' && body.avatarUrl.trim() ? body.avatarUrl.trim() : undefined;
    const biometricId = body?.biometricId?.trim() || undefined;
    const reportingManager = body?.reportingManager?.trim() || undefined;
    const workLocation = body?.workLocation?.trim() || undefined;
    const highestQualification = body?.highestQualification?.trim() || undefined;
    const experienceYears = typeof body?.experienceYears === 'number' ? body.experienceYears : undefined;
    const bloodGroup = body?.bloodGroup?.trim() || undefined;
    const dateOfBirth = body?.dateOfBirth?.trim() || undefined;
    const address = body?.address?.trim() || undefined;
    const baseSalary =
      typeof body?.baseSalary === 'number' && Number.isFinite(body.baseSalary)
        ? Math.max(0, body.baseSalary)
        : undefined;
    const assignedScope =
      modules.length > 0 ||
      classes.length > 0 ||
      subjects.length > 0 ||
      employeeId ||
      department ||
      phone ||
      employmentType ||
      joiningDate ||
      avatarUrl ||
      biometricId ||
      reportingManager ||
      workLocation ||
      highestQualification ||
      experienceYears !== undefined ||
      bloodGroup ||
      dateOfBirth ||
      address ||
      baseSalary !== undefined
        ? {
            ...(employeeId ? { employeeId } : {}),
            ...(department ? { department } : {}),
            ...(phone ? { phone } : {}),
            ...(employmentType ? { employmentType } : {}),
            ...(joiningDate ? { joiningDate } : {}),
            ...(avatarUrl ? { avatarUrl } : {}),
            ...(biometricId ? { biometricId } : {}),
            ...(reportingManager ? { reportingManager } : {}),
            ...(workLocation ? { workLocation } : {}),
            ...(highestQualification ? { highestQualification } : {}),
            ...(experienceYears !== undefined ? { experienceYears } : {}),
            ...(bloodGroup ? { bloodGroup } : {}),
            ...(dateOfBirth ? { dateOfBirth } : {}),
            ...(address ? { address } : {}),
            ...(baseSalary !== undefined ? { baseSalary } : {}),
            ...(modules.length > 0 ? { modules } : {}),
            ...(classes.length > 0 ? { classes } : {}),
            ...(subjects.length > 0 ? { subjects } : {}),
          }
        : undefined;

    if (!cleanName || !cleanEmail) {
      throw new BadRequestException('Name and email are required.');
    }

    const existingUser = await this.prisma.user.findUnique({
      where: { email: cleanEmail },
      include: {
        memberships: {
          where: { tenantId },
        },
      },
    });

    if (existingUser) {
      const duplicateRole = existingUser.memberships.find(
        (m) => m.role === (role as RoleScope)
      );
      if (duplicateRole) {
        throw new ConflictException(
          `User "${cleanEmail}" already holds role ${role} in this school.`
        );
      }

      const membership = await this.prisma.tenantMembership.create({
        data: {
          userId: existingUser.id,
          tenantId,
          role: role as RoleScope,
          designation: body?.designation?.trim() || role,
          assignedScope,
          isActive: true,
        },
      });

      try {
        await this.prisma.auditLog?.create({
          data: {
            tenantId,
            userId: actor.sub,
            action: 'SCHOOL_USER_CREATED',
            resource: 'TenantMembership',
            details: {
              targetUserId: existingUser.id,
              targetEmail: existingUser.email,
              role,
            },
          },
        });
      } catch {}

      const emailDelivery =
        body?.sendWelcomeEmail !== false
          ? await this.sendTeacherOnboardingEmail({
              tenantId,
              recipientEmail: existingUser.email,
              recipientName: existingUser.name,
              role: membership.role,
              designation: membership.designation || membership.role,
              employeeId,
              department,
              isExistingAccount: true,
              modules,
              classes,
              subjects,
            })
          : { sent: false };

      return {
        success: true,
        emailDelivery,
        user: {
          membershipId: membership.id,
          userId: existingUser.id,
          name: existingUser.name,
          email: existingUser.email,
          role: membership.role,
          designation: membership.designation,
          assignedScope: membership.assignedScope,
          isActive: membership.isActive,
        },
      };
    }

    if (cleanPassword.length < 8) {
      throw new BadRequestException(
        'Password must be at least 8 characters long for new school users.'
      );
    }

    const hashedPassword = await bcrypt.hash(cleanPassword, 10);

    const created = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: cleanName,
          email: cleanEmail,
          emailVerified: true,
          accounts: {
            create: {
              providerId: 'credential',
              accountId: cleanEmail,
              password: hashedPassword,
            },
          },
        },
      });

      const membership = await tx.tenantMembership.create({
        data: {
          userId: user.id,
          tenantId,
          role: role as RoleScope,
          designation: body?.designation?.trim() || role,
          assignedScope,
          isActive: true,
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId: actor.sub,
          action: 'SCHOOL_USER_CREATED',
          resource: 'TenantMembership',
          details: {
            targetUserId: user.id,
            targetEmail: user.email,
            role,
          },
        },
      });

      return { user, membership };
    });

    void this.notifications?.emit({
      eventKey: 'SCHOOL_USER_CREATED',
      tenantId,
      idempotencyKey: `SCHOOL_USER_CREATED:${created.membership.id}`,
      title: `New School User Added (${created.user.name} — ${created.membership.role})`,
      summary: `${created.user.name} (${created.user.email}) has been added to your school workspace with role ${created.membership.role}.`,
      actorUserId: actor.sub,
      actorEmail: actor.email,
      actorName: actor.name,
      audiences: ['PLATFORM_ADMIN', 'SCHOOL_ADMIN', 'ACTOR_USER'],
      extraRecipients: [
        {
          audience: 'ACTOR_USER',
          email: created.user.email,
          name: created.user.name,
          roleLabel: created.membership.role,
        },
      ],
      details: [
        { label: 'User Name', value: created.user.name },
        { label: 'Email', value: created.user.email },
        { label: 'Role', value: created.membership.role },
        { label: 'Designation', value: created.membership.designation || created.membership.role },
      ],
      ctaLabel: 'Manage School Users',
      ctaPath: '/settings/user-management',
    });

    const emailDelivery =
      body?.sendWelcomeEmail !== false
        ? await this.sendTeacherOnboardingEmail({
            tenantId,
            recipientEmail: created.user.email,
            recipientName: created.user.name,
            role: created.membership.role,
            designation: created.membership.designation || created.membership.role,
            employeeId,
            department,
            password: cleanPassword,
            isExistingAccount: false,
            modules,
            classes,
            subjects,
          })
        : { sent: false };

    return {
      success: true,
      emailDelivery,
      user: {
        membershipId: created.membership.id,
        userId: created.user.id,
        name: created.user.name,
        email: created.user.email,
        role: created.membership.role,
        designation: created.membership.designation,
        assignedScope: created.membership.assignedScope,
        isActive: created.membership.isActive,
      },
    };
  }

  async updateMembership(
    tenantId: string,
    actor: JwtPayload,
    membershipId: string,
    body: {
      name?: string;
      role?: string;
      designation?: string;
      isActive?: boolean;
      assignedScope?: Record<string, unknown>;
    }
  ) {
    const existing = await this.prisma.tenantMembership.findFirst({
      where: {
        id: membershipId,
        tenantId,
      },
    });

    if (!existing) {
      throw new NotFoundException(
        `School membership "${membershipId}" was not found in this tenant.`
      );
    }

    const updateData: {
      role?: RoleScope;
      designation?: string;
      isActive?: boolean;
      assignedScope?: Prisma.InputJsonValue;
    } = {};

    if (body?.role !== undefined) {
      updateData.role = this.validateAssignableRole(
        body.role,
        actor.role
      ) as RoleScope;
    }

    if (body?.designation !== undefined) {
      updateData.designation = body.designation.trim();
    }

    if (body?.isActive !== undefined) {
      if (existing.userId === actor.sub && body.isActive === false) {
        throw new BadRequestException(
          'You cannot deactivate your own active session membership.'
        );
      }
      updateData.isActive = Boolean(body.isActive);
    }

    if (body?.assignedScope && typeof body.assignedScope === 'object') {
      const prevScope =
        existing.assignedScope && typeof existing.assignedScope === 'object'
          ? (existing.assignedScope as Record<string, unknown>)
          : {};
      updateData.assignedScope = {
        ...prevScope,
        ...body.assignedScope,
      } as Prisma.InputJsonValue;
    }

    if (typeof body?.name === 'string' && body.name.trim()) {
      await this.prisma.user.update({
        where: { id: existing.userId },
        data: { name: body.name.trim() },
      });
    }

    const updated = await this.prisma.tenantMembership.update({
      where: { id: existing.id },
      data: updateData,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    try {
      await this.prisma.auditLog?.create({
        data: {
          tenantId,
          userId: actor.sub,
          action: 'SCHOOL_USER_ROLE_UPDATED',
          resource: 'TenantMembership',
          details: {
            membershipId: updated.id,
            targetUserId: updated.user.id,
            targetEmail: updated.user.email,
            role: updated.role,
            isActive: updated.isActive,
          },
        },
      });
    } catch {}

    const deactivated = body?.isActive === false && existing.isActive === true;
    void this.notifications?.emit({
      eventKey: deactivated ? 'SCHOOL_USER_DEACTIVATED' : 'SCHOOL_USER_ROLE_UPDATED',
      tenantId,
      idempotencyKey: `SCHOOL_USER_UPDATE:${updated.id}:${updated.role}:${updated.isActive}:${Date.now()}`,
      title: deactivated
        ? `User Access Deactivated (${updated.user.name})`
        : `User Role & Access Updated (${updated.user.name})`,
      summary: deactivated
        ? `Portal access for ${updated.user.name} (${updated.user.email}) has been deactivated by ${actor.email}.`
        : `${updated.user.name} (${updated.user.email}) now holds role ${updated.role} (${updated.designation || updated.role}).`,
      actorUserId: actor.sub,
      actorEmail: actor.email,
      actorName: actor.name,
      audiences: deactivated
        ? ['PLATFORM_ADMIN', 'SCHOOL_ADMIN', 'ACTOR_USER']
        : ['SCHOOL_ADMIN', 'ACTOR_USER'],
      extraRecipients: [
        {
          audience: 'ACTOR_USER',
          email: updated.user.email,
          name: updated.user.name,
          roleLabel: updated.role,
        },
      ],
      details: [
        { label: 'User Email', value: updated.user.email },
        { label: 'Role', value: updated.role },
        { label: 'Account Status', value: updated.isActive ? 'ACTIVE' : 'INACTIVE' },
      ],
      ctaLabel: 'Open User Management',
      ctaPath: '/settings/user-management',
    });

    return {
      success: true,
      user: {
        membershipId: updated.id,
        userId: updated.user.id,
        name: updated.user.name,
        email: updated.user.email,
        role: updated.role,
        designation: updated.designation,
        isActive: updated.isActive,
      },
    };
  }

  async deleteMembership(
    tenantId: string,
    actor: JwtPayload,
    membershipId: string
  ) {
    const existing = await this.prisma.tenantMembership.findFirst({
      where: { id: membershipId, tenantId },
    });
    if (!existing) {
      throw new NotFoundException('Staff member not found.');
    }
    if (existing.userId === actor.sub) {
      throw new BadRequestException('You cannot delete your own active account.');
    }
    await this.prisma.tenantMembership.delete({ where: { id: existing.id } });
    return { success: true };
  }
}

