import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/backendProxy";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

async function forward(req: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  const subPath = Array.isArray(path) ? path.join("/") : "";
  return proxyToBackend(req, `/api/master/report-card-control/${subPath}`);
}

export async function GET(req: NextRequest, context: RouteContext) {
  return forward(req, context);
}

export async function POST(req: NextRequest, context: RouteContext) {
  return forward(req, context);
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  return forward(req, context);
}
