import fs from "node:fs";
import path from "node:path";
import type { CapacitorConfig } from "@capacitor/cli";

const configPath = path.resolve(process.cwd(), "school-config.json");
const schoolConfig = fs.existsSync(configPath)
  ? JSON.parse(fs.readFileSync(configPath, "utf8"))
  : {
      appId: "com.schooliq.app",
      appName: "SchoolIQ",
      portalUrl: "https://schooliqcrm.srpskanhra.com",
    };

const portalUrl = String(
  process.env.SCHOOLIQ_PORTAL_URL ||
    schoolConfig.portalUrl ||
    "https://schooliqcrm.srpskanhra.com"
).replace(/\/+$/, "");

let portalHost = "schooliqcrm.srpskanhra.com";
try {
  portalHost = new URL(portalUrl).hostname;
} catch {
  // Keep default host
}

const config: CapacitorConfig = {
  appId: String(process.env.SCHOOLIQ_APP_ID || schoolConfig.appId || "com.schooliq.app"),
  appName: String(process.env.SCHOOLIQ_APP_NAME || schoolConfig.appName || "SchoolIQ"),
  webDir: "www",
  server: {
    url: portalUrl,
    cleartext: portalUrl.startsWith("http://"),
    androidScheme: "https",
    allowNavigation: [portalHost, "*.anvayrobo.com", "*.srpskanhra.com"],
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
