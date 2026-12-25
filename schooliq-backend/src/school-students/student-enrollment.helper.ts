import { createHash, randomBytes } from 'node:crypto';
import type { Prisma } from '@prisma/client';

export function parseNumericGrade(className: string): number {
  const clean = (className || '').trim().toLowerCase();
  if (clean.includes('nursery') || clean.includes('play') || clean.includes('pre')) return 0;
  if (clean.includes('lkg') || clean.includes('kg1') || clean.includes('jr')) return -2;
  if (clean.includes('ukg') || clean.includes('kg2') || clean.includes('sr') || clean === 'kg') {
    return -1;
  }
  const numMatch = clean.match(/\d+/);
  return numMatch ? Number(numMatch[0]) : 1;
}

export function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const parts = (fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: 'Student', lastName: '-' };
  if (parts.length === 1) return { firstName: parts[0], lastName: '-' };
  return {
    firstName: parts.slice(0, -1).join(' '),
    lastName: parts[parts.length - 1],
  };
}

export function sanitizeMediaUrl(url?: string | null): string | null {
  const clean = (url || '').trim();
  if (!clean || clean.startsWith('data:')) return null;
  return clean;
}

export async function resolveOrCreateBranchAndSession(
  tx: Prisma.TransactionClient,
  tenantId: string,
  options?: { branchName?: string; academicSessionId?: string; sessionName?: string }
) {
  let branch = options?.branchName
    ? await tx.branch.findFirst({
        where: { tenantId, name: { equals: options.branchName.trim(), mode: 'insensitive' } },
      })
    : null;

  if (!branch) {
    branch = await tx.branch.findFirst({ where: { tenantId, isMain: true } });
  }
  if (!branch) {
    branch = await tx.branch.findFirst({ where: { tenantId } });
  }
  if (!branch) {
    branch = await tx.branch.create({
      data: {
        tenantId,
        name: options?.branchName?.trim() || 'Main Campus',
        code: 'MAIN',
        isMain: true,
      },
    });
  }

  let session = options?.academicSessionId
    ? await tx.academicSession.findFirst({
        where: { id: options.academicSessionId, tenantId },
      })
    : options?.sessionName?.trim()
      ? await tx.academicSession.findFirst({
          where: {
            tenantId,
            name: { equals: options.sessionName.trim(), mode: 'insensitive' },
          },
        })
      : await tx.academicSession.findFirst({
          where: { tenantId, isCurrent: true },
        });

  if (!session && !options?.sessionName?.trim()) {
    session = await tx.academicSession.findFirst({
      where: { tenantId },
      orderBy: { startDate: 'desc' },
    });
  }

  if (!session) {
    const fallbackYear = new Date().getUTCFullYear();
    const customName = options?.sessionName?.trim() || `${fallbackYear}-${fallbackYear + 1}`;
    const startYearMatch = customName.match(/\d{4}/);
    const startYear = startYearMatch ? Number(startYearMatch[0]) : fallbackYear;
    session = await tx.academicSession.create({
      data: {
        tenantId,
        name: customName,
        startDate: new Date(Date.UTC(startYear, 3, 1)),
        endDate: new Date(Date.UTC(startYear + 1, 2, 31, 23, 59, 59, 999)),
        isCurrent: true,
      },
    });
  }

  return { branch, session };
}

