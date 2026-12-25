import { NextRequest, NextResponse } from "next/server";
import { getBackendBaseUrl } from "@/lib/authCookie";

export const dynamic = "force-dynamic";

function resolvePublicIconUrl(rawLogo: string | null | undefined, origin: string): string {
  const val = (rawLogo || "").trim();
  if (!val) return `${origin}/schooliq-icon.png`;
  if (val.startsWith("http://") || val.startsWith("https://")) return val;
  if (val.startsWith("/")) return `${origin}${val}`;
  return `${origin}/api/media?key=${encodeURIComponent(val)}`;
}

export async function GET(req: NextRequest) {
  const hostWithPort = (
    req.headers.get("x-forwarded-host") ||
    req.headers.get("host") ||
    ""
  )
    .split(",")[0]
    .trim();
  const hostHeader = hostWithPort.replace(/:\d+$/, "").toLowerCase();

  const isLocalHost =
    hostHeader === "localhost" ||
    hostHeader.startsWith("127.0.0.1") ||
    hostHeader === "::1";
  const defaultProto = isLocalHost
    ? "http"
    : req.nextUrl.protocol.replace(":", "") || "https";
  const proto = (req.headers.get("x-forwarded-proto") || defaultProto)
    .split(",")[0]
    .trim();
  const origin = hostWithPort ? `${proto}://${hostWithPort}` : req.nextUrl.origin;

  const queryCode = (req.nextUrl.searchParams.get("code") || "").trim();
  let lookupKey = queryCode;

  if (!lookupKey) {
    const referer = req.headers.get("referer") || "";
    const portalMatch = /\/portal\/([^/?#]+)/i.exec(referer);
    if (portalMatch?.[1]) {
      lookupKey = decodeURIComponent(portalMatch[1]).trim();
    }
  }

  if (
    !lookupKey &&
    hostHeader &&
    hostHeader.includes(".") &&
    !hostHeader.startsWith("localhost") &&
    !hostHeader.startsWith("127.0.0.1") &&
    !hostHeader.endsWith(".vercel.app")
  ) {
    lookupKey = hostHeader;
  }

  let tenant: {
    schoolCode: string;
    name: string;
    logoUrl?: string | null;
    crestUrl?: string | null;
    primaryColor?: string | null;
    mobileApp?: { appName?: string | null } | null;
  } | null = null;

  if (lookupKey) {
    try {
      const res = await fetch(
        `${getBackendBaseUrl()}/api/auth/tenant-branding?code=${encodeURIComponent(lookupKey)}`,
        { method: "GET", cache: "no-store" }
      );
      if (res.ok) {
        const json = await res.json().catch(() => null);
        if (json?.success && json?.tenant) {
          tenant = json.tenant;
        }
      }
    } catch {
      // Fallback to default manifest cleanly
    }
  }

  const appName = (
    tenant?.mobileApp?.appName ||
    tenant?.name ||
    "SchoolIQ — AnvayRobo IT Solutions Private Limited"
  ).trim();
  const shortName = appName.length > 24 ? `${appName.slice(0, 21)}...` : appName;
  const themeColor = tenant?.primaryColor || "#081B4B";
  const iconSrc = resolvePublicIconUrl(
    tenant?.logoUrl || tenant?.crestUrl,
    origin
  );

  const startUrl =
    queryCode && tenant?.schoolCode
      ? `/portal/${encodeURIComponent(tenant.schoolCode)}?source=pwa`
      : "/?source=pwa";

  const manifest = {
    id: tenant?.schoolCode ? `schooliq-${tenant.schoolCode.toLowerCase()}` : "schooliq-app",
    name: appName,
    short_name: shortName,
    description: `${appName} — Live School ERP, OMR & Attendance App`,
    start_url: startUrl,
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: themeColor,
    icons: [
      {
        src: iconSrc,
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: iconSrc,
        sizes: "512x512",
        type: "image/png",
        purpose: "any maskable",
      },
    ],
  };

  return NextResponse.json(manifest, {
    status: 200,
    headers: {
      "Content-Type": "application/manifest+json; charset=utf-8",
      "Cache-Control": "no-store, must-revalidate",
    },
  });
}
