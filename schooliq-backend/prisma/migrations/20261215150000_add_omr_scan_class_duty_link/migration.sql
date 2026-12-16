-- AlterTable
ALTER TABLE "omr_scan_jobs" ADD COLUMN IF NOT EXISTS "classId" TEXT;
ALTER TABLE "omr_scan_jobs" ADD COLUMN IF NOT EXISTS "dutyId" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "omr_scan_jobs_tenantId_examId_classId_idx" ON "omr_scan_jobs"("tenantId", "examId", "classId");
