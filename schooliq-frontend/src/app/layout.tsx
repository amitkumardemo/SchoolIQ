import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ui/Toast";
import { DemoBanner } from "@/components/layout/DemoBanner";
import {
  THEME_INIT_SCRIPT,
  ThemeProvider,
} from "@/components/theme/ThemeProvider";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#081B4B" },
    { media: "(prefers-color-scheme: dark)", color: "#090F1E" },
  ],
};

export const metadata: Metadata = {
  title: "SchoolIQ | AnvayRobo IT Solutions Private Limited",
  description:
    "Next-generation School Operating System & Principal Intelligence Dashboard by AnvayRobo IT Solutions Private Limited",
  manifest: "/api/portal/manifest.webmanifest",
  icons: {
    icon: "/schooliq-icon.png",
    shortcut: "/schooliq-icon.png",
    apple: "/schooliq-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "SchoolIQ",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full antialiased" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body
        className="min-h-full flex flex-col bg-[var(--app-canvas)] text-[var(--app-text)] selection:bg-teal-500 selection:text-white"
        suppressHydrationWarning
      >
        <ThemeProvider>
          <ToastProvider>
            <DemoBanner />
            {children}
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

