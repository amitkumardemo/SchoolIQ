-- Add extensible real-time JSON settings store on tenants table
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "systemSettings" JSONB;
