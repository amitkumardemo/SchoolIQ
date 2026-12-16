#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const eq = token.indexOf("=");
    if (eq > -1) {
      out[token.slice(2, eq)] = token.slice(eq + 1);
    } else if (argv[i + 1] && !argv[i + 1].startsWith("--")) {
      out[token.slice(2)] = argv[i + 1];
      i += 1;
    } else {
      out[token.slice(2)] = "true";
    }
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const rawCode = String(args.code || process.env.SCHOOLIQ_SCHOOL_CODE || "SCHOOLIQ").trim();
const safeSuffix = rawCode
  .toLowerCase()
  .replace(/[^a-z0-9]/g, "")
  .slice(0, 20) || "school";
const appId = String(args.appId || `com.schooliq.${safeSuffix}`);
const appName = String(args.name || process.env.SCHOOLIQ_APP_NAME || "SchoolIQ").trim();
const portalUrl = String(
  args.url || process.env.SCHOOLIQ_PORTAL_URL || "https://schooliqcrm.srpskanhra.com"
)
  .trim()
  .replace(/\/+$/, "");
const logoUrl = String(args.logo || process.env.SCHOOLIQ_LOGO_URL || "").trim();

const rootDir = process.cwd();
const configOut = {
  schoolCode: rawCode.toUpperCase(),
  appId,
  appName,
  portalUrl,
  logoUrl,
};

fs.writeFileSync(
  path.join(rootDir, "school-config.json"),
  JSON.stringify(configOut, null, 2) + "\n",
  "utf8"
);
console.log(`[configure-school] Wrote school-config.json for ${appName} (${appId}) -> ${portalUrl}`);

const resDir = path.join(rootDir, "android", "app", "src", "main", "res");
if (fs.existsSync(resDir)) {
  const stringsPath = path.join(resDir, "values", "strings.xml");
  if (fs.existsSync(stringsPath)) {
    const escapedName = appName
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/'/g, "\\'");
    const stringsXml = `<?xml version='1.0' encoding='utf-8'?>
<resources>
    <string name="app_name">${escapedName}</string>
    <string name="title_activity_main">${escapedName}</string>
    <string name="package_name">${appId}</string>
    <string name="custom_url_scheme">${appId}</string>
</resources>
`;
    fs.writeFileSync(stringsPath, stringsXml, "utf8");
    console.log(`[configure-school] Updated Android app_name = "${appName}"`);
  }

  const gradlePath = path.join(rootDir, "android", "app", "build.gradle");
  if (fs.existsSync(gradlePath)) {
    let gradle = fs.readFileSync(gradlePath, "utf8");
    gradle = gradle.replace(/applicationId\s+"[^"]+"/, `applicationId "${appId}"`);
    fs.writeFileSync(gradlePath, gradle, "utf8");
    console.log(`[configure-school] Updated Android applicationId = "${appId}"`);
  }

  if (logoUrl) {
    try {
      const resp = await fetch(logoUrl);
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status} fetching logo`);
      }
      const logoBuffer = Buffer.from(await resp.arrayBuffer());
      const sharpMod = await import("sharp");
      const sharp = sharpMod.default || sharpMod;

      const mipmaps = [
        { dir: "mipmap-mdpi", size: 48 },
        { dir: "mipmap-hdpi", size: 72 },
        { dir: "mipmap-xhdpi", size: 96 },
        { dir: "mipmap-xxhdpi", size: 144 },
        { dir: "mipmap-xxxhdpi", size: 192 },
      ];

      for (const m of mipmaps) {
        const targetDir = path.join(resDir, m.dir);
        fs.mkdirSync(targetDir, { recursive: true });
        const pngBuf = await sharp(logoBuffer)
          .resize(m.size, m.size, {
            fit: "contain",
            background: { r: 255, g: 255, b: 255, alpha: 1 },
          })
          .png()
          .toBuffer();

        for (const iconFile of [
          "ic_launcher.png",
          "ic_launcher_round.png",
          "ic_launcher_foreground.png",
        ]) {
          fs.writeFileSync(path.join(targetDir, iconFile), pngBuf);
        }
      }
      console.log(`[configure-school] Generated branded Android launcher icons from ${logoUrl}`);
    } catch (err) {
      console.warn(
        `[configure-school] Warning: could not generate custom launcher icons (${err instanceof Error ? err.message : String(err)}); keeping default icons.`
      );
    }
  }
} else {
  console.log("[configure-school] Note: android/ folder not created yet. Run 'npx cap add android' then re-run configure.");
}
