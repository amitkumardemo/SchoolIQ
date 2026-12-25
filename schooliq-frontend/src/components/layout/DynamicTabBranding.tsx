"use client";

import React, { useEffect } from "react";
import { usePathname } from "next/navigation";
import { resolveMediaSrc } from "@/lib/studentMappers";

export interface DynamicTabBrandingProps {
  schoolCode?: string | null;
  schoolName?: string | null;
  logoUrl?: string | null;
  crestUrl?: string | null;
  primaryColor?: string | null;
  fallbackPageTitle?: string | null;
}

function getInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);
  if (words.length === 0) return "S";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function buildInitialsSvgDataUrl(name: string, bgColor?: string | null): string {
  const safeBg = /^#[0-9a-fA-F]{3,8}$/.test((bgColor || "").trim())
    ? bgColor!.trim()
    : "#081B4B";
  const initials = getInitials(name).replace(/[<>&'"]/g, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${safeBg}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="system-ui,-apple-system,sans-serif" font-weight="800" font-size="28">${initials}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function formatSchoolTabTitle(
  rawTitle: string,
  schoolName: string,
  fallbackPageTitle?: string | null
): string {
  const cleanSchool = schoolName.trim();
  const stripped = (rawTitle || "")
    .replace(/\s*[—–|-]\s*SchoolIQ(?:\s+by\s+ANVAYROBO)?$/i, "")
    .replace(/^SchoolIQ(?:\s*\|\s*ANVAYROBO.*)?$/i, "")
    .trim();

  const pagePart = stripped || (fallbackPageTitle || "").trim();
  if (!pagePart || pagePart.toLowerCase() === cleanSchool.toLowerCase()) {
    return cleanSchool;
  }
  if (pagePart.startsWith(cleanSchool)) {
    return pagePart;
  }
  return `${cleanSchool} — ${pagePart}`;
}

function applyFavicon(href: string) {
  if (typeof document === "undefined" || !document.head) return;

  const existingIcons = Array.from(
    document.head.querySelectorAll<HTMLLinkElement>(
      'link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]'
    )
  );

  if (existingIcons.length > 0) {
    // Update React/Next-managed <link> elements in place — NEVER removeChild from <head>,
    // otherwise React 19 head reconciliation throws TypeError: Cannot read properties of null (reading 'removeChild').
    for (const link of existingIcons) {
      if (link.getAttribute("href") !== href) {
        link.href = href;
      }
      if (href.startsWith("data:image/svg+xml")) {
        if (link.type !== "image/svg+xml") link.type = "image/svg+xml";
      } else if (link.type === "image/svg+xml") {
        link.removeAttribute("type");
      }
    }
    return;
  }

  const link = document.createElement("link");
  link.rel = "icon";
  link.href = href;
  if (href.startsWith("data:image/svg+xml")) {
    link.type = "image/svg+xml";
  }
  link.setAttribute("data-school-favicon", "true");
  document.head.appendChild(link);
}

/**
 * Updates the Chrome browser tab favicon (school logo / initials badge) and
 * document title (putting the logged-in school name first) across all routes.
 */
export const DynamicTabBranding: React.FC<DynamicTabBrandingProps> = ({
  schoolCode,
  schoolName,
  logoUrl,
  crestUrl,
  primaryColor,
  fallbackPageTitle,
}) => {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    if (typeof document === "undefined" || !document.head) return;
    const manifestHref = schoolCode
      ? `/api/portal/manifest.webmanifest?code=${encodeURIComponent(schoolCode)}`
      : "/api/portal/manifest.webmanifest";
    const manifestLink = document.head.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (manifestLink && manifestLink.getAttribute("href") !== manifestHref) {
      manifestLink.href = manifestHref;
    }
  }, [schoolCode]);

  useEffect(() => {
    const cleanName = (schoolName || "").trim();
    if (!cleanName) {
      applyFavicon("/schooliq-icon.png");
      return;
    }

    const resolvedLogo = resolveMediaSrc(logoUrl) || resolveMediaSrc(crestUrl);
    const iconHref = resolvedLogo || buildInitialsSvgDataUrl(cleanName, primaryColor);
    applyFavicon(iconHref);

    const syncTitle = () => {
      const nextTitle = formatSchoolTabTitle(
        document.title,
        cleanName,
        fallbackPageTitle
      );
      if (document.title !== nextTitle) {
        document.title = nextTitle;
      }
    };

    syncTitle();
    const timer = setTimeout(syncTitle, 120);

    // Keep school name & favicon intact when Next.js streams route metadata
    const titleEl = document.head.querySelector("title");
    let observer: MutationObserver | null = null;
    if (titleEl) {
      observer = new MutationObserver(() => {
        syncTitle();
        applyFavicon(iconHref);
      });
      observer.observe(titleEl, { childList: true, characterData: true, subtree: true });
    }

    return () => {
      clearTimeout(timer);
      observer?.disconnect();
    };
  }, [schoolName, logoUrl, crestUrl, primaryColor, fallbackPageTitle, pathname]);

  return null;
};
