import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/backendProxy";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ membershipId: string }> }
) {
  const { membershipId } = await context.params;
  return proxyToBackend(req, `/api/school/users/${encodeURIComponent(membershipId)}`, {
    method: "PATCH",
  });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ membershipId: string }> }
) {
  const { membershipId } = await context.params;
  return proxyToBackend(req, `/api/school/users/${encodeURIComponent(membershipId)}`, {
    method: "DELETE",
  });
}
