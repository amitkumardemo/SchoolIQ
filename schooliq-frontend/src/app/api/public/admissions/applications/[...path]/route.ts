import { NextRequest, NextResponse } from "next/server";
import { getBackendBaseUrl } from "@/lib/authCookie";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

async function forward(req: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  const subPath = Array.isArray(path) ? path.join("/") : "";
  const query = req.nextUrl.search || "";
  const url = `${getBackendBaseUrl()}/api/public/admissions/applications/${subPath}${query}`;

  const init: RequestInit = {
    method: req.method,
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
  };

  if (req.method !== "GET" && req.method !== "HEAD") {
    const body = await req.text().catch(() => "");
    if (body) init.body = body;
  }

  try {
    const res = await fetch(url, init);
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : "Backend unreachable",
      },
      { status: 502 }
    );
  }
}

export async function GET(req: NextRequest, context: RouteContext) {
  return forward(req, context);
}

export async function POST(req: NextRequest, context: RouteContext) {
  return forward(req, context);
}
