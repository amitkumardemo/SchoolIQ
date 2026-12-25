import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/backendProxy";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return proxyToBackend(
    req,
    `/api/master/birthday-control/templates/${encodeURIComponent(id)}`,
    { method: "PATCH" }
  );
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return proxyToBackend(
    req,
    `/api/master/birthday-control/templates/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
}
