import { NextRequest, NextResponse } from "next/server";
import {
  parseAndVerifySessionToken,
  SESSION_COOKIE_NAME,
} from "@/lib/authCookie";

const PUBLIC_PATHS = new Set([
  "/",
  "/master-admin/login",
  "/api/auth/login",
  "/api/auth/logout",
  "/api/auth/tenant-branding",
]);

function isPublicPortalPath(pathname: string): boolean {
  return pathname === "/portal" || pathname.startsWith("/portal/");
}

function isPublicEnquiryPath(pathname: string): boolean {
  return (
    pathname === "/enquiry" ||
    pathname.startsWith("/enquiry/") ||
    pathname === "/admission" ||
    pathname.startsWith("/admission/") ||
    pathname === "/verify" ||
    pathname.startsWith("/verify/")
  );
}

function isStaticAsset(pathname: string): boolean {
  return (
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico" ||
    pathname === "/manifest.json" ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    /\.(png|jpg|jpeg|gif|svg|webp|ico|css|js|woff|woff2|glb|gltf)$/i.test(pathname)
  );
}

export async function middleware(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;

  if (isStaticAsset(pathname)) {
    return NextResponse.next();
  }

  // API routes (other than public auth routes) validate auth on the route handler/backend proxy
  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  // Legacy /login URL is removed: transparently send visitors to /portal/<code> or root /
  if (pathname === "/login") {
    const code = (searchParams.get("code") || searchParams.get("school") || "")
      .trim()
      .toUpperCase();
    const destination = code
      ? `/portal/${encodeURIComponent(code)}`
      : "/";
    return NextResponse.redirect(new URL(destination, req.url));
  }

  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await parseAndVerifySessionToken(token) : null;

  const isMasterAdminRoute = pathname.startsWith("/master-admin");
  const isMasterLogin = pathname === "/master-admin/login";
  const isPortalEntry = isPublicPortalPath(pathname);

  if (isPublicEnquiryPath(pathname)) {
    return NextResponse.next();
  }

  if (PUBLIC_PATHS.has(pathname) || isPortalEntry) {
    if (session) {
      if (isPortalEntry && session.userType === "SCHOOL_USER") {
        return NextResponse.redirect(new URL("/", req.url));
      }
      if (isMasterLogin && session.userType === "MASTER_ADMIN") {
        return NextResponse.redirect(new URL("/master-admin", req.url));
      }
    }
    return NextResponse.next();
  }

  // Unauthenticated access to any protected CRM/ERP route redirects to root entry gate (/)
  if (!session) {
    const targetLogin = isMasterAdminRoute ? "/master-admin/login" : "/";
    const loginUrl = new URL(targetLogin, req.url);
    return NextResponse.redirect(loginUrl);
  }

  // Strict separation between Platform Super Admin console and School-level users
  if (isMasterAdminRoute) {
    if (
      session.userType !== "MASTER_ADMIN" ||
      session.role !== "PLATFORM_SUPER_ADMIN"
    ) {
      return NextResponse.redirect(new URL("/", req.url));
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

