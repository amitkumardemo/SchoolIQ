import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/backendProxy";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ tenantId: string }> }
) {
  const { tenantId } = await context.params;
  return proxyToBackend(
    req,
    `/api/master/birthday-control/schools/${encodeURIComponent(tenantId)}`,
    { method: "PATCH" }
  );
}