export async function syncAcademicsErpClassesAndSections(
  tx: Prisma.TransactionClient,
  tenantId: string,
  entries: Array<{ classId: string; sectionId: string; sectionName: string }>
): Promise<void> {
  if (
    !entries.length ||
    !tx?.tenant ||
    typeof tx.tenant.findUnique !== 'function' ||
    typeof tx.tenant.update !== 'function'
  ) {
    return;
  }

  const tenant = await tx.tenant.findUnique({
    where: { id: tenantId },
    select: { systemSettings: true },
  });
  if (!tenant) return;

  const settings =
    tenant.systemSettings && typeof tenant.systemSettings === 'object'
      ? ({ ...(tenant.systemSettings as Record<string, any>) } as Record<string, any>)
      : {};
  const erp =
    settings.academicsErp && typeof settings.academicsErp === 'object'
      ? ({ ...(settings.academicsErp as Record<string, any>) } as Record<string, any>)
      : {};

  const classIdSet = new Set(entries.map((e) => e.classId));
  const sectionIdSet = new Set(entries.map((e) => e.sectionId));

  const existingSections: Array<{ id: string; name: string }> = Array.isArray(erp.sections)
    ? [...erp.sections]
    : [
        { id: 'sec-a', name: 'A' },
        { id: 'sec-b', name: 'B' },
        { id: 'sec-c', name: 'C' },
      ];
  const seenNames = new Set(existingSections.map((s) => String(s.name || '').trim().toUpperCase()));
  let changed = false;

  for (const entry of entries) {
    const cleanSec = String(entry.sectionName || '').trim();
    const upperSec = cleanSec.toUpperCase();
    if (cleanSec && !seenNames.has(upperSec)) {
      seenNames.add(upperSec);
      const slug = upperSec.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sec';
      existingSections.push({ id: `sec-${slug}-${Date.now()}`, name: cleanSec });
      changed = true;
    }
  }

  const prevDeleted = Array.isArray(erp.deletedClasses) ? erp.deletedClasses : [];
  const nextDeleted = prevDeleted.filter((d: any) => !classIdSet.has(String(d?.id || '')));
  if (nextDeleted.length !== prevDeleted.length) changed = true;

  const prevHidden = Array.isArray(erp.hiddenSectionIds) ? erp.hiddenSectionIds : [];
  const nextHidden = prevHidden.filter((id: any) => !sectionIdSet.has(String(id)));
  if (nextHidden.length !== prevHidden.length) changed = true;

  if (!changed) return;

  await tx.tenant.update({
    where: { id: tenantId },
    data: {
      systemSettings: {
        ...settings,
        academicsErp: {
          ...erp,
          sections: existingSections,
          deletedClasses: nextDeleted,
          hiddenSectionIds: nextHidden,
        },
      } as any,
    },
  });
}

export async function resolveOrCreateClassAndSection(
  tx: Prisma.TransactionClient,
  tenantId: string,
  branchId: string,
  academicSessionId: string,
  classNameInput: string,
  sectionNameInput?: string,
  streamInput?: string | null,
  options?: { skipErpSync?: boolean }
) {
  const cleanClass = classNameInput.trim() || 'Class 1';
  const cleanSection = (sectionNameInput || 'A').trim() || 'A';

  let classRow = await tx.class.findFirst({
    where: {
      tenantId,
      branchId,
      academicSessionId,
      name: { equals: cleanClass, mode: 'insensitive' },
    },
  });

  if (!classRow) {
    classRow = await tx.class.create({
      data: {
        tenantId,
        branchId,
        academicSessionId,
        name: cleanClass,
        numericGrade: parseNumericGrade(cleanClass),
        stream: streamInput?.trim() || null,
      },
    });
  }

  let sectionRow = await tx.section.findFirst({
    where: {
      tenantId,
      classId: classRow.id,
      name: { equals: cleanSection, mode: 'insensitive' },
    },
  });

  if (!sectionRow) {
    sectionRow = await tx.section.create({
      data: {
        tenantId,
        classId: classRow.id,
        name: cleanSection,
        capacity: 40,
      },
    });
  }

  if (!options?.skipErpSync) {
    await syncAcademicsErpClassesAndSections(tx, tenantId, [
      { classId: classRow.id, sectionId: sectionRow.id, sectionName: sectionRow.name },
    ]);
  }

  return { classRow, sectionRow };
}

export async function generateCollisionFreeAdmissionNo(
  tx: Prisma.TransactionClient,
  tenantId: string,
  preferredAdmissionNo?: string
): Promise<string> {
  const trimmedPreferred = preferredAdmissionNo?.trim();
  if (trimmedPreferred) {
    const existing = await tx.student.findUnique({
      where: { tenantId_admissionNo: { tenantId, admissionNo: trimmedPreferred } },
      select: { id: true },
    });
    if (!existing) {
      return trimmedPreferred;
    }
  }

  const studentCount = await tx.student.count({ where: { tenantId } });
  const year = new Date().getUTCFullYear();
  let seq = studentCount + 1;
  let admissionNo = `ADM-${year}-${String(seq).padStart(4, '0')}`;
  while (
    await tx.student.findUnique({
      where: { tenantId_admissionNo: { tenantId, admissionNo } },
      select: { id: true },
    })
  ) {
    seq += 1;
    admissionNo = `ADM-${year}-${String(seq).padStart(4, '0')}`;
  }
  return admissionNo;
}

export function buildStudentQrTokenHash(tenantId: string, admissionNo: string): string {
  const rawQrSecret = randomBytes(32).toString('hex');
  return createHash('sha256')
    .update(`${tenantId}:${admissionNo}:${rawQrSecret}`)
    .digest('hex');
}

