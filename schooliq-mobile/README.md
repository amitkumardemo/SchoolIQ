# SchoolIQ White-Label Android App (`.apk`)

This folder wraps any live SchoolIQ school domain (e.g. `https://schooliqcrm.srpskanhra.com/`) inside a lightweight native Android WebView shell so:
- **100% of web features run live** from your server (no duplicate mobile screens, instant updates without rebuilding the APK).
- Each school gets its **own App Name, Launcher Logo Icon, and `.apk` download**.
- Native Android permissions & handlers are wired automatically for **OMR Camera Scanner (`getUserMedia`)**, **PDF / Excel / Photo uploads**, and **PDF / ZIP / CSV Downloads**.

## Automated Cloud APK Build (Recommended — GitHub Actions)
1. Push this repo to GitHub.
2. Open **Actions → Build School Branded Android APK → Run workflow**.
3. Enter:
   - `school_name`: e.g. `Shree Ram Public School`
   - `school_code`: e.g. `SRPS`
   - `portal_url`: e.g. `https://schooliqcrm.srpskanhra.com`
   - `logo_url`: direct PNG/JPG URL of the school logo
4. Download the generated `<school_code>-app.apk` artifact, upload/host it (e.g. R2/CDN), and paste its link into **General Setting → Mobile App & Domain → Direct Android APK Download URL**.

## Local Build (Requires Android SDK)
```bash
cd schooliq-mobile
npm install
npx cap add android
node scripts/configure-school.mjs --name "Shree Ram Public School" --code SRPS --url "https://schooliqcrm.srpskanhra.com" --logo "https://..."
node scripts/patch-android-shell.mjs
npx cap sync android
cd android && ./gradlew assembleDebug
```
The built APK appears at `android/app/build/outputs/apk/debug/app-debug.apk`.
