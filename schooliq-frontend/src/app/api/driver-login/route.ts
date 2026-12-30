import { NextRequest, NextResponse } from "next/server";
import { getBackendBaseUrl, AUTH_COOKIE_NAME } from "@/lib/authCookie";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  try {
    const res = await fetch(`${getBackendBaseUrl()}/api/v1/transport-auth/driver-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.token) {
      return NextResponse.json(
        { success: false, message: data?.message || "Invalid login credentials." },
        { status: res.status || 401 }
      );
    }

    const resp = NextResponse.json({
      success: true,
      driver: data.driver,
      tenant: data.tenant,
      redirectTo: data.redirectTo || "/transport/boarding",
    });

    resp.cookies.set(AUTH_COOKIE_NAME, data.token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return resp;
  } catch {
    return NextResponse.json(
      { success: false, message: "Could not reach backend server." },
      { status: 502 }
    );
  }
}
