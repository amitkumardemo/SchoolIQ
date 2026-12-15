-- AlterTable sections
ALTER TABLE "sections"
  ADD COLUMN IF NOT EXISTS "roomNumber" TEXT,
  ADD COLUMN IF NOT EXISTS "classTeacherMembershipId" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "sections_tenantId_classTeacherMembershipId_idx" ON "sections"("tenantId", "classTeacherMembershipId");

-- AddForeignKey
ALTER TABLE "sections"
  ADD CONSTRAINT "sections_classTeacherMembershipId_fkey"
  FOREIGN KEY ("classTeacherMembershipId") REFERENCES "tenant_memberships"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
