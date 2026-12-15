import type { NextRequest, NextResponse } from "next/server";

export const SESSION_COOKIE_NAME = "schooliq_session";

export interface VerifiedTokenPayload {
  sub: string;
  email: string;
  name: string;
  userType: "MASTER_ADMIN" | "SCHOOL_USER";
  role: string;
  tenantId?: string | null;
  schoolCode?: string | null;
  exp?: number;
}

export function getBackendBaseUrl(): string {
  return (
    process.env.BACKEND_API_URL ||
    process.env.BACKEND_URL ||
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    "http://localhost:4000"
  ).replace(/\/$/, "");
}

function decodeBase64UrlToString(input: string): string {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  const base64 = padded + "=".repeat(padLen);
  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function decodeBase64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  const base64 = padded + "=".repeat(padLen);
  const binary = atob(base64);
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

/**
 * Parse and validate JWT expiry and (when JWT_SECRET/BETTER_AUTH_SECRET is configured)
 * verify the HS256 cryptographic signature using Web Crypto (Edge & Node compatible).
 */
export async function parseAndVerifySessionToken(
  token: string
): Promise<VerifiedTokenPayload | null> {
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(decodeBase64UrlToString(parts[0])) as { alg?: string };
    const payload = JSON.parse(decodeBase64UrlToString(parts[1])) as VerifiedTokenPayload;

    if (!payload || !payload.sub || !payload.userType || !payload.role) {
      return null;
    }

    if (typeof payload.exp === "number" && payload.exp * 1000 <= Date.now()) {
      return null;
    }

    const secret = (
      process.env.JWT_SECRET ||
      process.env.BETTER_AUTH_SECRET ||
      ""
    ).trim();

    if (secret) {
      if (header.alg !== "HS256") return null;
      const key = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(secret),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["verify"]
      );
      const data = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
      const sigBytes = decodeBase64UrlToBytes(parts[2]);
      const sigBuffer = new ArrayBuffer(sigBytes.byteLength);
      new Uint8Array(sigBuffer).set(sigBytes);
      const isValid = await crypto.subtle.verify("HMAC", key, sigBuffer, data);
      if (!isValid) return null;
    }

    return payload;
  } catch {
    return null;
  }
}

export function getTokenFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookieToken = req.cookies.get(SESSION_COOKIE_NAME)?.value?.trim();
  return cookieToken || null;
}

export function setSessionCookie(res: NextResponse, token: string): void {
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export interface VerifiedBackendSession {
  userType: "MASTER_ADMIN" | "SCHOOL_USER";
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    designation?: string;
  };
  tenant: {
    id: string;
    schoolCode: string;
    name: string;
    logoUrl?: string | null;
    crestUrl?: string | null;
    primaryColor?: string;
    secondaryColor?: string;
    affiliationBoard?: string;
    city?: string;
    state?: string;
    enabledModules?: string[];
  } | null;
  academicSession?: string;
}

/**
 * Authoritatively verify the caller's session against the NestJS backend /api/auth/me.
 */
export async function verifySessionWithBackend(
  req: NextRequest
): Promise<VerifiedBackendSession | null> {
  const token = getTokenFromRequest(req);
  if (!token) return null;

  try {
    const res = await fetch(`${getBackendBaseUrl()}/api/auth/me`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

    if (!res.ok) return null;
    const data = (await res.json()) as VerifiedBackendSession & { success?: boolean };
    if (!data?.success || !data.user) return null;
    return data;
  } catch {
    return null;
  }
}

