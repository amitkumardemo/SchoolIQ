import { NextRequest, NextResponse } from "next/server";
import { getBackendBaseUrl, getTokenFromRequest } from "@/lib/authCookie";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export async function proxyToBackend(
  req: NextRequest,
  endpointPath: string,
  options: {
    method?: HttpMethod;
    body?: unknown;
    searchParams?: URLSearchParams;
  } = {}
) {
  const token = getTokenFromRequest(req);
  if (!token) {
    return NextResponse.json(
      { success: false, error: "Authentication required." },
      { status: 401 }
    );
  }

  const method: HttpMethod = options.method || (req.method as HttpMethod) || "GET";
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };

  let url = `${getBackendBaseUrl()}${endpointPath}`;
  if (options.searchParams && options.searchParams.toString()) {
    url += `?${options.searchParams.toString()}`;
  } else {
    const incomingQuery = req.nextUrl.search;
    if (incomingQuery) {
      url += incomingQuery;
    }
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 25_000);

  const fetchInit: RequestInit = {
    method,
    headers,
    cache: "no-store",
    signal: controller.signal,
  };

  if (method !== "GET") {
    if (options.body !== undefined) {
      fetchInit.body =
        typeof options.body === "string" ? options.body : JSON.stringify(options.body);
    } else {
      const rawBody = await req.text().catch(() => "");
      if (rawBody) {
        fetchInit.body = rawBody;
      }
    }
  }

  try {
    const res = await fetch(url, fetchInit);
    const contentType = res.headers.get("content-type") || "";
    if (
      contentType.includes("application/pdf") ||
      contentType.includes("application/octet-stream") ||
      contentType.includes("image/")
    ) {
      const buf = await res.arrayBuffer();
      const respHeaders = new Headers();
      respHeaders.set("Content-Type", contentType);
      const disp = res.headers.get("content-disposition");
      if (disp) {
        respHeaders.set("Content-Disposition", disp);
      }
      return new NextResponse(buf, { status: res.status, headers: respHeaders });
    }
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (error: unknown) {
    const isTimeout = error instanceof Error && error.name === "AbortError";
    const msg = isTimeout
      ? "Backend request timed out after 25s"
      : error instanceof Error
        ? error.message
        : "Failed to connect to backend server";
    console.error(`Proxy error connecting to ${url}:`, msg);
    return NextResponse.json(
      { success: false, error: msg },
      { status: isTimeout ? 504 : 502 }
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
