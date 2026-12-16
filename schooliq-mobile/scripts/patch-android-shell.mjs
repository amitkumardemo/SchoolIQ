#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const manifestPath = path.join(
  rootDir,
  "android",
  "app",
  "src",
  "main",
  "AndroidManifest.xml"
);

if (!fs.existsSync(manifestPath)) {
  console.error("[patch-android] AndroidManifest.xml not found. Run 'npx cap add android' first.");
  process.exit(1);
}

let manifest = fs.readFileSync(manifestPath, "utf8");
const requiredPermissions = [
  `<uses-permission android:name="android.permission.CAMERA" />`,
  `<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />`,
  `<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="28" />`,
  `<uses-feature android:name="android.hardware.camera" android:required="false" />`,
];

for (const perm of requiredPermissions) {
  if (!manifest.includes(perm)) {
    manifest = manifest.replace("</manifest>", `    ${perm}\n</manifest>`);
  }
}
fs.writeFileSync(manifestPath, manifest, "utf8");
console.log("[patch-android] Verified CAMERA & storage permissions in AndroidManifest.xml");

const javaRoot = path.join(rootDir, "android", "app", "src", "main", "java");
function findMainActivity(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const hit = findMainActivity(full);
      if (hit) return hit;
    } else if (entry.name === "MainActivity.java") {
      return full;
    }
  }
  return null;
}

const mainActivityPath = fs.existsSync(javaRoot) ? findMainActivity(javaRoot) : null;
if (!mainActivityPath) {
  console.warn("[patch-android] MainActivity.java not found; skipping native WebView hooks.");
  process.exit(0);
}

const origJava = fs.readFileSync(mainActivityPath, "utf8");
const pkgMatch = /^package\s+([^;]+);/m.exec(origJava);
const packageName = pkgMatch ? pkgMatch[1] : "com.getcapacitor.myapp";

const patchedJava = `package ${packageName};

import android.Manifest;
import android.app.DownloadManager;
import android.content.Context;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.util.Base64;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.URLUtil;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import java.io.File;
import java.io.FileOutputStream;

public class MainActivity extends BridgeActivity {
  private static final int CAMERA_REQ_CODE = 4091;

  @Override
  public void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);

    if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA)
        != PackageManager.PERMISSION_GRANTED) {
      ActivityCompat.requestPermissions(this, new String[]{Manifest.permission.CAMERA}, CAMERA_REQ_CODE);
    }

    WebView webView = getBridge() != null ? getBridge().getWebView() : null;
    if (webView != null) {
      webView.addJavascriptInterface(new SchoolIQNativeBridge(this), "SchoolIQNative");

      webView.setDownloadListener((url, userAgent, contentDisposition, mimetype, contentLength) -> {
        if (url != null && url.startsWith("blob:")) {
          String js = "(async()=>{try{const r=await fetch('" + url + "');const b=await r.blob();const rd=new FileReader();rd.onloadend=()=>{const s=String(rd.result||'').split(',')[1]||'';SchoolIQNative.saveBase64Download(s,'schooliq-download',b.type||'application/pdf');};rd.readAsDataURL(b);}catch(e){console.error(e);}})();";
          webView.evaluateJavascript(js, null);
          return;
        }
        try {
          DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
          String cookies = CookieManager.getInstance().getCookie(url);
          if (cookies != null) request.addRequestHeader("Cookie", cookies);
          request.addRequestHeader("User-Agent", userAgent);
          String fileName = URLUtil.guessFileName(url, contentDisposition, mimetype);
          request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
          request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName);
          DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
          if (dm != null) {
            dm.enqueue(request);
            Toast.makeText(this, "Downloading " + fileName, Toast.LENGTH_SHORT).show();
          }
        } catch (Exception ex) {
          Toast.makeText(this, "Download error: " + ex.getMessage(), Toast.LENGTH_SHORT).show();
        }
      });

      final WebChromeClient baseChromeClient = new BridgeWebChromeClient(getBridge());
      webView.setWebChromeClient(new WebChromeClient() {
        @Override
        public void onPermissionRequest(final PermissionRequest request) {
          runOnUiThread(() -> request.grant(request.getResources()));
        }

        @Override
        public boolean onShowFileChooser(WebView view, android.webkit.ValueCallback<Uri[]> filePathCallback, FileChooserParams fileChooserParams) {
          return baseChromeClient.onShowFileChooser(view, filePathCallback, fileChooserParams);
        }
      });
    }
  }

  public static class SchoolIQNativeBridge {
    private final Context ctx;
    SchoolIQNativeBridge(Context ctx) {
      this.ctx = ctx;
    }

    @JavascriptInterface
    public void saveBase64Download(String base64Data, String baseName, String mimeType) {
      try {
        byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
        String ext = mimeType != null && mimeType.contains("zip") ? ".zip" : mimeType != null && mimeType.contains("csv") ? ".csv" : ".pdf";
        String fileName = baseName + "_" + System.currentTimeMillis() + ext;
        File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
        if (dir != null && !dir.exists()) dir.mkdirs();
        File outFile = new File(dir, fileName);
        try (FileOutputStream fos = new FileOutputStream(outFile)) {
          fos.write(bytes);
        }
        Toast.makeText(ctx, "Saved to Downloads: " + fileName, Toast.LENGTH_LONG).show();
      } catch (Exception e) {
        Toast.makeText(ctx, "Save failed: " + e.getMessage(), Toast.LENGTH_SHORT).show();
      }
    }
  }
}
`;

fs.writeFileSync(mainActivityPath, patchedJava, "utf8");
console.log("[patch-android] Updated MainActivity.java with Camera, File Upload & PDF/Blob Download handlers");
