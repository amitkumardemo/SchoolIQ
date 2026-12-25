import { NextRequest, NextResponse } from "next/server";
import { getBackendBaseUrl } from "@/lib/authCookie";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const search = req.nextUrl.searchParams.get("search") || "";
  try {
    const backendRes = await fetch(
      `${getBackendBaseUrl()}/api/auth/public-schools?search=${encodeURIComponent(search)}`,
      {
        method: "GET",
        cache: "no-store",
      }
    );
    const data = await backendRes.json().catch(() => ({}));
    return NextResponse.json(data, { status: backendRes.status });
  } catch {
    return NextResponse.json(
      { success: false, schools: [], message: "Failed to load schools." },
      { status: 502 }
    );
  }
}
